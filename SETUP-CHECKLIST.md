# Art Recipe 설정 체크리스트

현재 진행 위치는 **5. Supabase Storage 전환**입니다.

## 1. GitHub

- [x] `unicome82/my-studio`의 `main`에 앱, Worker, SQL 마이그레이션 올리기

## 2. Supabase

- [x] **New organization**에서 이름 `studio`, 플랜 **Free**, 용도 **Personal** 선택. 나머지 설문은 선택 사항
- [x] 조직 안에서 **New project** → 이름 `my-studio` → DB 비밀번호와 리전 설정
- [x] Project URL과 Publishable Key 확인
- [x] **SQL Editor**에서 마이그레이션 순서대로 실행
  1. [프롬프트 저장](supabase/migrations/202611300001_create_prompts.sql)
  2. [이미지 업로드](supabase/migrations/202611300002_create_images.sql)
  3. [비공개 갤러리](supabase/migrations/202611300003_private_gallery.sql)

## 3. 이메일 로그인

- [x] 베타 메일 발송: 서비스용 Gmail(2단계 인증 + 앱 비밀번호)을 Supabase Auth SMTP(`smtp.gmail.com:587`)에 연결, 가입 확인·비밀번호 재설정 템플릿 한국어로 변경
- [ ] (정식 운영) 도메인 구입 후 Resend에서 발신 도메인 추가 → DNS 레코드 등록 → Verified 확인
- [ ] Supabase Auth의 SMTP에 `smtp.resend.com`, 포트 `587`, 사용자 `resend`, Resend API 키, 검증된 발신 주소 입력
- [ ] Supabase에서 이메일 로그인 활성화

## 4. Google 로그인

- [x] Google Cloud에서 웹 애플리케이션용 OAuth 클라이언트 생성
- [x] Google의 승인된 리디렉션 URI에 Supabase Google 공급자 화면에 나온 콜백 URL 추가
- [x] Google Client ID와 Client Secret을 Supabase에 입력하고 Google 공급자 활성화
- [ ] Google 앱이 Testing 상태라면 테스터 이메일 추가

## 5. Supabase Storage와 브라우저 변환

- [x] Supabase SQL Editor에서 [Storage 전환 마이그레이션](supabase/migrations/202611300004_supabase_image_storage.sql) 실행
- [ ] Storage에서 비공개 `my-studio-images` 버킷 생성 확인

## 6. Cloudflare Pages

- [x] GitHub `unicome82/my-studio`의 `main` 연결과 첫 배포
- [x] Supabase 공개 환경 변수 연결과 Google 로그인 확인
- [ ] Storage 전환 코드가 포함된 버전으로 재배포
- [ ] JPEG/PNG 한 장으로 업로드·미리보기·확대·삭제 확인

## 7. 비공개 베타

- [ ] SQL Editor에서 [Free 한도 상향](supabase/migrations/202612010003_raise_free_limits.sql) → [초대코드](supabase/migrations/202612010004_invite_codes.sql) → [초대코드 관리자](supabase/migrations/202612020001_invite_admin.sql) → [이용자 목록](supabase/migrations/202612020002_list_studio_members.sql) → [계정 중지](supabase/migrations/202612020003_member_suspension.sql) → [초대 상세](supabase/migrations/202612020004_invite_details.sql) → [이미지 용량 한도](supabase/migrations/202612020005_image_storage_quota.sql) → [초대코드 삭제](supabase/migrations/202612020006_delete_invite_code.sql) → [관리자 게시물 관리](supabase/migrations/202612020007_admin_moderation.sql) → [작성자 이용 정지](supabase/migrations/202612020008_suspend_image_owner.sql) → [회원 탈퇴](supabase/migrations/202612020009_delete_my_account.sql) → [탈퇴 코드 삭제](supabase/migrations/202612020010_delete_left_invite_code.sql) → [초대 없는 가입 차단](supabase/migrations/202612020011_require_invite_on_signup.sql) → [초대 링크 확인](supabase/migrations/202612020012_check_invite_code.sql) → [공개 이미지 상세 설정](supabase/migrations/202612020013_public_image_settings.sql) → [미등록 계정 정리](supabase/migrations/202612020014_cleanup_unjoined_accounts.sql) → [상세 설정 로그인 전용](supabase/migrations/202612020015_public_image_settings_signed_in.sql) → [중지 코드 정리](supabase/migrations/202612020016_cleanup_stopped_invite_codes.sql) 순서로 실행, 이후 Authentication → Hooks → Before User Created에 `hook_require_invite_on_signup` 연결 — **Pages 재배포 전에 실행**
- [ ] 본인 계정을 `studio_admins`에 등록하고 계정 메뉴의 초대 관리 확인
- [ ] 초대코드 발급 후 테스트 계정 2개로 코드 등록·미등록 차단 확인
- [ ] 이메일 매직링크와 Google 로그인 확인
- [ ] 이미지 업로드, 계정 간 접근 차단, 설정 복원, 삭제·사용량 확인

## 8. 보안·성능 점검

- [ ] SQL Editor에서 순서대로 실행
  1. [프롬프트 크기 제한](supabase/migrations/202612010001_limit_prompt_sizes.sql)
  2. [공개 갤러리 서버 정렬·필터](supabase/migrations/202612010002_public_gallery_paging.sql) — **Pages 재배포 전에 실행**
- [ ] Edge Functions의 `public-image` 코드 갱신 후 Deploy (2026-12-03 썸네일 묶음 응답 추가 — [대시보드](https://supabase.com/dashboard/project/khnnhoyukvftflhwylqu/functions/public-image/code)에서 `supabase/functions/public-image/index.ts` 전체를 붙여 넣고 Deploy)
- [ ] Cloudflare Turnstile 위젯 생성 → Site Key를 Pages 환경 변수 `VITE_TURNSTILE_SITE_KEY`에, Secret Key를 Supabase Auth의 Bot and Abuse Protection(CAPTCHA, Turnstile)에 입력
- [ ] Supabase Auth의 Rate Limits 확인(이메일 발송·로그인 요청)
- [x] SMTP 연결 (베타: Gmail, 정식 운영 시 Resend로 교체)
- [ ] Supabase Advisors의 Security·Performance 경고 확인
- [ ] 사용하지 않는 Cloudflare Worker `my-studio-upload` 비활성화 또는 삭제, Pages의 `VITE_IMAGE_UPLOAD_URL` 제거

자세한 절차는 [README.md](README.md)에 있습니다. 비밀번호와 비밀 키는 각 서비스 설정 화면에 직접 입력합니다.
