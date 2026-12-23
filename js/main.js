import { CURRENT_EXAM_TYPES, resolveAcademicSettings, getExamYear, getExamPeriod, matchesExamFilters } from './academic.js?v=20261223-subjects';
import { catalogFilters, mixGrades, resolveFeaturedType, featuredHeading } from './featured-exams.js?v=20261223-featured';
import { ExamPager } from './exam-pager.js?v=20261016-types';
import { enhanceSelect } from './select-menu.js?v=20261223-subjects';
import { mountFeatureTicker } from './feature-ticker.js?v=20261202-ticker';
import { getAvailableFacetOptions, getTermCounts } from './catalog-facets.js?v=20261223-subjects';
// ========================================
// Main Page JavaScript - Firebase Version
// ========================================

import { DEFAULT_SUBJECTS, getSubjects, getExamsPage, getCatalogFacets, getTickerItems, GRADE_LEVELS, getExamTypes, getGeneralSettings, incrementVisits } from './firebase-data.js?v=20261223-subjects';

let allExams = [];
let catalogFacets = null;
let catalogPager;
let catalogKey = '';
let academicSettings = resolveAcademicSettings();
const catalogYear = 'all';
let currentTerm = academicSettings.activeTerm;
let featuredExamType;
let currentGrade = 'all';
let currentGradeLevel = 'all';
let currentSubject = 'all';
let currentExamType = 'all';
let currentExamPeriod = 'all';
let currentSearchQuery = '';

// ========================================
// English → Arabic Keyboard Layout Mapping
// ========================================
const EN_TO_AR_MAP = {
    'q': 'ض', 'w': 'ص', 'e': 'ث', 'r': 'ق', 't': 'ف', 'y': 'غ',
    'u': 'ع', 'i': 'ه', 'o': 'خ', 'p': 'ح', '[': 'ج', ']': 'د',
    'a': 'ش', 's': 'س', 'd': 'ي', 'f': 'ب', 'g': 'ل', 'h': 'ا',
    'j': 'ت', 'k': 'ن', 'l': 'م', ';': 'ك', "'": 'ط',
    'z': 'ئ', 'x': 'ء', 'c': 'ؤ', 'v': 'ر', 'b': 'لا', 'n': 'ى',
    'm': 'ة', ',': 'و', '.': 'ز', '/': 'ظ', '`': 'ذ',
    '~': 'ّ', '1': '١', '2': '٢', '3': '٣', '4': '٤', '5': '٥',
    '6': '٦', '7': '٧', '8': '٨', '9': '٩', '0': '٠'
};

function convertEnglishToArabic(text) {
    if (!text) return '';
    return text.split('').map(ch => EN_TO_AR_MAP[ch.toLowerCase()] || ch).join('');
}

function isEnglishText(text) {
    const englishCount = (text.match(/[a-zA-Z]/g) || []).length;
    return englishCount > text.length * 0.5;
}

// ========================================
// Arabic Synonyms & Abbreviations Dictionary
// ========================================
const ARABIC_SYNONYMS = {
    // Subject abbreviations & variations
    'رياضه': ['رياضيات'],
    'رياضة': ['رياضيات'],
    'رياضي': ['رياضيات'],
    'حساب': ['رياضيات'],
    'عربي': ['لغة عربية', 'عربية'],
    'انجليزي': ['لغة إنجليزية', 'إنجليزية', 'انجليزية'],
    'انقليزي': ['لغة إنجليزية', 'إنجليزية', 'انجليزية'],
    'انكليزي': ['لغة إنجليزية', 'إنجليزية', 'انجليزية'],
    'لغه': ['لغة'],
    'علم': ['علوم'],
    'فيزيا': ['فيزياء'],
    'فيزيه': ['فيزياء'],
    'كيميا': ['كيمياء'],
    'كيميه': ['كيمياء'],
    'احياء': ['أحياء'],
    'احيا': ['أحياء'],
    'دراسات': ['دراسات اجتماعية', 'دراسات إسلامية'],
    'اجتماعي': ['دراسات اجتماعية', 'اجتماعية'],
    'اجتماعيه': ['دراسات اجتماعية', 'اجتماعية'],
    'اسلامي': ['دراسات إسلامية', 'إسلامية'],
    'اسلاميه': ['دراسات إسلامية', 'إسلامية'],
    'تربيه': ['تربية'],
    // Grade abbreviations
    'ابتدائي': ['ابتدائي'],
    'ابتدائيه': ['ابتدائي'],
    'متوسط': ['متوسط'],
    'متوسطه': ['متوسط'],
    'ثانوي': ['ثانوي'],
    'ثانويه': ['ثانوي'],
    // Exam type abbreviations
    'نهائي': ['اختبار نهائي', 'نهائي'],
    'فتري': ['اختبار فتري', 'فتري'],
    'فترى': ['اختبار فتري', 'فتري'],
    'شهري': ['اختبار شهري', 'شهري'],
    'تجريبي': ['اختبار تجريبي', 'تجريبي'],
    'محاكي': ['محاكي'],
    'مراجعه': ['مراجعة'],
    'مراجعة': ['مراجعة'],
    'نموذج': ['نموذج'],
    'اجابه': ['إجابة', 'اجابة'],
    'اجابة': ['إجابة', 'اجابة'],
    // Numbers
    'اول': ['الأول'],
    'تاني': ['الثاني'],
    'ثاني': ['الثاني'],
    'ثالث': ['الثالث'],
    'رابع': ['الرابع'],
    'خامس': ['الخامس'],
    'سادس': ['السادس'],
};

function expandSynonyms(word) {
    const normalized = normalizeText(word);
    const expansions = [normalized];
    
    // Check direct synonym match
    for (const [key, values] of Object.entries(ARABIC_SYNONYMS)) {
        const normalizedKey = normalizeText(key);
        if (normalizedKey === normalized) {
            values.forEach(v => expansions.push(normalizeText(v)));
        }
    }
    
    return [...new Set(expansions)];
}

// Smart Arabic Normalization for Search
function normalizeText(text) {
    if (!text) return '';
    return text.toString()
        .replace(/[أإآ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .replace(/[\u064B-\u065F]/g, '') // remove tashkeel
        .toLowerCase();
}

// Smart query preprocessor: handles English keyboard + synonyms
function preprocessQuery(rawQuery) {
    if (!rawQuery) return '';
    
    // If user typed English letters, convert to Arabic keyboard layout
    if (isEnglishText(rawQuery)) {
        const converted = convertEnglishToArabic(rawQuery);
        return normalizeText(converted);
    }
    
    return normalizeText(rawQuery);
}

let allSubjects = DEFAULT_SUBJECTS;
let allExamTypes = [];

// Advanced Arabic NLP Fuzzy Match for Typos
function levenshteinDistance(a, b) {
    if (a.length === 0) return b.length;
    if (b.length === 0) return a.length;
    const matrix = [];
    for (let i = 0; i <= b.length; i++) matrix[i] = [i];
    for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
    for (let i = 1; i <= b.length; i++) {
        for (let j = 1; j <= a.length; j++) {
            if (b.charAt(i - 1) === a.charAt(j - 1)) {
                matrix[i][j] = matrix[i - 1][j - 1];
            } else {
                matrix[i][j] = Math.min(
                    matrix[i - 1][j - 1] + 1,
                    Math.min(matrix[i][j - 1] + 1, matrix[i - 1][j] + 1)
                );
            }
        }
    }
    return matrix[b.length][a.length];
}

function fuzzyMatchWord(word, text) {
    // 1. Direct match
    if (text.includes(word)) return true;
    
    // 2. Prefix match (e.g. "رياض" matches "رياضيات")
    const wordsInText = text.split(/\s+/);
    for (let tWord of wordsInText) {
        if (tWord.startsWith(word) && word.length >= 2) return true;
        let stripped = tWord.startsWith('ال') ? tWord.slice(2) : tWord;
        if (stripped.startsWith(word) && word.length >= 2) return true;
    }

    // 3. Synonym expansion
    const synonyms = expandSynonyms(word);
    for (const syn of synonyms) {
        if (syn !== word && text.includes(syn)) return true;
        // Also check prefix of synonyms
        for (let tWord of wordsInText) {
            let stripped = tWord.startsWith('ال') ? tWord.slice(2) : tWord;
            if (stripped.startsWith(syn) && syn.length >= 2) return true;
            if (tWord.startsWith(syn) && syn.length >= 2) return true;
        }
    }

    if (word.length <= 2) return false;

    // 4. Common Arabic typo regex mapping
    let regexPattern = word.split('').map(char => {
        if (char === 'ت' || char === 'ث') return '[تث]';
        if (char === 'ز' || char === 'ذ' || char === 'ظ' || char === 'ض') return '[ذزظض]';
        if (char === 'س' || char === 'ص') return '[سص]';
        if (char === 'ق' || char === 'ك') return '[قك]';
        if (char === 'ط' || char === 'ت') return '[طت]';
        if (char === 'د' || char === 'ذ') return '[دذ]';
        if (char === 'ه' || char === 'ح') return '[هح]';
        return char;
    }).join('');
    
    try {
        if (new RegExp(regexPattern).test(text)) return true;
    } catch(e) {}

    // 5. Fallback to Levenshtein distance matching per word
    const maxTypos = word.length <= 4 ? 1 : 2;
    
    for (let tWord of wordsInText) {
        // Strip "ال" for fair distance comparison
        let strippedTWord = tWord.startsWith('ال') ? tWord.slice(2) : tWord;
        let strippedWord = word.startsWith('ال') ? word.slice(2) : word;
        
        if (strippedWord === strippedTWord && strippedWord.length > 0) return true;
        
        if (Math.abs(strippedTWord.length - strippedWord.length) <= 2) {
            if (levenshteinDistance(strippedWord, strippedTWord) <= maxTypos) return true;
        }
        
        if (Math.abs(tWord.length - word.length) <= 2) {
            if (levenshteinDistance(word, tWord) <= maxTypos) return true;
        }
    }
}

// Map subject name to matching local icon path
function getSubjectIcon(subjectName) {
    if (!subjectName) return 'icons/default.png';
    const name = subjectName.trim().toLowerCase();
    if (name.includes('رياض') || name.includes('حساب')) return 'icons/math.png';
    if (name.includes('عرب') || name.includes('لغتي')) return 'icons/arabic.png';
    if (name.includes('علم') || name.includes('سائنس')) return 'icons/science.png';
    if (name.includes('إنجليز') || name.includes('انجليز')) return 'icons/english.png';
    if (name.includes('اجتماع') || name.includes('جغراف') || name.includes('تاريخ')) return 'icons/social_studies.png';
    if (name.includes('إسلام') || name.includes('اسلام') || name.includes('قرآن') || name.includes('توحيد') || name.includes('فقه') || name.includes('حديث') || name.includes('تفسير') || name.includes('سيرة') || name.includes('تجويد')) return 'icons/islamic_studies.png';
    if (name.includes('فيزيا')) return 'icons/Physics.png';
    if (name.includes('كيميا')) return 'icons/chemistry.png';
    if (name.includes('أحياء') || name.includes('احياء')) return 'icons/احياء.png';
    return 'icons/default.png';
}

// Map subject name to modern background gradients
function getSubjectGradient(subjectName) {
    if (!subjectName) return 'linear-gradient(135deg, #1e3a5f 0%, #0f172a 100%)';
    const name = subjectName.trim().toLowerCase();
    if (name.includes('رياض') || name.includes('حساب')) return 'linear-gradient(135deg, #4f46e5 0%, #2563eb 100%)'; // Indigo-blue
    if (name.includes('عرب') || name.includes('لغتي')) return 'linear-gradient(135deg, #0d9488 0%, #115e59 100%)'; // Teal
    if (name.includes('علم') || name.includes('سائنس')) return 'linear-gradient(135deg, #059669 0%, #047857 100%)'; // Emerald
    if (name.includes('إنجليز') || name.includes('انجليز')) return 'linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)'; // Violet-indigo
    if (name.includes('اجتماع') || name.includes('جغراف') || name.includes('تاريخ')) return 'linear-gradient(135deg, #ea580c 0%, #ca8a04 100%)'; // Orange-yellow
    if (name.includes('إسلام') || name.includes('اسلام') || name.includes('قرآن') || name.includes('توحيد') || name.includes('فقه') || name.includes('حديث') || name.includes('تفسير') || name.includes('سيرة') || name.includes('تجويد')) return 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)'; // Green
    if (name.includes('فيزيا')) return 'linear-gradient(135deg, #2563eb 0%, #06b6d4 100%)'; // Blue-cyan
    if (name.includes('كيميا')) return 'linear-gradient(135deg, #db2777 0%, #7c3aed 100%)'; // Pink-purple
    if (name.includes('أحياء') || name.includes('احياء')) return 'linear-gradient(135deg, #84cc16 0%, #22c55e 100%)'; // Lime-green
    return 'linear-gradient(135deg, #475569 0%, #1e293b 100%)'; // Slate
}


// Helper to animate visitor count and stats numbers
function animateNumber(element, targetValue) {
    if (!element) return;
    let start = 0;
    const duration = 1500; // 1.5 seconds for a smooth count-up
    const startTime = performance.now();
    
    function update(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // Ease out quad
        const easeProgress = progress * (2 - progress);
        const currentValue = Math.floor(easeProgress * targetValue);
        
        element.textContent = currentValue.toLocaleString();
        
        if (progress < 1) {
            requestAnimationFrame(update);
        } else {
            element.textContent = targetValue.toLocaleString();
        }
    }
    
    requestAnimationFrame(update);
}

function finishStatLoading(element, value) {
    if (!element) return;
    element.classList.remove('skeleton-number');
    element.setAttribute('aria-busy', 'false');
    element.removeAttribute('aria-label');
    if (value === null) element.textContent = '—';
    else animateNumber(element, value);
}

// Library totals stay independent of pagination, search and filters.
async function loadExamStats(facetsPromise) {
    const finalEl = document.getElementById('statFinalExamsCount');
    const centralEl = document.getElementById('statCentralExamsCount');
    const periodicEl = document.getElementById('statPeriodicExamsCount');
    try {
        const counts = getTermCounts(await facetsPromise, academicSettings.showSecondTerm ? 'all' : 'الفصل الأول');
        if (!counts) throw new Error('Missing catalog facets');
        finishStatLoading(finalEl, counts.final);
        finishStatLoading(centralEl, counts.centralFinal);
        finishStatLoading(periodicEl, counts.periodic);
    } catch (error) {
        console.error('Error loading exam totals:', error);
        finishStatLoading(finalEl, null);
        finishStatLoading(centralEl, null);
        finishStatLoading(periodicEl, null);
    }
}

// Initialize the page
document.addEventListener('DOMContentLoaded', async () => {
    setupFilters();
    setupCatalogControls();
    setupQuickViewModal();
    const facetsPromise = getCatalogFacets(catalogYear);
    const optionsPromise = Promise.all([getSubjects(), getExamTypes(), facetsPromise]);
    loadVisits();
    try {
        const settings = await getGeneralSettings();
        academicSettings = resolveAcademicSettings(settings);
        featuredExamType = settings.featuredExamType;
        currentTerm = academicSettings.showSecondTerm ? 'all' : academicSettings.activeTerm;
        updateTermTabs();
    } catch(e) { console.error('Error loading default setting', e); }

    loadExamStats(facetsPromise);

    const [subjects, types, facets] = await optionsPromise;
    if (Object.keys(subjects).length) allSubjects = subjects;
    allExamTypes = types;
    catalogFacets = facets;
    featuredExamType = resolveFeaturedType(featuredExamType, allExamTypes);
    syncDependentFilters();
    setupPagedCatalog();
    await updateTicker();
    initTypingAnimation();
    initWhatsAppWidget();
    initScrollToTop();
});

async function loadVisits() {
    // Increment and fetch visits count
    try {
        const hasVisited = sessionStorage.getItem('site_visited');
        let visits = 0;
        if (!hasVisited) {
            sessionStorage.setItem('site_visited', 'true');
            visits = await incrementVisits(true);
        } else {
            visits = await incrementVisits(false);
        }
        const visitsEl = document.getElementById('statVisitsCount');
        if (visitsEl) {
            finishStatLoading(visitsEl, visits + 465);
        }
    } catch (e) {
        console.error('Error handling visitor counter:', e);
        finishStatLoading(document.getElementById('statVisitsCount'), null);
    }

}

// Setup filter inputs
function setupFilters() {
    // Smart Search Input with Suggestions
    const searchInput = document.getElementById('smartSearchInput');
    const suggestionsBox = document.getElementById('searchSuggestions');
    let activeSuggestionIndex = -1;
    let debounceTimer = null;

    function clearSearchOnly() {
        searchInput.value = '';
        searchInput.dispatchEvent(new Event('input'));
        hideSuggestions();
    }
    document.getElementById('clearSearchOnly').addEventListener('click', clearSearchOnly);
    document.getElementById('showWithoutSearch').addEventListener('click', clearSearchOnly);

    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            currentSearchQuery = preprocessQuery(e.target.value.trim());
            
            // Debounce suggestions for performance
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                showSuggestions(e.target.value.trim());
            }, 150);
            
            filterExams();
        });

        // Keyboard navigation for suggestions
        searchInput.addEventListener('keydown', (e) => {
            const items = suggestionsBox.querySelectorAll('.suggestion-item');
            if (!items.length) return;

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                activeSuggestionIndex = Math.min(activeSuggestionIndex + 1, items.length - 1);
                updateActiveSuggestion(items);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                activeSuggestionIndex = Math.max(activeSuggestionIndex - 1, 0);
                updateActiveSuggestion(items);
            } else if (e.key === 'Enter' && activeSuggestionIndex >= 0) {
                e.preventDefault();
                items[activeSuggestionIndex].click();
            } else if (e.key === 'Escape') {
                hideSuggestions();
            }
        });

        // Hide suggestions when clicking outside
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.smart-search-container')) {
                hideSuggestions();
            }
        });

        // Show suggestions on focus if there's text
        searchInput.addEventListener('focus', () => {
            if (searchInput.value.trim().length > 0) {
                showSuggestions(searchInput.value.trim());
            }
        });
    }

    function updateActiveSuggestion(items) {
        items.forEach((item, i) => {
            item.classList.toggle('active', i === activeSuggestionIndex);
        });
        if (items[activeSuggestionIndex]) {
            items[activeSuggestionIndex].scrollIntoView({ block: 'nearest' });
        }
    }

    function hideSuggestions() {
        suggestionsBox.classList.remove('active');
        activeSuggestionIndex = -1;
    }

    function scoreExam(exam, query) {
        const normalizedQuery = preprocessQuery(query);
        const queryWords = normalizedQuery.split(/\s+/).filter(w => w);
        if (!queryWords.length) return 0;

        const fields = {
            name: { text: normalizeText(exam.name), weight: 5 },
            subject: { text: normalizeText(exam.subject), weight: 4 },
            grade: { text: normalizeText(exam.grade), weight: 3 },
            gradeLevel: { text: normalizeText(exam.gradeLevel), weight: 3 },
            examType: { text: normalizeText(exam.examType || ''), weight: 2 },
            term: { text: normalizeText(exam.term || ''), weight: 1 }
        };

        let totalScore = 0;
        let matchedWords = 0;

        for (const word of queryWords) {
            let bestWordScore = 0;
            for (const field of Object.values(fields)) {
                if (!field.text) continue;
                // Exact contains
                if (field.text.includes(word)) {
                    let score = field.weight * 10;
                    // Bonus: starts with
                    if (field.text.startsWith(word)) score += field.weight * 5;
                    // Bonus: exact match
                    if (field.text === word) score += field.weight * 8;
                    bestWordScore = Math.max(bestWordScore, score);
                }
                // Fuzzy match
                else if (fuzzyMatchWord(word, field.text)) {
                    bestWordScore = Math.max(bestWordScore, field.weight * 4);
                }
            }
            if (bestWordScore > 0) matchedWords++;
            totalScore += bestWordScore;
        }

        // Bonus for matching ALL query words
        if (matchedWords === queryWords.length) {
            totalScore *= 1.5;
        }
        // Penalize if not all words match
        else if (matchedWords === 0) {
            return 0;
        }

        return totalScore;
    }

    function showSuggestions(query) {
        if (query !== searchInput.value.trim()) return;
        if (!query || query.length < 1) {
            hideSuggestions();
            return;
        }

        // Detect if user typed with wrong keyboard
        const wasEnglishKeyboard = isEnglishText(query);
        const processedQuery = wasEnglishKeyboard ? convertEnglishToArabic(query) : query;

        // Score all exams
        const scored = allExams.filter(exam => matchesExamFilters(exam, { academicYear: catalogYear, term: currentTerm }))
            .map(exam => ({ exam, score: scoreExam(exam, query) }))
            .filter(item => item.score > 0)
            .sort((a, b) => b.score - a.score)
            .slice(0, 7);

        if (scored.length === 0) {
            suggestionsBox.innerHTML = `
                <div class="suggestions-header">لا توجد اقتراحات مطابقة بعد. جرّب «رؤية المزيد» لمتابعة البحث.</div>
            `;
            suggestionsBox.classList.add('active');
            return;
        }

        let html = '';
        
        // Show keyboard conversion notice
        if (wasEnglishKeyboard) {
            html += `<div class="suggestions-header" style="background: #eff6ff; color: #2563eb; border-color: #bfdbfe;">
                ⌨️ تم تحويل الكيبورد تلقائياً: <strong>"${processedQuery}"</strong>
            </div>`;
        }
        
        html += `<div class="suggestions-header">نتائج البحث (${scored.length})</div>`;
        
        scored.forEach((item, index) => {
            const exam = item.exam;
            const gradeLevelText = exam.gradeLevel ? `الصف ${exam.gradeLevel}` : '';
            html += `
                <div class="suggestion-item" data-index="${index}" data-exam-url="${exam.url}" data-exam-name="${exam.name}">
                    <img class="suggestion-icon" src="${exam.icon || getSubjectIcon(exam.subject)}" alt="${exam.subject}" onerror="this.src='icons/default.png'">
                    <div class="suggestion-info">
                        <div class="suggestion-name">${highlightMatch(exam.name, query)}</div>
                        <div class="suggestion-meta">${exam.subject} • ${gradeLevelText} • ${getExamYear(exam)} هـ • ${exam.term || ''}</div>
                    </div>
                    <span class="suggestion-badge ${exam.grade}">${exam.grade}</span>
                </div>
            `;
        });

        suggestionsBox.innerHTML = html;
        suggestionsBox.classList.add('active');
        activeSuggestionIndex = -1;

        // Click handlers for suggestions
        suggestionsBox.querySelectorAll('.suggestion-item').forEach(item => {
            item.addEventListener('click', () => {
                const examName = item.dataset.examName;
                searchInput.value = examName;
                currentSearchQuery = normalizeText(examName);
                filterExams();
                hideSuggestions();
            });
        });
    }

    function highlightMatch(text, query) {
        if (!query) return text;
        const words = query.split(/\s+/).filter(w => w);
        let result = text;
        words.forEach(word => {
            const regex = new RegExp(`(${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
            result = result.replace(regex, '<span class="suggestion-highlight">$1</span>');
        });
        return result;
    }

    // Term Tabs
    const termTabs = document.querySelectorAll('[data-term]');
    termTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            if (tab.hidden || tab.disabled) return;
            currentTerm = tab.dataset.term;
            updateTermTabs();
            syncDependentFilters();
            filterExams();
        });
    });

    // Grade Select
    const gradeSelect = document.getElementById('gradeFilter');
    currentGrade = gradeSelect.value || 'all';
    gradeSelect.addEventListener('change', (e) => {
        currentGrade = e.target.value;
        updateGradeLevelFilter();
        syncDependentFilters();
        filterExams();
    });

    // Grade Level Select
    const gradeLevelSelect = document.getElementById('gradeLevelFilter');
    gradeLevelSelect.addEventListener('change', (e) => {
        currentGradeLevel = e.target.value;
        syncDependentFilters();
        filterExams();
    });

    // Subject Select
    const subjectSelect = document.getElementById('subjectFilter');
    subjectSelect.addEventListener('change', (e) => {
        const selected = [...e.target.selectedOptions].map(option => option.value).filter(value => value !== 'all');
        currentSubject = selected.length > 1 ? selected : selected[0] || 'all';
        updatePeriodFilter();
        filterExams();
    });

    // Exam Type Select
    const typeSelect = document.getElementById('examTypeFilter');
    const periodSelect = document.getElementById('periodFilter');

    typeSelect.addEventListener('change', (e) => {
        currentExamType = e.target.value;
        syncDependentFilters();
        filterExams();
    });

    if (periodSelect) {
        updateCustomSelect(periodSelect);
        periodSelect.addEventListener('change', (e) => {
            currentExamPeriod = e.target.value;
            filterExams();
        });
    }

    updateGradeLevelFilter();
    syncDependentFilters();
    
    // Initial custom select for Grade
    updateCustomSelect(document.getElementById('gradeFilter'));
}

// Custom Select Implementation
function updateCustomSelect(selectElement) {
    enhanceSelect(selectElement);
}

// Update grade level filter based on selected stage
function updateGradeLevelFilter() {
    const gradeLevelSelect = document.getElementById('gradeLevelFilter');
    const levels = GRADE_LEVELS[currentGrade] ?? [...new Set(Object.values(GRADE_LEVELS).flat())];
    if (!levels.includes(currentGradeLevel)) currentGradeLevel = 'all';
    gradeLevelSelect.innerHTML = '<option value="all">الكل</option>';
    levels.forEach(level => {
        const opt = document.createElement('option');
        opt.value = level;
        opt.textContent = `الصف ${level}`;
        gradeLevelSelect.appendChild(opt);
    });
    
    gradeLevelSelect.value = currentGradeLevel;
    updateCustomSelect(gradeLevelSelect);
}

const PERIOD_LABELS = {
    'فترة أولى': 'الفترة الأولى',
    'فترة ثانية': 'الفترة الثانية'
};

// Refresh linked subjects and periods while preserving the selected exam type.
function syncDependentFilters() {
    updateSubjectFilter();
    updateExamTypeFilter();
    updatePeriodFilter();
}

// Keep subject choices independent of the stage, class and featured type.
function updateSubjectFilter() {
    const subjectSelect = document.getElementById('subjectFilter');
    const selected = [currentSubject].flat();
    const subjects = new Set([...Object.values(allSubjects).flat(),
        ...(getAvailableFacetOptions(catalogFacets)?.subjects || []), ...selected]);
    subjects.delete('all');
    subjectSelect.replaceChildren(new Option('الكل', 'all', false, currentSubject === 'all'));
    for (const subject of subjects) {
        if (subject) subjectSelect.add(new Option(subject, subject, false, selected.includes(subject)));
    }
    updateCustomSelect(subjectSelect);
}

// Keep type choices stable even when the selected term has no matching exams.
function updateExamTypeFilter() {
    const typeSelect = document.getElementById('examTypeFilter');
    typeSelect.innerHTML = '<option value="all">الكل</option>';
    const catalogTypes = getAvailableFacetOptions(catalogFacets)?.examTypes ?? [];
    const types = [...new Set([...CURRENT_EXAM_TYPES, ...allExamTypes, ...catalogTypes])];

    types.forEach(type => {
        const opt = document.createElement('option');
        opt.value = type;
        opt.textContent = type;
        typeSelect.appendChild(opt);
    });

    if (types.includes(currentExamType)) {
        typeSelect.value = currentExamType;
    } else {
        currentExamType = 'all';
        typeSelect.value = 'all';
    }
    updateCustomSelect(typeSelect);
}

// Show only applicable periods; hide the period box when none exist for the selection
function updatePeriodFilter() {
    const periodBox = document.getElementById('periodFilterBox');
    const periodSelect = document.getElementById('periodFilter');
    if (!periodSelect || !periodBox) return;

    const available = getAvailableFacetOptions(catalogFacets, {
        academicYear: catalogYear,
        term: currentTerm,
        grade: currentGrade,
        gradeLevel: currentGradeLevel,
        subject: currentSubject,
        examType: currentExamType
    });

    if (available && available.periods.length === 0) {
        currentExamPeriod = 'all';
        periodSelect.value = 'all';
        periodBox.style.display = 'none';
        updateCustomSelect(periodSelect);
        return;
    }

    periodBox.style.display = 'flex';
    const defaultOrder = ['فترة أولى', 'فترة ثانية'];
    const periods = available
        ? [
            ...defaultOrder.filter(p => available.periods.includes(p)),
            ...available.periods.filter(p => !defaultOrder.includes(p))
        ]
        : defaultOrder;

    periodSelect.innerHTML = '<option value="all">جميع الفترات</option>';
    periods.forEach(period => {
        const opt = document.createElement('option');
        opt.value = period;
        opt.textContent = PERIOD_LABELS[period] || period;
        periodSelect.appendChild(opt);
    });

    if (periods.includes(currentExamPeriod)) {
        periodSelect.value = currentExamPeriod;
    } else {
        currentExamPeriod = 'all';
        periodSelect.value = 'all';
    }
    updateCustomSelect(periodSelect);
}

// Only explicit pagination clicks request subsequent batches.
function setupPagedCatalog() {
    catalogPager = new ExamPager(async request => {
        const page = await getExamsPage(request);
        // Keep the database cursor and previously displayed cards stable.
        return request.filters.featured ? { ...page, exams: mixGrades(page.exams) } : page;
    }, state => {
        allExams = state.exams;
        renderFilteredExams();
    }, { matches: matchesExamFilters });
    document.getElementById('loadMoreExamsBtn').addEventListener('click', () => catalogPager.more());
    filterExams();
}

function filterExams() {
    if (!catalogPager) return;
    const filters = catalogFilters({
        academicYear: catalogYear, term: currentTerm, grade: currentGrade,
        gradeLevel: currentGradeLevel, subject: currentSubject, examType: currentExamType,
        examPeriod: currentExamPeriod
    }, currentSearchQuery, academicSettings.showSecondTerm ? 'all' : 'الفصل الأول', featuredExamType);
    const key = JSON.stringify(filters);
    if (key !== catalogKey) {
        catalogKey = key;
        catalogPager.reset(filters);
        allExams = [];
        document.getElementById('searchSuggestions').classList.remove('active');
        catalogPager.more();
    } else renderFilteredExams();
}

// Fuzzy search is applied to fetched batches without silently fetching the rest.
function renderFilteredExams() {
    let filteredExams = allExams.filter(exam => matchesExamFilters(exam, catalogPager.filters));
    
    // Apply Smart Search (OmniSearch with Typo Tolerance)
    if (currentSearchQuery) {
        const queryWords = currentSearchQuery.split(/\s+/).filter(w => w);
        filteredExams = filteredExams.filter(exam => {
            const searchableText = normalizeText(
                `${exam.name} ${exam.subject} ${exam.grade} ${exam.gradeLevel} ${exam.examType || ''} ${getExamPeriod(exam)} ${exam.term || 'الفصل الأول'}`
            );
            return queryWords.every(word => fuzzyMatchWord(word, searchableText));
        });
    }

    const state = catalogPager;
    const clearSearch = document.getElementById('clearSearchOnly');
    const canLoadMore = state.hasMore || filteredExams.length > state.visibleLimit;
    const phrase = document.getElementById('smartSearchInput').value.trim();
    clearSearch.hidden = !currentSearchQuery || !filteredExams.length;
    document.getElementById('showWithoutSearch').hidden = !currentSearchQuery;
    clearSearch.textContent = 'مسح البحث عن «' + phrase + '»';
    document.getElementById('resultsHeading').textContent = state.filters.featured ? featuredHeading(state.filters.examType) : 'الاختبارات المتوفرة';
    filteredExams = filteredExams.slice(0, state.visibleLimit);
    document.getElementById('resultsCount').textContent = (state.loading && !allExams.length ? 'جارٍ تحميل الاختبارات…' : 'المعروض: ' + filteredExams.length + ' اختبار') + ' • ' + (currentTerm === 'all' ? 'كل الفصول' : currentTerm);
    document.getElementById('noExamsSubtitle').textContent = canLoadMore ? 'جرّب «رؤية المزيد» أو غيّر الفلاتر لمتابعة البحث.' : 'لا توجد نتائج مطابقة. جرّب تغيير الفلاتر أو البحث عن اختبار آخر.';
    if (academicSettings.showSecondTerm && !canLoadMore && !filteredExams.length && currentTerm !== 'all') {
        document.getElementById('noExamsSubtitle').textContent = 'جرّب اختيار «كل الفصول» أو تغيير فلاتر البحث.';
    }
    document.querySelector('.no-exams-title').textContent = canLoadMore ? 'لم تظهر نتائج مطابقة بعد' : 'لا توجد اختبارات مطابقة حاليًا';
    if (currentSearchQuery && !filteredExams.length) {
        document.querySelector('.no-exams-title').textContent = state.hasMore
            ? `لم نجد نتائج لـ«${phrase}» في الاختبارات التي بحثنا فيها حتى الآن`
            : `لا توجد اختبارات تطابق بحثك عن «${phrase}» مع الفلاتر الحالية`;
        document.getElementById('noExamsSubtitle').textContent = state.hasMore
            ? 'اضغط «رؤية المزيد» للبحث في باقي الاختبارات، أو امسح البحث مع الاحتفاظ بالفلاتر.'
            : 'جرّب كلمة أخرى أو امسح البحث مع الاحتفاظ بالفلاتر.';
    }
    displayExams(filteredExams);
    const moreBtn = document.getElementById('loadMoreExamsBtn');
    moreBtn.hidden = !canLoadMore && !state.error;
    moreBtn.disabled = state.loading;
    moreBtn.textContent = state.loading ? 'جارٍ التحميل…' : (state.error ? 'إعادة المحاولة' : 'رؤية المزيد');
    const status = document.getElementById('paginationStatus');
    status.textContent = state.error ? 'تعذر تحميل الاختبارات. تحقق من اتصالك ثم أعد المحاولة.' : '';
    status.hidden = !state.error;
    document.getElementById('examsGrid').setAttribute('aria-busy', String(state.loading));
    document.getElementById('catalogSkeleton').hidden = !state.loading;
    if (state.loading || state.error) document.getElementById('noExams').style.display = 'none';
}

// Display exams grid
function displayExams(exams) {
    const examsGrid = document.getElementById('examsGrid');
    const noExamsMsg = document.getElementById('noExams');

    console.log('Displaying exams:', exams.length);

    if (exams.length === 0) {
        examsGrid.innerHTML = '';
        examsGrid.style.display = 'none';
        noExamsMsg.style.display = 'block';
        return;
    }

    noExamsMsg.style.display = 'none';
    examsGrid.style.display = 'grid';
    examsGrid.innerHTML = exams.map(exam => {
        const hasImage = exam.imageUrl && exam.imageUrl.trim() !== '';
        
        // Define media content: Fallback icon is always ready
        const iconSrc = exam.icon && exam.icon !== 'icons/default.png' ? exam.icon : getSubjectIcon(exam.subject);
        const iconHtml = `
            <div class="exam-icon-wrapper" style="background: ${getSubjectGradient(exam.subject)};">
                <img src="${iconSrc}" alt="${exam.subject}" class="exam-fallback-icon">
            </div>
        `;

        let mediaContent = '';
        if (hasImage) {
            mediaContent = `
                ${iconHtml}
                <div class="exam-cover-image lazy-bg" data-bg="${exam.imageUrl}"></div>
                <img data-src="${exam.imageUrl}" alt="${exam.name}" class="exam-image-contain lazy-image" 
                     onload="this.classList.add('loaded'); const cov = this.parentElement.querySelector('.exam-cover-image'); if(cov) cov.classList.add('loaded'); const wrp = this.parentElement.querySelector('.exam-icon-wrapper'); if(wrp) { wrp.style.opacity='0'; wrp.style.visibility='hidden'; }" 
                     onerror="this.style.display='none'; const cov = this.parentElement.querySelector('.exam-cover-image'); if(cov) cov.style.display='none'; const wrp = this.parentElement.querySelector('.exam-icon-wrapper'); if(wrp) { wrp.style.opacity='1'; wrp.style.visibility='visible'; wrp.style.display='flex'; }">
            `;
        } else {
            mediaContent = iconHtml;
        }

        const period = getExamPeriod(exam);
        const periodLabel = period.replace(/^فترة /, 'الفترة ال');

        return `
            <div class="exam-card" onclick="openQuickView('${exam.id}')">
                <div class="exam-header">
                    ${exam.examModel ? `
                    <div class="stage-chip stage-${exam.grade}">
                        ${exam.examModel}
                    </div>
                    ` : ''}
                    ${exam.examIsStandard ? `
                    <div class="standard-badge">
                        وفق جدول المواصفات
                    </div>
                    ` : ''}
                    ${mediaContent}
                </div>
                <div class="exam-body">
                    <p class="exam-subject">${exam.subject || 'غير محددة'}</p>
                    <h3 class="exam-title">${exam.name}</h3>
                    <div class="exam-tags">
                        <span class="exam-tag type-tag">${exam.examType || 'اختبار'}</span>
                        ${period ? `<span class="exam-tag period-tag">${periodLabel}</span>` : ''}
                    </div>
                    <div class="exam-grade-line">
                        <span>المرحلة: <strong>${exam.grade || 'غير محددة'}</strong></span>
                        <span>الصف: <strong>${exam.gradeLevel || 'غير محدد'}</strong></span>
                    </div>
                    <div class="exam-card-meta">
                        <span>${exam.term || 'الفصل الأول'}</span><span>${getExamYear(exam)} هـ</span>
                    </div>
                </div>
                <div class="exam-footer">
                    <button type="button" class="exam-details-btn" onclick="event.stopPropagation(); openQuickView('${exam.id}');">التفاصيل</button>
                    <a class="exam-action-btn" href="${exam.url}" target="_blank" rel="noopener" onclick="event.stopPropagation();">عرض في المتجر</a>
                </div>
            </div>
        `;
    }).join('');

    // Initialize lazy loading for the newly rendered cards
    initLazyLoading();
}

// Lazy loading for images and backgrounds based on IntersectionObserver
function initLazyLoading() {
    const lazyImages = document.querySelectorAll('.lazy-image');
    const lazyBackgrounds = document.querySelectorAll('.lazy-bg');

    if ('IntersectionObserver' in window) {
        const imageObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const img = entry.target;
                    if (img.dataset.src) {
                        img.src = img.dataset.src;
                        img.removeAttribute('data-src');
                    }
                    img.classList.remove('lazy-image');
                    observer.unobserve(img);
                }
            });
        }, {
            rootMargin: '250px 0px', // Load images 250px before they enter the screen
            threshold: 0.01
        });

        const bgObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const div = entry.target;
                    if (div.dataset.bg) {
                        div.style.backgroundImage = `url('${div.dataset.bg}')`;
                        div.removeAttribute('data-bg');
                    }
                    div.classList.remove('lazy-bg');
                    observer.unobserve(div);
                }
            });
        }, {
            rootMargin: '250px 0px',
            threshold: 0.01
        });

        lazyImages.forEach(img => imageObserver.observe(img));
        lazyBackgrounds.forEach(bg => bgObserver.observe(bg));
    } else {
        // Fallback for older browsers
        lazyImages.forEach(img => {
            if (img.dataset.src) {
                img.src = img.dataset.src;
                img.removeAttribute('data-src');
            }
        });
        lazyBackgrounds.forEach(div => {
            if (div.dataset.bg) {
                div.style.backgroundImage = `url('${div.dataset.bg}')`;
                div.removeAttribute('data-bg');
            }
        });
    }
}

// Update announcement ticker from Firebase ticker items.
async function updateTicker() {
    const tickerTrack = document.getElementById('tickerTrack');
    if (!tickerTrack) return;

    const icons = ['kipaqhoz', 'dxjqoygy', 'gqzfzudq', 'abfverha', 'lsrcesku', 'vdjwmfqs'];
    const examTypeTexts = ['اختبارات فترية', 'اختبارات فترية مركزية', 'اختبارات مركزية نهائية'];
    const combinedExamTypes = /^اختبارات فترية وفترية مركزية ومركزية نهائية(?: شاملة)?[.!؟]?$/;
    const defaultTexts = [
        ...examTypeTexts,
        'جميع المراحل الدراسية',
        'محدثة باستمرار',
        'تغطية كاملة للمنهج',
        'تقييم احترافي للطلاب',
        'ابتدائي - متوسط - ثانوي',
        'أسئلة متنوعة ومحدثة',
        'سهولة الاستخدام',
    ];

    try {
        const items = await getTickerItems();
        const texts = items.length ? items.flatMap(({ text }) =>
            combinedExamTypes.test(text?.trim().replace(/\s+/g, ' ')) ? examTypeTexts : [text]
        ) : defaultTexts;
        tickerTrack.replaceChildren(...texts.map((text, index) => {
            const card = document.createElement('div');
            card.className = 'ticker-card';
            card.innerHTML = `
                <div class="ticker-placeholder" aria-hidden="true">
                    <lord-icon src="https://cdn.lordicon.com/${icons[index % icons.length]}.json"
                        trigger="loop" delay="${1500 + (index % 3) * 500}"
                        colors="primary:#1e3a5f,secondary:#0d9488">
                    </lord-icon>
                </div>
                <div class="ticker-card-content"><p class="ticker-text"></p></div>`;
            card.querySelector('.ticker-text').textContent = text;
            return card;
        }));
    } catch (error) {
        console.error('Error updating ticker:', error);
    }

    mountFeatureTicker(tickerTrack);
}

// Typing animation with IntersectionObserver
function initTypingAnimation() {
    const heroTitle = document.getElementById('heroTitle');
    if (!heroTitle) return;

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                // Reset animation
                heroTitle.classList.remove('typing-active');
                void heroTitle.offsetWidth; // Force reflow
                heroTitle.classList.add('typing-active');
            }
        });
    }, { threshold: 0.5 });

    observer.observe(heroTitle);
}

// ========================================
// WhatsApp Popup Logic
// ========================================
function initWhatsAppWidget() {
    const waPopup = document.getElementById('waPopup');
    const waPopupClose = document.getElementById('waPopupClose');
    
    if (!waPopup || !waPopupClose) return;

    const showPopup = () => {
        waPopup.classList.add('show');
        // Hide after 6 seconds
        setTimeout(() => {
            waPopup.classList.remove('show');
        }, 6000);
    };

    // Initial show after 5 seconds
    setTimeout(() => {
        showPopup();
        // Repeat every 25 seconds
        setInterval(showPopup, 25000);
    }, 5000);

    waPopupClose.addEventListener('click', () => {
        waPopup.classList.remove('show');
    });
}

// Scroll to Top Logic
function initScrollToTop() {
    const scrollBtn = document.getElementById('scrollToTopBtn');
    if (!scrollBtn) return;

    window.addEventListener('scroll', () => {
        if (window.scrollY > 300) {
            scrollBtn.classList.add('show');
        } else {
            scrollBtn.classList.remove('show');
        }
    });

    scrollBtn.addEventListener('click', () => {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    });
}

function updateTermTabs() {
    document.querySelectorAll('[data-term]').forEach(tab => {
        tab.hidden = !academicSettings.showSecondTerm && tab.dataset.term !== 'الفصل الأول';
        tab.disabled = !academicSettings.showSecondTerm;
        tab.classList.toggle('active', tab.dataset.term === currentTerm);
        tab.setAttribute('aria-pressed', String(tab.dataset.term === currentTerm));
    });
}

function resetLibraryFilters() {
    currentGrade = currentGradeLevel = currentSubject = currentExamType = currentExamPeriod = 'all';
    currentSearchQuery = '';
    document.getElementById('smartSearchInput').value = '';
    document.getElementById('searchSuggestions').classList.remove('active');
    document.getElementById('gradeFilter').value = 'all';
    updateCustomSelect(document.getElementById('gradeFilter'));
    updateGradeLevelFilter();
    syncDependentFilters();
    filterExams();
}

function setupCatalogControls() {
    document.getElementById('resetFiltersBtn').addEventListener('click', resetLibraryFilters);
    updateTermTabs();
}

// ========================================
// Quick View Detail Modal
// ========================================
function openQuickView(examId) {
    const exam = allExams.find(e => e.id === examId);
    if (!exam) return;

    const modal = document.getElementById('examQuickViewModal');
    if (!modal) return;

    // Image & Fallback
    const qvImg = document.getElementById('qvImage');
    const fallbackIcon = exam.icon && exam.icon !== 'icons/default.png' ? exam.icon : getSubjectIcon(exam.subject);
    qvImg.src = exam.imageUrl || fallbackIcon;
    qvImg.alt = exam.name;

    // Model & Standard Badges
    const modelBadge = document.getElementById('qvModelBadge');
    if (modelBadge) {
        if (exam.examModel) {
            modelBadge.textContent = exam.examModel;
            modelBadge.style.display = 'block';
        } else {
            modelBadge.style.display = 'none';
        }
    }

    const standardBadge = document.getElementById('qvStandardBadge');
    if (standardBadge) {
        standardBadge.style.display = exam.examIsStandard ? 'block' : 'none';
    }

    // Year & Term
    const yearEl = document.getElementById('qvYear');
    if (yearEl) yearEl.textContent = `${getExamYear(exam)} هـ`;
    const termEl = document.getElementById('qvTerm');
    if (termEl) termEl.textContent = exam.term || 'الفصل الأول';

    // Title
    const titleEl = document.getElementById('qvTitle');
    if (titleEl) titleEl.textContent = exam.name;

    // Keep stage and grade separate so both remain readable on narrow screens.
    const subEl = document.getElementById('qvSubject');
    if (subEl) subEl.textContent = exam.subject || '-';

    const gradeEl = document.getElementById('qvGrade');
    if (gradeEl) gradeEl.textContent = exam.gradeLevel || 'غير محدد';
    const stageEl = document.getElementById('qvStage');
    if (stageEl) stageEl.textContent = exam.grade || 'غير محددة';

    // Type & Period
    const typeEl = document.getElementById('qvType');
    if (typeEl) typeEl.textContent = exam.examType || 'اختبار';

    const periodCard = document.getElementById('qvPeriodCard');
    const periodEl = document.getElementById('qvPeriod');
    if (periodCard && periodEl) {
        const period = getExamPeriod(exam);
        if (period) {
            periodEl.textContent = period.replace(/^فترة /, 'الفترة ال');
            periodCard.style.display = 'flex';
        } else {
            periodCard.style.display = 'none';
        }
    }

    // Direct Salla Store URL
    const storeBtn = document.getElementById('qvStoreBtn');
    if (storeBtn) storeBtn.href = exam.url;

    // Open Modal
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
}

function closeQuickView() {
    const modal = document.getElementById('examQuickViewModal');
    if (!modal) return;
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
}

function setupQuickViewModal() {
    const modal = document.getElementById('examQuickViewModal');
    const closeBtn = document.getElementById('quickViewCloseBtn');
    if (closeBtn) closeBtn.addEventListener('click', closeQuickView);
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeQuickView();
        });
    }
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal && modal.classList.contains('active')) {
            closeQuickView();
        }
    });
}

window.openQuickView = openQuickView;
window.closeQuickView = closeQuickView;
