export function productKey(value) {
    const raw = String(value ?? '').trim();
    if (!raw) return '';
    try {
        const url = new URL('https://' + raw.replace(/^(?:https?:)?\/\//i, ''));
        const host = url.host.replace(/^www\./, '');
        const path = url.pathname.replace(/\/+$/, '');
        const id = path.match(/\/p[-_/]?(\d+)$/i)?.[1];
        if (id) return host + '/p' + id;
        // Keep distinct non-Salla links distinct, including product query parameters.
        for (const key of [...url.searchParams.keys()]) {
            if (/^(utm_|gclid$|fbclid$)/i.test(key)) url.searchParams.delete(key);
        }
        url.searchParams.sort();
        return host + path + url.search;
    } catch {
        return raw;
    }
}

export function productCounts(exams) {
    const counts = {};
    for (const exam of exams) {
        const key = productKey(exam.url);
        if (key) counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
}

export function changeProductCounts(counts, before, after) {
    const from = productKey(before?.url);
    const to = productKey(after?.url);
    if (from === to) return counts;
    if (to && counts[to]) {
        throw Object.assign(new Error('هذا المنتج مضاف مسبقًا في نفس المتجر.'), { code: 'duplicate-product' });
    }
    const next = { ...counts };
    if (from && next[from] && --next[from] === 0) delete next[from];
    if (to) next[to] = 1;
    return next;
}
