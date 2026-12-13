const quizQuestions = [
    // 한국사 (14문제, id 45는 하단 추가 문제)
    {
        id: 1,
        category: "한국사",
        difficulty: "easy",
        question: "조선을 건국한 왕은 누구인가요?",
        options: ["이성계", "왕건", "이방원", "세종"],
        correctAnswer: 0,
        explanation: "이성계(태조)는 1392년 조선을 건국했습니다."
    },
    {
        id: 2,
        category: "한국사",
        difficulty: "medium",
        question: "한글을 창제한 왕은 누구인가요?",
        options: ["태조", "태종", "세종", "성종"],
        correctAnswer: 2,
        explanation: "세종대왕은 1443년(세종 25년) 한글을 창제하고 1446년에 반포했습니다."
    },
    {
        id: 3,
        category: "한국사",
        difficulty: "medium",
        question: "임진왜란이 일어난 연도는?",
        options: ["1392년", "1592년", "1636년", "1910년"],
        correctAnswer: 1,
        explanation: "임진왜란은 1592년(선조 25년)에 일본의 침략으로 시작되었습니다."
    },
    {
        id: 4,
        category: "한국사",
        difficulty: "hard",
        question: "고려의 수도는 어디였나요?",
        options: ["한양", "평양", "개경", "경주"],
        correctAnswer: 2,
        explanation: "고려의 수도는 개경(현재의 개성)이었습니다."
    },
    {
        id: 5,
        category: "한국사",
        difficulty: "medium",
        question: "3·1 운동이 일어난 연도는?",
        options: ["1910년", "1919년", "1945년", "1950년"],
        correctAnswer: 1,
        explanation: "3·1 운동은 1919년 3월 1일에 일어난 독립운동입니다."
    },
    {
        id: 6,
        category: "한국사",
        difficulty: "easy",
        question: "신라의 삼국통일을 완성한 왕은?",
        options: ["문무왕", "무열왕", "진흥왕", "법흥왕"],
        correctAnswer: 0,
        explanation: "문무왕은 676년 당나라 세력을 몰아내고 삼국통일을 완성했습니다."
    },
    {
        id: 7,
        category: "한국사",
        difficulty: "hard",
        question: "고구려를 건국한 인물은?",
        options: ["온조", "주몽", "박혁거세", "김수로"],
        correctAnswer: 1,
        explanation: "『삼국사기』에 따르면 주몽(동명성왕)은 기원전 37년 고구려를 건국했습니다."
    },
    {
        id: 8,
        category: "한국사",
        difficulty: "medium",
        question: "조선시대 4대 사화 중 첫 번째는?",
        options: ["무오사화", "갑자사화", "기묘사화", "을사사화"],
        correctAnswer: 0,
        explanation: "무오사화(1498년)는 연산군 때 일어난 첫 번째 사화입니다."
    },
    {
        id: 9,
        category: "한국사",
        difficulty: "easy",
        question: "대한민국 정부 수립일은?",
        options: ["1945년 8월 15일", "1948년 8월 15일", "1950년 6월 25일", "1953년 7월 27일"],
        correctAnswer: 1,
        explanation: "대한민국 정부는 1948년 8월 15일에 수립되었습니다."
    },
    {
        id: 10,
        category: "한국사",
        difficulty: "medium",
        question: "조선시대 최고(最高) 국립 교육기관은?",
        options: ["향교", "서원", "성균관", "서당"],
        correctAnswer: 2,
        explanation: "성균관은 조선시대 최고의 국립 교육기관이었습니다."
    },
    {
        id: 41,
        category: "한국사",
        difficulty: "medium",
        question: "고려 무신정변(1170년) 직후, 무신 집권 초기에 최고 권력기구 역할을 한 것은?",
        options: ["중방", "정방", "도방", "삼별초"],
        correctAnswer: 0,
        explanation: "중방은 2군 6위의 상장군·대장군 회의 기구로, 무신정변 직후 정중부 등이 집권한 초기에 최고 권력기구 역할을 했습니다. 최씨 정권기(1196년~)에는 교정도감이 최고 권력기구가 되었습니다."
    },
    {
        id: 42,
        category: "한국사",
        difficulty: "hard",
        question: "조선 후기 실학자 중 '북학의'를 저술한 인물은?",
        options: ["박지원", "박제가", "정약용", "이익"],
        correctAnswer: 1,
        explanation: "박제가는 18세기 후반 실학자로 '북학의(北學議)'를 저술하여 청나라의 선진 문물을 배울 것을 주장했습니다."
    },
    {
        id: 43,
        category: "한국사",
        difficulty: "hard",
        question: "대한민국 임시정부가 처음 수립된 장소는?",
        options: ["베이징", "난징", "충칭", "상하이"],
        correctAnswer: 3,
        explanation: "대한민국 임시정부는 1919년 4월 11일 중국 상하이에서 수립되었습니다. 이후 일제의 탄압을 피해 항저우, 충칭 등으로 이동했습니다."
    },
    {
        id: 44,
        category: "한국사",
        difficulty: "hard",
        question: "조선 후기 세도정치 시대의 '삼정의 문란'에 포함되지 않는 것은?",
        options: ["전정", "군정", "환곡", "공납"],
        correctAnswer: 3,
        explanation: "삼정의 문란은 전정(토지세), 군정(군역), 환곡(환곡제)의 폐단을 지칭합니다. 공납은 대동법으로 이미 개혁되었습니다."
    },

    // 세계지리 (10문제, id 46은 하단 추가 문제)
    {
        id: 11,
        category: "세계지리",
        difficulty: "easy",
        question: "면적 기준으로 세계에서 가장 큰 대륙은?",
        options: ["아프리카", "아시아", "북아메리카", "남극"],
        correctAnswer: 1,
        explanation: "아시아는 약 4,458만km²로 면적 기준 세계에서 가장 큰 대륙입니다. 인구 기준으로도 가장 큽니다."
    },
    {
        id: 12,
        category: "세계지리",
        difficulty: "medium",
        question: "다음 중 길이가 가장 긴 강은?",
        options: ["예니세이강", "나일강", "양쯔강", "미시시피강"],
        correctAnswer: 1,
        explanation: "나일강은 약 6,650km로, 주요 백과사전 기준 세계에서 가장 긴 강입니다. 아마존강은 측정 기준(발원지 설정)에 따라 나일강보다 길다는 주장도 있어 보기에서 제외했습니다."
    },
    {
        id: 13,
        category: "세계지리",
        difficulty: "easy",
        question: "일본의 수도는?",
        options: ["오사카", "교토", "도쿄", "요코하마"],
        correctAnswer: 2,
        explanation: "도쿄는 일본의 수도이자 최대 도시입니다."
    },
    {
        id: 14,
        category: "세계지리",
        difficulty: "hard",
        question: "최대 수심 기준으로 세계에서 가장 깊은 해구는?",
        options: ["마리아나 해구", "통가 해구", "필리핀 해구", "푸에르토리코 해구"],
        correctAnswer: 0,
        explanation: "마리아나 해구의 챌린저 해연은 최근 측정 기준 약 10,900m 이상(측정 방법·시점에 따라 약 10,900~11,000m)으로 세계에서 가장 깊습니다."
    },
    {
        id: 15,
        category: "세계지리",
        difficulty: "medium",
        question: "극지 사막을 포함할 때, 면적 기준으로 세계에서 가장 큰 사막은?",
        options: ["사하라 사막", "고비 사막", "남극 사막", "아라비아 사막"],
        correctAnswer: 2,
        explanation: "사막은 강수량이 매우 적은 지역으로, 남극 대륙은 약 1,400만km²의 극지 사막으로 세계 최대입니다. 극지 사막을 제외하면 사하라 사막(약 900만km²)이 가장 큽니다."
    },
    {
        id: 16,
        category: "세계지리",
        difficulty: "easy",
        question: "프랑스의 수도는?",
        options: ["런던", "베를린", "파리", "로마"],
        correctAnswer: 2,
        explanation: "파리는 프랑스의 수도이자 최대 도시입니다."
    },
    {
        id: 17,
        category: "세계지리",
        difficulty: "medium",
        question: "해발고도 기준으로 세계에서 가장 높은 산은?",
        options: ["K2", "에베레스트", "칸첸중가", "마칼루"],
        correctAnswer: 1,
        explanation: "에베레스트산은 해발 8,848.86m(2020년 중국·네팔 공동 측정)로 세계 최고봉입니다."
    },
    {
        id: 18,
        category: "세계지리",
        difficulty: "hard",
        question: "면적 기준으로 세계에서 가장 큰 호수는?",
        options: ["바이칼호", "슈피리어호", "카스피해", "빅토리아호"],
        correctAnswer: 2,
        explanation: "카스피해는 약 371,000km²로 면적 기준 세계 최대의 호수입니다. 이름에 '해'가 붙지만 사방이 육지로 둘러싸여 지리학에서는 일반적으로 호수로 분류합니다. 담수호 중에서는 슈피리어호가, 부피 기준 담수호로는 바이칼호가 가장 큽니다."
    },
    {
        id: 19,
        category: "세계지리",
        difficulty: "easy",
        question: "이탈리아의 수도는?",
        options: ["밀라노", "베네치아", "로마", "나폴리"],
        correctAnswer: 2,
        explanation: "로마는 이탈리아의 수도입니다."
    },
    {
        id: 20,
        category: "세계지리",
        difficulty: "medium",
        question: "면적 기준으로 세계에서 가장 작은 나라는?",
        options: ["모나코", "바티칸", "산마리노", "리히텐슈타인"],
        correctAnswer: 1,
        explanation: "바티칸 시국은 약 0.44km²로 면적 기준 세계에서 가장 작은 나라입니다."
    },

    // 과학 (10문제, id 47은 하단 추가 문제)
    {
        id: 21,
        category: "과학",
        difficulty: "easy",
        question: "물의 화학식은?",
        options: ["H2O", "CO2", "O2", "H2O2"],
        correctAnswer: 0,
        explanation: "물은 수소 원자 2개와 산소 원자 1개로 이루어진 H2O입니다."
    },
    {
        id: 22,
        category: "과학",
        difficulty: "medium",
        question: "지름 기준으로 태양계에서 가장 큰 행성은?",
        options: ["토성", "목성", "천왕성", "해왕성"],
        correctAnswer: 1,
        explanation: "목성은 적도 지름이 약 142,984km로 태양계 최대 행성입니다. 질량 기준으로도 가장 큽니다."
    },
    {
        id: 23,
        category: "과학",
        difficulty: "easy",
        question: "진공에서 빛의 속도는 초속 약 몇 km인가요?",
        options: ["30만 km", "100만 km", "3만 km", "1000 km"],
        correctAnswer: 0,
        explanation: "빛의 속도는 진공에서 초속 약 299,792km입니다."
    },
    {
        id: 24,
        category: "과학",
        difficulty: "hard",
        question: "1953년 DNA의 이중나선 구조 모델을 발표한 과학자는?",
        options: ["다윈", "아인슈타인", "왓슨과 크릭", "멘델"],
        correctAnswer: 2,
        explanation: "제임스 왓슨과 프랜시스 크릭은 1953년 DNA 이중나선 구조 모델을 발표했습니다. 이 과정에는 로절린드 프랭클린의 X선 회절 사진이 결정적인 근거가 되었습니다."
    },
    {
        id: 25,
        category: "과학",
        difficulty: "medium",
        question: "원자번호 1번 원소는?",
        options: ["헬륨", "수소", "리튬", "탄소"],
        correctAnswer: 1,
        explanation: "수소(H)는 원자번호 1번으로 가장 가벼운 원소입니다."
    },
    {
        id: 26,
        category: "과학",
        difficulty: "easy",
        question: "건조한 지구 대기에서 부피 비율이 가장 큰 기체는?",
        options: ["산소", "이산화탄소", "질소", "수소"],
        correctAnswer: 2,
        explanation: "질소는 건조 공기 부피의 약 78%를 차지합니다. 산소는 약 21%입니다."
    },
    {
        id: 27,
        category: "과학",
        difficulty: "medium",
        question: "절대온도 0K(켈빈)는 섭씨 몇 도인가요?",
        options: ["-100°C", "-273.15°C", "-373°C", "0°C"],
        correctAnswer: 1,
        explanation: "절대영도(0K)는 -273.15°C로 이론상 가장 낮은 온도이며, 실제로는 도달할 수 없습니다."
    },
    {
        id: 28,
        category: "과학",
        difficulty: "hard",
        question: "광합성에서 생성되는 주요 산물은?",
        options: ["이산화탄소와 물", "포도당과 산소", "질소와 수소", "메탄과 산소"],
        correctAnswer: 1,
        explanation: "광합성은 이산화탄소와 물을 이용해 포도당과 산소를 생성합니다."
    },
    {
        id: 29,
        category: "과학",
        difficulty: "easy",
        question: "피부를 포함할 때, 무게 기준으로 인체에서 가장 큰 기관은?",
        options: ["심장", "간", "폐", "피부"],
        correctAnswer: 3,
        explanation: "피부는 체중의 약 16%를 차지하는 인체 최대의 기관입니다. 몸 안에 있는 내부 장기 중에서는 간이 가장 큽니다."
    },
    {
        id: 30,
        category: "과학",
        difficulty: "medium",
        question: "상대성 이론을 발표한 과학자는?",
        options: ["뉴턴", "갈릴레이", "아인슈타인", "호킹"],
        correctAnswer: 2,
        explanation: "알베르트 아인슈타인은 1905년 특수상대성이론, 1915년 일반상대성이론을 발표했습니다."
    },

    // 예술과 문화 (10문제, id 48은 하단 추가 문제)
    {
        id: 31,
        category: "예술과 문화",
        difficulty: "easy",
        question: "'모나리자'를 그린 화가는?",
        options: ["피카소", "고흐", "다빈치", "미켈란젤로"],
        correctAnswer: 2,
        explanation: "레오나르도 다빈치는 1503-1519년경 모나리자를 그렸습니다."
    },
    {
        id: 32,
        category: "예술과 문화",
        difficulty: "medium",
        question: "베토벤이 완성한 교향곡은 총 몇 곡인가요?",
        options: ["5곡", "7곡", "9곡", "12곡"],
        correctAnswer: 2,
        explanation: "루트비히 판 베토벤은 총 9곡의 교향곡을 완성했습니다. 10번 교향곡은 스케치만 남아 있습니다."
    },
    {
        id: 33,
        category: "예술과 문화",
        difficulty: "easy",
        question: "'해바라기' 연작으로 유명한 화가는?",
        options: ["모네", "고흐", "르누아르", "세잔"],
        correctAnswer: 1,
        explanation: "빈센트 반 고흐는 1888-1889년 해바라기 연작을 그렸습니다."
    },
    {
        id: 34,
        category: "예술과 문화",
        difficulty: "hard",
        question: "'게르니카'를 그린 화가는?",
        options: ["달리", "피카소", "미로", "고야"],
        correctAnswer: 1,
        explanation: "파블로 피카소는 1937년 스페인 내전을 주제로 게르니카를 그렸습니다."
    },
    {
        id: 35,
        category: "예술과 문화",
        difficulty: "medium",
        question: "'로미오와 줄리엣'의 작가는?",
        options: ["괴테", "셰익스피어", "단테", "호메로스"],
        correctAnswer: 1,
        explanation: "윌리엄 셰익스피어는 1595년경 로미오와 줄리엣을 집필했습니다."
    },
    {
        id: 36,
        category: "예술과 문화",
        difficulty: "easy",
        question: "피아노의 건반 수는 일반적으로 몇 개인가요?",
        options: ["52개", "66개", "88개", "100개"],
        correctAnswer: 2,
        explanation: "현대 피아노는 일반적으로 88개의 건반(52개 백건, 36개 흑건)을 가지고 있습니다."
    },
    {
        id: 37,
        category: "예술과 문화",
        difficulty: "medium",
        question: "'생각하는 사람' 조각의 작가는?",
        options: ["로댕", "미켈란젤로", "베르니니", "도나텔로"],
        correctAnswer: 0,
        explanation: "오귀스트 로댕은 1880년경 '지옥의 문'의 일부로 '생각하는 사람'을 구상했고, 이후 독립된 대형 조각으로 제작해 1904년 청동상으로 주조했습니다."
    },
    {
        id: 38,
        category: "예술과 문화",
        difficulty: "hard",
        question: "인상주의 화파의 이름은 어느 작품에서 유래했나요?",
        options: ["수련", "인상, 해돋이", "물랭 루즈", "별이 빛나는 밤"],
        correctAnswer: 1,
        explanation: "1874년 첫 인상주의 전시회에 출품된 클로드 모네의 '인상, 해돋이(1872)'를 비평가 루이 르루아가 조롱하며 쓴 표현에서 '인상주의'라는 이름이 유래했습니다."
    },
    {
        id: 39,
        category: "예술과 문화",
        difficulty: "easy",
        question: "한국의 전통 음악을 모두 아우르는 말(총칭)은?",
        options: ["가요", "국악", "민요", "판소리"],
        correctAnswer: 1,
        explanation: "국악은 한국의 전통 음악을 총칭하는 말입니다. 민요와 판소리는 국악에 속하는 갈래입니다."
    },
    {
        id: 40,
        category: "예술과 문화",
        difficulty: "medium",
        question: "'돈키호테'의 작가는?",
        options: ["세르반테스", "톨스토이", "도스토예프스키", "발자크"],
        correctAnswer: 0,
        explanation: "미겔 데 세르반테스는 1605년과 1615년 돈키호테를 출간했습니다."
    }
,
    {
        id: 45,
        category: "한국사",
        difficulty: "hard",
        question: "조선시대 4대 사화 중 가장 마지막에 일어난 것은?",
        options: ["무오사화","갑자사화","기묘사화","을사사화"],
        correctAnswer: 3,
        explanation: "을사사화(1545년)는 명종 때 일어난 마지막 사화입니다."
    },
    {
        id: 46,
        category: "세계지리",
        difficulty: "medium",
        question: "현재(2011년 남수단 독립 이후) 아프리카 대륙에서 면적이 가장 큰 국가는?",
        options: ["나이지리아","남아프리카공화국","알제리","이집트"],
        correctAnswer: 2,
        explanation: "알제리는 약 238만km²로 아프리카에서 가장 큰 국가입니다. 2011년 남수단이 분리 독립하기 전에는 수단이 가장 컸습니다."
    },
    {
        id: 47,
        category: "과학",
        difficulty: "easy",
        question: "광합성에 필요한 기체는?",
        options: ["산소","이산화탄소","질소","수소"],
        correctAnswer: 1,
        explanation: "식물은 이산화탄소와 물, 빛을 이용해 광합성을 합니다."
    },
    {
        id: 48,
        category: "예술과 문화",
        difficulty: "medium",
        question: "레오나르도 다빈치의 '최후의 만찬'이 그려진 도시는?",
        options: ["로마","피렌체","밀라노","베네치아"],
        correctAnswer: 2,
        explanation: "최후의 만찬은 밀라노의 산타 마리아 델레 그라치에 수도원에 있습니다."
    },
    {
        id: 49,
        category: "한국사",
        difficulty: "medium",
        question: "호족 세력을 약화하기 위해 노비안검법을 실시한 고려의 왕은?",
        options: ["태조", "성종", "광종", "공민왕"],
        correctAnswer: 2,
        explanation: "광종은 956년(광종 7년) 노비안검법을 실시해 불법으로 노비가 된 사람을 양인으로 되돌리고 호족의 경제·군사 기반을 약화했습니다. 공민왕의 전민변정도감과 혼동하지 않도록 주의하세요."
    },
    {
        id: 50,
        category: "한국사",
        difficulty: "easy",
        question: "918년 고려를 건국한 인물은?",
        options: ["궁예", "견훤", "이성계", "왕건"],
        correctAnswer: 3,
        explanation: "왕건(태조)은 918년 궁예를 몰아내고 즉위해 국호를 고려로 정했으며, 936년 후삼국을 통일했습니다."
    },
    {
        id: 51,
        category: "한국사",
        difficulty: "easy",
        question: "임진왜란 때 한산도 대첩을 승리로 이끈 장수는?",
        options: ["이순신", "권율", "김시민", "곽재우"],
        correctAnswer: 0,
        explanation: "이순신은 1592년 한산도 앞바다에서 학익진으로 일본 수군을 크게 무찔렀습니다. 권율은 행주 대첩, 김시민은 진주성 전투를 이끌었고, 곽재우는 의병장입니다."
    },
    {
        id: 52,
        category: "한국사",
        difficulty: "easy",
        question: "팔만대장경(고려 대장경판)이 현재 보관되어 있는 사찰은?",
        options: ["불국사", "송광사", "해인사", "통도사"],
        correctAnswer: 2,
        explanation: "고려가 몽골 침입기에 새긴 팔만대장경은 경남 합천 해인사의 장경판전에 보관되어 있으며, 2007년 유네스코 세계기록유산에 등재되었습니다."
    },
    {
        id: 53,
        category: "한국사",
        difficulty: "hard",
        question: "고려가 몽골의 침입에 맞서 도읍을 강화도로 옮긴 해는?",
        options: ["1170년", "1388년", "1270년", "1232년"],
        correctAnswer: 3,
        explanation: "고려는 1232년(고종 19년) 최우의 주도로 강화도로 천도했고, 1270년(원종 11년)에 개경으로 돌아왔습니다."
    },
    {
        id: 54,
        category: "세계지리",
        difficulty: "easy",
        question: "스페인의 수도는?",
        options: ["바르셀로나", "세비야", "발렌시아", "마드리드"],
        correctAnswer: 3,
        explanation: "마드리드는 스페인의 수도로, 16세기 펠리페 2세가 궁정을 옮긴 뒤 정치·행정의 중심지가 되었습니다."
    },
    {
        id: 55,
        category: "세계지리",
        difficulty: "easy",
        question: "아마존강이 흘러드는 바다는?",
        options: ["대서양", "태평양", "인도양", "카리브해"],
        correctAnswer: 0,
        explanation: "아마존강은 안데스산맥에서 발원해 남아메리카 대륙을 동쪽으로 가로질러 브라질 북동부 해안에서 대서양으로 흘러듭니다."
    },
    {
        id: 56,
        category: "세계지리",
        difficulty: "medium",
        question: "오스트레일리아(호주)의 수도는?",
        options: ["시드니", "멜버른", "브리즈번", "캔버라"],
        correctAnswer: 3,
        explanation: "호주의 수도는 계획도시 캔버라입니다. 1908년 수도 부지로 정해졌고 1913년 '캔버라'라는 이름이 붙었으며, 그 전까지는 멜버른이 임시 정부 소재지였습니다."
    },
    {
        id: 57,
        category: "세계지리",
        difficulty: "medium",
        question: "유럽의 스페인과 아프리카의 모로코 사이에서 지중해와 대서양을 잇는 해협은?",
        options: ["지브롤터 해협", "도버 해협", "호르무즈 해협", "말라카 해협"],
        correctAnswer: 0,
        explanation: "지브롤터 해협은 스페인(유럽)과 모로코(아프리카) 사이에 있으며 지중해와 대서양을 연결합니다."
    },
    {
        id: 58,
        category: "세계지리",
        difficulty: "hard",
        question: "브라질이 수도를 리우데자네이루에서 브라질리아로 옮긴 연도는?",
        options: ["1955년", "1964년", "1948년", "1960년"],
        correctAnswer: 3,
        explanation: "브라질리아는 쿠비체크 대통령 시기에 건설되어 1960년 4월 21일 브라질의 새 수도로 공식 출범했습니다."
    },
    {
        id: 59,
        category: "세계지리",
        difficulty: "hard",
        question: "쾨펜 기후 구분에서 기호 'Cs'로 나타내는 기후는?",
        options: ["지중해성 기후", "스텝 기후", "서안 해양성 기후", "온대 겨울 건조 기후"],
        correctAnswer: 0,
        explanation: "쾨펜 기후 구분에서 C는 온대, s는 여름 건조를 뜻하며, Cs(Csa·Csb)는 여름이 건조하고 겨울에 비가 오는 지중해성 기후입니다. 서안 해양성 기후는 Cfb, 온대 겨울 건조 기후는 Cw, 스텝 기후는 BS입니다."
    },
    {
        id: 60,
        category: "세계지리",
        difficulty: "hard",
        question: "카자흐스탄이 1997년 알마티에서 수도를 옮긴 도시는? (2024년 기준 명칭)",
        options: ["카라간다", "비슈케크", "타슈켄트", "아스타나"],
        correctAnswer: 3,
        explanation: "카자흐스탄은 1997년 12월 수도를 알마티에서 아크몰라로 옮겼고, 이 도시는 1998년 아스타나로 이름이 바뀌었습니다. 2019년 누르술탄으로 바뀌었다가 2022년 다시 아스타나로 돌아왔습니다."
    },
    {
        id: 61,
        category: "세계지리",
        difficulty: "hard",
        question: "튀르키예 이스탄불을 지나는 보스포루스 해협이 연결하는 두 바다는?",
        options: ["마르마라해–에게해", "홍해–아덴만", "흑해–아조프해", "흑해–마르마라해"],
        correctAnswer: 3,
        explanation: "보스포루스 해협은 흑해와 마르마라해를 연결합니다. 마르마라해와 에게해를 잇는 것은 다르다넬스 해협입니다."
    },
    {
        id: 62,
        category: "세계지리",
        difficulty: "hard",
        question: "다음 중 볼리비아와 국경을 접하지 않는 나라는?",
        options: ["페루", "에콰도르", "파라과이", "칠레"],
        correctAnswer: 1,
        explanation: "내륙국 볼리비아는 브라질, 파라과이, 아르헨티나, 칠레, 페루 5개국과 국경을 접하며, 에콰도르와는 접하지 않습니다."
    },
    {
        id: 63,
        category: "과학",
        difficulty: "easy",
        question: "사람의 혈액에서 헤모글로빈을 이용해 산소를 운반하는 세포는?",
        options: ["백혈구", "근육세포", "신경세포", "적혈구"],
        correctAnswer: 3,
        explanation: "적혈구에는 철을 포함한 단백질인 헤모글로빈이 들어 있어 폐에서 받은 산소를 온몸의 조직으로 운반합니다."
    },
    {
        id: 64,
        category: "과학",
        difficulty: "medium",
        question: "힘의 SI 단위인 뉴턴(N)을 SI 기본 단위로 나타낸 것은?",
        options: ["kg·m/s²", "kg·m²/s²", "kg·m/s", "kg/(m·s²)"],
        correctAnswer: 0,
        explanation: "1N은 질량 1kg인 물체에 1m/s²의 가속도를 내는 힘으로, F=ma에 따라 kg·m/s²입니다."
    },
    {
        id: 65,
        category: "과학",
        difficulty: "medium",
        question: "다이아몬드와 흑연처럼 같은 원소로 이루어져 있지만 원자 배열이 달라 성질이 다른 물질끼리의 관계는?",
        options: ["동위원소", "이성질체", "동족체", "동소체"],
        correctAnswer: 3,
        explanation: "동소체는 한 가지 원소로 이루어졌지만 원자의 배열이나 결합 방식이 달라 성질이 다른 물질로, 다이아몬드와 흑연은 모두 탄소의 동소체입니다."
    },
    {
        id: 66,
        category: "과학",
        difficulty: "medium",
        question: "지구 대기의 오존 중 약 90%가 분포하는 대기층은?",
        options: ["성층권", "대류권", "중간권", "열권"],
        correctAnswer: 0,
        explanation: "대기 중 오존의 약 90%는 지상 약 10~50km 높이의 성층권에 있어 오존층을 이루고, 나머지 약 10%는 대류권에 있습니다."
    },
    {
        id: 67,
        category: "과학",
        difficulty: "hard",
        question: "2019년 SI 기본 단위 재정의 이후 킬로그램(kg)을 정의하는 데 쓰이는 기본 상수는?",
        options: ["볼츠만 상수", "아보가드로 상수", "플랑크 상수", "기본 전하"],
        correctAnswer: 2,
        explanation: "2019년 5월 20일부터 킬로그램은 국제킬로그램원기 대신 플랑크 상수 h의 값을 6.62607015×10⁻³⁴ J·s로 고정해 정의합니다. 볼츠만 상수는 켈빈, 아보가드로 상수는 몰, 기본 전하는 암페어를 정의하는 데 쓰입니다."
    },
    {
        id: 68,
        category: "과학",
        difficulty: "hard",
        question: "2016년 IUPAC이 이름을 승인한 원소 가운데 일본 연구팀이 발견해 일본의 국명에서 이름을 딴 니호늄(Nh)의 원자번호는?",
        options: ["115번", "117번", "118번", "113번"],
        correctAnswer: 3,
        explanation: "IUPAC은 2016년 11월 113번(니호늄), 115번(모스코븀), 117번(테네신), 118번(오가네손)의 이름을 승인했으며, 113번은 일본 이화학연구소(RIKEN) 연구팀이 발견해 일본어 '니혼(日本)'에서 이름을 땄습니다."
    },
    {
        id: 69,
        category: "과학",
        difficulty: "hard",
        question: "1990년 칼 우즈가 제안한 3역(domain) 분류 체계에서 '역'에 해당하지 않는 것은?",
        options: ["세균", "고세균", "진핵생물", "원생생물"],
        correctAnswer: 3,
        explanation: "우즈는 rRNA 비교를 근거로 생물을 세균역, 고세균역, 진핵생물역으로 나누었고, 원생생물은 진핵생물역에 속하는 하위 무리입니다. 진핵생물을 고세균에 포함하는 2역 체계도 제안되어 있지만 3역 체계가 교과서의 표준입니다."
    },
    {
        id: 70,
        category: "과학",
        difficulty: "hard",
        question: "국제천문연맹(IAU)이 공식 인정한 왜소행성이 아닌 천체는? (2025년 기준)",
        options: ["베스타", "세레스", "에리스", "하우메아"],
        correctAnswer: 0,
        explanation: "IAU가 공식 인정한 왜소행성은 세레스, 명왕성, 에리스, 하우메아, 마케마케의 5개입니다. 베스타는 소행성대에 있는 큰 소행성으로, 왜소행성으로 분류되지 않았습니다."
    },
    {
        id: 71,
        category: "과학",
        difficulty: "hard",
        question: "조류를 제외한 공룡이 멸종한 시기는 어느 지질 시대의 경계인가요?",
        options: ["페름기-트라이아스기", "트라이아스기-쥐라기", "백악기-팔레오기", "오르도비스기-실루리아기"],
        correctAnswer: 2,
        explanation: "조류를 제외한 공룡은 약 6600만 년 전 백악기-팔레오기(K-Pg) 경계의 대멸종 때 사라졌으며, 칙술루브 소행성 충돌이 주된 원인으로 받아들여집니다."
    },
    {
        id: 72,
        category: "예술과 문화",
        difficulty: "easy",
        question: "바티칸 시스티나 성당의 천장화(1508~1512년)를 그린 화가는?",
        options: ["라파엘로", "티치아노", "카라바조", "미켈란젤로"],
        correctAnswer: 3,
        explanation: "미켈란젤로는 교황 율리우스 2세의 의뢰로 1508년부터 1512년까지 시스티나 성당 천장화를 그렸습니다."
    },
    {
        id: 73,
        category: "예술과 문화",
        difficulty: "easy",
        question: "오페라 '마술피리'를 작곡한 음악가는?",
        options: ["베토벤", "하이든", "바흐", "모차르트"],
        correctAnswer: 3,
        explanation: "볼프강 아마데우스 모차르트의 '마술피리'는 1791년 9월 빈의 비덴 극장에서 초연되었습니다."
    },
    {
        id: 74,
        category: "예술과 문화",
        difficulty: "medium",
        question: "오늘날 전승되는 판소리 다섯 마당에 속하지 않는 것은?",
        options: ["배비장타령", "춘향가", "수궁가", "적벽가"],
        correctAnswer: 0,
        explanation: "현재 전승되는 판소리 다섯 마당은 춘향가·심청가·흥보가·수궁가·적벽가입니다. 배비장타령은 조선 후기 판소리 열두 마당에 속했지만 소리 전승이 끊긴 작품입니다."
    },
    {
        id: 75,
        category: "예술과 문화",
        difficulty: "medium",
        question: "주인공 그레고르 잠자가 어느 날 아침 벌레로 변해 있는 소설 '변신'의 작가는?",
        options: ["헤르만 헤세", "토마스 만", "라이너 마리아 릴케", "프란츠 카프카"],
        correctAnswer: 3,
        explanation: "'변신'은 프란츠 카프카가 독일어로 쓴 중편소설로, 1915년에 출간되었습니다."
    },
    {
        id: 76,
        category: "예술과 문화",
        difficulty: "hard",
        question: "르 코르뷔지에가 제시한 '새로운 건축의 5원칙'에 포함되지 않는 것은?",
        options: ["대칭형 정면", "필로티", "옥상 정원", "수평 띠창"],
        correctAnswer: 0,
        explanation: "5원칙은 필로티, 옥상 정원, 자유로운 평면, 수평 띠창, 자유로운 입면입니다. 이를 모두 구현한 대표작은 빌라 사보아(1928~1931년)입니다."
    },
    {
        id: 77,
        category: "예술과 문화",
        difficulty: "hard",
        question: "스트라빈스키의 발레 음악 '봄의 제전'이 1913년 초연된 도시는?",
        options: ["빈", "런던", "상트페테르부르크", "파리"],
        correctAnswer: 3,
        explanation: "'봄의 제전'은 1913년 5월 29일 파리 샹젤리제 극장에서 디아길레프의 발레 뤼스가 초연했으며, 공연 중 큰 소동이 벌어진 것으로 유명합니다."
    },
    {
        id: 78,
        category: "예술과 문화",
        difficulty: "hard",
        question: "뤼미에르 형제가 파리 그랑 카페에서 시네마토그래프로 유료 공개 상영회를 연 해는?",
        options: ["1895년", "1885년", "1903년", "1911년"],
        correctAnswer: 0,
        explanation: "뤼미에르 형제는 1895년 12월 28일 파리 그랑 카페의 '인도의 방'에서 관객에게 입장료를 받고 단편 영화 10편을 상영했으며, 이 상영회는 흔히 영화의 탄생으로 여겨집니다."
    },
    {
        id: 79,
        category: "예술과 문화",
        difficulty: "hard",
        question: "추사 김정희가 '세한도'(1844년)를 그렸을 당시 유배되어 있던 곳은?",
        options: ["강진", "흑산도", "제주도", "거제도"],
        correctAnswer: 2,
        explanation: "김정희는 제주도 유배 중이던 1844년, 귀한 책을 구해 보내 준 제자 이상적에게 고마움을 담아 '세한도'를 그려 주었습니다."
    },
    {
        id: 80,
        category: "예술과 문화",
        difficulty: "hard",
        question: "사뮈엘 베케트가 희곡 '고도를 기다리며'를 처음 집필한 언어는?",
        options: ["이탈리아어", "영어", "독일어", "프랑스어"],
        correctAnswer: 3,
        explanation: "베케트는 1948~1949년에 이 작품을 프랑스어('En attendant Godot')로 썼고, 영어판은 뒤에 베케트가 직접 번역했습니다."
    },
    {
        id: 81,
        category: "한국사",
        difficulty: "hard",
        question: "미국 함대가 강화도를 침공해 광성보에서 어재연의 부대와 전투를 벌인 신미양요가 일어난 해는?",
        options: ["1876년", "1871년", "1866년", "1882년"],
        correctAnswer: 1,
        explanation: "신미양요는 1871년(고종 8년) 미국이 제너럴셔먼호 사건(1866년)을 구실로 강화도를 침공한 사건으로, 광성보에서 어재연이 항전하다 전사했습니다. 1866년은 프랑스가 침공한 병인양요, 1876년은 일본과 강화도 조약을 맺은 해입니다."
    },
    {
        id: 82,
        category: "세계지리",
        difficulty: "easy",
        question: "면적 기준으로 세계에서 가장 넓은 대양은?",
        options: ["태평양", "대서양", "인도양", "북극해"],
        correctAnswer: 0,
        explanation: "태평양은 면적이 약 1억 5,500만 km² 이상(부속해 포함 여부에 따라 수치가 다름)으로 세계에서 가장 넓고 깊은 대양이며, 두 번째로 넓은 대양은 대서양입니다."
    },
    {
        id: 83,
        category: "과학",
        difficulty: "easy",
        question: "지구가 태양 둘레를 한 바퀴 도는 운동을 무엇이라고 하나요?",
        options: ["자전", "공전", "일식", "월식"],
        correctAnswer: 1,
        explanation: "지구가 태양 둘레를 도는 운동은 공전으로, 한 바퀴 도는 데 약 1년(약 365.25일)이 걸립니다. 자전은 지구가 자전축을 중심으로 스스로 도는 운동(약 하루)입니다."
    },
    {
        id: 84,
        category: "예술과 문화",
        difficulty: "easy",
        question: "발레 음악 '백조의 호수'를 작곡한 음악가는?",
        options: ["쇼팽", "차이콥스키", "슈베르트", "비발디"],
        correctAnswer: 1,
        explanation: "'백조의 호수'(작품 20)는 차이콥스키가 1875~1876년에 작곡해 1877년 모스크바 볼쇼이 극장에서 초연된 발레 음악입니다."
    }];
