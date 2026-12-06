(() => {
    'use strict';
    // Preserve native POST navigation so FormSubmit can run its CAPTCHA and
    // email activation flow. No fetch, storage, or client-side success claims.
    const pending = new Map();
    function restore(form) {
        const state = pending.get(form);
        if (!state) return;
        clearTimeout(state.timer);
        state.button.textContent = state.label;
        state.button.disabled = false;
        form.removeAttribute('aria-busy');
        pending.delete(form);
    }

    document.querySelectorAll('form[action="https://formsubmit.co/info@boomistudio.com"]').forEach(form => {
        form.addEventListener('submit', event => {
            if (event.defaultPrevented) return;
            if (pending.has(form)) {
                event.preventDefault();
                return;
            }
            const button = form.querySelector('button[type="submit"]');
            if (!button) return;
            const state = { button, label: button.textContent };
            pending.set(form, state);
            button.textContent = 'Continuing to verification…';
            button.disabled = true;
            form.setAttribute('aria-busy', 'true');
            // Recover if navigation fails; leave all entered fields intact.
            state.timer = setTimeout(() => restore(form), 15000);
        });
    });

    window.addEventListener('pagehide', () => {
        for (const state of pending.values()) clearTimeout(state.timer);
    });
    // Browsers can restore disabled controls from their back/forward cache.
    window.addEventListener('pageshow', () => {
        for (const form of pending.keys()) restore(form);
    });
})();
