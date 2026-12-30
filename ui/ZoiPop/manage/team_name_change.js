window.ZoiPopManageSections.teamNameChange = {
    get html() { return `
        <section class="schedule-card">
            <button class="section-head" type="button" aria-expanded="true" aria-controls="rename-body">
                <span class="section-title">${ZoiPopText('팀 이름 변경')}</span>
                <span class="section-indicator" aria-hidden="true">&#8722;</span>
            </button>
            <div id="rename-body">
                <button class="concert-button" id="rename-button" type="button" disabled>${ZoiPopText('변경 하기')}</button>
                <div class="notice" id="rename-notice" role="status" aria-live="polite"></div>
            </div>
        </section>
    `; },
    mount: function (main, requestIdolAction) {
        'use strict';

        var renameButton = main.querySelector('#rename-button');
        renameButton.addEventListener('click', function () { requestIdolAction('rename', ZoiPopText('팀 이름 변경창')); });
        return renameButton;
    }
};
