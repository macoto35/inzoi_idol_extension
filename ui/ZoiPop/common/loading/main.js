window.mountZoiPopLoading = function (content) {
    'use strict';

    var overlay = document.createElement('div');
    overlay.className = 'loading-overlay';
    overlay.innerHTML = '<div class="loading-spinner" aria-hidden="true"></div><div role="status"></div>';
    content.parentNode.appendChild(overlay);
    var status = overlay.querySelector('[role="status"]');
    var action, details;

    function cancelLoading() {
        if (busy && details) details.cancel();
    }

    // Cohtml can synthesize clicks even when inert is unsupported.
    var busy = false;
    function blockInput(event) {
        if (!busy) return;
        event.preventDefault();
        event.stopPropagation();
    }
    content.addEventListener('click', blockInput, true);
    content.addEventListener('keydown', blockInput, true);

    return function setLoading(value, nextDetails) {
        busy = value;
        details = busy ? nextDetails : null;
        status.textContent = details ? details.message : 'Please wait...';
        if (details && details.cancel && details.cancelLabel) {
            if (!action) {
                action = document.createElement('button');
                action.type = 'button';
                action.className = 'loading-action';
                action.textContent = details.cancelLabel;
                action.addEventListener('click', cancelLoading);
                overlay.appendChild(action);
            } else if (action.textContent !== details.cancelLabel) {
                action.textContent = details.cancelLabel;
            }
        } else if (action) {
            overlay.removeChild(action);
            action = null;
        }
        overlay.style.display = busy ? 'flex' : 'none';
        content.setAttribute('aria-busy', String(busy));
        if (busy) content.setAttribute('inert', '');
        else content.removeAttribute('inert');
    };
};
