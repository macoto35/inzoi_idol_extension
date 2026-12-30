window.mountZoiPopLoading = function (content) {
    'use strict';

    var overlay = document.createElement('div');
    overlay.className = 'loading-overlay';
    overlay.setAttribute('role', 'status');
    overlay.innerHTML = '<div class="loading-spinner" aria-hidden="true"></div><div>Please wait...</div>';
    content.parentNode.appendChild(overlay);

    // Cohtml can synthesize clicks even when inert is unsupported.
    var busy = false;
    function blockInput(event) {
        if (!busy) return;
        event.preventDefault();
        event.stopPropagation();
    }
    content.addEventListener('click', blockInput, true);
    content.addEventListener('keydown', blockInput, true);

    return function setLoading(value) {
        busy = value;
        overlay.style.display = busy ? 'flex' : 'none';
        content.setAttribute('aria-busy', String(busy));
        if (busy) content.setAttribute('inert', '');
        else content.removeAttribute('inert');
    };
};
