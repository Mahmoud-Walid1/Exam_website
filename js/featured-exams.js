export function catalogFilters(filters, search, defaultTerm) {
    const featured = !search && filters.term === defaultTerm &&
        ['grade', 'gradeLevel', 'subject', 'examType', 'examPeriod'].every(key => filters[key] === 'all');
    return featured ? { ...filters, examType: 'اختبار نهائي', featured: true } : filters;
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
