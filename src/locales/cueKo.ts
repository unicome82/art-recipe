// Korean readings of the NEW Builder's option Cues, shown beside the English originals in the
// Cue guide. The Cue itself stays in reference/**/prompt.md; keys are `{category}:{id}`.
const cueKo: Record<string, string> = {
  'Depiction:verysimple': '피사체 디테일 최소, 단순화한 형태, 매끈한 표면',
  'Depiction:simple': '단순한 피사체 디테일, 깔끔한 형태, 가벼운 질감',
  'Depiction:balanced': '균형 잡힌 피사체 디테일, 적당한 질감',
  'Depiction:complex': '디테일이 많은 피사체, 풍부한 표면 질감과 미세한 변화',
  'Depiction:verycomplex': '정교한 피사체 디테일, 모든 표면에 섬세한 질감 표현',

  'Background:verysimple': '최소한의 배경',
  'Background:simple': '단순한 배경, 적은 요소',
  'Background:balanced': '균형 잡힌 배경, 적당한 요소',
  'Background:complex': '디테일한 배경, 풍부한 공간 요소',
  'Background:verycomplex': '정교한 배경, 공들인 세밀한 디테일',

  'Composition:mix':
    '이미지마다 테마의 다른 부분을 보여 준다. 가까운 디테일부터 상징적인 사물, 넓은 장면까지',
  'Composition:closeup': '이미지마다 테마의 서로 다른 클로즈업 디테일을 보여 준다',
  'Composition:wide': '이미지마다 테마의 서로 다른 넓은 장면을 보여 준다',
  'Composition:objects': '이미지마다 테마의 서로 다른 상징적 사물을 보여 준다',
  'Composition:figures': '이미지마다 테마의 서로 다른 피사체를 강조한다',
  'Composition:story': '이미지마다 테마에 관한 이야기의 한 장면이며, 순서대로 읽힌다',
  'Composition:moodboard':
    '이미지마다 테마 무드보드의 다른 조각을 더한다: 장면, 사물, 질감, 색 디테일',

  'New Illustration Style:editorial':
    '에디토리얼 일러스트 미감, 개념적인 시각 은유, 잡지 일러스트 느낌',
  'New Illustration Style:experimental':
    '실험적 미감, 섞인 마크 메이킹, 흐트러진 실루엣, 형태와 질감의 예상 밖 겹침',
  'New Illustration Style:surreal':
    '꿈같은 초현실 미감, 불가능한 병치, 왜곡된 크기, 부드러운 파스텔 안개',
  'New Illustration Style:absurdist': '부조리 미감, 무표정한 시각 농담, 엉뚱하게 쓰인 일상 사물',
  'New Illustration Style:uncanny':
    '언캐니 미감, 거의 익숙한 형태, 미묘하게 어긋난 부분, 조용한 불안감',
  'New Illustration Style:minimal': '미니멀 미감, 꼭 필요한 요소만, 넉넉한 여백, 절제된 팔레트',
  'New Illustration Style:contemporary':
    '모던 일러스트 미감, 요즘 트렌드 느낌, 깔끔하고 정돈된 구성',
  'New Illustration Style:cozy': '동화책 미감, 어린이 그림책 느낌, 따뜻하고 부드러운 색',
  'New Illustration Style:childlikeillustration':
    '흔들리는 크레용 같은 외곽선, 고르지 않은 필압, 즉흥적인 낙서, 불규칙한 채색, 겹친 왁스 질감 획, 단순한 상징 형태, 맞지 않는 비례, 장난스러운 공간 어긋남, 손으로 만든 티가 나는 불완전함',
  'New Illustration Style:boho': '보호 추상 미감, 유기적인 추상 형태, 테라코타·모래·올리브 팔레트',
  'New Illustration Style:anime': '일본 애니메이션 미감, 애니 캐릭터 디자인, 빛나는 고채도 색',
  'New Illustration Style:celestial':
    '타로 카드 미감, 타로 상징, 달과 별 장식, 네이비와 골드 팔레트',
  'New Illustration Style:botanical':
    '보태니컬 일러스트 미감, 박물학 도감 느낌, 싱그러운 초록과 연분홍',
  'New Illustration Style:midcentury':
    '미드센추리 모던 미감, 1950~60년대 디자인 느낌, 머스터드·틸·토마토 팔레트',
  'New Illustration Style:retro70s':
    '레트로 미감, 빈티지풍 느낌, 물결과 무지개 줄무늬 모티프, 따뜻한 오렌지·브라운·머스터드 팔레트',
  'New Illustration Style:naivefolk':
    '민속 예술 미감, 소박한 수공예 느낌, 전통 민속 장식, 밝은 민속 색',

  'New Illustration Technique:flatvector':
    '플랫 벡터 아트, 선명하고 깔끔한 경계, 단색 채우기, 최소한의 음영',
  'New Illustration Technique:grainy':
    '거친 입자 질감의 디지털 아트, 부드러운 노이즈 그러데이션, 무광 마감',
  'New Illustration Technique:digitalpainting': '디지털 페인팅, 부드러운 붓 터치, 회화적인 블렌딩',
  'New Illustration Technique:lineart': '선화, 내부는 대부분 비워 둠, 최소한의 채색',
  'New Illustration Technique:watercolor':
    '수채화 평면 워시, 형태마다 고른 색, 마른 종이 위의 깔끔한 경계',
  'New Illustration Technique:gouache':
    '과슈 페인팅, 불투명한 무광 색, 보이는 분필 같은 붓 자국, 납작하게 겹친 형태',
  'New Illustration Technique:oilpaint':
    '유화, 손에 잡힐 듯한 붓질, 풍부하게 섞인 색, 캔버스 결, 마른 물감 위의 투명한 글레이즈',
  'New Illustration Technique:oilpastel':
    '오일 파스텔 드로잉, 왁스처럼 문질러진 획, 대담하게 겹친 색',
  'New Illustration Technique:coloredpencil':
    '색연필 안료를 겹겹이 쌓은 뒤 세게 눌러 문질러 층을 매끄럽게 섞는다.',
  'New Illustration Technique:ink': '잉크 드로잉, 섬세한 펜 선, 잉크로 채운 부분',
  'New Illustration Technique:papercutout':
    '겹친 종이 오리기, 오려 낸 가장자리 형태, 종이 층 사이의 은은한 그림자',
  'New Illustration Technique:collage':
    '인쇄물에서 오려 낸 색면과 아래 색·이미지가 비치는 반투명 층으로 만든 콜라주',
  'New Illustration Technique:risograph':
    '리소그래프 인쇄, 제한된 별색, 거친 잉크 입자, 약간 어긋난 판',
  'New Illustration Technique:pixel': '픽셀 아트, 눈에 보이는 네모 픽셀',
  'New Illustration Technique:isometric':
    '아이소메트릭 시점, 30도 평행 투영, 고르게 평행한 모서리, 정돈된 미니어처 세계',
  'New Illustration Technique:3drender':
    '뚜렷한 부피와 보이는 깊이, 각 표면의 재질을 드러내는 조명이 있는 3D 렌더링.',
  'New Illustration Technique:sandart':
    '일부 영역에 고운 글리터를 뿌려, 빛을 받는 작은 반사 입자가 은은하게 반짝인다.',

  'New Photo Style:editorial': '에디토리얼 사진 미감, 연출된 잡지 화보 느낌, 의도된 구도',
  'New Photo Style:experimental':
    '실험적 미감, 관습을 벗어난 프레이밍, 겹친 반사, 의도된 모션 블러나 광학 왜곡',
  'New Photo Style:surreal':
    '초현실 사진 미감, 불가능한 장면을 사실적으로 촬영, 크기 변화, 떠 있는 사물',
  'New Photo Style:absurdist': '부조리 미감, 평범한 장소에서 엉뚱한 행동을 무표정하게 연출',
  'New Photo Style:uncanny': '언캐니 미감, 그럴듯한 일상 장면, 경직된 포즈, 미묘하게 어긋난 디테일',
  'New Photo Style:minimal': '미니멀 사진 미감, 단일 피사체, 넓은 여백, 뉴트럴 팔레트',
  'New Photo Style:cinematic': '시네마틱 미감, 영화 스틸 느낌, 극적인 방향성 조명, 필름 색보정',
  'New Photo Style:lightairy': '밝고 산뜻한 미감, 밝게 날아간 흰색, 부드러운 파스텔 톤, 자연광',
  'New Photo Style:darkmoody': '어둡고 무디한 미감, 깊은 그림자, 채도 낮춘 톤, 로우키 조명',
  'New Photo Style:vintage': '빈티지 미감, 오래된 사진 느낌, 따뜻하게 바랜 색, 레트로 스타일링',
  'New Photo Style:documentary': '캔디드 라이프스타일 미감, 연출하지 않은 일상 순간, 자연광',
  'New Photo Style:dreamy': '몽환적 미감, 소프트 포커스 빛 번짐, 뿌연 역광, 파스텔 톤',
  'New Photo Style:fineart':
    '파인아트 사진 미감, 갤러리 예술 사진 느낌, 회화 같은 빛, 연출된 개념적 구성',
  'New Photo Style:commercial':
    '상업 사진 미감, 광고 느낌, 정돈된 스튜디오 조명, 선명하고 실제 같은 색',

  'New Photo Technique:35mmfilm':
    '35mm 필름 느낌, 자연스러운 입자, 은은한 헐레이션, 따뜻한 필름 색',
  'New Photo Technique:mediumformat':
    '중형 포맷의 선명함, 매끄러운 계조, 크림처럼 부드러운 얕은 초점 흐림',
  'New Photo Technique:digital': '깨끗한 디지털 촬영, 선명한 초점, 적은 노이즈, 실제에 가까운 색',
  'New Photo Technique:disposable':
    '일회용 카메라 스냅, 플라스틱 렌즈의 부드러움, 굵은 입자, 즉흥적인 프레이밍',
  'New Photo Technique:polaroid':
    '폴라로이드 즉석 사진, 흰 인화 테두리, 부드러운 초점, 미묘한 색 변화',
  'New Photo Technique:toycamera':
    '토이 카메라 사진, 강한 비네팅, 흐린 가장자리, 채도 높고 틀어진 색',
  'New Photo Technique:expiredfilm':
    '유통기한 지난 필름, 예측할 수 없는 색 변화, 불규칙한 입자, 유제 결함',
  'New Photo Technique:faded': '바랜 인화, 우윳빛으로 들뜬 검정, 탈색된 색, 누렇게 변한 하이라이트',
  'New Photo Technique:flash': '카메라 직광 플래시, 선명한 정면광, 피사체 뒤의 진한 그림자',
  'New Photo Technique:lightleak': '필름 빛샘, 프레임 가장자리에서 번지는 따뜻한 주황 플레어',
  'New Photo Technique:doubleexposure': '이중 노출, 한 프레임에 반투명하게 섞인 두 이미지',
  'New Photo Technique:longexposure': '장노출, 움직임은 매끈한 줄기로 흐르고 정지한 요소는 선명함',
  'New Photo Technique:tiltshift': '틸트시프트 렌즈, 좁은 초점 띠, 미니어처 모형 효과',

  'New Design Style:contemporary':
    '미니멀 디자인 미감, 깔끔한 그리드, 넉넉한 여백, 산세리프 서체, 뉴트럴 팔레트',
  'New Design Style:swiss':
    '스위스 국제 타이포그래피 미감, 엄격한 그리드, 왼쪽 정렬 산세리프, 비대칭 레이아웃',
  'New Design Style:bauhaus':
    '바우하우스 미감, 빨강·노랑·파랑 원색, 기본 기하 도형, 기하학적 산세리프',
  'New Design Style:brutalism':
    '브루탈리즘 디자인 미감, 거칠고 거대한 서체, 강한 대비, 드러난 그리드',
  'New Design Style:y2k':
    'Y2K 미감, 2000년대 초 디지털 느낌, 크롬과 무지갯빛 광택, 사이버 파스텔과 실버',
  'New Design Style:retro':
    '레트로 디자인 미감, 물결치는 레트로 서체, 무지개 줄무늬, 따뜻한 오렌지·브라운·머스터드 팔레트',
  'New Design Style:midcentury':
    '미드센추리 모던 디자인 미감, 1950년대 아토믹 모티프, 기하 도형, 틸·머스터드·코랄 팔레트',
  'New Design Style:artdeco':
    '아르데코 미감, 1920년대 대칭 기하 장식, 골드와 블랙, 길쭉한 세리프 서체',
  'New Design Style:postmodern':
    '멤피스 디자인 미감, 1980년대 구불선과 테라초 패턴, 서로 부딪히는 밝은 색',
  'New Design Style:boho':
    '보호 디자인 미감, 유기적인 아치와 둥근 덩어리, 흙빛 테라코타와 세이지, 둥근 세리프 서체',
  'New Design Style:luxury':
    '럭셔리 디자인 미감, 대비 강한 세리프 서체, 블랙·아이보리·골드, 넉넉한 간격',
  'New Design Style:acid': '애시드 그래픽 미감, 검정 위 네온, 레이브 전단 느낌',
  'New Design Style:experimental':
    '실험적 미감, 깨진 그리드, 관습을 벗어난 서체 배치, 크기와 위계의 장난스러운 변화',

  'New Design Format:poster': '포스터 디자인, 세로 한 장, 굵은 헤드라인, 강한 중심 비주얼',
  'New Design Format:socialpost':
    '소셜 미디어 게시물 디자인, 정사각형 피드 레이아웃, 임팩트 있는 헤드라인, 스크롤을 멈추게 하는 비주얼',
  'New Design Format:magazine':
    '잡지 펼침면, 마주 보는 두 페이지, 큰 이미지, 헤드라인과 단으로 나뉜 본문',
  'New Design Format:bookcover': '책 표지 디자인, 제목과 저자명, 인상적인 표지 이미지 하나',
  'New Design Format:card': '초대장 디자인, 가운데 정렬 행사 문구, 장식 프레임, 우아한 위계',
  'New Design Format:packaging': '패키지 디자인, 제품 상자나 라벨, 브랜드명, 정면 목업',
  'New Design Format:logo': '브랜드 아이덴티티 보드, 로고, 컬러 견본, 서체 샘플, 적용 목업',
  'New Design Format:pattern': '끊김 없이 반복되는 패턴, 고른 간격의 모티프, 벽지·포장지 느낌',
  'New Design Format:website':
    '웹사이트 랜딩 페이지, 히어로 섹션, 내비게이션 바, 분명한 행동 유도 버튼',
  'New Design Format:appscreen':
    '모바일 앱 화면, 깔끔한 인터페이스 요소, 카드·아이콘, 읽기 쉬운 위계',

  'New Design Technique:flat': '플랫 그래픽 도형, 단색 채우기, 선명한 경계, 완전한 2차원 표면',
  'New Design Technique:gradient':
    '거친 입자 그러데이션, 부드럽게 흐린 색면, 고운 노이즈 질감, 빛나는 전환',
  'New Design Technique:typeonly': '서체 중심 레이아웃, 크고 표현적인 글자가 메인 비주얼',
  'New Design Technique:lettering': '핸드 레터링, 붓글씨와 손으로 그린 글자, 유기적으로 흐르는 획',
  'New Design Technique:halftone': '하프톤 망점, 인쇄 만화 질감, 대비 강한 점',
  'New Design Technique:risograph': '리소그래프 인쇄, 별색 2~3가지, 거친 잉크 입자, 약간 어긋난 판',
  'New Design Technique:collage': '오려 붙인 콜라주, 찢은 종이, 사진 오리기, 테이프와 겹친 질감',
  'New Design Technique:lineillustration': '서체와 어우러진 한 줄 일러스트, 가늘고 고른 선',
  'New Design Technique:3d': '부드러운 3D 오브젝트, 둥글고 광택 있는 형태, 은은한 스튜디오 그림자',
  'New Design Technique:chrome': '리퀴드 크롬, 거울처럼 닦인 금속, 밝은 반사 하이라이트',
  'New Design Technique:glass': '반투명 유리, 흐릿한 반투명 패널, 부드럽게 굴절된 색',
  'New Design Technique:generative': '제너러티브 패턴, 코드로 만든 반복 형태, 정밀한 알고리즘 변주',

  'New Color Count:one': '한 색 계열 안에서 밝기와 채도를 바꿔 쓴다',
  'New Color Count:two': '주요 색 계열을 정확히 두 가지 쓰고, 각 계열 안에서 변화를 준다',
  'New Color Count:three': '주요 색 계열을 정확히 세 가지 쓰고, 각 계열 안에서 변화를 준다',
  'New Color Count:fourplus':
    '뚜렷한 색 계열을 네 가지 이상 쓰고, 주조색·보조색·강조색을 분명히 나눈다',

  'New Color Intensity:pastel': '밝고 채도 낮은 색을 부드러운 파스텔 느낌으로 쓴다',
  'New Color Intensity:natural': '적당하고 자연스러운 채도를 쓴다',
  'New Color Intensity:muted': '채도 낮은 색을 절제된 색감으로 쓴다',
  'New Color Intensity:vivid': '채도가 분명히 높은 색을 강한 색감으로 쓴다',
  'New Color Intensity:rich': '꽉 차고 풍부한 채도의 색을 깊고 층진 변화로 쓴다',
  'New Color Intensity:monotone': '이미지마다 한 색 계열을 쓰고, 밝기와 채도로 변화를 준다',

  'New Palette:warm': '따뜻한 빨강, 주황, 황금빛 노랑, 벽돌색, 살구색',
  'New Palette:cool': '로열 블루, 틸, 바이올렛, 네이비, 하늘색',
  'New Palette:earthy': '테라코타, 올리브, 모래색, 갈색, 이끼색',
  'New Palette:jewel': '에메랄드, 사파이어, 루비, 플럼, 앰버',
  'New Palette:neutral': '아이보리, 베이지, 차콜, 토프, 진회색',
  'New Palette:grayscale': '검정, 흰색, 회색',
  'New Palette:aqua-pink-salmon': '밝은 아쿠아, 핫핑크, 연어 코랄, 터쿼이즈, 탠저린',
  'New Palette:blue-wasabi-burgundy': '아이시 블루, 와사비 연두, 짙은 버건디, 비취색, 감빛 주홍',
  'New Palette:cherry-butter-indigo': '체리 레드, 버터 옐로, 오라 인디고, 딜 그린, 알파인 오트',
  'New Palette:cobalt-orange-ivory':
    '코발트 블루, 선명한 주황, 따뜻한 아이보리, 황금빛 노랑, 딥 틸',
  'New Palette:desert-aqua-mocha': '사막 주황, 아쿠아 블루, 모카 브라운, 젤리 핑크, 이끼색',
  'New Palette:lavender-navy-mustard':
    '연한 라벤더, 딥 네이비, 머스터드 옐로, 플럼, 따뜻한 아이보리',
  'New Palette:lilac-mint-butter': '연한 라일락, 민트, 버터 옐로, 파우더 블루, 따뜻한 아이보리',
  'New Palette:persimmon-jade-cream': '감빛 주홍, 차분한 비취색, 따뜻한 크림, 더스티 핑크, 이끼색',

  'New Contrast:low': '밝고 어두운 값을 가깝게 두어 부드럽게 구분한다',
  'New Contrast:high': '밝은 하이라이트와 깊은 어둠을 맞세워 선명하게 구분한다',

  'Tone:soft': '확산된 빛, 부드러운 그림자 경계, 매끄럽고 점진적인 전환',
  'Tone:calm': '고르고 순한 빛, 안정적인 중간톤, 거칠거나 들뜬 것 없음',
  'Tone:dreamy': '부드러운 빛 번짐, 은은한 블룸, 살짝 흐린 경계, 떠다니는 꿈같은 빛',
  'Tone:elegant': '절제되고 우아한 빛, 매끄럽고 세련된 계조, 조용하고 정돈된 하이라이트',
  'Tone:moody': '어둑하고 조용한 빛, 가라앉은 하이라이트, 내면적이고 감성적인 분위기',
  'Tone:dramatic': '초점에 한 방향 스포트라이트, 주변은 그림자',
  'Tone:backlit': '피사체 뒤에서 오는 빛, 빛나는 윤곽, 앞면은 부드러운 그림자',
  'Tone:hazy': '공기 중 안개, 멀어질수록 디테일과 대비가 흐려짐',
  'Tone:highkey': '흰색과 옅은 값이 주를 이루고 중간톤은 적으며 그림자는 최소한으로 부드럽게',
  'Tone:lowkey': '어두운 값이 화면 대부분을 채우고 작은 밝은 강조가 있음',
  'Tone:highcontrast': '이미지 전체에 밝은 빛과 깊은 어둠, 선명한 구분',
  'Tone:lowcontrast': '값을 가깝게 모아 부드럽게 구분, 들뜬 검정과 누그러진 흰색',
  'Tone:matte': '검정만 들어 올리고, 중간톤 대비는 강하고 풍부하게 유지',
  'Tone:flatlighting':
    '고르고 확산된 조명, 부드럽고 옅은 그림자, 낮은 명암 대비로 색과 형태를 또렷하게 유지한다.',

  'Text Hierarchy:headline': '큰 헤드라인 하나',
  'Text Hierarchy:sub': '짧은 보조 문구 한두 줄',
  'Text Hierarchy:submulti': '분명한 위계를 가진 보조 텍스트 세 덩어리 이상',
};
export default cueKo;
