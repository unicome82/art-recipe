# My Studio

My Studio(가칭)는 외부에서 생성한 AI 이미지를 프롬프트 설정과 함께 보관하는 개인 갤러리입니다. 빌더·갤러리·필터를 통해 각 사용자에게 로그인으로 보호되는 작업 공간을 제공합니다.

## MVP 사용 흐름

1. 이메일 매직링크 또는 Google로 로그인합니다.
2. 빌더에서 스타일·옵션·주제를 선택하고, 생성된 프롬프트를 복사하거나 설정을 저장합니다.
3. 외부 도구에서 생성한 이미지를 업로드하고 저장한 프롬프트에 연결합니다.
4. 내 갤러리에서 옵션별로 필터링하고, 최신·오래된 순 또는 무작위로 탐색합니다.
5. 이미지 상세에서 **이 설정으로 다시 만들기**를 선택해 업로드 당시 설정을 빌더에 불러옵니다.

Free의 초기 한도는 이미지 50장, 저장 프롬프트 10개입니다. 컬렉션과 링크 공유는 2단계, 결제·구독과 공개 프로필은 3단계에 계획합니다.

## 개발

현재 저장소에는 프런트엔드 골격과 프롬프트 빌더가 있습니다. 로그인은 Supabase 프로젝트 설정 후 사용할 수 있습니다. 프롬프트는 계정에 저장됩니다. 이미지 업로드는 Worker 설정 후 사용할 수 있습니다. 운영 배포는 후속 단계입니다.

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

Supabase 프로젝트에 `supabase/migrations/202611300001_create_prompts.sql`을 적용합니다. 로그인한 계정에 프롬프트 옵션과 입력값을 저장하며, 같은 계정으로 다른 기기에서 목록을 불러올 수 있습니다. Free 한도는 계정당 10개입니다.

이전 단계에서 같은 계정으로 브라우저에 저장한 항목이 있으면 저장함의 **이 브라우저의 프롬프트 가져오기**를 선택합니다. 전송된 항목부터 로컬 목록에서 정리하며, 한도에 도달하거나 네트워크 오류가 나면 남은 항목을 다시 가져올 수 있습니다.

## 비공개 이미지 업로드 설정

1. Supabase에 `supabase/migrations/202611300002_create_images.sql`을 적용합니다. 사용자당 이미지 50장 한도와 이미지 조회 RLS를 적용합니다.
2. Cloudflare에 비공개 R2 버킷을 만들고 `worker/wrangler.jsonc`의 이름을 일치시킵니다. 공개 개발 URL과 퍼블릭 도메인은 비활성 상태로 둡니다. Worker의 Images 바인딩을 활성화합니다.
3. Worker에 `APP_ORIGIN`을 프런트엔드의 정확한 origin으로, `SUPABASE_URL`을 프로젝트 URL로 설정합니다. `SUPABASE_SERVICE_ROLE_KEY`는 Worker 시크릿으로 등록합니다. 이 Worker는 Supabase의 JWT 형식 service_role 키를 사용합니다. 키는 프런트엔드 환경에 넣지 않습니다.
4. 프로젝트 루트에서 `npx wrangler deploy --config worker/wrangler.jsonc`로 Worker를 배포하고, Worker의 `/upload` 주소를 프런트엔드의 `VITE_IMAGE_UPLOAD_URL`에 넣습니다. Pages의 빌드 환경에도 동일하게 설정합니다.

JPEG·PNG·WebP를 최대 10MB까지 받습니다. 브라우저가 로그인 토큰과 파일을 Worker에 전송하면 Worker가 권한을 확인하고 비공개 R2에 긴 변 최대 2048px WebP와 긴 변 최대 480px 썸네일을 저장합니다. 연결한 프롬프트 설정은 업로드 시점에 복제되어 원본 프롬프트를 수정하거나 삭제해도 복원할 수 있습니다. 응답이 유실되면 같은 업로드 ID로 재시도합니다. DB 커밋을 확인할 수 없는 오류에서는 정상 파일 삭제를 피하기 위해 객체를 보존하며 Worker 로그에 업로드 ID를 남깁니다.

## 비공개 갤러리 설정

`supabase/migrations/202611300003_private_gallery.sql`을 적용한 뒤 같은 Worker를 다시 배포합니다. 로그인 계정으로 이미지 목록을 가져오고, Worker가 소유권을 확인한 뒤 썸네일과 확대용 WebP를 전달합니다. 이미지 상세에서 **이 설정으로 다시 만들기**를 선택하면 업로드 당시 스냅샷이 새 빌더 초안으로 열립니다.

삭제를 시작하면 새 이미지 요청을 차단합니다. 파일이나 DB 삭제 중 오류가 발생하면 갤러리에서 다시 삭제해 정리를 완료할 수 있습니다.

## Cloudflare Pages 비공개 베타

1. Supabase Auth 설정을 마치고 `supabase/migrations/`의 SQL 파일을 파일명 순서대로 적용합니다. 초대제로 운영하는 동안에는 Supabase Auth에서 신규 가입을 끄고 운영자가 테스트 계정을 미리 초대합니다. Google로 입장할 테스터의 경우 초대한 이메일과 Google 계정이 일치하는지 실제 환경에서 확인합니다.
2. 비공개 R2와 Images 바인딩을 연결한 Worker를 배포합니다. Worker의 `APP_ORIGIN`과 Supabase Auth의 Site URL 및 허용 리디렉션 URL에 베타 프런트엔드 주소를 등록합니다.
3. Cloudflare Pages에서 저장소 루트를 빌드 루트로 지정하고, Node.js 22, 빌드 명령 `npm run build`, 출력 디렉터리 `dist`를 사용합니다. `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_IMAGE_UPLOAD_URL`을 빌드 환경에 설정합니다.
4. 배포 주소에서 계정 두 개로 로그인·로그아웃·세션 복원, 프롬프트 저장, 이미지 업로드, 상대 계정의 비공개 이미지 접근 차단, 설정 복원, 파일 삭제를 검증합니다. 계정 메뉴의 Free 사용량과 서버 한도(이미지 50장·프롬프트 10개), 모바일 및 한국어·영어 화면도 확인합니다.

사용량은 계정의 DB 목록을 기준으로 표시합니다. 삭제가 중단되어 정리가 남은 이미지는 재시도 후 삭제가 완료될 때까지 사용량에 포함됩니다.
