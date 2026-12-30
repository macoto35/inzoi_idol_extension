window.ZoiPopManageSections.practiceSchedule = {
    html: `
        <section class="schedule-card">
            <button class="section-head" type="button" aria-expanded="true" aria-controls="practice-body">
                <span class="section-title">연습 일정 잡기</span>
                <span class="section-indicator" aria-hidden="true">&#8722;</span>
            </button>
            <div id="practice-body">
                <div class="schedule-copy">일정 편집에서 ‘이벤트 만들기’를 누르고 ‘공연 연습’을 선택해 주세요.</div>
                <button class="concert-button" id="practice-event-button" type="button" disabled>이벤트 생성</button>
                <div class="notice" id="practice-notice" role="status" aria-live="polite"></div>
            </div>
        </section>
    `,
    mount: function (main, requestIdolAction) {
        'use strict';

        var practiceButton = main.querySelector('#practice-event-button');
        practiceButton.addEventListener('click', function () {
            // Release phone input before B1 presses the HUD schedule button.
            requestIdolAction('practice', '일정 편집창', { closeImmediately: true });
        });
        return practiceButton;
    }
};
