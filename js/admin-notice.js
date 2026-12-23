let dismissTimer;

export function notify(message, kind = 'error') {
    const notice = document.getElementById('adminNotice');
    const success = kind === 'success';
    const close = () => {
        clearTimeout(dismissTimer);
        if (notice.hidePopover && notice.matches(':popover-open')) notice.hidePopover();
        notice.hidden = true;
    };
    const schedule = () => {
        clearTimeout(dismissTimer);
        if (!notice.matches(':hover, :focus-within')) {
            dismissTimer = setTimeout(close, success ? 3600 : 8500);
        }
    };
    clearTimeout(dismissTimer);
    notice.dataset.kind = kind;
    notice.setAttribute('role', success ? 'status' : 'alert');
    notice.hidden = false;
    if (notice.showPopover && !notice.matches(':popover-open')) notice.showPopover();
    notice.querySelector('p').textContent = message;
    notice.querySelector('button').onclick = close;
    notice.onmouseenter = notice.onfocusin = () => clearTimeout(dismissTimer);
    notice.onmouseleave = schedule;
    notice.onfocusout = () => queueMicrotask(schedule);
    notice.onkeydown = event => { if (event.key === 'Escape') close(); };
    schedule();
}
