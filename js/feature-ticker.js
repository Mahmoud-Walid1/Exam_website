const AUTO_SPEED = 40;
const RELEASE_DELAY = 160;

export function mountFeatureTicker(track) {
    const viewport = track.parentElement;
    const cards = Array.from(track.children);
    if (!viewport || !cards.length) return;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let repeats = 0;
    let period = 0;
    let position = 0;
    let programmaticOffset = 0;
    let resumeAt = 0;
    let touching = false;
    let drag = null;
    let lastFrame = null;

    function wrap(offset) {
        return period + ((offset % period) + period) % period;
    }

    function setScroll(offset) {
        position = offset;
        viewport.scrollLeft = Math.round(offset);
        programmaticOffset = viewport.scrollLeft;
    }

    function layout() {
        const unit = cards.length * (track.firstElementChild.getBoundingClientRect().width +
            parseFloat(getComputedStyle(track).columnGap));
        if (!unit || !viewport.clientWidth) return;

        const copies = Math.max(1, Math.ceil((viewport.clientWidth + unit) / unit));
        const nextPeriod = copies * unit;
        if (nextPeriod === period && copies === repeats) return;
        const phase = period ? ((viewport.scrollLeft % period) + period) % unit : 0;
        period = nextPeriod;

        if (copies !== repeats) {
            repeats = copies;
            const entries = [];
            const cycleCards = repeats * cards.length;
            for (let index = 0; index < cycleCards * 3; index++) {
                const card = cards[index % cards.length].cloneNode(true);
                if (index < cycleCards || index >= cycleCards + cards.length) {
                    card.setAttribute('aria-hidden', 'true');
                }
                entries.push(card);
            }
            track.replaceChildren(...entries);
        }

        setScroll(period + phase);
    }

    viewport.addEventListener('touchstart', () => { touching = true; }, { passive: true });
    function finishTouch(event) {
        touching = event.touches.length > 0;
        resumeAt = performance.now() + RELEASE_DELAY;
    }
    viewport.addEventListener('touchend', finishTouch, { passive: true });
    viewport.addEventListener('touchcancel', finishTouch, { passive: true });

    viewport.addEventListener('pointerdown', event => {
        if (event.pointerType === 'touch' || event.button !== 0 || !period) return;
        drag = { id: event.pointerId, x: event.clientX };
        viewport.setPointerCapture(event.pointerId);
        viewport.dataset.dragging = 'true';
    });
    viewport.addEventListener('pointermove', event => {
        if (drag?.id !== event.pointerId) return;
        setScroll(wrap(position + drag.x - event.clientX));
        drag.x = event.clientX;
    });
    viewport.addEventListener('lostpointercapture', event => {
        if (drag?.id !== event.pointerId) return;
        drag = null;
        delete viewport.dataset.dragging;
    });

    function frame(now) {
        const elapsed = lastFrame === null ? 0 : Math.min(now - lastFrame, 48);
        lastFrame = now;
        if (viewport.scrollLeft !== programmaticOffset) {
            position = viewport.scrollLeft;
            programmaticOffset = position;
            resumeAt = now + RELEASE_DELAY;
        }
        if (period && !motion.matches && !touching && !drag && now >= resumeAt) {
            setScroll(wrap(position + AUTO_SPEED * elapsed / 1000));
        }
        requestAnimationFrame(frame);
    }

    const resize = new ResizeObserver(layout);
    resize.observe(viewport);
    layout();
    requestAnimationFrame(frame);
}
