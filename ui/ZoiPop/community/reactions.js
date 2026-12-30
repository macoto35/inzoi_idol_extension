// One group per voice. Account identity and post wording survive reloads.
window.ZoiPopReactions = (function () {
    'use strict';

    var englishVoices = {
        heart: ['HeartRush', 'Wait… |Oh wow… |I can’t handle this! |I’m smiling so hard. |My heart! '],
        warm: ['CozyCup', 'Eat well!|Get some rest|Health first|Stay warm|You worked hard today'],
        clue: ['HintHunter', 'Taking notes|Thoughts?|Anyone else pause here?|Waiting for the next post|Rereading the last one'],
        log: ['CloudArchive', 'Today’s log · |Bubbly update · |Added to the timeline · |For the record · |Daily note · '],
        loop: ['OnRepeat', 'LOL|There goes my evening|This is why I’m still here|Sorry, future me|Screaming internally'],
        new: ['FirstLight', 'First week here! |Still learning everyone’s names. |First time posting! |Am I the last to know? |Count me in. '],
        old: ['DayOne', 'Takes me back|It still feels new|This is why I stayed|Always loved this|Here for the long haul'],
        cheer: ['StarWave', 'Always on your side!|Rooting for you!|Let’s go together|I’m sticking around|Cheering from afar'],
        ship: ['DoubleTake', 'One {pair} selfie please|Imagine a {pair} livestream|Manifesting a {pair} unit|Where are my {pair} fans?|Can {pair} do a challenge?'],
        solo: ['OnePick', 'Only {idol} gets my notifications|Off to watch a {idol} fancam|Waiting for {idol} to go live|Always been a {idol} fan|I need a solo from {idol}'],
        mom: ['ProudParent', 'So proud of {idol}|You did great, {idol}|Gold star for {idol}|Someone feed {idol} something nice|Follow your dreams, {idol}'],
        date: ['HeartSkip', 'I’ve rewritten my reply five times|Blushing at my phone again|Let me pretend that was just for me|{idol} keeps raising my standards|Why does this feel like a date?'],
        deep: ['AllTheFeels', 'Had to walk this off|How did {idol} become such a big part of my life?|Read it twice and teared up twice|I’ll remember this moment|I’m in too deep'],
        camera: ['FrontRow', 'Need to capture the next stage|Charging my camera already|Counting down to photographing {idol}|What if they look right into my lens?|Packing spare memory cards'],
        promo: ['FanGuide', 'Sending this to a friend|Ask me for a {idol} starter playlist|This explains why I’m a fan|Bring a friend, it’s more fun|Another post for my introduction thread'],
        chart: ['ReplayCrew', 'Time to stream!|Did everyone vote?|Let’s get that number one|Anyone need voting help?|Updating my playlist'],
        wallet: ['EmptyWallet', 'There goes my merch budget|My bank says no|Wasn’t I only buying one?|Hope it lasts until payday|My wallet is a fan too'],
        late: ['CatchingUp', 'Why didn’t anyone tell me about {idol}?|Reading every old post|Still catching up on videos|So jealous of day one fans|How did I miss this?'],
        visitor: ['JustPassing', 'Where should a new fan start?|I keep looking up {idol}|You fans are so lucky|I already know all the names|I’m visiting from another fandom'],
        all: ['WholeTeam', 'Love seeing everyone together|The full lineup is my favorite|One team, one heart|Group live soon please|I can’t pick just one'],
        style: ['StyleFile', 'Outfit details please|Who styled this?|Saving this look|I need that wardrobe|Color palette of my dreams'],
        relapse: ['StillHere', 'So much for moving on|I’m hooked again|How could I ever leave?|Back on fan duty|I lasted a day'],
        return: ['BackAgain', 'Just got back and saw this|What did I miss?|It feels good to be back|Turning alerts back on|I picked a good day to return'],
        theory: ['PlotTwist', 'Is that a clue?|My theory board is full|Hear me out…|Coincidence? I think not|Saving this for later'],
        sight: ['CrowdWatch', 'Imagine seeing {idol} in person|Any eyewitnesses here?|I’d freeze on the spot|Hope I get to see them someday|I’d forget how to speak'],
        jealous: ['GreenEyes', 'Wish that were me|Save me a seat too|I’m a little jealous|Can I join next time?|How do I get an invite?'],
        switch: ['NewBias', 'My favorite keeps changing|{idol} is winning me over|I thought I had a bias|This team makes choosing impossible|Updating my profile again'],
        save: ['SnapFolder', 'Saved instantly|My gallery is full|New wallpaper found|Adding this to my favorites|I need more phone storage'],
        alarm: ['PingSquad', 'Fastest tap of my life|Finally a notification|Beat the alert this time|My favorite sound|Who else came running?'],
        life: ['NoSleep', 'There goes my bedtime|My homework can wait|So much for productivity|Putting my plans on hold|I was just about to log off'],
        agency: ['BetterPlans', 'Can the agency share a schedule?|We need clearer updates|More notice next time please|Hope the agency is listening|Give the team time to rest'],
        bias: ['BiasOnly', 'More screen time for {idol} please|I’m here for {idol}|Waiting for a solo update|Where’s the {idol} cut?|I only noticed {idol}'],
        tsun: ['SecretFan', 'Fine, I smiled|Not bad, I guess|Okay, you got me|I’m definitely not refreshing|Maybe I’ll read it again'],
        anti: ['SideEye', 'I’m not convinced|I expected more|Is that really it?|This feels off|I still have questions'],
        shield: ['SafeSpace', 'Please be kind|Don’t spread rumors|Read the whole thing first|Give them space|No need to pile on'],
        neutral: ['JustFacts', 'Waiting for more info|Let’s stick to facts|Read the original post|We don’t know everything|Give it some time'],
        petition: ['FanRequest', 'Can we get more updates?|Please share more details|Could we get a Q&A?|Fans have questions|Hope someone sees our requests']
    };

    var voices = [
        ['heart', '심장주의보 입꼬리고장 솜사탕단 최애가세상 우주최강', '하 진짜… |잠깐만요 ㅠㅠ |아 어떡해 |나 지금 너무 행복해 |오늘도 심장아 버텨… '],
        ['warm', '따뜻한차 물한모금 든든한편 포근한밤 잘자요', '밥도 잘 챙겨 먹길!|오늘은 푹 쉬자|늘 건강이 먼저야|따뜻하게 입고 다녀요|오늘도 고생했어'],
        ['clue', '떡밥수집중 추리반장 힌트하나 돋보기 메모중', '이거 일단 기억해 둔다|다들 어떻게 생각해?|나만 여기서 멈췄나|다음 버블리 기다려 봐야지|지난 글도 다시 읽으러 감'],
        ['log', '하루기록 보관함 조각모음 구름폴더 매일한장', '오늘의 기록 · |버블리 업데이트 · |오늘 타임라인에 추가! |기록용으로 남겨요. |오늘의 한 줄 · '],
        ['loop', '웃음버튼 출구없음 현생어디 덕질야근 손가락하트', 'ㅋㅋㅋㅋㅋ|나 또 현생 놓침|이러니 내가 탈출을 못 함|내일의 나야 미안하다|일단 내적 비명 한 번 지름'],
        ['new', '어제입덕 새싹하나 방금왔어요 첫응원봉 초보덕후', '입덕 첫 주인데 |아직 모르는 게 많지만 |여기 처음 글 써 보는데 |나만 이제 알았어? |오늘부터 팬 할래… '],
        ['old', '첫날부터 오래오래 첫무대 그때그날 늘이자리', '처음 입덕한 날 생각난다|오래 봐도 늘 새로워|이래서 지금까지 좋아하나 봐|예전부터 이게 참 좋았어|우리 오래오래 보자'],
        ['cheer', '빛나는편 응원한스푼 별빛파도 함께걷자 꽃길예약', '항상 네 편이야!|오늘도 응원해!|우리 같이 가자|앞으로도 함께할게|멀리서도 응원 보낼게'],
        // 커플링덕후, 솔로팬, 특정 멤버 맘
        ['ship', '조합맛집 둘이붙여놔 케미수집가 투샷기원 망붕일기', '{pair} 투샷도 한 장만 주라 제발|{pair} 둘이 라이브 켜 주면 나 진짜 밤샐 수 있음|오늘도 {pair} 유닛 소취하는 사람 여기요|{pair} 조합 좋아하는 사람들 다 어디 갔어|{pair} 둘이 챌린지 찍어 주면 안 돼요?'],
        ['solo', '한명만봄 최애직캠 외길덕질 오직한사람 최애고정', '내 버블리 알림은 {idol} 딱 한 명만 켜 둠|오늘도 {idol} 개인 직캠 보러 간다|{idol} 단독 라이브 기다리는 사람 또 있니|내 입덕도 지금도 오직 {idol} 하나야|{idol} 솔로곡 나오는 날까지 여기 눕는다'],
        ['mom', '내새끼최고 장하다우리애 밥두그릇 기죽지마 칭찬도장', '우리 {idol} 기특해서 또 눈물 나네ㅠㅠ|{idol}한테 잘했다고 백 번 말해 주고 싶다|우리 {idol} 오늘도 칭찬 도장 꾹꾹|누가 우리 {idol} 맛있는 거 좀 잔뜩 사 줘요|우리 {idol} 하고 싶은 거 다 해 엄마가 응원해']
    ];

    // These accounts write complete posts instead of adding a phrase to a topic line.
    var standalone = [
        // 유사연애형, 과몰입형, 홈마형, 영업형, 성적충
        ['date', '오늘부터일일 내꺼할래 혼자썸타기 답장기다려 심쿵주의', '자기야 나 지금 답장 쓰다 지우기만 다섯 번째야|버블리 켜 놓고 혼자 연애하는 중…|나한테만 해 준 말인 척 딱 오 분만 할게|{idol} 때문에 오늘도 이상형 기준만 높아짐|알림 뜨니까 꼭 데이트 약속 잡힌 기분이야'],
        ['deep', '감정과다 벅차오름 눈물한바가지 덕생일기 한없이진심', '이거 읽고 벅차서 방 한 바퀴 돌고 옴|내 인생 계획에 {idol} 이렇게 크게 들어올 줄 몰랐어|한 번 읽고 폰 덮었다가 또 보고 또 울컥함|나중에 오늘 버블리 다시 보면 이 순간까지 생각날 듯|내가 이렇게까지 진심이 될 일이냐고… 근데 됨'],
        ['camera', '셔터소리 대포장전 렌즈너머 첫열의꿈 초점고정', '다음 무대는 꼭 내 렌즈로 담고 싶다|이거 보고 카메라 배터리부터 충전함|{idol} 찍으러 가는 날만 기다린다|무대에서 눈 마주치는 그 순간 꼭 담아 보고 싶어|다음 현장 갈 때 메모리 카드 두 장 더 챙긴다'],
        ['promo', '입덕상담소 영업왕 추천요정 같이파자 출구봉쇄', '입덕 고민 중인 친구한테 이 글 보여 줘야지|{idol} 궁금하신 분들 입문 영상 추천해 드려요|내가 왜 좋아하는지 이거 하나면 설명 끝|아직도 혼자 보세요? 같이 좋아하면 두 배로 재밌습니다|친구한테 영업할 때 쓸 자료 또 늘었다'],
        ['chart', '스밍당번 차트새로고침 투표총대 목표일위 재생목록', '버블리 확인한 사람들 이제 스밍 체크하자|다들 오늘 투표 잊지 않았지? 나는 지금 하러 감|이번엔 꼭 1위 하는 모습 보고 싶다|음원 응원하는 법 헷갈리면 같이 정리해 보자|소식 보고 신나서 재생목록 다시 짜는 중'],
        // 통장텅장형, 늦덕형, 타팬형, 올팬형, 착장분석형
        ['wallet', '잔고영원 월급스쳐감 텅장인증 굿즈적금 결제완료', '이번 달 굿즈 예산 다시 짜야겠다…|통장은 말리는데 손은 벌써 굿즈 창 열었음|한 개만 사자고 했던 나 어디 갔니|월급날까지 굿즈 남아 있을까 그게 제일 걱정|이번에도 지갑이 나보다 먼저 입덕함'],
        ['late', '이제야봤어 늦은첫차 정주행중 과거여행 뒤늦은입덕', '왜 아무도 나한테 {idol} 좋아하라고 안 했냐|늦게 입덕해서 예전 버블리까지 다 궁금해|과거 영상 따라잡기도 바쁜데 새 소식까지 온다|데뷔 때부터 좋아한 사람들 진짜 부럽다|이 좋은 걸 이제야 알아본 내 눈 반성해'],
        ['visitor', '지나가던타팬 옆집응원봉 잠깐들렀어요 알고리즘손님 타장르사람', '타팬인데 이분 입덕 영상 뭐부터 보면 돼요?|옆집 팬인데 {idol} 소식 자꾸 찾아보게 됨|타팬이 봐도 여기 팬들 행복하겠다|구경만 하려고 왔는데 벌써 이름 외웠어|본진 따로 있는데 여기 자꾸 들르게 되네'],
        ['all', '완전체사랑 다같이좋아 한팀한마음 전원최애 단체샷소취', '멤버들 다 같이 라이브 켜 주는 날만 기다려|한 명씩 좋아하다 보니 결국 전원이 최애 됐어|우리 팀 다 모여서 떠드는 게 제일 재밌어|다음엔 단체 사진도 부탁해요|멤버들 각자 버블리 모아 읽는 재미가 있음'],
        ['style', '착장연구소 옷장공유 손민수대기 코디노트 패션탐정', '오늘 착장 정보 아시는 분 계신가요?|사진 뜨면 일단 코디부터 확대하는 사람 나야|오늘 스타일 손민수하고 싶은데 정보 좀 주세요|{idol} 착장 모음에 오늘 사진도 넣어야지|다음엔 옷 고르는 과정도 보고 싶다'],
        // 탈덕실패형, 휴덕복귀형, 궁예형, 목격담형, 질투형
        ['relapse', '탈덕취소 회전문인생 또돌아옴 출구고장 못떠나', '어제까지만 해도 진짜 탈덕할 생각이었음|이 글 하나에 탈덕 선언 철회합니다|짐 다 쌌는데 다시 풀었어요|알림 끄려고 들어왔다가 정독하고 나감|{idol} 덕분에 오늘도 탈덕 실패'],
        ['return', '복귀신고 오랜만이야 휴덕끝 재입주 밀린알림', '잠깐 현생 살고 왔는데 무슨 일이 있었던 거임|복귀하자마자 새 버블리라니 타이밍 좋다|저 없는 동안 놓친 거 뭐 있나요?|밀린 소식 읽다가 오늘 글부터 보러 왔어|휴덕 끝. 다시 알림 전부 켰습니다'],
        ['theory', '궁예노트 복선찾기 스포감별반 추측입니다 점하나까지', '이거 혹시 다음 활동 힌트면 어떡하지|나 지금 이 글에서 스포 찾느라 세 번째 읽는 중|올린 시간까지 의미 있어 보이면 과몰입인가요|나중에 이게 다 복선이었다고 할까 봐 일단 기록|다음 콘셉트 궁예해 볼 사람 여기 모여 봐'],
        ['sight', '우연한하루 길에서만나 행운기원 동네한바퀴 꿈속목격자', '나도 언젠가 길에서 우연히 마주치면 좋겠다|실제로 보면 인사도 못 하고 얼어붙을 것 같아|오늘 꿈에서라도 {idol} 만났으면|우연히 마주치면 무슨 말 할지 혼자 연습 중|다들 처음 실물 봤을 때 어땠어?'],
        ['jealous', '나도껴줘 질투한스푼 은근섭섭 내자리어디 삐진토끼', '{pair} 사이에 내 자리 한 칸만…|멤버들은 매일 볼 수 있다니 그게 제일 부러워|{pair} 얘기에 웃고 있는데 왜 살짝 질투 나지|나도 그 조합에 딱 하루만 끼고 싶다|멤버로 입사하는 방법 어디 없나요'],
        // 최애갈아타기형, 짤줍형, 알림집착형, 현생포기형, 소속사불만형
        ['switch', '최애두명 오늘의차애 갈대마음 순위변동 최애재선정', '미안한데 오늘부터 최애 두 명임|{pair} 중에 한 명만 고르라니 너무 어렵다|오늘도 최애 순위표 다시 쓰는 중|차애가 최애 자리 위협하는 중인데 어떡해|{pair} 둘 다 최애 하면 해결되는 문제였다'],
        ['save', '저장버튼 짤줍요정 용량부족 갤러리만석 배경화면수집', '저장했습니다 감사합니다 복 받으세요|배경화면 바꾼 지 하루 됐는데 또 바꾼다|사진첩에 {idol} 폴더 하나 더 만들었어|나만 같은 사진 두 번 저장했냐|용량 없어서 내 사진 지우고 이거 저장함'],
        ['alarm', '진동최대 알림사수 새로고침중 일빠도전 대기화면', '버블리 알림 소리 듣고 폰 떨어뜨릴 뻔|알림 뜨자마자 왔는데 다들 왜 이렇게 빨라|이 알림 얼마나 기다렸는지 몰라|무음 모드 풀어 두길 잘했다|화면 켜자마자 새 글 떠서 소리 지름'],
        ['life', '내일출근 과제는내일 마감직전 야근탈출 아침은포기', '내일 출근인데 지금 이게 맞냐|과제 파일 열어 놓고 버블리만 보는 중|집중하려고 폰 뒤집은 지 딱 일 분 만에 실패|오늘 할 일 목록 맨 위에 덕질 추가함|나 진짜 이거 한 번만 더 읽고 일하러 갈게'],
        ['agency', '회사보고있나 기획팀나와 컨텐츠주세요 공지기다림 회사에한마디', '회사야 이런 애 데리고 콘텐츠 좀 자주 찍어 줘|소속사에 제발 비하인드 풀어 달라고 하고 싶음|회사 공지도 버블리만큼 자주 오면 좋겠다|굿즈 기획할 때 팬들 의견도 좀 들어 주세요|회사야 {idol} 홍보는 제대로 해 주자'],
        // 악개, 까빠, 안티, 쉴드형, 중립형, 민원형
        ['bias', '개인활동소취 분량체크 최애우선 내픽만 개인스케줄', '다른 멤버 얘기 말고 {idol} 개인 소식이 더 궁금함|우리 애 개인 활동 좀 챙겨 주세요|{idol} 단독 콘텐츠부터 보고 싶다고요|단체보다 {idol} 혼자 나오는 게 더 좋음|내 관심사는 오로지 {idol} 분량뿐이야'],
        ['tsun', '미워도다시 까칠한팬 한숨한번 애증일기 투덜이', '아 진짜 맘에 안 드는데 새 글은 또 반갑네|나 분명 삐져 있었는데 왜 웃고 있지|할 말 많은데 오늘은 그냥 좋아할래|내가 이래서 {idol} 못 놓는다 진짜|투덜거리면서 제일 먼저 달려온 사람 저요'],
        ['anti', '글쎄요 감흥없음 물음표하나 취향차이 솔직한한줄', '솔직히 왜 이렇게 인기 많은지 잘 모르겠음|이게 그렇게까지 난리 날 일인가|내 취향은 아닌 듯…|난 기대한 것보단 좀 아쉬운데|다들 좋다는데 나만 별론가 봐'],
        ['shield', '우리편할래 말은조심 원문부터 지켜줄게 한마디보탬', '버블리 원문은 다 읽고 얘기하는 거지?|한 줄만 떼서 이상하게 해석하지 말자|좋아하는 사람들한테까지 뭐라 하진 말아 줘|{idol} 입장도 한 번쯤 생각해 줬으면|취향은 달라도 선은 지키자'],
        ['neutral', '일단보류 양쪽다듣기 차분한사람 사실확인 잠깐만요', '일단 확인된 얘기까지만 하자|이 글만 보고 단정하긴 좀 이른 듯|다른 얘기 더 나올 때까지 기다려 볼래|추측은 추측으로만 남겨 두자|각자 느끼는 게 다를 수 있지'],
        ['petition', '건의함 메일초안 의견모음 팬의목소리 개선요청', '소속사에 건의할 내용 정리 중인데 의견 받습니다|팬 의견 모아서 회사에 한 번 전달해 볼까?|공식 문의 창구 아는 사람 있나요?|다들 회사에 바라는 점 하나씩 적어 줘|소속사에 공지 좀 더 자세히 써 달라고 건의하고 싶어']
    ];


    // Relative weights per draw. A zero excludes voices that need missing context.
    function candidates(source, input, concern, sensitive, partners, mentioned) {
        var weights = {
            heart: 10, warm: 8, clue: 4, log: 7, loop: 7, new: 5, old: 7, cheer: 10,
            ship: 3, solo: 5, mom: 6, date: 4, deep: 6, camera: 1, promo: 5, chart: 1,
            wallet: 0, late: 4, visitor: 2, all: 4, style: 0, relapse: 4, return: 2,
            theory: 2, sight: 3, jealous: 0, switch: 2, save: 0, alarm: 6, life: 5,
            agency: 2, bias: 1, tsun: 2, anti: 0, shield: 0, neutral: 0, petition: 1
        };
        function boost(keys, amount) {
            keys.split(' ').forEach(function (key) { weights[key] += amount; });
        }
        var together = mentioned.length || /멤버|우리\s*팀|단체|완전체|투샷|유닛|member|group/i.test(input);
        var controversy = /논란|해명|오해|사과문|루머|입장문|rumor|scandal/i.test(input);
        var category = source.topic.id;
        if (['award', 'passed', 'debut', 'debutStage', 'graduation', 'representative', 'print', 'anniversary'].indexOf(category) >= 0) {
            boost('mom cheer deep old log', 19);
        }
        if (['school', 'schoolRun', 'class', 'exam', 'examResult', 'evaluation', 'study'].indexOf(category) >= 0) boost('mom warm cheer', 14);
        if (['vocal', 'dance', 'writing', 'acting', 'teaser', 'challenge'].indexOf(category) >= 0) boost('clue theory promo', 12);
        if (['busking', 'ceremony', 'advert', 'broadcast'].indexOf(category) >= 0) boost('camera sight promo', 17);
        if (['hair', 'fashion', 'makeup', 'selfie'].indexOf(category) >= 0 && source.photo) boost('style save', 18);
        if (category === 'fandom') boost('heart deep alarm', 14);
        if (source.photo) boost('date save style', 22);
        if (source.release || /굿즈|포토카드|응원봉|인형|goods|merch|photocard/i.test(input)) {
            boost('wallet agency', 25);
            boost('petition', 5);
        }
        if (/공연|콘서트|무대|컴백|신곡|앨범|concert|stage|comeback|album|song/i.test(input)) {
            boost('camera promo chart', 20);
            boost('solo cheer', 5);
        }
        if (together) {
            boost('ship jealous all', 20);
            boost('switch bias', 6);
        }
        if (!partners.length) {
            ['ship', 'jealous', 'switch', 'all', 'bias'].forEach(function (key) { weights[key] = 0; });
        }
        if (source.rising || source.famous) boost('visitor late new', source.rising ? 17 : 8);
        if (source.falling || source.unpopular || controversy) {
            boost('tsun anti shield', controversy ? 18 : source.falling ? 13 : 8);
            boost('neutral petition', controversy ? 17 : 5);
        }
        if (source.afterBreak || /오랜만|오랫만|간만에|잘\s*지냈|been a while|long time/i.test(input)) boost('alarm warm return', 22);
        if (/비밀|스포|힌트|떡밥|쉿|spoiler/i.test(input)) boost('clue theory', 24);
        if (/사랑|보고\s*싶|고마|감사|love/i.test(input)) boost('heart deep date', 12);
        if (/새벽|밤늦|잘\s*자|굿밤|goodnight/i.test(input)) boost('life warm', 13);
        if (/산책|외출|나들이|여행|카페|travel/i.test(input)) boost('sight', 16);
        if (sensitive) {
            weights = { neutral: 25, shield: 16, log: 10, old: 8, deep: 6, warm: 8, cheer: 6, solo: 4, mom: 4 };
        } else if (concern) {
            // Keep health updates supportive even when reputation is low.
            weights = { warm: 35, cheer: 25, mom: 22, old: 8, log: 7, solo: 4, deep: 5, alarm: 6, new: 3 };
            if (source.afterBreak) boost('alarm warm', 20);
        }
        return voices.concat(standalone).filter(function (voice) { return weights[voice[0]] > 0; })
            .map(function (voice) { return { voice: voice, weight: weights[voice[0]] }; });
    }

    function draw(pool, pick) {
        var total = pool.reduce(function (sum, entry) { return sum + entry.weight; }, 0);
        var ticket = pick(total);
        for (var i = 0; i < pool.length; i++) {
            ticket -= pool[i].weight;
            if (ticket < 0) return pool.splice(i, 1)[0].voice;
        }
    }

    function generate(source, followers, recent, idol, partners) {
        var input = source.context;
        var lines = source.topic.lines;
        var concern = ['health', 'diet', 'recovery', 'hiatus'].indexOf(source.topic.id) >= 0;
        var sensitive = ['apology', 'disband', 'conflict', 'love'].indexOf(source.topic.id) >= 0;
        if (concern) {
            lines = lines.concat(['오늘만큼은 쉬어 가도 괜찮아', '우리 기다릴 수 있으니까 천천히 와', '오늘 버블리 읽고 응원 한마디 남기고 왔어', '내일은 조금 더 편한 하루였으면']);
        }
        var seed = 17;
        for (var i = 0; i < source.id.length; i++) seed = (seed * 31 + source.id.charCodeAt(i)) >>> 0;
        function pick(n) {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return Math.floor(seed / 4294967296 * n);
        }
        var reach = Math.max(0, followers + source.likes * 5);
        var count = Math.min(8, 3 + pick(2) + Math.floor(Math.log10(1 + reach / 10)));
        var mentioned = partners.filter(function (name) { return source.context.indexOf(name) >= 0; });
        var pairNames = mentioned.length ? mentioned : partners;
        var available = candidates(source, input, concern, sensitive, partners, mentioned);
        // Reserve one slot for a recollection, without repeating its author type.
        var storyteller = null;
        if (source.memory) {
            var narrators = ['log', 'old', 'deep', 'mom'];
            var narrator = narrators[pick(narrators.length)];
            var position = available.findIndex(function (entry) { return entry.voice[0] === narrator; });
            if (position >= 0) storyteller = available.splice(position, 1)[0].voice;
        }
        var used = [];
        var posts = [];
        for (var n = 0; n < count; n++) {
            var recalling = n === 1 && storyteller;
            var voice = recalling ? storyteller : draw(available, pick);
            var member = pick(5);
            var english = ZoiPopI18n.isEnglish && englishVoices[voice[0]];
            var phrases = (english ? english[1] : voice[2]).split('|');
            var phrase;
            for (var attempt = 0; attempt < phrases.length; attempt++) {
                phrase = phrases[member].replace(/\{idol\}|\{pair\}/g, function (key) {
                    return key === '{pair}' ? idol + ' × ' + pairNames[member % pairNames.length] : idol;
                });
                if (recent.indexOf(phrase) < 0) break;
                member = (member + 1) % phrases.length;
            }
            var index = pick(lines.length);
            var avoid = used.length < lines.length ? used.concat(recent).slice(0, lines.length - 1) : recent.slice(0, lines.length - 1);
            for (var j = 0; j < lines.length && avoid.some(function (text) { return text.indexOf(lines[index]) >= 0; }); j++) {
                index = (index + 1) % lines.length;
            }
            var line = lines[index];
            var prefix = ['heart', 'log', 'new'].indexOf(voice[0]) >= 0;
            var text;
            if (recalling) {
                var memoryIndex = voice[0] === 'log' ? 0 : voice[0] === 'old' ? 1 : 2;
                text = source.memory[memoryIndex];
                if (voice[0] === 'mom') text += ZoiPopI18n.isEnglish ? '\nLook how far ' + idol + ' has come!' : '\n우리 ' + idol + ' 정말 많이 컸다.';
            }
            else if (sensitive) text = n > 0 && ['neutral', 'shield'].indexOf(voice[0]) >= 0 ? phrase : line;
            else if (concern && ['warm', 'cheer', 'mom'].indexOf(voice[0]) < 0) text = line;
            else if (n === 0 && standalone.indexOf(voice) >= 0) text = line;
            else if (standalone.indexOf(voice) >= 0) text = phrase;
            else text = prefix ? phrase + line : line + '\n' + phrase;
            if (!recalling && text !== phrase) used.push(line);
            recent.unshift(text);
            recent.length = Math.min(recent.length, 4);
            var likes = pick(6 + Math.floor(Math.sqrt(reach) * 3));
            posts.push({
                name: english ? english[0] + (member + 1) : voice[1].split(' ')[member],
                handle: '@' + voice[0] + '_0' + (member + 1),
                text: text,
                minute: source.minute + n * n * 2 + n * 3,
                likes: likes, shares: pick(1 + Math.ceil(likes / 3)), replies: pick(1 + Math.ceil(likes / 5))
            });
        }
        return posts;
    }
    return generate;
})();
