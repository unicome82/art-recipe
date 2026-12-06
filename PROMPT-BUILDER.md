# Art Recipe 프롬프트 빌더 명세

> **옵션 셋팅 상태: 진행 중** — 완료되면 “완료”로 바꾸고, 이후 `reference/**/prompt.md`는 변경하지 않는다.

## 1. 목표

프롬프트 빌더는 옵션과 주제로 외부 도구에 복사할 영문 프롬프트를 생성한다. 기존 갤러리 시안 생성 규칙을 재사용하며, 사용자는 설정을 계정에 저장하고 외부 제작 이미지를 그 설정에 연결할 수 있다.

- AI API·데이터베이스 불필요
- 기존 React + TypeScript + SCSS 및 디자인 시스템 재사용
- 옵션 ID·카테고리·표시명·Cue는 `reference/**/prompt.md` **한 곳에서만 관리**

## 2. 선택 라이브러리

각 항목은 영문 표시명과 고유 ID를 가진다. 빌더는 유형별로 아래 카테고리만 사용한다: 일러스트 Style·Color·Tone, 사진 Photo Style·Photo Technique·Color·Tone, 디자인 Format·Style·Graphic·Color·Tone, 모든 유형 공통 Typography 스위치·문구. 모든 유형에 Depiction(피사체)·Background(배경)·Depth를 둔다. Texture는 갤러리 이미지의 필터·상세 프롬프트에만 쓴다.

- **Illustration Style (22):** [Botanical Illustration](reference/botanicalillustration/prompt.md), [Childlike Illustration](reference/childlikeillustration/prompt.md), [Contemporary Flat Illustration](reference/contemporaryflat/prompt.md), [Continuous Line](reference/continuousline/prompt.md), [Editorial Illustration](reference/editorialillustration/prompt.md), [Expressionism](reference/expressionism/prompt.md), [Geometric Illustration](reference/geometricillustration/prompt.md), [Grunge](reference/grunge/prompt.md), [Impressionism](reference/impressionism/prompt.md), [Isometric Illustration](reference/isometric/prompt.md), [Maximalism](reference/maximalism/prompt.md), [Mid-century Modern](reference/midcentury/prompt.md), [Minimalism](reference/minimalism/prompt.md), [Naive Folk Art](reference/naivefolk/prompt.md), [Outline Illustration](reference/outlineillustration/prompt.md), [Paper Cutout](reference/papercutout/prompt.md), [Pixel Art](reference/pixelart/prompt.md), [Pop Art](reference/popart/prompt.md), [Psychedelic Art](reference/psychedelicart/prompt.md), [Risograph](reference/risograph/prompt.md), [Surrealism](reference/surrealism/prompt.md), [Y2K](reference/y2k/prompt.md).
- **Photo Style (8, 필수·기본 Editorial):** [Editorial](reference/options/photography/editorial/prompt.md), [Fashion](reference/options/photography/fashion/prompt.md), [Cinematic](reference/options/photography/cinematic/prompt.md), [Minimal](reference/options/photography/minimal/prompt.md), [Fine Art](reference/options/photography/fineart/prompt.md), [Street](reference/options/photography/street/prompt.md), [Still Life](reference/options/photography/stilllife/prompt.md), [Abstract](reference/options/photography/abstract/prompt.md). 피사체 장르는 Subject 입력이 맡는다.
- **Photo Technique (11, 선택):** [Film](reference/options/phototechnique/film/prompt.md), [Lo-fi](reference/options/phototechnique/lofi/prompt.md), [Flash](reference/options/phototechnique/flash/prompt.md), [Polaroid](reference/options/phototechnique/polaroid/prompt.md), [Disposable](reference/options/phototechnique/disposable/prompt.md), [Expired Film](reference/options/phototechnique/expiredfilm/prompt.md), [Cross Process](reference/options/phototechnique/crossprocess/prompt.md), [Silver Gelatin](reference/options/phototechnique/silvergelatin/prompt.md), [Pictorialism](reference/options/phototechnique/pictorialism/prompt.md), [Newsprint](reference/options/phototechnique/newsprint/prompt.md), [Medium Format](reference/options/phototechnique/mediumformat/prompt.md). 촬영 기법만 다루고 대비는 Tone, 흑백은 Color가 맡는다.
- **Design Format (13):** [App Screen](reference/design/format/appscreen/prompt.md), [Character](reference/design/format/character/prompt.md), [Emblem](reference/design/format/emblem/prompt.md), [Greeting Card](reference/design/format/greetingcard/prompt.md), [Icon Set](reference/design/format/iconset/prompt.md), [Infographic](reference/design/format/infographic/prompt.md), [Logo](reference/design/format/logo/prompt.md), [Packaging](reference/design/format/packaging/prompt.md), [Pattern](reference/design/format/pattern/prompt.md), [Poster](reference/design/format/poster/prompt.md), [Product](reference/design/format/product/prompt.md), [Signage](reference/design/format/signage/prompt.md), [Website](reference/design/format/website/prompt.md).
- **Design Style (11, 필수·기본 Minimalism):** [Minimalism](reference/design/style/minimalist/prompt.md), [Maximalism](reference/design/style/maximalism/prompt.md), [Swiss](reference/design/style/swiss/prompt.md), [Art Deco](reference/design/style/artdeco/prompt.md), [Mid-century](reference/design/style/midcentury/prompt.md), [Brutalism](reference/design/style/brutalist/prompt.md), [Y2K](reference/design/style/y2k/prompt.md), [Avant-Garde](reference/design/style/avantgarde/prompt.md), [Retro](reference/design/style/retro/prompt.md), [Futurism](reference/design/style/futurism/prompt.md), [Postmodernism](reference/design/style/postmodernism/prompt.md).
- **Design Graphic (10, 선택):** [Geometric](reference/design/graphic/geometric/prompt.md), [Abstract](reference/design/graphic/abstract/prompt.md), [Risograph](reference/design/graphic/risograph/prompt.md), [Halftone](reference/design/graphic/halftone/prompt.md), [Gradient](reference/design/graphic/gradient/prompt.md), [Glassmorphism](reference/design/graphic/glassmorphism/prompt.md), [Chrome](reference/design/graphic/chrome/prompt.md), [Collage](reference/design/graphic/collage/prompt.md), [3D](reference/design/graphic/3d/prompt.md), [Generative](reference/design/graphic/generative/prompt.md). 그래픽 표현만 다루고 색 팔레트(Iridescent 등)는 Color가 맡는다.
- **Color (15):** [Analogous](reference/options/color/analogous/prompt.md), [Grayscale](reference/options/color/blackwhite/prompt.md), [Complementary](reference/options/color/complementary/prompt.md), [Cool](reference/options/color/cool/prompt.md), [Duotone](reference/options/color/duotone/prompt.md), [Earthy](reference/options/color/earthy/prompt.md), [Iridescent](reference/options/color/iridescent/prompt.md), [Monochrome](reference/options/color/monochrome/prompt.md), [Muted](reference/options/color/muted/prompt.md), [Neon](reference/options/color/neon/prompt.md), [Neutral + Accent](reference/options/color/neutralaccent/prompt.md), [Pastel](reference/options/color/pastel/prompt.md), [Primary Colors](reference/options/color/primarycolors/prompt.md), [Vivid](reference/options/color/vivid/prompt.md), [Warm](reference/options/color/warm/prompt.md).
- **Tone (14, 기본 미선택):** [High Key](reference/options/tone/highkey/prompt.md), [Low Key](reference/options/tone/lowkey/prompt.md), [High Contrast](reference/options/tone/highcontrast/prompt.md), [Low Contrast](reference/options/tone/lowcontrast/prompt.md), [Faded](reference/options/tone/faded/prompt.md), [Matte](reference/options/tone/matte/prompt.md), [Soft](reference/options/tone/soft/prompt.md), [Hazy](reference/options/tone/hazy/prompt.md), [Backlit](reference/options/tone/backlit/prompt.md), [Dramatic](reference/options/tone/dramatic/prompt.md), [Moody](reference/options/tone/moody/prompt.md), [Calm](reference/options/tone/calm/prompt.md), [Dreamy](reference/options/tone/dreamy/prompt.md), [Elegant](reference/options/tone/elegant/prompt.md). 조명·대비→암부 처리→빛의 질감→분위기 순서로 표시한다. 명암·대비·분위기만 다루고 색 팔레트는 Color가 맡는다.
- **Texture (10):** [Brushstroke](reference/options/texture/brushstroke/prompt.md), [Canvas](reference/options/texture/canvas/prompt.md), [Clean](reference/options/texture/clean/prompt.md), [Digital Noise](reference/options/texture/digitalnoise/prompt.md), [Emboss](reference/options/texture/emboss/prompt.md), [Film Grain](reference/options/texture/filmgrain/prompt.md), [Frosted Glass](reference/options/texture/frostedglass/prompt.md), [Glossy](reference/options/texture/glossy/prompt.md), [Paper Grain](reference/options/texture/papergrain/prompt.md), [Soft Matte](reference/options/texture/softmatte/prompt.md).
- **Typography Weight (2, 무작위 후보):** [Thin](reference/options/typeweight/thin/prompt.md), [Bold](reference/options/typeweight/bold/prompt.md). 선택 버튼 없이 이미지마다 무작위로 고를 굵기 후보로만 쓴다.
- **Typography (10, 무작위 후보):** [Sans-serif](reference/options/typography/sansserif/prompt.md), [Serif](reference/options/typography/serif/prompt.md), [Display](reference/options/typography/display/prompt.md), [Monospace](reference/options/typography/monospace/prompt.md), [Outline Type](reference/options/typography/outlinetype/prompt.md), [Bubble Lettering](reference/options/typography/bubblelettering/prompt.md), [Calligraphy](reference/options/typography/calligraphy/prompt.md), [Hand Lettering](reference/options/typography/handlettering/prompt.md), [Childlike Handwriting](reference/options/typography/childlikehandwriting/prompt.md), [Experimental Typography](reference/options/typography/experimentaltypography/prompt.md). 선택 버튼 없이 스위치를 켜면 이미지마다 다른 서체를 이 목록에서 무작위로 고르게 하며, 스위치와 문구(선택)만 빌더에 표시한다.

- **Subject Detail (Depiction, 5, 필수·기본 Simple):** 화면 이름은 Subject Detail(피사체). 피사체 자체의 형태·질감 묘사 정도만 정하고 배경·화면 구성은 정하지 않으며, 장식·소품 같은 명사는 소재 선택을 바꾸므로 쓰지 않는다. [Minimal](reference/options/depiction/verysimple/prompt.md)(`verysimple`, 아주 단순), [Simple](reference/options/depiction/simple/prompt.md)(`simple`, 단순), [Balanced](reference/options/depiction/balanced/prompt.md)(`balanced`, 보통), [Detailed](reference/options/depiction/complex/prompt.md)(`complex`, 정교), [Intricate](reference/options/depiction/verycomplex/prompt.md)(`verycomplex`, 아주 정교). 모든 단계가 시안의 `Subject Detail: {피사체 묘사 — }{Cue}` 줄로 들어간다.
- **Background (5, 선택·기본 미선택, 모든 유형):** 화면 이름은 Background(배경). 배경을 채우는 정도만 정하고 Depiction과 같은 단계·ID를 쓰며, 한국어 표시명은 요소의 양에 맞춰 미니멀·심플·밸런스·디테일·맥시멀(번역 키 `Background {표시명}`)이다: [Minimal](reference/options/background/verysimple/prompt.md)(`verysimple`), [Simple](reference/options/background/simple/prompt.md)(`simple`), [Balanced](reference/options/background/balanced/prompt.md)(`balanced`), [Detailed](reference/options/background/complex/prompt.md)(`complex`), [Intricate](reference/options/background/verycomplex/prompt.md)(`verycomplex`). 단계나 배경 묘사가 있으면 시안의 `Image Background: {배경 묘사 — }{Cue}` 줄로 들어간다.
- **Depth (3, 선택·기본 미선택, 모든 유형):** 화면 이름은 Depth(공간감). [Flat](reference/options/depth/flat/prompt.md)(`flat`, 평면 — 2D에 한정하지 않는 얕은 정면 평면), [Layered](reference/options/depth/layered/prompt.md)(`layered`, 레이어), [Perspective](reference/options/depth/perspective/prompt.md)(`perspective`, 원근). 시안의 Subject Detail 줄 다음 `Depth: {Cue}` 줄로 들어간다.

일러스트 Technique·Camera·Mood·Lighting·Composition 카테고리는 사용하지 않는다. Photo Technique·Design Graphic·Background·Depth·Color·Tone은 기본 미선택이다. 빌더 순서는 대상(모든 유형 공통, 유형을 바꿔도 유지) → 유형 탭 → 대표 스타일 → Photo Technique·Design Graphic → Depiction → Background → Depth → Color → Tone → Typography이다.

### 2-1. NEW 빌더 (OLD와 병행)

빌더 제목 오른쪽 OLD·NEW 토글(기본 NEW, 브라우저에 기억)로 고른다. OLD는 위 카테고리를 그대로 쓰는 백업이며, 빌더 설정은 OLD·NEW가 따로 저장한다.

- **원본:** `reference/v2/{유형}/{style|technique}/{ID}/prompt.md`(형식 `format`은 디자인만). 카테고리 이름은 `New {Illustration|Photo|Design} {Format|Style|Technique}`로 OLD 카테고리와 섞이지 않고, 화면·프롬프트에는 Format·Style·Technique로 표시한다. 표시명 번역 키는 `New {표시명}`이다.
- **축 (핀터레스트 기준):** 스타일은 핀터레스트 보드 이름이 되는 미감 키워드(aesthetic), 형식은 디자인에만 두어 결과물 매체를 정하고(일러스트·사진의 내용·구도는 대상 입력이 맡는다), 표현기법은 재료·질감·촬영·후처리만 다룬다. 스타일·형식·표현기법은 각각 최대 3개를 선택할 수 있으며 기본은 미선택이다. 스타일 Cue는 `{미감} aesthetic`과 색·빛·질감·분위기를 쉼표로 나열한다(35단어 이내). 스타일을 고르지 않으면 시안은 `All {media} share one consistent style.`로 쓴다. NEW 선택에는 고르지 않아도 빈 스타일 카테고리를 남겨 NEW 설정임을 표시한다.
- **옵션 (빌더 순서):**
  - 일러스트: Style 16(`editorial`·`experimental`·`surreal`·`absurdist`·`uncanny`·`minimal`·`contemporary`·`cozy`·`childlikeillustration`·`boho`·`anime`·`celestial`·`botanical`·`midcentury`·`retro70s`·`naivefolk`) / Technique 18(`flatvector`·`grainy`·`digitalpainting`·`lineart`·`watercolor`·`gouache`·`oilpaint`·`oilpastel`·`coloredpencil`·`ink`·`papercutout`·`collage`·`risograph`·`pixel`·`3drender`·`sandart`(반짝이)·`isometric`·`flatlighting`)
  - 사진: Style 14(`editorial`·`experimental`·`surreal`·`absurdist`·`uncanny`·`minimal`·`cinematic`·`lightairy`·`darkmoody`·`vintage`·`documentary`·`dreamy`·`fineart`·`commercial`) / Technique 14(`35mmfilm`·`mediumformat`·`digital`·`disposable`·`polaroid`·`toycamera`·`expiredfilm`·`faded`·`flash`·`lightleak`·`doubleexposure`·`longexposure`·`tiltshift`·`flatlighting`)
  - 디자인: Style 13(`contemporary`·`swiss`·`bauhaus`·`brutalism`·`y2k`·`retro`·`midcentury`·`artdeco`·`postmodern`·`boho`·`luxury`·`acid`·`experimental`) / Format 10(`poster`·`socialpost`·`magazine`·`bookcover`·`card`·`packaging`·`logo`·`pattern`·`website`·`appscreen`) / Technique 13(`flat`·`gradient`·`typeonly`·`lettering`·`halftone`·`risograph`·`collage`·`lineillustration`·`3d`·`chrome`·`glass`·`generative`·`flatlighting`)
- **삭제 옵션 변환:** 이전 NEW 저장본의 삭제 옵션은 열 때 가까운 옵션으로 바꾼다. 일러스트 Pop Art → Retro 70s, Kawaii → Cozy Storybook, Crayon → Oil Pastel, Pencil → Colored Pencil, 사진 Abstract → Minimal, Lo-fi → Disposable, 디자인 Avant-garde → Brutalism, Futurism → Y2K, Signage → Poster, Icon Set → Pattern, Infographic → Magazine. 일러스트·사진 형식은 삭제했으며 일러스트 형식 Editorial만 스타일 Editorial로 옮기고 나머지는 지운다.
- **툴팁:** 각 옵션의 한 줄 정의는 로케일 `Help New {유형} {축} {ID}` 키에 둔다.
- **컬러 (NEW):** 색 개수(1색·2색·3색·4색 이상), 색감(파스텔·자연스러운·차분한·비비드·풍부한·모노톤), 팔레트(배색 8종·흑백, 버튼에 겹친 색상 칩과 이름 툴팁 표시), 명암 대비(낮음·높음)를 각각 최대 3개까지 선택하며 기본은 미선택이다. 명암 대비는 현재 두 가지를 모두 선택할 수 있다. 컬러나 형식에서 여러 값을 선택하면 프롬프트는 컷마다 그 항목의 후보 중 하나를 사용하도록 지시한다. 팔레트를 비우면 갤러리 컷마다 다른 색을 쓰고 색 개수·선명도는 각 컷에 적용한다. 팔레트를 선택하면 해당 팔레트의 다섯 색 중 컷마다 지정한 개수만큼 주된 색을 고른다. 모노톤은 한 컷에 한 색 계열을 쓰고, 색 개수는 그 계열 안에서 사용할 색조 개수를 정한다. 팔레트가 흑백만 선택된 경우 색 개수·색감을 끄고 대비는 유지한다. 기존 NEW 저장본의 Color 및 Tone의 낮은·높은 대비는 읽을 수 있으며, 대응하는 새 옵션을 선택하면 교체된다.
- **공유 카테고리:** Depiction·Background·Tone·Texture·Typography를 OLD와 함께 쓴다. Depth는 NEW에서 쓰지 않는다. Tone Faded는 사진 표현기법 Faded로 옮겨 NEW에서 뺀다.
- **아이소메트릭:** 일러스트 표현기법 [Isometric](reference/v2/illustration/technique/isometric/prompt.md)이다.
- **구성 (7, 선택·기본 미선택, NEW 전용):** Composition(구성) — [Mixed Views](reference/v2/composition/mix/prompt.md)(`mix`, 믹스)·Close-ups(`closeup`, 클로즈업)·Wide Views(`wide`, 와이드)·Objects(`objects`, 오브젝트)·Subjects(`figures`, 피사체)·Story(`story`, 스토리)·Moodboard(`moodboard`, 무드보드) 순서(시점 → 대상 → 묶음 방식)이다. 배경 다음, 스타일 앞에 두고, 갤러리 이미지들이 테마를 어떻게 나눠 보여 줄지 정한다. Cue는 마지막 주제 줄의 변주 문장(`Each image …`)을 대신하며, 고르지 않으면 `Each image takes a different angle on that theme, changing what it focuses on and how it is framed`를 쓴다. 헤더에는 표시명을, 선택 칩에는 `구성 …`을 둔다. 피사체를 끄면 숨기고 쓰지 않는다. 이전의 거리(Distance)·원근감(Background Depth)은 삭제했으며 저장본의 거리 Extreme Close-up·Close-up은 클로즈업, Wide Shot·Extreme Wide Shot은 와이드로 바꾸고 Medium Shot과 원근감은 지운다. 단일 이미지 상세 프롬프트에는 넣지 않는다.
- **피사체·배경 스위치 (NEW 전용, 기본 켜짐):** Subject Detail·Background 제목 옆 스위치(타이포와 같은 모양)로 끈다. 끄면 그 단계 버튼과 묘사 입력(피사체는 구성도)을 숨기고, 해당 옵션의 프롬프트 지시와 시안 헤더 표시를 생략한다. 피사체를 끄면 입력한 주제와 기본 변주 문장을 사용한다. 꺼짐은 저장 설정의 `__notes`에 `noSubject`·`noBackground`로 보관한다.
- **텍스트 위계 (3, 다중 선택·기본 미선택, NEW 전용):** Text Hierarchy — [Headline](reference/v2/texthierarchy/headline/prompt.md)(`headline`, 제목)·Subtext 1–2(`sub`, 서브 1~2)·Subtext 3+(`submulti`, 서브 3+). 빌더에서 유일한 다중 선택 카테고리이며(다시 누르면 그 옵션만 해제), 고른 Cue는 위 순서대로 `; `로 이어 한 줄에 쓴다. Typography 스위치를 켜면 문구 입력 위에 버튼 한 줄로 보이고 정의는 Typography 도움말에 둔다. 시안·상세 프롬프트에는 타이포가 켜졌을 때만 `Typography:`와 `Text:` 사이에 `Text Hierarchy: {Cue; Cue}` 줄로, 헤더에는 표시명들로 들어간다. 제목을 선택하지 않았으면 이미지 안의 문구는 작은 보조 텍스트로 제한한다. 갤러리 웹사이트의 헤더는 그대로 출력한다.
- **빌더 설정 (NEW 전용, OLD와 별도):** 계정별 localStorage `my-studio-builder-options-new:{userId}`에 저장하며 OLD 설정과 공유하지 않는다. 카테고리 순서는 Subject Detail → Background → Composition → Style → Format(디자인만) → Technique → Color → Tone → Text Hierarchy이다. NEW 커스텀 옵션은 자기 줄에 Cue 대신 프롬프트 필드를 쓴다(Style·Format·Technique는 `표시명 — 프롬프트`, Composition은 주제 줄의 변주 문장, Text Hierarchy는 기본 옵션 뒤에 이어 씀).
- **빌더 순서:** 대상 → 유형 탭 → Depiction(·피사체 묘사) → Background(·배경 묘사) → 구성 → 스타일 → 형식(디자인만) → 표현기법 → 컬러(색 개수·선명도·팔레트·대비) → Tone → Typography. NEW에서는 Background도 필수이며 Depiction·Background 모두 기본 Balanced(밸런스)이고, 이전 NEW 저장본에 배경 단계가 없으면 기본값으로 읽는다.
- **저장:** 버전을 따로 저장하지 않는다. 선택에 NEW 카테고리가 있으면 NEW 설정으로 읽는다. OLD로 저장한 프롬프트는 그대로 두고, 수정하면 "빌더가 업데이트되었습니다. 오래된 옵션은 사라집니다. 수정하시겠습니까?" 확인 뒤 NEW 빌더에서 공유 카테고리 선택만 남기고 NEW 기본값으로 연다. 이미지 상세의 설정 복원은 그 이미지를 만든 버전의 빌더로 연다.
- **필터:** 갤러리 필터·검색은 당분간 OLD 카테고리만 쓴다.

## 3. 기능

1. **Single Select:** 모든 카테고리는 단일 선택이다. Illustration Style·Photo Style·Design Format·Design Style·Depiction은 항상 하나를 유지하고 나머지는 다시 누르면 해제된다.
2. **Live Prompt:** 선택 즉시 갤러리 시안 프롬프트를 갱신한다. 프롬프트 제목 옆 간략히 스위치를 켜면 미리보기와 복사, 저장한 프롬프트와 연결된 이미지 상세에 옵션 이름과 직접 입력한 문구만 사용하고 Cue와 부가 지시를 생략한다. 설정은 저장 옵션의 `__notes.briefPrompt`에 보관하며 이미지 상세는 연결 시점의 설정을 사용한다.
3. **입력:** 시안에는 무엇을 그릴지 적는 대상(갤러리에 보여 줄 테마를 분위기·단어로 쉼표 나열, 입력 예시는 언어별 8개 중 빌더를 열 때마다 무작위로 placeholder에 표시, 예: `cozy kitchen, morning light, coffee`·`아늑한 부엌, 아침 햇살, 커피`, 비우면 subject)과 묘사 정도, 피사체·배경 묘사(선택, 각 단계 버튼 아래 입력, 예: `copper pot`·`a sunny window seat`)만 쓴다. 각 이미지 설명이나 이미지 번호는 받지 않는다.
4. **옵션 설정:** 빌더 설정에서 카테고리별 옵션을 숨기거나 기존 카테고리에 커스텀 옵션(표시명·프롬프트 문구, ID `custom-…`)을 추가한다. 커스텀 카테고리는 유료 플랜(`app_metadata.plan = paid`)만 추가한다. 설정은 계정별 브라우저 저장소에 보관한다. 커스텀 Color를 고르면 기본 Color 줄을 빼고, 모든 커스텀 옵션은 Depth 다음 `{카테고리}: {문구}` 줄로 출력한다.
5. **저장한 프롬프트:** 유형·옵션 ID·묘사 정도·배경 단계·주제·피사체·배경 묘사·타이포그래피를 Supabase에 사용자별로 저장한다. 카드에는 대표 스타일과 태그, 설정에서 재구성한 프롬프트를 표시하고 삭제·복사와 해당 설정을 기본으로 선택한 이미지 업로드를 제공한다.

**검토 메모 — 소재 묘사.** 이미지 생성 결과를 비교하면서 피사체와 배경의 소재 및 표면 특징을 구체적으로 지정할 필요가 있다는 의견이 나왔다. 피사체는 꽃잎의 결, 반투명 종이의 접힘, 브러시드 스틸의 미세한 방향성처럼 재질이 화면에 어떻게 드러나는지 적고, 배경은 무광 석회 미장의 미세한 얼룩처럼 표면의 성질을 별도로 적는 방식을 검토한다.

## 4. 생성 규칙

- 모든 원본 MD는 Style ID 아래에 `- **Cue:** …` 한 줄을 둔다. 대표 스타일은 35단어·그 외 20단어 이내 긍정문으로 해당 카테고리 범위의 결정적 규칙·수치만 쓴다. 시안 프롬프트에는 대표 스타일(디자인은 Design Style의 Cue)과 Photo Technique만 `표시명 — Cue`로, 나머지 옵션은 표시명만 출력하고, 갤러리 상세 프롬프트에는 `카테고리: 표시명 — Cue`를 출력하고 나머지 본문은 보관만 한다. Depiction Cue는 시안의 `Subject Detail:` 줄에 쓴다(Balanced 포함). Depth Cue는 그 다음 `Depth:` 줄에, Background Cue는 커스텀 옵션 다음 `Image Background:` 줄에 쓴다.
- 옵션 순서는 대표 스타일 → Technique·Graphic → Color → Tone(상세 프롬프트는 이어서 Texture)이다. 시안 본문에서는 Technique·Graphic 줄을 Tone 다음에 둔다. Photo Technique은 `Technique`, Design Graphic은 `Graphic`으로 표기한다. 선택하지 않은 항목과 현재 유형에서 숨겨진 항목은 제외한다.
- **NEW 빌더:** 아래 형식에서 대표 스타일은 NEW Style(디자인도 Format을 붙이지 않음)이고, 스타일 줄 바로 다음에 `Format: 표시명 — Cue`(디자인만), `Technique: 표시명 — Cue`를 선택한 경우만 출력한다. 헤더는 스타일 · 형식 · 표현기법 · 색 개수 · 선명도 · 대비 · Tone · … 순서다. 시안의 컬러 옵션은 표시명과 Cue를 출력하며, 팔레트는 이름 없이 Cue만 적는다. NEW에서는 컬러 옵션을 선택했을 때 충돌하는 스타일·형식·표현기법·톤보다 컬러 설정을 우선하라고 시안과 상세 프롬프트에 지시한다. 상세 프롬프트는 같은 `카테고리: 표시명 — Cue` 규칙을 따른다.
- 빌더 프롬프트 제목 옆에서 출력 형식을 고른다. **2장**은 한 캔버스에 같은 크기의 두 이미지를 나란히 배치한다. **4장·6장·8장**은 지정한 장수의 메이슨리 시안을 출력하고, 기본값인 **9장 이상**은 최소 9장을 요청한다. **1장**은 단독 이미지 프롬프트를 출력하며 웹사이트·헤더·갤러리 구성과 이미지 간 변주 지시를 제외한다. 형식을 선택하면 프롬프트 본문을 펼친다. 선택한 스타일과 표현기법, 피사체·배경 설정을 유지하고, 간략히를 켜면 적용한 피사체·배경 단계도 이름으로 표시한다. 비율 입력이 없으면 1장 프롬프트는 비율을 지정하지 않는다. 저장한 프롬프트는 선택한 출력 형식을 유지한다.
- **갤러리 시안:**

  ```text
  Generate a new image from scratch, with no reference image: a mockup of a minimal {gallery | photography portfolio | design studio portfolio} website with a white background, only a simple header and a masonry gallery of {exactly 4 | exactly 6 | exactly 8 | at least 9} {illustrations | photographs | designs} in mixed aspect ratios.
  The header shows the style and options as text: {대표 스타일} · {Technique | Graphic} · {Color} · {Tone} · {Depiction 표시명} Detail · {Background 표시명} Background · {Depth 표시명} · {구성 표시명}

  All {illustrations | photographs | designs} share one style: {대표 스타일 | Design Style + Design Format} — {대표 스타일 Cue | Design Style Cue}
  Mood: editorial and artistic, refined art-magazine feel
  {Create depth through overlapping forms, … — NEW 일러스트에 기본으로 적용하는 깊이감·채색 지시}
  Color: {표시명}, with different colors for each image
  (Grayscale) Color: Grayscale, with a different grayscale tone for each image
  (Monochrome) Color: Monochrome, with a different hue for each image
  (Color 미선택) Color: different colors for each image
  {Tone: 표시명 — 선택한 경우만}
  {Technique: 표시명 — Photo Technique Cue — 선택한 경우만}
  {Graphic: 표시명 — 선택한 경우만}
  Subject Detail: {피사체 묘사 — 입력한 경우만}{Depiction Cue}
  {When people appear, vary their facial features. — NEW 일러스트·사진에서 피사체가 켜진 경우만}
  {Depth: Depth Cue — 선택한 경우만}
  {커스텀 옵션: {카테고리 | 커스텀 카테고리명}: {사용자 문구} — 선택한 경우만}
  {Image Background: {배경 묘사 — 입력한 경우만}{Background Cue | 커스텀 Background 문구} — 단계나 묘사가 있는 경우만}
  {Typography: a different typeface and lettering style for each image, picked at random from {Typography 목록}, in a thin or bold weight — 스위치를 켠 경우만}
  {Text: 문구 | Not specified. Choose suitable wording freely to complement each image. — 스위치를 켠 경우만}
  All images explore the same theme: {대상}. {구성 Cue | Each image takes a different angle on that theme, changing what it focuses on and how it is framed}, and all share one consistent style and mood.
  (대상이 비면) All images explore one shared theme of your choice. {같은 변주 문장}, and all share one consistent style and mood.
  ```

  헤더 텍스트는 선택한 값의 표시명만 `' · '`(앞뒤 공백 포함)로 잇고 미선택 항목은 뺀다. Texture는 넣지 않는다. 시안에는 비율 지시나 비율 목록 요청을 넣지 않는다. 대표 스타일이 없으면 `All {…} share one consistent style.`로 쓴다.

- **갤러리 상세 (단독 사용):** `Create a standalone {…} of "{Subject}".`, 옵션 줄, `Aspect Ratio: {비율}` 순서다.
- 입력·Subject는 원문 그대로 유지한다. 피할 대상을 나열하는 부정문, 완성도 강조 문구, 파일 읽기 지시·경로는 출력하지 않는다.
- 저장소에는 선택 ID·입력값(대상·타이포 스위치·문구)과 선택한 커스텀 옵션만 저장하고 카탈로그 프롬프트 본문을 복제하지 않는다.
- 삭제한 ID는 저장된 시안을 불러올 때 흡수한 옵션으로 바꾼다: Jewel Tones→Vivid(Color), Color High Key→Tone High Key, Color Low Key→Tone Low Key, Tone Bright→High Key, Tone Dark·Deep→Low Key, Tone Subtle→Low Contrast, Low Poly→Geometric Illustration, Constructivism·Bauhaus·Memphis Design(일러스트)→Geometric Illustration, Art Deco·Art Nouveau·Brutalism(일러스트)→일러스트 기본 스타일, Suprematism·Cubism·Optical Art·Swiss Graphic Design(일러스트)→Geometric Illustration, Dadaism→Surrealism, Fauvism→Expressionism, Retro Graphic Design(일러스트)→Mid-century Modern, Cel-shaded Anime→Contemporary Flat Illustration, Storybook Illustration→Naive Folk Art, Technique Risograph·Linocut·Woodcut·Screen Printing·Halftone Printing→Illustration Style Risograph, Vintage Faded·Mid-century Palette→Muted, 사진 Style Film·Analog→Photo Technique Film, 사진 Monochrome→Color Grayscale, 사진 Portrait→Editorial, Landscape→Fine Art, Architectural→Minimal, Documentary→Street, Food·Product→Still Life, Design Style Bauhaus→Swiss, Memphis Design→Postmodernism, Bold Geometric→Graphic Geometric, Gradient & Glass→Graphic Glassmorphism(Design Style은 기본 Minimalism), 저장된 Typography·Weight 선택은 지우고 스위치·문구만 유지한다, Rendering Mode(Outline) 선택은 지운다(Outline Only는 빈 경우 Illustration Style Outline Illustration), Rough Print·Distressed·Ink Bleed→Paper Grain. 변환 값은 비어 있는 카테고리에만 채우고, 제공하지 않는 카테고리는 지운다.

## 5. 연동 및 UI

- 플로팅 버튼과 필터에서 전체화면 빌더를 연다. 내 갤러리 상세의 **이 설정으로 다시 만들기**는 업로드 시점의 설정을 새 빌더 초안으로 연다.
- 필요한 컴포넌트는 `src/components/promptbuilder/`, 생성 로직은 `src/utils/promptBuilder.ts`에 둔다.
- 이미지 업로드 창은 내 갤러리와 저장한 프롬프트 카드에서 열 수 있다. 저장한 프롬프트를 삭제해도 업로드 당시 설정 스냅샷과 이미지는 갤러리에 남는다.
