import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const asModule = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
const academicUrl = asModule(readFileSync(new URL('../js/academic.js', import.meta.url), 'utf8'));
const countsUrl = asModule(readFileSync(new URL('../js/exam-counts.js', import.meta.url), 'utf8').replace("'./academic.js?v=20261016-types'", JSON.stringify(academicUrl)));
const facetsUrl = asModule(readFileSync(new URL('../js/catalog-facets.js', import.meta.url), 'utf8').replace("'./academic.js?v=20261016-types'", JSON.stringify(academicUrl)));
const { changeExamCounts, resolveExamCounts } = await import(countsUrl);
assert.deepEqual(resolveExamCounts(), { periodic: 74, central: 8, centralFinal: 18, total: 217 });
assert.equal(resolveExamCounts({ central: 8 }).central, 8, 'Original periodic-central counts stay separate');
assert.equal(resolveExamCounts({ central: 26, centralCategoryVersion: 2 }).central, 8, 'Merged schema is corrected');
assert.equal(resolveExamCounts({ central: 8, centralCategoryVersion: 3 }).central, 8, 'Correction cannot repeat');
assert.deepEqual(changeExamCounts({ periodic: 10, central: 3, centralFinal: 2, total: 30, centralCategoryVersion: 3 }, null, { examType: 'اختبار فتري' }), { periodic: 11, central: 3, centralFinal: 2, total: 31 });
assert.deepEqual(changeExamCounts({ periodic: 10, central: 3, centralFinal: 2, total: 30, centralCategoryVersion: 3 }, { examType: 'اختبار فتري' }, { examType: 'اختبار فتري مركزي' }), { periodic: 9, central: 4, centralFinal: 2, total: 30 });
assert.deepEqual(changeExamCounts({ periodic: 10, central: 3, centralFinal: 2, total: 30, centralCategoryVersion: 3 }, { examType: 'اختبار فتري مركزي' }, { examType: 'اختبار مركزي' }), { periodic: 10, central: 2, centralFinal: 3, total: 30 });
assert.deepEqual(changeExamCounts({ periodic: 10, central: 3, centralFinal: 2, total: 30, centralCategoryVersion: 3 }, { examType: 'اختبار قصير' }, null), { periodic: 10, central: 3, centralFinal: 2, total: 29 });

// Exercise the actual write functions with an atomic in-memory Firestore adapter.
const adapterUrl = asModule(`
export const state = { records: new Map(), reads: [], countQueries: [], failCommit: false, retry: false, id: 0 };
export const collection = (db, name) => ({ path: name });
export function doc(...args) {
    const path = args.length === 1 ? args[0].path + '/auto-' + (++state.id) : args[1] + '/' + args[2];
    return { path, id: path.split('/').at(-1) };
}
const snapshot = (map, ref) => ({ exists: () => map.has(ref.path), data: () => structuredClone(map.get(ref.path)) });
export async function getDoc(ref) { state.reads.push(ref.path); return snapshot(state.records, ref); }
export async function runTransaction(db, callback) {
    async function attempt(commit) {
        const local = new Map([...state.records].map(([k,v]) => [k, structuredClone(v)]));
        let writing = false;
        await callback({
            get: async ref => { if (writing) throw Error('Read after write'); return snapshot(local, ref); },
            set: (ref, value, opts) => { writing = true; local.set(ref.path, opts?.merge ? { ...local.get(ref.path), ...value } : value); },
            update: (ref, value) => { writing = true; if (!local.has(ref.path)) throw Error('Missing'); local.set(ref.path, { ...local.get(ref.path), ...value }); },
            delete: ref => { writing = true; local.delete(ref.path); }
        });
        if (commit) {
            if (state.failCommit) throw Error('Simulated failed commit');
            state.records = local;
        }
    }
    if (state.retry) { state.retry = false; await attempt(false); }
    await attempt(true);
}
export async function getDocsFromServer(ref) {
    return { docs: [...state.records].filter(([path]) => path.startsWith(ref.path + '/')).map(([, data]) => ({ data: () => data })) };
}
export const getDocs = () => { throw Error('Unexpected collection read'); };
export const where = (field, op, value) => ({ field, op, value });
export const query = (colRef, ...constraints) => ({ collection: colRef.path, constraints });
export async function getCountFromServer(q) {
    state.countQueries.push(q);
    let count = 0;
    const prefix = q.collection + '/';
    for (const [path, data] of state.records.entries()) {
        if (!path.startsWith(prefix)) continue;
        const matches = q.constraints.every(c => c.op === '==' && data[c.field] === c.value);
        if (matches) count++;
    }
    return { data: () => ({ count }) };
}
export const orderBy = () => {};
export const documentId = () => {}; export const limit = () => {}; export const startAfter = () => {};
export const updateDoc = () => {}; export const onSnapshot = () => {};
export const setDoc = async (ref, value, opts) => { state.records.set(ref.path, opts?.merge ? { ...state.records.get(ref.path), ...value } : value); };
export const increment = () => {};
`);
let source = readFileSync(new URL('../js/firebase-data.js', import.meta.url), 'utf8');
const keysUrl = asModule(readFileSync(new URL('../js/product-key.js', import.meta.url), 'utf8'));
source = source.replace("'./product-key.js?v=20261223-id'", JSON.stringify(keysUrl)).replace("'./academic.js?v=20261016-types'", JSON.stringify(academicUrl))
    .replace("'./exam-counts.js?v=20261016-types'", JSON.stringify(countsUrl))
    .replace("'./catalog-facets.js?v=20261220-smart-filters'", JSON.stringify(facetsUrl))
    .replace("'./firebase-config.js'", JSON.stringify(asModule('export const db = {}; export const auth = {};')))
    .replace("'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js'", JSON.stringify(adapterUrl));
globalThis.window = {};
const { addExam, updateExam, deleteExam, getExamCounts, getExamCountsByYear, syncCatalogFacets } = await import(asModule(source));
const { state } = await import(adapterUrl);
assert.deepEqual(await getExamCounts(), { periodic: 74, central: 8, centralFinal: 18, total: 217 });
assert.deepEqual(state.reads, ['settings/examCounts'], 'Counters must read only the saved summary');
state.retry = true;
const id = await addExam({ name: 'test', examType: 'اختبار فتري' });
assert.equal(state.records.has('settings/catalogFacets'), false, 'Mutations must not create a partial catalogFacets document before initialization');
assert.deepEqual(await getExamCounts(), { periodic: 75, central: 8, centralFinal: 18, total: 218 }, 'Transaction retries cannot double increment');
await updateExam(id, { name: 'renamed' });
assert.deepEqual(await getExamCounts(), { periodic: 75, central: 8, centralFinal: 18, total: 218 });
await updateExam(id, { examType: 'اختبار فتري مركزي' });
assert.deepEqual(await getExamCounts(), { periodic: 74, central: 9, centralFinal: 18, total: 218 });
state.failCommit = true;
const originalError = console.error;
console.error = () => {};
try { await assert.rejects(deleteExam(id), /Simulated failed commit/); }
finally { console.error = originalError; }
assert.equal(state.records.has('exams/' + id), true, 'Failed commit must preserve the exam');
assert.deepEqual(await getExamCounts(), { periodic: 74, central: 9, centralFinal: 18, total: 218 });
state.failCommit = false;
await deleteExam(id);
await deleteExam(id);
assert.deepEqual(await getExamCounts(), { periodic: 74, central: 8, centralFinal: 18, total: 217 }, 'Repeated deletion must not double decrement');
await addExam({ examType: 'اختبار قصير' });
assert.deepEqual(await getExamCounts(), { periodic: 74, central: 8, centralFinal: 18, total: 218 });
state.records.set('settings/examCounts', { periodic: 74, central: 8, total: 217 });
state.records.set('exams/legacy', { examType: 'اختبار مركزي' });
await updateExam('legacy', { examType: 'الاختبار المركزي النهائي' });
assert.deepEqual(await getExamCounts(), { periodic: 74, central: 8, centralFinal: 18, total: 217 }, 'Renaming a legacy central exam must not count it again');
assert.equal(state.records.get('settings/examCounts').centralCategoryVersion, 3);
await updateExam('legacy', { name: 'renamed again' });
assert.deepEqual(await getExamCounts(), { periodic: 74, central: 8, centralFinal: 18, total: 217 }, 'The legacy adjustment must not repeat');
delete globalThis.window;
console.log('Saved counter checks passed: summary-only reads, add, retry, edit, type transfer, atomic failure and repeated delete.');

// Verify year-scoped server count aggregations without invoking getDocs.
state.records.clear();
state.countQueries.length = 0;
state.records.set('exams/legacy-1', { examType: 'اختبار فتري' });
state.records.set('exams/y1447-1', { academicYear: '1447', examType: 'اختبار فتري' });
state.records.set('exams/y1448-str-periodic', { academicYear: '1448', examType: 'اختبار فتري' });
state.records.set('exams/y1448-num-periodic', { academicYear: 1448, examType: 'اختبار فتري' });
state.records.set('exams/y1448-central-periodic', { academicYear: '1448', examType: 'اختبار فتري مركزي' });
state.records.set('exams/y1448-central-legacy', { academicYear: '1448', examType: 'اختبار مركزي' });
state.records.set('exams/y1448-central-final', { academicYear: 1448, examType: 'الاختبار المركزي النهائي' });
state.records.set('exams/y1448-quiz', { academicYear: '1448', examType: 'اختبار قصير' });

assert.deepEqual(
    await getExamCountsByYear('1448'),
    { total: 6, periodic: 2, central: 1, centralFinal: 2 },
    'Year-scoped counts must include only 1448 exams (both string and numeric) and exclude 1447/legacy'
);
assert.ok(state.countQueries.length > 0, 'Year-scoped counts must use getCountFromServer');
assert.ok(
    state.countQueries.every(q => q.constraints.every(c => c.op === '==')),
    'All count queries must use equality-only filters'
);

state.countQueries.length = 0;
assert.deepEqual(
    await getExamCountsByYear('1449'),
    { total: 0, periodic: 0, central: 0, centralFinal: 0 },
    'Empty academic year must short-circuit cleanly with zeros'
);
assert.equal(state.countQueries.length, 2, 'Empty year should only run the two total count checks');
console.log('Year-scoped counter checks passed: equality-only aggregation, mixed string/number years, and empty-year short-circuit.');

// Verify atomic catalogFacets maintenance once initialized via syncCatalogFacets.
const { facetKeyForExam } = await import(facetsUrl);
state.records.clear();
const seeded = { academicYear: '1448', term: 'الفصل الأول', grade: 'متوسط', gradeLevel: 'الثالث', subject: 'علوم', examType: 'اختبار فتري', examPeriod: 'فترة أولى' };
await syncCatalogFacets([seeded]);
assert.equal(state.records.get('settings/catalogFacets').combos[facetKeyForExam(seeded)], 1);

const newExam = { academicYear: '1448', term: 'الفصل الأول', grade: 'متوسط', gradeLevel: 'الثالث', subject: 'علوم', examType: 'اختبار فتري', examPeriod: 'فترة ثانية' };
const newExamId = await addExam(newExam);
assert.equal(state.records.get('settings/catalogFacets').combos[facetKeyForExam(newExam)], 1, 'addExam must increment catalogFacets atomically');

const movedExam = { ...newExam, subject: 'رياضيات' };
await updateExam(newExamId, { subject: 'رياضيات' });
assert.equal(state.records.get('settings/catalogFacets').combos[facetKeyForExam(newExam)], undefined, 'updateExam must remove old zero-count key');
assert.equal(state.records.get('settings/catalogFacets').combos[facetKeyForExam(movedExam)], 1, 'updateExam must increment new key');

await deleteExam(newExamId);
assert.equal(state.records.get('settings/catalogFacets').combos[facetKeyForExam(movedExam)], undefined, 'deleteExam must remove deleted zero-count key');
assert.equal(state.records.get('settings/catalogFacets').combos[facetKeyForExam(seeded)], 1, 'Existing facet counts must remain intact');
console.log('Transactional catalogFacets checks passed: safe skip before init, sync, add, update, and delete.');

const { productKey } = await import(keysUrl);
const oldUrl = 'https://sabir511.com/old/p123';
const renamedUrl = 'http://www.sabir511.com/new/p123/?utm_source=test#top';
assert.equal(productKey(oldUrl), productKey(renamedUrl));
assert.equal(productKey(oldUrl), productKey('https://sabir511.com/p/123'));
assert.notEqual(productKey(oldUrl), productKey('https://other.example/p123'));
assert.notEqual(productKey(oldUrl), productKey('https://sabir511.com/p1234'));
state.records.set('exams/old1', { url: oldUrl });
state.records.set('exams/old2', { url: renamedUrl });
const duplicate = { code: 'duplicate-product' };
console.error = () => {};
try {
    const before = structuredClone(state.records);
    await assert.rejects(addExam({ url: renamedUrl }), duplicate);
    assert.deepEqual(state.records, before);
    state.retry = true;
    const second = await addExam({ name: 'same', url: 'https://sabir511.com/p456' });
    await updateExam('old1', { url: renamedUrl });
    await assert.rejects(updateExam(second, { url: oldUrl }), duplicate);
    await deleteExam('old1');
    await assert.rejects(addExam({ url: oldUrl }), duplicate);
    await deleteExam('old2');
    const first = await addExam({ name: 'same', url: oldUrl });
    await assert.rejects(addExam({ name: 'different', url: renamedUrl }), duplicate);
    state.failCommit = true;
    await assert.rejects(updateExam(first, { url: 'https://sabir511.com/p789' }), /Simulated/);
    state.failCommit = false;
    await assert.rejects(addExam({ url: oldUrl }), duplicate);
    await updateExam(first, { url: 'https://sabir511.com/p789' });
    await addExam({ url: oldUrl });
    await assert.rejects(addExam({ url: 'https://sabir511.com/other/p789' }), duplicate);
} finally { console.error = originalError; }
console.log('Product ID checks passed for legacy duplicates, retries, changes and deletes.');
