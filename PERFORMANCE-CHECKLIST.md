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

## 대기 중 개선 (9단계에서 적용)

- [ ] ③ 빌더·업로드·초대 관리·계정 메뉴 지연 로딩 (App.js -30–40%)
- [ ] ④ 현재 언어 문구만 받기 (gzip -11–14KB)
- [ ] ⑤ Supabase realtime 제외 — 보류 권장
- [ ] ⑧ 회원 확인 중 공개 목록 미리 요청
- [ ] ⑨ 본 필터 조합 결과 메모리 보관

## 3단계: 서버 요청 흐름 ✅

- [x] 요청 순서: 로그인 시 index.js → 세션 → **studio_membership** → **App.js** → 목록 6개 동시 → 썸네일 (4단 직렬)
- [x] 회원 확인과 App.js·목록 요청을 동시에 시작 가능 (회원 확인 시간 약 0.4–0.8s 절약 예상)
- [x] 필터·정렬 변경 1회당 요청 1회, 이전 요청은 취소됨 — 중복 없음 ✅
- [x] 즐겨찾기: favorites 조회는 접속 시 1회, 화면 진입 시 list_studio_images를 48개 단위로 한꺼번에 요청
- [x] Supabase 첫 연결 미리 열기(preconnect) 없음, 요청 주소마다 preflight 1회(1시간 캐시)
- [x] 로그인 시 내 이미지는 이미지마다 인증 다운로드 + preflight → 5단계에서 확인

## 4단계: Supabase DB·서버 👤

- [ ] Advisors → Performance
- [ ] Advisors → Security
- [ ] 함수 응답 시간 (list_public_images 등)
- [ ] public-image Edge Function 응답 시간·캐시 헤더
- [ ] Free 플랜 한도 대비 사용량

## 5단계: 갤러리 이미지 ⬜

- [ ] 썸네일 표시 크기 vs 파일 크기
- [ ] Gallery.tsx:27 loading="lazy" 누락 이유
- [ ] 이미지 주소가 매번 바뀌어 캐시 불가인지
- [ ] 수백 장 스크롤 시 메모리·끊김
- [ ] 무한 스크롤 시점(800px 전) 적절성

## 6단계: 화면 반응 속도 ⬜

- [ ] INP 200ms 이하
- [ ] 필터·상세·빌더·하트 끊김
- [ ] 필터 패널 폭 드래그 시 재배치
- [ ] 헤더 숨김·표시 스크롤
- [ ] 확대 핀치·휠

## 7단계: 업로드 ⬜

- [ ] 큰 이미지 WebP 변환 시간
- [ ] 변환 중 화면 멈춤(메인 스레드 여부)
- [ ] 여러 장 업로드 메모리

## 8단계: 실제 기기 👤

- [ ] 저사양 안드로이드 Chrome
- [ ] iPhone Safari
- [ ] PC Chrome·Safari

## 9단계: 개선 후 재측정 ⬜

- [ ] 1단계와 같은 조건 재측정·전후 비교표
- [ ] 검증(format·test·build) 후 main 배포
