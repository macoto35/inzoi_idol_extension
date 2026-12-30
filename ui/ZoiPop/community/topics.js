// First match wins. Keep specific milestones ahead of broad words and generic tags.
window.ZoiPopTopics = (function () {
    'use strict';

    var englishLines = {
        "recovery": "So glad to hear you’re feeling better|Take it easy getting back into things|Health comes first, always",
        "hiatus": "We’ll be here when you’re ready|Take all the time you need|Hope you get some real rest",
        "health": "Hope you can rest today|Sending a big hug|Please don’t push yourself",
        "apology": "Please read the full post first|Let’s stick to what we know|I need a minute to take this in",
        "reunion": "I never thought I’d see this lineup again|Day ones, where are you?|I’m going to cry when they’re back together",
        "disband": "Still trying to take this in|That was a hard read|I’ll respect their decision",
        "contract": "Can’t wait to see what comes next|Hope they’re treated well|Thanks for telling us yourself",
        "leader": "The group chat is buzzing about the leader news|Share the load, okay?|Look out for each other",
        "join": "Can’t wait to see this lineup on stage|We need a member intro video|Can everyone go live together?",
        "anniversary": "Another date for the calendar|Remember when you first became a fan?|Same time next year?",
        "award": "Congrats on the win!|All those hours paid off|Waiting for the trophy selfie",
        "prize": "Just hearing about the nomination makes me nervous|I’m watching the whole thing|Let’s cheer together",
        "chart": "Refreshing the charts again|More people need to hear this song|Did you see the rankings?",
        "ceremony": "What will they wear on the red carpet?|Where can we watch the ceremony?|Watching from the very first arrival",
        "print": "That handprint makes it feel real|I need to go compare hand sizes|What a milestone",
        "representative": "Our valedictorian! Let me brag a little|I feel like a proud parent|What an honor",
        "graduation": "How is it graduation day already?|Congrats, here’s to the next chapter|Keeping those graduation photos forever",
        "passed": "I yelled when I saw you passed|You did it again!|I can finally breathe",
        "evaluation": "I get nervous just reading about evaluations|Show them what you practiced|Get a good meal afterward",
        "examResult": "Hope you got the results you wanted|You worked so hard|Time for a treat",
        "exam": "Good luck on the exam|Don’t forget to sleep|Cheering from my desk",
        "class": "Imagine sitting next to them in class|What’s your favorite subject?|Now I miss my classmates",
        "schoolRun": "Get home safe|How was school today?|My commute just got better",
        "school": "I love these school stories|Enjoy those school days|Tell us more about your classmates",
        "trainee": "Rooting for you since trainee days|One step closer to the dream|Someday we’ll look back on this post",
        "debutStage": "I’ll never forget this first stage|I’m nervous for them|Saving every clip",
        "debut": "We made it to debut!|Been waiting for this day|Here from day one",
        "unit": "Who else wants a unit album?|This combination works so well|More unit stages please",
        "members": "Love seeing the team together|Give us a group selfie|Who makes everyone laugh?",
        "friends": "Glad you had time together|Tell us more about your day|This sounds so sweet",
        "challenge": "Who’s trying the challenge?|I need a slow tutorial|Already learning the moves",
        "advert": "Who spotted the ad first?|My shopping list just got longer|We need the behind the scenes",
        "busking": "I wish I’d been on that street|Did anyone film the set?|What a lucky crowd",
        "acting": "What role would suit you?|I need to see a scene|Can’t wait for the first credit",
        "writing": "I want to hear the demo|What inspired the lyrics?|Waiting to see your name in the credits",
        "vocal": "I could listen to that voice forever|Show us your warmup routine|Take care of your voice",
        "dance": "Teach us eight counts please|Waiting for a practice video|How do you remember all the steps?",
        "study": "Opening my books too|Let’s study together|Remember to take breaks",
        "sportsClub": "Room for one more?|It’s easier with friends|Love a group workout",
        "workout": "That’s my cue to get moving|Remember to stretch|Water break!",
        "art": "We need an art reveal|So many talents|Can we see the finished piece?",
        "commute": "Have a safe trip|My commute feels shorter now|What’s on your commute playlist?",
        "weekday": "This week is flying by|Let’s get through the week together|Another day on the same calendar",
        "morning": "Best wake-up call|What a start to the day|Okay, I’m up now",
        "afternoon": "You just made my day|I needed that today|Perfect afternoon pick-me-up",
        "fandom": "You called? We’re here!|Love how you always think of us|Roll call, everyone",
        "hair": "Is a new hair color a comeback clue?|Which style is your favorite?|Time for a hair timeline",
        "makeup": "Beauty routine please|Film a get ready with me|What’s on your vanity?",
        "selfie": "What camera app do you use?|Teach us your angles|Next pose ideas?",
        "fashion": "Closet tour please|We need styling details|Anyone recognize that outfit?",
        "teaser": "Concept theories anyone?|Which part are you excited for?|Ready to pause every frame",
        "broadcast": "Adding it to my calendar|Who’s watching live?|Tell us what happened backstage",
        "fansign": "I’d forget every word|Can we do this more often?|Already thinking of questions",
        "home": "So relatable|This would make a great vlog|I love little glimpses of home",
        "book": "What was your favorite line?|Adding this to my reading list|I should read tonight too",
        "hobby": "Taking notes on your favorites|Our tastes overlap so much|More recommendations please",
        "travel": "Safe travels!|What’s always in your suitcase?|Share some travel pics",
        "pet": "Pet updates melt my heart|We need more photos together|Telling my cat about this",
        "walk": "What do you listen to on walks?|Going for a walk too|Perfect day for a stroll",
        "mood": "I can feel the smile through the screen|More days like this please|Now I’m happy too",
        "diet": "Please eat well|Health comes first|Enjoy your favorite foods too",
        "conflict": "Hope they can talk it out|Let’s avoid guessing|Hope they understand each other",
        "love": "Did everyone read the same post?|Stick to what was shared|Let’s respect their privacy",
        "season": "I love that we share the same sky|Check the forecast before heading out|Recommend a song for this season",
        "resolution": "One goal at a time|I’m setting goals too|Looking forward to watching your progress",
        "spoiler": "Secret practice? Comeback soon?|Give us one more hint|Now I really want to know",
        "nerves": "Now I’m nervous too|We’ll cheer extra loud|Hope you enjoy every second on stage",
        "show": "Getting my light stick ready|Rewatching stage clips again|I have to go next time",
        "meet": "Just thinking about the fan meeting makes me smile|What would you say first?|What song do you want to hear there?",
        "comeback": "Any concept guesses?|New music makes my day|Playlists ready?",
        "record": "I miss that voice|Studio footage please|Can’t wait to hear it",
        "shoot": "Tell us more about the shoot|Will we see any outtakes?|What’s the concept?",
        "goods": "What’s everyone buying?|Anyone got photos of the merch?|Clearing shelf space",
        "birthday": "Time for a celebration|What’s on the birthday playlist?|Sending birthday wishes",
        "practice": "What are you practicing?|Already picturing the next stage|Can we get a practice clip?",
        "return": "I missed these updates|So good to hear from you|We’ve been waiting right here",
        "night": "That goodnight woke me right up|Sweet dreams everyone|Glad I checked before bed",
        "meal": "Now I’m hungry|Time to plan my next meal|What’s your favorite dish?",
        "thanks": "That got me emotional|Hope you feel our love too|Saving this one for later",
        "photo": "Did everyone see the new pic?|Go check Bubbly right now|One picture made my whole day",
        "news": "Did you see the new Bubbly post?|Ran here as soon as I got the notification|Worth the wait|Reading this again|Love hearing little updates"
    };

    var rules = [
        ['recovery', /회복|퇴원|다\s*나았|이제\s*괜찮|\b(?:recovered|recovering|recovery|feeling better|discharged)\b/i, '회복 소식 기다렸는데 알려 줘서 고맙다|천천히 페이스 찾아가면 좋겠어|앞으로도 몸 먼저 챙겼으면 좋겠다'],
        ['hiatus', /활동\s*(중단|중지|정지)|휴식기|\b(?:hiatus|taking a break|time off)\b/i, '얼마든지 기다릴 수 있어|돌아오는 날까지 무리하지 말자|쉬는 동안 마음이라도 편했으면 좋겠다'],
        ['health', /아파|아프|감기|힘들|힘듦|피곤|지쳤|지친|몸살|다쳤|부상|입원|병원|수술|우울|외로워|외롭|불안|속상|슬퍼|고민이|고민\s*중|\b(?:sick|illness|tired|exhausted|injured|injury|hospital|surgery|hurts?|lonely|anxious|sad|fever|caught a cold)\b/i, '오늘은 아무 걱정 없이 쉬었으면|괜히 마음이 쓰인다|무리하지 말았으면 좋겠어|다들 따뜻한 말 많이 남겨 주자'],
        ['apology', /사과문|죄송|해명|논란|입장문|루머|오해가|실수했|지각했|\b(?:apology|sorry|apologize|rumou?rs?|scandal|statement|controversy)\b/i, '다들 원문부터 읽어 보자|확인된 얘기만 했으면 좋겠어|이 글 몇 번 더 읽어 봐야겠다'],
        ['reunion', /재결합|재데뷔|다시\s*뭉|\b(?:reunion|reunited|back together)\b/i, '다시 이 이름으로 소식을 듣다니|예전부터 기다린 팬들 다 어디 있어|다시 만나는 날엔 진짜 울 것 같아'],
        ['disband', /해체|탈퇴|계약\s*(만료|종료)|결별|헤어졌|\b(?:disband(?:ed|ing)?|leaving the (?:team|group)|contract ended|breakup)\b/i, '읽고 나서도 한참 멍하네|이런 얘기는 직접 듣고도 마음이 복잡하다|앞으로의 선택도 존중해 주고 싶어'],
        ['contract', /재계약|소속사\s*(이적|옮)|독립|새\s*소속사|계약했|\b(?:contract|new agency|renewed)\b/i, '앞으로 어떤 활동을 보여 줄지 궁금하다|좋은 환경에서 오래 활동했으면|직접 소식 전해 줘서 고마워'],
        ['leader', /리더\s*(교체|변경|됐|맡)|새\s*리더|\b(?:new leader|became (?:the )?leader)\b/i, '리더 얘기 보고 단톡방 난리 났어|부담 혼자 다 안 졌으면 좋겠다|팀원들이 서로 잘 도와주면 좋겠어'],
        ['join', /새\s*멤버|신규\s*멤버|멤버\s*(합류|영입)|팀에\s*합류|\b(?:new member|joined the (?:team|group))\b/i, '새 조합으로 보여 줄 무대 기대 중|멤버 소개 영상부터 보고 싶다|다 같이 라이브 한 번 해 주면 좋겠어'],
        ['anniversary', /\d+\s*(주년|00일)|기념일|팬덤\s*창단|팀\s*결성일|\b(?:anniversary|hundred days|100 days)\b/i, '달력에 매년 표시하는 날이 하나 더 생겼어|다들 처음 입덕한 날 기억나?|내년에도 같이 축하하자'],
        ['award', /수상했|수상하였|수상자|상(?:을)?\s*(받았|받음|탔)|PlayerAwardWin|MyFeed_Award\b|\b(?:won (?:an? |the )?award|award win|received an award|won a trophy)\b/i, '수상 진짜 축하해! 소감 듣고 또 울 것 같아|노력한 시간들이 상으로 돌아온 것 같아|우리 애 상 받았다고 온 동네에 자랑하고 싶다|트로피 들고 찍은 사진도 기다릴게'],
        ['prize', /신인상|아티스트상|대상\s*(후보|수상)|수상\s*후보|\b(?:nominated|nomination|rookie of the year)\b/i, '이 상 얘기가 나오니까 내가 다 긴장돼|후보부터 수상 소감까지 다 챙겨 보고 싶어|팬들이랑 같이 응원할 준비 됐다'],
        ['chart', /1\s*위|일등|차트|음원\s*순위|역주행|\b(?:charts?|number one|first place)\b/i, '순위 보고 또 새로고침하는 중|우리 노래 더 많은 사람이 들었으면 좋겠다|오늘 차트 얘기 다들 봤지?'],
        ['ceremony', /시상식|PlayerAwardCeremony|awardceremony|\b(?:awards? (?:show|ceremony))\b/i, '오늘 시상식 착장 벌써 기대된다|시상식 중계 어디서 보는지 아는 사람?|레드카펫부터 챙겨 봐야지'],
        ['print', /핸드\s*프린(트|팅)|헌액식|현액식|handprint|\b(?:hall of fame)\b/i, '핸드프린팅이라니 이제 진짜 슈퍼스타네|나중에 손 크기 비교하러 가야지|우리 애 손도장이 남는다고 생각하니까 뭉클하다'],
        ['representative', /졸업생\s*대표|졸업\s*대표|\b(?:valedictorian|class representative)\b/i, '졸업생 대표래 우리 애 자랑 좀 할게요|대표라니 오늘만큼은 진짜 학부모 마음이다|졸업생 대표 얘기 듣고 어깨가 하늘까지 올라감'],
        ['graduation', /졸업|graduation|\b(?:graduated|graduating)\b/i, '우리 애가 벌써 졸업이라니 엄마 운다|졸업 축하해! 새 출발도 응원할게|졸업 사진 오래오래 간직하고 싶다'],
        ['passed', /평가.{0,12}(?:통과|합격|붙었)|\b(?:passed (?:my |the )?(?:weekly |monthly )?(?:evaluation|assessment))\b/i, '평가 통과했다는 말에 소리 질렀어|이번에도 해냈다니 너무 기특해|나도 같이 긴장했는데 드디어 마음 놓인다'],
        ['evaluation', /주간\s*평가|월말\s*평가|중간\s*평가|\b(?:evaluation|assessment)\b/i, '평가 얘기만 들어도 내가 다 긴장돼|연습한 만큼 보여 주고 오자|평가 끝나면 맛있는 거 먹었으면'],
        ['examResult', /시험.{0,12}(결과|잘\s*본|잘\s*봤|못\s*봤|끝|점수)|성적표|\b(?:exam results?|report card|test scores?)\b/i, '시험 보느라 고생했어|점수보다 끝까지 해낸 게 더 대단함|시험 얘기 듣고 나도 성적표 기다리는 기분'],
        ['exam', /시험|중간고사|기말고사|수능|\b(?:exams?|midterms?|finals?|test)\b/i, '시험 잘 보게 다들 기도해|모르는 문제도 답이 보이는 하루가 되길|나까지 시험 전날처럼 긴장된다'],
        ['class', /수업|강의\s*듣|\b(?:classes|class|lecture)\b/i, '수업 얘기하니까 진짜 같은 반 친구 같아|필기 어떻게 하는지 궁금하다|수업 끝나고 또 와 줘'],
        ['schoolRun', /등교|하교|학교\s*(가|끝)|\b(?:off to school|after school)\b/i, '같은 학교 다니는 사람들 너무 부럽다|학교 오가는 길 조심해|가방에 뭐 들었는지도 궁금해'],
        ['school', /학교\s*생활|학교에|교실|학업|\b(?:school|classroom)\b/i, '학교랑 활동 병행하는 거 진짜 대단하다|학교생활 얘기도 종종 들려줬으면|급식 최애 메뉴 뭔지 물어보고 싶어'],
        ['trainee', /연습생|trainee|\b(?:trainees?)\b/i, '연습생 시절부터 응원할 수 있어서 좋아|데뷔하는 날까지 여기서 기다릴게|첫 무대 서는 날 이 글 꼭 다시 보러 올 거야'],
        ['debutStage', /데뷔\s*(무대|공연)|첫\s*무대|\b(?:debut (?:stage|performance)|first stage)\b/i, '첫 무대 생각하면 벌써 손에 땀이 나|이 무대는 진짜 평생 기억할 것 같아|첫 무대 보는 날 다 같이 울 준비 됐지?'],
        ['debut', /데뷔|debut|\b(?:debuted|debuting)\b/i, '드디어 데뷔 얘기 나왔다 다들 모여|데뷔라는 두 글자가 이렇게 벅찰 줄이야|우리 여기서부터 오래오래 같이 가자'],
        ['unit', /유닛|subunit|\b(?:sub-unit|unit)\b/i, '유닛 조합 얘기할 사람 여기 모여|유닛으로는 어떤 색깔 보여 줄까|유닛 무대 의상부터 상상하는 중'],
        ['members', /멤버.{0,12}(친목|인사|함께|같이|놀)|친목|팀원들|\b(?:teammates|members|team bonding)\b/i, '친목하는 거 우리도 좀 보자|멤버끼리 어색했던 첫날 얘기 풀어 줘|다 같이 떠드는 영상 시급합니다'],
        ['friends', /친해졌|친해지|친구랑|친구들|선배|후배|가족|부모님|동생|형제|언니랑|오빠랑|\b(?:friends?|family|parents|siblings?)\b/i, '주변 사람들 얘기 들으니까 더 친근하다|다음엔 같이 뭐 하는지도 알려 줘|이런 일상 얘기 자주 듣고 싶어'],
        ['challenge', /챌린지|challenge|\b(?:dance challenge)\b/i, '챌린지 올라오면 무한 반복할 사람 나|나도 챌린지 따라 해 봐야지|챌린지 찍는 과정도 보고 싶다'],
        ['advert', /광고|모델\s*발탁|브랜드\s*모델|commercial|\b(?:ad|campaign|brand deal|advertisement)\b/i, '무슨 광고인지 궁금해서 잠이 안 와|광고에서 만나면 괜히 반가울 것 같아|광고 촬영 비하인드도 꼭 풀어 주세요'],
        ['busking', /버스킹|거리\s*공연|busking|\b(?:street performance)\b/i, '버스킹 현장에서 듣는 목소리는 어떨까|길 가다가 이 무대 마주치는 사람들 진짜 부럽다|버스킹 보러 간 사람들 후기 좀 부탁해'],
        ['acting', /연기\s*(공부|수업|연습|레슨|도전)|배우\s*데뷔|\b(?:acting|acting lessons)\b/i, '잠깐 배우 데뷔 떡밥인가요?|어떤 역할이 제일 잘 어울릴까|연기 연습 영상도 살짝 보여 주면 안 되나'],
        ['writing', /작곡|작사|자작곡|프로듀싱|\b(?:writing (?:a |my )?song|songwriting|composing|lyrics)\b/i, '직접 만든 곡 듣는 날만 기다린다|곡 만들 때 제일 먼저 떠올리는 게 뭘까|작업하는 모습도 영상으로 남겨 줬으면'],
        ['vocal', /보컬|발성|노래\s*연습|\b(?:vocals?|singing practice)\b/i, '보컬 연습 영상 제발 풀어 주세요|목은 소중하니까 물도 많이 마셔|연습곡 리스트 공유해 줄 때까지 기다린다'],
        ['dance', /춤|안무|댄스\s*브레이크|dance|\b(?:choreography|dancing)\b/i, '안무 연습 영상 올라오면 바로 보러 간다|한 동작에 얼마나 많은 연습이 들어갈까|춤 얘기만 들어도 무대가 그려진다'],
        ['study', /공부|과제|독서실|\b(?:studying|homework|study)\b/i, '나도 오늘은 책 좀 펴야겠다|같이 공부하는 기분으로 타이머 켠다|공부까지 열심히 하는 거 너무 기특해'],
        ['sportsClub', /운동\s*모임|같이\s*운동|함께\s*운동|\b(?:workout group|work out together)\b/i, '저 오늘부터 운동 시작합니다|같이 운동하자는 말에 운동화 꺼냈다|우리도 운동 인증 모임 만들래?'],
        ['workout', /운동|헬스장|도원핏|러닝|필라테스|workout|\b(?:gym|exercise|running|pilates|working out)\b/i, '운동 얘기 들을 때마다 내 헬스장 이용권 생각남|운동 루틴도 공유해 주면 좋겠다|스트레칭 꼭 챙기고 운동해'],
        ['art', /그림|그렸|그리기|스케치|제가\s*만들었|직접\s*만들|\b(?:painting|drawing|art)\b/i, '직접 만든 거라니 손재주까지 있었어?|다음엔 만드는 과정도 보여 줬으면|작품 모아서 작은 전시회 열어 줘'],
        ['commute', /출근|퇴근|스케줄\s*끝|\b(?:commute|on my way to work)\b/i, '출퇴근 소식 들으니까 나도 직장 동료 된 기분|오늘도 이동 조심해|일하는 중에 이 알림 보고 힘 났다'],
    ];
    var greetings = [
        ['weekday', /[월화수목금토일]요일|\b(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/i, '요일 얘기하니까 이번 주 진짜 빨리 지나간 것 같아|이번 주도 같이 잘 보내자|우리 같은 달력 보고 사는 게 새삼 좋다'],
        ['morning', /굿\s*모닝|좋은\s*아침|잘\s*잤|good\s*morning|\b(?:slept well)\b/i, '최애한테 모닝콜 받은 기분|오늘 하루 시작이 좋다|아침 인사 받았으니 이제 진짜 일어나야지'],
        ['afternoon', /좋은\s*오후|즐거운\s*하루|좋은\s*하루|good\s*afternoon|\b(?:have a (?:nice|good) day)\b/i, '덕분에 좋은 하루가 됐어요|오늘 하루도 힘낼 수 있을 것 같아|오후에 이 알림 보고 피로가 싹 풀렸다'],
        ['fandom', /팬분들|팬들을\s*위해|팬들아|사신들|여러분|팬덤|팬클럽|\b(?:fans|fandom|fan club)\b/i, '우리 불렀어? 여기 있어요!|팬들 챙겨 주는 말에 또 마음이 녹는다|다들 출석 체크하고 가자']
    ];

    var more = [
        ['hair', /염색|탈색|머리\s*(잘|자르|잘랐|바꿨|색|스타일)|앞머리|헤어스타일|\b(?:haircut|hair|bangs|hairstyle)\b/i, '머리 얘기만 나오면 컴백부터 의심하는 병이 있어|어떤 스타일이 제일 마음에 드는지 궁금하다|헤어 변천사 모아 볼 때가 왔다'],
        ['makeup', /메이크업|화장|민낯|쌩얼|생얼|\b(?:makeup|barefaced)\b/i, '화장대에 뭐 있는지도 보여 주면 좋겠다|준비하는 과정까지 브이로그 부탁해요|뷰티 루틴 궁금한 사람 또 있어?'],
        ['selfie', /셀카|셀피|거울샷|단체\s*(사진|샷)|투샷|selfie|\b(?:group photo|mirror pic)\b/i, '셀카 찍을 때 무슨 앱 쓰는지 궁금해|사진 찍는 비법도 공유해 줬으면|다음엔 어떤 포즈로 찍을까'],
        ['fashion', /사복|공항\s*패션|무대\s*의상|교복|코디|착장|오오티디|ootd|\b(?:outfit|fashion|costume)\b/i, '착장 얘기 나왔으니까 옷장 공개도 부탁해|스타일링 비하인드가 제일 궁금함|오늘 코디 정보 아시는 분?'],
        ['teaser', /뮤직\s*비디오|뮤비|티저|파트\s*분배|파트\s*배분|teaser|musicvideo|\b(?:music video|mv)\b/i, '이번 콘셉트 궁예할 사람 모여|다들 제일 기대하는 파트 뭐야?|영상 한 장면씩 멈춰서 볼 준비 완료'],
        ['broadcast', /음악\s*방송|음방|예능|라디오|드라마|영화\s*(촬영|출연)|방송\s*(출연|녹화)|\b(?:music show|radio|drama|broadcast|variety show)\b/i, '방송 스케줄 달력에 표시해야겠다|본방 같이 달릴 사람 구해요|방송 끝나고 뒷얘기도 들려줘'],
        ['fansign', /팬\s*사인회|팬싸|팬사인|영상\s*통화|영통|역조공|손편지|라이브\s*(방송|켜|할|하자)|라방|\b(?:fan ?sign|video call|going live|livestream)\b/i, '팬들 만나면 무슨 얘기부터 하고 싶을까|나 벌써 할 말 다 까먹은 것 같아|이런 시간 자주 가졌으면 좋겠다'],
        ['home', /숙소|장보기|장\s*보러|요리|청소|늦잠|낮잠|집안일|\b(?:dorm|cooking|groceries|cleaning|nap)\b/i, '우리가 사는 거랑 똑같아서 웃음 나와|이런 일상 브이로그로도 보고 싶어|집에서는 뭐 하고 지내나 늘 궁금했어'],
        ['book', /편지|도서관|독서|책\s*(읽|추천)|\b(?:books?|library|reading|letter)\b/i, '읽으면서 어떤 생각 했을지 궁금해|마음에 남은 문장도 나중에 알려 줘|나도 오늘은 글 좀 읽어야겠다'],
        ['hobby', /취미|게임|영화|음악\s*추천|노래\s*추천|플레이리스트|쇼핑|\b(?:hobby|games?|movies?|playlist|shopping)\b/i, '취향 얘기 나올 때마다 메모장 켠다|혹시 나랑 취향 겹치는 거 더 없을까|다음엔 추천 목록도 부탁해'],
        ['travel', /여행|해외|출국|입국|공항|비행기|호텔|휴가|\b(?:travel(?:ing)?|flight|vacation|airport|trip)\b/i, '이동할 때 조심하고 좋은 추억 많이 남겨|여행 가방에 꼭 넣는 물건이 궁금하다|나중에 여행 사진도 같이 보자'],
        ['pet', /반려|강아지|고양이|댕댕|냥이|입양|\b(?:pets?|dogs?|cats?|puppy|kitten)\b/i, '반려동물 얘기 들으니까 마음이 사르르 녹네|같이 찍은 사진도 종종 올려 줬으면|우리 집 애한테도 이 얘기 해 줘야지'],
        ['walk', /산책|\b(?:walk|stroll)\b/i, '산책할 때 무슨 노래 들어?|오늘 나도 한 바퀴 걷고 올까|걷기 좋은 날이 더 많아졌으면'],
        ['mood', /행복|기뻐|기분\s*좋|신나|감동|자신감|뿌듯|\b(?:happy|excited|proud|joy)\b/i, '기분 좋은 게 글만 봐도 전해져|이런 날이 더 많아지면 좋겠다|읽는 나까지 행복해졌어'],
        ['diet', /다이어트|식단|체중|\b(?:diet|weight)\b/i, '무리하지 말고 끼니는 꼭 챙겨|건강한 게 제일 중요해|먹고 싶은 것도 먹으면서 지냈으면'],
        ['conflict', /갈등|다퉜|싸웠|화해|\b(?:conflict|argument|argued|made up)\b/i, '당사자들끼리 충분히 얘기할 시간이 있었으면|우리끼리 넘겨짚지는 말자|서로 마음 잘 전해졌으면 좋겠다'],
        ['love', /이상형|고백|(?:^|[^업])데이트|열애|연애|짝사랑|\b(?:crush|dating|relationship|ideal type)\b/i, '다들 지금 이 얘기 보고 온 거 맞지?|원문에 적힌 얘기만 하자|사적인 얘기니까 너무 캐묻지는 말자'],
        ['season', /첫눈|눈\s*(온|이\s*(와|내|오)|내려)|비가\s*(와|오|내)|비\s*온|장마|폭염|벚꽃|날씨|크리스마스|새해|한파|겨울|여름|가을|봄날|\b(?:snow(?:ing)?|rain(?:ing)?|weather|christmas|new year|winter|summer|spring|autumn)\b/i, '같은 하늘 보고 있다는 생각에 괜히 좋다|밖에 나갈 때 날씨 꼭 확인해|이 계절에 어울리는 노래도 추천해 줘'],
        ['resolution', /다짐|올해\s*목표|결심|새로운\s*도전|\b(?:resolution|new goals?)\b/i, '오늘 적은 목표 하나씩 이뤄 가면 좋겠다|나도 같이 목표 세워 볼래|도전하는 모습 오래 지켜보고 싶어']
    ];

    var general = [
        ['spoiler', /(?:연습|practice).*(?:비밀|스포|쉿|힌트)|(?:비밀|스포|쉿|힌트).*연습|\b(?:(?:practice.*(?:secret|spoiler|hint)|(?:secret|spoiler|hint).*practice))\b/i, '연습 얘기에 비밀이라니 혹시 컴백 준비 중인가?|연습 스포 더 없나요…|비밀이라니까 연습 내용이 더 궁금해'],
        ['nerves', /(?:공연|무대|콘서트).*(?:떨|긴장|두근)|(?:떨|긴장|두근).*(?:공연|무대|콘서트)|\b(?:(?:nervous.*(?:stage|concert)|(?:stage|concert).*nervous))\b/i, '무대 얘기 들으니까 나까지 떨려|공연 긴장된다니 응원 더 크게 해야겠다|무대에서 마음껏 즐겼으면 좋겠어'],
        ['show', /공연|무대|콘서트|concert|stage|\b(?:performance|performing)\b/i, '공연 얘기에 벌써 응원봉 꺼냈다|무대 영상 또 찾아보는 사람 나야|다음 공연은 꼭 가고 싶다|다들 제일 좋아하는 무대 뭐야?'],
        ['meet', /팬\s*미팅|fanmeeting|\b(?:fan meet(?:ing)?)\b/i, '팬미팅 얘기만 해도 설레|팬미팅 가면 무슨 말부터 하지|팬미팅 후기 모아서 보고 싶다|팬미팅에서 꼭 듣고 싶은 곡 있어?'],
        ['comeback', /컴백|앨범|신곡|comeback|album|song|\b(?:new single)\b/i, '이번 콘셉트 뭐일 것 같아?|음악 얘기 나오니까 너무 신나|다들 플레이리스트 준비됐지?|무대에서 들으면 또 어떨까'],
        ['record', /녹음|recording|\b(?:studio session)\b/i, '녹음 얘기 보니 목소리 듣고 싶어졌어|녹음실 비하인드도 궁금하다|녹음 소식 들으니까 벌써 설렌다|녹음할 땐 어떤 표정일까'],
        ['shoot', /촬영|화보|photoshoot|\b(?:photo shoot|filming)\b/i, '촬영 이야기 더 듣고 싶다|비하인드도 볼 수 있으려나?|이번 촬영 콘셉트 궁금해|촬영 얘기 듣고 사진첩 다시 보는 중'],
        ['goods', /굿즈|포토카드|응원봉|인형|goods|merch|photocard|\b(?:light ?stick|dolls?)\b/i, '다들 이번 굿즈 뭐 살지 정했어?|굿즈 실물 후기도 궁금해|굿즈 놓을 자리부터 만들어야겠다|굿즈 얘기하니까 벌써 신난다'],
        ['birthday', /생일|birthday|\b(?:bday)\b/i, '생일 얘기 나오니 축하해 주고 싶어져|다들 생일에 무슨 노래 들을 거야?|생일 소식에 마음이 몽글몽글해'],
        ['practice', /연습|practice|training|\b(?:rehearsal|practicing)\b/i, '무슨 연습 하는지 너무 궁금하다|연습 얘기만 나오면 다음 무대부터 상상함|연습하는 모습도 언젠가 보고 싶어|연습 소식만 들어도 설레네'],
        ['return', /오랜만|간만에|잘\s*지냈|\b(?:long time|been a while|missed you)\b/i, '이 인사 진짜 기다렸어|오랜만에 보니까 더 반갑다|그동안 잘 지냈는지 궁금했어|우리 다 여기서 기다리고 있었어'],
    ];
    var everyday = [
        ['night', /잘\s*자|굿나잇|굿밤|goodnight|\b(?:good night|sweet dreams)\b/i, '잘 자 한마디에 잠 다 깼어|오늘은 좋은 꿈 꿀 것 같아|자기 전에 버블리 확인하길 잘했다|우리도 다 같이 굿밤!'],
        ['meal', /밥|먹|식사|점심|저녁|아침|meal|\b(?:food|eat|eating|ate|breakfast|lunch|dinner)\b/i, '밥 얘기 보니까 배고파졌어|오늘 내 메뉴도 정해야겠다|다들 밥은 먹고 덕질하는 거지?|다음에는 최애 메뉴도 알려 줬으면'],
        ['thanks', /사랑|보고\s*싶|고마|감사|love|\b(?:thanks?|thank you|miss you)\b/i, '이런 말 들으면 울컥하잖아|우리 마음도 전해졌으면 좋겠다|이 글 오래오래 읽을래|마음이 너무 따뜻해진다']
    ];

    var photo = ['photo', null, '새 사진 올라온 거 다들 봤어?|오늘 버블리 사진 보러 가세요|사진 한 장으로 하루가 행복해짐|나만 사진 계속 다시 보나?'];
    var fallback = ['news', null, '다들 새 버블리 봤어?|알림 보고 바로 달려왔어|오늘 소식 기다린 보람이 있네|버블리 한 번 더 읽고 와야지|이렇게 근황 듣는 게 제일 좋아'];
    var tagTopics = {
        AwardWin: 'award', AwardCeremony: 'ceremony', Workout: 'workout', Study: 'study',
        Resolution: 'resolution', Thanks: 'thanks', News: 'news'
    };
    // A weekday or a fan greeting should not swallow the event that follows.
    var ordered = rules.concat(more, general, greetings, everyday);
    var byId = { news: fallback, photo: photo };
    ordered.forEach(function (rule) { byId[rule[0]] = rule; });

    function classify(feed) {
        var input = (feed.body || feed.description || '') + ' ' + feed.activity;
        var match = ordered.find(function (rule) { return rule[1].test(input); });
        if (!match && feed.description) match = ordered.find(function (rule) { return rule[1].test(feed.description); });
        var hint;
        feed.tags.forEach(function (tag) {
            var key = /Player([A-Za-z]+)_DisplayTextId/i.exec(tag);
            var id = key && tagTopics[key[1]];
            if (id && (!hint || hint === 'news' || hint === 'thanks' || id === 'award')) hint = id;
        });
        if (hint === 'award' && match && ['prize', 'ceremony'].indexOf(match[0]) >= 0) match = byId.award;
        if (!match || (hint && hint !== 'news' && hint !== 'thanks' &&
            ['practice', 'meal', 'thanks', 'fandom', 'weekday'].indexOf(match[0]) >= 0)) {
            if (hint && hint !== 'news') match = byId[hint];
        }
        var selected = match || (feed.photo ? photo : fallback);
        if (ZoiPopI18n.isEnglish) {
            var english = englishLines[selected[0]].split('|');
            if (selected[0] === 'meal' && feed.photo) english.unshift('That photo made me hungry!');
            if (selected[0] === 'health' && /연습|practice/i.test(input)) english.unshift('Rest matters as much as practice.');
            return { id: selected[0], lines: english };
        }
        var lines = selected[2].split('|');
        if (selected[0] === 'busking' && /하랑천/.test(input)) lines.unshift('하랑천 버스킹이라니 가는 사람들 후기 꼭 남겨 줘');
        if (/사신들/.test(input) && ['fandom', 'show'].indexOf(selected[0]) >= 0) lines.unshift('사신들 출석 체크합니다! 다들 여기 모여');
        if (selected[0] === 'season' && /눈\s*(온|이\s*와)|첫눈/.test(input)) lines = ['눈 온다는 말 듣고 바로 창문 열었어', '같은 눈 보고 있는 기분이라 좋다', '눈길 미끄러우니까 조심해'];
        if (selected[0] === 'dance' && /어려/.test(input)) lines.unshift('얼마나 어려운 안무길래 그래ㅠㅠ 천천히 해도 돼');
        if (selected[0] === 'advert' && /첫\s*광고/.test(input)) lines.unshift('첫 광고라니! 뭔지도 모르지만 일단 살 준비 완료');
        if (selected[0] === 'meal' && feed.photo) lines = ['식사 소식에 사진까지 알차다', '버블리 사진 보면서 나도 밥 먹어야지', '밥 얘기에 사진까지 같이 올려 줬어'];
        if (selected[0] === 'night' && /새벽|밤늦|심야/.test(input)) lines = ['이 늦은 시간에 잘 자라고 하러 온 거야?', '새벽에 받은 잘 자 한마디라니', '늦었는데 얼른 잠들었으면'];
        if (selected[0] === 'health' && /연습|practice/i.test(input)) lines.unshift('연습하느라 고생 많았겠다', '연습도 좋지만 건강이 먼저야');
        return { id: selected[0], lines: lines };
    }

    // Build once per refresh from this Zoi's original posts, not the 50 fan reactions.
    function milestoneLabels() {
        return {
            trainee: ZoiPopText('연습생 소식'), school: ZoiPopText('학교생활 얘기'), dance: ZoiPopText('춤 얘기'), passed: ZoiPopText('주간평가 통과 소식'),
            debut: ZoiPopText('데뷔 소식'), debutStage: ZoiPopText('첫 무대 얘기'), busking: ZoiPopText('버스킹 소식'), vocal: ZoiPopText('보컬 연습 얘기'),
            writing: ZoiPopText('작곡 얘기'), acting: ZoiPopText('연기 연습 얘기'), graduation: ZoiPopText('졸업 소식'), representative: ZoiPopText('졸업생 대표 얘기'),
            practice: ZoiPopText('연습실 소식'), unit: ZoiPopText('유닛 얘기'), advert: ZoiPopText('광고 얘기'), award: ZoiPopText('수상 소식'), show: ZoiPopText('공연 소식')
        };
    }
    var callbacks = {
        passed: ['trainee', 'practice', 'dance'],
        graduation: ['school', 'trainee'], representative: ['school', 'trainee'],
        debut: ['trainee', 'passed', 'dance', 'vocal', 'practice'],
        debutStage: ['trainee', 'passed', 'dance', 'vocal', 'practice'],
        busking: ['practice', 'vocal', 'trainee'], show: ['busking', 'debutStage', 'dance', 'vocal'],
        comeback: ['debut', 'debutStage', 'writing', 'practice'], record: ['vocal', 'writing'],
        broadcast: ['acting', 'advert', 'debutStage'], advert: ['trainee', 'debut'],
        unit: ['debut', 'practice'], chart: ['busking', 'debut', 'writing'],
        award: ['trainee', 'school', 'passed', 'dance', 'debut', 'busking', 'representative', 'debutStage'],
        print: ['trainee', 'debut', 'busking', 'award'],
        anniversary: ['trainee', 'passed', 'debut', 'debutStage', 'show', 'award']
    };

    function history(feeds) {
        var milestones = milestoneLabels();
        var events = [];
        feeds.forEach(function (feed) {
            if (!feed.ticks) return;
            var id = classify(feed).id;
            if (!milestones[id]) return;
            var label = milestones[id];
            if (id === 'dance' && /어려/.test(feed.body)) label = ZoiPopText('춤이 어렵다던 글');
            if (id === 'busking' && /하랑천/.test(feed.body)) label = ZoiPopText('하랑천 버스킹 소식');
            if (id === 'passed' && !/주간/.test(feed.body)) label = ZoiPopText('평가 통과 소식');
            if (id === 'writing' && !/작곡/.test(feed.body)) label = ZoiPopText('곡 작업 얘기');
            events.push({ id: id, ticks: feed.ticks, label: label });
        });
        return events.sort(function (a, b) { return a.ticks - b.ticks; });
    }

    function recall(feed, events) {
        var allowed = callbacks[feed.topic.id];
        if (!allowed || !feed.ticks) return null;
        var seen = [];
        var labels = [];
        events.forEach(function (event) {
            if (event.ticks >= feed.ticks || allowed.indexOf(event.id) < 0 || seen.indexOf(event.id) >= 0) return;
            seen.push(event.id);
            labels.push(event.label);
        });
        if (!labels.length) return null;
        var today = milestoneLabels()[feed.topic.id] || ZoiPopText('오늘 소식');
        var last = labels[labels.length - 1];
        if (ZoiPopI18n.isEnglish) {
            return [
                labels.concat(today).join(' → ') + '\nWe saw it all on Bubbly!',
                'Remember the post about ' + labels[0] + '? And now we’re here for ' + today + '!',
                'I went back to the post about ' + last + '. Look how far we’ve come.'
            ];
        }
        if (labels.length > 1) {
            var timeline = labels.length > 3 ? [labels[0], labels[1], last] : labels;
            return [
                timeline.join(' → ') + ' → ' + today + '\n이걸 다 버블리로 같이 봤다니.',
                labels[0] + ' 기억하는 사람 있어? 벌써 ' + today + '까지 같이 듣고 있네.',
                last + ' 올라왔던 날 생각나서 지금 또 울컥함. 우리가 여기까지 왔구나.'
            ];
        }
        return [
            '오늘의 기록에 ' + today + ' 추가. 예전 ' + last + '도 같이 읽고 왔어.',
            last + ' 기억나는 사람? 오늘 글 보니까 그때 생각이 확 난다.',
            '예전에 올려 준 ' + last + ' 다시 보니까 오늘 글이 더 벅차다.'
        ];
    }
    return { classify: classify, history: history, recall: recall };
})();
