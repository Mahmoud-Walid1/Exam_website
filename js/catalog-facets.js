import { CENTRAL_EXAM_TYPE, getExamYear, getExamPeriod, normalizeExamType } from './academic.js?v=20261016-types';

const SEP = '|';
const cleanPart = value => String(value ?? '').trim().replaceAll(SEP, '/');

export function facetKeyForExam(exam) {
    return [
        getExamYear(exam),
        exam?.term || 'الفصل الأول',
        exam?.grade || '',
        exam?.gradeLevel || '',
        exam?.subject || '',
        normalizeExamType(exam?.examType),
        getExamPeriod(exam || {})
    ].map(cleanPart).join(SEP);
}

export function parseFacetKey(key) {
    const [academicYear = '', term = '', grade = '', gradeLevel = '', subject = '', examType = '', examPeriod = ''] =
        String(key ?? '').split(SEP);
    return { academicYear, term, grade, gradeLevel, subject, examType, examPeriod };
}

export function buildCatalogFacets(exams = []) {
    const combos = {};
    for (const exam of exams) {
        const key = facetKeyForExam(exam);
        combos[key] = (combos[key] || 0) + 1;
    }
    return { version: 1, combos };
}

export function changeCatalogFacets(saved, before, after) {
    if (!saved || typeof saved.combos !== 'object' || saved.combos === null) {
        return null;
    }
    const combos = { ...saved.combos };
    if (before) {
        const beforeKey = facetKeyForExam(before);
        const nextCount = (combos[beforeKey] || 0) - 1;
        if (nextCount <= 0) delete combos[beforeKey];
        else combos[beforeKey] = nextCount;
    }
    if (after) {
        const afterKey = facetKeyForExam(after);
        combos[afterKey] = (combos[afterKey] || 0) + 1;
    }
    return { version: 1, combos };
}

export function getTermCounts(facets, term) {
    if (!facets?.combos) return null;
    const counts = { total: 0, final: 0, periodic: 0, centralFinal: 0 };
    for (const [key, count] of Object.entries(facets.combos)) {
        const row = parseFacetKey(key);
        if ((term !== 'all' && row.term !== term) || !Number.isInteger(count) || count < 1) continue;
        counts.total += count;
        if (row.examType === 'اختبار نهائي') counts.final += count;
        if (row.examType === 'اختبار فتري') counts.periodic += count;
        if (normalizeExamType(row.examType) === CENTRAL_EXAM_TYPE) counts.centralFinal += count;
    }
    return counts;
}

export function getAvailableFacetOptions(facets, filters = {}) {
    if (!facets || typeof facets.combos !== 'object' || facets.combos === null) {
        return null;
    }
    const rows = [];
    for (const [key, count] of Object.entries(facets.combos)) {
        if (Number(count) > 0) rows.push(parseFacetKey(key));
    }

    const baseMatches = rows.filter(row => {
        if (filters.academicYear && filters.academicYear !== 'all' && row.academicYear !== filters.academicYear) return false;
        if (filters.term && filters.term !== 'all' && row.term !== filters.term) return false;
        if (filters.grade && filters.grade !== 'all' && row.grade !== filters.grade) return false;
        if (filters.gradeLevel && filters.gradeLevel !== 'all' && row.gradeLevel !== filters.gradeLevel) return false;
        return true;
    });

    const subjects = [...new Set(baseMatches.map(r => r.subject).filter(Boolean))];
    const subjectMatches = filters.subject && filters.subject !== 'all'
        ? baseMatches.filter(r => [filters.subject].flat().includes(r.subject))
        : baseMatches;

    const examTypes = [...new Set(subjectMatches.map(r => r.examType).filter(Boolean))];
    const normalizedFilterType = filters.examType && filters.examType !== 'all'
        ? normalizeExamType(filters.examType)
        : null;
    const typeMatches = normalizedFilterType
        ? subjectMatches.filter(r => r.examType === normalizedFilterType)
        : subjectMatches;

    const periods = [...new Set(typeMatches.map(r => r.examPeriod).filter(Boolean))];

    return { subjects, examTypes, periods };
}
