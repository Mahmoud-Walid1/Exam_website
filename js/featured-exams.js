const defaultType = 'اختبار نهائي';

export function resolveFeaturedType(value, types) {
    return value === 'all' || types.includes(value) ? value : defaultType;
}

export function featuredHeading(type) {
    switch (type) {
        case 'all': return 'الاختبارات المتوفرة';
        case 'اختبار نهائي': return 'الاختبارات النهائية';
        case 'الاختبار المركزي النهائي': return 'الاختبارات المركزية النهائية';
        case 'اختبار فتري': return 'الاختبارات الفترية';
        case 'اختبار فتري مركزي': return 'الاختبارات الفترية المركزية';
        case 'اختبار قصير': return 'الاختبارات القصيرة';
        default: return type;
    }
}

export function catalogFilters(filters, search, defaultTerm, featuredType = defaultType) {
    const featured = !search && filters.term === defaultTerm &&
        ['grade', 'gradeLevel', 'subject', 'examType', 'examPeriod'].every(key => filters[key] === 'all');
    return featured ? { ...filters, examType: featuredType, featured: true } : filters;
}

// Shuffle class groups, then take one exam per group per round in its original order.
export function mixGrades(exams, random = Math.random) {
    const groups = new Map();
    for (const exam of exams) {
        const key = JSON.stringify([exam.grade, exam.gradeLevel]);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(exam);
    }
    const queues = [...groups.values()];
    for (let i = queues.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [queues[i], queues[j]] = [queues[j], queues[i]];
    }
    const result = [];
    for (let round = 0; result.length < exams.length; round++) {
        for (const queue of queues) {
            if (round < queue.length) result.push(queue[round]);
        }
    }
    return result;
}
