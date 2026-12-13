// Created: 2026-10-21 15:07 (KST)

// 참고
// Step 1
// study_02 폴더에 할 일 관리 앱의 세 파일을 만들었습니다. script.js는 문법 검사(node --check)만 통과했고, 브라우저에서 직접 실행해 보지는 않았습니다.

// - index.html: "My Tasks" 제목, 입력창과 Add 버튼, 할 일 목록이 있고, 목록이 비어 있을 때는 안내 문구가 보입니다.
// - script.js:
//   - 추가: 입력창과 버튼을 <form>으로 묶어서 Enter 키와 버튼 클릭이 같은 방식으로 처리됩니다. 공백만 입력하면 추가되지 않습니다.
//   - 삭제와 완료: 각 항목의 × 버튼으로 삭제하고, 체크박스로 완료/미완료를 바꿉니다. 완료된 항목에는 취소선이 그어집니다.
//   - 저장: 추가·삭제·완료 상태가 바뀔 때마다 localStorage의 my-tasks 키에 자동 저장되고, 새로고침해도 목록이 남아 있습니다.
//   - 데이터 구조: 각 할 일은 요청하신 대로 { id, text, completed, createdAt } 형태로 저장되며, createdAt은 ISO 형식 시각입니다.
// - style.css: 가운데 정렬된 최대 너비 600px 카드 형태입니다. 항목·버튼·입력창에 마우스를 올리거나 포커스하면 트랜지션 효과가 나타납니다.

// 기존 프로젝트 규칙(CLAUDE.md)에 맞춰 코드와 주석은 영어로 썼고, 각 파일 맨 위에 생성 시각 주석을 넣었습니다. 버튼 등 화면 문구도 영어(Add, "What needs to be done?")로 했으니, 한국어가 필요하면 말씀해 주세요.

// index.html을 브라우저에서 바로 열면 실행됩니다.

// Step 2
// 카테고리 기능과 UI 개선을 세 파일에 반영했습니다. 이번에도 script.js 문법 검사만 통과했고, 브라우저에서 실행해 보지는 않았습니다.

// 카테고리
// - 입력창 옆 드롭다운에서 업무·개인·공부(Work / Personal / Study) 중 하나를 고릅니다. 기본값은 개인입니다.
// - 각 할 일 아래에 지정하신 색(업무 #4A90E2, 개인 #27AE60, 공부 #8E44AD)의 둥근 태그가 붙습니다.
// - 맨 위에 All / Work / Personal / Study 필터 버튼이 있습니다. 선택된 버튼은 해당 카테고리 색으로 채워지고, All은 검은색으로 채워집니다.

// 생성 시간과 정렬
// - 태그 옆에 "just now", "2 hours ago"처럼 생성된 지 얼마나 됐는지 표시되고, 1분마다 갱신됩니다. 마우스를 올리면 정확한 날짜와 시각이 보입니다.
// - 완료한 항목은 목록 맨 아래로 내려갑니다. 미완료·완료 각 그룹 안에서는 추가한 순서가 유지됩니다.

// 저장
// - 각 할 일에 category 필드가 추가되어 { id, text, completed, createdAt, category } 형태로 저장됩니다.
// - 선택한 필터는 localStorage의 my-tasks-filter 키에 저장되어 새로고침해도 유지됩니다.
// - 이전 버전에서 저장한 할 일에는 category가 없어서, 불러올 때 개인(personal)으로 지정됩니다.

// 그 밖에
// - 선택한 필터에 해당하는 항목이 없으면 "No tasks in this category."가 표시됩니다.
// - 화면이 좁으면(480px 이하) 입력창이 한 줄을 다 쓰고, 그 아래에 드롭다운과 Add 버튼이 놓입니다.
// - 화면 문구는 이전처럼 영어로 했습니다(Work, "2 hours ago" 등). 한국어로 바꾸려면 말씀해 주세요.
// - script.js 맨 위에 직접 넣어 두신 한국어 메모 주석은 그대로 두었습니다. 다만 그 안에 "데이터 구조는 { id, text, completed, createdAt }"라고 적힌 부분은 이제 category가 빠진 옛 설명입니다.

// Step 3
// 진행률 대시보드와 인라인 수정 기능을 추가했습니다. 가상 브라우저(jsdom)로 추가, 완료, 수정, Esc 취소, 삭제를 돌려 보니 목록 순서, 통계 숫자, localStorage 저장이 모두 예상대로 나왔습니다. 다만 애니메이션이 실제로 보이는 모습은 실제 브라우저에서 확인하지 못했습니다.

// 진행률 대시보드 (제목 바로 아래)
// - 전체 진행률은 "5/10 completed (50%)" 형식으로 표시되고, 그 아래 프로그레스 바가 0.5초에 걸쳐 부드럽게 늘거나 줄어듭니다.
// - Work / Personal / Study 각각 "완료/전체" 개수와 카테고리 색의 작은 막대가 있습니다.
// - "N added today"로 오늘 추가한 개수를 보여 줍니다.
// - 추가, 삭제, 완료 체크, 수정 즉시 숫자가 바뀝니다. 자정이 지나면 "오늘" 개수도 바뀌도록 1분마다 다시 계산합니다.
// - 통계는 선택한 필터와 상관없이 전체 할 일 기준입니다.

// 인라인 수정
// - 할 일 텍스트를 더블클릭하면 텍스트 입력창과 카테고리 선택 상자로 바뀝니다.
// - Enter를 누르면 저장, Esc를 누르면 취소됩니다.
// - 요청에 없던 동작 두 가지를 정했습니다:
//   - 편집 중에 바깥을 클릭하면 저장됩니다. 입력창과 선택 상자 사이를 오가는 것은 바깥 클릭으로 보지 않습니다.
//   - 텍스트를 모두 지우고 저장하면 빈 할 일이 생기지 않고 수정이 취소됩니다.
// - 수정으로 카테고리가 바뀌어 현재 필터에 더 이상 맞지 않으면, 그 항목은 페이드아웃되며 목록에서 빠집니다.

// 애니메이션
// - 추가: 새 항목만 위에서 살짝 내려오며 나타납니다.
// - 삭제: 항목이 흐려지며 사라진 다음 목록에서 빠집니다.
// - 완료 체크: 항목이 오른쪽으로 미끄러져 나간 뒤, 새 위치(완료면 맨 아래)에서 왼쪽에서 미끄러져 들어옵니다. 완료를 해제할 때도 같습니다.
// - 운영체제에서 "애니메이션 줄이기"를 켜 두면 애니메이션 없이 바로 바뀝니다.

// script.js 맨 위에 적어 두신 메모(비어 있는 // Step 3 자리까지)는 그대로 두고 그 아래 코드만 바꿨습니다.

// Step 4
// 다크 모드와 추가 기능을 넣었습니다. jsdom으로 검색, 필터, 단축키, 테마 저장, 완료 항목 삭제(취소·확인 둘 다), 배지 숫자를 돌려 보니 모두 예상대로 동작했습니다. 다만 다크 모드 색감, 전환 애니메이션, 모바일 화면은 실제 브라우저에서 보지 못했습니다.

// 다크 모드
// - 카드 우측 상단의 토글 스위치로 바꿉니다. 손잡이가 ☀️에서 🌙로 미끄러지며 바뀝니다.
// - 배경 #1A1A1A, 카드 #2D2D2D, 텍스트 #E0E0E0를 그대로 썼습니다. 나머지 색(테두리, 입력창 등)은 이 세 색에 맞춰 정했습니다.
// - 선택한 테마는 localStorage의 my-tasks-theme 키에 저장됩니다. 저장된 값이 없으면 운영체제 설정을 따릅니다.
// - 전환할 때 색이 0.3초에 걸쳐 바뀝니다. 페이지를 열 때 밝은 화면이 잠깐 깜빡이지 않도록 테마를 미리 적용합니다.

// 추가 기능
// - 완료 항목 모두 삭제: 검색창 옆에 "Clear completed (2)"처럼 개수와 함께 표시되고, 완료 항목이 없으면 비활성화됩니다. 누르면 확인 창이 뜨고, 확인하면 항목들이 페이드아웃되며 사라집니다.
// - 검색: 입력하는 즉시 목록이 걸러지고, 일치하는 부분이 강조 표시됩니다. Esc로 검색어를 지울 수 있습니다. 카테고리 필터와 함께 적용되며, 검색어는 저장하지 않습니다.
// - 남은 개수 배지: 제목 옆에 "3 left"로 표시되고, 숫자가 바뀔 때 살짝 튀는 효과가 있습니다. 모두 완료하면 초록색 "All done!"으로 바뀝니다.
// - 빈 상태 메시지: 할 일이 하나도 없으면 📝 아이콘과 "할 일이 없습니다. 추가해보세요!"를 보여 줍니다. 검색 결과가 없거나 선택한 카테고리가 비어 있을 때는 각각 다른 문구가 나옵니다.

// 키보드 단축키
// - Alt+N은 입력창으로 이동, Alt+1~4는 All/Work/Personal/Study 필터, Alt+D는 다크 모드 전환입니다.
// - 한글 입력 상태에서도 동작하도록 만들었고, 카드 아래에 단축키 안내를 넣었습니다.
// - 확인하지 못한 부분: Chrome과 Edge(Windows)에서 Alt+D는 원래 주소창으로 이동하는 단축키라, 브라우저가 이 앱보다 먼저 가로챌 수 있습니다. 실제로 열어서 Alt+D가 테마를 바꾸는지 봐 주세요. 안 되면 다른 키로 바꾸겠습니다.

// 반응형 (480px 이하)
// - 여백과 제목 크기를 줄였고, 필터 버튼은 4칸 한 줄로 배치했습니다.
// - 버튼, 입력창, 삭제 버튼은 터치하기 좋게 최소 44px로 키웠고, 체크박스도 키웠습니다.
// - 터치 기기에서는 마우스를 올려야 보이던 삭제 버튼을 항상 보여 주고, 단축키 안내는 숨깁니다. 텍스트 수정은 더블탭으로 시작합니다.
// - 입력창 글자를 16px로 해서, iPhone에서 입력창을 누를 때 화면이 확대되지 않습니다.

// 인터랙션 피드백
// - 추가, 삭제, 완료 체크, 수정, 수정 취소, 필터 단축키, 테마 전환 때마다 화면 아래에 2초간 짧은 안내 메시지가 뜹니다.
// - 빈 입력으로 추가하면 입력창이 좌우로 흔들리며 빨갛게 표시됩니다.
// - 새 할 일이 현재 필터나 검색 때문에 목록에 보이지 않으면, 그렇다고 알려 줍니다.
// - 버튼을 누르면 살짝 눌리는 효과가 있고, 키보드로 이동할 때는 포커스 테두리가 보입니다.

// 확인해 주실 점
// - 빈 상태 문구만 요청하신 대로 한국어이고, 나머지 화면 문구와 안내 메시지는 영어입니다. 한국어로 통일하려면 말씀해 주세요.
// - 모든 색을 테마 변수로 바꾸느라 style.css는 전체를 다시 썼습니다. script.js는 이번에도 맨 위 메모(// Step 4까지)를 그대로 두고 그 아래 코드만 바꿨습니다.

// Step 5
// 5단계 기능을 모두 넣었습니다. jsdom으로 대부분의 동작을 시험했고, 아래 결과에 적은 대로 통과했습니다. 다만 드래그 앤 드롭과 실제 화면 모습은 실제 브라우저에서 확인하지 못했습니다. jsdom은 화면 배치를 계산하지 않아 드래그를 시험할 수 없기 때문입니다.
// 데이터 내보내기·가져오기
// - 목록 아래 Export 버튼은 my-tasks-2026-10-21.json 같은 이름의 파일을 내려받습니다.- Import 버튼으로 파일을 고르면, 현재 할 일이 있을 때 "백업 후 가져오기 / 백업 없이 가져오기 / 취소" 창이 뜹니다. 백업
//   파일을 만들지 못하면 가져오기를 중단합니다.
// - 가져오기는 현재 목록을 통째로 바꿉니다. 기존 목록에 합치는 기능은 없습니다.- 잘못된 파일은 이유별로 안내합니다: 2MB 초과, 읽을 수 없음, JSON 아님, 목록 없음, 쓸 수 있는 항목 없음.
// - 가져온 항목을 검사합니다. 빈 텍스트는 버리고, 중복된 id는 새로 만들고, 없는 카테고리는 개인으로 바꾸고, 잘못된 날짜는
//   현재 시각으로 채웁니다.
// 정렬
// - 정렬 상자에 Active first(기본, 기존 동작과 같음), Newest first, Oldest first, Category, Manual이 있고, 선택한 정렬은  저장됩니다.
// - 각 항목 왼쪽의 ⠿ 손잡이로 드래그합니다. 마우스와 터치 모두 되고, 화면 끝에 가까워지면 자동으로 스크롤됩니다.- 손잡이에 포커스를 두고 ↑/↓ 키로도 옮길 수 있습니다.
// - 다른 정렬 상태에서 드래그하면, 지금 보이는 순서를 바탕으로 Manual로 바뀌고 안내 메시지가 뜹니다.
// 성능
// - 매번 목록 전체를 새로 그리지 않고, 바뀐 항목만 고치고 순서가 바뀐 항목만 옮깁니다.
// - 클릭 등의 이벤트 처리기는 항목마다 붙이지 않고 목록에 한 번만 붙입니다.
// - 검색은 입력이 150ms 멈춘 뒤, 저장은 변경이 300ms 멈춘 뒤 실행합니다. 탭을 닫거나 숨길 때는 기다리던 저장을 바로      실행합니다.
// - 할 일 1,000개로 시험했을 때, 바뀐 것이 없는 다시 그리기는 1회 약 6ms였습니다. jsdom은 실제 브라우저보다 느립니다.
// 근성
// - 모든 버튼에 할 일 이름이 들어간 레이블이 있습니다(예: Delete "Buy milk"). 진행률 막대는 "5 of 10 completed"처럼읽힙니다.
// - 화면 아래 안내 메시지 내용과, 필터·검색 결과 개수, 이동한 위치를 화면 읽기 프로그램이 읽어 줍니다.포커스 관리:
//   - 항목을 삭제하면 다음 항목으로 포커스가 옮겨집니다.
//   - 키보드로 수정을 마치면 그 항목의 ✎ 버튼으로 돌아옵니다.
//   - 확인 창을 닫으면 원래 있던 곳으로 돌아옵니다.
// - Tab을 누르면 처음에 "Skip to new task" 링크가 나타납니다.                                                       더블클릭을 못 하는 키보드 사용자를 위해 ✎ 수정 버튼을 추가했습니다.

// 추가 기능
// - 중복 경고: 대소문자와 공백을 무시하고 같은 할 일이 있으면, 추가하기 전에 확인 창을 띄웁니다. 수정해서 중복이 될 때는
//   막지 않고 안내 메시지로만 알립니다.                                                                             
// - Undo: 삭제나 "완료 항목 모두 삭제" 뒤에 안내 메시지의 Undo 버튼이나 Ctrl+Z로 원래 자리에 되살립니다. 최대 20단계까지 되돌릴 수 있지만, 새로고침하면 기록이 사라집니다.
// - 오늘의 격언: 날마다 바뀌고, ↻ 버튼으로 다른 격언을 볼 수 있습니다. 출처가 확실한 12개를 골랐습니다.
// - 응원 메시지: 완료율 구간에 따라 바뀌고, 100%가 되면 강조 효과가 나옵니다.

// 에러와 엣지 케이스
// - 저장된 데이터가 깨졌을 때: 원본을 my-tasks-corrupt-backup 키에 복사해 두고 안내합니다.
// - 저장 공간이 없거나 막혔을 때: 한 번만 경고합니다.
// - 다른 탭에서 바꿨을 때: 이 탭에도 반영됩니다.
// - 수정 중에 목록이 바뀔 때: 필터·정렬·검색을 바꾸거나 데이터를 가져오면 편집 창을 먼저 닫습니다.
// - 한글 입력 중 Enter: 조합이 끝나기 전에는 저장하지 않습니다.
// - 잘못된 저장값: 필터나 정렬 값이 이상하면 기본값을 씁니다.
// - 글자 수 제한: 할 일 텍스트는 200자까지입니다.

// 시험 결과 (jsdom)
// 중복 경고, 삭제와 Undo, Ctrl+Z, 정렬 4종과 저장, 키보드 이동, 수정 중 필터 전환, 검색 대기, 저장 대기, 완료 항목 삭제와 Undo, 잘못된 가져오기 파일 4종, 백업 후 가져오기, 깨진 저장 데이터를 시험했고 모두 예상대로 동작했습니다. 테스트 중 에러는 없었습니다.

// 시험하다 버그 하나를 찾아 고쳤습니다. 파일을 읽지 못한 경우에도 "JSON이 아님"으로 잘못 안내하던 문제입니다.

// 참고
// - 주석은 기능별 구획과 함수 설명으로 자세히 달았고, script.js는 약 1,560줄이 되었습니다. 맨 위 메모(// Step 5까지)는 이번에도 그대로 두었습니다.
// - Clear completed 버튼은 목록 아래 Export·Import 옆으로 옮겼습니다.
// - 이전에 말씀드린 대로 Alt+D가 브라우저 주소창 단축키와 겹칠 수 있습니다.
// - 화면 문구는 빈 상태 메시지만 한국어이고, 나머지는 영어입니다.


// study_02/web_version/ 폴더를 새로 만들고, 데스크톱 전체 화면에 맞춘 버전을 저장했습니다. 원래 study_02에 있던 파일은
// 그대로 두었습니다.
                                                                                                                     
// 바뀐 점 (창 너비 960px 이상)
// - 화면 구성: 카드가 화면 거의 전체로 넓어지고(최대 1600px) 두 칸으로 나뉩니다.
//   - 맨 위: 제목과 남은 개수가 왼쪽, 다크 모드 스위치가 오른쪽에 있고 아래에 구분선이 있습니다.
//   - 왼쪽 칸: 오늘의 격언, 진행률, 카테고리 필터가 있습니다. 카테고리별 진행률 막대는 세로로 쌓이고, 필터는 "CATEGORIES" 제목 아래 세로 메뉴가 됩니다.
//   - 오른쪽 칸: 입력창, 검색·정렬, 할 일 목록, Clear completed와 Export·Import가 넓은 폭으로 놓입니다.
// - 왼쪽 칸 고정: 목록이 길어져 스크롤해도 왼쪽 칸은 화면에 계속 보입니다(창 높이 700px 이상일 때).
// - 크기: 입력창, Add 버튼, 할 일 항목, 빈 상태 메시지를 넓은 화면에 맞게 키웠습니다.
// - 창 너비별:
//   - 1400px 이상: 여백을 조금 더 줍니다.
//   - 481–959px: 기존 한 칸 구성에서 폭만 600px → 760px로 넓혔습니다.
//   - 480px 이하: 모바일 레이아웃은 그대로입니다.

// 수정한 파일
// - index.html: 레이아웃용 묶음 두 개(<aside class="sidebar">, <section class="workspace">)를 추가했습니다. id는 하나도 바꾸지 않았습니다.
// - style.css: 화면 크기별 레이아웃 규칙을 파일 끝에 추가했습니다.
// - script.js: 맨 위 생성 시각 주석 말고는 기존 파일과 같습니다.

// 확인한 것
// - Chrome 헤드리스로 다음 크기의 스크린샷을 찍어 확인했습니다: 1600·1440·1280(다크 모드)·900·400px, 할 일이 있을 때와 빈 목록.
//   - 처음 찍었을 때, 할 일이 없으면 제목과 본문 사이에 빈 공간이 크게 생기는 문제가 있어 고쳤습니다.
// - 기존 jsdom 기능 테스트를 새 폴더에서 다시 돌렸고, 모두 통과했으며 에러도 없었습니다.
// - 실제 브라우저에서 직접 써 보지는 않았습니다. 특히 드래그는 확인하지 못했습니다.

// web_version/index.html을 브라우저로 열어 보시면 됩니다. 다만 file://로 열면 브라우저에 따라 기존 버전과 저장 데이터를 같이 쓸 수도 있습니다.

// script.js에서 다크 모드를 직접 처리하는 함수는 applyTheme과 toggleTheme 두 개입니다. 두 함수를 부르는 곳은 클릭 이벤트, Alt+D 단축키, 다른 탭과의 동기화, 시작 코드 네 군데입니다. 첫 화면 테마는 index.html의 짧은 스크립트가 미리 정합니다. study_02/script.js와 web_version/script.js는 첫 줄 주석만 다르므로 아래 줄 번호는 두 파일에 똑같이 적용됩니다.

// 1. applyTheme(theme) — 테마를 화면에 적용 (script.js:952)

// function applyTheme(theme) {
//   root.dataset.theme = theme;
//   themeToggle.setAttribute("aria-checked", String(theme === "dark"));
// }
// - root는 <html> 요소입니다. data-theme="dark"나 "light"를 붙이면 CSS의 :root[data-theme="dark"] 규칙이 적용됩니다. 이
//   규칙이 색상 변수(--bg, --card, --text 등)를 다크 값으로 바꿔서 화면 전체 색이 바뀝니다.
// - 토글 버튼의 aria-checked도 함께 바꿉니다. 그래서 화면 읽기 프로그램이 스위치가 켜졌는지 꺼졌는지 알 수 있습니다.
//   CSS는 이 값을 보고 스위치 동그라미를 오른쪽으로 옮기고 ☀️를 🌙로 바꿉니다.
// - 이 함수는 화면만 바꾸고 저장은 하지 않습니다.

// 2. toggleTheme() — 사용자가 테마를 바꿀 때 (script.js:957)

// function toggleTheme() {
//   const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
//   root.classList.add("theme-transition");
//   clearTimeout(themeTransitionTimer);
//   themeTransitionTimer = setTimeout(
//     () => root.classList.remove("theme-transition"),
//     THEME_TRANSITION_MS,
//   );
//   applyTheme(nextTheme);
//   saveSetting(THEME_STORAGE_KEY, nextTheme);
//   notify(nextTheme === "dark" ? "Dark mode on 🌙" : "Light mode on ☀️");
// }
// 실행 순서는 다음과 같습니다.
// 1. 다음 테마 결정: 지금이 다크면 라이트로, 아니면 다크로 바꿉니다.
// 2. 부드러운 전환: theme-transition 클래스를 350ms(THEME_TRANSITION_MS) 동안만 붙입니다. 이 클래스가 붙어 있는 동안
//    CSS가 모든 요소의 색을 0.3초에 걸쳐 바꿉니다. 사용자가 직접 바꿀 때만 붙이므로, 페이지를 처음 열 때는 색이 서서히
//    바뀌지 않습니다.
// 3. 연속 입력 처리: 빠르게 여러 번 눌러도 clearTimeout으로 이전 타이머를 지우기 때문에 클래스가 중간에 빠지지 않습니다.
// 4. 적용과 저장: applyTheme으로 화면에 적용하고, saveSetting으로 localStorage의 my-tasks-theme에 저장합니다.
// 5. 알림: 화면 아래 토스트 메시지로 바뀐 테마를 알려 줍니다.

// 3. 저장 도우미 saveSetting(key, value) (script.js:501)

// localStorage에 값을 저장합니다. 시크릿 모드처럼 저장이 막힌 환경에서도 앱이 멈추지 않도록, 에러는 try/catch로 잡아 콘솔에만 기록합니다.

// 4. 함수를 부르는 곳

// ┌────────────────┬──────────────────────────────────────────────────────────────────────────────────────────────────┐
// │      위치      │                                             하는 일                                                │
// ├────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────┤
// │ script.js:1613 │ 토글 버튼 클릭 → toggleTheme                                                                       │
// ├────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────┤
// │ script.js:1684 │ Alt+D 단축키 → toggleTheme (preventDefault로 브라우저 기본 동작을 막음)                               │
// ├────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────┤
// │ script.js:1710 │ storage 이벤트: 다른 탭에서 테마를 바꾸면 이 탭에도 applyTheme으로 적용 (값이 dark나 light일              │
// │                │ 때만)                                                                                             │
// ├────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────┤
// │ script.js:1733 │ 시작할 때 applyTheme을 한 번 호출해 토글 버튼의 aria-checked를 현재 테마에 맞춤                          │
// └────────────────┴──────────────────────────────────────────────────────────────────────────────────────────────────┘

// 5. 함께 동작하는 index.html의 head 스크립트

// script.js는 <body> 끝에서 실행되므로, 테마를 거기서만 정하면 처음에 흰 화면이 잠깐 보였다가 어두워질 수 있습니다. 이를 막기 위해 <head>의 짧은 스크립트가 화면을 그리기 전에 테마를 먼저 정합니다.
// - 저장된 테마가 있으면 그 값을 씁니다.
// - 없으면 운영체제 설정(prefers-color-scheme: dark)을 따릅니다.

// 이 스크립트가 정한 data-theme 값을 script.js:1733의 시작 코드가 그대로 이어받습니다.

// web_version은 데스크톱 화면에 대체로 잘 맞춰져 있지만, 작은 노트북 너비의 입력창과 긴 목록일 때 버튼 위치는 손볼 필요가 있습니다. 코드를 읽고, Chrome 헤드리스로 1920×1080, 1440, 1280, 960×720 크기에서 할 일 40개(긴 텍스트 포함)를 넣어 
// 화면을 찍고 위치를 측정해 확인했습니다.
                                                                                                                       
// 잘 되어 있는 점

// ┌────────────────┬─────────────────────────────────────────────────────────────────────────────────────────────────┐
// │      항목      │                                            확인 내용                                              │
// ├────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────┤
// │ 넓은 화면 활용 │ 960px 이상에서 두 칸으로 바뀝니다. 1920px에서는 카드 폭이 1600px까지 늘어나고 화면 높이를                   │
// │                │ 채웁니다.                                                                                         │
// ├────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────┤
// │ 왼쪽 칸 고정   │ 1500px 스크롤한 뒤에도 왼쪽 칸이 화면 위쪽(24px)에 그대로 있는 것을 측정으로 확인했습니다.                   │
// ├────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────┤
// │ 마우스 사용    │ 마우스를 올리면 항목이 살짝 떠오르고, 그때 수정·삭제 버튼이 진하게 보입니다. 더블클릭으로 바로                 │
// │                │ 수정할 수 있고, 손잡이를 마우스로 끌어 순서를 바꿀 수 있습니다.                                          │
// ├────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────┤
// │ 키보드 사용    │ Alt+N, Alt+1–4, Alt+D, Ctrl+Z, 검색창에서 Esc, 손잡이에서 ↑/↓, 수정 중 Enter/Esc가 됩니다.             │
// │                │ 단축키 안내는 마우스가 있는 기기에서만 보입니다.                                                       │
// ├────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────┤
// │ 다크 모드·크기 │ 1280px 다크 모드, 960–481px 한 칸, 480px 이하 모바일 레이아웃이 모두 정상으로 보였습니다.                  │
// │  전환          │                                                                                                  │
// ├────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────┤
// │ 많은 할 일     │ 바뀐 항목만 다시 그리고 검색·저장을 잠깐 기다렸다 실행하므로, 할 일이 많아도 느려지지 않습니다.                │
// │                │  할 일 1,000개로 시험해 확인했습니다.                                                                │
// └────────────────┴─────────────────────────────────────────────────────────────────────────────────────────────────┘

// 개선이 필요한 점

// 1. 960–1100px 너비에서 입력창이 좁습니다. 960px에서 찍어 보니 입력창이 약 175px밖에 안 되어 "What needs to be…"처럼 안내 문구가 잘립니다. 카테고리 선택(최소 130px)과 Add 버튼(최소 110px)의 최소 폭 때문입니다. 작은 노트북에서 실제로 보일 수 있는 문제입니다.
// 2. 목록이 길면 Clear completed, Export, Import 버튼이 너무 아래에 있습니다. 할 일 40개일 때 문서 높이가 약 3,800px라서, 이 버튼을 쓰려면 끝까지 스크롤해야 합니다. 왼쪽 칸은 필터 아래가 비어 있으므로 데스크톱에서는 이 버튼들과 단축키 안내를 왼쪽 칸으로 옮기는 게 좋습니다.
// 3. 아주 넓은 화면에서는 항목 한 줄이 너무 깁니다. 1920px에서 항목 폭이 약 1,050px라서, 할 일 텍스트와 오른쪽 끝의 ✎·✕ 버튼 사이가 멉니다. 오른쪽 칸에 최대 폭(예: 900px)을 두면 읽기도 누르기도 편해집니다.
// 4. 드래그 중 자동 스크롤이 마우스를 움직일 때만 됩니다. 화면 가장자리에서 마우스를 멈추면 스크롤도 멈춥니다. 긴 목록에서 멀리 옮기기가 불편할 수 있습니다.
// 5. 데스크톱 사용자가 기대하는 키보드 기능이 몇 가지 없습니다. 검색창으로 바로 가는 단축키(예: /나 Ctrl+K)가 없고, ↑/↓로 항목 사이를 오가는 기능도 없습니다. 지금은 Tab으로만 이동합니다.
// 6. Alt+D는 브라우저 단축키와 겹칠 수 있습니다. 윈도우의 Chrome·Edge에서 Alt+D는 주소창으로 이동하는 단축키입니다. 페이지가 이를 막지 못할 가능성이 있는데, 실제 브라우저에서는 확인하지 않았습니다.

// 확인하지 못한 것

// 마우스 드래그의 실제 느낌, 마우스를 올렸을 때의 효과, Alt+D 충돌은 헤드리스로 확인할 수 없어서 직접 써 보시는 게 좋습니다.

// 원하시면 1–3번(입력창 공간, 버튼을 왼쪽 칸으로 이동, 오른쪽 칸 최대 폭)은 CSS와 HTML 조금만 바꾸면 바로 고칠 수 있습니다. 4–5번은 기능 추가라서, 고를지 정해 주시면 진행하겠습니다.

// 점검이 끝났습니다. 설치는 정상이고 정리할 항목이 없어서, 제안할 변경은 한 가지뿐입니다. 자동 모드를 기본 권한 모드로 지정하는 것입니다.

// 요약

// Claude Code 2.1.306은 최신 버전이고, 설정 파일에도 문법 오류가 없습니다. 직접 설치한 스킬(작업별 지침 파일), MCP 
// 서버(외부 도구 연결), 훅(이벤트마다 자동으로 실행되는 스크립트)이 하나도 없어서 정리할 것이 없습니다. 다만 기록이 7개
// 세션, 3일치뿐이라 사용 빈도로 판단하기에는 데이터가 부족합니다.                                                                                                                                                                        ┌─────────────────────────┬────────────┬────────────────┬──────────────┬────────┬────────────────┬───────────────┐
// │                         │            │                │    사용      │ 최근   │   컨텍스트     │               │
// │        구성 요소        │    종류    │      범위      │ 횟수(설치 후 │  사용  │   비용(추정)   │     판단      │
// │                         │            │                │     누적)    │        │                │               │
// ├─────────────────────────┼────────────┼────────────────┼──────────────┼────────┼────────────────┼───────────────┤
// │ agents-md, telemetry,   │ 플러그인   │ 기본 내장      │ 0            │ 아니요 │ 작음           │ 손대지        │
// │ plugin-authoring, diff  │            │                │              │        │                │ 않음(내장)    │
// ├─────────────────────────┼────────────┼────────────────┼──────────────┼────────┼────────────────┼───────────────┤
// │                         │            │                │ 연결이라     │ 예     │                │               │
// │ ide (getDiagnostics 등) │ MCP 서버   │ IDE 연결       │ 횟수 기록    │ (3회)  │ 일부 상주      │ 유지          │
// │                         │            │                │ 없음         │        │                │               │
// ├─────────────────────────┼────────────┼────────────────┼──────────────┼────────┼────────────────┼───────────────┤
// │ Gmail, Google Calendar, │ claude.ai  │                │ 연결이라     │        │ 지연 로드라    │ 판단          │
// │  Google Drive           │ 커넥터     │ 계정           │ 횟수 기록    │ 아니요 │ 거의 0         │ 보류(데이터   │
// │                         │            │                │ 없음         │        │                │ 부족)         │
// ├─────────────────────────┼────────────┼────────────────┼──────────────┼────────┼────────────────┼───────────────┤
// │                         │ claude.ai  │                │ 연결이라     │        │ 지연 로드라    │ 판단          │
// │ Claude Docs             │ 커넥터     │ 계정           │ 횟수 기록    │ 아니요 │ 거의 0         │ 보류(데이터   │
// │                         │            │                │ 없음         │        │                │ 부족)         │
// ├─────────────────────────┼────────────┼────────────────┼──────────────┼────────┼────────────────┼───────────────┤
// │                         │            │                │              │        │ study_02 작업  │               │
// │ study_01/CLAUDE.md 3개  │ CLAUDE.md  │ 저장소(커밋됨) │ –            │ –      │ 때는 로드 안   │ 이미 간결함   │
// │                         │            │                │              │        │ 됨             │               │
// └─────────────────────────┴────────────┴────────────────┴──────────────┴────────┴────────────────┴───────────────┘

// 조사 범위는 최근 7개 세션(4개 프로젝트, 2026-10-18 ~ 10-21)입니다.

// 점검 결과

// - 0. 설치 상태: 정상입니다. npm 전역 설치 하나만 있고, 기록된 설치 방식과도 일치합니다. 남은 옛 설치가 없고, PATH도
//   정상이며, 모든 설정 파일이 정상적으로 읽힙니다. 에이전트나 스킬 정의 파일은 없습니다.
// - 1. 쓰지 않는 확장 기능: 정리할 것이 없습니다. Gmail, Calendar, Drive, Docs 커넥터는 이번 기간에 한 번도 쓰지
//   않았습니다. 하지만 필요할 때만 불러오는 방식이라 컨텍스트를 차지하지 않고, 사용 기간도 3일뿐이라 지금 지우라고 권하지 않겠습니다. 계속 안 쓰시면 나중에 /mcp에서 꺼도 됩니다.
// - 2. 개인 CLAUDE.md 중복: 개인 파일(~/.claude/CLAUDE.md, CLAUDE.local.md)이 없어서 해당 없습니다.
// - 3·4. 저장소 CLAUDE.md 다듬기와 이전: study_01의 CLAUDE.md 3개는 대부분 코드만 봐서는 알 수 없는 내용입니다. 예를 들면 Python 3.12 고정 이유, 전처리 일치 조건, 생성된 파일 목록입니다. 그래서 잘라낼 것이 없습니다.
//   - 다만 "코드와 주석은 영어로 쓰고, 새 파일 첫 줄에 KST 생성 시각을 쓴다"는 규칙이 study_01/CLAUDE.md에만 있습니다.
//     그래서 지금 같은 study_02 세션에는 이 규칙이 자동으로 로드되지 않습니다. 이번 작업에서는 제가 직접 챙겨               적용했습니다. 모든 폴더에 적용하려면 이 두 규칙을 저장소 루트(D:\minjae\vibe_coding\CLAUDE.md)로 옮기는 것을
//     권합니다. 원하시면 따로 말씀해 주세요.                                                                            버전: 설치된 2.1.306이 최신 채널(latest)의 최신 버전과 같습니다.                                        자주 거부한 읽기 전용 명령: 이번 기간에 거부된 명령이 없어서 해당 없습니다.                                 
// - 10. /usage가 짚은 항목: 고칠 것은 없고 권고만 두 가지입니다.
//   - 컨텍스트 사용의 35%: 무엇이 컨텍스트를 채우는지 /context로 확인해 보세요.
//   - 11%: 다른 작업으로 넘어갈 때는 /clear로 새로 시작하는 게 좋습니다. 이번 대화처럼 MNIST 앱 다음에 할 일 앱으로 넘어가는 경우입니다.

// 참고 사항

// - 5. 느린 훅: 설정된 훅이 없습니다.
// - 6. 늘 차지하는 컨텍스트: 가장 큰 것은 스킬 목록으로 약 5.9k 토큰입니다. 대부분 claude.ai 계정에서 동기화된 docx, pptx, xlsx 같은 스킬이고, 허용 한도(1M의 약 1%, 약 10k) 안에 있습니다. MCP 도구는 약 0.7k입니다. 정확한 값은 /context로 볼 수 있습니다.

// 제안: 자동 모드를 기본으로 (점검 8)

// 지금은 기본 권한 모드가 정해져 있지 않습니다. ~/.claude/settings.json에 "permissions": {"defaultMode": "auto"}를 추가하면, 일상적인 작업은 안전 분류기가 판단해 승인하고 매번 묻지 않습니다. 이 설정은 모든 프로젝트에 적용됩니다. 쓰는 모델이 자동 모드를 지원하지 않는 등 사용할 수 없는 상황이면, 알림을 띄우고 기본 모드로 돌아가므로 막혀서 못 쓰게 되지는 않습니다.
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
//  ☐ 자동 모드

// │ 정리할 항목은 없고, 권한 설정 하나를 권합니다. 자동 모드를 기본 권한 모드로 지정하면 일상적인 작업은 안전 분류기가 승인해서 매번 확인 창이 뜨지 않습니다. 변경 내용은 ~/.claude/settings.json에 "permissions": {"defaultMode": "auto"}를 추가하는 것 하나이고, 모든 프로젝트에 적용됩니다. 나중에 되돌려 달라고 하시면 됩니다. 적용할까요?

// ❯ 1. 적용 (권장)
//      ~/.claude/settings.json에 permissions.defaultMode = "auto"를 추가합니다.
//   2. 아니요, 계속 물어봐 주세요
//      아무것도 바꾸지 않습니다.
//   3. Type something.
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
//   4. Chat about this

// Enter to select · ↑/↓ to navigate · Esc to cancel

//  User answered Claude's questions:
// · 정리할 항목은 없고, 권한 설정 하나를 권합니다. 자동 모드를 기본 권한 모드로 지정하면 일상적인 작업은 안전 분류기가 승인해서 매번 확인 창이 뜨지 않습니다. 변경 내용은 ~/.claude/settings.json에 "permissions": {"defaultMode": "auto"}를 추가하는 것 하나이고, 모든 프로젝트에 적용됩니다. 나중에 되돌려 달라고 하시면 됩니다. 적용할까요? → 적용 (권장)

//   Read 1 file, ran 1 shell command

// 자동 모드를 기본 권한 모드로 지정했습니다. 바뀐 것은 이 설정 하나뿐이고, 정리할 항목은 없어서 다른 것은 손대지 않았습니다.

// 바뀐 파일
// - ~/.claude/settings.json에 "permissions": {"defaultMode": "auto"}를 추가했습니다. 기존 설정(theme, tui)은 그대로이고, 파일이 정상적으로 읽히는 것까지 확인했습니다.
// - 다음 세션부터 모든 프로젝트에 적용됩니다.

// 되돌리는 방법
// 위 파일에서 "permissions" 항목을 지우면 됩니다. 저에게 "자동 모드 기본 설정 되돌려 줘"라고 말씀하셔도 됩니다.

// 권장 사항 (선택)
// "코드는 영어로, 새 파일 첫 줄에 KST 생성 시각" 규칙이 지금은 study_01/CLAUDE.md에만 있어서 study_02 작업 때는 로드되지 않습니다. 저장소 루트의 CLAUDE.md로 옮기면 모든 폴더에 적용됩니다. 원하시면 말씀해 주세요.

// ✻ Sautéed for 1m 44s · done 4:33 PM

// ● How is Claude doing this session? (optional)
//   1: Bad    2: Fine   3: Good   0: Dismiss

/* ==========================================================================
 * Constants
 * ========================================================================== */

// localStorage keys. THEME_STORAGE_KEY is also read by the inline script in index.html.
const STORAGE_KEY = "my-tasks";
const FILTER_STORAGE_KEY = "my-tasks-filter";
const SORT_STORAGE_KEY = "my-tasks-sort";
const THEME_STORAGE_KEY = "my-tasks-theme";
// Where unreadable saved data is copied before it is replaced, so nothing is silently lost
const CORRUPT_BACKUP_KEY = "my-tasks-corrupt-backup";

const CATEGORIES = {
  work: "Work",
  personal: "Personal",
  study: "Study",
};
const CATEGORY_ORDER = Object.keys(CATEGORIES);
const DEFAULT_CATEGORY = "personal";

// Order matches the Alt+1..4 shortcuts
const FILTERS = ["all", ...CATEGORY_ORDER];
const FILTER_LABELS = { all: "All", ...CATEGORIES };

const SORT_MODES = {
  status: "Active first",
  newest: "Newest first",
  oldest: "Oldest first",
  category: "Category",
  manual: "Manual (drag)",
};
const DEFAULT_SORT = "status";

// Matches the maxlength attributes in index.html
const MAX_TEXT_LENGTH = 200;
const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
// How many delete actions Ctrl+Z / Undo can step back through
const MAX_UNDO_STEPS = 20;

// Upper bound for exit animations, in case animationend never fires
const ANIMATION_FALLBACK_MS = 600;
const TOAST_DURATION_MS = 2500;
const UNDO_TOAST_DURATION_MS = 6000;
const THEME_TRANSITION_MS = 350;
const SEARCH_DEBOUNCE_MS = 150;
const SAVE_DEBOUNCE_MS = 300;
// Distance from the viewport edge that starts auto-scrolling while dragging
const DRAG_SCROLL_EDGE_PX = 60;
const DRAG_SCROLL_STEP_PX = 12;

const EXPORT_FORMAT = { app: "my-tasks", version: 1 };

const QUOTES = [
  { text: "Well done is better than well said.", author: "Benjamin Franklin" },
  { text: "Lost time is never found again.", author: "Benjamin Franklin" },
  { text: "The best way out is always through.", author: "Robert Frost" },
  { text: "The journey of a thousand miles begins with one step.", author: "Lao Tzu" },
  { text: "Do or do not. There is no try.", author: "Yoda" },
  { text: "You miss 100% of the shots you don't take.", author: "Wayne Gretzky" },
  {
    text: "We are what we repeatedly do. Excellence, then, is not an act, but a habit.",
    author: "Will Durant",
  },
  { text: "Nothing will work unless you do.", author: "Maya Angelou" },
  { text: "Either you run the day or the day runs you.", author: "Jim Rohn" },
  { text: "Productivity is never an accident.", author: "Paul J. Meyer" },
  { text: "Small deeds done are better than great deeds planned.", author: "Peter Marshall" },
  {
    text: "Whether you think you can, or you think you can't, you're right.",
    author: "Henry Ford",
  },
];

/* ==========================================================================
 * DOM references
 * ========================================================================== */

const root = document.documentElement;
const form = document.getElementById("todo-form");
const input = document.getElementById("todo-input");
const categorySelect = document.getElementById("category-select");
const filterBar = document.getElementById("filter-bar");
const searchInput = document.getElementById("search-input");
const sortSelect = document.getElementById("sort-select");
const clearCompletedButton = document.getElementById("clear-completed");
const exportButton = document.getElementById("export-button");
const importButton = document.getElementById("import-button");
const importFileInput = document.getElementById("import-file");
const list = document.getElementById("todo-list");
const emptyMessage = document.getElementById("empty-message");
const remainingBadge = document.getElementById("remaining-badge");
const themeToggle = document.getElementById("theme-toggle");
const quoteText = document.getElementById("quote-text");
const quoteAuthor = document.getElementById("quote-author");
const quoteButton = document.getElementById("quote-button");
const cheerMessage = document.getElementById("cheer-message");
const toast = document.getElementById("toast");
const toastMessage = document.getElementById("toast-message");
const toastAction = document.getElementById("toast-action");
const announcer = document.getElementById("announcer");
const dialog = document.getElementById("dialog");
const dialogTitle = document.getElementById("dialog-title");
const dialogMessage = document.getElementById("dialog-message");
const dialogActions = document.getElementById("dialog-actions");

const overallLabel = document.getElementById("overall-label");
const overallBar = document.getElementById("overall-bar");
const overallFill = document.getElementById("overall-fill");
const todayCount = document.getElementById("today-count");
const categoryStats = document.querySelectorAll(".category-stat");

/* ==========================================================================
 * State
 * ========================================================================== */

// Startup notices are collected here and shown once the UI is ready
const startupWarnings = [];

// Each todo: { id, text, completed, createdAt, category }.
// The array order is the "manual" order used by drag and drop.
let todos = loadTodos();
let currentFilter = loadSetting(FILTER_STORAGE_KEY, FILTERS, "all");
let currentSort = loadSetting(SORT_STORAGE_KEY, Object.keys(SORT_MODES), DEFAULT_SORT);
// The search query is not saved; it starts empty on every visit
let searchQuery = "";

// Keyed rendering: one <li> per todo id, reused across renders
const itemElements = new Map();
// What each <li> currently shows, so unchanged items are not rebuilt
const renderedSignatures = new WeakMap();

// Ids that get an entry animation on the next render
const justAddedIds = new Set();
let justMovedId = null;
// Ids whose exit animation is running; their buttons are ignored meanwhile
const removingIds = new Set();
// Id of the item whose inline editor is open, if any
let editingId = null;
// Closes the open inline editor: closeActiveEditor(save). Null when none is open.
let closeActiveEditor = null;

// Each entry: { label, entries: [{ todo, index }] }, newest last
const undoStack = [];

let toastTimer = null;
let themeTransitionTimer = null;
let lastRemaining = null;
let lastPercent = null;
let storageErrorShown = false;
let quoteIndex = getDailyQuoteIndex();
let dragState = null;

/* ==========================================================================
 * Utilities
 * ========================================================================== */

/**
 * Delays calls to fn until `wait` ms pass without another call.
 * The returned function also has flush() (run a pending call now)
 * and pending() (whether a call is waiting).
 */
function debounce(fn, wait) {
  let timer = null;
  let lastArgs = [];
  const debounced = (...args) => {
    lastArgs = args;
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn(...lastArgs);
    }, wait);
  };
  debounced.flush = () => {
    if (timer === null) return;
    clearTimeout(timer);
    timer = null;
    fn(...lastArgs);
  };
  debounced.pending = () => timer !== null;
  return debounced;
}

function createId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

function isCategory(value) {
  // hasOwn, not `in`, so inherited names like "toString" are rejected
  return typeof value === "string" && Object.hasOwn(CATEGORIES, value);
}

// Collapses line breaks and surrounding spaces from pasted or imported text
function cleanText(text) {
  return text.replace(/\s+/g, " ").trim().slice(0, MAX_TEXT_LENGTH);
}

// Comparison key for duplicate detection: case- and spacing-insensitive
function duplicateKey(text) {
  return cleanText(text).toLowerCase();
}

function pluralize(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function toPercent(done, total) {
  return total === 0 ? 0 : Math.round((done / total) * 100);
}

function isToday(isoString) {
  return new Date(isoString).toDateString() === new Date().toDateString();
}

// Local date as YYYY-MM-DD, used in export file names
function formatDateStamp(date = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatRelativeTime(isoString) {
  const seconds = Math.floor((Date.now() - new Date(isoString).getTime()) / 1000);
  // Also covers timestamps slightly in the future (clock changes, other devices)
  if (seconds < 60) return "just now";

  const units = [
    ["year", 365 * 24 * 60 * 60],
    ["month", 30 * 24 * 60 * 60],
    ["day", 24 * 60 * 60],
    ["hour", 60 * 60],
    ["minute", 60],
  ];
  for (const [unit, size] of units) {
    const value = Math.floor(seconds / size);
    if (value >= 1) return `${value} ${unit}${value > 1 ? "s" : ""} ago`;
  }
  return "just now";
}

// Whether keyboard focus is in a field where keys should type text
function isTypingTarget(element) {
  return (
    element instanceof HTMLElement &&
    (element.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName))
  );
}

/* ==========================================================================
 * Persistence
 * ========================================================================== */

/**
 * Validates one stored or imported task and fills in safe defaults.
 * Returns null when the entry is unusable (e.g. missing text).
 * `usedIds` collects ids seen so far so duplicates get a fresh id.
 */
function sanitizeTodo(raw, usedIds) {
  if (!raw || typeof raw !== "object") return null;

  const text = typeof raw.text === "string" ? cleanText(raw.text) : "";
  if (!text) return null;

  let id = typeof raw.id === "string" && raw.id.trim() ? raw.id : createId();
  if (usedIds.has(id)) id = createId();
  usedIds.add(id);

  const time = Date.parse(raw.createdAt);
  return {
    id,
    text,
    completed: raw.completed === true,
    createdAt: Number.isNaN(time) ? new Date().toISOString() : new Date(time).toISOString(),
    category: isCategory(raw.category) ? raw.category : DEFAULT_CATEGORY,
  };
}

/** Sanitizes a list of raw tasks, returning the valid ones and how many were dropped. */
function sanitizeTodos(rawList) {
  const usedIds = new Set();
  const valid = [];
  for (const raw of rawList) {
    const todo = sanitizeTodo(raw, usedIds);
    if (todo) valid.push(todo);
  }
  return { valid, skipped: rawList.length - valid.length };
}

function loadTodos() {
  let raw;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    startupWarnings.push("Storage is blocked, so tasks won't be saved in this browser.");
    return [];
  }
  if (raw === null) return [];

  try {
    const saved = JSON.parse(raw);
    if (!Array.isArray(saved)) throw new Error("Saved tasks are not a list");
    const { valid, skipped } = sanitizeTodos(saved);
    if (skipped > 0) {
      startupWarnings.push(`Skipped ${pluralize(skipped, "unreadable saved task")}.`);
    }
    return valid;
  } catch (error) {
    // Keep the unreadable data so it can be recovered by hand
    console.error("Failed to read saved tasks:", error);
    try {
      localStorage.setItem(CORRUPT_BACKUP_KEY, raw);
    } catch {
      // Nothing more we can do; the warning below still tells the user
    }
    startupWarnings.push(
      `Saved tasks were unreadable and have been reset (a copy is in localStorage under "${CORRUPT_BACKUP_KEY}").`,
    );
    return [];
  }
}

function writeTodos() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
    storageErrorShown = false;
  } catch (error) {
    console.error("Failed to save tasks:", error);
    // Warn once per failure streak instead of on every change
    if (!storageErrorShown) {
      storageErrorShown = true;
      notify("Couldn't save tasks: browser storage is full or blocked.");
    }
  }
}

// Batches rapid changes (typing, dragging, bulk toggles) into one write
const scheduleSave = debounce(writeTodos, SAVE_DEBOUNCE_MS);

function loadSetting(key, allowed, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return allowed.includes(saved) ? saved : fallback;
  } catch {
    return fallback;
  }
}

function saveSetting(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    console.error(`Failed to save ${key}:`, error);
  }
}

/* ==========================================================================
 * Feedback: toast, screen reader announcements, dialog
 * ========================================================================== */

/**
 * Reads a message to screen readers through the visually hidden live region.
 * Clearing first makes repeated identical messages be read again.
 */
function announce(message) {
  announcer.textContent = "";
  setTimeout(() => {
    announcer.textContent = message;
  }, 50);
}

/**
 * Shows a short toast and announces it to screen readers.
 * options.action: { label, onClick, hint } adds a button (e.g. Undo);
 * `hint` is extra text only screen readers hear, such as a shortcut.
 */
function notify(message, { action = null, duration = TOAST_DURATION_MS } = {}) {
  toastMessage.textContent = message;
  toastAction.hidden = !action;
  toastAction.onclick = null;
  if (action) {
    toastAction.textContent = action.label;
    toastAction.onclick = () => {
      hideToast();
      action.onClick();
    };
  }
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, duration);
  announce(action?.hint ? `${message}. ${action.hint}` : message);
}

function hideToast() {
  clearTimeout(toastTimer);
  toast.classList.remove("visible");
}

// Keep the toast open while the pointer or keyboard focus is on it
toast.addEventListener("pointerenter", () => clearTimeout(toastTimer));
toast.addEventListener("pointerleave", () => {
  toastTimer = setTimeout(hideToast, TOAST_DURATION_MS);
});
toast.addEventListener("focusin", () => clearTimeout(toastTimer));
toast.addEventListener("focusout", () => {
  toastTimer = setTimeout(hideToast, TOAST_DURATION_MS);
});

/**
 * Opens the modal dialog and resolves with the chosen action's value,
 * or "cancel" when it is dismissed with Esc.
 * actions: [{ label, value, variant: "primary" | "danger" | undefined, autofocus }]
 * Falls back to window.confirm where <dialog> is not supported.
 */
function showDialog({ title, message, actions }) {
  if (typeof dialog.showModal !== "function") {
    const confirmed = window.confirm(`${title}\n\n${message}`);
    return Promise.resolve(confirmed ? actions[0].value : "cancel");
  }
  // Only one dialog at a time; a second request counts as cancelled
  if (dialog.open) return Promise.resolve("cancel");

  dialogTitle.textContent = title;
  dialogMessage.textContent = message;
  dialogActions.replaceChildren(
    ...actions.map(({ label, value, variant, autofocus }) => {
      const button = document.createElement("button");
      button.type = "submit";
      button.value = value;
      button.textContent = label;
      button.className = `dialog-button${variant ? ` ${variant}` : ""}`;
      button.autofocus = Boolean(autofocus);
      return button;
    }),
  );

  // Remember focus so it can return to where the user was
  const previousFocus = document.activeElement;
  dialog.returnValue = "cancel";
  dialog.showModal();

  return new Promise((resolve) => {
    dialog.addEventListener(
      "close",
      () => {
        if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
          previousFocus.focus();
        }
        resolve(dialog.returnValue || "cancel");
      },
      { once: true },
    );
  });
}

/* ==========================================================================
 * Animation helpers
 * ========================================================================== */

// Restarts a one-shot CSS animation class on an element
function replayAnimation(element, className) {
  element.classList.remove(className);
  void element.offsetWidth; // Force a reflow so the animation starts again
  element.classList.add(className);
}

// Runs an exit animation, then calls onDone exactly once
function playExitAnimation(element, className, onDone) {
  element.classList.add(className, "animating");
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    onDone();
  };
  element.addEventListener("animationend", finish, { once: true });
  setTimeout(finish, ANIMATION_FALLBACK_MS);
}

// Animates several elements out and resolves when all are done
function playExitAnimations(elements, className) {
  return Promise.all(
    elements.map((element) => new Promise((resolve) => {
      playExitAnimation(element, className, resolve);
    })),
  );
}

/* ==========================================================================
 * Filtering and sorting
 * ========================================================================== */

function matchesFilter(todo) {
  return currentFilter === "all" || todo.category === currentFilter;
}

function matchesSearch(todo) {
  return todo.text.toLowerCase().includes(searchQuery.toLowerCase());
}

function isVisible(todo) {
  return matchesFilter(todo) && matchesSearch(todo);
}

/**
 * Returns a sorted copy of `items` for the current sort mode.
 * Array.prototype.sort is stable, so ties keep the manual (array) order.
 */
function sortTodos(items) {
  const sorted = [...items];
  switch (currentSort) {
    case "status":
      return sorted.sort((a, b) => Number(a.completed) - Number(b.completed));
    case "newest":
      return sorted.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    case "oldest":
      return sorted.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    case "category":
      return sorted.sort(
        (a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category),
      );
    default: // "manual"
      return sorted;
  }
}

function getVisibleTodos() {
  return sortTodos(todos.filter(isVisible));
}

function findTodo(id) {
  return todos.find((todo) => todo.id === id);
}

/* ==========================================================================
 * Task actions
 * ========================================================================== */

/**
 * Closes the inline editor before a change that could remove or rebuild its row
 * (filter, sort, search, import). A removed element fires no focusout, so
 * without this the editor would stay "open" with nothing on screen.
 */
function finishActiveEdit(shouldSave) {
  if (closeActiveEditor) closeActiveEditor(shouldSave);
}

/** Saves (debounced) and re-renders after any change to `todos`. */
function commit() {
  scheduleSave();
  render();
}

function findDuplicate(text, ignoreId = null) {
  const key = duplicateKey(text);
  return todos.find((todo) => todo.id !== ignoreId && duplicateKey(todo.text) === key);
}

async function handleAdd() {
  const text = cleanText(input.value);
  if (!text) {
    replayAnimation(input, "shake");
    notify("Please enter a task first.");
    input.focus();
    return;
  }

  const duplicate = findDuplicate(text);
  if (duplicate) {
    const status = duplicate.completed ? "completed" : "not completed yet";
    const choice = await showDialog({
      title: "Duplicate task",
      message: `"${duplicate.text}" already exists in ${CATEGORIES[duplicate.category]} (${status}). Add it again?`,
      actions: [
        { label: "Add anyway", value: "add", variant: "primary" },
        { label: "Cancel", value: "cancel", autofocus: true },
      ],
    });
    if (choice !== "add") {
      input.focus();
      input.select();
      return;
    }
  }

  addTodo(text, categorySelect.value);
  input.value = "";
  input.focus();
}

function addTodo(text, category) {
  const todo = {
    id: createId(),
    text,
    completed: false,
    createdAt: new Date().toISOString(),
    category: isCategory(category) ? category : DEFAULT_CATEGORY,
  };
  todos.push(todo);
  justAddedIds.add(todo.id);
  commit();

  if (isVisible(todo)) {
    notify("Task added.");
  } else {
    notify(`Task added to ${CATEGORIES[todo.category]} (hidden by the current filter or search).`);
  }
}

/**
 * Removes tasks and records them so Undo can put them back where they were.
 * `elements` are the visible <li>s to fade out first (may be empty).
 */
async function removeTodos(ids, elements, label) {
  const idSet = new Set(ids);
  // Mark first so clicks during the animation are ignored
  for (const id of idSet) removingIds.add(id);
  await playExitAnimations(elements, "fade-out");

  const entries = [];
  todos.forEach((todo, index) => {
    if (idSet.has(todo.id)) entries.push({ todo, index });
  });
  for (const id of idSet) removingIds.delete(id);
  if (entries.length === 0) return; // Already removed elsewhere (e.g. another tab)

  todos = todos.filter((todo) => !idSet.has(todo.id));
  undoStack.push({ label, entries });
  if (undoStack.length > MAX_UNDO_STEPS) undoStack.shift();
  commit();

  notify(label, {
    action: { label: "Undo", onClick: undoLastDelete, hint: "Press Ctrl+Z to undo" },
    duration: UNDO_TOAST_DURATION_MS,
  });
}

function deleteTodo(id, item) {
  if (removingIds.has(id)) return;
  // Pick where focus goes next before the item disappears
  const neighbor = item.nextElementSibling ?? item.previousElementSibling;
  const hadFocus = item.contains(document.activeElement);

  removeTodos([id], [item], "Task deleted").then(() => {
    if (!hadFocus) return;
    const target = neighbor?.isConnected ? neighbor.querySelector(".todo-checkbox") : input;
    (target ?? input).focus();
  });
}

/** Restores the most recently deleted task(s) at their original positions. */
function undoLastDelete() {
  const step = undoStack.pop();
  if (!step) {
    notify("Nothing to undo.");
    return;
  }

  let restored = 0;
  // Ascending original index rebuilds the original order when several were removed together
  for (const { todo, index } of [...step.entries].sort((a, b) => a.index - b.index)) {
    if (findTodo(todo.id)) continue; // Already back (e.g. restored in another tab)
    todos.splice(Math.min(index, todos.length), 0, todo);
    justAddedIds.add(todo.id);
    restored += 1;
  }
  commit();

  if (restored === 0) {
    notify("Those tasks are already back.");
    return;
  }
  const hidden = step.entries.filter(({ todo }) => !isVisible(todo)).length;
  notify(
    `Restored ${pluralize(restored, "task")}` +
      (hidden > 0 ? ` (${hidden} hidden by the current filter or search).` : "."),
  );
}

function toggleTodo(id, item) {
  const todo = findTodo(id);
  if (!todo || removingIds.has(id)) return;
  todo.completed = !todo.completed;
  scheduleSave();
  renderStats();
  renderToolbar();
  notify(todo.completed ? "Marked as done ✓" : "Marked as not done.");

  item.classList.toggle("completed", todo.completed);
  renderedSignatures.delete(item);

  // Only "Active first" moves an item when its status changes;
  // other sorts just restyle it in place.
  if (currentSort !== "status") return;

  // Slide the item out, then re-render so it slides in at its sorted position
  const checkbox = item.querySelector(".todo-checkbox");
  const hadFocus = document.activeElement === checkbox;
  playExitAnimation(item, "slide-out", () => {
    item.classList.remove("slide-out", "animating");
    justMovedId = id;
    render();
    // Moving the node can drop focus; keep it on the same checkbox
    if (hadFocus && checkbox.isConnected) checkbox.focus();
  });
}

async function clearCompleted() {
  const completed = todos.filter((todo) => todo.completed);
  if (completed.length === 0) return;

  const hiddenCount = completed.filter((todo) => !isVisible(todo)).length;
  const choice = await showDialog({
    title: "Clear completed tasks",
    message:
      `Delete ${pluralize(completed.length, "completed task")}?` +
      (hiddenCount > 0 ? ` This includes ${hiddenCount} not shown by the current filter or search.` : "") +
      " You can undo this right after.",
    actions: [
      { label: "Delete", value: "delete", variant: "danger" },
      { label: "Cancel", value: "cancel", autofocus: true },
    ],
  });
  if (choice !== "delete") return;

  const elements = completed
    .map((todo) => itemElements.get(todo.id))
    .filter((element) => element?.isConnected);
  await removeTodos(
    completed.map((todo) => todo.id),
    elements,
    `Deleted ${pluralize(completed.length, "completed task")}`,
  );
  // The focused item may have been removed
  if (document.activeElement === document.body) input.focus();
}

function setFilter(filter) {
  if (!FILTERS.includes(filter)) return;
  finishActiveEdit(true);
  currentFilter = filter;
  saveSetting(FILTER_STORAGE_KEY, filter);
  render();
  announce(`Showing ${FILTER_LABELS[filter]}: ${pluralize(list.children.length, "task")}.`);
}

function setSort(sort) {
  if (!Object.hasOwn(SORT_MODES, sort)) return;
  finishActiveEdit(true);
  currentSort = sort;
  sortSelect.value = sort;
  saveSetting(SORT_STORAGE_KEY, sort);
  render();
}

function setSearch(query) {
  finishActiveEdit(true);
  searchQuery = query.trim();
  renderList();
  announce(
    searchQuery
      ? `${pluralize(list.children.length, "task")} match "${searchQuery}".`
      : `Search cleared. ${pluralize(list.children.length, "task")} shown.`,
  );
}

const debouncedSearch = debounce(setSearch, SEARCH_DEBOUNCE_MS);

/**
 * Moves a task in the manual order so it sits right before `nextId`
 * (or right after `prevId` when it was dropped at the end of the list).
 * Works with filters and search: hidden tasks keep their positions.
 */
function moveTodo(id, nextId, prevId) {
  // Dragging in another sort mode starts manual order from what is on screen
  if (currentSort !== "manual") {
    todos = sortTodos(todos);
    setSort("manual");
    notify("Sort changed to Manual so your order is kept.");
  }

  const from = todos.findIndex((todo) => todo.id === id);
  if (from === -1) return;
  const [moved] = todos.splice(from, 1);

  let to = todos.length;
  if (nextId) {
    to = todos.findIndex((todo) => todo.id === nextId);
  } else if (prevId) {
    to = todos.findIndex((todo) => todo.id === prevId) + 1;
  }
  todos.splice(to === -1 ? todos.length : to, 0, moved);
  commit();
}

/* ==========================================================================
 * Theme and quote
 * ========================================================================== */

function applyTheme(theme) {
  root.dataset.theme = theme;
  themeToggle.setAttribute("aria-checked", String(theme === "dark"));
}

function toggleTheme() {
  const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";

  // Fade colors only during a user-triggered switch, not on page load
  root.classList.add("theme-transition");
  clearTimeout(themeTransitionTimer);
  themeTransitionTimer = setTimeout(
    () => root.classList.remove("theme-transition"),
    THEME_TRANSITION_MS,
  );

  applyTheme(nextTheme);
  saveSetting(THEME_STORAGE_KEY, nextTheme);
  notify(nextTheme === "dark" ? "Dark mode on 🌙" : "Light mode on ☀️");
}

// Same quote all day, a different one tomorrow
function getDailyQuoteIndex() {
  const now = new Date();
  const dayNumber = Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / (24 * 60 * 60 * 1000),
  );
  return dayNumber % QUOTES.length;
}

function renderQuote() {
  const { text, author } = QUOTES[quoteIndex];
  quoteText.textContent = `“${text}”`;
  quoteAuthor.textContent = `— ${author}`;
}

function showRandomQuote() {
  // Always pick a different quote so the button visibly does something
  const offset = 1 + Math.floor(Math.random() * (QUOTES.length - 1));
  quoteIndex = (quoteIndex + offset) % QUOTES.length;
  renderQuote();
  announce(`${QUOTES[quoteIndex].text} — ${QUOTES[quoteIndex].author}`);
}

function getCheerMessage(done, total) {
  if (total === 0) return "Add your first task to get started!";
  const percent = toPercent(done, total);
  if (percent === 100) return "All done! Great job! 🎉";
  if (percent >= 75) return "Almost there. Finish strong! 💪";
  if (percent >= 50) return "Over halfway there. Keep it up!";
  if (percent >= 25) return "Nice progress. Keep going!";
  if (done > 0) return "Good start! One step at a time.";
  return "Every journey starts with a single step.";
}

/* ==========================================================================
 * Import / export
 * ========================================================================== */

/** Downloads the tasks as a JSON file. Returns true on success. */
function downloadTodos(fileName) {
  try {
    const data = {
      ...EXPORT_FORMAT,
      exportedAt: new Date().toISOString(),
      todos,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.append(link);
    link.click();
    link.remove();
    // Give the browser time to start the download before freeing the blob
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch (error) {
    console.error("Export failed:", error);
    notify("Export failed. Please try again.");
    return false;
  }
}

function exportTodos() {
  if (todos.length === 0) {
    notify("Nothing to export yet.");
    return;
  }
  if (downloadTodos(`my-tasks-${formatDateStamp()}.json`)) {
    notify(`Exported ${pluralize(todos.length, "task")}.`);
  }
}

/**
 * Reads and validates an import file.
 * Accepts this app's export format ({ todos: [...] }) or a bare array of tasks.
 * Throws an Error with a user-facing message when the file can't be used.
 */
async function readImportFile(file) {
  if (file.size > MAX_IMPORT_BYTES) {
    throw new Error("That file is too large (limit 2 MB).");
  }

  // Reading and parsing fail for different reasons, so report them separately
  let content;
  try {
    content = await file.text();
  } catch {
    throw new Error("That file couldn't be read.");
  }

  let data;
  try {
    data = JSON.parse(content);
  } catch {
    throw new Error("That file isn't valid JSON.");
  }

  const rawList = Array.isArray(data) ? data : data?.todos;
  if (!Array.isArray(rawList)) {
    throw new Error("No task list found in that file.");
  }
  if (typeof data?.version === "number" && data.version > EXPORT_FORMAT.version) {
    throw new Error("That file was made by a newer version of this app.");
  }

  const { valid, skipped } = sanitizeTodos(rawList);
  if (valid.length === 0) {
    throw new Error("That file has no usable tasks.");
  }
  return { valid, skipped };
}

async function importFromFile(file) {
  let result;
  try {
    result = await readImportFile(file);
  } catch (error) {
    console.error("Import failed:", error);
    notify(`Import failed: ${error.message}`);
    return;
  }
  const { valid, skipped } = result;

  // Offer a backup before replacing existing tasks
  if (todos.length > 0) {
    const choice = await showDialog({
      title: "Import tasks",
      message:
        `This replaces your ${pluralize(todos.length, "current task")} with ` +
        `${pluralize(valid.length, "imported task")}. ` +
        "Download a backup of your current tasks first?",
      actions: [
        { label: "Back up & import", value: "backup", variant: "primary", autofocus: true },
        { label: "Import without backup", value: "import", variant: "danger" },
        { label: "Cancel", value: "cancel" },
      ],
    });
    if (choice === "cancel") return;
    if (choice === "backup" && !downloadTodos(`my-tasks-backup-${formatDateStamp()}.json`)) {
      // Don't replace data when the backup could not be made
      return;
    }
  }

  // The imported data replaces whatever is being edited
  finishActiveEdit(false);
  todos = valid;
  // Undo entries refer to the old data set, so they no longer apply
  undoStack.length = 0;
  scheduleSave();
  scheduleSave.flush();
  render();
  notify(
    `Imported ${pluralize(valid.length, "task")}` +
      (skipped > 0 ? ` (skipped ${skipped} invalid).` : "."),
  );
}

/* ==========================================================================
 * Rendering
 * ========================================================================== */

/**
 * Fills the element with the text, wrapping the search match in <mark>.
 * Uses text nodes only, so user input is never parsed as HTML.
 */
function setHighlightedText(element, text) {
  const index = searchQuery ? text.toLowerCase().indexOf(searchQuery.toLowerCase()) : -1;
  if (index === -1) {
    element.textContent = text;
    return;
  }
  const mark = document.createElement("mark");
  mark.textContent = text.slice(index, index + searchQuery.length);
  element.replaceChildren(
    text.slice(0, index),
    mark,
    text.slice(index + searchQuery.length),
  );
}

function createButton(className, symbol) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = symbol;
  return button;
}

/** Builds the empty skeleton of a task row; fillTodoElement adds the data. */
function createTodoElement(todo) {
  const item = document.createElement("li");
  item.className = "todo-item";
  item.dataset.id = todo.id;

  const handle = createButton("drag-handle", "⠿");

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "todo-checkbox";

  const content = document.createElement("div");
  content.className = "todo-content";

  const text = document.createElement("span");
  text.className = "todo-text";
  text.title = "Double-click to edit";

  const meta = document.createElement("div");
  meta.className = "todo-meta";
  const tag = document.createElement("span");
  const time = document.createElement("time");
  time.className = "todo-time";
  meta.append(tag, time);
  content.append(text, meta);

  const editButton = createButton("edit-button", "✎");
  const deleteButton = createButton("delete-button", "×");

  item.append(handle, checkbox, content, editButton, deleteButton);
  fillTodoElement(item, todo);
  return item;
}

/**
 * Updates a row to match `todo`. Skips the work when nothing it shows
 * has changed, which keeps re-renders cheap for long lists.
 */
function fillTodoElement(item, todo) {
  // The open editor owns this row until it closes
  if (todo.id === editingId) return;

  const signature = [todo.text, todo.completed, todo.category, todo.createdAt, searchQuery].join("\u0000");
  if (renderedSignatures.get(item) === signature) return;
  renderedSignatures.set(item, signature);

  const label = `"${todo.text}"`;
  item.classList.toggle("completed", todo.completed);

  const handle = item.querySelector(".drag-handle");
  handle.setAttribute("aria-label", `Reorder ${label}. Use arrow keys to move.`);
  handle.title = "Drag to reorder (or focus and press ↑/↓)";

  const checkbox = item.querySelector(".todo-checkbox");
  checkbox.checked = todo.completed;
  checkbox.setAttribute("aria-label", `Mark ${label} as completed`);

  setHighlightedText(item.querySelector(".todo-text"), todo.text);

  const tag = item.querySelector(".todo-meta > span");
  tag.className = `category-tag category-${todo.category}`;
  tag.textContent = CATEGORIES[todo.category];

  const time = item.querySelector(".todo-time");
  time.dateTime = todo.createdAt;
  time.title = new Date(todo.createdAt).toLocaleString();
  time.textContent = formatRelativeTime(todo.createdAt);

  item.querySelector(".edit-button").setAttribute("aria-label", `Edit ${label}`);
  item.querySelector(".delete-button").setAttribute("aria-label", `Delete ${label}`);
}

/**
 * Brings the list in line with the visible, sorted tasks using keyed updates:
 * existing rows are reused and only moved when their position changed,
 * so a re-render of hundreds of items touches very little of the DOM.
 */
function renderList() {
  const visible = getVisibleTodos();
  const visibleIds = new Set(visible.map((todo) => todo.id));
  const existingIds = new Set(todos.map((todo) => todo.id));

  // Detach rows that are no longer shown. Rows of hidden (filtered or
  // searched-out) tasks stay cached for reuse; rows of deleted tasks are dropped.
  for (const [id, element] of itemElements) {
    if (!existingIds.has(id)) {
      element.remove();
      itemElements.delete(id);
    } else if (!visibleIds.has(id)) {
      element.remove();
    }
  }

  // Walk the desired order, reusing rows and moving only out-of-place ones
  let cursor = list.firstElementChild;
  for (const todo of visible) {
    let element = itemElements.get(todo.id);
    if (element) {
      fillTodoElement(element, todo);
    } else {
      element = createTodoElement(todo);
      itemElements.set(todo.id, element);
    }

    if (element === cursor) {
      cursor = cursor.nextElementSibling;
    } else {
      list.insertBefore(element, cursor);
    }

    if (justAddedIds.has(todo.id)) replayAnimation(element, "fade-in");
    if (todo.id === justMovedId) replayAnimation(element, "slide-in");
  }
  justAddedIds.clear();
  justMovedId = null;

  // Drag handles only make sense when there is more than one row
  list.classList.toggle("single-item", visible.length < 2);
  list.setAttribute("aria-label", `Tasks, ${pluralize(visible.length, "item")}`);

  if (todos.length === 0) {
    emptyMessage.textContent = "할 일이 없습니다. 추가해보세요!";
    emptyMessage.lang = "ko";
  } else {
    emptyMessage.textContent = searchQuery
      ? `No tasks match "${searchQuery}".`
      : "No tasks in this category.";
    emptyMessage.lang = "en";
  }
  emptyMessage.classList.toggle("hidden", visible.length > 0);
}

function renderFilters() {
  for (const button of filterBar.querySelectorAll(".filter-button")) {
    const isActive = button.dataset.filter === currentFilter;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  }
}

/** Updates the dashboard in a single pass over the tasks. */
function renderStats() {
  let done = 0;
  let addedToday = 0;
  const perCategory = Object.fromEntries(CATEGORY_ORDER.map((key) => [key, { done: 0, total: 0 }]));

  for (const todo of todos) {
    const bucket = perCategory[todo.category];
    bucket.total += 1;
    if (todo.completed) {
      done += 1;
      bucket.done += 1;
    }
    if (isToday(todo.createdAt)) addedToday += 1;
  }

  const total = todos.length;
  const percent = toPercent(done, total);
  overallLabel.textContent = `${done}/${total} completed (${percent}%)`;
  overallFill.style.width = `${percent}%`;
  overallBar.setAttribute("aria-valuenow", String(percent));
  overallBar.setAttribute("aria-valuetext", `${done} of ${total} completed, ${percent}%`);

  for (const stat of categoryStats) {
    const { done: categoryDone, total: categoryTotal } = perCategory[stat.dataset.category];
    stat.querySelector(".category-stat-count").textContent = `${categoryDone}/${categoryTotal}`;
    const bar = stat.querySelector(".progress-bar");
    bar.setAttribute("aria-valuenow", String(toPercent(categoryDone, categoryTotal)));
    bar.setAttribute("aria-valuetext", `${categoryDone} of ${categoryTotal} completed`);
    stat.querySelector(".progress-fill").style.width = `${toPercent(categoryDone, categoryTotal)}%`;
  }

  todayCount.textContent = `${addedToday} added today`;
  cheerMessage.textContent = getCheerMessage(done, total);

  // Celebrate once when the last task gets completed
  if (percent === 100 && total > 0 && lastPercent !== null && lastPercent < 100) {
    replayAnimation(cheerMessage, "celebrate");
  }
  lastPercent = percent;
}

function renderToolbar() {
  const remaining = todos.filter((todo) => !todo.completed).length;
  const allDone = remaining === 0 && todos.length > 0;
  remainingBadge.textContent = allDone ? "All done!" : `${remaining} left`;
  remainingBadge.setAttribute("aria-label", `${pluralize(remaining, "task")} remaining`);
  remainingBadge.classList.toggle("all-done", allDone);
  if (lastRemaining !== null && remaining !== lastRemaining) {
    replayAnimation(remainingBadge, "pop");
  }
  lastRemaining = remaining;

  const completedCount = todos.length - remaining;
  clearCompletedButton.disabled = completedCount === 0;
  clearCompletedButton.textContent = completedCount === 0
    ? "Clear completed"
    : `Clear completed (${completedCount})`;
  exportButton.disabled = todos.length === 0;
}

function render() {
  renderList();
  renderFilters();
  renderStats();
  renderToolbar();
}

/* ==========================================================================
 * Inline editing
 * ========================================================================== */

function startEditing(item) {
  const todo = findTodo(item.dataset.id);
  if (!todo || editingId !== null || removingIds.has(todo.id)) return;
  editingId = todo.id;
  item.classList.add("editing");

  const editor = document.createElement("div");
  editor.className = "todo-editor";

  const textInput = document.createElement("input");
  textInput.type = "text";
  textInput.className = "edit-input";
  textInput.value = todo.text;
  textInput.maxLength = MAX_TEXT_LENGTH;
  textInput.setAttribute("aria-label", "Edit task text. Enter to save, Escape to cancel.");

  const select = document.createElement("select");
  select.className = "edit-select";
  select.setAttribute("aria-label", "Category");
  for (const [value, label] of Object.entries(CATEGORIES)) {
    select.append(new Option(label, value, false, value === todo.category));
  }

  editor.append(textInput, select);
  const content = item.querySelector(".todo-content");
  content.replaceWith(editor);
  textInput.focus();
  textInput.select();

  let closed = false;
  closeActiveEditor = (shouldSave) => finishEditing(shouldSave, false);
  /**
   * Closes the editor. `restoreFocus` is true when closed from the keyboard,
   * so focus returns to the row instead of being lost.
   */
  const finishEditing = (shouldSave, restoreFocus) => {
    if (closed) return;
    closed = true;
    editingId = null;
    closeActiveEditor = null;
    item.classList.remove("editing");

    const current = findTodo(todo.id);
    const text = cleanText(textInput.value);
    if (!current) {
      // Deleted meanwhile (e.g. in another tab); nothing to save
      editor.remove();
      render();
      return;
    }

    const changed = text !== current.text || select.value !== current.category;
    if (!shouldSave) {
      if (changed) notify("Edit cancelled.");
    } else if (!text) {
      // An emptied text cancels the edit instead of saving a blank task
      notify("Task text can't be empty. Edit cancelled.");
    } else if (changed) {
      current.text = text;
      current.category = isCategory(select.value) ? select.value : current.category;
      scheduleSave();
      const duplicate = findDuplicate(text, current.id);
      notify(duplicate ? "Task updated (note: a task with the same text already exists)." : "Task updated.");
    }

    editor.replaceWith(content);
    renderedSignatures.delete(item);

    if (!isVisible(current)) {
      // No longer matches the current filter or search
      playExitAnimation(item, "fade-out", () => {
        item.classList.remove("fade-out", "animating");
        render();
        if (restoreFocus) input.focus();
      });
    } else {
      render();
      if (restoreFocus) item.querySelector(".edit-button").focus();
    }
  };

  editor.addEventListener("keydown", (event) => {
    // Don't save while an IME (Korean, Japanese...) is still composing
    if (event.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      finishEditing(true, true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      finishEditing(false, true);
    }
  });

  // Clicking outside the editor saves; moving between its input and select does not
  editor.addEventListener("focusout", (event) => {
    if (!editor.contains(event.relatedTarget)) finishEditing(true, false);
  });
}

/* ==========================================================================
 * Drag and drop (pointer events: works with mouse, touch and pen)
 * ========================================================================== */

function startDrag(event, handle) {
  const item = handle.closest(".todo-item");
  if (!item || editingId !== null || removingIds.has(item.dataset.id)) return;

  event.preventDefault(); // Stop text selection and touch scrolling
  handle.setPointerCapture(event.pointerId);
  dragState = {
    item,
    handle,
    pointerId: event.pointerId,
    // Where the item was, to tell whether the drop changed anything
    originalNext: item.nextElementSibling,
  };
  item.classList.add("dragging");
  list.classList.add("drag-active");
}

/**
 * Moves the dragged row past its neighbors as the pointer crosses their middle.
 * Only neighbors are measured, so each move costs O(1) layout reads.
 */
function moveDrag(event) {
  if (!dragState || event.pointerId !== dragState.pointerId) return;
  const { item } = dragState;
  const y = event.clientY;

  // The neighbors are moved, never the dragged row itself: detaching the
  // row would release its pointer capture and break the drag.
  let previous = item.previousElementSibling;
  while (previous && y < middleOf(previous)) {
    list.insertBefore(previous, item.nextElementSibling);
    previous = item.previousElementSibling;
  }
  let next = item.nextElementSibling;
  while (next && y > middleOf(next)) {
    list.insertBefore(next, item);
    next = item.nextElementSibling;
  }

  // Scroll the page when dragging near the top or bottom edge
  if (y < DRAG_SCROLL_EDGE_PX) window.scrollBy(0, -DRAG_SCROLL_STEP_PX);
  else if (y > window.innerHeight - DRAG_SCROLL_EDGE_PX) window.scrollBy(0, DRAG_SCROLL_STEP_PX);
}

function middleOf(element) {
  const rect = element.getBoundingClientRect();
  return rect.top + rect.height / 2;
}

function endDrag(event, cancelled) {
  if (!dragState || event.pointerId !== dragState.pointerId) return;
  const { item, originalNext } = dragState;
  dragState = null;
  item.classList.remove("dragging");
  list.classList.remove("drag-active");

  if (cancelled) {
    render(); // Put the row back where the data says it is
    return;
  }
  if (item.nextElementSibling === originalNext) return; // Dropped in place

  moveTodo(
    item.dataset.id,
    item.nextElementSibling?.dataset.id ?? null,
    item.previousElementSibling?.dataset.id ?? null,
  );
  announcePosition(item);
}

/** Keyboard reordering on a focused drag handle: ↑/↓ move one step. */
function moveWithKeyboard(item, direction) {
  const neighbor = direction < 0 ? item.previousElementSibling : item.nextElementSibling;
  if (!neighbor) {
    announce(direction < 0 ? "Already at the top." : "Already at the bottom.");
    return;
  }
  if (direction < 0) {
    moveTodo(item.dataset.id, neighbor.dataset.id, null);
  } else {
    moveTodo(item.dataset.id, neighbor.nextElementSibling?.dataset.id ?? null, neighbor.dataset.id);
  }
  item.querySelector(".drag-handle").focus();
  announcePosition(item);
}

function announcePosition(item) {
  const position = [...list.children].indexOf(item) + 1;
  announce(`Moved to position ${position} of ${list.children.length}.`);
}

/* ==========================================================================
 * Event wiring
 * ========================================================================== */

// A submit event fires for both the Add button and the Enter key
form.addEventListener("submit", (event) => {
  event.preventDefault();
  handleAdd();
});

input.addEventListener("animationend", () => input.classList.remove("shake"));
// Entry animations would replay whenever a cached row is re-inserted, so clear them when done
list.addEventListener("animationend", (event) => {
  if (event.target.classList.contains("todo-item")) {
    event.target.classList.remove("fade-in", "slide-in");
  }
});
remainingBadge.addEventListener("animationend", () => remainingBadge.classList.remove("pop"));
cheerMessage.addEventListener("animationend", () => cheerMessage.classList.remove("celebrate"));

filterBar.addEventListener("click", (event) => {
  const button = event.target.closest(".filter-button");
  if (button) setFilter(button.dataset.filter);
});

// Search filters as you type, but waits for a short pause before re-rendering
searchInput.addEventListener("input", () => debouncedSearch(searchInput.value));
searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && searchInput.value) {
    event.preventDefault();
    searchInput.value = "";
    debouncedSearch("");
    debouncedSearch.flush();
  }
});

sortSelect.addEventListener("change", () => {
  setSort(sortSelect.value);
  announce(`Sorted by ${SORT_MODES[currentSort]}.`);
});

clearCompletedButton.addEventListener("click", clearCompleted);
themeToggle.addEventListener("click", toggleTheme);
quoteButton.addEventListener("click", showRandomQuote);
exportButton.addEventListener("click", exportTodos);

importButton.addEventListener("click", () => {
  // Reset so choosing the same file twice still fires "change"
  importFileInput.value = "";
  importFileInput.click();
});
importFileInput.addEventListener("change", () => {
  const [file] = importFileInput.files;
  if (file) importFromFile(file);
});

// One set of listeners on the list handles every row (event delegation),
// so adding hundreds of rows adds no listeners.
list.addEventListener("change", (event) => {
  if (!event.target.matches(".todo-checkbox")) return;
  const item = event.target.closest(".todo-item");
  toggleTodo(item.dataset.id, item);
});

list.addEventListener("click", (event) => {
  const item = event.target.closest(".todo-item");
  if (!item) return;
  if (event.target.closest(".delete-button")) deleteTodo(item.dataset.id, item);
  else if (event.target.closest(".edit-button")) startEditing(item);
});

list.addEventListener("dblclick", (event) => {
  if (event.target.closest(".todo-text")) startEditing(event.target.closest(".todo-item"));
});

list.addEventListener("keydown", (event) => {
  const handle = event.target.closest(".drag-handle");
  if (!handle || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
  event.preventDefault();
  moveWithKeyboard(handle.closest(".todo-item"), event.key === "ArrowUp" ? -1 : 1);
});

list.addEventListener("pointerdown", (event) => {
  const handle = event.target.closest(".drag-handle");
  if (handle && event.button === 0) startDrag(event, handle);
});
// Listen on window so the drag still ends if the pointer is released outside the list
window.addEventListener("pointermove", moveDrag);
window.addEventListener("pointerup", (event) => endDrag(event, false));
window.addEventListener("pointercancel", (event) => endDrag(event, true));

// Global keyboard shortcuts.
// event.code keeps them working with non-English keyboard layouts.
document.addEventListener("keydown", (event) => {
  if (dialog.open) return; // The dialog handles its own keys

  // Ctrl+Z / Cmd+Z: undo the last delete, unless a text field wants its own undo
  if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.code === "KeyZ") {
    if (isTypingTarget(event.target)) return;
    event.preventDefault();
    undoLastDelete();
    return;
  }

  if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

  if (event.code === "KeyN") {
    event.preventDefault();
    input.focus();
    input.select();
    return;
  }

  if (event.code === "KeyD") {
    event.preventDefault();
    toggleTheme();
    return;
  }

  const digit = event.code.match(/^(?:Digit|Numpad)([1-4])$/);
  if (digit) {
    event.preventDefault();
    const filter = FILTERS[Number(digit[1]) - 1];
    setFilter(filter);
    notify(`Filter: ${FILTER_LABELS[filter]}`);
  }
});

// Sync with changes made in another tab of this app
window.addEventListener("storage", (event) => {
  if (event.key === STORAGE_KEY) {
    // Our own pending save is newer, so it wins
    if (scheduleSave.pending()) return;
    finishActiveEdit(false);
    todos = loadTodos();
    // Reload problems were already reported in the tab that wrote the data
    startupWarnings.length = 0;
    render();
    notify("Tasks updated from another tab.");
  } else if (event.key === THEME_STORAGE_KEY && (event.newValue === "dark" || event.newValue === "light")) {
    applyTheme(event.newValue);
  }
});

// Write any pending save before the page is hidden or closed
window.addEventListener("pagehide", () => scheduleSave.flush());
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") scheduleSave.flush();
});

// Keep relative times and the "added today" count current
setInterval(() => {
  for (const time of list.querySelectorAll(".todo-time")) {
    time.textContent = formatRelativeTime(time.dateTime);
  }
  renderStats();
}, 60 * 1000);

/* ==========================================================================
 * Start-up
 * ========================================================================== */

applyTheme(root.dataset.theme === "dark" ? "dark" : "light");
sortSelect.value = currentSort;
renderQuote();
render();
if (startupWarnings.length > 0) {
  notify(startupWarnings.join(" "), { duration: UNDO_TOAST_DURATION_MS * 2 });
}
