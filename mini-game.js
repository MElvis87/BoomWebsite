(() => {
    'use strict';

    const launcher = document.createElement('button');
    launcher.className = 'boom-game-launcher';
    launcher.type = 'button';
    launcher.setAttribute('aria-label', 'Open Boom Pop mini game');
    launcher.setAttribute('aria-expanded', 'false');
    launcher.setAttribute('aria-controls', 'boom-game');
    launcher.setAttribute('aria-haspopup', 'dialog');
    launcher.title = 'Play Boom Pop';
    // Inline icon keeps the launcher independent of external icon fonts.
    launcher.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 6h10c2 0 3 2 3.5 4l1 7c.3 2-2 3-3.3 1.5L15 15H9l-3.2 3.5C4.5 20 2.2 19 2.5 17l1-7C4 8 5 6 7 6Z"/><path d="M7 9v5M4.5 11.5h5M16 10h.01M18 13h.01"/></svg>';
    document.body.append(launcher);

    let panel;
    let holes;
    let scoreEl;
    let timeEl;
    let bestEl;
    let status;
    let start;
    let best = 0;
    let score = 0;
    let streak = 0;
    let remaining = 30000;
    let deadline = 0;
    let target = -1;
    let lastTarget = -1;
    let nextPop = 0;
    let timer;
    let state = 'ready';

    try { best = Math.max(0, Number(localStorage.getItem('boom-mole-best')) || 0); } catch (_) { /* Storage is optional. */ }

    function clearTarget() {
        if (target !== -1) holes[target].classList.remove('is-up');
        target = -1;
    }

    function saveBest() {
        best = Math.max(best, score);
        bestEl.textContent = best;
        try { localStorage.setItem('boom-mole-best', String(best)); } catch (_) { /* Play works in private mode. */ }
    }

    function pause() {
        if (state !== 'playing') return;
        remaining = Math.max(0, deadline - performance.now());
        clearTimeout(timer);
        clearTarget();
        state = 'paused';
        holes.forEach(hole => { hole.disabled = true; });
        start.disabled = false;
        start.textContent = 'Resume round';
        status.textContent = 'Round paused. Your score is safe.';
        saveBest();
    }

    function tick() {
        if (state !== 'playing') return;
        const now = performance.now();
        remaining = Math.max(0, deadline - now);
        timeEl.textContent = Math.ceil(remaining / 1000) + 's';
        if (!remaining) {
            state = 'finished';
            clearTarget();
            holes.forEach(hole => { hole.disabled = true; });
            saveBest();
            start.disabled = false;
            start.textContent = 'Play again';
            status.textContent = `Nice popping! You scored ${score}. Fancy another round?`;
            return;
        }
        if (now >= nextPop) {
            if (target !== -1) streak = 0;
            clearTarget();
            holes.forEach(hole => hole.classList.remove('is-hit'));
            // Pick another hole without retries or consecutive repeats.
            target = (lastTarget + 1 + Math.floor(Math.random() * 8)) % 9;
            lastTarget = target;
            holes[target].classList.add('is-up');
            // Successful streaks shorten the window and widen timing variation.
            // A miss resets the streak pressure; keep every window playable.
            const pressure = Math.min(streak, 10);
            const variation = 40 + pressure * 8;
            nextPop = now + Math.max(440,
                1050 - score * 12 - pressure * 14 + (Math.random() * 2 - 1) * variation);
        }
        timer = setTimeout(tick, 80);
    }

    function hit(index) {
        if (state !== 'playing') return;
        if (performance.now() >= deadline) { clearTimeout(timer); tick(); return; }
        if (target === -1) return;
        if (index !== target) {
            streak = 0;
            status.textContent = 'Empty hole! Watch for the next mole.';
            return;
        }
        streak += 1;
        score += streak % 5 === 0 ? 3 : 1;
        scoreEl.textContent = score;
        holes[index].classList.add('is-hit');
        clearTarget();
        status.textContent = streak % 5 === 0 ? 'Five in a row! +3 bonus points.' : 'Pop! Keep it going.';
        // Leave time for the hit burst, with a less predictable next appearance.
        nextPop = performance.now() + 180 + Math.random() * Math.max(20, 100 - streak * 8);
    }

    function close() {
        pause();
        panel.hidden = true;
        launcher.setAttribute('aria-expanded', 'false');
        launcher.focus({ preventScroll: true });
    }

    function buildPanel() {
        panel = document.createElement('div');
        panel.id = 'boom-game';
        panel.className = 'boom-game';
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-labelledby', 'boom-game-title');
        panel.setAttribute('aria-describedby', 'boom-game-help');
        panel.innerHTML = `
            <div class="boom-game-header"><h2 id="boom-game-title">Boom Pop</h2><button type="button" class="boom-game-close" aria-label="Close mini game">&times;</button></div>
            <p class="boom-game-help" id="boom-game-help">Tap to pop the moles! Hit five in a row for a bonus.</p>
            <div class="boom-game-stats"><div>Score<strong data-game="score">0</strong></div><div>Time<strong data-game="time">30s</strong></div><div>Best<strong data-game="best">0</strong></div></div>
            <div class="boom-game-board" role="group" aria-label="Mole holes"></div>
            <p class="boom-game-status" role="status" aria-live="polite">Ready for a little fun?</p>
            <button type="button" class="boom-game-start">Start round</button>`;
        document.body.append(panel);
        const board = panel.querySelector('.boom-game-board');
        holes = Array.from({ length: 9 }, (_, index) => {
            const hole = document.createElement('button');
            hole.type = 'button';
            hole.className = 'boom-game-hole';
            hole.disabled = true;
            hole.setAttribute('aria-label', `Whack hole ${index + 1}`);
            hole.innerHTML = '<span class="boom-game-mole" aria-hidden="true"></span><span class="boom-game-burst" aria-hidden="true"></span>';
            hole.addEventListener('click', () => hit(index));
            board.append(hole);
            return hole;
        });
        scoreEl = panel.querySelector('[data-game="score"]');
        timeEl = panel.querySelector('[data-game="time"]');
        bestEl = panel.querySelector('[data-game="best"]');
        bestEl.textContent = best;
        status = panel.querySelector('.boom-game-status');
        start = panel.querySelector('.boom-game-start');
        panel.querySelector('.boom-game-close').addEventListener('click', close);
        start.addEventListener('click', () => {
            if (state === 'playing') return;
            if (state !== 'paused') {
                score = 0;
                streak = 0;
                remaining = 30000;
                scoreEl.textContent = '0';
            }
            holes.forEach(hole => { hole.disabled = false; hole.classList.remove('is-hit'); });
            state = 'playing';
            deadline = performance.now() + remaining;
            nextPop = 0;
            start.disabled = true;
            start.textContent = 'Pop those moles!';
            status.textContent = 'Go! Tap a mole as it pops up.';
            // Move focus off the now-disabled start button for keyboard play.
            holes[4].focus({ preventScroll: true });
            tick();
        });
        panel.addEventListener('keydown', event => {
            if (event.key === 'Escape') { event.stopPropagation(); close(); }
            if (/^[1-9]$/.test(event.key) && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) {
                event.preventDefault();
                hit(Number(event.key) - 1);
            }
        });
    }

    launcher.addEventListener('click', () => {
        if (panel && !panel.hidden) { close(); return; }
        if (!panel) buildPanel();
        panel.hidden = false;
        launcher.setAttribute('aria-expanded', 'true');
        start.focus({ preventScroll: true });
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    window.addEventListener('pagehide', pause);
})();
