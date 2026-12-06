# Art Recipe 외부 서비스

| 서비스                       | 역할                                                                                                 | 적용 상태                                                                         |
| ---------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| GitHub                       | `unicome82/art-recipe` 소스·문서·SQL 보관, Actions 빌드 검사                                         | 사용 중                                                                           |
| Cloudflare Pages             | React/Vite 프런트엔드 배포. GitHub `main` 연결                                                       | 배포 확인. 운영 주소는 `https://artrecipe.pages.dev`                              |
| Supabase Auth                | 세션, Google OAuth, 이메일 매직링크                                                                  | Google 로그인 확인. 이메일 발송 연동은 별도 확인 필요                             |
| Supabase Postgres / Data API | 사용자별 프롬프트, 이미지 정보·설정 스냅샷, RLS, 이미지 용량 40MB·프롬프트 100개 한도, 초대코드 회원 | 기본 마이그레이션 3개 적용, 프롬프트 수정·저장 확인. Storage 전환 SQL도 적용 확인 |
| Supabase Storage             | 비공개 `my-studio-images` 버킷에 WebP 저장본과 썸네일 보관                                           | 마이그레이션 실행 확인. 실제 환경 업로드 검증 필요                                |
| Google Cloud OAuth           | Art Recipe Google 로그인                                                                             | OAuth 클라이언트와 Supabase 연동, 로그인 확인                                     |
| Gmail SMTP / Resend          | Supabase Auth의 가입 확인·비밀번호 재설정 메일 발송                                                  | 베타는 서비스용 Gmail 앱 비밀번호로 연결. 정식 운영 시 도메인과 Resend로 교체     |
| jsDelivr                     | Pretendard 글꼴 제공 (dynamic subset)                                                                | 프런트엔드에서 사용 중                                                            |
| Google Fonts                 | Material Symbols 아이콘 제공 (쓰는 아이콘만 `icon_names`로 요청)                                     | 프런트엔드에서 사용 중                                                            |
| npm Registry                 | 개발·배포 빌드의 npm 의존성 배포                                                                     | 빌드 시 사용                                                                      |

## 이미지 변환과 비용

브라우저가 업로드 전에 긴 변 최대 2048px의 WebP와 최대 480px 썸네일을 생성합니다. 이 경로에서는 별도 이미지 변환 서비스에 요청하지 않습니다. Supabase Free 저장·전송 한도는 그대로 적용됩니다.

Cloudflare R2·Workers·Images 설정은 이전 업로드 구현에 해당합니다. 새 기본 업로드 경로는 Supabase Storage를 사용합니다. 결제, 공개 프로필, 링크 공유는 후속 범위입니다.

## 공개 주소와 설정 식별자

| 항목                                                                  | 주소 또는 값                                                                                    |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Art Recipe 운영 사이트 / Supabase Site URL / Google JavaScript origin | [https://artrecipe.pages.dev](https://artrecipe.pages.dev)                                      |
| 로그인 후 복귀 주소 (Supabase Redirect URLs)                          | `https://artrecipe.pages.dev/`                                                                  |
| GitHub 저장소                                                         | [unicome82/art-recipe](https://github.com/unicome82/art-recipe)                                 |
| Cloudflare 대시보드                                                   | [dash.cloudflare.com](https://dash.cloudflare.com/)                                             |
| Supabase Project URL (`VITE_SUPABASE_URL`)                            | `https://khnnhoyukvftflhwylqu.supabase.co`                                                      |
| Supabase 프로젝트 대시보드                                            | [My Studio 프로젝트](https://supabase.com/dashboard/project/khnnhoyukvftflhwylqu)               |
| Google OAuth 콜백 (Authorized redirect URIs)                          | `https://khnnhoyukvftflhwylqu.supabase.co/auth/v1/callback`                                     |
| Google Auth Platform                                                  | [My Studio OAuth 설정](https://console.cloud.google.com/auth/overview?project=my-studio-516303) |
| Google OAuth 클라이언트 이름                                          | `My Studio Web`                                                                                 |
| Supabase 비공개 이미지 버킷                                           | `my-studio-images`                                                                              |
| Resend 대시보드 / SMTP                                                | [resend.com](https://resend.com/) · `smtp.resend.com:587`                                       |
| 글꼴 CDN                                                              | [cdn.jsdelivr.net](https://cdn.jsdelivr.net/)                                                   |
| 아이콘 CDN                                                            | [fonts.googleapis.com](https://fonts.googleapis.com/) · fonts.gstatic.com                       |
| 패키지 레지스트리                                                     | [registry.npmjs.org](https://registry.npmjs.org/)                                               |

프로젝트 주소와 콜백 URL은 공유 가능한 식별자입니다. 비공개 이미지의 서명 URL, DB 연결 문자열·비밀번호, `service_role` 키, OAuth Client Secret, Resend API 키는 문서에 기록하지 않습니다. Supabase Publishable Key는 공개용이며 여기에는 Cloudflare Pages 변수 이름만 적습니다.

## 배포 설정값

| 위치                       | 설정                                                                                           |
| -------------------------- | ---------------------------------------------------------------------------------------------- |
| Cloudflare Pages 빌드 환경 | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`                                           |
| Supabase Auth              | Pages Site URL과 Redirect URL, Google OAuth Client ID·Secret, 이메일을 사용할 경우 Resend SMTP |
| Supabase SQL Editor        | [Storage 전환 마이그레이션](supabase/migrations/202611300004_supabase_image_storage.sql)       |

실제 시크릿 값은 각 서비스 대시보드에서 관리합니다. 설정 순서는 [README](README.md)에서 확인합니다.
