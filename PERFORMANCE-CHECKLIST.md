# Art Recipe 성능 점검 체크리스트

> 상태: ✅ 완료 · 🔄 진행 중 · ⬜ 대기 · 👤 사용자 담당
>
> 측정 도구·조건: Lighthouse 12(모바일·PC 각 3회), Playwright Chromium. 느린 4G는 지연 150ms·다운로드 1.6Mbps·업로드 750kbps·CPU 4배 감속. 클라우드 컨테이너에서 프록시를 거쳐 측정해 절대값보다 전후 비교용이다.

## 1단계: 기준 측정 ✅

- [x] Lighthouse 모바일·PC (모바일 63 / PC 70, LCP 27.3s / 5.4s, CLS 0.086 / 0.001, TBT 0–350ms / 0ms)
- [x] 첫 방문·재방문 (모바일 첫 이미지 2.6s → 1.7s, PC 3.5s → 1.6s)
- [x] 네트워크: 요청 28–32개, 첫 방문 5.1–5.7MB (Material Symbols 3.9MB)
- [x] 느린 4G + CPU 4배: 모바일 첫 이미지 6.0s, 네트워크 종료 27s
- [ ] 로그인 상태 측정 — 👤 계정 필요

## 2단계: 첫 화면 코드 크기 ✅

- [x] index.js 구성 — 운영 기준 623KB(gzip 187KB): react-dom 206 · Supabase 약 220(realtime 59 미사용) · i18next 51 · 문구 60KB
- [x] 로그인 화면 코드는 index에 포함(약 20KB), Turnstile 스크립트는 미리 받지 않음 ✅
- [x] 한·영 문구 둘 다 받음 (gzip 11+14KB)
- [x] CSS 69KB 중 첫 화면 사용 15–20% (gzip 12.5KB라 우선순위 낮음)
- [x] login-art.webp: 모바일 안 받음 ✅, PC는 로그인 화면에서만
- [x] 글꼴: Material Symbols 3.9MB(block) ⚠️, Pretendard 전체 subset 굵기당 260KB(swap) ⚠️

## 적용한 개선 (main 배포 1041c39)

- [x] ① 아이콘: Google Fonts `icon_names` 서브셋 (3,920KB → 26KB), CSP 허용, 동기화 테스트 추가
- [x] ② Pretendard: dynamic-subset (0.5–1.05MB → 약 60–100KB)
- 결과: 첫 방문 전송 5.1–5.7MB → **0.77–0.82MB**, Lighthouse 모바일 63 → **68**, PC 70 → **80**

## 적용한 개선 (main 배포 0ba994e)

- [x] ⑥ App.js를 회원 확인과 동시에 받기 시작 (로그인 시 효과, 실측은 계정 필요)
- [x] ⑦ Supabase·글꼴 서버 preconnect — 실험실 측정에선 오차 범위(약 -0.15s)
- 느린 4G 모바일 첫 이미지: 6.0s(기준) → **약 4.5–4.9s**

## 적용한 개선 (9단계 ①, ③④⑧⑨)

- [x] ③ 빌더·업로드·저장한 프롬프트·초대 관리 지연 로딩 — App.js 218 → **183KB**(gzip 56.7 → 47.9KB). 로그인 시 첫 목록이 오고 1초 뒤 미리 받아 첫 열기 지연 없음, 비로그인은 받지 않음(버튼이 로그인으로 이동). 요금제·비밀번호 팝업은 1KB 미만이라 유지
- [x] ④ 현재 언어 문구만 먼저 받기 — index.js에서 한·영 문구(gzip 25KB) 분리. 한국어는 ko를 먼저, 영문 고정 태그용 en은 뒤이어 받음(영어 사용자는 ko 안 받음). 문구 도착 전 첫 화면을 그리지 않고, App.js·세션·목록 요청은 그동안 동시에 진행
- [x] ⑧ 회원 확인 중 공개 목록 미리 요청 — 세션 확인 직후 첫 페이지·필터 옵션 요청(`src/utils/publicRequests.ts`). 모의 측정(App.js 1.5s 지연): 목록 요청 App.js 도착 후 → **0.45–0.53s**(회원 확인과 동시)
- [x] ⑨ 본 필터 조합 결과 메모리 보관 — 계정·정렬·필터·페이지별 5분·최대 60개(`src/utils/requestCache.ts`), 업로드·수정·삭제·다시 시도 시 비움. 필터 4번 토글 → 요청 2번
- [ ] ⑤ Supabase realtime 제외 — 보류 권장
- [ ] ⑩ 공개 썸네일 서명 주소 — 보류: 서명 주소에 `{userId}/…` 경로가 들어가 공개 이미지에 업로더 ID가 노출됨(AGENTS 보안 규칙 위반). 대안(Edge Function 묶음 응답) 결정 필요

## 적용한 개선 (⑪)

- [x] ⑪ 내 이미지·관리자 썸네일: 장마다 인증 다운로드 → `createSignedUrls` 묶음 발급(100개 단위, 유효 1시간, 메모리 재사용) + `<img loading="lazy">`, 실패 시 1회 재발급 (`src/utils/signedThumbnails.ts`)
- 모의 로그인 검증(60장): 서명 요청 **1회**, 인증 다운로드 0회, 장당 preflight 없음, PC 60장·모바일 56장만 로드(나머지 지연), 상세 열 때 재요청 없음

## 3단계: 서버 요청 흐름 ✅

- [x] 요청 순서: 로그인 시 index.js → 세션 → **studio_membership** → **App.js** → 목록 6개 동시 → 썸네일 (4단 직렬)
- [x] 회원 확인과 App.js·목록 요청을 동시에 시작 가능 (회원 확인 시간 약 0.4–0.8s 절약 예상)
- [x] 필터·정렬 변경 1회당 요청 1회, 이전 요청은 취소됨 — 중복 없음 ✅
- [x] 즐겨찾기: favorites 조회는 접속 시 1회, 화면 진입 시 list_studio_images를 48개 단위로 한꺼번에 요청
- [x] Supabase 첫 연결 미리 열기(preconnect) 없음, 요청 주소마다 preflight 1회(1시간 캐시)
- [x] 로그인 시 내 이미지는 이미지마다 인증 다운로드 + preflight → 5단계에서 확인

## 4단계: Supabase DB·서버 ✅ (👤 비밀번호 보호 설정 남음)

> 확인 위치: [Supabase 대시보드](https://supabase.com/dashboard/project/khnnhoyukvftflhwylqu) 왼쪽 메뉴 기준. 결과(경고 이름·숫자)만 알려 주면 해석·수정은 에이전트가 한다.

| 항목                   | 위치                                                            | 볼 것                                                                                   |
| ---------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Advisors → Performance | Advisors › Performance Advisor                                  | 경고 이름(예: unindexed foreign keys, auth RLS initplan)과 대상 테이블                  |
| Advisors → Security    | Advisors › Security Advisor                                     | ERROR·WARN 항목 이름과 대상                                                             |
| 함수 응답 시간         | Reports › Query Performance (또는 Database › Query Performance) | `list_public_images`·`list_studio_images`·`studio_membership`의 평균·최대 시간, 호출 수 |
| Edge Function          | Edge Functions › public-image › Invocations / Logs              | 실행 시간(ms) 분포, 콜드 스타트 비율, 오류 수                                           |
| 사용량                 | Settings › Usage (Organization › Usage)                         | Egress·Storage·Edge Function 호출 수·DB 크기의 Free 한도 대비 %                         |

### 순서대로 할 일

1. **Performance Advisor** (https://supabase.com/dashboard/project/khnnhoyukvftflhwylqu/advisors/performance): 왼쪽 메뉴 Advisors → Performance Advisor → 목록의 경고 이름·대상(테이블·함수)을 복사
2. **Security Advisor** (https://supabase.com/dashboard/project/khnnhoyukvftflhwylqu/advisors/security): 같은 메뉴의 Security Advisor → ERROR·WARN 항목 이름·대상을 복사
3. **쿼리 시간** (https://supabase.com/dashboard/project/khnnhoyukvftflhwylqu/advisors/query-performance): Reports → Query Performance → 검색창에 `list_public_images`, `list_studio_images`, `studio_membership`을 차례로 입력 → 각각 Mean time·Max time·Calls 기록
4. **Edge Function** (https://supabase.com/dashboard/project/khnnhoyukvftflhwylqu/functions/public-image/invocations): Edge Functions → `public-image` → Invocations(또는 Logs) 탭 → 최근 요청의 Execution time 대략 범위(예: 300–1500ms)와 오류 수 기록
5. **사용량** (https://supabase.com/dashboard/org/_/usage): 조직 Settings → Usage → Egress·Storage size·Edge Function Invocations·Database size의 사용량/한도 기록
6. 위 결과를 에이전트에게 붙여 넣기 → 해석·수정·체크리스트 반영

- [x] 1. Performance Advisor — Errors 0 · Warnings 0 · Info 3, **조치 불필요**
  - Unindexed foreign keys `studio_members.invite_code`: 초대코드 삭제 때만 쓰이고 회원 수가 적어 영향 없음
  - Unused Index `images`·`favorites`: 프롬프트 삭제(`images_prompt_id`)·이미지 삭제(`favorites_image_id`)처럼 드문 작업용이라 "미사용"으로 보임 → 데이터가 늘면 필요하므로 유지
- [ ] 2. Security Advisor — WARN 40개 분류
  - 의도된 것(유지): 공개 목록·초대코드 확인(`anon`), 로그인 사용자 기능·관리자 함수(모두 `require_studio_admin` 확인), RLS 정책 보조 함수(`can_access_studio_image` 등)
  - 권한 회수: `rls_auto_enable()`, 예전 6인자 `begin_image_upload` → `202612030002_revoke_unused_function_access.sql` ✅ 실행 완료(2026-12-03)
  - 유출 비밀번호 보호 꺼짐 → 👤 Authentication 설정 (Pro 플랜 전용이면 보류)
- [x] 3. 쿼리 시간 — **DB는 빠름**: `list_public_images` 평균 8–11ms·최대 222ms, 캐시 적중 99.94%
  - 브라우저에서 잰 목록 응답 1.0–1.7s 중 DB는 약 1%. 나머지는 서버까지 거리·연결·API 처리
  - 전체를 평균 시간순으로 봐도 앱 요청(anon·authenticated)은 최대 평균 76ms. 그보다 느린 것(374ms 등)은 대시보드 자체 조회·내부 관리·매일 정리 작업·마이그레이션 → 조치 불필요
  - 프로젝트 지역 **도쿄(ap-northeast-1)** — 한국에서 가까워 이전 불필요. 에이전트 측정은 해외 클라우드 컨테이너→도쿄라 지연이 부풀려짐 → 한국 실측은 8단계(실제 기기)에서 확인
- [x] 4. public-image Edge Function — Overview: 평균 182ms·최대 2,090ms. 몇 장만 올 때는 약 0.2s지만 썸네일 17장이 몰린 구간은 평균 약 0.7–1.2s·최대 2.1s → **동시 요청이 몰릴 때 느려짐**(⑩ 재검토 근거). Logs: 모두 200(오류 없음), 부팅 32ms(콜드 스타트 짧음). 썸네일 요청이 약 2초에 걸쳐 차례로 기록되고 중간에 작업자가 새로 부팅됨 → 5단계 "동시 요청이 차례로 끝남"과 일치.
- [x] 5. Free 플랜 한도 대비 사용량 — Egress·Storage·DB·MAU·Edge Function 호출(약 3천/50만) 모두 **한도의 1–5% 이하**(저해상도 화면 기준 근사값), 여유 충분

## 5단계: 갤러리 이미지 ✅

측정: 운영 사이트 비로그인, `sort=newest`, 공개 이미지 17장. 로그인 상태는 계정이 없어 코드 분석만 했다.

- [x] **원인 1 — 공개 썸네일이 장마다 Edge Function을 거침**: 썸네일 1장 = 함수 실행 → DB 조회 → Storage 다운로드 → 응답. curl 단건 TTFB **0.8–2.3s**(같은 곳 Storage 직접 응답 약 0.4s, 함수 자체 응답 약 0.3s)
- [x] **원인 2 — 동시에 보내도 차례로 끝남**: 17장을 같은 시각에 요청했지만 완료가 **0.7s → 4.4s(모바일)·3.3s(PC)**로 약 0.2s씩 늘어남 → 첫 화면 마지막 썸네일이 접속 후 모바일 약 7s
- [x] **원인 3 — CDN 캐시 안 됨**: 응답 `cf-cache-status: DYNAMIC`. `max-age=300`이라 같은 브라우저에서 5분만 재사용, 다른 사람·5분 뒤에는 다시 함수 실행. Edge Function 호출 수도 썸네일 장수만큼 늘어남
- [x] **로그인 시 내 이미지**: `useGalleryImage`가 장마다 `getSession` → 인증 `download`(Authorization 헤더) → blob URL. 주소가 장마다 달라 **장마다 preflight(약 0.2s) + 다운로드(약 0.4s)** 왕복 2번, 결과는 메모리 blob으로만 보관
- [x] 썸네일 표시 크기 vs 파일 크기: 480×480·23–35KB, 표시 PC 152px(2배 화면 304px)·모바일 2열 약 180px → **적절** ✅
- [x] Gallery.tsx:27 `loading="lazy"` 누락: 화면 600px 안에 들어올 때만 `<img>`를 만들므로 **불필요(의도된 것)** ✅
- [x] 이미지 주소: 공개는 `id+rendition`으로 고정(브라우저 5분 캐시), 비공개는 매번 새 blob URL(브라우저 HTTP 캐시는 Storage 기본 1시간 적용 가능)
- [x] 무한 스크롤: 하단 800px 전에 48장씩 요청 — 목록 응답 약 1.0–1.7s라 **적절** ✅
- [x] 수백 장 스크롤 시 메모리·끊김 — 6단계에서 모의 600장으로 확인(아래)

### 5단계 개선안 (승인 후 적용)

| 안                                  | 내용                                                                                                                 | 기대 효과                                                                | 비고                                                              |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| ⑩ 서명 주소 묶음 발급               | 목록 48장마다 Edge Function 1번으로 썸네일 서명 주소(유효 1시간)를 한꺼번에 받고 `<img src>`로 Storage에서 직접 받음 | 썸네일당 함수 0.8–2.3s → Storage 약 0.4s, 차례 대기 해소, 함수 호출 1/48 | 버킷은 비공개 유지. 비공개 전환 시 최대 1시간 노출 남음(현재 5분) |
| ⑪ 내 이미지도 서명 주소 묶음        | `createSignedUrls`로 한 번에 받아 `<img loading="lazy">` 사용                                                        | 장당 preflight·인증 다운로드 제거, 브라우저 캐시·지연 로딩 사용          | 본인 RLS로 발급, 서버 코드 추가 없음                              |
| ⑫ (대안) 공개 썸네일 전용 공개 버킷 | 공개 전환 시 썸네일 복사, 비공개 전환 시 삭제                                                                        | CDN 캐시까지 가장 빠름                                                   | 복사·삭제 관리 필요, CDN에 잠시 남음 — 권장 안 함                 |

## 6단계: 화면 반응 속도 ✅

측정: 운영 사이트(비로그인) + 로컬 프로덕션 빌드 모의 로그인(이미지 60·600장). PC는 감속 없음, 모바일은 Pixel 7·CPU 4배 감속. 값은 한 번 누를 때 화면이 바뀌기까지 시간(INP 기준 200ms 이하 = 좋음).

| 동작                    | PC              | 모바일(4배 감속) |
| ----------------------- | --------------- | ---------------- |
| 필터 열기               | —               | 144–296ms ⚠️     |
| 필터 Type 선택·해제     | 32ms            | 56–96ms          |
| 썸네일 → 상세           | 40–48ms         | 96–200ms ⚠️      |
| 상세 → 확대 / 닫기      | 80–88 / 24–32ms | 72–120ms         |
| 상세 닫기               | 24ms            | 104ms            |
| 빌더 열기               | 24–56ms         | 176ms ⚠️         |
| 빌더 유형·옵션 선택     | 40ms            | 64–144ms         |
| 빌더 대상 입력(키 입력) | <16ms           | 80ms             |
| 하트                    | 24ms            | 56–96ms          |
| 확대 휠                 | <16ms           | <16ms            |

- [x] INP 200ms 이하 — **모든 동작 통과**. 가장 무거운 것은 모바일 필터 열기·상세 열기·빌더 열기(처리 100–200ms, 패널 전체를 한 번에 그림)
- [x] 필터 패널 폭 드래그: PC 1.5초 동안 프레임 90개, 33ms 넘는 프레임 0 ✅
- [x] 헤더 숨김·표시 스크롤(60장): PC 끊김 0, 모바일 최대 33–100ms 프레임 3–4개
- [x] 확대 휠: 지연 없음 ✅
- [x] 600장 스크롤: 서명 요청 100장×6회, 메모리 11–21MB, DOM 약 8,000개. PC(감속 없음) p95 17ms·50ms 넘는 프레임 1개 ✅, 모바일 4배 감속 p95 33ms·50ms 넘는 프레임 34개(최대 367ms) ⚠️ — 썸네일을 모두 DOM에 두는 구조라 수천 장이 되면 화면 밖 타일을 빼는 가상화 검토(⑬, 지금은 불필요)

### 6단계 개선 후보 (우선순위 낮음)

- [ ] ⑬ 이미지 수천 장 대비 화면 밖 타일 제외(가상화)
- [ ] ⑭ 모바일 필터·상세·빌더 열기 100–200ms → 패널 내용 지연 렌더링 검토(현재 기준 통과라 보류)

## 7단계: 업로드 ✅

측정: 실제 `uploadImage` 함수를 프로덕션 빌드로 실행, 서버 응답은 모의. 원본 4000×3000 JPEG 5.9MB(잡음이 많아 압축이 어려운 사진). 모바일은 Pixel 7·CPU 4배 감속. "WASM"은 Safari처럼 캔버스가 WebP를 못 만들 때 쓰는 대체 인코더 경로.

| 경우            | 1장 변환   | 화면 멈춤(가장 긴 프레임) | 5장 전체 |
| --------------- | ---------- | ------------------------- | -------- |
| PC · 캔버스     | 0.52s      | 없음 ✅                   | —        |
| PC · WASM       | 0.83s      | **0.53s** ⚠️              | —        |
| 모바일 · 캔버스 | 0.60–0.83s | 0.07–0.1s ✅              | 3.8s     |
| 모바일 · WASM   | 2.8–3.3s   | **2.3–2.4s** ❌           | 15.8s    |

- [x] 큰 이미지 WebP 변환 시간 — Chrome·Android는 장당 1초 안 ✅, WASM 경로는 장당 약 3초(모바일 4배 감속)
- [x] 변환 중 화면 멈춤 — 캔버스 경로는 브라우저가 따로 처리해 멈춤 없음. **WASM 경로는 메인 스레드에서 돌아 장마다 화면이 2초 넘게 굳음** → Safari(iPhone·Mac)는 WebP 캔버스 인코딩을 지원하지 않아 이 경로를 탈 가능성이 높음, 8단계 iPhone에서 확인
- [x] 여러 장 업로드 메모리 — JS 메모리 최대 29MB 후 16MB로 복귀, 장마다 비트맵 해제 ✅. 단 업로드 목록 미리보기가 원본(4000×3000)을 그대로 띄워 5장이면 이미지 메모리 약 240MB로 추정 ⚠️(iPhone에서 탭 재시작 위험, 8단계 확인)
- [x] 요청 흐름: 장당 4회(예약 → 원본 약 1MB → 썸네일 약 47KB → 완료), 한 장씩 차례로. 원본 2048px·품질 0.84. 느린 4G 업로드(750kbps)면 장당 약 11초로 **업로드 시간은 네트워크가 대부분**
- 참고: 개발 서버(`vite`)에서는 WASM 경로가 실패하지만 프로덕션 빌드는 정상

### 7단계 개선 후보

- [ ] ⑮ WASM 인코딩을 Web Worker로 옮기기 — Safari 업로드 중 화면 멈춤 제거 (iPhone 15에서는 문제없음 → 구형 기기 대비용, 우선순위 중간)
- [ ] ⑯ 업로드 목록 미리보기를 작은 크기로 만들어 표시 — 모바일 메모리 절약

## 8단계: 실제 기기 ✅ (iPhone 15만)

> 각 항목을 "빠름 / 조금 느림(1–2초) / 느림(3초 이상) / 오류"로 적고, 이상하면 스크린샷. 와이파이와 모바일 데이터 중 하나로 통일.

| #   | 할 일                                           | 볼 것                                           | 안드로이드 | iPhone | PC  |
| --- | ----------------------------------------------- | ----------------------------------------------- | ---------- | ------ | --- |
| 1   | 로그아웃 상태로 사이트 첫 방문(앱·탭 새로 열기) | 첫 썸네일이 보일 때까지 초, 전부 보일 때까지 초 |            |        |     |
| 2   | 같은 페이지 새로고침                            | 1번보다 빠른지                                  |            |        |     |
| 3   | 로그인 후 메인 화면                             | 내 썸네일이 다 뜰 때까지 초(⑪ 확인)             |            |        |     |
| 4   | 필터 열기 → Type 선택 → 닫기                    | 누를 때 멈칫하는지                              |            |        |     |
| 5   | 썸네일 → 상세 → 확대 → 닫기                     | 열릴 때 멈칫하는지, 큰 이미지 뜨는 데 초        |            |        |     |
| 6   | 빌더 열기 → 옵션 몇 개 → 닫기                   | 멈칫하는지                                      |            |        |     |
| 7   | 갤러리 끝까지 빠르게 스크롤                     | 버벅임·빈 칸 오래 남는지                        |            |        |     |
| 8   | 휴대폰으로 찍은 사진 1장 업로드                 | 업로드 중 화면이 굳는지(⑮), 완료까지 초         |            |        |     |
| 9   | 사진 5장 한꺼번에 업로드                        | 화면 굳음, 탭이 새로고침되는지(⑯), 완료까지 초  |            |        |     |

- [x] iPhone 15 Safari (2026-12-03) — 1–9번 모두 이상 없음(사용자 확인). 빠른 기기라 WASM 업로드 멈춤이 PC 수준(약 0.5s)으로 짧은 것으로 보임 → 구형 iPhone은 미확인
- [ ] 저사양 안드로이드 Chrome — 기기 없음, 보류
- [ ] PC Chrome·Safari — 보류

## 9단계: 개선 후 재측정 ⬜

- [ ] 1단계와 같은 조건 재측정·전후 비교표
- [ ] 검증(format·test·build) 후 main 배포
