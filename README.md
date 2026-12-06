# Art Recipe

Art Recipe는 외부에서 생성한 AI 이미지를 프롬프트 설정과 함께 보관하는 개인 갤러리입니다. 빌더·갤러리·필터를 통해 각 사용자에게 로그인으로 보호되는 작업 공간을 제공합니다.

## MVP 사용 흐름

1. 이메일 매직링크 또는 Google로 로그인합니다.
2. 빌더에서 스타일·옵션·주제를 선택하고, 생성된 프롬프트를 복사하거나 설정을 저장합니다.
3. 외부 도구에서 생성한 이미지를 업로드하고 저장한 프롬프트에 연결합니다.
4. 내 갤러리에서 옵션별로 필터링하고, 최신·오래된 순 또는 무작위로 탐색합니다.
5. 이미지 상세에서 **이 설정으로 다시 만들기**를 선택해 업로드 당시 설정을 빌더에 불러옵니다.

가입은 초대코드가 있는 계정만 할 수 있습니다. 간편 로그인은 Google만 제공합니다. 가입은 **유효한 초대 링크로 들어온 경우에만** 가입 화면이 보이고(링크를 여는 순간 코드를 확인해 만료·사용 완료·삭제된 코드면 안내와 함께 로그인 화면만 표시), 그 밖에는 로그인 화면만 보입니다. 서버에서도 Auth Hook(Before User Created, `hook_require_invite_on_signup`)이 유효한 초대코드 없는 이메일 가입을 거부합니다. 이메일 가입은 비밀번호(8자 이상)를 정하고 확인 메일을 한 번 열면 완료됩니다. 가입할 때 초대코드가 계정에 함께 저장되므로 확인 메일을 다른 브라우저에서 열어도 이메일·비밀번호로 로그인하면 자동으로 가입됩니다. 비밀번호를 잊으면 **비밀번호를 잊으셨나요?**로 재설정 링크(요청한 브라우저에서 열기)를 받아 새 비밀번호를 정합니다. 이메일 계정은 계정 메뉴의 **비밀번호 변경** 팝업에서 현재 비밀번호를 확인한 뒤 새 비밀번호로 바꿉니다(Google 계정은 비밀번호 없음). 관리자가 아닌 이용자는 계정 메뉴의 **회원 탈퇴**에서 이메일을 입력해 탈퇴하며, 이미지 파일·이미지·프롬프트·회원 기록이 모두 삭제됩니다. 탈퇴한 이용자가 쓴 코드는 초대 관리에 "탈퇴한 이용자"로 표시되며 삭제할 수 있습니다(탈퇴자 정보는 남기지 않음). 메일 링크는 보안 방식(PKCE) 때문에 요청한 브라우저에서만 로그인이 완료됩니다. Free 이미지 저장 용량(큰 이미지와 썸네일 합계)과 저장 프롬프트 한도는 [Free 설정](config/free-plan.ts)에서 관리합니다. 초대 링크로 들어온 로그인 화면에는 초대코드와 복사 버튼이 표시되어, 다른 브라우저나 앱에서 로그인을 마칠 때 코드를 입력할 수 있습니다. 계정 메뉴의 **요금제 변경하기**에서 Free·Pro·Studio 요금제를 미리 볼 수 있으며, 유료 요금제는 아직 판매하지 않습니다. 컬렉션과 링크 공유는 2단계, 결제·구독과 공개 프로필은 3단계에 계획합니다.

## 개발

현재 저장소에는 프런트엔드 골격과 프롬프트 빌더가 있습니다. 로그인은 Supabase 프로젝트 설정 후 사용할 수 있습니다. 프롬프트는 계정에 저장됩니다. 이미지 업로드는 Supabase Storage 전환 SQL을 적용한 뒤 사용할 수 있습니다. Cloudflare Pages에 배포되어 있습니다.

Node.js 22 이상과 npm을 사용합니다.

```sh
npm ci
npm run dev
```

```sh
npm run format:check
npm test
npm run build
```

- [서비스 명세](MY-STUDIO.md)
- [프롬프트 빌더 명세](PROMPT-BUILDER.md)
- [개발 지침](AGENTS.md)

- [Markdown 파일 목록](DOCS.md)

## Supabase 로그인 설정

1. `.env.example`을 `.env.local`로 복사하고 Supabase 프로젝트 URL과 공개용 publishable key를 입력합니다. Cloudflare Pages에서는 같은 변수를 빌드 환경에 설정합니다. 서비스 역할 키와 OAuth·SMTP 자격증명은 각 서비스의 관리 화면에 입력합니다.
2. Supabase Auth의 **URL Configuration**에 운영 사이트 URL과 실제 개발·운영 콜백 URL(예: `http://localhost:5173/`)을 등록합니다. PKCE 매직링크는 요청한 브라우저에서 열어야 합니다.
3. 이메일 로그인을 활성화합니다. 외부 사용자에게 인증 메일을 보내려면 Supabase Auth에서 Resend SMTP와 인증된 발신 주소를 설정합니다. 매직링크 이메일 템플릿에는 Supabase의 확인 URL을 유지합니다.
4. Supabase Auth에서 Google 공급자를 활성화하고 Google OAuth 클라이언트 정보를 등록합니다. Google Cloud에서 승인된 리디렉션 URI로 Supabase에 표시된 Auth 콜백 URL을 등록합니다.

## 프롬프트 저장 설정

Supabase 프로젝트에 프롬프트 테이블 마이그레이션을 순서대로 적용합니다. Free 한도는 [설정 파일](config/free-plan.ts)에서 관리하며, 운영 배포 시 Supabase에 동기화됩니다. 로그인한 계정에 프롬프트 옵션과 입력값을 저장하며, 같은 계정으로 다른 기기에서 목록을 불러올 수 있습니다.

이전 단계에서 같은 계정으로 브라우저에 저장한 항목이 있으면 저장함의 **이 브라우저의 프롬프트 가져오기**를 선택합니다. 전송된 항목부터 로컬 목록에서 정리하며, 한도에 도달하거나 네트워크 오류가 나면 남은 항목을 다시 가져올 수 있습니다.

### Free 한도 자동 배포 설정

[Supabase SQL Editor](https://supabase.com/dashboard/project/khnnhoyukvftflhwylqu/sql/new)에서 [한도 설정 마이그레이션](supabase/migrations/202612060002_configurable_free_plan.sql)을 실행합니다. 마이그레이션은 첫 동기화까지 현재 운영 한도를 유지합니다. 그다음 아래 SQL에서 비밀번호를 고유한 강한 값으로 바꿔 실행합니다. 비밀번호는 GitHub 시크릿에만 저장합니다.

```sql
create role artrecipe_quota_deploy login
  password 'REPLACE_WITH_A_STRONG_PASSWORD'
  in role artrecipe_quota_writer;
```

[GitHub Actions Secrets](https://github.com/unicome82/art-recipe/settings/secrets/actions)에서 다음 두 시크릿을 추가합니다.

- `QUOTA_DATABASE_URL`에는 [Supabase Connect](https://supabase.com/dashboard/project/khnnhoyukvftflhwylqu?showConnect=true)의 **Session pooler** 연결 주소를 사용합니다. 사용자 이름을 `artrecipe_quota_deploy.khnnhoyukvftflhwylqu`로 교체하고, 그 역할의 비밀번호를 URL 인코딩해 넣습니다. 포트는 `5432`, DB 이름은 `postgres`이며, 주소 끝에 `?sslmode=require`를 붙입니다.
- `PAGES_DEPLOY_HOOK`에는 [Cloudflare Pages 프로젝트](https://dash.cloudflare.com/?to=/0f473d734d87c69f47db6c81d4f8785b/pages/view/artrecipe)의 **Settings → Build → Deploy hooks**에서 `main` 대상으로 생성한 URL을 넣습니다.

같은 Cloudflare 프로젝트의 **Settings → Build**에서 Production 자동 배포를 끄고, Production 빌드 환경 변수 `NODE_VERSION`을 `22`로 지정합니다. 빌드 명령을 `npm run build:production`으로 설정합니다. 이후 `main`에 푸시하면 GitHub Actions가 검증, Supabase 한도 반영, Pages 훅 요청 순으로 실행합니다. Cloudflare 빌드는 Supabase 값과 해당 커밋의 설정이 일치할 때만 진행합니다. 다음 변경부터는 `config/free-plan.ts`의 `prompts` 또는 `storageMiB` 값을 수정합니다. 한도를 낮춰도 기존 데이터는 보존됩니다.

## 이전 Cloudflare R2 업로드 설정

1. Supabase에 `supabase/migrations/202611300002_create_images.sql`을 적용합니다. 사용자당 이미지 50장 한도와 이미지 조회 RLS를 적용합니다.
2. Cloudflare에 비공개 R2 버킷을 만들고 `worker/wrangler.jsonc`의 이름을 일치시킵니다. 공개 개발 URL과 퍼블릭 도메인은 비활성 상태로 둡니다. Worker의 Images 바인딩을 활성화합니다.
3. Worker에 `APP_ORIGIN`을 프런트엔드의 정확한 origin으로, `SUPABASE_URL`을 프로젝트 URL로 설정합니다. `SUPABASE_SERVICE_ROLE_KEY`는 Worker 시크릿으로 등록합니다. 이 Worker는 Supabase의 JWT 형식 service_role 키를 사용합니다. 키는 프런트엔드 환경에 넣지 않습니다.
4. 프로젝트 루트에서 `npx wrangler deploy --config worker/wrangler.jsonc`로 Worker를 배포하고, Worker의 `/upload` 주소를 프런트엔드의 `VITE_IMAGE_UPLOAD_URL`에 넣습니다. Pages의 빌드 환경에도 동일하게 설정합니다.

JPEG·PNG·WebP를 최대 10MB까지 받습니다. 브라우저가 로그인 토큰과 파일을 Worker에 전송하면 Worker가 권한을 확인하고 비공개 R2에 긴 변 최대 2048px WebP와 긴 변 최대 480px 썸네일을 저장합니다. 연결한 프롬프트 설정은 업로드 시점에 복제되어 원본 프롬프트를 수정하거나 삭제해도 복원할 수 있습니다. 응답이 유실되면 같은 업로드 ID로 재시도합니다. DB 커밋을 확인할 수 없는 오류에서는 정상 파일 삭제를 피하기 위해 객체를 보존하며 Worker 로그에 업로드 ID를 남깁니다.

## 이전 Worker의 비공개 갤러리 설정

`supabase/migrations/202611300003_private_gallery.sql`을 적용한 뒤 같은 Worker를 다시 배포합니다. 로그인 계정으로 이미지 목록을 가져오고, Worker가 소유권을 확인한 뒤 썸네일과 확대용 WebP를 전달합니다. 이미지 상세에서 **이 설정으로 다시 만들기**를 선택하면 업로드 당시 스냅샷이 새 빌더 초안으로 열립니다.

삭제를 시작하면 새 이미지 요청을 차단합니다. 파일이나 DB 삭제 중 오류가 발생하면 갤러리에서 다시 삭제해 정리를 완료할 수 있습니다.

## Cloudflare Pages 비공개 베타

Supabase Auth를 설정하고 `supabase/migrations/`의 SQL 파일을 파일명 순서대로 적용합니다. 초대제로 운영할 때는 신규 가입을 끄고 운영자가 테스트 계정을 초대합니다. Pages는 저장소 루트, Node.js 22, 빌드 명령 `npm run build`, 출력 디렉터리 `dist`를 사용합니다. 빌드 환경에 `VITE_SUPABASE_URL`과 `VITE_SUPABASE_PUBLISHABLE_KEY`를 설정합니다.

배포 주소에서 두 계정의 로그인·로그아웃, 프롬프트 저장, 이미지 업로드, 상대 계정의 접근 차단, 설정 복원, 파일 삭제를 검증합니다. 사용량은 계정의 DB 목록 기준입니다. 미완료 항목도 정리 전까지 사용량에 포함됩니다.

## 카드 등록 없이 비공개 이미지 업로드 사용하기

Supabase SQL Editor에서 기존 3개 마이그레이션에 이어 [Storage 전환 SQL](supabase/migrations/202611300004_supabase_image_storage.sql)을 한 번 실행한 뒤 이 버전으로 Pages를 재배포합니다. SQL이 비공개 버킷과 접근 정책을 생성합니다. Google 로그인에 쓰는 두 Supabase 환경 변수를 그대로 사용합니다. 브라우저 변환과 Supabase Storage는 `VITE_IMAGE_UPLOAD_URL` 없이 작동합니다.

업로드 파일명은 영문·숫자·하이픈·밑줄을 사용하며 저장 확장자는 `.webp`입니다. 같은 계정에서 대소문자와 확장자를 제외한 이름을 고유하게 유지하려면 [파일명 검증 마이그레이션](supabase/migrations/202611300005_unique_image_names.sql)을 적용합니다.

실패한 업로드는 같은 화면에서 재시도할 수 있습니다. 화면을 닫은 뒤에는 갤러리에 표시되는 미완료 항목을 삭제해 한도와 파일을 정리할 수 있습니다. 이전 R2 이미지 행은 Storage 갤러리에서 제외됩니다.

[외부 서비스 목록](EXTERNAL-SERVICES.md)

## 초대코드와 Free 한도

1. Supabase SQL Editor에서 [Free 한도 상향](supabase/migrations/202612010003_raise_free_limits.sql), [초대코드](supabase/migrations/202612010004_invite_codes.sql), [초대코드 관리자](supabase/migrations/202612020001_invite_admin.sql), [이용자 목록](supabase/migrations/202612020002_list_studio_members.sql), [계정 중지](supabase/migrations/202612020003_member_suspension.sql), [초대 상세](supabase/migrations/202612020004_invite_details.sql), [이미지 용량 한도](supabase/migrations/202612020005_image_storage_quota.sql), [초대코드 삭제](supabase/migrations/202612020006_delete_invite_code.sql), [관리자 게시물 관리](supabase/migrations/202612020007_admin_moderation.sql), [작성자 이용 정지](supabase/migrations/202612020008_suspend_image_owner.sql), [회원 탈퇴](supabase/migrations/202612020009_delete_my_account.sql), [탈퇴 코드 삭제](supabase/migrations/202612020010_delete_left_invite_code.sql), [초대 없는 가입 차단](supabase/migrations/202612020011_require_invite_on_signup.sql), [초대 링크 확인](supabase/migrations/202612020012_check_invite_code.sql)을 순서대로 실행한 뒤 Pages를 배포합니다. 초대코드 SQL을 실행하기 전에 배포하면 로그인한 사용자가 초대 확인 오류 화면에 머뭅니다.
2. 초대코드 SQL은 실행 시점에 이미 있는 계정을 모두 회원으로 등록합니다. 원하지 않는 계정은 실행 전에 삭제합니다.
3. 관리자 계정을 지정합니다: `insert into public.studio_admins (user_id) select id from auth.users where email = '관리자 이메일';` 관리자 계정의 계정 메뉴에만 **초대 관리** 버튼이 보입니다. 상단의 **초대코드 발급** 버튼으로 1명용 코드를 자동 생성(30일 유효)하고 링크를 복사합니다. 발급한 코드는 목록에 쌓이며, 유효기간(발급일 ~ 만료일)을 함께 보여 주고, 사용 전에는 링크 복사·삭제(바로 목록에서 제거)를, 가입자가 생기거나 만료된 뒤에는 상태(사용 완료·만료됨)만 보여 줍니다. 가입한 이용자는 계정 행에서 중지·재개합니다. 예전에 중지한 코드는 유효기간 없이 "중지됨"으로 남으며, 가입자가 없으면 삭제할 수 있습니다. 사용된 코드 아래에는 가입한 계정이 표시되며, 계정 오른쪽 접기 버튼으로 가입일·최근 접속·저장 이미지(개수·용량)·프롬프트 수를 펼칩니다(기본 접힘). 관리자 계정은 맨 아래 **관리자** 항목에 표시합니다. 관리자가 다른 이용자의 이미지 상세를 열면 상단에 **관리자 툴바**(게시 중단·작성자 이용 정지·영구 삭제)가 보입니다. 숨긴 이미지는 비공개가 되어 올린 사람이 다시 공개할 수 없고, 초대 관리의 **숨긴 이미지**에서 숨김 해제·삭제합니다. 계정을 중지하면 그 계정의 공개 이미지가 자동으로 숨겨지고, 재개하면 다시 공개됩니다. 초대 이용자는 관리자를 제외하고 전체 20명까지 가입할 수 있습니다. 이용자 목록에서 관리자를 제외한 계정을 중지·재개할 수 있으며, 중지된 계정은 프롬프트 저장·이미지 업로드를 할 수 없고 초대코드로도 풀 수 없습니다. SQL Editor에서 직접 발급할 수도 있습니다. 예: `insert into public.invite_codes (code, max_uses, expires_at, note) values ('ART-2026', 20, null, '1차 베타');` 코드는 영문 대문자·숫자·하이픈 4–32자이며 입력은 대소문자를 구분하지 않습니다.
4. 초대 링크는 `https://artrecipe.pages.dev/?invite=ART-2026` 형식입니다. 로그아웃 상태로 열면 초대 안내가 있는 로그인 화면이 뜨고, 로그인하면 코드가 자동으로 등록되어 바로 가입됩니다. 한 코드로 여러 명이 동시에 가입해도 인원 한도까지만 가입됩니다.
5. 사용 현황은 `select * from public.invite_codes;`와 `select * from public.studio_members;`로 확인합니다. 잘못된 코드는 계정당 1시간에 10회까지 시도할 수 있습니다.

## 공개 갤러리 배포

1. 기존 마이그레이션 다음으로 [공개 갤러리 SQL](supabase/migrations/202611300006_public_gallery.sql)을 적용합니다.
2. 같은 Supabase 프로젝트에 `supabase functions deploy public-image --project-ref <project-ref> --no-verify-jwt`로 이미지 제공 함수를 배포합니다.
3. Cloudflare Pages를 배포합니다. 새 업로드 화면의 기본값은 공개이며, 기존 이미지와 이전 클라이언트의 업로드는 기존 공개 범위를 유지합니다. Storage 버킷은 비공개 상태를 유지합니다.
