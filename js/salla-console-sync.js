/**
 * Salla DevTools Console Direct Sync Helper
 * Generates a copy-pasteable Console snippet for Salla pages and listens
 * for incoming payloads via window.postMessage.
 */

export function buildSallaConsoleSnippet(adminUrl) {
    const safeAdminUrl = JSON.stringify(adminUrl);
    return `(() => {
  const ADMIN_URL = ${safeAdminUrl};
  const payloadId = Date.now() + '_' + Math.random().toString(36).slice(2, 7);
  const payload = {
    type: 'SALLA_CONSOLE_PAYLOAD',
    payloadId,
    html: document.documentElement.outerHTML,
    baseUrl: location.origin
  };
  const win = window.open(ADMIN_URL, 'exam_admin_import');
  if (!win) {
    console.error('❌ المتصفح منع فتح النافذة المنبثقة. اسمح بالنوافذ المنبثقة (Pop-ups) لهذا الموقع ثم أعد تشغيل الكود.');
    return;
  }
  let acked = false;
  let tries = 0;
  const send = () => {
    if (acked || tries >= 30) return clearInterval(timer);
    tries++;
    try { win.postMessage(payload, '*'); } catch (e) {}
  };
  const onMsg = (e) => {
    if (e.data && e.data.type === 'SALLA_ADMIN_READY') send();
    if (e.data && e.data.type === 'SALLA_IMPORT_ACK' && e.data.payloadId === payloadId) {
      acked = true;
      clearInterval(timer);
      window.removeEventListener('message', onMsg);
      console.log('✅ تم إرسال المنتجات إلى لوحة التحكم بنجاح!');
    }
  };
  window.addEventListener('message', onMsg);
  const timer = setInterval(send, 400);
  send();
  console.log('⏳ جاري إرسال صفحة سلة إلى لوحة التحكم...');
})();`;
}

export function initSallaConsoleReceiver(onPayload) {
    const handledIds = new Set();

    window.addEventListener('message', (event) => {
        const data = event.data;
        if (!data || data.type !== 'SALLA_CONSOLE_PAYLOAD') return;

        if (event.source) {
            try {
                event.source.postMessage({ type: 'SALLA_IMPORT_ACK', payloadId: data.payloadId }, '*');
            } catch (e) { /* ignore cross-origin ack errors */ }
        }

        if (data.payloadId && handledIds.has(data.payloadId)) return;
        if (data.payloadId) handledIds.add(data.payloadId);

        onPayload(data);
    });

    if (window.opener) {
        try {
            window.opener.postMessage({ type: 'SALLA_ADMIN_READY' }, '*');
        } catch (e) { /* ignore */ }
    }
}
