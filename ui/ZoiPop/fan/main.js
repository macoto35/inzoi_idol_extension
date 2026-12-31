window.ZoiPopFanSections = {};

window.mountZoiPopFan = function (main, api) {
    'use strict';

    var sections = window.ZoiPopFanSections;
    main.innerHTML = `
        ${api.teamNotice}
        <div class="team-sections" style="display:none">
        <section class="schedule-card">
            <button class="section-head" type="button" aria-expanded="true" aria-controls="fanmeeting-body">
                <span class="section-title">${ZoiPopText('팬미팅')}</span>
                <span class="section-indicator" aria-hidden="true">&#8722;</span>
            </button>
            <div id="fanmeeting-body">
                <div class="schedule-copy">${ZoiPopText('일정 편집에서 ‘이벤트 만들기’를 누르고 ‘팬 미팅’을 선택해 주세요.')}</div>
                <button class="concert-button" id="fanmeeting-open" type="button">${ZoiPopText('팬 미팅 열기')}</button>
                <div class="notice" id="fanmeeting-notice" role="status" aria-live="polite"></div>
            </div>
        </section>
        <section class="schedule-card">
            <button class="section-head" type="button" aria-expanded="true" aria-controls="gift-body">
                <span class="section-title">${ZoiPopText('팬 선물 즉시 개봉하기')}</span>
                <span class="section-indicator" aria-hidden="true">&#8722;</span>
            </button>
            <div id="gift-body">
                <div class="schedule-copy">${ZoiPopText('현재 가구에 함께 사는 팀원들의 팬 선물을 열어 각자의 가방에 넣습니다. 일반 선물은 그대로 남습니다.')}</div>
                <button class="concert-button" id="gift-open" type="button">${ZoiPopText('팬 선물 모두 열기')}</button>
                <div class="notice" id="gift-notice" role="status" aria-live="polite"></div>
            </div>
        </section>
        </div>
    `;
    main.querySelectorAll('.section-head').forEach(function (head) {
        var body = main.querySelector('#' + head.getAttribute('aria-controls'));
        head.addEventListener('click', function () {
            var expand = head.getAttribute('aria-expanded') !== 'true';
            head.setAttribute('aria-expanded', String(expand));
            body.style.display = expand ? '' : 'none';
            head.querySelector('.section-indicator').textContent = expand ? '−' : '+';
        });
    });
    var gift = sections.gift.mount(main, api);
    var meeting = main.querySelector('#fanmeeting-open');
    var giftButton = main.querySelector('#gift-open');
    var notice = main.querySelector('#fanmeeting-notice');
    meeting.addEventListener('click', async function () {
        if (gift.busy || meeting.disabled) return;
        meeting.disabled = giftButton.disabled = true;
        try {
            await api.requestIdolAction('fanmeeting', ZoiPopText('일정 편집창'), { closeImmediately: true });
        } finally {
            meeting.disabled = giftButton.disabled = false;
        }
    });
    return {
        get busy() { return gift.busy; },
        refresh: async function (entityId) {
            if (gift.busy) return;
            gift.refresh();
            notice.textContent = '';
            meeting.disabled = giftButton.disabled = true;
            await api.refresh(entityId);
            meeting.disabled = giftButton.disabled = !api.activeTeam;
        }
    };
};
