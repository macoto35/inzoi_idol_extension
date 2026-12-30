window.ZoiPopManageSections.concert = {
    get html() { return `
        <section class="schedule-card">
            <button class="section-head" type="button" aria-expanded="true" aria-controls="stage-body">
                <span class="section-title">${ZoiPopText('콘서트')}</span>
                <span class="status-chip" id="stage-status">${ZoiPopText('확인 중')}</span>
                <span class="section-indicator" aria-hidden="true">&#8722;</span>
            </button>
            <div id="stage-body">
                <div class="schedule-title" id="schedule-title">${ZoiPopText('콘서트 일정 확인 중')}</div>
                <div class="schedule-copy" id="schedule-copy">${ZoiPopText('현재 조이와 팀 일정을 불러오고 있습니다.')}</div>
                <button class="concert-button" id="concert-button" type="button" disabled>${ZoiPopText('무대 구성 창 열기')}</button>
                <div class="notice" id="stage-notice" role="status" aria-live="polite"></div>
            </div>
        </section>
    `; },
    mount: function (main, requestIdolAction, cli) {
        'use strict';

        var statusEl = main.querySelector('#stage-status');
        var scheduleTitleEl = main.querySelector('#schedule-title');
        var scheduleCopyEl = main.querySelector('#schedule-copy');
        var concertButton = main.querySelector('#concert-button');
        concertButton.addEventListener('click', function () {
            requestIdolAction('stage', ZoiPopText('무대 구성창'), { isOpen: isStageConfigOpen });
        });

        async function isStageConfigOpen() {
            var result = await cli('ui.list_windows');
            var windows = result && result.windows;
            if (!Array.isArray(windows)) throw new Error(ZoiPopText('창 목록을 확인할 수 없습니다.'));
            return windows.some(function (item) {
                return item.ui_type === 'StageConfig' || item.ui_type === 258 ||
                    /^(?:WBP_|UB1|B1)?StageConfig(?:Widget)?(?:_C(?:_\d+)?)?$/i.test(item.window || '');
            });
        }

        return {
            button: concertButton,
            loading: function () {
                statusEl.textContent = ZoiPopText('확인 중');
                scheduleTitleEl.textContent = ZoiPopText('콘서트 일정 확인 중');
                scheduleCopyEl.textContent = '';
            },
            render: function (scheduled) {
                statusEl.textContent = scheduled === true ? ZoiPopText('무대 일정 있음') :
                    scheduled === false ? ZoiPopText('일정 없음') : ZoiPopText('확인 불가');
                scheduleTitleEl.textContent = scheduled ? ZoiPopText('무대 구성 변경') : ZoiPopText('신곡 무대 신청하기');
                scheduleCopyEl.textContent = ZoiPopText('아래 버튼을 누르면 신곡 무대 구성창이 열립니다. 시작 전인 신곡 무대도 같은 창에서 수정할 수 있습니다.');
            },
            error: function () {
                statusEl.textContent = ZoiPopText('확인 불가');
                scheduleTitleEl.textContent = ZoiPopText('현재 조이를 확인해 주세요');
            }
        };
    }
};
