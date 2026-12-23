import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../js/featured-exams.js', import.meta.url));
const { catalogFilters, mixGrades } = await import('data:text/javascript;base64,' + source.toString('base64'));
const term = 'الفصل الأول';
const base = {term, grade:'all', gradeLevel:'all', subject:'all', examType:'all', examPeriod:'all'};
assert.equal(catalogFilters(base, '', term).examType, 'اختبار نهائي');
assert.equal(catalogFilters(base, 'علوم', term).examType, 'all');
for (const key of Object.keys(base)) {
    const filters = {...base, [key]: 'selected'};
    assert.equal(catalogFilters(filters, '', term), filters);
}
const exams = ['ابتدائي','ابتدائي','متوسط','ثانوي','متوسط'].map((grade,id)=>({grade, gradeLevel:'الأول', id}));
assert.deepEqual(mixGrades(exams,()=>0).map(e=>e.id), [2,3,0,4,1]);
assert.deepEqual(mixGrades(exams,()=>0.99).map(e=>e.id), [0,2,3,1,4]);
assert.deepEqual(mixGrades([]), []);
console.log('Default finals and grade rotation passed');
