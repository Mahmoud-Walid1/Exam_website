import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const asModule = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
const academicUrl = asModule(readFileSync(new URL('../js/academic.js', import.meta.url), 'utf8'));
const facetsUrl = asModule(
    readFileSync(new URL('../js/catalog-facets.js', import.meta.url), 'utf8')
        .replace("'./academic.js?v=20261016-types'", JSON.stringify(academicUrl))
);

const {
    getTermCounts,
    facetKeyForExam,
    parseFacetKey,
    buildCatalogFacets,
    changeCatalogFacets,
    getAvailableFacetOptions
} = await import(facetsUrl);

// Key round-trip & normalization
const sample = {
    academicYear: '1448',
    term: 'الفصل الأول',
    grade: 'متوسط',
    gradeLevel: 'الثالث',
    subject: 'علوم',
    examType: 'اختبار مركزي',
    examPeriod: ''
};
const key = facetKeyForExam(sample);
assert.deepEqual(parseFacetKey(key), {
    academicYear: '1448',
    term: 'الفصل الأول',
    grade: 'متوسط',
    gradeLevel: 'الثالث',
    subject: 'علوم',
    examType: 'الاختبار المركزي النهائي',
    examPeriod: ''
});

// Safeguard: never create a partial index when saved.combos is missing
assert.equal(changeCatalogFacets(null, null, sample), null);
assert.equal(changeCatalogFacets({}, null, sample), null);
assert.equal(getAvailableFacetOptions(null, { academicYear: '1448' }), null);

const science = { grade: 'ابتدائي', subject: 'علوم' };
const mixedYears = buildCatalogFacets([
    { ...science, academicYear: '1448', examType: 'اختبار فتري مركزي' },
    { ...science, term: 'الفصل الثاني', examType: 'اختبار مركزي' },
    { ...science, academicYear: '1447', term: 'الفصل الثاني', examType: 'اختبار نهائي' }
]);
assert.deepEqual(getTermCounts(mixedYears, 'الفصل الأول'), { total: 1, final: 0, periodic: 0, centralFinal: 0 });
assert.deepEqual(getTermCounts(mixedYears, 'الفصل الثاني'), { total: 2, final: 1, periodic: 0, centralFinal: 1 });
assert.deepEqual(getTermCounts(mixedYears, 'all'), { total: 3, final: 1, periodic: 0, centralFinal: 1 });
assert.equal(getTermCounts(null, 'الفصل الأول'), null);
const catalog = { ...science, academicYear: 'all', term: 'all' };
assert.deepEqual(getAvailableFacetOptions(mixedYears, catalog).examTypes,
    ['اختبار فتري مركزي', 'الاختبار المركزي النهائي', 'اختبار نهائي']);
assert.deepEqual(getAvailableFacetOptions(mixedYears, { ...catalog, term: 'الفصل الأول' }).examTypes,
    ['اختبار فتري مركزي']);

// Build facets across 1447 (excluded by filter) and 1448
const exams = [
    { academicYear: '1447', term: 'الفصل الأول', grade: 'متوسط', gradeLevel: 'الثالث', subject: 'رياضيات', examType: 'اختبار نهائي', examPeriod: '' },
    { academicYear: '1448', term: 'الفصل الأول', grade: 'متوسط', gradeLevel: 'الثالث', subject: 'علوم', examType: 'اختبار فتري', examPeriod: 'فترة أولى' },
    { academicYear: '1448', term: 'الفصل الأول', grade: 'متوسط', gradeLevel: 'الثالث', subject: 'علوم', examType: 'اختبار مركزي', examPeriod: '' },
    { academicYear: '1448', term: 'الفصل الأول', grade: 'متوسط', gradeLevel: 'الثالث', subject: 'لغتي', examType: 'اختبار قصير', examPeriod: '' }
];

let facets = buildCatalogFacets(exams);
const optionsAll = getAvailableFacetOptions(facets, { academicYear: '1448', term: 'الفصل الأول', grade: 'متوسط', gradeLevel: 'الثالث' });
assert.deepEqual(optionsAll.subjects.sort(), ['علوم', 'لغتي'].sort(), '1447-only subjects must not appear in 1448');
assert.equal(optionsAll.examTypes.includes('اختبار نهائي'), false, 'Empty exam types must not appear');

const scienceOpts = getAvailableFacetOptions(facets, { academicYear: '1448', term: 'الفصل الأول', grade: 'متوسط', gradeLevel: 'الثالث', subject: 'علوم' });
assert.deepEqual(scienceOpts.examTypes.sort(), ['اختبار فتري', 'الاختبار المركزي النهائي'].sort(), 'Legacy central alias must normalize');

const sciencePeriodicOpts = getAvailableFacetOptions(facets, {
    academicYear: '1448', term: 'الفصل الأول', grade: 'متوسط', gradeLevel: 'الثالث', subject: 'علوم', examType: 'اختبار فتري'
});
assert.deepEqual(sciencePeriodicOpts.periods, ['فترة أولى'], 'Only periods with exams should appear');

const scienceCentralOpts = getAvailableFacetOptions(facets, {
    academicYear: '1448', term: 'الفصل الأول', grade: 'متوسط', gradeLevel: 'الثالث', subject: 'علوم', examType: 'الاختبار المركزي النهائي'
});
assert.deepEqual(scienceCentralOpts.periods, [], 'Non-periodic exam types should return empty periods');

// Incremental mutations: add, update (move key), delete (remove zero-count key)
const added = { academicYear: '1448', term: 'الفصل الأول', grade: 'متوسط', gradeLevel: 'الثالث', subject: 'علوم', examType: 'اختبار فتري', examPeriod: 'فترة ثانية' };
facets = changeCatalogFacets(facets, null, added);
assert.deepEqual(
    getAvailableFacetOptions(facets, { academicYear: '1448', term: 'الفصل الأول', grade: 'متوسط', gradeLevel: 'الثالث', subject: 'علوم', examType: 'اختبار فتري' }).periods.sort(),
    ['فترة أولى', 'فترة ثانية'].sort()
);

const updated = { ...added, examPeriod: 'فترة أولى' };
facets = changeCatalogFacets(facets, added, updated);
assert.equal(facets.combos[facetKeyForExam(added)], undefined, 'Zero-count key must be deleted after update');

facets = changeCatalogFacets(facets, updated, null);
facets = changeCatalogFacets(facets, exams[1], null);
assert.equal(facets.combos[facetKeyForExam(exams[1])], undefined, 'Zero-count key must be deleted after removing last exam');

console.log('Catalog facets checks passed: key normalization, unbuilt safeguard, 1448 filtering, cascading options, and mutation deltas.');
