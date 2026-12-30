window.mountZoiPopConfirmMessage = function (app) {
    'use strict';

    var pendingAction = null;
    var overlay = document.createElement('div');
    overlay.className = 'confirm-overlay';
    overlay.setAttribute('role', 'alertdialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'confirm-question');
    overlay.innerHTML = `
        <div class="confirm-card">
            <div id="confirm-question"></div>
            <div class="confirm-actions">
                <button class="confirm-button" id="confirm-yes" type="button">${ZoiPopText('예')}</button>
                <button class="confirm-button" id="confirm-no" type="button">${ZoiPopText('아니오')}</button>
            </div>
        </div>
    `;
    app.parentNode.appendChild(overlay);
    var question = overlay.querySelector('#confirm-question');
    var cancel = overlay.querySelector('#confirm-no');

    function setConfirmation(message, onConfirm) {
        pendingAction = onConfirm || null;
        question.textContent = message || '';
        overlay.style.display = pendingAction ? 'flex' : 'none';
        if (pendingAction) {
            app.setAttribute('inert', '');
            if (cancel.focus) cancel.focus();
        } else {
            app.removeAttribute('inert');
        }
    }

    overlay.querySelector('#confirm-yes').addEventListener('click', function () {
        var confirm = pendingAction;
        setConfirmation(null);
        if (confirm) return confirm();
    });
    cancel.addEventListener('click', function () { setConfirmation(null); });

    return {
        setConfirmation: setConfirmation,
        get isOpen() { return !!pendingAction; }
    };
};
