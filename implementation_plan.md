# خطة الفلاتر الذكية المترابطة (إخفاء الخيارات الفارغة)

## 1. الهدف
- منع ظهور أي خيار لا توجد له اختبارات فعلية في عام **1448 هـ** داخل قوائم **المادة** (`subjectFilter`) و**نوع الاختبار** (`examTypeFilter`) و**الفترة** (`periodFilter`).
- إخفاء خانة الفترة (`#periodFilterBox`) تلقائياً عند اختيار نوع اختبار أو مادة لا تحتوي على فترات.
- إعادة ضبط الفلاتر اللاحقة تلقائياً إلى **الكل** (`'all'`) عند تغيير أي فلتر سابق بحيث لا يظهر للزائر شاشة «لا توجد اختبارات».
- الاعتماد على مستند فهرس خفيف واحد في Firestore (`settings/catalogFacets`) يُحدّث ذرياً مع عمليات الإضافة والتعديل والحذف من الأدمن، مع مزامنة تلقائية غير حاجزة عند فتح لوحة الإدارة، وبديل احتياطي آمن يقرأ اختبارات `1448` فقط إذا لم يُبنَ المستند بعد.

## 2. خطوات التنفيذ
1. **`js/catalog-facets.js`**:
   - وحدة نقية مسؤولة عن بناء وتعديل مفاتيح الفهرس (`facetKeyForExam`, `parseFacetKey`, `buildCatalogFacets`, `changeCatalogFacets`) وحساب الخيارات المتاحة (`getAvailableFacetOptions`).
   - ضمان حماية الفهرس غير المبني: `changeCatalogFacets` تُعيد `null` إذا غاب `saved.combos`.
2. **`js/firebase-data.js`**:
   - تحديث معاملات `addExam` و`updateExam` و`deleteExam` لقراءة `settings/catalogFacets` قبل الكتابة وتحديثه ذرياً إذا كان موجوداً.
   - إضافة وتصدير `syncCatalogFacets(exams)` و`getCatalogFacets(year)`.
3. **`js/admin.js` و`admin.html`**:
   - مزامنة `settings/catalogFacets` مرة واحدة تلقائياً في الخلفية عند أول تحميل للاختبارات في `loadExams()`.
   - تحديث معامل الكاش إلى `?v=20261220-smart-filters`.
4. **`js/main.js` و`index.html`**:
   - جلب `catalogFacets = await getCatalogFacets(currentYear)` قبل `setupFilters()`.
   - إضافة دالة `syncDependentFilters()` بترتيب تسلسلي: المادة ← نوع الاختبار ← الفترة (مع إخفاء `#periodFilterBox` عند عدم وجود فترات).
   - إزالة استدعاء `updateExamTypeFilter()` من دالة رد النداء الخاصة بـ `ExamPager` لمنع إعادة حقن خيارات قديمة.
   - تحديث معامل الكاش إلى `?v=20261220-smart-filters`.
5. **الاختبارات والتوثيق**:
   - إنشاء `tests/catalog-facets.test.mjs`.
   - تحديث `tests/exam-counts.test.mjs` لاختبار عدم إنشاء فهرس جزئي ولتحديث الفهرس ذرياً بعد المزامنة.
   - تحديث `project_architecture.md`.
   - تشغيل جميع الاختبارات الأربعة والتحقق من تطابق إصدارات `?v=`.
