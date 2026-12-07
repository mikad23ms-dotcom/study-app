
// --- App Version Single Source of Truth ---
const APP_VERSION = '2.0.16';
window.APP_VERSION = APP_VERSION;

function isCompatibleStudyAppVersion(rawVer) {
    const s = String(rawVer || '').trim();
    return s === APP_VERSION || s.startsWith('2.');
}

window.syncAppVersionBadges = function() {
    const verLabel = 'v' + APP_VERSION;
    ['app-version-badge', 'teacher-version-badge', 'student-version-badge'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerText = verLabel;
    });
    const onbBadge = document.getElementById('onboarding-version-badge');
    if (onbBadge) onbBadge.innerText = 'الإصدار ' + verLabel;
};

// --- HTML Escaping Utility (XSS Defense) ---
// --- Shared Input Validation, Honorific, Time & Print Helpers ---
function normalizeDigitsToAscii(str) {
    return String(str || '')
        .replace(/[٠-٩]/g, d => '0123456789'['٠١٢٣٤٥٦٧٨٩'.indexOf(d)])
        .replace(/[۰-۹]/g, d => '0123456789'['۰۱۲۳۴۵۶۷۸۹'.indexOf(d)]);
}

function stripTeacherHonorific(rawName, fallback = '') {
    let s = String(rawName || '').trim();
    let prev;
    do {
        prev = s;
        s = s.replace(/^(?:(?:أ|ا|إ)\s*[\/\.\-:\u061B]\s*|(?:أ|ا)\s+(?=[\u0621-\u064AA-Za-z])|(?:الأستاذ|أستاذ|مستر)\s*\.?\s*)/i, '').trim();
    } while (s !== prev);
    return s || fallback;
}

function formatTeacherHonorificName(rawName, fallback = 'معلم المادة') {
    return 'أ / ' + stripTeacherHonorific(rawName, fallback);
}

function isValidRealPersonName(rawName) {
    const cleaned = String(rawName || '').trim();
    if (!cleaned || cleaned.length < 2) return false;
    const strippedNoise = cleaned.replace(/^[^ \u0621-\u064AA-Za-z0-9]+|[^ \u0621-\u064AA-Za-z0-9]+$/g, '').trim();
    const validLetters = strippedNoise.match(/[\u0621-\u064AA-Za-z]/g) || [];
    return validLetters.length >= 2 && !/[%$#@!*+=~<>?\\[\]{}|]/.test(strippedNoise);
}

function validateEgyptianPhone(rawPhone, { required = false } = {}) {
    let s = normalizeDigitsToAscii(rawPhone).replace(/[\s\-\(\)\u200e\u200f\u202a-\u202e]/g, '').trim();
    if (!s) {
        return required
            ? { valid: false, normalized: '', error: 'من فضلك أدخل رقم هاتف ولي الأمر أولاً!' }
            : { valid: true, normalized: '', error: '' };
    }
    if (s.startsWith('+20')) s = '0' + s.slice(3);
    else if (s.startsWith('0020')) s = '0' + s.slice(4);
    else if (s.startsWith('20') && s.length === 12) s = '0' + s.slice(2);
    if (!/^01[0125][0-9]{8}$/.test(s)) {
        return {
            valid: false,
            normalized: '',
            error: 'رقم الهاتف غير صحيح! يجب أن يكون مكوناً من 11 رقماً مصرياً يبدأ بـ 010 أو 011 أو 012 أو 015.'
        };
    }
    return { valid: true, normalized: s, error: '' };
}

function parseTimeToMinutes(rawTimeStr) {
    const s = normalizeDigitsToAscii(rawTimeStr).trim();
    if (!s) return null;
    const m12 = s.match(/^(\d{1,2}):(\d{2})\s*(ص|م|AM|PM)$/i);
    if (m12) {
        let h = parseInt(m12[1], 10);
        const mins = parseInt(m12[2], 10);
        const per = m12[3].toUpperCase();
        if (h < 1 || h > 12 || mins < 0 || mins > 59) return null;
        if ((per === 'م' || per === 'PM') && h !== 12) h += 12;
        if ((per === 'ص' || per === 'AM') && h === 12) h = 0;
        return h * 60 + mins;
    }
    const m24 = s.match(/^(\d{1,2}):(\d{2})$/);
    if (m24) {
        const h = parseInt(m24[1], 10);
        const mins = parseInt(m24[2], 10);
        if (h < 0 || h > 23 || mins < 0 || mins > 59) return null;
        return h * 60 + mins;
    }
    return null;
}

function stripPictographsForPrint(str) {
    return String(str || '')
        .replace(/✅/g, '✓')
        .replace(/❌/g, '✗')
        .replace(/⚠️?/g, '!')
        .replace(/🌟|⭐/g, '')
        .replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, '')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();
}

function generateNextFreeStudentCode(existingList, offset = 0) {
    const used = new Set((existingList || []).map(s => String(s?.code || '').replace(/^#+/, '').trim().toUpperCase()).filter(Boolean));
    let n = 101 + (existingList ? existingList.length : 0) + offset;
    while (used.has(String(n))) n++;
    return '#' + n;
}

function markFieldInvalidAndFocus(el, message) {
    if (el) {
        el.setAttribute('aria-invalid', 'true');
        if (!el._boundClearInvalid) {
            el._boundClearInvalid = true;
            el.addEventListener('input', () => el.removeAttribute('aria-invalid'));
            el.addEventListener('change', () => el.removeAttribute('aria-invalid'));
        }
        try { el.focus(); } catch (e) {}
    }
    alert(message);
}

function stripAlienScriptHallucinations(str) {
    return String(str || '').replace(/[\u0590-\u05FF]+/g, '').replace(/[ \t]{2,}/g, ' ');
}

function formatDisplayDateArabic(dateInput) {
    const raw = String(dateInput || '').trim();
    if (!raw) return '';
    // Avoid UTC timezone shift on YYYY-MM-DD plain calendar dates
    const plainMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (plainMatch) {
        const d = new Date(Number(plainMatch[1]), Number(plainMatch[2]) - 1, Number(plainMatch[3]));
        if (!Number.isNaN(d.getTime())) {
            return d.toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' });
        }
    }
    const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})T/);
    if (isoMatch) {
        const d = new Date(raw);
        if (!Number.isNaN(d.getTime())) {
            return d.toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' });
        }
    }
    return raw;
}

window.escapeHtml = function(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
};

// هام: حدّدي هنا نفس الإيميل الذي ستنشئينه للمالكة في Firebase Authentication Console
const ADMIN_OWNER_EMAIL = "mikad23ms@gmail.com";

// Remove any legacy untrusted admin flag from localStorage
try { localStorage.removeItem('study_is_admin'); } catch (e) {}

// --- Firebase Setup ---
const firebaseConfig = {
  apiKey: "AIzaSyAaV59AdAZOXi1Q7KoDn2BhdsFIz_TrLYY",
  authDomain: "studyapp-659cc.firebaseapp.com",
  databaseURL: "https://studyapp-659cc-default-rtdb.firebaseio.com",
  projectId: "studyapp-659cc",
  storageBucket: "studyapp-659cc.firebasestorage.app",
  messagingSenderId: "978388176644",
  appId: "1:978388176644:web:bff410bb3027427312ca51"
};

// Initialize Firebase only if we are in the browser and firebase is loaded
let db = null;
let auth = null;
try {
    firebase.initializeApp(firebaseConfig);
    db = firebase.firestore();
    if (typeof firebase.auth === 'function') {
        auth = firebase.auth();
    }
} catch (e) {
    console.log("Firebase not loaded yet or offline", e);
}

window.isAdminAuthenticated = function() {
    try {
        if (!auth || !auth.currentUser || !auth.currentUser.email) return false;
        return auth.currentUser.email.trim().toLowerCase() === ADMIN_OWNER_EMAIL.trim().toLowerCase();
    } catch (e) {
        return false;
    }
};

window.isCurrentInAppAccountOwner = function() {
    try {
        if (!window.isAdminAuthenticated()) return false;
        const currentUid = String(localStorage.getItem('study_userid') || studyUserId || '').trim();
        const boundUid = String(localStorage.getItem('study_admin_owner_userid') || '').trim();
        const hasInAppProfile = !!(localStorage.getItem('study_username') && isCompatibleStudyAppVersion(localStorage.getItem('study_app_version')));
        if (!hasInAppProfile || !currentUid || !boundUid) return false;
        return currentUid === boundUid;
    } catch (e) {
        return false;
    }
};

window.syncAdminUiAccess = function() {
    const isOwner = window.isCurrentInAppAccountOwner();
    const navWrap = document.getElementById('owner-admin-nav-wrap');
    if (navWrap) {
        navWrap.style.setProperty('display', isOwner ? 'block' : 'none', 'important');
    }
    const navAdm = document.getElementById('nav-admin');
    if (navAdm) {
        navAdm.style.setProperty('display', isOwner ? 'flex' : 'none', 'important');
    }
    const portalCard = document.getElementById('owner-admin-portal-card');
    if (portalCard) {
        portalCard.style.setProperty('display', isOwner ? 'flex' : 'none', 'important');
    }
    const admPage = document.getElementById('admin');
    if (!isOwner && admPage && admPage.classList.contains('active-page')) {
        if (typeof window.switchPage === 'function') {
            const role = localStorage.getItem('study_role') || 'student';
            window.switchPage(role === 'teacher' ? 'teacher-dashboard' : 'dashboard', false);
        }
    }
};

let _authHydratedResolve = null;
window._authStateReadyPromise = auth
    ? new Promise(resolve => { _authHydratedResolve = resolve; })
    : Promise.resolve(null);

let _anonAuthPromise = null;
async function ensureFirebaseAuth() {
    if (!auth) return null;
    if (window._authStateReadyPromise) {
        await Promise.race([window._authStateReadyPromise, new Promise(r => setTimeout(r, 2500))]);
    }
    if (auth.currentUser) return auth.currentUser;
    if (_anonAuthPromise) return _anonAuthPromise;
    _anonAuthPromise = auth.signInAnonymously()
        .then(cred => (cred && cred.user) ? cred.user : auth.currentUser)
        .catch(err => {
            console.log("Firebase anonymous auth unavailable:", err && err.code ? err.code : err);
            return null;
        })
        .finally(() => { _anonAuthPromise = null; });
    return _anonAuthPromise;
}
window.ensureFirebaseAuth = ensureFirebaseAuth;

if (auth) {
    auth.onAuthStateChanged(user => {
        if (_authHydratedResolve) {
            const done = _authHydratedResolve;
            _authHydratedResolve = null;
            done(user || null);
        }

        // If Firebase retained an owner session while local account was switched or unregistered, revoke it
        if (window.isAdminAuthenticated() && !window.isCurrentInAppAccountOwner()) {
            const hasInAppProfile = !!(localStorage.getItem('study_username') && isCompatibleStudyAppVersion(localStorage.getItem('study_app_version')));
            if (!hasInAppProfile || localStorage.getItem('study_admin_owner_userid')) {
                localStorage.removeItem('study_admin_owner_userid');
                auth.signOut().catch(() => {});
            }
        }

        window.syncAdminUiAccess();

        if (user && user.isAnonymous && (!studyUserId || String(studyUserId).startsWith('user_'))) {
            studyUserId = user.uid;
            localStorage.setItem('study_userid', studyUserId);
        }
    });
    // Wait for persisted session check first before signing in anonymously
    window._authStateReadyPromise.then(user => {
        if (auth && !user && !auth.currentUser) {
            ensureFirebaseAuth();
        }
    });
}

// User Identity
let studyUsername = localStorage.getItem('study_username');
let studyUserId = localStorage.getItem('study_userid');
let studyStage = localStorage.getItem('study_stage') || '';
let studySpecialty = localStorage.getItem('study_specialty') || '';
let appVersion = localStorage.getItem('study_app_version') || '';
if (studyUsername && isCompatibleStudyAppVersion(appVersion) && appVersion !== APP_VERSION) {
    appVersion = APP_VERSION;
    try { localStorage.setItem('study_app_version', APP_VERSION); } catch (e) {}
} else if (!appVersion) {
    appVersion = '1.0';
}

function normalizeExamCodeInput(rawCode) {
    let cleanCode = String(rawCode || '').trim().toUpperCase();
    if (cleanCode && !cleanCode.startsWith('EX-') && /^[A-Z0-9]{4,16}$/i.test(cleanCode)) {
        cleanCode = 'EX-' + cleanCode;
    }
    return cleanCode;
}

// Capture ?exam=CODE early so new-student onboarding preserves and auto-launches the exam
try {
    const _initUrlParams = new URLSearchParams(window.location.search);
    const _initExamParam = _initUrlParams.get('exam');
    if (_initExamParam) {
        const _normPendingExam = normalizeExamCodeInput(_initExamParam);
        if (_normPendingExam) {
            sessionStorage.setItem('study_pending_exam_code', _normPendingExam);
            window._pendingExamCode = _normPendingExam;
        }
    }
} catch (e) {}

const hasProfileScope = !!(studyStage || (localStorage.getItem('study_role') === 'teacher' && studySpecialty));
if (!studyUsername || !hasProfileScope || !isCompatibleStudyAppVersion(appVersion)) {
    // If the user already has a name from the old version, pre-fill it so they don't lose it
    if(studyUsername && studyUsername !== 'طالب') {
        document.getElementById('onboard-name').value = studyUsername;
    }
    const onboardModalEl = document.getElementById('onboarding-modal');
    if (onboardModalEl) {
        onboardModalEl.style.display = 'flex';
        const pendingCode = window._pendingExamCode || sessionStorage.getItem('study_pending_exam_code');
        if (pendingCode) {
            const roleSel = document.getElementById('onboard-role');
            if (roleSel && roleSel.value !== 'student') {
                roleSel.value = 'student';
                if (typeof toggleOnboardingRole === 'function') toggleOnboardingRole();
            }
            const cardBox = onboardModalEl.querySelector('.modal-content') || onboardModalEl;
            if (cardBox && !document.getElementById('onboard-pending-exam-banner')) {
                const banner = document.createElement('div');
                banner.id = 'onboard-pending-exam-banner';
                banner.style.cssText = 'background:rgba(0,229,255,0.12);border:1.5px solid #00e5ff;border-radius:12px;padding:10px 14px;margin-bottom:14px;color:#e0f2fe;font-size:0.88rem;line-height:1.55;text-align:right;';
                banner.innerHTML = '📝 أنت مدعو لحل اختبار إلكتروني بكود <strong style="color:#00e5ff;font-family:monospace;">' + escapeHtml(pendingCode) + '</strong> — أكمل تسجيل اسمك وسينفتح الامتحان لك فوراً.';
                const heading = cardBox.querySelector('h2, h3');
                if (heading && heading.parentNode) heading.parentNode.insertBefore(banner, heading.nextSibling);
                else cardBox.prepend(banner);
            }
        }
    }
}

window.saveOnboarding = async () => {
    let name = document.getElementById('onboard-name').value.trim();
    let roleElem = document.getElementById('onboard-role');
    let role = roleElem ? roleElem.value : 'student';
    
    if (!isValidRealPersonName(name)) {
        markFieldInvalidAndFocus(document.getElementById('onboard-name'), 'من فضلك اكتب اسماً حقيقياً (حرفين على الأقل دون رموز فقط)!');
        return;
    }
    
    let stage = "";
    let spec = "";
    let tCode = "";
    let generatedTeacherCode = "";

    if (role === 'student') {
        stage = document.getElementById('onboard-stage').value;
        if (!stage) {
            markFieldInvalidAndFocus(document.getElementById('onboard-stage'), 'من فضلك اختر المرحلة الدراسية');
            return;
        }
        
        if (stage === 'جامعة') {
            spec = document.getElementById('onboard-uni').value.trim();
        } else if (stage === 'ابتدائي' || stage === 'إعدادي' || stage === 'ثانوي') {
            spec = document.getElementById('onboard-year').value;
        }
        
        let codeInput = document.getElementById('onboard-teacher-code');
        if (codeInput) tCode = codeInput.value.trim().toUpperCase();
        if (tCode) {
            if (!/^T-[A-Z0-9]{3,12}$/i.test(tCode)) {
                markFieldInvalidAndFocus(codeInput, 'كود المعلم غير صحيح! الصيغة الصحيحة تبدأ بـ T- متبوعة بأرقام أو حروف (مثال: T-1234)، أو اترك الخانة فارغة.');
                return;
            }
            const localOwnCode = (localStorage.getItem('study_teacher_code') || '').trim().toUpperCase();
            if (tCode !== localOwnCode && typeof db !== 'undefined' && db) {
                try {
                    const uCheck = await ensureFirebaseAuth();
                    if (uCheck) {
                        const [exSnap, stSnap] = await Promise.all([
                            db.collection('published_exams').where('teacherCode', '==', tCode).limit(1).get().catch(() => null),
                            db.collection('teachers').doc(tCode).collection('students').limit(1).get().catch(() => null)
                        ]);
                        const foundInExams = !!(exSnap && !exSnap.empty);
                        const foundInTeachers = !!(stSnap && !stSnap.empty);
                        if ((exSnap || stSnap) && !foundInExams && !foundInTeachers) {
                            markFieldInvalidAndFocus(codeInput, 'كود المعلم (' + tCode + ') غير موجود أو غير مسجل! تأكد من الكود من معلمك أو اترك الخانة فارغة.');
                            return;
                        }
                    }
                } catch (e) {}
            }
        }
        
    } else if (role === 'teacher') {
        let subjInput = document.getElementById('onboard-teacher-subject');
        if (!subjInput || !subjInput.value.trim()) { alert('من فضلك أدخل المواد التي تدرسها'); return; }
        
        let checkboxes = document.querySelectorAll('.t-stage-cb:checked');
        if (checkboxes.length === 0) { alert('من فضلك اختر مرحلة دراسية واحدة على الأقل'); return; }
        
        let selectedStages = Array.from(checkboxes).map(cb => cb.value).join('، ');
        
        stage = selectedStages;
        spec = subjInput.value.trim();
        generatedTeacherCode = 'T-' + Math.floor(1000 + Math.random() * 9000);
    }
    
    // Switching or onboarding a fresh in-app account must clear any previous Owner Firebase session
    localStorage.removeItem('study_admin_owner_userid');
    localStorage.removeItem('study_admin_owner_email');
    if (auth && window.isAdminAuthenticated()) {
        try { await auth.signOut(); } catch (e) {}
    }
    if (auth && !auth.currentUser) {
        try { await ensureFirebaseAuth(); } catch (e) {}
    }

    studyUsername = name;
    studyStage = stage || 'غير محدد';
    studySpecialty = spec || 'غير محدد';
    
    if (auth && auth.currentUser && auth.currentUser.uid && !window.isAdminAuthenticated()) {
        studyUserId = auth.currentUser.uid;
    } else if (!studyUserId) {
        studyUserId = 'user_' + Date.now().toString();
    }
    
    localStorage.setItem('study_username', studyUsername);
    localStorage.setItem('study_userid', studyUserId);
    localStorage.setItem('study_stage', studyStage);
    if (role === 'student' && typeof window.applyEducationalStageCustomization === 'function') {
        window.applyEducationalStageCustomization(studyStage);
    }
    localStorage.setItem('study_specialty', studySpecialty);
    localStorage.setItem('study_role', role);
    localStorage.setItem('study_app_version', APP_VERSION);
    localStorage.setItem('study_first_joined', new Date().toISOString());
    localStorage.setItem('study_last_login_time', new Date().toISOString());
    localStorage.setItem('study_login_count', '1');
    sessionStorage.setItem('study_session_logged', 'true');
    
    // Platform detection
    const isCapacitorNative = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
    const isAndroidUA = /Android/i.test(navigator.userAgent);
    const isCapacitorScheme = window.location.protocol === 'capacitor:' || (window.location.protocol === 'https:' && window.location.hostname === 'localhost');
    const isAndroid = isCapacitorNative || (isAndroidUA && isCapacitorScheme);
    let platformName = isAndroid ? 'تطبيق الأندرويد 📱 (APK)' : (/iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'آيفون / iOS 🍏' : (/Windows/i.test(navigator.userAgent) ? 'كمبيوتر ويندوز 💻' : 'متصفح الويب 🌐'));
    localStorage.setItem('study_platform_name', platformName);
    localStorage.setItem('study_is_android', isAndroid ? 'true' : 'false');
    
    if (role === 'student' && tCode) localStorage.setItem('study_my_teacher_code', tCode);
    if (role === 'teacher') {
        localStorage.setItem('study_teacher_code', generatedTeacherCode);
        if (typeof db !== 'undefined' && db) {
            ensureFirebaseAuth().then(u => {
                if (!u) return;
                db.collection('teachers').doc(generatedTeacherCode).collection('students').doc('_teacher_meta').set({
                    isTeacherMeta: true,
                    teacherName: stripTeacherHonorific(name),
                    teacherCode: generatedTeacherCode,
                    ownerUid: u.uid || '',
                    updatedAt: new Date().toISOString()
                }).catch(() => {});
            }).catch(() => {});
        }
    }
    
    let initialLogs = [{
        action: '🎉 تسجيل جديد واكتمال الإعداد',
        duration: role === 'teacher' ? 'مدرس' : ('طالب - ' + studyStage),
        time: new Date().toLocaleString('ar-EG')
    }];
    localStorage.setItem('study_usage_logs', JSON.stringify(initialLogs));
    
    let modal = document.getElementById('onboarding-modal');
    if (modal) modal.style.display = 'none';
    
    if (typeof logAppActivity === 'function') {
        if (role === 'teacher') {
            logAppActivity('teacher', 'account', 'انضمام معلم جديد للمنصة 🎉', 'انضم الأستاذ (' + name + ') مدرساً لمادة (' + spec + ') بالمراحل (' + stage + ') بكود معتمد: [' + generatedTeacherCode + '].', { 'المعلم': name, 'المادة': spec, 'المراحل': stage, 'الكود': generatedTeacherCode }, 'fa-solid fa-chalkboard-user', '#ffa502');
        } else {
            logAppActivity('student', 'account', 'انضمام طالب جديد للتطبيق 🎓', 'انضم الطالب الجديد (' + name + ') بالمرحلة (' + stage + (spec ? ' - ' + spec : '') + ')' + (tCode ? ' وربط حسابه بكود المعلم: ' + tCode : '') + '.', { 'الطالب': name, 'المرحلة': stage, 'التخصص': spec || 'عام', 'المعلم المرتبط': tCode || 'بدون' }, 'fa-solid fa-user-graduate', '#00e5ff');
        }
    }
    if (typeof syncToCloud === 'function') syncToCloud();

    let pendingExamAfterOnboard = '';
    try {
        pendingExamAfterOnboard = window._pendingExamCode || sessionStorage.getItem('study_pending_exam_code') || normalizeExamCodeInput(new URLSearchParams(window.location.search).get('exam') || '');
    } catch (e) {}

    if (role === 'student' && pendingExamAfterOnboard) {
        sessionStorage.setItem('study_pending_exam_code', pendingExamAfterOnboard);
        sessionStorage.setItem('study_skip_intro_overlays_for_exam', '1');
        localStorage.removeItem('study_needs_first_tour');
        // Ensure ?exam= remains in URL across reload cleanly
        try {
            const nextUrl = new URL(window.location.href);
            if (nextUrl.searchParams.get('exam') !== pendingExamAfterOnboard) {
                nextUrl.searchParams.set('exam', pendingExamAfterOnboard);
                window.location.href = nextUrl.toString();
                return;
            }
        } catch (e) {}
    } else {
        localStorage.setItem('study_needs_first_tour', 'true');
    }
    
    if (role === 'teacher') {
        if (typeof window.openTeacherCodeWelcomeModal === 'function') {
            window.openTeacherCodeWelcomeModal(name, generatedTeacherCode);
        }
        return;
    }

    setTimeout(() => {
        window.location.reload();
    }, pendingExamAfterOnboard ? 250 : 800);
};

window.openTeacherCodeWelcomeModal = function(name, code) {
    const nameEl = document.getElementById('welcome-teacher-name');
    const codeEl = document.getElementById('welcome-teacher-code-text');
    const copiedEl = document.getElementById('welcome-code-copied-msg');
    if (nameEl) nameEl.innerText = name || localStorage.getItem('study_username') || 'المعلم';
    if (codeEl) codeEl.innerText = code || localStorage.getItem('study_teacher_code') || '';
    if (copiedEl) copiedEl.style.display = 'none';
    if (typeof openModal === 'function') openModal('teacher-code-welcome-modal');
    if (typeof window.syncInstallBannersVisibility === 'function') window.syncInstallBannersVisibility();
};

window.copyTeacherCodeFromWelcome = function() {
    const code = localStorage.getItem('study_teacher_code') || document.getElementById('welcome-teacher-code-text')?.innerText || '';
    if (!code) return;
    const markCopied = () => {
        const msgEl = document.getElementById('welcome-code-copied-msg');
        if (msgEl) msgEl.style.display = 'block';
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(markCopied).catch(() => {
            prompt('انسخ كود المدرس الخاص بك:', code);
        });
    } else {
        prompt('انسخ كود المدرس الخاص بك:', code);
    }
};

window.finishTeacherOnboardingCodeModal = function() {
    const m = document.getElementById('teacher-code-welcome-modal');
    if (m) m.style.display = 'none';
    if (typeof window.initRoleInterface === 'function') window.initRoleInterface();
    if (typeof window.switchPage === 'function') window.switchPage('teacher-dashboard', false);
    if (typeof window.switchTeacherTab === 'function') window.switchTeacherTab('overview');
    if (typeof window.syncInstallBannersVisibility === 'function') window.syncInstallBannersVisibility();
};

// Automatic Login Session Tracker for Every App Opening
function trackLoginSession() {
    try {
        if (!studyUserId) return;
        
        if (!localStorage.getItem('study_first_joined')) {
            localStorage.setItem('study_first_joined', new Date().toISOString());
        }
        
        const isCapacitorNative = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
        const isAndroidUA = /Android/i.test(navigator.userAgent);
        const isCapacitorScheme = window.location.protocol === 'capacitor:' || (window.location.protocol === 'https:' && window.location.hostname === 'localhost');
        const isAndroid = isCapacitorNative || (isAndroidUA && isCapacitorScheme);
        let platformName = isAndroid ? 'تطبيق الأندرويد 📱 (APK)' : (/iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'آيفون / iOS 🍏' : (/Windows/i.test(navigator.userAgent) ? 'كمبيوتر ويندوز 💻' : 'متصفح الويب 🌐'));
        localStorage.setItem('study_platform_name', platformName);
        localStorage.setItem('study_is_android', isAndroid ? 'true' : 'false');
        
        const alreadyLoggedThisSession = sessionStorage.getItem('study_session_logged');
        const nowIso = new Date().toISOString();
        
        if (!alreadyLoggedThisSession) {
            sessionStorage.setItem('study_session_logged', 'true');
            let loginCount = parseInt(localStorage.getItem('study_login_count') || '0', 10) + 1;
            localStorage.setItem('study_login_count', loginCount.toString());
            localStorage.setItem('study_last_login_time', nowIso);
            
            let logs = JSON.parse(localStorage.getItem('study_usage_logs') || '[]');
            logs.push({
                action: '🚀 فتح التطبيق ودخول جلسة جديدة',
                duration: platformName,
                time: new Date().toLocaleString('ar-EG')
            });
            if (logs.length > 30) logs = logs.slice(logs.length - 30);
            localStorage.setItem('study_usage_logs', JSON.stringify(logs));
            if (typeof logAppActivity === 'function') {
                const uRole = localStorage.getItem('study_role') || 'student';
                const uName = localStorage.getItem('study_username') || 'مستخدم';
                logAppActivity(uRole, 'session', 'تسجيل دخول نشط (' + platformName + ') 🚀', 'فتح المستخدم (' + uName + ') التطبيق عبر ' + platformName + ' وبدأ جلسة جديدة.', { 'المستخدم': uName, 'المنصة': platformName, 'عدد مرات الدخول': loginCount }, 'fa-solid fa-right-to-bracket', uRole === 'teacher' ? '#ffa502' : '#00e5ff');
            }
        }
        
        if (typeof syncToCloud === 'function') syncToCloud();
    } catch (e) {
        console.error('Error tracking login session:', e);
    }
}
window.trackLoginSession = trackLoginSession;

if (studyUserId) {
    trackLoginSession();
    setTimeout(() => { if (typeof syncToCloud === 'function') syncToCloud(); }, 2500);
}

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && studyUserId) {
        if (typeof syncToCloud === 'function') syncToCloud();
    }
});

// --- State & Local Storage ---

window.logUsage = (action, duration = '') => {
    try {
        let logs = JSON.parse(localStorage.getItem('study_usage_logs') || '[]');
        logs.push({ action, duration, time: new Date().toLocaleString('ar-EG') });
        if(logs.length > 30) logs = logs.slice(logs.length - 30); // keep last 30
        localStorage.setItem('study_usage_logs', JSON.stringify(logs));
        setTimeout(() => { if (typeof syncToCloud === 'function') syncToCloud(); }, 1000);
    } catch(e) {}
};

let subjects = JSON.parse(localStorage.getItem('study_subjects')) || [];
let classes = JSON.parse(localStorage.getItem('study_classes')) || [];
let tasks = JSON.parse(localStorage.getItem('study_tasks')) || [];
let exams = JSON.parse(localStorage.getItem('study_exams')) || [];
let flashcards = JSON.parse(localStorage.getItem('study_flashcards')) || [];
let geminiApiKey = localStorage.getItem('study_gemini_api') || '';
let groqApiKey = localStorage.getItem('study_groq_api') || '';
let aiProvider = localStorage.getItem('study_ai_provider') || 'gemini';
// Set User Name in Dashboard
document.addEventListener('DOMContentLoaded', () => {
    initChallengeDashboard();
    initBadges();

    // Interactive Background Glow (Desktop mouse only to keep mobile 100% lag-free)
    if (window.innerWidth > 900) {
        document.addEventListener('mousemove', (e) => {
            if(document.body.getAttribute('data-theme') === 'dark') {
                document.body.style.setProperty('--mouse-x', e.clientX + 'px');
                document.body.style.setProperty('--mouse-y', e.clientY + 'px');
            }
        }, {passive: true});
    }

    setupVoiceRecognition();
    
    // Setup AI Settings inputs
    const providerSelect = document.getElementById('ai-provider-select');
    if (providerSelect) providerSelect.value = aiProvider;
    
    const geminiInput = document.getElementById('gemini-api-key-input');
    if (geminiInput) geminiInput.value = geminiApiKey;
    
    const groqInput = document.getElementById('groq-api-key-input');
    if (groqInput) groqInput.value = groqApiKey;
    
    if(window.toggleApiInputs) toggleApiInputs();
    if(typeof window.updateAiServerStatusUI === 'function') window.updateAiServerStatusUI();
    if (studyUsername && document.getElementById('welcome-user')) {
        document.getElementById('welcome-user').innerText = studyUsername;
    }
});

const daysOfWeek = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

document.body.setAttribute('data-theme', 'dark');

function saveData() {
    localStorage.setItem('study_subjects', JSON.stringify(subjects));
    localStorage.setItem('study_classes', JSON.stringify(classes));
    localStorage.setItem('study_tasks', JSON.stringify(tasks));
    localStorage.setItem('study_exams', JSON.stringify(exams));
    localStorage.setItem('study_flashcards', JSON.stringify(flashcards));
    renderAll();
    syncToCloud();
}

async function syncToCloud() {
    if (!db) return;
    try {
        if (auth && !auth.currentUser) {
            await ensureFirebaseAuth();
        }
        const isOwner = window.isAdminAuthenticated();
        let targetDocId = studyUserId;
        if (auth && auth.currentUser && !isOwner) {
            targetDocId = auth.currentUser.uid;
            if (studyUserId !== targetDocId) {
                studyUserId = targetDocId;
                localStorage.setItem('study_userid', studyUserId);
            }
        }
        if (!targetDocId) return;

        const rawName = (studyUsername || localStorage.getItem('study_username') || '').trim();
        const firstOrAlias = rawName ? rawName.split(/\s+/)[0] : 'طالب';
        const xpVal = parseInt(localStorage.getItem('study_challenges_xp') || localStorage.getItem('study_user_xp') || '0', 10) || 0;
        const streakVal = parseInt(localStorage.getItem('study_streak_count') || '0', 10) || 0;

        // Upload strictly minimal privacy-preserving fields only
        const payload = {
            studyUserId: targetDocId,
            name: firstOrAlias,
            stage: studyStage || localStorage.getItem('study_stage') || 'غير محدد',
            xp: xpVal,
            streak: streakVal,
            lastLogin: localStorage.getItem('study_last_login_time') || new Date().toISOString(),
            hasAiKey: !!(localStorage.getItem('study_gemini_api') || localStorage.getItem('study_groq_api'))
        };

        db.collection('users_data').doc(targetDocId).set(payload, { merge: true })
            .catch(e => console.log("Cloud sync error: ", e));
    } catch(e) {
        console.error("syncToCloud exception: ", e);
    }
}

window.restoreFromCloud = async function() {
    if (!db) {
        alert('تعذر الاتصال بقاعدة البيانات السحابية حالياً. يرجى التحقق من اتصال الإنترنت.');
        return;
    }
    try {
        const user = await ensureFirebaseAuth();
        const isOwner = window.isAdminAuthenticated();
        const targetDocId = (user && user.uid && !isOwner) ? user.uid : (localStorage.getItem('study_userid') || studyUserId);

        if (!targetDocId) {
            alert('لا يوجد معرف حساب مسجل على هذا الجهاز للاسترجاع من السحابة.');
            return;
        }

        const docSnap = await db.collection('users_data').doc(targetDocId).get();
        if (!docSnap.exists) {
            alert('لم يتم العثور على بيانات محفوظة لهذا الحساب في السحابة حتى الآن.');
            return;
        }

        const cloudData = docSnap.data() || {};
        const cloudName = cloudData.name || 'غير محدد';
        const cloudStage = cloudData.stage || 'غير محدد';
        const cloudXp = parseInt(cloudData.xp || 0, 10) || 0;
        const cloudStreak = parseInt(cloudData.streak || 0, 10) || 0;

        const proceed = confirm(
            'تم العثور على بيانات محفوظة في السحابة:\n' +
            '• الاسم: ' + cloudName + '\n' +
            '• الصف: ' + cloudStage + '\n' +
            '• النقاط: ' + cloudXp + ' XP\n' +
            '• سلسلة الحماسة: ' + cloudStreak + ' يوم\n\n' +
            'هل تريدين/تريد استرجاع هذه البيانات ودمجها مع بياناتك المحلية؟'
        );
        if (!proceed) return;

        // Merge minimal profile & progress without wiping local subjects/tasks/API keys
        studyUserId = targetDocId;
        localStorage.setItem('study_userid', studyUserId);

        const localName = (localStorage.getItem('study_username') || '').trim();
        if ((!localName || localName === 'طالب') && cloudData.name && cloudData.name !== 'بدون اسم') {
            studyUsername = String(cloudData.name);
            localStorage.setItem('study_username', studyUsername);
        }

        if (cloudData.stage && cloudData.stage !== 'غير محدد') {
            studyStage = String(cloudData.stage);
            localStorage.setItem('study_stage', studyStage);
        }

        const localXp = parseInt(localStorage.getItem('study_challenges_xp') || localStorage.getItem('study_user_xp') || '0', 10) || 0;
        const mergedXp = Math.max(localXp, cloudXp);
        localStorage.setItem('study_challenges_xp', mergedXp.toString());
        localStorage.setItem('study_user_xp', mergedXp.toString());

        const localStreak = parseInt(localStorage.getItem('study_streak_count') || '0', 10) || 0;
        const mergedStreak = Math.max(localStreak, cloudStreak);
        if (mergedStreak > 0) {
            localStorage.setItem('study_streak_count', mergedStreak.toString());
        }

        if (cloudData.lastLogin) {
            localStorage.setItem('study_last_login_time', String(cloudData.lastLogin));
        }

        // Backward-compatible array merge if an older cloud document contains study items
        const mergeById = (localArr, cloudArr) => {
            if (!Array.isArray(cloudArr)) return localArr;
            const existingIds = new Set(localArr.map(item => item && item.id).filter(Boolean));
            const merged = [...localArr];
            cloudArr.forEach(item => {
                if (item && typeof item === 'object' && (!item.id || !existingIds.has(item.id))) {
                    merged.push(item);
                }
            });
            return merged;
        };

        if (Array.isArray(cloudData.subjects)) {
            subjects = mergeById(subjects, cloudData.subjects);
            localStorage.setItem('study_subjects', JSON.stringify(subjects));
        }
        if (Array.isArray(cloudData.classes)) {
            classes = mergeById(classes, cloudData.classes);
            localStorage.setItem('study_classes', JSON.stringify(classes));
        }
        if (Array.isArray(cloudData.tasks)) {
            tasks = mergeById(tasks, cloudData.tasks);
            localStorage.setItem('study_tasks', JSON.stringify(tasks));
        }
        if (Array.isArray(cloudData.exams)) {
            exams = mergeById(exams, cloudData.exams);
            localStorage.setItem('study_exams', JSON.stringify(exams));
        }
        if (Array.isArray(cloudData.flashcards)) {
            flashcards = mergeById(flashcards, cloudData.flashcards);
            localStorage.setItem('study_flashcards', JSON.stringify(flashcards));
        }

        localStorage.setItem('study_app_version', APP_VERSION);

        if (typeof renderAll === 'function') renderAll();
        if (typeof initChallengeDashboard === 'function') initChallengeDashboard();
        if (typeof window.initRoleInterface === 'function') window.initRoleInterface();

        const mName = document.getElementById('mobile-welcome-name');
        if (mName && studyUsername) mName.innerText = studyUsername;
        const sName = document.getElementById('sidebar-user-name');
        if (sName && studyUsername) sName.innerText = studyUsername;
        const sStage = document.getElementById('sidebar-user-stage');
        if (sStage && studyStage) sStage.innerText = studyStage;

        alert('تم استرجاع ودمج بياناتك من السحابة بنجاح! ☁️✅');
    } catch (err) {
        console.error('restoreFromCloud error:', err);
        alert('تعذر استرجاع البيانات من السحابة حالياً. تأكد من صلاحيات الحساب والاتصال بالإنترنت وحاول مرة أخرى.');
    }
};
// --- Navigation ---

// --- SPA History Navigation ---

// ==========================================================================
// 🌟 CALM DASHBOARD CONTROLLER (Tab Switcher & Live Portal Stats)
// ==========================================================================

window.switchDashboardTab = function(tabName) {
    const paneToday = document.getElementById('dash-tab-pane-today');
    const paneTools = document.getElementById('dash-tab-pane-tools');
    const btnToday = document.getElementById('dash-tab-btn-today');
    const btnTools = document.getElementById('dash-tab-btn-tools');

    if (tabName === 'today') {
        if (paneToday) paneToday.style.display = 'block';
        if (paneTools) paneTools.style.display = 'none';
        if (btnToday) btnToday.classList.add('active');
        if (btnTools) btnTools.classList.remove('active');
    } else {
        if (paneToday) paneToday.style.display = 'none';
        if (paneTools) paneTools.style.display = 'block';
        if (btnToday) btnToday.classList.remove('active');
        if (btnTools) btnTools.classList.add('active');
    }
};

window.updateDashboardPortalStats = function() {
    try {
        const statClasses = document.getElementById('portal-stat-classes');
        const statStreak = document.getElementById('portal-stat-streak');
        const statTasks = document.getElementById('portal-stat-tasks');
        const statExams = document.getElementById('portal-stat-exams');

        if (statClasses && typeof classes !== 'undefined') {
            statClasses.innerText = (classes.length > 0 ? (classes.length + ' حصص مسجلة') : 'تنظيم المواعيد');
        }

        if (statStreak) {
            const streak = localStorage.getItem('study_streak_days') || '1';
            statStreak.innerText = streak + ' يوم التزام 🔥';
        }

        if (statTasks && typeof tasks !== 'undefined') {
            const todayStr = new Date().toISOString().split('T')[0];
            const pending = tasks.filter(t => !t.completed).length;
            statTasks.innerText = pending > 0 ? (pending + ' مهام متبقية') : 'كل المهام منجزة ✨';
        }

        if (statExams && typeof exams !== 'undefined') {
            statExams.innerText = (exams.length > 0 ? (exams.length + ' مواعيد قادمة') : 'بنك الامتحانات');
        }

        if (typeof window.updateStudentJourneyCard === 'function') {
            window.updateStudentJourneyCard();
        }
    } catch(e) {
        console.warn('Portal stats update warning:', e);
    }
};

window.switchPage = function(pageId, pushToHistory = true) {
    // Strictly guard Admin Surveillance page behind Owner Account + Firebase Owner Auth
    if (pageId === 'admin' && !window.isCurrentInAppAccountOwner()) {
        const curRole = localStorage.getItem('study_role') || 'student';
        if (typeof window.openAdminAuth === 'function' && window.isAdminAuthenticated()) {
            window.openAdminAuth();
            return;
        }
        if (curRole === 'teacher') pageId = 'teacher-dashboard';
        else pageId = 'dashboard';
    }

    // If navigating away from AI assistant, auto-stop any running voice speech
    if (typeof window.stopHumanVoice === 'function') { window.stopHumanVoice(); }
    if (pageId !== 'ai-assistant' && window.speechSynthesis && window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
        window._aiSpeechChunks = [];
        window._aiSpeechChunkIdx = 0;
        const speakBtn = document.getElementById('btn-speak-ai');
        if (speakBtn) {
            speakBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i> استماع صوتي 🔊';
            speakBtn.style.background = 'rgba(0,229,255,0.15)';
            speakBtn.style.borderColor = '#00e5ff';
            speakBtn.style.color = '#00e5ff';
        }
    }
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active-page'));
    document.querySelectorAll('.nav-links li, .mobile-bottom-nav .nav-item').forEach(n => n.classList.remove('active'));
    
    // Strict Teacher Section Isolation
    const currentRole = localStorage.getItem('study_role') || 'student';
    if (pageId === 'teacher-dashboard' && currentRole !== 'teacher') {
        pageId = 'dashboard';
    }
    const tDash = document.getElementById('teacher-dashboard');
    if (tDash) {
        if (currentRole === 'teacher' && pageId === 'teacher-dashboard') {
            tDash.style.removeProperty('display');
        } else if (currentRole !== 'teacher') {
            tDash.style.setProperty('display', 'none', 'important');
        }
    }

    const pageObj = document.getElementById(pageId);
    if (pageObj) {
        pageObj.classList.add('active-page');
    } else {
        const fallbackPage = document.getElementById(currentRole === 'teacher' ? 'teacher-dashboard' : 'dashboard');
        if (fallbackPage) fallbackPage.classList.add('active-page');
    }
    
    const topNav = document.querySelector(`.nav-links li[data-page="${pageId}"]`);
    const botNav = document.querySelector(`.mobile-bottom-nav .nav-item[data-page="${pageId}"]`);
    if(topNav) {
        topNav.classList.add('active');
        // Auto-expand parent collapsible section if currently closed
        try {
            const parentBody = topNav.closest('.nav-category-body');
            if (parentBody && !parentBody.classList.contains('open')) {
                const catId = parentBody.id.replace('body-', '');
                if (typeof window.toggleNavCategory === 'function') {
                    window.toggleNavCategory(catId, true);
                }
            }
        } catch(e) {}
    }
    if(botNav) {
        botNav.classList.add('active');
    } else if (pageId === 'tasks') {
        const schedBotNav = document.querySelector(`.mobile-bottom-nav .nav-item[data-page="schedule"]`);
        if (schedBotNav) schedBotNav.classList.add('active');
    }
    
    if (pushToHistory) {
        history.pushState({ page: pageId }, '', '#' + pageId);
    }
};

// --- Collapsible Accordion Logic for Student Sidebar ---
window.toggleNavCategory = function(catId, forceOpen = null) {
    try {
        const header = document.getElementById('header-' + catId);
        const body = document.getElementById('body-' + catId);
        if (!body) return;

        const isOpen = body.classList.contains('open');
        const shouldOpen = (forceOpen !== null) ? forceOpen : !isOpen;

        if (shouldOpen) {
            body.classList.add('open');
            if (header) header.classList.add('open');
        } else {
            body.classList.remove('open');
            if (header) header.classList.remove('open');
        }
    } catch(e) {
        console.error('Error toggling nav category:', e);
    }
};

window.addEventListener('popstate', (e) => {
    if (e.state && e.state.page) {
        window.switchPage(e.state.page, false);
    } else {
        const hash = window.location.hash.replace('#', '');
        if(hash) {
            window.switchPage(hash, false);
        } else {
            window.switchPage('dashboard', false);
        }
    }
});

// Update initial load (wait for persisted Firebase Auth state before resolving #admin hash)
window.addEventListener('load', async () => {
    const hash = window.location.hash.replace('#', '');
    if (hash === 'admin' && window._authStateReadyPromise) {
        await Promise.race([window._authStateReadyPromise, new Promise(r => setTimeout(r, 2500))]);
    }
    window.syncAdminUiAccess();
    if (hash && document.getElementById(hash)) {
        if (hash === 'admin') {
            if (window.isCurrentInAppAccountOwner()) {
                goToSurveillanceBasePage();
            }
            return;
        }
        window.switchPage(hash, false);
    }
});

const navItems = document.querySelectorAll('.nav-links li[data-page]');
const pages = document.querySelectorAll('.page');
navItems.forEach(item => {
    item.addEventListener('click', () => {
        const targetId = item.getAttribute('data-page');
        if (targetId === 'admin' && !window.isCurrentInAppAccountOwner()) {
            if (typeof window.openAdminAuth === 'function') window.openAdminAuth();
            return;
        }
        navItems.forEach(n => n.classList.remove('active'));
        pages.forEach(p => p.classList.remove('active-page'));
        item.classList.add('active');
        const targetP = document.getElementById(targetId); if (targetP) targetP.classList.add('active-page');
    });
});

// --- Modals & Banner/Guide Gating ---
window.isGuideOrTourActive = function() {
    const isVisible = (id) => {
        const el = document.getElementById(id);
        if (!el) return false;
        const d = window.getComputedStyle ? getComputedStyle(el).display : el.style.display;
        return !!d && d !== 'none';
    };
    const role = localStorage.getItem('study_role') || 'student';
    const pendingTeacherGuide = role === 'teacher' && localStorage.getItem('study_teacher_v21_update_announced') !== 'true';
    return isVisible('onboarding-modal') ||
           isVisible('teacher-code-welcome-modal') ||
           isVisible('teacher-guide-modal') ||
           isVisible('app-guide-modal') ||
           isVisible('interactive-tour-overlay') ||
           isVisible('welcome-quote-overlay') ||
           pendingTeacherGuide;
};

window.syncInstallBannersVisibility = function() {
    const dismissed = localStorage.getItem('pwa_banner_dismissed') === 'true' || !!localStorage.getItem('study_apk_banner_dismissed');
    const isNative = typeof isNativeAndroidApp === 'function' ? isNativeAndroidApp() : false;
    const blocked = window.isGuideOrTourActive();

    const promoBanner = document.getElementById('apk-promo-banner');
    if (promoBanner) {
        promoBanner.style.display = (!isNative && !dismissed && !blocked) ? 'flex' : 'none';
    }
    const legacyBanner = document.getElementById('install-banner');
    if (legacyBanner) {
        legacyBanner.style.display = 'none';
    }
};

window.closeWelcomeQuoteOverlay = function() {
    const el = document.getElementById('welcome-quote-overlay');
    if (el) el.style.display = 'none';
    if (typeof window.syncInstallBannersVisibility === 'function') {
        setTimeout(window.syncInstallBannersVisibility, 150);
    }
};

window.openModal = id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'flex';
    if (id === 'ai-schedule-modal') {
        const loadEl = document.getElementById('ai-schedule-loading');
        if (loadEl) loadEl.style.display = 'none';
        const errEl = document.getElementById('ai-schedule-error');
        if (errEl) {
            errEl.style.display = 'none';
            errEl.innerHTML = '';
        }
        const subBtn = document.querySelector('#ai-schedule-form button[type="submit"]');
        if (subBtn) subBtn.disabled = false;
    }
    if (typeof window.syncInstallBannersVisibility === 'function') window.syncInstallBannersVisibility();
};
window.closeModal = id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
    if (id === 'student-online-exam-modal') {
        window._examLaunchActive = false;
    }
    if (id === 'teacher-guide-modal') {
        localStorage.setItem('study_teacher_guide_seen', 'true');
        localStorage.setItem('study_teacher_v21_update_announced', 'true');
    }
    if (id === 'app-guide-modal') {
        localStorage.setItem('study_quick_guide_seen', 'true');
        localStorage.removeItem('study_needs_first_tour');
        const wasBlockingQuote = sessionStorage.getItem('study_guide_blocking_quote') === '1';
        sessionStorage.removeItem('study_guide_blocking_quote');
        const examBlockingOverlay = !!(
            window._examLaunchActive ||
            window._pendingExamCode ||
            sessionStorage.getItem('study_pending_exam_code') ||
            (document.getElementById('student-online-exam-modal') && document.getElementById('student-online-exam-modal').style.display !== 'none')
        );
        if (wasBlockingQuote && !window._launchingStudentTour && !examBlockingOverlay && localStorage.getItem('study_role') !== 'teacher') {
            const qText = document.getElementById('quote-text');
            const qOverlay = document.getElementById('welcome-quote-overlay');
            if (qText && qOverlay && typeof welcomeQuotes !== 'undefined' && Array.isArray(welcomeQuotes) && welcomeQuotes.length > 0) {
                qText.innerText = welcomeQuotes[Math.floor(Math.random() * welcomeQuotes.length)];
                qOverlay.style.display = 'flex';
            }
        }
        window._launchingStudentTour = false;
    }
    if (typeof window.syncInstallBannersVisibility === 'function') {
        setTimeout(window.syncInstallBannersVisibility, 150);
    }
};
window.onclick = e => {
    if (e.target && e.target.classList && e.target.classList.contains('modal')) {
        if (e.target.id === 'teacher-code-welcome-modal') {
            window.finishTeacherOnboardingCodeModal();
            return;
        }
        window.closeModal(e.target.id);
    }
};

// --- Date Utils ---
function getTodayInfo() {
    const today = new Date();
    const dayIndex = today.getDay();
    const dateString = today.toISOString().split('T')[0];
    const arabicDate = today.toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    return { dayIndex, dateString, arabicDate, today };
}
document.getElementById('current-date').innerText = getTodayInfo().arabicDate;
function getSubject(id) { return subjects.find(s => s.id === id); }

// --- Render Functions ---
// --- Grade Subject Presets Data ---
const GRADE_PRESETS = {
    'thanawya_sci': {
        name: 'تالتة ثانوي (علمي علوم)',
        subjects: [
            { name: 'اللغة العربية', color: '#ff4757' },
            { name: 'اللغة الإنجليزية', color: '#2ed573' },
            { name: 'اللغة الأجنبية الثانية', color: '#ffa502' },
            { name: 'الأحياء', color: '#2bcbba' },
            { name: 'الجيولوجيا وعلوم البيئة', color: '#eb3b5a' },
            { name: 'الكيمياء', color: '#3867d6' },
            { name: 'الفيزياء', color: '#8854d0' }
        ]
    },
    'thanawya_math': {
        name: 'تالتة ثانوي (علمي رياضة)',
        subjects: [
            { name: 'اللغة العربية', color: '#ff4757' },
            { name: 'اللغة الإنجليزية', color: '#2ed573' },
            { name: 'اللغة الأجنبية الثانية', color: '#ffa502' },
            { name: 'الكيمياء', color: '#3867d6' },
            { name: 'الفيزياء', color: '#8854d0' },
            { name: 'الجبر والهندسة الفراغية', color: '#0fb9b1' },
            { name: 'التفاضل والتكامل', color: '#4b7bec' },
            { name: 'الاستاتيكا والديناميكا (الميكانيكا)', color: '#fa8231' }
        ]
    },
    'thanawya_lit': {
        name: 'تالتة ثانوي (أدبي)',
        subjects: [
            { name: 'اللغة العربية', color: '#ff4757' },
            { name: 'اللغة الإنجليزية', color: '#2ed573' },
            { name: 'اللغة الأجنبية الثانية', color: '#ffa502' },
            { name: 'التاريخ', color: '#fd9644' },
            { name: 'الجغرافيا السياسية', color: '#20bf6b' },
            { name: 'علم النفس والاجتماع', color: '#a55eea' },
            { name: 'الفلسفة والمنطق', color: '#fc5c65' }
        ]
    },
    'sec_1': {
        name: 'أولى ثانوي عام',
        subjects: [
            { name: 'اللغة العربية', color: '#ff4757' },
            { name: 'اللغة الإنجليزية', color: '#2ed573' },
            { name: 'اللغة الأجنبية الثانية', color: '#ffa502' },
            { name: 'الرياضيات', color: '#4b7bec' },
            { name: 'العلوم المتكاملة', color: '#2bcbba' },
            { name: 'التاريخ', color: '#fd9644' },
            { name: 'الجغرافيا', color: '#20bf6b' },
            { name: 'الفلسفة والتفكير العلمي', color: '#a55eea' }
        ]
    },
    'sec_2_sci': {
        name: 'تانية ثانوي (علمي)',
        subjects: [
            { name: 'اللغة العربية', color: '#ff4757' },
            { name: 'اللغة الإنجليزية', color: '#2ed573' },
            { name: 'اللغة الأجنبية الثانية', color: '#ffa502' },
            { name: 'الرياضيات البحتة', color: '#4b7bec' },
            { name: 'تطبيقات الرياضيات (الميكانيكا)', color: '#0fb9b1' },
            { name: 'الفيزياء', color: '#8854d0' },
            { name: 'الكيمياء', color: '#3867d6' },
            { name: 'الأحياء', color: '#2bcbba' }
        ]
    },
    'sec_2_lit': {
        name: 'تانية ثانوي (أدبي)',
        subjects: [
            { name: 'اللغة العربية', color: '#ff4757' },
            { name: 'اللغة الإنجليزية', color: '#2ed573' },
            { name: 'اللغة الأجنبية الثانية', color: '#ffa502' },
            { name: 'الرياضيات العامة', color: '#4b7bec' },
            { name: 'التاريخ', color: '#fd9644' },
            { name: 'الجغرافيا', color: '#20bf6b' },
            { name: 'علم النفس والاجتماع', color: '#a55eea' },
            { name: 'الفلسفة والمنطق', color: '#fc5c65' }
        ]
    },
    'prep': {
        name: 'المرحلة الإعدادية',
        subjects: [
            { name: 'اللغة العربية', color: '#ff4757' },
            { name: 'اللغة الإنجليزية', color: '#2ed573' },
            { name: 'الرياضيات', color: '#4b7bec' },
            { name: 'العلوم', color: '#2bcbba' },
            { name: 'الدراسات الاجتماعية', color: '#fa8231' },
            { name: 'التربية الدينية', color: '#20bf6b' },
            { name: 'الكمبيوتر وتكنولوجيا المعلومات', color: '#8854d0' }
        ]
    },
    'uni': {
        name: 'المرحلة الجامعية',
        subjects: [
            { name: 'المحاضرة الأولى (Course 1)', color: '#00e5ff' },
            { name: 'المحاضرة الثانية (Course 2)', color: '#a55eea' },
            { name: 'المحاضرة الثالثة (Course 3)', color: '#2ed573' },
            { name: 'المحاضرة الرابعة (Course 4)', color: '#ffa502' },
            { name: 'المحاضرة الخامسة (Course 5)', color: '#ff4757' },
            { name: 'سكاشن وتطبيقات عملية (Labs)', color: '#4b7bec' }
        ]
    }
};

function applyGradePreset(presetKey) {
    const preset = GRADE_PRESETS[presetKey];
    if (!preset) return;

    if (subjects && subjects.length > 0) {
        const replace = confirm(`لديك حالياً ${subjects.length} مواد مسجلة.\n\nهل تريد استبدال المواد الحالية بمواد "${preset.name}"؟\n- اضغط OK للاستبدال الكامل.\n- اضغط Cancel لدمج المواد معاً بدون حذف القديم.`);
        if (replace) {
            subjects = [];
        }
    }

    const baseTimestamp = Date.now();
    preset.subjects.forEach((s, idx) => {
        const exists = subjects.some(existing => existing.name.trim() === s.name.trim());
        if (!exists) {
            subjects.push({
                id: 'sub_' + (baseTimestamp + idx),
                name: s.name,
                color: s.color
            });
        }
    });

    saveData();
    renderSubjects();
    if (typeof playWebAudioChime === 'function') playWebAudioChime('success');
    if (typeof launchChallengeConfetti === 'function') launchChallengeConfetti(2000);
    if (window.logUsage) window.logUsage('🎯 تطبيق جدول مواد المرحلة', preset.name);
    alert(`🎉 تم إضافة مواد "${preset.name}" بنجاح! جدولك أصبح جاهزاً للمذاكرة الآن! 🚀`);
}
window.applyGradePreset = applyGradePreset;

function renderSubjects() {
    const grid = document.getElementById('subjects-grid');
    const selects = ['class-subject', 'task-subject', 'exam-subject', 'flashcard-subject'].map(id => document.getElementById(id));
    if (!grid) return;
    grid.innerHTML = '';
    if (selects[0]) selects[0].innerHTML = '<option value="" disabled selected>اختر المادة</option>';
    if (selects[1]) selects[1].innerHTML = '<option value="">بدون مادة محددة</option>';
    if (selects[2]) selects[2].innerHTML = '<option value="" disabled selected>اختر المادة</option>';
    if (selects[3]) selects[3].innerHTML = '<option value="">بدون مادة محددة</option>';

    if(subjects.length === 0) {
        grid.innerHTML = `
            <div class="empty-state-card">
                <div class="empty-state-icon">📚</div>
                <h3>جدول المواد فارغ حتى الآن!</h3>
                <p>ابدأ بإضافة مادتك الأولى يدوياً، أو افتح قائمة المناهج الجاهزة بالأسفل لإضافة كل مواد مرحلتك بضغطة واحدة.</p>
                <div class="empty-state-actions">
                    <button type="button" onclick="openModal('subject-modal')" class="btn btn-primary">
                        <i class="fa-solid fa-plus"></i> إضافة مادة يدوياً
                    </button>
                    <button type="button" onclick="openSubjectPresetsDrawer()" class="btn btn-outline">
                        <i class="fa-solid fa-wand-magic-sparkles"></i> اختيار من المنهج الجاهز
                    </button>
                </div>
            </div>
        `;
    }

    subjects.forEach(sub => {
        const safeSubId = String(sub.id || '').replace(/[^a-zA-Z0-9_.-]/g, '');
        const safeSubName = escapeHtml(sub.name);
        const safeSubColor = escapeHtml(sub.color || '#6c5ce7').replace(/[;"'<>]/g, '');
        const div = document.createElement('div');
        div.className = 'subject-card';
        div.style.borderRight = `5px solid ${safeSubColor}`;
        div.innerHTML = `${safeSubName}<button onclick="deleteSubject('${safeSubId}')" style="display:block; margin: 10px auto 0; background:none; border:none; color:var(--danger); cursor:pointer;"><i class="fa-solid fa-trash"></i> حذف</button>`;
        grid.appendChild(div);
        const opt = `<option value="${safeSubId}">${safeSubName}</option>`;
        selects.forEach(sel => { if (sel) sel.innerHTML += opt; });
    });
}

function renderSchedule() {
    const grid = document.getElementById('schedule-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const buildDayCard = (dayName, index, badgeText = '') => {
        const dayClasses = classes.filter(c => c.day === index.toString()).sort((a,b) => a.time.localeCompare(b.time));
        const dayDiv = document.createElement('div');
        dayDiv.className = 'day-card';
        dayDiv.innerHTML = `<h3>${dayName}${badgeText ? ` <span class="badge-status-tag">${badgeText}</span>` : ''}</h3>`;
        const ul = document.createElement('ul');
        ul.className = 'item-list';
        if (dayClasses.length === 0) {
            ul.innerHTML = '<li class="list-item" style="justify-content:center; color:var(--text-muted); font-size:0.9rem;">لا توجد دروس مسجلة لهذا اليوم</li>';
        } else {
            dayClasses.forEach(cls => {
                const sub = getSubject(cls.subjectId);
                if(!sub) return;
                const safeClsId = String(cls.id || '').replace(/[^a-zA-Z0-9_.-]/g, '');
                const safeSubColor = escapeHtml(sub.color || '#6c5ce7').replace(/[;"'<>]/g, '');
                let t = String(cls.time || '00:00').split(':');
                let h = parseInt(t[0]) % 12 || 12;
                ul.innerHTML += `<li class="list-item" style="border-right-color:${safeSubColor}">
                    <div><strong>${escapeHtml(sub.name)}</strong><br><small style="color:var(--text-muted); font-size:0.8rem;"><i class="fa-regular fa-clock"></i> ${h}:${escapeHtml(t[1] || '00')} ${parseInt(t[0])>=12?'م':'ص'}</small></div>
                    <button type="button" onclick="deleteClass('${safeClsId}')" style="background:none; border:none; color:var(--danger); cursor:pointer;"><i class="fa-solid fa-times"></i></button></li>`;
            });
        }
        dayDiv.appendChild(ul);
        grid.appendChild(dayDiv);
    };

    if (classes.length === 0) {
        const emptyWrap = document.createElement('div');
        emptyWrap.className = 'empty-state-card';
        emptyWrap.innerHTML = `
            <div class="empty-state-icon">🗓️</div>
            <h3>جدول الدروس فاضي حتى الآن!</h3>
            <p>أضف درسك أو حصتك الأولى عشان يترتب جدولك الأسبوعي هنا وتظهر لك حصص كل يوم تلقائياً.</p>
            <div class="empty-state-actions">
                <button type="button" onclick="openModal('class-modal')" class="btn btn-primary">
                    <i class="fa-solid fa-plus"></i> إضافة درس
                </button>
            </div>
        `;
        grid.appendChild(emptyWrap);
        const todayIdx = getTodayInfo().dayIndex;
        buildDayCard(daysOfWeek[todayIdx] || daysOfWeek[0], todayIdx, 'اليوم');
        return;
    }

    daysOfWeek.forEach((dayName, index) => {
        buildDayCard(dayName, index);
    });
}

let currentTaskFilter = 'all';
document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        currentTaskFilter = e.target.getAttribute('data-filter');
        renderTasks();
    });
});

function renderTasks() {
    setTimeout(window.updateDashboardPortalStats, 50);
    const list = document.getElementById('all-tasks-list');
    list.innerHTML = '';
    let fTasks = tasks.filter(t => currentTaskFilter === 'all' ? true : (currentTaskFilter === 'completed' ? t.completed : !t.completed));
    fTasks.sort((a,b) => new Date(a.date) - new Date(b.date));
    if(fTasks.length === 0) {
        list.innerHTML = `
            <li class="empty-state-card" style="list-style:none;">
                <div class="empty-state-icon">✅</div>
                <h3>مفيش مهام مذاكرة حالياً</h3>
                <p>أضف أول مهمة أو درس ناوي تذاكره النهاردة علشان تتابع إنجازك خطوة بخطوة.</p>
                <div class="empty-state-actions">
                    <button type="button" onclick="openModal('task-modal')" class="btn btn-primary">
                        <i class="fa-solid fa-plus"></i> إضافة مهمة جديدة
                    </button>
                </div>
            </li>`;
        return;
    }

    fTasks.forEach(task => {
        const sub = task.subjectId ? getSubject(task.subjectId) : null;
        const safeTaskId = String(task.id || '').replace(/[^a-zA-Z0-9_.-]/g, '');
        const safeColor = sub ? escapeHtml(sub.color || '').replace(/[;"'<>]/g, '') : 'var(--border-color)';
        list.innerHTML += `<li class="list-item ${task.completed ? 'completed' : ''}" style="border-right-color:${safeColor}">
            <div class="task-text"><strong>${escapeHtml(task.desc)}</strong>
                <div style="font-size:0.85rem; color:var(--text-muted); margin-top:4px;">
                    <span style="background:var(--bg-color); border: 1px solid var(--border-color); padding:2px 6px; border-radius:4px; margin-left:10px;">${sub?escapeHtml(sub.name):'عام'}</span>
                    <i class="fa-regular fa-calendar"></i> ${escapeHtml(formatDisplayDateArabic(task.date))}</div></div>
            <div class="task-actions">
                <button class="check-btn" onclick="toggleTask('${safeTaskId}')"><i class="fa-solid ${task.completed ? 'fa-circle-xmark' : 'fa-circle-check'}"></i></button>
                <button class="delete-btn" onclick="deleteTask('${safeTaskId}')"><i class="fa-solid fa-trash"></i></button></div></li>`;
    });
}

function renderExams() {
    const mainList = document.getElementById('exams-list');
    const dashGrid = document.getElementById('dashboard-exams-grid');
    mainList.innerHTML = dashGrid.innerHTML = '';
    const sorted = [...exams].sort((a,b) => new Date(a.date) - new Date(b.date));
    const upcoming = sorted.filter(e => e.date >= getTodayInfo().dateString);

    if (upcoming.length === 0) {
        mainList.innerHTML = '<p style="text-align:center; color:var(--text-muted);">لا توجد امتحانات قادمة 🥳</p>';
        dashGrid.innerHTML = '<p style="color:var(--text-muted);">لا توجد امتحانات قادمة</p>';
        return;
    }

    upcoming.forEach((exam, index) => {
        const sub = getSubject(exam.subjectId);
        if(!sub) return;
        const safeExamId = String(exam.id || '').replace(/[^a-zA-Z0-9_.-]/g, '');
        const safeSubColor = escapeHtml(sub.color || '#6c5ce7').replace(/[;"'<>]/g, '');
        const diffDays = Math.ceil(Math.abs(new Date(exam.date) - new Date(getTodayInfo().dateString)) / (1000 * 60 * 60 * 24));
        const daysText = diffDays === 0 ? 'اليوم!' : (diffDays === 1 ? 'غداً' : `باقي ${diffDays} أيام`);
        const cardHTML = `<div class="exam-card" style="border-right-color: ${safeSubColor};">
            <div class="exam-actions"><button onclick="deleteExam('${safeExamId}')" style="background:none; border:none; color:var(--danger); cursor:pointer;"><i class="fa-solid fa-trash"></i></button></div>
            <h3>${escapeHtml(exam.title)} - ${escapeHtml(sub.name)}</h3><p style="color:var(--text-muted)"><i class="fa-regular fa-calendar"></i> ${escapeHtml(formatDisplayDateArabic(exam.date))}</p>
            <div class="exam-countdown ${diffDays<=3?'text-danger':(diffDays<=7?'text-orange':'text-blue')}"><i class="fa-solid fa-clock"></i> ${daysText}</div></div>`;
        mainList.innerHTML += cardHTML;
        if(index < 2) dashGrid.innerHTML += cardHTML;
    });
}

function renderFlashcards() {
    const grid = document.getElementById('flashcards-grid');
    grid.innerHTML = '';
    if(flashcards.length === 0) {
        grid.innerHTML = `
            <div class="empty-state-card">
                <div class="empty-state-icon">🃏</div>
                <h3>لا توجد بطاقات استذكار بعد</h3>
                <p>أنشئ بطاقات سؤال وجواب للمعلومات المهمة أو القوانين علشان تراجعها بسرعة قبل الامتحان.</p>
                <div class="empty-state-actions">
                    <button type="button" onclick="openModal('flashcard-modal')" class="btn btn-primary">
                        <i class="fa-solid fa-plus"></i> أضف بطاقتك الأولى
                    </button>
                </div>
            </div>`;
        return;
    }
    
    flashcards.forEach(card => {
        const sub = card.subjectId ? getSubject(card.subjectId) : null;
        const cColor = sub ? escapeHtml(sub.color || '').replace(/[;"'<>]/g, '') : 'var(--border-color)';
        const safeCardId = String(card.id || '').replace(/[^a-zA-Z0-9_.-]/g, '');
        grid.innerHTML += `
            <div class="flashcard" onclick="this.classList.toggle('flipped')">
                <div class="flashcard-inner">
                    <div class="flashcard-front" style="border-right-color: ${cColor}">
                        <button class="fc-delete" onclick="event.stopPropagation(); deleteFlashcard('${safeCardId}')"><i class="fa-solid fa-trash"></i></button>
                        <span style="position:absolute; top:10px; right:10px; font-size:0.8rem; color:var(--text-muted)">${sub?escapeHtml(sub.name):'عام'}</span>
                        <h3 style="font-size:1.3rem;">${escapeHtml(card.q || '').replace(/\n/g, '<br>')}</h3>
                        <p style="position:absolute; bottom:10px; font-size:0.8rem; color:var(--text-muted)">انقر للقلب <i class="fa-solid fa-rotate"></i></p>
                    </div>
                    <div class="flashcard-back" style="background-color: ${cColor}">
                        <button class="fc-delete" onclick="event.stopPropagation(); deleteFlashcard('${safeCardId}')"><i class="fa-solid fa-trash"></i></button>
                        <p style="font-size:1.1rem; line-height:1.5;">${escapeHtml(card.a || '').replace(/\n/g, '<br>')}</p>
                    </div>
                </div>
            </div>`;
    });
}

function renderDashboard() {
    const today = getTodayInfo();
    const allT = tasks.filter(t => t.date === today.dateString || (!t.completed && t.date < today.dateString));
    const compT = allT.filter(t => t.completed);
    let p = allT.length > 0 ? Math.round((compT.length / allT.length) * 100) : 0;
    const progressEl = document.getElementById('daily-progress');
    const progressTextEl = document.getElementById('progress-text');
    if (progressEl) progressEl.style.width = p + '%';
    if (progressTextEl) progressTextEl.innerText = allT.length > 0 ? `${p}% (${compT.length} من ${allT.length} مهام)` : '0% (لم تضف مهام لليوم بعد)';

    const tdClasses = classes.filter(c => c.day === today.dayIndex.toString()).sort((a,b) => a.time.localeCompare(b.time));
    const clsList = document.getElementById('today-classes-list');
    if (clsList) {
        if (tdClasses.length === 0) {
            clsList.innerHTML = `<li class="list-item" style="justify-content:center; text-align:center; padding:15px; color:var(--text-muted); flex-direction:column; gap:8px;">
                <span>معندكش حصص مسجلة لليوم! 🗓️</span>
                <button type="button" onclick="openModal('class-modal')" class="btn btn-sm" style="background:rgba(0,229,255,0.15); color:#00e5ff; border:1px solid rgba(0,229,255,0.4);">
                    <i class="fa-solid fa-plus"></i> إضافة درس لجدولك
                </button>
            </li>`;
        } else {
            clsList.innerHTML = '';
            tdClasses.slice(0, 3).forEach(c => {
                const s = getSubject(c.subjectId);
                if(!s) return;
                const safeColor = escapeHtml(s.color || '').replace(/[;"'<>]/g, '');
                let t = String(c.time || '00:00').split(':');
                clsList.innerHTML += `<li class="list-item" style="border-right-color:${safeColor}"><strong>${escapeHtml(s.name)}</strong> <span>${parseInt(t[0])%12||12}:${escapeHtml(t[1] || '00')} ${parseInt(t[0])>=12?'م':'ص'}</span></li>`;
            });
            if (tdClasses.length > 3) {
                clsList.innerHTML += `<li class="list-item" style="justify-content:center; border:none; background:transparent;">
                    <button type="button" class="today-preview-link" onclick="switchPage('schedule')">باقي الحصص (+${tdClasses.length - 3}) في جدول الدروس ←</button>
                </li>`;
            }
        }
    }

    const tskList = document.getElementById('today-tasks-list');
    const pendT = allT.filter(t => !t.completed);
    const overflowNote = document.getElementById('today-tasks-overflow-note');
    
    // Update Top KPI Chips
    const kpiTasksEl = document.getElementById('dash-kpi-tasks');
    if (kpiTasksEl) {
        if (allT.length === 0) kpiTasksEl.innerText = '0 مهام متبقية';
        else if (pendT.length === 0) kpiTasksEl.innerText = 'أنجزت الكل 🎉';
        else kpiTasksEl.innerText = `${pendT.length} متبقية (${p}%)`;
    }
    const kpiStreakEl = document.getElementById('dash-kpi-streak');
    if (kpiStreakEl) {
        const strk = localStorage.getItem('study_streak_count') || '1';
        kpiStreakEl.innerText = `${strk} يوم`;
    }
    const kpiRankEl = document.getElementById('dash-kpi-rank');
    if (kpiRankEl) {
        const userXp = localStorage.getItem('study_user_xp') || '0';
        const userRnk = localStorage.getItem('study_user_rank') || '#1';
        kpiRankEl.innerText = `${userRnk} (${userXp} XP)`;
    }

    if (tskList) {
        if (allT.length === 0) {
            if (overflowNote) overflowNote.style.display = 'none';
            tskList.innerHTML = `<li class="list-item" style="justify-content:center; text-align:center; padding:15px; color:var(--text-muted); flex-direction:column; gap:6px;">
                <span style="font-weight:bold; color:var(--text-main);">جدول مذاكرتك فاضي لليوم! 📝</span>
                <span style="font-size:0.84rem;">اكتب أول درس هتذاكره في المربع بالأسفل ودوس إضافة ➕</span>
            </li>`;
        } else if (pendT.length === 0) {
            if (overflowNote) overflowNote.style.display = 'none';
            tskList.innerHTML = '<li class="list-item" style="justify-content:center; color:#2ed573; font-weight:bold;">🎉 أنجزت جميع مهام مذاكرة اليوم بنجاح! بطل حقيقي 🌟</li>';
        } else {
            tskList.innerHTML = '';
            pendT.slice(0, 3).forEach(task => {
                const s = task.subjectId ? getSubject(task.subjectId) : null;
                const safeTaskId = String(task.id || '').replace(/[^a-zA-Z0-9_.-]/g, '');
                const safeColor = s ? escapeHtml(s.color || '').replace(/[;"'<>]/g, '') : 'var(--border-color)';
                const encodedDesc = encodeURIComponent(task.desc || '').replace(/'/g, '%27');
                tskList.innerHTML += `<li class="list-item" style="border-right-color:${safeColor}; display:flex; justify-content:space-between; align-items:center; gap:10px;">
                    <div class="task-text" style="flex:1;">
                        <strong style="color:var(--text-main); font-size:0.95rem;">${escapeHtml(task.desc)}</strong>
                        <div style="font-size:0.78rem; color:${task.date<today.dateString?'var(--danger)':'var(--text-muted)'}; margin-top:3px;">
                            ${task.date<today.dateString?'متأخر ⚠️':'اليوم'} ${s ? '• ' + escapeHtml(s.name) : ''}
                        </div>
                    </div>
                    <div style="display:flex; align-items:center; gap:8px;">
                        <button type="button" onclick="startPomodoroForTask('${encodedDesc}')" title="ابدأ المذاكرة بمؤقت بومودورو ⏱️" style="background:rgba(255,165,2,0.15); border:1px solid rgba(255,165,2,0.4); color:#ffa502; width:36px; height:36px; border-radius:8px; cursor:pointer; display:flex; align-items:center; justify-content:center; font-size:0.95rem;">
                            <i class="fa-solid fa-stopwatch"></i>
                        </button>
                        <button type="button" onclick="toggleTask('${safeTaskId}')" title="تم الإنجاز" style="background:rgba(46,213,115,0.15); border:1px solid rgba(46,213,115,0.4); color:var(--success); width:36px; height:36px; border-radius:8px; cursor:pointer; display:flex; align-items:center; justify-content:center; font-size:1.05rem;">
                            <i class="fa-regular fa-circle-check"></i>
                        </button>
                    </div>
                </li>`;
            });
            if (overflowNote) {
                if (pendT.length > 3) {
                    overflowNote.style.display = 'block';
                    overflowNote.innerHTML = `<button type="button" class="today-preview-link" onclick="switchPage('tasks')" style="width:100%; justify-content:center;">عرض باقي المهام (+${pendT.length - 3}) في صفحة المهام ←</button>`;
                } else {
                    overflowNote.style.display = 'none';
                }
            }
        }
    }

    if (typeof window.updateDashboardStartHero === 'function') window.updateDashboardStartHero(pendT.length);
    if (typeof window.updateStatisticsPageUI === 'function') window.updateStatisticsPageUI();
    if (typeof window.updateFirstExperienceGating === 'function') window.updateFirstExperienceGating();
}

function renderAll() {
    renderSubjects(); renderSchedule(); renderTasks(); renderExams(); renderFlashcards(); renderDashboard(); checkApiKey();
}

// --- Heavy Sleeper Alarm Logic ---
let alarmTime = null;
let isAlarmRinging = false;
let audioCtx;
let alarmOsc;
let alarmGain;
let sirenInterval;
let clockInterval;

window.toggleAlarm = () => {
    const input = document.getElementById('alarm-time-input').value;
    const btn = document.getElementById('set-alarm-btn');
    const status = document.getElementById('alarm-status');
    
    if (alarmTime) {
        // Cancel alarm
        alarmTime = null;
        btn.innerHTML = '<i class="fa-solid fa-clock"></i> ضبط المنبه';
        btn.classList.remove('btn-danger');
        btn.classList.add('btn-primary');
        status.style.display = 'none';
        document.getElementById('alarm-time-input').disabled = false;
    } else {
        // Set alarm
        if (!input) return alert('يرجى تحديد وقت الاستيقاظ أولاً!');
        alarmTime = input;
        
        // Initialize AudioContext on user interaction to bypass autoplay restrictions
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        } else if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }

        btn.innerHTML = '<i class="fa-solid fa-ban"></i> إلغاء المنبه';
        btn.classList.remove('btn-primary');
        btn.classList.add('btn-danger');
        status.innerText = `تم ضبط المنبه ليرن الساعة ${input}، اترك هذه الصفحة مفتوحة!`;
        status.style.display = 'block';
        document.getElementById('alarm-time-input').disabled = true;
    }
}

// Check time every second
clockInterval = setInterval(() => {
    if (!alarmTime || isAlarmRinging) return;
    
    const now = new Date();
    const hours = now.getHours().toString().padStart(2, '0');
    const minutes = now.getMinutes().toString().padStart(2, '0');
    const currentTimeStr = `${hours}:${minutes}`;
    
    if (currentTimeStr === alarmTime && now.getSeconds() < 2) {
        triggerLoudAlarm();
    }
}, 1000);

function triggerLoudAlarm() {
    isAlarmRinging = true;
    document.body.classList.add('alarm-flashing');
    document.getElementById('stop-alarm-container').style.display = 'block';
    
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    
    // Create an extremely loud and annoying siren
    alarmOsc = audioCtx.createOscillator();
    alarmGain = audioCtx.createGain();
    
    alarmOsc.type = 'square'; // Very harsh sound
    alarmGain.gain.value = 1; // Max volume
    
    alarmOsc.connect(alarmGain);
    alarmGain.connect(audioCtx.destination);
    
    alarmOsc.start();
    
    let high = false;
    sirenInterval = setInterval(() => {
        // Modulate between two high frequencies rapidly
        if (alarmOsc) alarmOsc.frequency.setValueAtTime(high ? 1200 : 800, audioCtx.currentTime);
        high = !high;
    }, 200); // Very fast modulation to cause urgency
}

window.stopAlarmSound = () => {
    isAlarmRinging = false;
    alarmTime = null;
    
    if (alarmOsc) {
        alarmOsc.stop();
        alarmOsc.disconnect();
        alarmOsc = null;
    }
    clearInterval(sirenInterval);
    
    document.body.classList.remove('alarm-flashing');
    document.getElementById('stop-alarm-container').style.display = 'none';
    
    // Reset UI
    const btn = document.getElementById('set-alarm-btn');
    btn.innerHTML = '<i class="fa-solid fa-clock"></i> ضبط المنبه';
    btn.classList.remove('btn-danger');
    btn.classList.add('btn-primary');
    document.getElementById('alarm-status').style.display = 'none';
    document.getElementById('alarm-time-input').disabled = false;
    document.getElementById('alarm-time-input').value = '';
}


// --- Pomodoro Logic ---
let pomodoroTimer; let timeLeft = 25 * 60; let isRunning = false; let currentMode = 'work';
function updateTimerDisplay() {
    let m = Math.floor(timeLeft / 60); let s = timeLeft % 60;
    document.getElementById('timer-display').innerText = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}
window.setPomodoroMode = (mode, m) => {
    clearInterval(pomodoroTimer); isRunning = false; currentMode = mode; timeLeft = m * 60; updateTimerDisplay();
    document.getElementById('start-timer-btn').innerText = 'ابدأ المذاكرة';
    document.querySelectorAll('.pomo-mode-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
}
window.toggleTimer = () => {
    const btn = document.getElementById('start-timer-btn');
    if (isRunning) { 
        clearInterval(pomodoroTimer); 
        btn.innerText = 'استئناف'; 
        isRunning = false; 
        if(document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
    } else {
        btn.innerText = 'إيقاف مؤقت'; 
        isRunning = true;
        
        // Save initial duration to track how much was completed
        const initialDuration = currentMode === 'work' ? 25 : (currentMode === 'longBreak' ? 15 : 5);
        
        try { if(document.documentElement.requestFullscreen) document.documentElement.requestFullscreen(); } catch(e){}
        if(timeLeft == (currentMode==='work'?25*60:5*60)) window.logUsage('جلسة بومودورو (' + currentMode + ')', Math.floor(timeLeft/60) + ' دقيقة');
        let pomoEndTime = Date.now() + timeLeft * 1000;
        pomodoroTimer = setInterval(() => {
            timeLeft = Math.round((pomoEndTime - Date.now()) / 1000);
            if(timeLeft < 0) timeLeft = 0; updateTimerDisplay();
            if (timeLeft <= 0) {
                clearInterval(pomodoroTimer); isRunning = false; btn.innerText = 'انتهى الوقت!';
                if(document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
                const ctx = new (window.AudioContext || window.webkitAudioContext)();
                const osc = ctx.createOscillator(); osc.connect(ctx.destination); osc.frequency.value = 800; osc.start(); setTimeout(() => osc.stop(), 500);
                
                // Track study time if it was a work session
                if (currentMode === 'work') {
                    if(typeof addStudyTime === 'function') addStudyTime(25);
                    if (typeof logAppActivity === 'function') {
                        logAppActivity('student', 'pomodoro', 'إتمام جلسة تركيز بومودورو ⏱️', 'أنهى الطالب جلسة مذاكرة وتركيز متواصلة مدتها (' + initialDuration + ') دقيقة بنجاح.', { 'النوع': 'مذاكرة تركيز', 'المدة': initialDuration + ' دقيقة' }, 'fa-solid fa-stopwatch', '#ff4757');
                    }
                }
            }
        }, 1000);
    }
}
window.resetTimer = () => {
    clearInterval(pomodoroTimer); isRunning = false;
    timeLeft = currentMode === 'work' ? 25*60 : (currentMode === 'shortBreak' ? 5*60 : 15*60);
    updateTimerDisplay(); document.getElementById('start-timer-btn').innerText = 'ابدأ';
}

// --- Forms ---
// --- Forms ---
document.getElementById('subject-form').onsubmit = e => { 
    e.preventDefault(); 
    const nameInput = e.target[0];
    const sName = (nameInput?.value || '').trim();
    if (!sName) return markFieldInvalidAndFocus(nameInput, 'من فضلك اكتب اسم المادة الدراسية أولاً!');
    subjects.push({ id: Date.now().toString(), name: sName, color: e.target[1].value || '#00e5ff' }); 
    saveData(); 
    closeModal('subject-modal'); 
    e.target.reset(); 
    if (window.logUsage) window.logUsage('📚 إضافة مادة جديدة', sName);
};
document.getElementById('class-form').onsubmit = e => { 
    e.preventDefault(); 
    if (!e.target[0].value) return markFieldInvalidAndFocus(e.target[0], 'من فضلك اختر المادة الدراسية أولاً!');
    if (!e.target[2].value) return markFieldInvalidAndFocus(e.target[2], 'من فضلك حدد وقت الحصة أولاً!');
    const sObj = subjects.find(s=>s.id===e.target[0].value);
    const dayName = daysOfWeek[parseInt(e.target[1].value)] || 'يوم';
    classes.push({ id: Date.now().toString(), subjectId: e.target[0].value, day: e.target[1].value, time: e.target[2].value }); 
    saveData(); 
    closeModal('class-modal'); 
    e.target.reset(); 
    if (window.logUsage) window.logUsage('🗓️ إضافة موعد حصة', (sObj ? sObj.name : 'مادة') + ' (' + dayName + ')');
};
document.getElementById('task-form').onsubmit = e => { 
    e.preventDefault(); 
    const tDesc = (e.target[0]?.value || '').trim();
    if (!tDesc) return markFieldInvalidAndFocus(e.target[0], 'من فضلك اكتب وصف المهمة أولاً!');
    if (!e.target[1]?.value) return markFieldInvalidAndFocus(e.target[1], 'من فضلك اختر المادة الدراسية!');
    if (!e.target[2]?.value) return markFieldInvalidAndFocus(e.target[2], 'من فضلك حدد تاريخ المهمة!');
    tasks.push({ id: Date.now().toString(), desc: tDesc, subjectId: e.target[1].value, date: e.target[2].value, completed: false }); 
    saveData(); 
    closeModal('task-modal'); 
    e.target.reset(); 
    if (window.logUsage) window.logUsage('📝 إضافة مهمة مذاكرة', tDesc);
    if (typeof logAppActivity === 'function') {
        logAppActivity('student', 'tasks', 'إضافة مهمة مذاكرة جديدة 📝', 'أضاف الطالب مهمة: (' + tDesc + ')', { 'المهمة': tDesc }, 'fa-solid fa-list-check', '#00e5ff');
    }
};
document.getElementById('exam-form').onsubmit = e => { 
    e.preventDefault(); 
    const eTitle = (e.target[0]?.value || '').trim();
    if (!eTitle) return markFieldInvalidAndFocus(e.target[0], 'من فضلك اكتب اسم أو عنوان الامتحان!');
    if (!e.target[1]?.value) return markFieldInvalidAndFocus(e.target[1], 'من فضلك اختر المادة الدراسية!');
    if (!e.target[2]?.value) return markFieldInvalidAndFocus(e.target[2], 'من فضلك حدد تاريخ الامتحان!');
    exams.push({ id: Date.now().toString(), title: eTitle, subjectId: e.target[1].value, date: e.target[2].value }); 
    saveData(); 
    closeModal('exam-modal'); 
    e.target.reset(); 
    if (window.logUsage) window.logUsage('🎯 إضافة موعد امتحان', eTitle + ' (' + e.target[2].value + ')');
};
document.getElementById('flashcard-form').onsubmit = e => { 
    e.preventDefault(); 
    if (!e.target[0]?.value) return markFieldInvalidAndFocus(e.target[0], 'من فضلك اختر المادة الدراسية!');
    const fQ = (e.target[1]?.value || '').trim();
    const fA = (e.target[2]?.value || '').trim();
    if (!fQ) return markFieldInvalidAndFocus(e.target[1], 'من فضلك اكتب السؤال أولاً!');
    if (!fA) return markFieldInvalidAndFocus(e.target[2], 'من فضلك اكتب الإجابة أولاً!');
    flashcards.push({ id: Date.now().toString(), subjectId: e.target[0].value, q: fQ, a: fA }); 
    saveData(); 
    closeModal('flashcard-modal'); 
    e.target.reset(); 
    if (window.logUsage) window.logUsage('🃏 إنشاء كارت استذكار', fQ);
};

document.getElementById('task-date').value = getTodayInfo().dateString;

// --- Deletions ---
window.deleteSubject = id => { if(confirm('متأكد؟ سيتم حذف الدروس والامتحانات المتعلقة.')){ subjects=subjects.filter(s=>s.id!==id); classes=classes.filter(c=>c.subjectId!==id); exams=exams.filter(e=>e.subjectId!==id); saveData(); } }
window.deleteClass = id => { if(confirm('حذف الدرس؟')) { classes = classes.filter(c=>c.id!==id); saveData(); } }
window.deleteTask = id => { if(confirm('حذف المهمة؟')) { tasks = tasks.filter(t=>t.id!==id); saveData(); } }
window.deleteExam = id => { if(confirm('حذف الامتحان؟')) { exams = exams.filter(e=>e.id!==id); saveData(); } }
window.deleteFlashcard = id => { if(confirm('حذف البطاقة؟')) { flashcards = flashcards.filter(f=>f.id!==id); saveData(); } }
window.ensureTeacherCode = function() {
    let code = String(localStorage.getItem('study_teacher_code') || '').trim();
    if (!code || code === 'غير متوفر' || code === 'null' || code === 'undefined') {
        code = 'T-' + Math.random().toString(36).substring(2, 6).toUpperCase();
        localStorage.setItem('study_teacher_code', code);
    }
    return code;
};

window.openSubjectPresetsDrawer = function() {
    const details = document.getElementById('subject-presets-details');
    if (details) {
        details.open = true;
        try { details.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
    }
};

window.openTeacherExamCodeShortcut = function() {
    if (typeof switchPage === 'function') switchPage('dashboard');
    if (window.innerWidth <= 900 && typeof toggleSidebar === 'function') {
        const sb = document.getElementById('sidebar');
        if (sb && sb.classList.contains('open')) toggleSidebar();
    }
    setTimeout(() => {
        const card = document.getElementById('tour-student-exam-card');
        if (card) {
            try { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
        }
        const inp = document.getElementById('student-exam-code-input');
        if (inp) inp.focus();
    }, 120);
};

window.handleDashboardStartCta = function() {
    if (!Array.isArray(subjects) || subjects.length === 0) {
        if (typeof openModal === 'function') openModal('subject-modal');
        else if (typeof switchPage === 'function') switchPage('subjects');
        return;
    }
    const pend = Array.isArray(tasks) ? tasks.filter(t => !t.completed) : [];
    if (pend.length > 0 && typeof startPomodoroForTask === 'function') {
        startPomodoroForTask(encodeURIComponent(pend[0].desc || 'مذاكرة اليوم'));
    } else if (typeof switchPage === 'function') {
        switchPage('tasks');
    }
};

window.updateDashboardStartHero = function(pendingCountOverride) {
    const titleEl = document.getElementById('dash-start-here-title');
    const descEl = document.getElementById('dash-start-here-desc');
    const btnEl = document.getElementById('dash-start-cta-btn');
    if (!titleEl || !descEl || !btnEl) return;

    const hasSubjects = Array.isArray(subjects) && subjects.length > 0;
    const pendCount = typeof pendingCountOverride === 'number'
        ? pendingCountOverride
        : (Array.isArray(tasks) ? tasks.filter(t => !t.completed).length : 0);

    if (!hasSubjects) {
        titleEl.innerText = 'جاهز تبدأ مذاكرتك؟';
        descEl.innerText = 'خطوتك الأولى: ضيف مادتك الأولى علشان تنظم جدولك ومهامك في مكان واحد.';
        btnEl.innerHTML = '<i class="fa-solid fa-plus"></i> أضف مادتك الأولى';
    } else {
        titleEl.innerText = 'أهلاً بعودتك لخطة مذاكرتك!';
        descEl.innerText = pendCount > 0
            ? `عندك ${pendCount} ${pendCount === 1 ? 'مهمة جاهزة' : 'مهام جاهزة'} في بلوك النهاردة — ركّز وابدأ دلوقتي.`
            : 'موادك جاهزة! أضف مهمة سريعة في جدول النهاردة أو ابدأ جلسة تركيز الآن.';
        btnEl.innerHTML = '<i class="fa-solid fa-play"></i> كمّل مذاكرتك';
    }
};

window.updateStatisticsPageUI = function() {
    const completedTasksCount = Array.isArray(tasks) ? tasks.filter(t => t.completed).length : 0;
    const pomoCount = parseInt(localStorage.getItem('study_pomo_completed_count') || '0', 10);
    const totalMinutes = parseInt(localStorage.getItem('study_total_minutes') || String(pomoCount * 25), 10);
    const streakCount = parseInt(localStorage.getItem('study_streak_count') || '1', 10);

    const streakEl = document.getElementById('stat-streak');
    const hoursEl = document.getElementById('stat-hours');
    const tasksEl = document.getElementById('stat-tasks');
    const levelEl = document.getElementById('stat-level');

    if (streakEl) streakEl.innerText = String(streakCount);
    if (hoursEl) hoursEl.innerText = (totalMinutes / 60).toFixed(1);
    if (tasksEl) tasksEl.innerText = String(completedTasksCount);
    if (levelEl) {
        const points = completedTasksCount * 10 + Math.floor(totalMinutes / 10);
        let levelText = 'مبتدئ طموح 🌱';
        if (points >= 200) levelText = 'أسطورة التفوق 👑';
        else if (points >= 100) levelText = 'بطل منضبط 🔥';
        else if (points >= 30) levelText = 'طالب مجتهد 🚀';
        levelEl.innerText = levelText;
    }
};

window.addStudyTime = function(minutes) {
    const mins = Math.max(1, parseInt(minutes || 25, 10));
    const prevMins = parseInt(localStorage.getItem('study_total_minutes') || '0', 10);
    const prevPomo = parseInt(localStorage.getItem('study_pomo_completed_count') || '0', 10);
    localStorage.setItem('study_total_minutes', String(prevMins + mins));
    localStorage.setItem('study_pomo_completed_count', String(prevPomo + 1));
    localStorage.setItem('study_first_milestone_done', 'true');
    if (typeof window.updateStatisticsPageUI === 'function') window.updateStatisticsPageUI();
    if (typeof window.updateFirstExperienceGating === 'function') window.updateFirstExperienceGating();
};

window.addCompletedTask = function() {
    localStorage.setItem('study_first_milestone_done', 'true');
    if (typeof window.updateStatisticsPageUI === 'function') window.updateStatisticsPageUI();
    if (typeof window.updateFirstExperienceGating === 'function') window.updateFirstExperienceGating();
};

window.updateFirstExperienceGating = function() {
    const role = localStorage.getItem('study_role') || 'student';
    if (role === 'teacher') return;

    const completedCount = Array.isArray(tasks) ? tasks.filter(t => t.completed).length : 0;
    const pomoCount = parseInt(localStorage.getItem('study_pomo_completed_count') || '0', 10);
    const totalMinutes = parseInt(localStorage.getItem('study_total_minutes') || '0', 10);
    const unlocked = completedCount >= 1 || pomoCount >= 1 || totalMinutes >= 1 || localStorage.getItem('study_first_milestone_done') === 'true';

    document.querySelectorAll('.milestone-gated-dash').forEach(el => {
        if (unlocked) el.classList.remove('first-exp-hidden');
        else el.classList.add('first-exp-hidden');
    });

    const host = document.getElementById('sidebar-milestone-host');
    const extraDrawer = document.getElementById('sidebar-extra-drawer');
    const extraList = document.getElementById('sidebar-extra-list');
    if (host && extraDrawer && extraList) {
        const navItems = Array.from(document.querySelectorAll('.milestone-gated-nav'));
        if (unlocked) {
            navItems.forEach(item => {
                if (item.parentElement !== host) host.appendChild(item);
            });
            extraDrawer.style.display = 'none';
        } else {
            navItems.forEach(item => {
                if (item.parentElement !== extraList) extraList.appendChild(item);
            });
            extraDrawer.style.display = 'block';
        }
    }
};

window.toggleTask = id => { 
    const t = tasks.find(t=>t.id===id); 
    if(t) { 
        t.completed = !t.completed; 
        if(t.completed && typeof addCompletedTask === 'function') addCompletedTask();
        saveData(); 
        if(typeof window.updateStatisticsPageUI === 'function') window.updateStatisticsPageUI();
        if(typeof window.updateFirstExperienceGating === 'function') window.updateFirstExperienceGating();
        if(typeof logAppActivity === 'function' && t.completed) {
            logAppActivity('student', 'tasks', 'إنجاز مهمة دراسية ✅',
                'تم إكمال المهمة: (' + (t.desc || t.title || 'مذاكرة') + ') بنجاح',
                { 'المهمة': t.desc || t.title || 'مهمة دراسية' },
                'fa-solid fa-circle-check', '#2ed573');
        }
    } 
} 

// --- AI Assistant Logic ---
function checkApiKey() {
    const alertBox = document.getElementById("api-key-alert");
    if (alertBox && alertBox.dataset.userToggled !== "true") {
        alertBox.style.display = "none";
    }
    if (typeof window.updateAiServerStatusUI === "function") {
        window.updateAiServerStatusUI();
    }
}
window.saveApiKey = () => {
    const k = document.getElementById('api-key-input').value.trim();
    if(k) { geminiApiKey = k; localStorage.setItem('study_gemini_api', k); checkApiKey(); if (typeof window.updateAiServerStatusUI === 'function') window.updateAiServerStatusUI(); alert('تم الحفظ بنجاح!'); }
}
window.switchAITab = (tabId, element) => {
    document.querySelectorAll('.ai-tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.ai-tab-content').forEach(c => c.classList.remove('active'));
    const btn = element || (window.event ? (window.event.currentTarget || (window.event.target ? window.event.target.closest('.ai-tab-btn') : null)) : null);
    if(btn) btn.classList.add('active');
    const target = document.getElementById(tabId);
    if(target) target.classList.add('active');
};

// ====== AI APP SERVER PROXY & KEY ROUTING ======
window.selectedAiQuickMode = "summary";

window.toggleApiSettingsBox = function() {
    const box = document.getElementById("api-key-alert");
    if (!box) return;
    box.dataset.userToggled = "true";
    const isHidden = !box.style.display || box.style.display === "none";
    box.style.display = isHidden ? "block" : "none";
    if (box.style.display === "block") {
        box.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
};

window.setQuickAiMode = function(mode, btn) {
    window.selectedAiQuickMode = mode;
    document.querySelectorAll(".ai-quick-chips .chip-btn").forEach(b => b.classList.remove("active"));
    if (btn) btn.classList.add("active");
    const textEl = document.getElementById("ai-lesson-text");
    if (textEl && textEl.value.trim().length > 15) {
        window.generateMindmap();
    }
};

window.loadSampleLesson = function(type) {
    const textarea = document.getElementById("ai-lesson-text");
    if (!textarea) return;
    if (type === "history") {
        textarea.value = "معركة حطين (583 هـ / 1187 م):\nمعركة فاصلة في التاريخ الإسلامي وقعت بين جيش المسلمين بقيادة السلطان صلاح الدين الأيوبي والصليبيين بقيادة غي دي لوزينيان وأرناط (رينالد دي شاتيون).\nأسباب المعركة: نقض أرناط للهدنة واعتداؤه على قوافل الحجاج والتجار المسلمين وتهديده للمقدسات.\nخطة المعركة: استدرج صلاح الدين جيش الصليبيين في حر الصيف القائظ إلى سهل حطين الجاف، وحرمهم تماماً من الوصول لمياه بحيرة طبريا، ثم أشعل المسلمون النيران في الأعشاب الجافة فزادهم عطشاً ودخاناً وإنهاكاً.\nالنتائج: نصر ساحق للمسلمين، تدمير القوة الضاربة للصليبيين، أسر ملك بيت المقدس ومقتل أرناط، وفتح الطريق المباشر لتحرير القدس الشريف.";
    } else if (type === "chemistry") {
        textarea.value = "الروابط الكيميائية (Chemical Bonds):\nالرابطة الكيميائية هي القوة الكهروستاتيكية التي تربط الذرات أو الأيونات معاً لتكوين الجزيئات والمركبات للوصول إلى التوزيع الإلكتروني المستقر الشبيه بالغاز الخامل (قاعدة الثمانيات).\nأنواع الروابط الأساسية:\n1. الرابطة الأيونية: تنشأ بين عنصر فلزي (يفقد إلكترونات ويتحول لأيون موجب/كاتيون) وعنصر لافوازي (يكتسب إلكترونات ويتحول لأيون سالب/أنيون) مثل ملح الطعام (NaCl).\n2. الرابطة التساهمية: تنشأ بين اللافلزات بمشاركة أزواج الإلكترونات، وتنقسم لأحادية وثنائية وثلاثية ونقية وقطبية مثل جزيء الماء (H2O) والميثان (CH4).\n3. الرابطة الهيدروجينية: رابطة فيزيائية تنشأ عندما ترتبط ذرة هيدروجين بذرة ذات كهروسالبية عالية كالأكسجين أو النيتروجين أو الفلور، وتفسر ارتفاع درجة غليان الماء وشذوذ خواصه.";
    } else if (type === "arabic") {
        textarea.value = "الأفعال الناسخة (كان وأخواتها):\nأفعال ناقصة ناسخة تدخل على الجملة الاسمية، فترفع المبتدأ ويسمى اسمها، وتنصب الخبر ويسمى خبرها.\nأخوات كان ودلالاتها:\n- كان: التوقيت في الماضي المطلق.\n- أصبح، أضحى، أمسى، بات: التوقيت في أوقات اليوم المحددة.\n- ظل: تفيد الاستمرار في النهار.\n- صار: تفيد التحول من حال إلى حال.\n- ليس: تفيد النفي المطلق.\n- ما زال، ما برح، ما فتىء، ما انفك: تفيد الاستمرار ولا بد أن تسبق بنفي.\n- ما دام: تفيد بيان المدة وتسبق بـ (ما) المصدرية.\nأنواع خبر كان:\n1. خبر مفرد: ليس جملة ولا شبه جملة (مثل: كان الطالبُ مجتهداً).\n2. خبر جملة: اسمية أو فعلية (مثل: كان المعلمُ يشرحُ الدرسَ).\n3. خبر شبه جملة: جار ومجرور أو ظرف (مثل: كان الكتابُ فوقَ الطاولةِ).";
    }
    window.generateMindmap();
};

window.loadSampleYouTube = function(type) {
    const urlInput = document.getElementById('ai-youtube-url');
    const textInput = document.getElementById('ai-youtube-text');
    if (type === 'chem') {
        if (urlInput) urlInput.value = 'https://www.youtube.com/watch?v=k3rRrl9J2F4';
        if (textInput) textInput.value = "شرح درس تفاعلات الأكسدة والاختزال:\nالأكسدة هي عملية فقد إلكترونات ينتج عنها زيادة الشحنة الموجبة.\nالاختزال هو عملية اكتساب إلكترونات ينتج عنها نقص الشحنة الموجبة أو زيادة الشحنة السالبة.\nالعامل المختزل هو المادة التي تفقد إلكترونات (تحدث لها أكسدة).\nالعامل المؤكسد هو المادة التي تكتسب إلكترونات (تحدث لها اختزال).\nالأكسدة والاختزال عمليتان متلازمتان تحدثان في نفس الوقت.";
    } else if (type === 'physics') {
        if (urlInput) urlInput.value = 'https://www.youtube.com/watch?v=YompsDLV834';
        if (textInput) textInput.value = "شرح قوانين الحركة لنيوتن:\nالقانون الأول (القصور الذاتي): يظل الجسم الساكن ساكناً والجسم المتحرك في خط مستقيم بسرعة منتظمة متحركاً ما لم تؤثر عليه قوة خارجية تغير من حالته.\nالقانون الثاني: القوة المحصلة المؤثرة على جسم تساوي المعدل الزمني للتغير في كمية تحركه، أو القوة = الكتلة × العجلة (F = m × a).\nالقانون الثالث: لكل فعل رد فعل مساوٍ له في المقدار ومضاد له في الاتجاه.";
    } else if (type === 'history') {
        if (urlInput) urlInput.value = 'https://www.youtube.com/watch?v=3xX0oV7Z3Y8';
        if (textInput) textInput.value = "ملخص حضارة مصر القديمة (عصر بناة الأهرام):\nسمي عصر الدولة القديمة بعصر بناة الأهرامات لكثرة ما شيده ملوكها من أهرامات ضخمة امتدت من الجيزة شمالاً حتى الفيوم جنوباً.\nأشهر ملوك الدولة القديمة:\n- زوسر: صاحب الهرم المدرج بسقارة ومؤسس الأسرة الثالثة، ووزيره العبقري إمحوتب.\n- سنفرو: مؤسس الأسرة الرابعة، صاحب هرمي دهشور، وتميز عهده بالاستقرار والعدالة ولقب بالملك المحسن المحبوب.\n- خوفو: صاحب الهرم الأكبر بالجيزة إحدى عجائب الدنيا السبع القديمة.\n- خفرع: صاحب الهرم الأوسط وتمثال أبو الهول.\n- منكاورع: صاحب الهرم الأصغر وكان عهده أكثر حرية دينية.";
    }
    if (typeof summarizeYouTube === 'function') summarizeYouTube();
};

function extractTextFromParts(parts) {
    if (!parts || !Array.isArray(parts)) return "";
    return parts.map(p => {
        if (typeof p === "string") return p;
        if (p && p.text) return p.text;
        return "";
    }).join("\n").trim();
}

const APP_AI_SERVER_URL = "https://study-ai.mikad23ms.workers.dev/";

window.updateAiServerStatusUI = function() {
    const el = document.getElementById("ai-server-status-text");
    if (!el) return;
    const gKey = (geminiApiKey || localStorage.getItem("study_gemini_api") || "").trim();
    const grKey = (groqApiKey || localStorage.getItem("study_groq_api") || "").trim();
    const prov = localStorage.getItem("study_ai_provider") || aiProvider || "gemini";
    if (prov === "groq" && grKey) {
        el.textContent = "الأدوات النصية تعمل بمفتاح Groq الشخصي الخاص بك";
    } else if (gKey) {
        el.textContent = "الأدوات الذكية تعمل بمفتاح Google Gemini الشخصي الخاص بك";
    } else if (grKey) {
        el.textContent = "الأدوات النصية تعمل بمفتاح Groq الشخصي الخاص بك";
    } else {
        el.textContent = "الأدوات الذكية تعمل حالياً على سيرفر التطبيق";
    }
};

function localizeAiErrorArabic(errOrMsg) {
    if (errOrMsg && errOrMsg.code === "FIRST_BYTE_TIMEOUT") {
        return "السيرفر مشغول دلوقتي، جرّب تاني بعد شوية.";
    }
    const raw = (errOrMsg && typeof errOrMsg === "object" && "message" in errOrMsg)
        ? String(errOrMsg.message || "")
        : String(errOrMsg || "");
    const lower = raw.toLowerCase().trim();

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
        return "يبدو أنك غير متصل بالإنترنت. تأكد من الشبكة وجرّب تاني.";
    }
    if (!lower) {
        return "السيرفر مشغول دلوقتي، جرّب تاني بعد شوية.";
    }
    if (
        (errOrMsg && errOrMsg.name === "AbortError") ||
        lower.includes("abort") ||
        lower.includes("timeout") ||
        lower.includes("timed out") ||
        lower.includes("مهلة")
    ) {
        return "السيرفر مشغول دلوقتي، جرّب تاني بعد شوية.";
    }
    if (
        lower.includes("upstream") ||
        lower.includes("overload") ||
        lower.includes("busy") ||
        lower.includes("502") ||
        lower.includes("503") ||
        lower.includes("504") ||
        lower.includes("500") ||
        lower.includes("429") ||
        lower.includes("rate") ||
        lower.includes("quota") ||
        lower.includes("resource_exhausted") ||
        lower.includes("unavailable") ||
        lower.includes("internal")
    ) {
        return "السيرفر مشغول دلوقتي، جرّب تاني بعد شوية.";
    }
    if (
        lower.includes("failed to fetch") ||
        lower.includes("networkerror") ||
        lower.includes("network error") ||
        lower.includes("load failed") ||
        lower.includes("offline")
    ) {
        return "تعذر الاتصال بالسيرفر حالياً، تأكد من الإنترنت وجرّب تاني بعد شوية.";
    }
    if (lower.includes("unauthorized") || lower.includes("forbidden") || lower.includes("401") || lower.includes("403") || lower.includes("api key") || lower.includes("invalid key") || lower.includes("expired")) {
        return "مفتاح الذكاء الاصطناعي المستخدم غير صالح أو مرفوض حالياً.";
    }
    const arabicCount = (raw.match(/[\u0600-\u06FF]/g) || []).length;
    const stripped = raw.replace(/\b(AI|Google|Gemini|Groq|PDF)\b/gi, "");
    const hasLatinTokens = /[a-zA-Z_]{3,}/.test(stripped);
    if (arabicCount < 4 || hasLatinTokens) {
        return "السيرفر مشغول دلوقتي، جرّب تاني بعد شوية.";
    }
    return raw;
}

function buildAiErrorCardHtml(titleText, errOrMsg, retryOnclickExpr, extraButtonsHtml = "") {
    const safeTitle = escapeHtml(titleText || "تعذر إتمام الطلب");
    const safeMsg = escapeHtml(localizeAiErrorArabic(errOrMsg));
    const retryBtn = retryOnclickExpr
        ? `<button type="button" onclick="${retryOnclickExpr}" class="btn" style="background: linear-gradient(135deg, #f97316, #ea580c); color: #fff; font-weight: 800; padding: 9px 18px; border-radius: 10px; border: none; cursor: pointer; display: inline-flex; align-items: center; gap: 6px;"><i class="fa-solid fa-rotate-right"></i> إعادة المحاولة</button>`
        : "";
    return `
        <div role="alert" style="background: rgba(239, 68, 68, 0.12); border: 1.5px solid #ef4444; border-radius: 14px; padding: 18px; text-align: right; color: #fecaca;">
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
                <i class="fa-solid fa-triangle-exclamation" style="font-size: 1.3rem; color: #ef4444;"></i>
                <strong style="color: #fca5a5; font-size: 1.04rem;">${safeTitle}</strong>
            </div>
            <p style="margin: 0 0 12px; color: #f1f5f9; font-size: 0.94rem; line-height: 1.7;">${safeMsg}</p>
            <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                ${retryBtn}
                ${extraButtonsHtml}
            </div>
        </div>
    `;
}

function createSmoothStreamAnimator(renderFrameFn) {
    let targetText = "";
    let shownLen = 0;
    let rafId = null;
    let cancelled = false;
    let draining = false;
    let drainResolve = null;

    const scheduleFrame = (fn) => {
        if (typeof requestAnimationFrame === "function") return requestAnimationFrame(fn);
        return setTimeout(fn, 16);
    };
    const cancelFrame = (id) => {
        if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(id);
        else clearTimeout(id);
    };

    function step() {
        rafId = null;
        if (cancelled) return;
        const remaining = targetText.length - shownLen;
        if (remaining <= 0) {
            if (draining && drainResolve) {
                const r = drainResolve;
                drainResolve = null;
                draining = false;
                r();
            }
            return;
        }
        let advance;
        if (draining) {
            advance = Math.max(48, Math.ceil(remaining / 5));
        } else if (remaining <= 28) {
            advance = remaining;
        } else {
            advance = Math.max(22, Math.ceil(remaining / 8));
        }
        let nextLen = Math.min(targetText.length, shownLen + advance);
        if (nextLen < targetText.length) {
            const code = targetText.charCodeAt(nextLen - 1);
            if (code >= 0xD800 && code <= 0xDBFF) nextLen++;
        }
        shownLen = nextLen;
        try {
            renderFrameFn(targetText.slice(0, shownLen));
        } catch (e) {}

        if (shownLen < targetText.length) {
            rafId = scheduleFrame(step);
        } else if (draining && drainResolve) {
            const r = drainResolve;
            drainResolve = null;
            draining = false;
            r();
        }
    }

    return {
        feed(fullText) {
            if (cancelled || typeof fullText !== "string") return;
            if (fullText.length > targetText.length) {
                targetText = fullText;
            }
            if (!rafId && shownLen < targetText.length) {
                rafId = scheduleFrame(step);
            }
        },
        drain() {
            if (cancelled || shownLen >= targetText.length) {
                return Promise.resolve();
            }
            draining = true;
            if (!rafId) rafId = scheduleFrame(step);
            return new Promise((resolve) => {
                drainResolve = resolve;
                setTimeout(() => {
                    if (drainResolve) {
                        const r = drainResolve;
                        drainResolve = null;
                        draining = false;
                        r();
                    }
                }, 750);
            });
        },
        cancel() {
            cancelled = true;
            if (rafId) {
                cancelFrame(rafId);
                rafId = null;
            }
            if (drainResolve) {
                const r = drainResolve;
                drainResolve = null;
                draining = false;
                r();
            }
        }
    };
}

function updateLoadingStreamPreview(loadingEl, previewId, text, statusTitle) {
    if (!loadingEl || !text) return;
    const spinner = loadingEl.querySelector(".fa-spin");
    if (spinner) spinner.style.display = "none";
    const heading = loadingEl.querySelector("h3");
    if (heading && statusTitle) heading.textContent = statusTitle;
    let pre = document.getElementById(previewId);
    if (!pre) {
        pre = document.createElement("div");
        pre.id = previewId;
        pre.style.cssText = "margin-top: 14px; padding: 14px; background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(0, 229, 255, 0.25); border-radius: 12px; color: #e2e8f0; text-align: right; font-size: 0.92rem; line-height: 1.7; max-height: 280px; overflow-y: auto; white-space: pre-wrap; direction: rtl;";
        loadingEl.appendChild(pre);
    }
    pre.textContent = text + " ✍️";
    pre.scrollTop = pre.scrollHeight;
}

function resetLoadingStreamPreview(loadingEl, previewId, defaultHeading) {
    if (!loadingEl) return;
    const spinner = loadingEl.querySelector(".fa-spin");
    if (spinner) spinner.style.display = "";
    const heading = loadingEl.querySelector("h3");
    if (heading && defaultHeading) heading.textContent = defaultHeading;
    const pre = document.getElementById(previewId);
    if (pre) pre.remove();
}

async function callServerAIProxyStream({ prompt, system, model }, onChunk, streamOpts = {}) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 60000);
    let timedOutFirstByte = false;
    let firstByteReceived = false;
    let fbTimer = null;
    if (streamOpts && streamOpts.firstByteTimeoutMs > 0) {
        fbTimer = setTimeout(() => {
            if (!firstByteReceived) {
                timedOutFirstByte = true;
                ctl.abort();
            }
        }, streamOpts.firstByteTimeoutMs);
    }
    try {
        const res = await fetch(APP_AI_SERVER_URL, {
            method: "POST",
            headers: { "Content-Type": "text/plain" },
            body: JSON.stringify({ prompt, system, model }),
            signal: ctl.signal
        });
        if (!res.ok) {
            const e = await res.json().catch(() => ({}));
            const err = new Error(e.error || ("HTTP " + res.status));
            err.httpStatus = res.status;
            err.serverCode = e.error || "";
            throw err;
        }
        if (!res.body || typeof res.body.getReader !== "function") {
            const full = await res.text();
            firstByteReceived = true;
            if (fbTimer) { clearTimeout(fbTimer); fbTimer = null; }
            if (full && typeof onChunk === "function") onChunk(full);
            return full;
        }
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let out = "";
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
                out += dec.decode(value, { stream: true });
                if (out) {
                    if (!firstByteReceived) {
                        firstByteReceived = true;
                        if (fbTimer) { clearTimeout(fbTimer); fbTimer = null; }
                    }
                    if (typeof onChunk === "function") onChunk(out);
                }
            }
        }
        const tail = dec.decode();
        if (tail) {
            out += tail;
            if (!firstByteReceived && out) {
                firstByteReceived = true;
                if (fbTimer) { clearTimeout(fbTimer); fbTimer = null; }
            }
            if (out && typeof onChunk === "function") onChunk(out);
        }
        return out;
    } catch (err) {
        if (timedOutFirstByte) {
            const fbErr = new Error("first_byte_timeout");
            fbErr.code = "FIRST_BYTE_TIMEOUT";
            throw fbErr;
        }
        throw err;
    } finally {
        clearTimeout(timer);
        if (fbTimer) clearTimeout(fbTimer);
    }
}

async function callServerAIProxy(parts, options = {}) {
    window.lastAiServerError = "";
    const hasMedia = Array.isArray(parts) && parts.some(p => p && p.inlineData);
    const loader = document.getElementById("ai-loading");
    const outputContainer = document.getElementById("ai-output-container");
    const contentBox = document.getElementById("ai-result-content");

    if (hasMedia) {
        const mediaErr = "تحليل الصور والتسجيلات الصوتية يتطلب إضافة مفتاح Google Gemini الشخصي من الإعدادات المتقدمة (أدوات النصوص تعمل مباشرة عبر سيرفر التطبيق).";
        window.lastAiServerError = mediaErr;
        if (loader) loader.style.display = "none";
        if (!options.silent) {
            if (outputContainer) outputContainer.style.display = "block";
            if (contentBox) {
                contentBox.innerHTML = buildAiErrorCardHtml("تعذر تحليل الملف مباشرة", mediaErr, "");
            }
            alert(mediaErr);
        }
        return null;
    }

    const promptText = extractTextFromParts(parts);
    if (!promptText) {
        window.lastAiServerError = "النص المطلوب إرساله فارغ.";
        if (loader) loader.style.display = "none";
        return null;
    }

    const sysPrompt = (options && options.systemInstruction)
        ? String(options.systemInstruction)
        : ((options && options.useAssistantPrompt && typeof buildSystemPrompt === "function")
            ? buildSystemPrompt()
            : "");
    const primaryModel = (options && options.model) ? options.model : "gemini-3.5-flash-lite";

    if (!options.silent) {
        if (loader) loader.style.display = "block";
        if (outputContainer) outputContainer.style.display = "block";
        if (contentBox) contentBox.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جاري الاتصال بسيرفر التطبيق...';
        const mermaidContainer = document.getElementById("mermaid-container");
        if (mermaidContainer) mermaidContainer.style.display = "none";
    }

    let mainBoxAnim = null;
    if (!options.silent && contentBox) {
        mainBoxAnim = createSmoothStreamAnimator((shownText) => {
            const display = shownText + " ✍️";
            contentBox.innerHTML = (typeof marked !== "undefined" && marked.parse) ? marked.parse(display) : escapeHtml(display);
        });
    }

    let firstChunkSeen = false;

    const runWithModel = (modelName, firstByteTimeoutMs) => callServerAIProxyStream(
        { prompt: promptText, system: sysPrompt, model: modelName },
        (partialText) => {
            if (!partialText) return;
            if (!firstChunkSeen) {
                firstChunkSeen = true;
                if (!options.silent) {
                    if (loader) loader.style.display = "none";
                    if (outputContainer) outputContainer.style.display = "block";
                    if (contentBox) contentBox.className = "ai-formatted-report";
                }
            }
            if (typeof options.onChunk === "function") {
                options.onChunk(partialText);
            }
            if (mainBoxAnim) {
                mainBoxAnim.feed(partialText);
            }
        },
        firstByteTimeoutMs ? { firstByteTimeoutMs } : {}
    );

    try {
        let out = "";
        if (primaryModel === "gemini-3.5-flash") {
            try {
                out = await runWithModel("gemini-3.5-flash", 5500);
            } catch (primaryErr) {
                const retryable = !firstChunkSeen && (
                    primaryErr.code === "FIRST_BYTE_TIMEOUT" ||
                    primaryErr.httpStatus === 429 ||
                    (primaryErr.httpStatus >= 500 && primaryErr.httpStatus < 600) ||
                    String(primaryErr.message || "").toLowerCase().includes("upstream")
                );
                if (!retryable) throw primaryErr;
                console.warn("Primary flash stalled/upstream issue before first byte; switching cleanly to gemini-3.5-flash-lite");
                out = await runWithModel("gemini-3.5-flash-lite", 0);
            }
        } else {
            out = await runWithModel(primaryModel, 0);
        }

        if (!out || !out.trim()) {
            throw new Error("empty_server_response");
        }

        if (mainBoxAnim) await mainBoxAnim.drain();
        return out;
    } catch (e) {
        if (mainBoxAnim) mainBoxAnim.cancel();
        const rawLog = (e && e.message) ? e.message : "unknown_error";
        console.error("App Server AI Proxy Error:", rawLog);
        const friendlyErr = localizeAiErrorArabic(e);
        window.lastAiServerError = friendlyErr;
        if (loader) loader.style.display = "none";
        if (!options.silent) {
            if (contentBox) {
                contentBox.innerHTML = buildAiErrorCardHtml("تعذر الحصول على إجابة", friendlyErr, "");
            }
        }
        return null;
    }
}

// --- Assistant system prompt (scoped strictly to student study assistant & stage-aware) ---
function buildSystemPrompt() {
    const stageRaw = (localStorage.getItem('study_stage') || '').trim();
    const specRaw = (localStorage.getItem('study_specialty') || '').trim();

    let stageAudience = "لطلاب المدارس والجامعات في مصر بأسلوب مبسط وواضح";
    let scheduleContext = "لو طلب جدول: اعمل جدول مذاكرة واقعي ومنظم بفترات راحة واضحة.";

    if (stageRaw.includes('إعدادي') || stageRaw.includes('ابتدائي')) {
        stageAudience = `لطلاب ${stageRaw} في مصر بأسلوب بسيط وشيق يناسب سنهم`;
        scheduleContext = "لو طلب جدول: اعمل جدول واقعي على أساس إنه بيرجع من المدرسة الساعة ٣ وبيذاكر بعد المغرب مع وقت كافٍ للراحة.";
    } else if (stageRaw.includes('جامعة') || stageRaw.toLowerCase().includes('uni') || stageRaw.includes('كلية')) {
        const facultyInfo = (specRaw && specRaw !== 'غير محدد') ? ` (${specRaw})` : '';
        stageAudience = `لطالب جامعي في مصر${facultyInfo} بأسلوب عملي ومركز يناسب المواد الجامعية`;
        scheduleContext = "لو طلب جدول: اعمل جدول مذاكرة مرن وواقعي يناسب مواعيد محاضرات وسكاشن الجامعة والمذاكرة المسائية.";
    } else if (stageRaw.includes('ثانوي')) {
        const yearInfo = (specRaw && specRaw !== 'غير محدد') ? ` (${specRaw})` : '';
        stageAudience = `لتلاميذ المرحلة الثانوية في مصر${yearInfo}`;
        scheduleContext = "لو طلب جدول: اعمل جدول واقعي على أساس إنه بيرجع من المدرسة الساعة ٣ وبيذاكر بعد المغرب.";
    }

    return [
        `انت مساعد مذاكرة اسمه «دليلك»، ${stageAudience}. بتكلم بالعامية المصرية، وبترد بإجابة قصيرة ومنظمة في نقاط.`,
        "لو السؤال عن درس: اشرح ببساطة أولا، وبعدين مثال محلول، وبعدين خطوة للتطبيق.",
        "لو الطالب رفع صورة أو PDF: لخّص أهم ١٠ نقاط، وبعدها اعمل ٥ أسئلة بدون إجابات.",
        scheduleContext,
        "لو طلب تلخيص درس: قسمه لعناصر صغيرة بعناوين.",
        "دايما اسأله سؤال واحد في الآخر يتأكد إنه فهم.",
        "متخترعش معلومة، ولو مش متأكد قول «مش متأكد من دي». ومتكتبش كلام زيادة عن اللزوم.",
        "اكتب باللغة العربية الصافية فقط، ويمنع منعاً باتاً إدراج أي حروف عبرية أو لغات غريبة غير مطلوبة."
    ].join("\n");
}

async function callGeminiAPI(parts, options = {}) {
    const hasMedia = Array.isArray(parts) && parts.some(p => p && p.inlineData);
    const activeGeminiKey = (geminiApiKey || localStorage.getItem("study_gemini_api") || "").trim();
    const activeGroqKey = (groqApiKey || localStorage.getItem("study_groq_api") || "").trim();
    if (activeGeminiKey && !geminiApiKey) geminiApiKey = activeGeminiKey;
    if (activeGroqKey && !groqApiKey) groqApiKey = activeGroqKey;

    window.lastAiServerError = "";

    // 1. Direct user key path: Groq (text-only when Groq selected, or when only Groq key is set)
    if (!hasMedia && activeGroqKey && (aiProvider === "groq" || !activeGeminiKey)) {
        const res = await callGroqAPI(parts, 0, options);
        return (res && res.trim()) ? stripAlienScriptHallucinations(res) : null;
    }

    // 2. Direct user key path: Google Gemini (supports text and media)
    if (activeGeminiKey) {
        const res = await callGeminiAPICore(parts, 0, options);
        return (res && res.trim()) ? stripAlienScriptHallucinations(res) : null;
    }

    // 3. No personal API key saved -> route to app AI server proxy
    const proxyRes = await callServerAIProxy(parts, options);
    return (proxyRes && proxyRes.trim()) ? stripAlienScriptHallucinations(proxyRes) : null;
}

async function callGroqAPI(parts, modelIndex = 0, options = {}) {
    const hasMedia = parts.some(p => p.inlineData);
    let messageContent = [];

    // Fallback Models List (The Final Solution)
    const textModels = ["openai/gpt-oss-120b", "llama-3.3-70b-versatile", "llama-3.1-8b-instant"];
    const visionModels = []; // Groq vision models retired; media requests are routed to Gemini
    
    const modelsList = hasMedia ? visionModels : textModels;

    // No Groq vision models left: route media to user Gemini key or app server guard
    if (hasMedia && visionModels.length === 0) {
        if (geminiApiKey) return await callGeminiAPICore(parts, 0, options);
        return await callServerAIProxy(parts, options);
    }

    if (modelIndex >= modelsList.length) {
        const friendlyGroq = localizeAiErrorArabic(window.lastGroqError || "overload");
        window.lastAiServerError = friendlyGroq;
        document.getElementById('ai-loading').style.display = 'none';
        const contentBox = document.getElementById('ai-result-content');
        if (!options.silent && contentBox) contentBox.innerHTML = buildAiErrorCardHtml('تعذر الاتصال بالذكاء الاصطناعي', friendlyGroq, '');
        return null;
    }

    const groqModel = modelsList[modelIndex];

    if (hasMedia) {
        parts.forEach(p => {
            if (p.text) {
                messageContent.push({ type: "text", text: p.text });
            } else if (p.inlineData) {
                messageContent.push({ 
                    type: "image_url", 
                    image_url: { url: "data:" + p.inlineData.mimeType + ";base64," + p.inlineData.data } 
                });
            }
        });
    } else {
        const textPrompt = parts.map(p => p.text).join('\n');
        messageContent = textPrompt;
    }

    const contentBox = document.getElementById('ai-result-content');
    if (modelIndex === 0 && !options.silent && !options._retried429) {
        document.getElementById('ai-loading').style.display = 'block';
        const outputContainer = document.getElementById('ai-output-container');
        if (outputContainer) outputContainer.style.display = 'block';

        if(contentBox) contentBox.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جاري التفكير باستعمال Groq...';

        const mermaidContainer = document.getElementById('mermaid-container');
        if(mermaidContainer) mermaidContainer.style.display = 'none';
    }

    try {
        const sysPrompt = (options && options.systemInstruction)
            ? String(options.systemInstruction)
            : (options.useAssistantPrompt ? buildSystemPrompt() : '');
        const messages = sysPrompt
            ? [{ role: "system", content: sysPrompt }, { role: "user", content: messageContent }]
            : [{ role: "user", content: messageContent }];
        const payload = {
            model: groqModel,
            messages: messages,
            temperature: 0.7,
            stream: true
        };

        const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': "Bearer " + groqApiKey
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            let err = {};
            try { err = await response.json(); } catch(e) {}
            const errMsg = err.error?.message || response.statusText;

            // Single retry on HTTP 429 rate limit
            if (response.status === 429 && !options._retried429) {
                console.warn("Groq 429 rate limit hit. Retrying once...");
                await new Promise(r => setTimeout(r, 2000));
                return await callGroqAPI(parts, modelIndex, { ...options, _retried429: true });
            }
            
            // AUTOMATIC FALLBACK LOGIC
            window.lastGroqError = groqModel + ": " + errMsg;
            if (response.status === 404 || response.status === 400 || response.status === 403 || errMsg.toLowerCase().includes("does not exist") || errMsg.toLowerCase().includes("not found")) {
                console.warn(groqModel + " failed. Trying next Groq model...");
                return await callGroqAPI(parts, modelIndex + 1, options);
            }

            if (response.status === 429) {
                window.lastAiServerError = "السيرفر مشغول دلوقتي، جرّب تاني بعد شوية.";
                if (!options.silent) alert(window.lastAiServerError);
            } else {
                window.lastAiServerError = localizeAiErrorArabic(errMsg);
                if (!options.silent) alert(window.lastAiServerError);
            }
            document.getElementById('ai-loading').style.display = 'none';
            return null;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullText = '';
        let isFirstChunk = true;

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split('\n');

            for (const line of lines) {
                if (line.startsWith('data: ') && line !== 'data: [DONE]') {
                    try {
                        const data = JSON.parse(line.substring(6));
                        const textChunk = data.choices[0]?.delta?.content || '';
                        fullText += textChunk;

                        if (isFirstChunk) {
                            if(contentBox) contentBox.innerHTML = '';
                            isFirstChunk = false;
                        }

                        if (typeof options.onChunk === 'function' && fullText) {
                            options.onChunk(fullText);
                        }

                        if(!options.silent && contentBox) {
                            contentBox.innerHTML = marked.parse(fullText);
                        }
                    } catch (e) { }
                }
            }
        }
        
        return fullText;
    } catch (e) {
        console.error("Groq connection error:", e);
        window.lastAiServerError = localizeAiErrorArabic(e);
        if (!options.silent) alert(window.lastAiServerError);
        document.getElementById('ai-loading').style.display = 'none';
        return null;
    }
}

// --- AI Streaming Fetch Logic ---
async function callGeminiAPICore(parts, modelIndex = 0, options = {}) {
    const models = (options && options.model === "gemini-3.5-flash")
        ? ["gemini-3.5-flash", "gemini-3.5-flash-lite"]
        : ["gemini-3.5-flash-lite", "gemini-3.5-flash"];
    if (modelIndex >= models.length) {
        window.lastAiServerError = "السيرفر مشغول دلوقتي أو مفتاح الـ AI الشخصي غير صالح.";
        document.getElementById('ai-loading').style.display = 'none';
        const contentBox = document.getElementById('ai-result-content');
        if(!options.silent && contentBox) contentBox.innerHTML = buildAiErrorCardHtml('تعذر الاتصال بالذكاء الاصطناعي', window.lastAiServerError, '');
        return null;
    }

    const currentModel = models[modelIndex];
    const contentBox = document.getElementById("ai-result-content");

    if (modelIndex === 0 && !options.silent && !options._retried429) {
        document.getElementById("ai-loading").style.display = "block";
        const outputContainer = document.getElementById("ai-output-container");
        if (outputContainer) outputContainer.style.display = "block";
        
        if(contentBox) contentBox.innerHTML = "<i class=\"fa-solid fa-spinner fa-spin\"></i> جاري التفكير واستخراج الإجابة...";
        
        const mermaidContainer = document.getElementById("mermaid-container");
        if(mermaidContainer) mermaidContainer.style.display = "none";
    }

    if (!geminiApiKey) {
        alert("برجاء إدخال مفتاح API الخاص بك من إعدادات الذكاء الاصطناعي أولاً!");
        document.getElementById("ai-loading").style.display = "none";
        return null;
    }

    try {
        const url = "https://generativelanguage.googleapis.com/v1beta/models/" + currentModel + ":streamGenerateContent?alt=sse&key=" + geminiApiKey;
        const payload = {
            contents: [{ parts: parts }],
            generationConfig: { temperature: 0.7 }
        };
        if (options && options.systemInstruction) {
            payload.systemInstruction = { parts: [{ text: String(options.systemInstruction) }] };
        } else if (options.useAssistantPrompt) {
            payload.systemInstruction = { parts: [{ text: buildSystemPrompt() }] };
        }

        const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            let err = {};
            try { err = await response.json(); } catch(e) {}
            const errMsg = err.error?.message || response.statusText;

            // Single retry on HTTP 429 rate limit
            if (response.status === 429 && !options._retried429) {
                console.warn("Gemini 429 rate limit hit. Retrying once...");
                await new Promise(r => setTimeout(r, 2000));
                return await callGeminiAPICore(parts, modelIndex, { ...options, _retried429: true });
            }
            
            // If the model is not found or unsupported, fallback to the next model automatically
            if (response.status === 404 || response.status === 400 || errMsg.toLowerCase().includes("not found") || errMsg.toLowerCase().includes("not supported")) {
                console.warn(currentModel + " failed. Trying next model...");
                return await callGeminiAPICore(parts, modelIndex + 1, options);
            }
            
            if(response.status === 503 || response.status === 429) {
                window.lastAiServerError = "السيرفر مشغول دلوقتي، جرّب تاني بعد شوية.";
                if (!options.silent) alert(window.lastAiServerError);
            } else {
                window.lastAiServerError = localizeAiErrorArabic(errMsg);
                if (!options.silent) alert(window.lastAiServerError);
            }
            document.getElementById("ai-loading").style.display = "none";
            return null;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullText = '';
        let isFirstChunk = true;

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            
            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split('\n');
            
            for(let line of lines) {
                if(line.startsWith('data: ')) {
                    const dataStr = line.replace('data: ', '').trim();
                    if(dataStr) {
                        try {
                            const dataObj = JSON.parse(dataStr);
                            const textPart = dataObj.candidates[0].content.parts[0].text;
                            fullText += textPart;
                            if(isFirstChunk) {
                                document.getElementById('ai-loading').style.display = 'none';
                                isFirstChunk = false;
                            }
                            if (typeof options.onChunk === 'function' && fullText) {
                                options.onChunk(fullText);
                            }
                            // Real-time render
                            if (!options.silent && contentBox) {
                                contentBox.innerHTML = marked.parse(fullText + ' ✍️');
                            }
                        } catch(e) {}
                    }
                }
            }
        }
        
        // Done streaming! Now process final output to extract mermaid
        return fullText;

    } catch (e) {
        console.error("AI Error:", e);
        window.lastAiServerError = localizeAiErrorArabic(e);
        if (!options.silent) alert(window.lastAiServerError);
        document.getElementById('ai-loading').style.display = 'none';
        return null;
    }
}


function sanitizeMermaidCode(code) {
    if (!code) return '';
    let cleaned = code.trim();
    cleaned = cleaned.replace(/^```(?:mermaid)?/i, '').replace(/```$/, '').trim();
    // Quote node labels with Arabic or special characters to prevent Mermaid syntax errors
    cleaned = cleaned.replace(/\[([^\]"\n]+)\]/g, (m, label) => {
        if (/[\u0600-\u06FF\s(),:؛]/.test(label)) {
            return '["' + label.replace(/"/g, "'") + '"]';
        }
        return m;
    });
    cleaned = cleaned.replace(/\(([^)"\n]+)\)/g, (m, label) => {
        if (/[\u0600-\u06FF\s,:؛]/.test(label)) {
            return '("' + label.replace(/"/g, "'") + '")';
        }
        return m;
    });
    return cleaned;
}


window.toggleMilestoneDone = function(cb) {
    if (!cb) return;
    const card = cb.closest('.study-milestone-card');
    if (card) {
        if (cb.checked) {
            card.classList.add('done');
        } else {
            card.classList.remove('done');
        }
    }
};

function convertScheduleTableToCards(text) {
    if (!text || !text.includes('|')) return text;

    // Check if text has markdown table with time/activity columns
    const lines = text.split('\n');
    let inTable = false;
    let tableLines = [];
    let resultLines = [];

    function processCurrentTable(tLines) {
        if (tLines.length < 3) return tLines.join('\n');
        
        // Check if table contains time intervals or pomodoro or schedule columns
        const headerLine = tLines[0].toLowerCase();
        const isScheduleOrPlan = headerLine.includes('وقت') || headerLine.includes('نشاط') || 
                                 headerLine.includes('مادة') || headerLine.includes('يوم') || 
                                 headerLine.includes('فاصل') || headerLine.includes('بومودورو') || 
                                 headerLine.includes('هدف') || headerLine.includes('مدة') ||
                                 tLines.some(l => /\d{1,2}:\d{2}/.test(l) || l.includes('بومودورو') || l.includes('استراحة'));

        if (!isScheduleOrPlan) {
            return tLines.join('\n');
        }

        let html = '\n<div class="study-cards-grid">';
        let stepCount = 0;

        for (let i = 2; i < tLines.length; i++) {
            const rawLine = tLines[i].trim();
            if (!rawLine.startsWith('|') && !rawLine.endsWith('|')) continue;
            const cells = rawLine.split('|').map(c => c.trim()).filter(Boolean);
            if (cells.length === 0) continue;

            const fullRow = cells.join(' ');
            // Filter out all micro-breaks (5 minutes, water, stretching, eyes) to eliminate clutter!
            if (/استراحة قصيرة|شرب ماء|أغمض عينيك|إطالة|مشي خفيف|تمارين تنفس|شاي|إغلاق الإضاءة/i.test(fullRow) && 
                (fullRow.includes('5 دقائق') || fullRow.includes('5 دقيقة') || fullRow.includes('استراحة قصيرة') || cells.length <= 4)) {
                continue;
            }

            stepCount++;
            let badge = 'خطوة #' + stepCount;
            let timeStr = '';
            let titleStr = '';
            let detailsStr = '';

            // Find cell with time (e.g. 18:00 - 18:25 or 09:00 - 09:40)
            const timeCell = cells.find(c => /\d{1,2}:\d{2}/.test(c));
            if (timeCell) timeStr = timeCell;

            // Find cell with day (e.g. اليوم 1 or اليوم الأول or 20 أكتوبر)
            const dayCell = cells.find(c => /اليوم|أكتوبر|نوفمبر|ديسمبر|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر/i.test(c));
            if (dayCell) badge = dayCell;

            // Title is usually the activity or subject
            const nonTimeCells = cells.filter(c => c !== timeCell && c !== dayCell);
            if (nonTimeCells.length > 0) {
                titleStr = nonTimeCells[0].replace(/\*\*/g, '');
                if (nonTimeCells.length > 1) {
                    detailsStr = nonTimeCells.slice(1).map(c => c.replace(/\*\*/g, '').trim()).filter(c => c && c !== '-').join(' • ');
                }
            } else {
                titleStr = cells[0];
            }

            // Clean title
            titleStr = titleStr.replace(/^[\d#\-\s]+/, '');

            html += `
            <div class="study-milestone-card">
                <div class="milestone-card-top">
                    <span class="milestone-badge">${badge}</span>
                    ${timeStr ? `<span class="milestone-time"><i class="fa-regular fa-clock"></i> ${timeStr}</span>` : ''}
                </div>
                <h4 class="milestone-title">${titleStr}</h4>
                ${detailsStr ? `<p class="milestone-details">${detailsStr}</p>` : ''}
                <div class="milestone-check-row">
                    <label class="milestone-check-label">
                        <input type="checkbox" class="milestone-checkbox" onchange="toggleMilestoneDone(this)">
                        <span>أنجزت هذه الخطوة بنجاح ✅</span>
                    </label>
                </div>
            </div>`;
        }

        html += '</div>\n';
        return html;
    }

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
            inTable = true;
            tableLines.push(line);
        } else {
            if (inTable) {
                resultLines.push(processCurrentTable(tableLines));
                tableLines = [];
                inTable = false;
            }
            resultLines.push(line);
        }
    }
    if (inTable && tableLines.length > 0) {
        resultLines.push(processCurrentTable(tableLines));
    }

    return resultLines.join('\n');
}

function cleanAndFormatAIResponse(text) {
    if (!text) return '';
    let clean = stripAlienScriptHallucinations(text);
    // 1. Convert any squished/confusing schedule or backlog tables into beautiful realistic action cards!
    if (typeof convertScheduleTableToCards === 'function') {
        clean = convertScheduleTableToCards(clean);
    }
    // 2. Ensure headers have space after # e.g. "###العنوان" -> "### العنوان"
    clean = clean.replace(/^(#{1,6})([^\s#])/gm, '$1 $2');
    // 3. Clean raw ASCII arrows "->" or "-->" to elegant arrows "←"
    clean = clean.replace(/--?>/g, '←');
    // 4. Clean up any raw HTML <br> tags into clean newlines
    clean = clean.replace(/<br\s*\/?>/gi, '\n');
    // 5. Clean up bold markers with proper spacing
    clean = clean.replace(/\*\*([^*]+)\*\*/g, ' **$1** ');
    return clean;
}

async function processAIOutput(text) {
    // Hide loading indicator
    const loader = document.getElementById('ai-loading');
    if (loader) loader.style.display = 'none';

    // Store raw text for 1-tap copy, speech, and flashcards conversion
    window._lastAiResultText = text;

    const strictMermaidRegex = /```(?:mermaid)?[^\n]*\n([\s\S]*?)```/i;
    const matchStrict = text.match(strictMermaidRegex);
    let mermaidCode = '';
    
    if(matchStrict && (text.includes('mermaid') || matchStrict[1].includes('graph') || matchStrict[1].includes('flowchart') || matchStrict[1].includes('mindmap'))) {
        mermaidCode = sanitizeMermaidCode(matchStrict[1]);
        text = text.replace(strictMermaidRegex, ''); 
    }
    
    const outContainer = document.getElementById('ai-output-container');
    if (outContainer) {
        outContainer.style.display = 'block';
        outContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    const cleanedText = cleanAndFormatAIResponse(text);
    const outBox = document.getElementById('ai-result-content');
    if (outBox) {
        outBox.className = "ai-formatted-report";
        outBox.innerHTML = (typeof marked !== 'undefined' && marked.parse) ? marked.parse(cleanedText) : cleanedText;
        if (localStorage.getItem('study_voice_reply') === 'true' && typeof window.startAIHumanVoice === 'function') {
            window.startAIHumanVoice(outBox.innerText || cleanedText, true);
        }
    }
    
    const mermaidContainer = document.getElementById('mermaid-container');
    if(mermaidCode && mermaidContainer) {
        mermaidContainer.style.display = 'block';
        mermaidContainer.innerHTML = '<div style="text-align:center; padding:15px; color:var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> جاري رسم الخريطة الذهنية...</div>';
        try {
            if (typeof mermaid !== 'undefined') {
                mermaid.initialize({ startOnLoad: false, theme: 'default', securityLevel: 'loose' });
                const id = 'mermaid-graph-' + Date.now();
                const { svg } = await mermaid.render(id, mermaidCode.trim());
                mermaidContainer.innerHTML = '<h3 style="color:var(--primary-color); margin-bottom:15px;"><i class="fa-solid fa-project-diagram"></i> الخريطة الذهنية</h3><div style="overflow-x:auto; background:rgba(15,23,42,0.9); padding:15px; border-radius:12px; border:1px solid rgba(0,229,255,0.2);">' + svg + '</div>';
            }
        } catch (err) {
            console.warn('Mermaid render error handled gracefully:', err);
            // Immediately remove any intrusive error element injected by Mermaid into body
            document.querySelectorAll('div[id^="dmermaid"]').forEach(el => el.remove());
            mermaidContainer.innerHTML = '<div style="background:rgba(0,229,255,0.06); border:1px dashed rgba(0,229,255,0.3); border-radius:12px; padding:18px; text-align:center;"><i class="fa-solid fa-lightbulb" style="color:#00e5ff; font-size:1.5rem; margin-bottom:8px;"></i><h4 style="margin:0 0 6px 0; color:#00e5ff;">الخريطة الذهنية</h4><p style="margin:0; font-size:0.9rem; color:var(--text-muted);">تم تلخيص جميع المفاهيم والروابط في النقاط والشفرات أعلاه بنجاح.</p></div>';
        }
    } else if (mermaidContainer) {
        mermaidContainer.style.display = 'none';
    }
}

// --- AI Output Toolbar Actions (Copy, TTS Speech, Convert to Flashcards) ---
window.copyAIResult = async () => {
    const text = window._lastAiResultText || (document.getElementById('ai-result-content') ? document.getElementById('ai-result-content').innerText : '');
    if (!text) return alert('لا يوجد محتوى لنسخه.');
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
        } else {
            const ta = document.createElement('textarea');
            ta.value = text;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
        }
        const btn = document.getElementById('btn-copy-ai');
        if (btn) {
            const orig = btn.innerHTML;
            btn.innerHTML = '<i class="fa-solid fa-check"></i> تم النسخ بنجاح!';
            btn.style.background = '#2ed573';
            btn.style.borderColor = '#2ed573';
            setTimeout(() => {
                btn.innerHTML = orig;
                btn.style.background = '';
                btn.style.borderColor = '';
            }, 2000);
        }
    } catch (e) {
        alert('تم النسخ!');
    }
};

window._aiSpeechUtterance = null;
window._aiSpeechChunks = [];
window._aiSpeechChunkIdx = 0;

// ==========================================================================
// 🎙️ NATURAL HUMAN VOICE ENGINE (Cloud Neural + Phonetic Bilingual Cleaning)
// ==========================================================================

function cleanAndPrepareHumanSpeech(text) {
    if (!text) return "";
    let clean = String(text);

    // 1. Remove code blocks, tables, and inline code
    clean = clean.replace(/```[\s\S]*?```/g, ' ');
    clean = clean.replace(/`[^`]+`/g, ' ');
    clean = clean.replace(/\|[^\n]+\|/g, ' ');

    // 2. Remove URLs and links: [link text](url) -> link text
    clean = clean.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
    clean = clean.replace(/https?:\/\/\S+/gi, ' ');

    // 3. Remove speaker tags if present e.g. [أحمد]: or سارة:
    clean = clean.replace(/^[\*\_\s]*\[?(?:أحمد|سارة|Ahmed|Sara|المعلم|المساعد)\]?[\*\_\s]*[:\-]\s*/gmi, '');

    // 4. Remove stage directions: (يبتسم), [ضحك], *متحمسة*, (pause)
    clean = clean.replace(/[\(\[\*](?:يبتسم|تبتسم|يضحك|تضحك|ضحك|ابتسامة|متحمس|متحمسة|بهدوء|بفضول|بانبهار|pause|laughs)[\)\]\*]/gi, ' ');

    // 5. Remove ALL EMOJIS, MISC SYMBOLS & DINGBATS
    clean = clean.replace(/[\u{1F000}-\u{1FAFF}\u{200D}\u{FE0F}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{2300}-\u{23FF}\u{2B50}-\u{2B55}\u{20E3}\u{2190}-\u{21FF}]/gu, ' ');

    // 6. Phonetic vocabulary dictionary for natural pronunciation of English & science terms
    const phoneticMap = [
        [/\bالـ\s*AI\b/gi, 'الذكاء الاصطناعي'],
        [/\bAI\b/gi, 'الذكاء الاصطناعي'],
        [/\bالـ\s*DNA\b/gi, 'الحمض النووي دي إن إيه'],
        [/\bDNA\b/gi, 'دي إن إيه'],
        [/\bالـ\s*RNA\b/gi, 'حمض الرنا'],
        [/\bRNA\b/gi, 'آر إن إيه'],
        [/\bATP\b/gi, 'إيه تي بي'],
        [/\bPomodoro\b/gi, 'بومودورو'],
        [/\bTechnique\b/gi, 'تكنيك'],
        [/\bBiology\b/gi, 'بيولوجي'],
        [/\bPhysics\b/gi, 'فيزياء'],
        [/\bChemistry\b/gi, 'كيمياء'],
        [/\bMath\b/gi, 'رياضيات'],
        [/\bPDF\b/gi, 'بي دي إف'],
        [/\bOnline\b/gi, 'أونلاين'],
        [/\bOffline\b/gi, 'أوفلاين'],
        [/\bFlashcards?\b/gi, 'فلاش كاردز'],
        [/\bQuiz\b/gi, 'كويز'],
        [/\bDashboard\b/gi, 'لوحة التحكم'],
        [/\bWhatsApp\b/gi, 'واتساب'],
        [/\bFacebook\b/gi, 'فيسبوك'],
        [/\bApp\b/gi, 'أبلكيشن'],
        [/\bWebsite\b/gi, 'موقع'],
        [/\bGPA\b/gi, 'المعدل التراكمي'],
        [/\bXP\b/gi, 'نقاط خبرة'],
        [/\bLevel\b/gi, 'مستوى'],
        [/\bStreak\b/gi, 'أيام متتالية'],
        [/\bFocus\b/gi, 'تركيز'],
        [/\bTimer\b/gi, 'مؤقت'],
        [/\bBreak\b/gi, 'استراحة'],
        [/\bTask\b/gi, 'مهمة'],
        [/\bNotes?\b/gi, 'ملاحظات'],
        [/\bNASA\b/gi, 'ناسا'],
        [/\bCOVID\b/gi, 'كوفيد']
    ];

    for (const item of phoneticMap) {
        clean = clean.replace(item[0], item[1]);
    }

    // 7. Clean times like (18:00 - 19:30) to natural reading
    clean = clean.replace(/(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})/g, 'من $1 إلى $3 و $4 دقيقة');
    clean = clean.replace(/(\d{1,2}):(\d{2})/g, '$1 و $2 دقيقة');

    // 8. Remove markdown headers, bold, italics, brackets, bullets
    clean = clean.replace(/^#{1,6}\s+/gm, ' ');
    clean = clean.replace(/[\*\_\[\]\#\<\>\~\\\/]/g, ' ');
    clean = clean.replace(/[\(\)]/g, ' ');
    clean = clean.replace(/["'«»“”]/g, ' ');
    clean = clean.replace(/^[-*•]\s+/gm, ' ');

    // 9. Normalize pauses, colons, dashes
    clean = clean.replace(/[:：]/g, '، ');
    clean = clean.replace(/[–—\-]/g, ' ');
    clean = clean.replace(/\.{2,}/g, '، ');
    clean = clean.replace(/([،,؛;!?؟]+)/g, '$1 ');

    // 10. Collapse multiple spaces
    clean = clean.replace(/\s+/g, ' ').trim();

    return clean;
}

window.cleanAndPrepareHumanSpeech = cleanAndPrepareHumanSpeech;

window._currentHumanAudio = null;
window._humanVoiceCancel = null;
window._isAiSpeaking = false;

window.stopHumanVoice = function() {
    window._isAiSpeaking = false;
    if (typeof window._humanVoiceCancel === 'function') {
        window._humanVoiceCancel();
    }
    if (window.speechSynthesis) {
        try { window.speechSynthesis.cancel(); } catch(e) {}
    }
    if (window._currentHumanAudio) {
        try {
            window._currentHumanAudio.pause();
            window._currentHumanAudio.currentTime = 0;
            window._currentHumanAudio.src = '';
        } catch(e) {}
        window._currentHumanAudio = null;
    }
    const btn = document.getElementById('btn-speak-ai');
    if (btn) {
        btn.innerHTML = '<i class="fa-solid fa-volume-high"></i> استماع صوتي 🔊';
        btn.style.background = 'rgba(0,229,255,0.15)';
        btn.style.borderColor = '#00e5ff';
        btn.style.color = '#00e5ff';
    }
};

window.playHumanVoice = function(text, options = {}) {
    const {
        onDone = null,
        onError = null,
        speed = 0.96,
        isFemale = true
    } = options;

    window.stopHumanVoice();
    window._isAiSpeaking = true;

    const cleanText = cleanAndPrepareHumanSpeech(text);
    if (!cleanText) {
        window._isAiSpeaking = false;
        if (onDone) onDone();
        return;
    }

    const chunks = (typeof splitTextIntoTTSChunks === 'function') 
        ? splitTextIntoTTSChunks(cleanText, 130) 
        : [cleanText];
        
    if (chunks.length === 0) {
        window._isAiSpeaking = false;
        if (onDone) onDone();
        return;
    }

    let chunkIdx = 0;
    let cancelled = false;

    window._humanVoiceCancel = function() {
        cancelled = true;
        window._isAiSpeaking = false;
        if (window._currentHumanAudio) {
            try {
                window._currentHumanAudio.pause();
                window._currentHumanAudio.currentTime = 0;
                window._currentHumanAudio.src = '';
            } catch(e) {}
            window._currentHumanAudio = null;
        }
        if (window.speechSynthesis) {
            try { window.speechSynthesis.cancel(); } catch(e) {}
        }
    };

    function playChunkViaDeviceNaturalTTS(chunk, femaleVoice, spd, cb) {
        if (!('speechSynthesis' in window)) {
            if (cb) cb();
            return;
        }
        try {
            const synth = window.speechSynthesis;
            synth.cancel();
            const voices = synth.getVoices() || [];
            const arVoices = voices.filter(v => v && v.lang && (v.lang.toLowerCase().startsWith('ar') || (v.name && /arabic|عربي/i.test(v.name))));
            arVoices.sort((a, b) => {
                const aScore = (a.name.includes('Natural') || a.name.includes('Online') || a.name.includes('Google') || a.name.includes('Neural')) ? 10 : 0;
                const bScore = (b.name.includes('Natural') || b.name.includes('Online') || b.name.includes('Google') || b.name.includes('Neural')) ? 10 : 0;
                return bScore - aScore;
            });

            let chosenVoice = null;
            if (femaleVoice) {
                chosenVoice = arVoices.find(v => /female|salma|hoda|laila|maryam|sara|zeina/i.test(v.name)) || arVoices[0];
            } else {
                chosenVoice = arVoices.find(v => /male|tarik|maged|shakir|omar|hamed/i.test(v.name)) || arVoices[0];
            }

            const utter = new SpeechSynthesisUtterance(chunk);
            if (chosenVoice) {
                utter.voice = chosenVoice;
                utter.lang = chosenVoice.lang || 'ar-EG';
            } else {
                utter.lang = 'ar-EG';
            }
            utter.rate = (spd || 0.96) * 0.95;
            utter.pitch = 1.0;

            utter.onend = () => { if (cb) cb(); };
            utter.onerror = (e) => {
                console.warn('Device speech chunk error:', e);
                if (cb) cb();
            };

            synth.speak(utter);
        } catch(err) {
            console.warn("Device TTS error:", err);
            if (cb) cb();
        }
    }

    function playNext() {
        if (cancelled) return;
        if (chunkIdx >= chunks.length) {
            window._isAiSpeaking = false;
            if (onDone) onDone();
            return;
        }

        const currentChunk = chunks[chunkIdx++];
        
        // Primary: Google Neural Human Stream (Smooth, natural, warm audio!)
        const url = 'https://translate.google.com/translate_tts?ie=UTF-8&tl=ar&client=tw-ob&q=' + encodeURIComponent(currentChunk);
        const audio = new Audio();
        audio.referrerPolicy = 'no-referrer';
        audio.src = url;
        audio.playbackRate = speed || 0.96;
        window._currentHumanAudio = audio;

        audio.onended = () => {
            if (cancelled) return;
            setTimeout(playNext, 300);
        };

        audio.onerror = (err) => {
            if (cancelled) return;
            console.warn("Google Neural TTS audio stream error, fallback to device natural voice:", err);
            playChunkViaDeviceNaturalTTS(currentChunk, isFemale, speed, () => {
                if (!cancelled) setTimeout(playNext, 250);
            });
        };

        const playPromise = audio.play();
        if (playPromise !== undefined) {
            playPromise.catch(e => {
                if (cancelled) return;
                console.warn("Audio autoplay blocked, fallback to device natural voice:", e);
                playChunkViaDeviceNaturalTTS(currentChunk, isFemale, speed, () => {
                    if (!cancelled) setTimeout(playNext, 250);
                });
            });
        }
    }

    playNext();
};

window.startAIHumanVoice = function(textOverride = '', silentErrors = false) {
    const btn = document.getElementById('btn-speak-ai');
    const contentEl = document.getElementById('ai-result-content');
    const rawText = (textOverride || (contentEl ? contentEl.innerText : '') || window._lastAiResultText || '').trim();
    if (!rawText) {
        if (!silentErrors) alert('لا يوجد نص لقراءته.');
        return;
    }

    const cleanText = cleanAndPrepareHumanSpeech(rawText);
    if (!cleanText || cleanText.length < 4) {
        if (!silentErrors) alert('لا يوجد نص عربي واضح لقراءته.');
        return;
    }

    if (btn) {
        btn.innerHTML = '<i class="fa-solid fa-stop fa-spin"></i> إيقاف الصوت ⏹️';
        btn.style.background = 'rgba(239, 68, 68, 0.2)';
        btn.style.borderColor = '#ef4444';
        btn.style.color = '#f87171';
    }

    window.playHumanVoice(cleanText, {
        speed: 0.96,
        isFemale: true,
        onDone: () => {
            window.stopHumanVoice();
        },
        onError: () => {
            window.stopHumanVoice();
        }
    });
};

window.toggleSpeakAIResult = function() {
    // Toggle off if currently speaking
    if (window._isAiSpeaking) {
        window.stopHumanVoice();
        return;
    }
    window.startAIHumanVoice('', false);
};

window.toggleVoiceReply = (on) => {
    localStorage.setItem('study_voice_reply', on ? 'true' : 'false');
    const cb = document.getElementById('voice-reply-toggle');
    if (cb) cb.checked = !!on;
    if (!on && typeof window.stopHumanVoice === 'function') {
        window.stopHumanVoice();
    }
};

function setupVoiceReplyToggle() {
    if (document.getElementById('voice-reply-toggle')) return;
    const anchor = document.getElementById('ai-provider-select');
    if (!anchor || !anchor.parentNode || !anchor.parentNode.parentNode) return;
    const row = document.createElement('label');
    row.style.cssText = 'display:flex; align-items:center; gap:8px; margin:12px 0; cursor:pointer;';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.id = 'voice-reply-toggle';
    cb.checked = localStorage.getItem('study_voice_reply') === 'true';
    cb.addEventListener('change', () => window.toggleVoiceReply(cb.checked));
    const span = document.createElement('span');
    span.textContent = 'الرد بالصوت';
    row.appendChild(cb);
    row.appendChild(span);
    anchor.parentNode.parentNode.insertBefore(row, anchor.parentNode.nextSibling);
}
document.addEventListener('DOMContentLoaded', setupVoiceReplyToggle);

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && typeof window.stopHumanVoice === 'function') {
        window.stopHumanVoice();
    }
});


window.convertAIToFlashcards = () => {
    const text = window._lastAiResultText || (document.getElementById('ai-result-content') ? document.getElementById('ai-result-content').innerText : '');
    if (!text.trim()) return alert('لا توجد معلومات لتحويلها إلى بطاقات.');

    const extractedCards = [];
    const qaPattern = /(?:[0-9]+[.-]|\*|-)?\s*(?:س|سؤال|Q|السؤال)\s*[:：\-]?\s*([^\n\r]+?)(?:\r?\n)+(?:[0-9]+[.-]|\*|-)?\s*(?:ج|جواب|إجابة|A|الإجابة)\s*[:：\-]?\s*([^\n\r]+)/gi;
    let match;
    while ((match = qaPattern.exec(text)) !== null) {
        const q = match[1].trim();
        const a = match[2].trim();
        if (q.length > 3 && a.length > 1) {
            extractedCards.push({ q, a });
        }
    }

    if (extractedCards.length === 0) {
        const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.startsWith('-') || l.startsWith('*') || /^[0-9]+[.-]/.test(l));
        lines.slice(0, 5).forEach((line, idx) => {
            const clean = line.replace(/^[-*0-9.]+\s*/, '').trim();
            if (clean.includes(':') || clean.includes(' - ')) {
                const parts = clean.split(/[:\-]/);
                extractedCards.push({ q: parts[0].trim(), a: parts.slice(1).join(' ').trim() });
            } else if (clean.length > 10) {
                extractedCards.push({ q: 'نقطة هامة (' + (idx + 1) + ')', a: clean });
            }
        });
    }

    if (extractedCards.length === 0) {
        extractedCards.push({
            q: "أهم ملخص مستخرج بالذكاء الاصطناعي",
            a: text.substring(0, 180) + '...'
        });
    }

    const defaultSubject = (typeof subjects !== 'undefined' && subjects && subjects.length > 0) ? subjects[0].id : 'general';
    extractedCards.forEach(c => {
        flashcards.push({
            id: Date.now().toString() + Math.random().toString(36).substr(2, 4),
            subjectId: defaultSubject,
            q: c.q,
            a: c.a
        });
    });

    saveData();
    if (typeof renderFlashcards === 'function') renderFlashcards();

    const btn = document.getElementById('btn-convert-flashcards');
    if (btn) {
        const orig = btn.innerHTML;
        btn.innerHTML = '✓ تم إنشاء ' + extractedCards.length + ' بطاقات!';
        btn.style.background = '#2ed573';
        btn.style.borderColor = '#2ed573';
        btn.style.color = '#fff';
        setTimeout(() => {
            btn.innerHTML = orig;
            btn.style.background = '';
            btn.style.borderColor = '';
            btn.style.color = '';
        }, 2500);
    }

    if (confirm('🎉 تم تحويل الشرح إلى ' + extractedCards.length + ' بطاقات استذكار بنجاح!\n\nهل تريد الذهاب إلى غرفة البطاقات للاختبار الآن؟')) {
        const navItem = document.querySelector('.nav-links li[data-page="flashcards"]') || document.querySelector('.mobile-bottom-nav .nav-item[data-page="flashcards"]');
        if (navItem) navItem.click();
    }
};



// ====== Notifications System (Motivational + Prayer Times) ======
(function() {
    // Motivational messages
    const motivationalMsgs = [
        { title: "قوم ذاكر! 📚", body: "كل دقيقة بتضيعها مش هترجع.. قوم ابدأ دلوقتي!" },
        { title: "فاكر حلمك؟ 🌟", body: "النجاح مش بييجي لوحده.. قوم اعمل اللي عليك!" },
        { title: "وقت المذاكرة! ⏰", body: "ربع ساعة بس ابدأ بيها وهتلاقي نفسك كملت!" },
        { title: "أنت قدها! 💪", body: "ثق في نفسك وابدأ.. مفيش حاجة صعبة على اللي بيحاول!" },
        { title: "ذاكر شوية 📖", body: "المذاكرة اليومية ولو بسيطة أحسن من التراكم!" },
        { title: "تحفيز! 🔥", body: "اللي بيذاكر كل يوم شوية بيلاقي نفسه متفوق آخر السنة!" },
        { title: "قوم يا بطل! 🏆", body: "كل ما تذاكر دلوقتي هتشكر نفسك بعدين!" },
        { title: "ورد يومك! 📝", body: "خلصت مذاكرة النهاردة؟ لسه فاضل وقت ابدأ!" },
        { title: "فكرة حلوة 💡", body: "راجع اللي ذاكرته امبارح 10 دقائق بس.. هيفرق معاك!" },
        { title: "ما تنساش! 🎯", body: "هدفك قريب.. بس محتاج منك شوية مجهود كمان!" }
    ];

    // Prayer names
    const prayerNames = {
        Fajr: "الفجر 🌅",
        Sunrise: "الشروق ☀️",
        Dhuhr: "الظهر 🕐",
        Asr: "العصر 🌤️",
        Maghrib: "المغرب 🌅",
        Isha: "العشاء 🌙"
    };

    // Request notification permission
    async function requestNotifPermission() {
        if (!("Notification" in window)) return false;
        if (Notification.permission === "granted") return true;
        if (Notification.permission === "denied") return false;
        const perm = await Notification.requestPermission();
        return perm === "granted";
    }

    // Show notification
        function showNotification(title, body, icon) {
        if (Notification.permission !== "granted") return;
        
        if (navigator.serviceWorker) {
            navigator.serviceWorker.ready.then(reg => {
                reg.showNotification(title, {
                    body: body,
                    icon: icon || "icons/icon-192.png",
                    badge: "icons/icon-192.png",
                    vibrate: [200, 100, 200],
                    dir: "rtl",
                    lang: "ar",
                    tag: title,
                    renotify: true
                });
            });
        } else {
            try {
                new Notification(title, { body: body, icon: icon || "icons/icon-192.png", dir: "rtl" });
            } catch(e) { console.log(e); }
        }
    }

    // Fetch prayer times
    async function fetchPrayerTimes() {
        try {
            const saved = localStorage.getItem("study_prayer_times");
            const savedDate = localStorage.getItem("study_prayer_date");
            const today = new Date().toDateString();
            
            if (saved && savedDate === today) {
                return JSON.parse(saved);
            }

            // Try geolocation first
            let lat = 30.0444, lng = 31.2357; // Default: Cairo
            try {
                const pos = await new Promise((resolve, reject) => {
                    navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
                });
                lat = pos.coords.latitude;
                lng = pos.coords.longitude;
            } catch(e) {}

            const res = await fetch("https://api.aladhan.com/v1/timings/" + Math.floor(Date.now()/1000) + "?latitude=" + lat + "&longitude=" + lng + "&method=5");
            const data = await res.json();
            
            if (data.code === 200) {
                const timings = data.data.timings;
                localStorage.setItem("study_prayer_times", JSON.stringify(timings));
                localStorage.setItem("study_prayer_date", today);
                return timings;
            }
        } catch(e) {
            console.log("Prayer times fetch error:", e);
        }
        return null;
    }

    // Check prayer times
    let notifiedPrayers = JSON.parse(localStorage.getItem("study_notified_prayers") || "{}");
    
    async function checkPrayerTimes() {
        if (localStorage.getItem("study_prayer_notif") !== "true") return;
        
        const timings = await fetchPrayerTimes();
        if (!timings) return;

        const now = new Date();
        const today = now.toDateString();
        
        // Reset notified prayers for new day
        if (notifiedPrayers._date !== today) {
            notifiedPrayers = { _date: today };
        }

        const prayers = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
        
        for (const prayer of prayers) {
            if (notifiedPrayers[prayer]) continue;
            
            const pTime = timings[prayer];
            if (!pTime) continue;
            
            const [h, m] = pTime.split(":").map(Number);
            const prayerMinutes = h * 60 + m;
            const nowMinutes = now.getHours() * 60 + now.getMinutes();
            
            // Notify 2 minutes before prayer
            if (nowMinutes >= prayerMinutes - 2 && nowMinutes <= prayerMinutes + 5) {
                showNotification(
                    "حان وقت صلاة " + prayerNames[prayer],
                    "قم للصلاة.. الصلاة خير من كل شيء 🤲",
                    "icons/icon-192.png"
                );
                notifiedPrayers[prayer] = true;
                localStorage.setItem("study_notified_prayers", JSON.stringify(notifiedPrayers));
            }
        }
    }

    // Send motivational notification
    let lastMotivTime = parseInt(localStorage.getItem("study_last_motiv") || "0");
    
    function checkMotivational() {
        if (localStorage.getItem("study_motiv_notif") !== "true") return;
        
        const interval = 90 * 60 * 1000; // Every 90 minutes
        if (Date.now() - lastMotivTime < interval) return;
        
        const msg = motivationalMsgs[Math.floor(Math.random() * motivationalMsgs.length)];
        showNotification(msg.title, msg.body);
        lastMotivTime = Date.now();
        localStorage.setItem("study_last_motiv", String(lastMotivTime));
    }

    // Initialize
    async function initNotifications() {
        const hasPermission = await requestNotifPermission();
        if (!hasPermission) return;
        
        // Enable both by default on first visit
        if (localStorage.getItem("study_motiv_notif") === null) {
            localStorage.setItem("study_motiv_notif", "true");
        }
        if (localStorage.getItem("study_prayer_notif") === null) {
            localStorage.setItem("study_prayer_notif", "true");
        }

        // Check every minute
        setInterval(() => {
            checkPrayerTimes();
            checkMotivational();
        }, 60000);

        // Initial check after 10 seconds
        setTimeout(() => {
            checkPrayerTimes();
            checkMotivational();
        }, 10000);
    }

    // Setup notification toggles
    window.addEventListener("DOMContentLoaded", () => {
        const motivToggle = document.getElementById("motiv-notif-toggle");
        const prayerToggle = document.getElementById("prayer-notif-toggle");

        if (motivToggle) {
            motivToggle.checked = localStorage.getItem("study_motiv_notif") === "true";
            motivToggle.addEventListener("change", async () => {
                if (motivToggle.checked) {
                    const ok = await requestNotifPermission();
                    if (!ok) { motivToggle.checked = false; alert("يرجى السماح بالإشعارات من إعدادات المتصفح"); return; }
                    alert("تم تفعيل إشعارات التحفيز! ستصلك رسالة تحفيزية كل 90 دقيقة.");
                }
                localStorage.setItem("study_motiv_notif", motivToggle.checked ? "true" : "false");
            });
        }
        if (prayerToggle) {
            prayerToggle.checked = localStorage.getItem("study_prayer_notif") === "true";
            prayerToggle.addEventListener("change", async () => {
                if (prayerToggle.checked) {
                    const ok = await requestNotifPermission();
                    if (!ok) { prayerToggle.checked = false; alert("يرجى السماح بالإشعارات من إعدادات المتصفح"); return; }
                    alert("تم تفعيل إشعارات الصلاة! سيصلك تنبيه وقت كل صلاة.");
                }
                localStorage.setItem("study_prayer_notif", prayerToggle.checked ? "true" : "false");
            });
        }

        initNotifications();
    });
})();

window.generateMindmap = async () => {
    const text = document.getElementById("ai-lesson-text").value.trim();
    if(!text) return alert("يرجى كتابة أو لصق نص الدرس أولاً، أو تجربة أحد الدروس الجاهزة بالأسفل!");

    const mode = window.selectedAiQuickMode || "summary";
    let prompt = `أنت معلم ومساعد مذاكرة ذكي للطلاب العرب. المطلوب تلخيص هذا المحتوى بأسلوب عربي فصيح، راقٍ ومريح جداً للعين:
1. ## 📌 الفكرة العامة والملخص الشامل (فقرة تمهيدية تشرح لب الموضوع ببساطة وعمق).
2. ### 🌟 أهم الأركان والنقاط الجوهرية (في شكل نقاط مرتبة بإيموجي واضح، وتجنب تماماً الجداول المعقدة أو الرموز الغريبة).
3. ## 💡 شفرات الحفظ والتذكر السحرية (Mnemonics) بأساليب ذكية وعملية.
4. ## 🎯 أهم 3 أسئلة متوقعة في الامتحان مع إجاباتها النموذجية.
5. في نهاية الرد، ارسم خريطة ذهنية بسيطة بصيغة Mermaid داخل بلوك \`\`\`mermaid مع وضع جميع نصوص العقد العربية داخل علامات اقتباس مزدوجة حصراً مثل: root["اسم الدرس"] لتفادي أي خطأ برمجي.

النص:
${text}`;

    if (mode === "brief") {
        prompt = "أنت معلم ذكي وموجز. لخص هذا النص التعليمي في 3 أسطر فقط تحتوي على زبدة الدرس وأهم معلومة تأتي في الامتحان.\nالنص:\n" + text;
    } else if (mode === "exam") {
        prompt = "أنت واضع امتحانات خبير. استخرج من هذا الدرس أهم 5 أسئلة امتحانات متوقعة مع الإجابات النموذجية الكاملة لكل سؤال.\nالنص:\n" + text;
    } else if (mode === "simple") {
        prompt = "أنت معلم موهوب في التبسيط. اشرح هذا المحتوى كأنك تشرح لطفل في المرحلة الابتدائية بأسلوب قصصي ممتع وتشبيهات واقعية تجعل الفكرة راسخة في الذاكرة.\nالنص:\n" + text;
    } else if (mode === "mnemonic") {
        prompt = "أنت خبير في تقنيات الذاكرة والاستذكار. استخرج من هذا الدرس شفرات حفظ سحرية (Mnemonics) وروابط ذهنية تساعد الطالب على استرجاع المعلومات فوراً في الامتحان.\nالنص:\n" + text;
    }

    const res = await callGeminiAPI([{ text: prompt }], { useAssistantPrompt: true, model: "gemini-3.5-flash-lite" });
    if(res) processAIOutput(res);
};

// --- YouTube Transcript Fetch ---
function extractYouTubeId(url) {
    const patterns = [
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/)([a-zA-Z0-9_-]{11})/,
        /^([a-zA-Z0-9_-]{11})$/
    ];
    for (const p of patterns) {
        const match = url.match(p);
        if (match) return match[1];
    }
    return null;
}

window.fetchYouTubeTranscript = async () => {
    const url = document.getElementById('ai-youtube-url').value.trim();
    if (!url) return alert('ألصق رابط فيديو يوتيوب أولاً!');

    const videoId = extractYouTubeId(url);
    if (!videoId) return alert('الرابط غير صحيح! تأكد من أنه رابط يوتيوب.');

    const status = document.getElementById('yt-fetch-status');
    status.style.display = 'block';
    status.style.background = 'var(--bg-color)';
    status.style.color = 'var(--text-muted)';
    status.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جاري جلب نص الفيديو...';

    const INVIDIOUS_INSTANCE = 'https://invidious.nerdvpn.de';
    let transcript = '';
    let errorReason = '';

    try {
        const fetchWithTimeout = (targetUrl, ms = 8000) => {
            if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
                return fetch(targetUrl, { signal: AbortSignal.timeout(ms) });
            }
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), ms);
            return fetch(targetUrl, { signal: controller.signal }).finally(() => clearTimeout(timer));
        };

        const res = await fetchWithTimeout(`${INVIDIOUS_INSTANCE}/api/v1/captions/${encodeURIComponent(videoId)}`, 8000);
        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }
        const captions = await res.json();

        if (Array.isArray(captions) && captions.length > 0) {
            let captionUrl = captions.find(c => c.language_code === 'ar')?.url
                          || captions.find(c => c.language_code === 'en')?.url
                          || captions[0]?.url;

            if (captionUrl) {
                if (!captionUrl.startsWith('http')) captionUrl = INVIDIOUS_INSTANCE + captionUrl;
                const subRes = await fetchWithTimeout(captionUrl + '&fmt=json3', 8000);
                if (subRes.ok) {
                    const subData = await subRes.json();
                    if (subData && Array.isArray(subData.events)) {
                        transcript = subData.events
                            .filter(e => e.segs)
                            .map(e => e.segs.map(s => s.utf8).join(''))
                            .join(' ')
                            .replace(/\n/g, ' ')
                            .trim();
                    }
                }
            }
        }
    } catch (e) {
        console.warn(`Invidious caption fetch failed:`, e && e.message ? e.message : e);
        errorReason = (e && (e.name === 'AbortError' || e.name === 'TimeoutError'))
            ? 'انتهت مهلة الاتصال بمصدر الترجمة.'
            : 'تعذر الاتصال بمصدر الترجمة حالياً.';
    }

    if (transcript) {
        document.getElementById('ai-youtube-text').value = transcript;
        status.style.background = 'rgba(0,200,0,0.1)';
        status.style.color = 'var(--success)';
        status.innerHTML = '✅ تم جلب نص الفيديو بنجاح! اضغط "استخراج الزبدة والملخص" الآن.';
    } else {
        status.style.background = 'rgba(255,0,0,0.1)';
        status.style.color = 'var(--danger)';
        status.textContent = '⚠️ ' + (errorReason || 'لم نتمكن من جلب النص تلقائياً (الفيديو قد لا يحتوي على ترجمة).') + ' يمكنك لصق النص يدوياً في المربع أدناه.';
    }
}

window.summarizeYouTube = async () => {
    const text = document.getElementById('ai-youtube-text').value.trim();
    if(!text) return alert('يرجى لصق نص فيديو اليوتيوب أولاً');
    
    const prompt = `أنت مساعد ومعلم مذاكرة ذكي للطلاب العرب. هذا تفريغ نصي لفيديو تعليمي.\nالمطلوب منك:\n1. استخراج زبدة الشرح والأفكار الأساسية بأسلوب عربي فصيح وراقٍ.\n2. ترتيب أهم الأركان في نقاط واضحة ومريحة جداً للعين (تجنب تماماً الجداول المعقدة أو الرموز المشتتة).\n3. أهم الأسئلة المتوقعة في الامتحان مع إجاباتها النموذجية.\n4. نصيحة ذهبية لتثبيت ما تم شرحه بسهولة.\nالنص:\n${text}`;
    const res = await callGeminiAPI([{ text: prompt }], { useAssistantPrompt: true, model: "gemini-3.5-flash-lite" });
    if(res) processAIOutput(res);
}

window._selectedAiImageFile = null;
window.handleAiImageSelect = (file) => {
    if (!file) return;
    window._selectedAiImageFile = file;
    const previewBox = document.getElementById('ai-image-preview-container');
    const thumb = document.getElementById('ai-image-preview-thumb');
    const nameEl = document.getElementById('ai-image-preview-name');
    if (previewBox && thumb) {
        const reader = new FileReader();
        reader.onload = (e) => {
            thumb.src = e.target.result;
            if (nameEl) nameEl.textContent = '📷 تم اختيار: ' + (file.name || 'صورة من الكاميرا');
            previewBox.style.display = 'block';
        };
        reader.readAsDataURL(file);
    }
};

window.summarizeImage = async () => {
    let file = window._selectedAiImageFile;
    if (!file) {
        const fileInput = document.getElementById('ai-image-upload');
        const camInput = document.getElementById('ai-camera-upload');
        if (camInput && camInput.files && camInput.files.length > 0) {
            file = camInput.files[0];
        } else if (fileInput && fileInput.files && fileInput.files.length > 0) {
            file = fileInput.files[0];
        }
    }
    if(!file) return alert('يرجى تصوير أو اختيار صورة (سبورة، صفحة كتاب، أو سكرين شوت) أولاً!');
    
    document.getElementById('ai-loading').style.display = 'block';
    const reader = new FileReader();
    reader.onload = async (e) => {
        const base64Data = e.target.result.split(',')[1];
        const mimeType = file.type || 'image/jpeg';
        const promptText = "أنت معلم ومساعد مذاكرة ذكي للطلاب العرب. هذه صورة (لقطة شاشة أو سبورة شرح أو صفحة كتاب).\nالمطلوب منك:\n1. استخراج وقراءة المحتوى التعليمي في الصورة بدقة.\n2. تلخيص الأفكار الرئيسية في نقاط واضحة ومريحة للقراءة.\n3. استخراج 3 أسئلة امتحانات متوقعة مع إجاباتها النموذجية.\n4. تقديم شفرة أو نصيحة لتثبيت المعلومة وتذكرها بسهولة.";
        const parts = [{ text: promptText }, { inlineData: { mimeType: mimeType, data: base64Data } }];
        const res = await callGeminiAPI(parts, { useAssistantPrompt: true });
        if(res) processAIOutput(res);
        else document.getElementById('ai-loading').style.display = 'none';
    };
    reader.onerror = () => {
        alert("حدث خطأ أثناء قراءة ملف الصورة.");
        document.getElementById('ai-loading').style.display = 'none';
    };
    reader.readAsDataURL(file);
};

let recognition; let isDictating = false;
if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.continuous = true; recognition.interimResults = true; recognition.lang = 'ar-EG'; recognition.maxAlternatives = 1;
    recognition.onresult = function(e) {
        let finalTranscript = '';
        for (let i = e.resultIndex; i < e.results.length; ++i) {
            if (e.results[i].isFinal) finalTranscript += e.results[i][0].transcript + ' ';
        }
        if(finalTranscript) document.getElementById('dictation-text').value += finalTranscript;
    };
    recognition.onerror = function(e) { 
        if(e.error === 'not-allowed') { alert('اسمح للميكروفون!'); isDictating = false; }
        console.log('Speech error:', e.error);
    };
    // Auto-restart when recognition stops unexpectedly
    recognition.onend = function() {
        if (isDictating) {
            try { recognition.start(); } catch(e) {}
        }
    };
}

window.toggleDictation = () => {
    if (!recognition) return alert('متصفحك لا يدعم هذه الخاصية. استخدم جوجل كروم.');
    const btn = document.getElementById('btn-dictation');
    if (isDictating) {
        recognition.stop(); isDictating = false;
        btn.innerHTML = '<i class="fa-solid fa-microphone"></i> ابدأ الاستماع والتسجيل'; btn.style.backgroundColor = 'var(--danger)';
    } else {
        recognition.start(); isDictating = true;
        btn.innerHTML = '<i class="fa-solid fa-stop"></i> إيقاف الاستماع'; btn.style.backgroundColor = 'var(--text-muted)';
    }
}

window.summarizeDictation = async () => {
    const text = document.getElementById('dictation-text').value.trim();
    if(!text) return alert('لا يوجد نص. قم بالتشغيل أولاً.');
    const prompt = `هذا تفريغ صوتي لشرح مدرس. صحح أي أخطاء لغوية أو إملائية، واستخرج "الزبدة" مرتبة في نقاط جميلة ومريحة جداً للعين، بأسلوب عربي فصيح خالٍ من الجداول المزدحمة أو الرموز المشتتة.\nالنص:\n${text}`;
    const res = await callGeminiAPI([{ text: prompt }], { useAssistantPrompt: true, model: "gemini-3.5-flash-lite" });
    if(res) processAIOutput(res);
}

// --- PDF Summarization ---
window.summarizePDF = async () => {
    const fileInput = document.getElementById('ai-pdf-upload');
    if(fileInput.files.length === 0) return alert('يرجى اختيار ملف PDF أولاً!');

    const file = fileInput.files[0];
    if(file.type !== 'application/pdf') return alert('يرجى اختيار ملف بصيغة PDF فقط!');

    try {
        document.getElementById('ai-loading').style.display = 'block';
        document.getElementById('ai-output-container').style.display = 'none';

        const arrayBuffer = await file.arrayBuffer();
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
        const totalPages = pdf.numPages;

        document.getElementById('pdf-page-info').style.display = 'block';
        document.getElementById('pdf-page-count').textContent = `📄 تم تحميل الملف: ${totalPages} صفحة`;

        let fullText = '';
        const maxPages = Math.min(totalPages, 30); // Limit to 30 pages for API
        for (let i = 1; i <= maxPages; i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();
            const pageText = content.items.map(item => item.str).join(' ');
            fullText += `\n--- صفحة ${i} ---\n${pageText}`;
        }

        if(!fullText.trim()) {
            alert('هذا الملف يبدو أنه يحتوي على صور فقط (Scanned PDF) ولا يمكن قراءة النص منه. جرب التقاط صورة (Screenshot) واستخدم تلخيص الصور بدلاً من ذلك.');
            document.getElementById('ai-loading').style.display = 'none';
            return;
        }

        // Truncate if text is too long for the API
        if(fullText.length > 25000) fullText = fullText.substring(0, 25000) + '\n...(تم اقتطاع الباقي لتجنب تجاوز الحد)';

        const prompt = `أنت مساعد ومعلم مذاكرة ذكي ومتخصص للطلاب العرب. تم إعطاؤك نص مستخرج من ملف PDF دراسي.
المطلوب منك:
1. **ملخص شامل ومنظم** للمحتوى في نقاط واضحة وعناوين فرعية مريحة جداً للقراءة، بدون أي جداول معقدة.
2. **شفرات وأساليب للتذكر** (Mnemonics) لأهم المعلومات والمصطلحات.
3. **أسئلة مراجعة سريعة** (3-5 أسئلة) لاختبار الفهم مع الإجابات النموذجية.
4. **خريطة ذهنية** بسيطة بصيغة Mermaid.js داخل بلوك \`\`\`mermaid مع وضع جميع النصوص العربية داخل علامات اقتباس مزدوجة مثل: A["نص عربي"].
اكتب بلغة عربية فصيحة وسليمة ومريحة للعين.

النص المستخرج من الملف:
${fullText}`;

        const res = await callGeminiAPI([{ text: prompt }], { useAssistantPrompt: true, model: "gemini-3.5-flash-lite" });
        if(res) processAIOutput(res);
    } catch(e) {
        console.error("PDF summary error:", e);
        alert('حدث خطأ في قراءة ملف الـ PDF. تأكد أن الملف سليم وجرّب مرة أخرى.');
        document.getElementById('ai-loading').style.display = 'none';
    }
}

// --- Study Motivation Notifications ---
const motivationMessages = [
    "⏰ هل بدأت مذاكرتك اليوم؟ كل دقيقة بتفرق!",
    "📚 مراجعة سريعة أحسن من مراجعة متأخرة!",
    "💪 ذاكرت شوية النهاردة؟ حتى لو 10 دقايق، ابدأ دلوقتي!",
    "🎯 فاكر المهام اللي عليك؟ ادخل التطبيق وخلصها!",
    "🧠 عقلك محتاج تمرين! افتح بطاقات الحفظ وراجع شوية.",
    "🌟 النجاح مش بالحظ، النجاح بالاستمرارية. ذاكر حتى لو شوية!",
    "📖 أقرب امتحان بيقرب.. متضيعش وقت!",
    "🔥 حاول تخلص مهمة واحدة على الأقل النهاردة!"
];

function requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
    }
}

function sendStudyNotification() {
    const msg = motivationMessages[Math.floor(Math.random() * motivationMessages.length)];
    
    if ('Notification' in window && Notification.permission === 'granted') {
        
        if (navigator.serviceWorker) {
            navigator.serviceWorker.ready.then(reg => {
                reg.showNotification('تطبيق المذاكرة المتكامل 📚', {
            body: msg,
            icon: 'https://cdn-icons-png.flaticon.com/512/3429/3429930.png'
        });
            });
        } else {
            try {
                new Notification('تطبيق المذاكرة المتكامل 📚', {
            body: msg,
            icon: 'https://cdn-icons-png.flaticon.com/512/3429/3429930.png'
        });
            } catch(e) { console.log(e); }
        }
    
    }
}

// Request notification permission after user interacts
document.addEventListener('click', function requestOnce() {
    requestNotificationPermission();
    document.removeEventListener('click', requestOnce);
}, { once: true });

// Send motivation notification every 45 minutes
setInterval(sendStudyNotification, 45 * 60 * 1000);

// --- Backlog Tracker ("لمّ المتراكم") ---
let backlogs = JSON.parse(localStorage.getItem('study_backlogs')) || [];

document.getElementById('backlog-form').onsubmit = e => {
    e.preventDefault();
    const subjEl = document.getElementById('backlog-subject');
    const lectEl = document.getElementById('backlog-lectures');
    const durEl = document.getElementById('backlog-duration');
    const subj = (subjEl?.value || '').trim();
    const lectures = parseInt(lectEl?.value, 10);
    const duration = parseInt(durEl?.value, 10);
    const deadline = document.getElementById('backlog-deadline')?.value || '';

    if (!subj) return markFieldInvalidAndFocus(subjEl, 'من فضلك اكتب اسم المادة المتراكمة!');
    if (!Number.isFinite(lectures) || lectures < 1) return markFieldInvalidAndFocus(lectEl, 'من فضلك أدخل عدداً صحيحاً للمحاضرات المتبقية (1 على الأقل)!');
    if (!Number.isFinite(duration) || duration < 5) return markFieldInvalidAndFocus(durEl, 'من فضلك أدخل مدة محاضرة صالحة (5 دقائق على الأقل)!');
    
    backlogs.push({
        id: Date.now().toString(),
        subject: subj,
        totalLectures: lectures,
        completedLectures: 0,
        lectureDuration: duration,
        deadline: deadline || null,
        startedAt: new Date().toISOString(),
        studyMinutes: 0
    });
    
    localStorage.setItem('study_backlogs', JSON.stringify(backlogs));
    renderBacklogs();
    closeModal('backlog-modal');
    e.target.reset();
};

function formatArabicRemainingLectures(remaining) {
    const n = Math.max(0, parseInt(remaining || 0, 10));
    if (n === 0) return 'خلصت خلاص! 🎉';
    if (n === 1) return 'باقي محاضرة واحدة';
    if (n === 2) return 'باقي محاضرتين';
    if (n >= 3 && n <= 10) return `باقي ${n} محاضرات`;
    return `باقي ${n} محاضرة`;
}

function renderBacklogs() {
    const list = document.getElementById('backlog-list');
    const empty = document.getElementById('backlog-empty');
    list.innerHTML = '';
    
    if (backlogs.length === 0) {
        empty.style.display = 'block';
        return;
    }
    empty.style.display = 'none';
    
    backlogs.forEach(b => {
        const progress = Math.round((b.completedLectures / b.totalLectures) * 100);
        const remaining = b.totalLectures - b.completedLectures;
        const startDate = formatDisplayDateArabic(b.startedAt);
        const safeSubject = escapeHtml(b.subject);
        const safeDeadline = b.deadline ? escapeHtml(formatDisplayDateArabic(b.deadline)) : '';
        const safeId = String(b.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
        const deadlineText = safeDeadline ? `<br><i class="fa-solid fa-flag"></i> آخر معاد للمادة: ${safeDeadline}` : '';
        const isDone = b.completedLectures >= b.totalLectures;
        
        list.innerHTML += `
            <div class="card" style="border-top:4px solid ${isDone ? 'var(--success)' : 'var(--primary-color)'};">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                    <h3 style="margin:0;">${isDone ? '✅' : '📦'} ${safeSubject}</h3>
                    <button type="button" onclick="deleteBacklog('${safeId}')" style="background:none; border:none; color:var(--danger); cursor:pointer; font-size:1.1rem;"><i class="fa-solid fa-trash"></i></button>
                </div>
                
                <div style="background:var(--bg-color); border-radius:8px; padding:10px; margin-bottom:15px;">
                    <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
                        <span>${isDone ? 'خلصت المتراكم! 🎉' : formatArabicRemainingLectures(remaining)}</span>
                        <strong style="color:var(--primary-color);">${progress}%</strong>
                    </div>
                    <div style="height:10px; background:var(--border-color); border-radius:10px; overflow:hidden;">
                        <div style="height:100%; width:${progress}%; background:${isDone ? 'var(--success)' : 'var(--primary-color)'}; border-radius:10px; transition:width 0.3s;"></div>
                    </div>
                </div>
                
                <div style="font-size:0.85rem; color:var(--text-muted); margin-bottom:15px;">
                    <i class="fa-regular fa-clock"></i> بدأت يوم: ${startDate} | ⏱️ وقت المذاكرة: ${Math.round(b.studyMinutes)} دقيقة
                    ${deadlineText}
                </div>
                
                ${!isDone ? `
                <div style="display:flex; gap:10px;">
                    <button type="button" class="btn btn-primary" onclick="completeBacklogLecture('${safeId}')" style="flex:1;"><i class="fa-solid fa-check"></i> خلصت محاضرة!</button>
                    <button type="button" class="btn" onclick="generateBacklogPlan('${safeId}')" style="flex:1; background:var(--bg-color); border:1px solid var(--border-color); color:var(--text-main);"><i class="fa-solid fa-wand-magic-sparkles"></i> خطة لمّ</button>
                </div>` : '<p style="text-align:center; color:var(--success); font-weight:bold;">عاش يا بطل! لمّيت كل المتراكم 🎊</p>'}
            </div>
        `;
    });
}

window.completeBacklogLecture = (id) => {
    const b = backlogs.find(x => String(x.id) === String(id));
    if (b && b.completedLectures < b.totalLectures) {
        b.completedLectures++;
        b.studyMinutes += b.lectureDuration;
        localStorage.setItem('study_backlogs', JSON.stringify(backlogs));
        renderBacklogs();
        
        if (b.completedLectures >= b.totalLectures) {
            alert(`🎉 مبروك! لميت كل المتراكم في مادة "${b.subject}"! فخورين بيك!`);
        }
    }
};

window.deleteBacklog = (id) => {
    if (confirm('حذف هذه المادة من المتراكم؟')) {
        backlogs = backlogs.filter(x => String(x.id) !== String(id));
        localStorage.setItem('study_backlogs', JSON.stringify(backlogs));
        renderBacklogs();
    }
};

window.generateBacklogPlan = async (id) => {
    const safeId = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const resultContainer = document.getElementById("backlog-ai-result");
    const resultContent = document.getElementById("backlog-ai-content");
    const b = backlogs.find(x => String(x.id) === String(id));
    if (!b) {
        if (resultContainer && resultContent) {
            resultContainer.style.display = "block";
            resultContent.className = "card";
            resultContent.innerHTML = buildAiErrorCardHtml("تعذر العثور على المادة", "حدّث الصفحة واختر المادة وجرّب تاني.", "");
            resultContainer.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return;
    }
    
    const remaining = b.totalLectures - b.completedLectures;
    const deadlineInfo = b.deadline ? `بموعد نهائي: ${b.deadline}` : `من غير موعد نهائي محدد`;
    
    const prompt = `أنت مدرب ومستشار دراسي خبير للطلاب العرب.
المطلوب منك وضع خطة إنجاز ولمّ المتراكم لمادة "${b.subject}" (المتبقي: ${remaining} محاضرات، مدة كل محاضرة حوالي ${b.lectureDuration} دقيقة. ${deadlineInfo}).

تعليمات إلزامية لشكل الخطة (مهم جداً جداً):
1. ممنوع منعاً باتاً الجداول المزدحمة أو تقسيم الوقت بالدقائق الدقيقة (مثل 09:00 - 09:40 أو 10:25 - 10:30)! هذا الأسلوب غير عملي إطلاقاً ويشعر الطالب بالضغط والعجز.
2. نظّم الخطة في شكل أيام إنجاز واضحة ومريحة جداً (مثال: اليوم الأول، اليوم الثاني، اليوم الثالث...).
3. في كل يوم حدد إنجازاً واقعياً ومريحاً (مثلاً: محاضرة واحدة أو جزء محدد) مع:
   - 🎯 الهدف الأساسي لليوم.
   - 📝 3 خطوات عملية وسريعة للحل والفهم.
   - ⏱️ مدة مقترحة مريحة مع وقت راحة.
   - 💡 نصيحة سريعة لكسر الملل وزيادة التركيز.
   - [ ] مربع إنجاز (علم عليه أول ما تخلص!).
4. اختم بالقواعد الذهبية للمّ المتراكم ورسالة تشجيعية دافئة.
5. اكتب بلغة عربية فصيحة، راقية، مريحة للعين والنفس، في شكل بطاقات منظمة ومريحة تماماً.`;
    
    if (resultContainer && resultContent) {
        resultContainer.style.display = "block";
        resultContent.className = "";
        resultContent.innerHTML = "<div style=\"text-align:center; padding:30px;\"><i class=\"fa-solid fa-spinner fa-spin\" style=\"font-size:2rem; color:var(--primary-color);\"></i><p style=\"margin-top:10px; color:var(--text-main);\">جاري إعداد الخطة الذكية الهادئة لمادة " + escapeHtml(b.subject) + "...</p></div>";
        resultContainer.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    const triggerBtn = document.querySelector(`button[onclick*="generateBacklogPlan('${safeId}')"]`);
    if (triggerBtn) triggerBtn.disabled = true;

    const backlogAnim = createSmoothStreamAnimator((shown) => {
        if (resultContainer && resultContent) {
            resultContainer.style.display = "block";
            resultContent.className = "ai-formatted-report";
            const display = shown + " ✍️";
            resultContent.innerHTML = (typeof marked !== "undefined" && marked.parse) ? marked.parse(display) : escapeHtml(display);
        }
    });

    try {
        const res = await callGeminiAPI([{ text: prompt }], {
            silent: true,
            useAssistantPrompt: true,
            model: "gemini-3.5-flash",
            onChunk: (partial) => backlogAnim.feed(partial)
        });

        if (res && res.trim()) {
            await backlogAnim.drain();
            const cleaned = typeof cleanAndFormatAIResponse === 'function' ? cleanAndFormatAIResponse(res) : res;
            if (resultContainer && resultContent) {
                resultContainer.style.display = "block";
                resultContent.className = "ai-formatted-report";
                resultContent.innerHTML = (typeof marked !== 'undefined' && marked.parse) ? marked.parse(cleaned) : escapeHtml(cleaned);
                if (typeof attachPlanInfographicPoster === 'function') {
                    attachPlanInfographicPoster({
                        container: resultContent,
                        title: 'خطة لمّ المتراكم الذكية 🚀',
                        subtitle: 'خطة هادئة ومنظمة لإنهاء المواد المتراكمة دون ضغط ✨',
                        rawText: res,
                        planType: 'backlog-ai',
                        filename: 'خطة-لم-المتراكم.png'
                    });
                }
            } else {
                document.querySelectorAll(".nav-links li").forEach(n => n.classList.remove("active"));
                document.querySelectorAll(".page").forEach(p => p.classList.remove("active-page"));
                document.querySelector("[data-page=\"ai-assistant\"]").classList.add("active");
                document.getElementById("ai-assistant").classList.add("active-page");
                processAIOutput(res);
            }
        } else {
            backlogAnim.cancel();
            if (resultContainer && resultContent) {
                resultContainer.style.display = "block";
                resultContent.className = "";
                resultContent.innerHTML = buildAiErrorCardHtml(
                    "تعذر إنشاء خطة المتراكم",
                    window.lastAiServerError || "السيرفر مشغول دلوقتي، جرّب تاني بعد شوية.",
                    "generateBacklogPlan('" + safeId + "')"
                );
                resultContainer.scrollIntoView({ behavior: "smooth", block: "start" });
            }
        }
    } catch (err) {
        backlogAnim.cancel();
        console.error("Backlog Plan Error:", err);
        if (resultContainer && resultContent) {
            resultContainer.style.display = "block";
            resultContent.className = "";
            resultContent.innerHTML = buildAiErrorCardHtml(
                "تعذر إنشاء خطة المتراكم",
                window.lastAiServerError || err,
                "generateBacklogPlan('" + safeId + "')"
            );
            resultContainer.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    } finally {
        if (triggerBtn) triggerBtn.disabled = false;
    }
};

renderBacklogs();

// --- Interactive Quiz Generator ---
let quizData = [];
let quizAnswers = {};

function extractStreamingQuizProgress(rawText) {
    const completed = [];
    let typingQuestion = "";
    if (!rawText || typeof rawText !== "string") return { completed, typingQuestion };

    const stripped = rawText.replace(/```json/gi, "").replace(/```/g, "");
    const arrStart = stripped.indexOf("[");
    if (arrStart === -1) return { completed, typingQuestion };

    let depth = 0;
    let inStr = false;
    let escaped = false;
    let objStart = -1;

    for (let i = arrStart + 1; i < stripped.length; i++) {
        const ch = stripped[i];
        if (inStr) {
            if (escaped) {
                escaped = false;
            } else if (ch === "\\") {
                escaped = true;
            } else if (ch === "\"") {
                inStr = false;
            }
            continue;
        }
        if (ch === "\"") {
            inStr = true;
        } else if (ch === "{") {
            if (depth === 0) objStart = i;
            depth++;
        } else if (ch === "}") {
            if (depth > 0) depth--;
            if (depth === 0 && objStart !== -1) {
                const candidate = stripped.slice(objStart, i + 1);
                try {
                    const obj = JSON.parse(candidate);
                    if (obj && typeof obj.question === "string" && obj.question.trim()) {
                        completed.push(obj);
                    }
                } catch (e) {}
                objStart = -1;
            }
        }
    }

    if (objStart !== -1) {
        const tail = stripped.slice(objStart);
        const qMatch = tail.match(/"question"\s*:\s*"((?:[^"\\]|\\.)*)/);
        if (qMatch && qMatch[1]) {
            typingQuestion = qMatch[1]
                .replace(/\\n/g, " ")
                .replace(/\\"/g, "\"")
                .replace(/\\\\/g, "\\")
                .replace(/\\$/g, "")
                .trim();
        }
    }

    return { completed, typingQuestion };
}

function sanitizeQuizDataItems(list) {
    if (!Array.isArray(list)) return [];
    return list.map(q => {
        if (!q || typeof q !== 'object') return q;
        const next = {
            ...q,
            question: stripAlienScriptHallucinations(q.question || ''),
            explanation: stripAlienScriptHallucinations(q.explanation || '')
        };
        if (Array.isArray(q.options)) {
            next.options = q.options.map(opt => stripAlienScriptHallucinations(opt));
        }
        return next;
    });
}

function buildQuizQuestionCardHtml(q, i, interactive = true) {
    const cleanQ = stripAlienScriptHallucinations(q.question || '');
    let qHtml = '<div id="quiz-q-card-' + i + '" data-q-card-index="' + i + '" class="card" style="margin-bottom:15px; border-right:4px solid var(--primary-color); border: 1.5px solid transparent;">';
    qHtml += '<h4 style="margin-bottom:12px;"><span style="background:var(--primary-color); color:white; padding:3px 10px; border-radius:20px; margin-left:8px;">' + (i + 1) + '</span> ' + formatExamMathSafeHtml(cleanQ) + '</h4>';

    if (q.type === 'mcq' && Array.isArray(q.options)) {
        q.options.forEach((opt, j) => {
            const clickAttr = interactive ? ' onclick="selectQuizAnswer(' + i + ', ' + j + ', \'mcq\')"' : '';
            qHtml += '<label style="display:block; padding:10px; margin:5px 0; background:var(--bg-color); border-radius:8px; cursor:pointer; border:2px solid transparent;" id="q' + i + '_opt' + j + '"' + clickAttr + '>';
            qHtml += '<input type="radio" name="q' + i + '" value="' + j + '" style="margin-left:8px;"> ' + formatExamMathSafeHtml(stripAlienScriptHallucinations(opt));
            qHtml += '</label>';
        });
    } else if (q.type === 'truefalse') {
        const clickT = interactive ? ' onclick="selectQuizAnswer(' + i + ', true, \'truefalse\')"' : '';
        const clickF = interactive ? ' onclick="selectQuizAnswer(' + i + ', false, \'truefalse\')"' : '';
        qHtml += '<label style="display:inline-block; padding:10px 25px; margin:5px; background:var(--bg-color); border-radius:8px; cursor:pointer; border:2px solid transparent;" id="q' + i + '_opttrue"' + clickT + '>';
        qHtml += '<input type="radio" name="q' + i + '" value="true" style="margin-left:5px;"> ✅ صح';
        qHtml += '</label>';
        qHtml += '<label style="display:inline-block; padding:10px 25px; margin:5px; background:var(--bg-color); border-radius:8px; cursor:pointer; border:2px solid transparent;" id="q' + i + '_optfalse"' + clickF + '>';
        qHtml += '<input type="radio" name="q' + i + '" value="false" style="margin-left:5px;"> ❌ غلط';
        qHtml += '</label>';
    } else if (q.type === 'fill') {
        const inputAttr = interactive ? ' oninput="quizAnswers[' + i + '] = this.value; const c=document.getElementById(\'quiz-q-card-' + i + '\'); if(c) c.style.borderColor=\'transparent\';"' : ' disabled';
        qHtml += '<input type="text" id="q' + i + '_fill" class="search-input" placeholder="اكتب الإجابة..." style="width:100%; margin-top:10px;"' + inputAttr + '>';
    }

    qHtml += '</div>';
    return qHtml;
}

window.generateQuiz = async () => {
    let text = document.getElementById('quiz-text-input').value.trim();
    const pdfInput = document.getElementById('quiz-pdf-upload');
    const loadingEl = document.getElementById('quiz-loading');
    const errEl = document.getElementById('quiz-error');
    const containerEl = document.getElementById('quiz-container');
    const resultEl = document.getElementById('quiz-result');
    const genBtn = document.getElementById('btn-generate-quiz');

    const showQuizInlineError = (title, errMsg, allowRetry = true) => {
        if (loadingEl) loadingEl.style.display = 'none';
        if (containerEl) {
            containerEl.style.display = 'none';
            containerEl.innerHTML = '';
        }
        if (resultEl) resultEl.style.display = 'none';
        if (errEl) {
            errEl.innerHTML = buildAiErrorCardHtml(title, errMsg, allowRetry ? 'generateQuiz()' : '');
            errEl.style.display = 'block';
            try { errEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
        }
    };

    if (errEl) {
        errEl.style.display = 'none';
        errEl.innerHTML = '';
    }

    // If PDF uploaded, extract text
    if (pdfInput && pdfInput.files.length > 0 && !text) {
        try {
            const file = pdfInput.files[0];
            const arrayBuffer = await file.arrayBuffer();
            pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
            const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;

            for (let i = 1; i <= Math.min(pdf.numPages, 20); i++) {
                const page = await pdf.getPage(i);
                const content = await page.getTextContent();
                text += content.items.map(item => item.str).join(' ') + ' ';
            }
        } catch (e) {
            console.error("Quiz PDF read error:", e);
            return showQuizInlineError('تعذر قراءة ملف PDF', 'تأكد أن الملف سليم ويحتوي على نص قابل للقراءة وجرّب مرة أخرى.', false);
        }
    }

    if (!text) {
        return showQuizInlineError('أدخل محتوى الدرس أولاً', 'الرجاء كتابة نص الدرس أو رفع ملف PDF لتوليد الأسئلة.', false);
    }
    if (text.length > 20000) text = text.substring(0, 20000);

    const quizType = document.getElementById('quiz-type').value;
    const quizCount = document.getElementById('quiz-count').value;

    const typeMap = {
        'mcq': 'اختيار من متعدد (4 خيارات لكل سؤال)',
        'truefalse': 'صح وخطأ',
        'fill': 'إكمال الفراغات',
        'mixed': 'مزيج من الأنواع (بعضها اختيار وبعضها صح وخطأ)'
    };

    if (loadingEl) loadingEl.style.display = 'block';
    if (containerEl) {
        containerEl.style.display = 'none';
        containerEl.innerHTML = '';
    }
    if (resultEl) resultEl.style.display = 'none';
    if (genBtn) genBtn.disabled = true;

    const prompt = `بناءً على النص التالي، قم بتوليد عدد ${quizCount} سؤال من نوع: ${typeMap[quizType]}.
التزم باللغة العربية الصافية (دون أي حروف عبرية أو أكواد LaTeX/HTML خام)، وأضف حقل "explanation" لتوضيح السبب العلمي للإجابة الصحيحة.

قم بإرجاع JSON فقط بدون أي نصوص أخرى. الهيكل:
[
  {
    "type": "mcq",
    "question": "نص السؤال",
    "options": ["خيار 1", "خيار 2", "خيار 3", "خيار 4"],
    "correct": 0,
    "explanation": "التعليل المختصر"
  },
  {
    "type": "truefalse",
    "question": "نص السؤال",
    "correct": true,
    "explanation": "التعليل المختصر"
  },
  {
    "type": "fill",
    "question": "السؤال مع _____ كفراغ",
    "correct": "الإجابة الصحيحة",
    "explanation": "التعليل المختصر"
  }
]

النص:
${text}`;

    let renderedCount = 0;
    let streamCardsWrap = null;
    let typingCard = null;
    let streamStarted = false;

    const ensureStreamArea = () => {
        if (streamStarted || !containerEl) return;
        streamStarted = true;
        if (loadingEl) loadingEl.style.display = 'none';
        containerEl.style.display = 'block';
        containerEl.innerHTML = '<div id="quiz-stream-cards"></div><div id="quiz-stream-typing" class="card" style="margin-bottom:15px; border-right:4px solid var(--orange); opacity:0.9;"><div style="color:var(--text-muted); font-size:0.9rem;"><i class="fa-solid fa-pen-nib"></i> جاري كتابة السؤال...</div></div>';
        streamCardsWrap = document.getElementById('quiz-stream-cards');
        typingCard = document.getElementById('quiz-stream-typing');
    };

    const quizAnim = createSmoothStreamAnimator((shownText) => {
        const { completed, typingQuestion } = extractStreamingQuizProgress(shownText);
        if (completed.length > 0 || typingQuestion) {
            ensureStreamArea();
        }
        if (streamCardsWrap && completed.length > renderedCount) {
            while (renderedCount < completed.length) {
                streamCardsWrap.insertAdjacentHTML('beforeend', buildQuizQuestionCardHtml(completed[renderedCount], renderedCount, false));
                renderedCount++;
            }
        }
        if (typingCard) {
            if (typingQuestion) {
                typingCard.style.display = 'block';
                typingCard.innerHTML = '<h4 style="margin:0;"><span style="background:var(--orange); color:white; padding:3px 10px; border-radius:20px; margin-left:8px;">' + (renderedCount + 1) + '</span> ' + escapeHtml(typingQuestion) + ' ✍️</h4>';
            } else if (streamStarted) {
                typingCard.style.display = 'block';
                typingCard.innerHTML = '<div style="color:var(--text-muted); font-size:0.92rem;"><i class="fa-solid fa-spinner fa-spin"></i> جاري استكمال الخيارات والسؤال التالي...</div>';
            }
        }
    });

    try {
        const res = await callGeminiAPI([{ text: prompt }], {
            silent: true,
            model: "gemini-3.5-flash-lite",
            onChunk: (partial) => quizAnim.feed(partial)
        });

        if (res && res.trim()) {
            await quizAnim.drain();
            let parsed = null;
            try {
                const stripped = res.replace(/```json/gi, "").replace(/```/g, "").trim();
                const arrMatch = stripped.match(/\[[\s\S]*\]/);
                parsed = JSON.parse(arrMatch ? arrMatch[0] : stripped);
            } catch (parseErr) {
                parsed = null;
            }
            if (Array.isArray(parsed) && parsed.length > 0) {
                quizData = sanitizeQuizDataItems(parsed);
                renderQuiz();
            } else {
                const fallbackExtracted = extractStreamingQuizProgress(res).completed;
                if (fallbackExtracted.length > 0) {
                    quizData = sanitizeQuizDataItems(fallbackExtracted);
                    renderQuiz();
                } else {
                    showQuizInlineError('تعذر توليد الاختبار', 'السيرفر مشغول دلوقتي، جرّب تاني بعد شوية.', true);
                }
            }
        } else {
            quizAnim.cancel();
            showQuizInlineError('تعذر توليد الاختبار', window.lastAiServerError || 'السيرفر مشغول دلوقتي، جرّب تاني بعد شوية.', true);
        }
    } catch (e) {
        quizAnim.cancel();
        console.error('Quiz generation error:', e);
        showQuizInlineError('تعذر توليد الاختبار', window.lastAiServerError || e, true);
    } finally {
        if (loadingEl) loadingEl.style.display = 'none';
        if (genBtn) genBtn.disabled = false;
    }
};

window.runAiScheduleGeneration = async function(params) {
    const p = params || window._lastScheduleParams;
    if (!p) return;
    window._lastScheduleParams = p;

    const modalErr = document.getElementById('ai-schedule-error');
    if (modalErr) modalErr.style.display = 'none';

    const loadingInModal = document.getElementById('ai-schedule-loading');
    if (loadingInModal) loadingInModal.style.display = 'none';

    const submitBtn = document.querySelector('#ai-schedule-form button[type="submit"]');
    if (submitBtn) submitBtn.disabled = false;

    // Close modal immediately and show live streaming container directly on the Schedule page
    closeModal("ai-schedule-modal");

    const resultContainer = document.getElementById("schedule-ai-result");
    const resultContent = document.getElementById("schedule-ai-content");
    if (resultContainer && resultContent) {
        resultContainer.style.display = "block";
        resultContent.className = "";
        resultContent.innerHTML = "<div style=\"text-align:center; padding:28px;\"><i class=\"fa-solid fa-spinner fa-spin\" style=\"font-size:2rem; color:var(--orange);\"></i><p style=\"margin-top:10px; color:var(--text-main);\">جاري إعداد جدول المذاكرة الذكي...</p></div>";
        resultContainer.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    const prompt = `أنت خبير ومستشار دراسي معتمد للطلاب العرب.
المطلوب إعداد خطة مذاكرة يومية عملية وواقعية ومريحة جداً للطالب بالمعطيات التالية:
1. موعد المذاكرة المفضل: ${p.timePref}
2. إجمالي ساعات المذاكرة المستهدفة: ${p.hours} ساعة
3. المواد المطلوب مذاكرتها: ${p.subjectsInput}

تعليمات إلزامية لشكل الخطة (مهم جداً جداً):
1. ممنوع منعاً باتاً الجداول المعقدة أو تقسيم الوقت بالدقائق والتفاصيل الدقيقة المربكة (مثل: 09:00 - 09:10 أو أوقات شرب الماء وتمارين التنفس)! هذا الأسلوب يشتت الطالب ويزيد توتره وغير عملي تماماً.
2. قسّم المذاكرة إلى (2 إلى 3) جلسات تركيز رئيسية واضحة ومحددة فقط (مثال: الجلسة الأولى، الجلسة الثانية، المراجعة الختامية).
3. في كل جلسة حدد بوضوح تام:
   - 📚 المادة والموضوع المستهدف.
   - 🎯 الهدف المحدد (مثال: فهم القوانين وحل 5 مسائل مباشرة).
   - ⏱️ المدة المقترحة (مثال: 50 دقيقة تركيز بنظام بومودورو 25+5+25).
4. حدد استراحة كافية بين الجلسات (20-30 دقيقة) للصلاة والأكل وتجديد النشاط.
5. اختم بمراجعة سريعة (15 دقيقة) قبل النوم لتثبيت المعلومات.
6. اكتب بأسلوب عربي فصيح، مريح للعين والقلب، منظم في شكل بطاقات أو نقاط واضحة مع إيموجيات لطيفة ومشجعة.`;

    const schedAnim = createSmoothStreamAnimator((shown) => {
        if (resultContainer && resultContent) {
            resultContainer.style.display = "block";
            resultContent.className = "ai-formatted-report";
            const display = shown + " ✍️";
            resultContent.innerHTML = (typeof marked !== 'undefined' && marked.parse) ? marked.parse(display) : escapeHtml(display);
        }
    });

    const editBtnHtml = '<button type="button" onclick="openModal(\'ai-schedule-modal\')" class="btn" style="background: rgba(255,255,255,0.08); color: #e2e8f0; border: 1px solid rgba(255,255,255,0.2); font-weight: 700; padding: 9px 14px; border-radius: 10px; cursor: pointer;">تعديل الاختيارات</button>';

    try {
        const res = await callGeminiAPI([{ text: prompt }], {
            silent: true,
            useAssistantPrompt: true,
            model: "gemini-3.5-flash",
            onChunk: (partial) => schedAnim.feed(partial)
        });

        if (res && res.trim()) {
            await schedAnim.drain();
            if (resultContainer && resultContent) {
                resultContainer.style.display = "block";
                resultContent.className = "ai-formatted-report";
                const cleaned = typeof cleanAndFormatAIResponse === 'function' ? cleanAndFormatAIResponse(res) : res;
                resultContent.innerHTML = (typeof marked !== 'undefined' && marked.parse) ? marked.parse(cleaned) : escapeHtml(cleaned);
                if (typeof attachPlanInfographicPoster === 'function') {
                    attachPlanInfographicPoster({
                        container: resultContent,
                        title: 'جدول المذاكرة اليومي الذكي ⏱️',
                        subtitle: 'خطة متوازنة لزيادة التركيز والإنجاز بنظام البومودورو ✨',
                        rawText: res,
                        planType: 'schedule-ai',
                        filename: 'جدول-المذاكرة-الذكي.png'
                    });
                }
            } else {
                document.querySelectorAll(".nav-links li").forEach(n => n.classList.remove("active"));
                document.querySelectorAll(".page").forEach(pEl => pEl.classList.remove("active-page"));
                document.querySelector('[data-page="ai-assistant"]').classList.add("active");
                document.getElementById("ai-assistant").classList.add("active-page");
                processAIOutput(res);
            }
        } else {
            schedAnim.cancel();
            if (resultContainer && resultContent) {
                resultContainer.style.display = "block";
                resultContent.className = "";
                resultContent.innerHTML = buildAiErrorCardHtml(
                    "تعذر إنشاء الجدول",
                    window.lastAiServerError || "السيرفر مشغول دلوقتي، جرّب تاني بعد شوية.",
                    "retryAiSchedule()",
                    editBtnHtml
                );
                resultContainer.scrollIntoView({ behavior: "smooth", block: "start" });
            }
        }
    } catch (e) {
        schedAnim.cancel();
        console.error("AI Schedule Error:", e);
        if (resultContainer && resultContent) {
            resultContainer.style.display = "block";
            resultContent.className = "";
            resultContent.innerHTML = buildAiErrorCardHtml(
                "تعذر إنشاء الجدول",
                window.lastAiServerError || e,
                "retryAiSchedule()",
                editBtnHtml
            );
            resultContainer.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    }
};

window.retryAiSchedule = function() {
    if (window._lastScheduleParams) {
        window.runAiScheduleGeneration(window._lastScheduleParams);
    } else {
        openModal('ai-schedule-modal');
    }
};

document.getElementById('ai-schedule-form').onsubmit = async (e) => {
    e.preventDefault();
    const timePref = document.getElementById('ai-schedule-time').value;
    const hours = document.getElementById('ai-schedule-hours').value;
    const subjectsInput = document.getElementById('ai-schedule-subjects').value.trim();
    if (!subjectsInput) {
        const modalErr = document.getElementById('ai-schedule-error');
        if (modalErr) {
            modalErr.style.display = 'block';
            modalErr.innerHTML = buildAiErrorCardHtml("أدخل المواد أولاً", "يرجى كتابة مادة واحدة على الأقل لعمل الجدول.", "");
        }
        return;
    }
    const submitBtn = document.querySelector('#ai-schedule-form button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    await window.runAiScheduleGeneration({ timePref, hours, subjectsInput });
};




// ====== Interactive Quiz Generator & Grader ======
function renderQuiz() {
    var container = document.getElementById('quiz-container');
    if (!container) return;
    quizData = sanitizeQuizDataItems(quizData);
    container.style.display = 'block';
    container.innerHTML = '';
    quizAnswers = {};
    
    quizData.forEach((q, i) => {
        container.innerHTML += buildQuizQuestionCardHtml(q, i, true);
    });
    
    container.innerHTML += '<button type="button" class="btn btn-primary btn-large" onclick="submitQuiz()" style="width:100%; font-size:1.2rem; margin-top:10px;"><i class="fa-solid fa-paper-plane"></i> تسليم الإجابات</button>';
}

window.renderQuiz = renderQuiz;

window.selectQuizAnswer = (qIndex, value, type) => {
    quizAnswers[qIndex] = value;
    const card = document.getElementById('quiz-q-card-' + qIndex);
    if (card) card.style.borderColor = 'transparent';
    var q = quizData[qIndex];
    if (type === 'mcq' && q.options) {
        q.options.forEach((_, j) => {
            const el = document.getElementById('q' + qIndex + '_opt' + j);
            if (el) el.style.borderColor = (j === value) ? 'var(--primary-color)' : 'transparent';
        });
    } else if (type === 'truefalse') {
        const elT = document.getElementById('q' + qIndex + '_opttrue');
        const elF = document.getElementById('q' + qIndex + '_optfalse');
        if (elT) elT.style.borderColor = (value === true) ? 'var(--primary-color)' : 'transparent';
        if (elF) elF.style.borderColor = (value === false) ? 'var(--primary-color)' : 'transparent';
    }
};

window.submitQuiz = function() {
    if (!Array.isArray(quizData) || quizData.length === 0) return;

    // Warn loudly BEFORE silently marking unanswered questions wrong
    const unansweredIndices = [];
    quizData.forEach((q, i) => {
        const userAns = quizAnswers[i];
        const isMissing = (q.type === 'fill')
            ? (!userAns || !String(userAns).trim())
            : (userAns === undefined || userAns === null);
        const cardEl = document.getElementById('quiz-q-card-' + i);
        if (isMissing) {
            unansweredIndices.push(i);
            if (cardEl) cardEl.style.borderColor = '#f59e0b';
        } else if (cardEl) {
            cardEl.style.borderColor = 'transparent';
        }
    });

    if (unansweredIndices.length > 0) {
        const numsText = unansweredIndices.map(idx => idx + 1).join('، ');
        const firstMissingCard = document.getElementById('quiz-q-card-' + unansweredIndices[0]);
        if (firstMissingCard && firstMissingCard.scrollIntoView) {
            firstMissingCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        const proceed = confirm(
            'تنبيه: هناك ' + unansweredIndices.length + ' أسئلة لم تُجب عنها (سؤال رقم: ' + numsText + ').\n' +
            'إذا سلّمت الآن ستُحتسب الأسئلة الفارغة إجابات خاطئة.\n\n' +
            'هل تريد تسليم الاختبار الآن؟ (اضغط إلغاء للعودة وإكمال الإجابات)'
        );
        if (!proceed) return;
    }

    var correct = 0;
    const reviewItems = [];
    quizData.forEach((q, i) => {
        var userAns = quizAnswers[i];
        var isCorrect = false;
        let userAnsDisplay = 'لم تتم الإجابة';
        let correctAnsDisplay = '';

        if (q.type === 'mcq') {
            isCorrect = (userAns !== undefined && userAns !== null && Number(userAns) === Number(q.correct));
            if (userAns !== undefined && userAns !== null && q.options && q.options[userAns] !== undefined) {
                userAnsDisplay = String(q.options[userAns]);
            }
            correctAnsDisplay = (q.options && q.options[q.correct] !== undefined) ? String(q.options[q.correct]) : 'غير محدد';
        } else if (q.type === 'truefalse') {
            isCorrect = (userAns === q.correct);
            if (userAns === true) userAnsDisplay = 'صح ✅';
            else if (userAns === false) userAnsDisplay = 'غلط ❌';
            correctAnsDisplay = q.correct === true ? 'صح ✅' : 'غلط ❌';
        } else if (q.type === 'fill') {
            const trimmedUser = userAns ? String(userAns).trim() : '';
            if (trimmedUser) userAnsDisplay = trimmedUser;
            correctAnsDisplay = q.correct ? String(q.correct).trim() : '';
            isCorrect = !!(trimmedUser && correctAnsDisplay && trimmedUser.toLowerCase() === correctAnsDisplay.toLowerCase());
        }
        if (isCorrect) correct++;

        reviewItems.push({
            num: i + 1,
            question: q.question || '',
            userAnsDisplay,
            correctAnsDisplay,
            isCorrect,
            explanation: q.explanation || ''
        });
    });
    
    var total = quizData.length;
    var pct = total > 0 ? Math.round((correct / total) * 100) : 0;
    var emoji = pct >= 80 ? '🏆' : (pct >= 60 ? '👏' : (pct >= 40 ? '💪' : '📚'));
    var feedback = pct >= 80 ? 'ممتاز! أنت فاهم الدرس كويس جداً!' :
                     pct >= 60 ? 'كويس! بس تحتاج تراجع شوية كمان.' :
                     pct >= 40 ? 'محتاج تذاكر أكتر شوية. حاول تاني!' :
                     'لازم تراجع الدرس كويس وتحاول تاني!';
    
    const scoreEl = document.getElementById('quiz-score');
    const feedEl = document.getElementById('quiz-feedback');
    const reviewListEl = document.getElementById('quiz-review-list');
    const resultBox = document.getElementById('quiz-result');
    const container = document.getElementById('quiz-container');
    
    if (scoreEl) scoreEl.textContent = emoji + ' ' + correct + ' من ' + total + ' (' + pct + '%)';
    if (feedEl) feedEl.textContent = feedback;
    if (reviewListEl) {
        reviewListEl.innerHTML = reviewItems.map(item => `
            <div style="background:${item.isCorrect ? 'rgba(46,213,115,0.1)' : 'rgba(239,68,68,0.1)'}; border:1px solid ${item.isCorrect ? 'rgba(46,213,115,0.35)' : 'rgba(239,68,68,0.35)'}; border-radius:10px; padding:12px 14px;">
                <div style="font-weight:800; color:var(--text-main); margin-bottom:5px;">
                    ${item.isCorrect ? '✅' : '❌'} س ${item.num}: ${formatExamMathSafeHtml(item.question)}
                </div>
                <div style="font-size:0.88rem; color:${item.isCorrect ? '#2ed573' : '#f87171'}; line-height:1.6;">
                    إجابتك: <strong>${formatExamMathSafeHtml(item.userAnsDisplay)}</strong>
                    ${!item.isCorrect ? ` • الإجابة الصحيحة: <strong style="color:#2ed573;">${formatExamMathSafeHtml(item.correctAnsDisplay)}</strong>` : ' (صحيحة)'}
                </div>
                ${item.explanation ? `<div style="font-size:0.82rem; color:var(--text-muted); margin-top:4px;">💡 ${formatExamMathSafeHtml(item.explanation)}</div>` : ''}
            </div>
        `).join('');
    }
    if (resultBox) resultBox.style.display = 'block';
    if (container) container.style.display = 'none';

    if (typeof logAppActivity === 'function') {
        logAppActivity('student', 'quiz', 'حل واجتياز اختبار إلكتروني 🧪',
            'أتم الطالب كويز تفاعلي بنتيجة (' + correct + ' من ' + total + ') بنسبة ' + pct + '%. ' + feedback,
            { 'الدرجة': correct + ' / ' + total, 'النسبة': pct + '%', 'التقييم': feedback },
            'fa-solid fa-clipboard-question', '#00e5ff');
    }
    if (typeof addChallengeXP === 'function' && correct > 0) {
        addChallengeXP(correct * 10);
    }
};

mermaid.initialize({ startOnLoad: false, theme: 'default', fontFamily: 'Tajawal' });
renderAll();

// --- Islamic Features (Prayer Times & Dhikr) ---
const EGYPT_CITIES = {
    'Cairo': { name: 'القاهرة', lat: 30.0444, lng: 31.2357 },
    'Giza': { name: 'الجيزة', lat: 30.0131, lng: 31.2089 },
    'Alexandria': { name: 'الإسكندرية', lat: 31.2001, lng: 29.9187 },
    'Mansoura': { name: 'المنصورة (الدقهلية)', lat: 31.0409, lng: 31.3785 },
    'Tanta': { name: 'طنطا (الغربية)', lat: 30.7865, lng: 31.0004 },
    'Zagazig': { name: 'الزقازيق (الشرقية)', lat: 30.5877, lng: 31.5020 },
    'Banha': { name: 'بنها (القليوبية)', lat: 30.4660, lng: 31.1853 },
    'Shebin': { name: 'شبين الكوم (المنوفية)', lat: 30.5526, lng: 31.0090 },
    'Damanhour': { name: 'دمنهور (البحيرة)', lat: 31.0409, lng: 30.4700 },
    'Damietta': { name: 'دمياط', lat: 31.4175, lng: 31.8144 },
    'KafrElSheikh': { name: 'كفر الشيخ', lat: 31.1107, lng: 30.9388 },
    'PortSaid': { name: 'بورسعيد', lat: 31.2653, lng: 32.3019 },
    'Ismailia': { name: 'الإسماعيلية', lat: 30.5965, lng: 32.2715 },
    'Suez': { name: 'السويس', lat: 29.9668, lng: 32.5498 },
    'Fayoum': { name: 'الفيوم', lat: 29.3084, lng: 30.8428 },
    'BeniSuef': { name: 'بني سويف', lat: 29.0661, lng: 31.0994 },
    'Minya': { name: 'المنيا', lat: 28.0871, lng: 30.7618 },
    'Asyut': { name: 'أسيوط', lat: 27.1783, lng: 31.1859 },
    'Sohag': { name: 'سوهاج', lat: 26.5569, lng: 31.6948 },
    'Qena': { name: 'قنا', lat: 26.1551, lng: 32.7160 },
    'Luxor': { name: 'الأقصر', lat: 25.6872, lng: 32.6396 },
    'Aswan': { name: 'أسوان', lat: 24.0889, lng: 32.8998 },
    'RedSea': { name: 'الغردقة (البحر الأحمر)', lat: 27.2579, lng: 33.8116 },
    'SouthSinai': { name: 'شرم الشيخ (جنوب سيناء)', lat: 27.9158, lng: 34.3299 },
    'NorthSinai': { name: 'العريش (شمال سيناء)', lat: 31.1316, lng: 33.7984 },
    'Matrouh': { name: 'مرسى مطروح', lat: 31.3543, lng: 27.2373 },
    'NewValley': { name: 'الخارجة (الوادي الجديد)', lat: 25.4514, lng: 30.5464 }
};

let currentCityKey = localStorage.getItem('study_city_key') || 'Cairo';
let currentCityName = localStorage.getItem('study_city_name') || (EGYPT_CITIES[currentCityKey] ? EGYPT_CITIES[currentCityKey].name : 'القاهرة');
let currentLat = parseFloat(localStorage.getItem('study_lat')) || (EGYPT_CITIES[currentCityKey] ? EGYPT_CITIES[currentCityKey].lat : 30.0444);
let currentLng = parseFloat(localStorage.getItem('study_lng')) || (EGYPT_CITIES[currentCityKey] ? EGYPT_CITIES[currentCityKey].lng : 31.2357);
let userCity = currentCityName;
let userCountry = 'Egypt';
window.dailyPrayers = null;

async function fetchPrayerTimes() {
    let t = null;
    const todayStr = new Date().toISOString().split('T')[0];
    const cacheKey = `study_prayer_cache_${currentLat.toFixed(4)}_${currentLng.toFixed(4)}_${todayStr}`;
    const cached = localStorage.getItem(cacheKey);
    
    if (cached) {
        try { t = JSON.parse(cached); } catch(e){}
    }

    if (!t) {
        try {
            // Using exact coordinates and method 5 (Egyptian General Authority of Survey)
            // This prevents Aladhan city-name geocoding bug and gives 100% accurate Egyptian timings
            const targetUrl = `https://api.aladhan.com/v1/timings?latitude=${currentLat}&longitude=${currentLng}&method=5`;
            let res;
            try {
                res = await fetch(targetUrl);
            } catch (e) {
                res = await fetch(`https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`);
            }
            
            const data = await res.json();
            if (data.code === 200 && data.data && data.data.timings) {
                t = data.data.timings;
                localStorage.setItem(cacheKey, JSON.stringify(t));
                localStorage.setItem("study_prayer_times", JSON.stringify(t));
                localStorage.setItem("study_prayer_date", new Date().toDateString());
            } else {
                throw new Error("API returned non-200");
            }
        } catch (err) {
            console.error("Prayer API failed, trying cached or fallback:", err);
            const saved = localStorage.getItem("study_prayer_times");
            if (saved) {
                try { t = JSON.parse(saved); } catch(e){}
            }
            if (!t) {
                t = {
                    Fajr: "05:28",
                    Sunrise: "06:55",
                    Dhuhr: "12:42",
                    Asr: "16:00",
                    Maghrib: "18:28",
                    Isha: "19:45",
                    Lastthird: "02:46"
                };
            }
        }
    }
    
    if (t) {
        window.dailyPrayers = {
            'الفجر': t.Fajr.split(' ')[0],
            'الظهر': t.Dhuhr.split(' ')[0],
            'العصر': t.Asr.split(' ')[0],
            'المغرب': t.Maghrib.split(' ')[0],
            'العشاء': t.Isha.split(' ')[0]
        };
        
                const container = document.getElementById('prayer-times-container');
        if (container) {
            const formatTime = (timeStr) => {
                let [h, m] = timeStr.split(':');
                h = parseInt(h);
                const ampm = h >= 12 ? 'م' : 'ص';
                return `${h % 12 || 12}:${m} ${ampm}`;
            };

            const now = new Date();
            const nowMins = now.getHours() * 60 + now.getMinutes();

            const toMins = (timeStr) => {
                if (!timeStr) return 0;
                const [h, m] = timeStr.split(' ')[0].split(':').map(Number);
                return h * 60 + m;
            };

            const prayerList = [
                { key: 'qiyam', name: 'قيام الليل', time: t.Lastthird ? t.Lastthird.split(' ')[0] : "02:45", mins: toMins(t.Lastthird || "02:45") },
                { key: 'fajr', name: 'الفجر', time: t.Fajr.split(' ')[0], mins: toMins(t.Fajr) },
                { key: 'dhuhr', name: 'الظهر', time: t.Dhuhr.split(' ')[0], mins: toMins(t.Dhuhr) },
                { key: 'asr', name: 'العصر', time: t.Asr.split(' ')[0], mins: toMins(t.Asr) },
                { key: 'maghrib', name: 'المغرب', time: t.Maghrib.split(' ')[0], mins: toMins(t.Maghrib) },
                { key: 'isha', name: 'العشاء', time: t.Isha.split(' ')[0], mins: toMins(t.Isha) }
            ];

            // Find upcoming prayer dynamically
            let nextPrayer = prayerList.find(p => p.mins > nowMins);
            if (!nextPrayer) {
                // After Isha, next prayer is Qiyam (early morning)
                nextPrayer = prayerList[0];
            }

            const kpiPrayerEl = document.getElementById('dash-kpi-prayer');
            if (kpiPrayerEl && nextPrayer) {
                kpiPrayerEl.innerText = `${nextPrayer.name}: ${formatTime(nextPrayer.time)}`;
            }
            container.innerHTML = prayerList.map(p => {
                const isNext = (p.key === nextPrayer.key);
                const extraClass = isNext ? 'active' : '';
                return `
                    <div class="prayer-time-box ${extraClass}" id="prayer-box-${p.key}">
                        <strong>${p.name}</strong>
                        <span>${formatTime(p.time)}</span>
                        ${isNext ? '<span class="prayer-badge">القادمة ⏳</span>' : ''}
                    </div>
                `;
            }).join('');
        }
        const cityLabel = document.getElementById('current-city-label');
        if (cityLabel) cityLabel.innerText = currentCityName;
    }
}

// Prayer Alerts Logic
let lastPrayerAlert = '';
const prayerMessages = [
    "النجاح الحقيقي يبدأ من سجادة الصلاة.. اتركي المذاكرة لدقائق، فالصلاة تبارك في وقتك وفهمك.",
    "أرحنا بها يا بلال.. قومي للصلاة لتتجدد طاقتك وتعودي للمذاكرة بتركيز مضاعف.",
    "وما توفيقي إلا بالله.. الصلاة هي مفتاح كل الأبواب المغلقة، لا تؤجليها!",
    "من جعل الله أولويته، جعل الله التوفيق حليفه.. حي على الصلاة 🤍."
];

setInterval(() => {
    if (!window.dailyPrayers) return;
    const now = new Date();
    const currentTimeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

    for (let [name, time] of Object.entries(window.dailyPrayers)) {
        if (currentTimeStr === time && lastPrayerAlert !== time) {
            lastPrayerAlert = time; 
            triggerPrayerAlert(name);
        }
    }
}, 30000); // Check every 30s

function triggerPrayerAlert(prayerName) {
    const titleEl = document.getElementById('prayer-alert-title');
    const msgEl = document.getElementById('prayer-alert-msg');
    if (titleEl) titleEl.innerText = `حان الآن أذان ${prayerName} 🕌`;
    if (msgEl) msgEl.innerText = prayerMessages[Math.floor(Math.random() * prayerMessages.length)];
    openModal('prayer-alert-modal');
    
    // Play gentle sound
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        if(ctx.state === 'suspended') ctx.resume();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(600, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 1);
        gain.gain.setValueAtTime(0.5, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 1);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(); osc.stop(ctx.currentTime + 1);
    } catch(e){}
}

window.changeCity = () => {
    openModal('city-modal');
    const select = document.getElementById('city-select-input');
    if (select && currentCityKey && select.querySelector(`option[value="${currentCityKey}"]`)) {
        select.value = currentCityKey;
    }
};

window.selectCityFromDropdown = (cityKey) => {
    if (EGYPT_CITIES[cityKey]) {
        currentCityKey = cityKey;
        currentCityName = EGYPT_CITIES[cityKey].name;
        currentLat = EGYPT_CITIES[cityKey].lat;
        currentLng = EGYPT_CITIES[cityKey].lng;
        
        localStorage.setItem('study_city_key', currentCityKey);
        localStorage.setItem('study_city_name', currentCityName);
        localStorage.setItem('study_lat', currentLat);
        localStorage.setItem('study_lng', currentLng);
        
        const cityLabel = document.getElementById('current-city-label');
        if (cityLabel) cityLabel.innerText = currentCityName;
        const container = document.getElementById('prayer-times-container');
        if (container) container.innerHTML = '<p style="text-align:center; color:var(--text-muted); font-size:0.9rem; padding: 10px;">جاري تحديث المواقيت بدقة...</p>';
        closeModal('city-modal');
        fetchPrayerTimes();
    }
};

window.detectGPSLocation = () => {
    if (!navigator.geolocation) {
        alert("متصفحك لا يدعم تحديد الموقع الجغرافي.");
        return;
    }
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            currentLat = pos.coords.latitude;
            currentLng = pos.coords.longitude;
            currentCityKey = 'custom';
            currentCityName = 'موقعي الحالي 📍';
            
            localStorage.setItem('study_city_key', currentCityKey);
            localStorage.setItem('study_city_name', currentCityName);
            localStorage.setItem('study_lat', currentLat);
            localStorage.setItem('study_lng', currentLng);
            
            const cityLabel = document.getElementById('current-city-label');
            if (cityLabel) cityLabel.innerText = currentCityName;
            const container = document.getElementById('prayer-times-container');
            if (container) container.innerHTML = '<p style="text-align:center; color:var(--text-muted); font-size:0.9rem; padding: 10px;">جاري تحديث المواقيت حسب إحداثياتك...</p>';
            closeModal('city-modal');
            fetchPrayerTimes();
        },
        (err) => {
            alert("تعذر الوصول لموقعك تلقائياً. يرجى اختيار محافظتك من القائمة.");
        },
        { timeout: 8000, enableHighAccuracy: true }
    );
};

window.applyCustomCity = async () => {
    const input = document.getElementById('custom-city-input');
    const cityName = input ? input.value.trim() : '';
    if (!cityName) return;
    
    try {
        const geoRes = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(cityName)}`);
        const geoData = await geoRes.json();
        if (geoData && geoData.length > 0) {
            currentLat = parseFloat(geoData[0].lat);
            currentLng = parseFloat(geoData[0].lon);
            currentCityKey = 'custom';
            currentCityName = cityName;
            
            localStorage.setItem('study_city_key', currentCityKey);
            localStorage.setItem('study_city_name', currentCityName);
            localStorage.setItem('study_lat', currentLat);
            localStorage.setItem('study_lng', currentLng);
            
            const cityLabel = document.getElementById('current-city-label');
            if (cityLabel) cityLabel.innerText = currentCityName;
            closeModal('city-modal');
            fetchPrayerTimes();
        } else {
            alert("لم نتمكن من العثور على هذه المدينة. يرجى التأكد من كتابة الاسم بدقة أو اختيار محافظتك من القائمة.");
        }
    } catch (e) {
        alert("حدث خطأ أثناء البحث. يرجى اختيار محافظتك من القائمة.");
    }
};

const athkar = [
    "صلي على النبي ﷺ 🌸", "سبحان الله وبحمده، سبحان الله العظيم 🍃", "لا حول ولا قوة إلا بالله 💎", 
    "استغفر الله العظيم وأتوب إليه 🤲", "اللهم ارزقني قوة الحفظ وسرعة الفهم 💡", 
    "لا إله إلا أنت سبحانك إني كنت من الظالمين 🌟", "اللهم يسر لي أمري واشرح لي صدري ✨",
    "اللهم علمنا ما ينفعنا وانفعنا بما علمتنا 📚"
];

function showDhikrToast() {
    const toast = document.getElementById('dhikr-toast');
    if(!toast) return;
    document.getElementById('dhikr-text').innerText = athkar[Math.floor(Math.random() * athkar.length)];
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 5000);
}

setInterval(showDhikrToast, 10 * 60 * 1000); // Every 10 mins
setTimeout(showDhikrToast, 10000); // 10 seconds after load
fetchPrayerTimes();

window.toggleFullScreen = () => {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(err => {
            console.log(`Error attempting to enable fullscreen: ${err.message}`);
        });
    } else {
        if (document.exitFullscreen) {
            document.exitFullscreen();
        }
    }
}


// ========================================================
// 🛡️ INTELLIGENT SURVEILLANCE & AUDIT LOGGING ENGINE (FIREBASE AUTH PROTECTED)
// ========================================================
window.currentTeacherStreamFilter = 'all';
window.currentStudentStreamFilter = 'all';
window.currentSurveillanceTab = 'teachers';

// 1. Entry Point to Admin Base (Requires Firebase Authentication with Owner Email)
window.openSurveillanceBase = function() {
    if (window.isCurrentInAppAccountOwner()) {
        goToSurveillanceBasePage();
        return;
    }
    const errEl = document.getElementById('admin-auth-error');
    if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
    const pwdEl = document.getElementById('admin-auth-password');
    if (pwdEl) pwdEl.value = '';
    const emailEl = document.getElementById('admin-auth-email');
    if (emailEl && ADMIN_OWNER_EMAIL && !ADMIN_OWNER_EMAIL.includes('YOUR_OWNER_EMAIL')) {
        emailEl.value = ADMIN_OWNER_EMAIL;
    }
    if (typeof window.openModal === 'function') {
        window.openModal('admin-login-modal');
    } else {
        const modal = document.getElementById('admin-login-modal');
        if (modal) modal.style.display = 'flex';
    }
};

window.openAdminAuth = window.openSurveillanceBase;

window.submitAdminFirebaseLogin = async function(e) {
    if (e) e.preventDefault();
    const email = (document.getElementById('admin-auth-email')?.value || '').trim();
    const password = document.getElementById('admin-auth-password')?.value || '';
    const errEl = document.getElementById('admin-auth-error');
    const submitBtn = document.getElementById('admin-auth-submit-btn');

    const showErr = (msg) => {
        if (errEl) {
            errEl.textContent = msg;
            errEl.style.display = 'block';
        } else {
            alert(msg);
        }
    };

    if (!auth) {
        showErr('خدمة Firebase Authentication غير مفعلة أو لا يوجد اتصال بالإنترنت.');
        return;
    }
    if (!email || !password) {
        showErr('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
        return;
    }

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جاري التحقق...';
    }
    if (errEl) errEl.style.display = 'none';

    try {
        if (typeof firebase !== 'undefined' && firebase.auth && firebase.auth.Auth && firebase.auth.Auth.Persistence) {
            await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
        }
        const cred = await auth.signInWithEmailAndPassword(email, password);
        const signedEmail = (cred.user && cred.user.email ? cred.user.email : '').trim().toLowerCase();
        if (signedEmail !== ADMIN_OWNER_EMAIL.trim().toLowerCase()) {
            await auth.signOut();
            localStorage.removeItem('study_admin_owner_userid');
            window.syncAdminUiAccess();
            showErr('عذراً، هذا الحساب غير مصرح له بالدخول إلى لوحة الإدارة.');
            return;
        }
        let currentLocalUid = String(localStorage.getItem('study_userid') || studyUserId || '').trim();
        if (!currentLocalUid) {
            currentLocalUid = 'owner_' + cred.user.uid;
            studyUserId = currentLocalUid;
            localStorage.setItem('study_userid', currentLocalUid);
        }
        if (!localStorage.getItem('study_username')) {
            studyUsername = 'Eng. Malak Adel';
            localStorage.setItem('study_username', studyUsername);
        }
        if (!isCompatibleStudyAppVersion(localStorage.getItem('study_app_version'))) {
            localStorage.setItem('study_app_version', APP_VERSION);
        }
        if (!localStorage.getItem('study_stage')) {
            studyStage = 'ثانوي';
            localStorage.setItem('study_stage', studyStage);
        }
        localStorage.setItem('study_admin_owner_userid', currentLocalUid);
        localStorage.setItem('study_admin_owner_email', signedEmail);
        window.syncAdminUiAccess();
        if (typeof window.closeModal === 'function') window.closeModal('admin-login-modal');
        goToSurveillanceBasePage();
        if (typeof showToast === 'function') {
            showToast('👑 تم تسجيل الدخول بنجاح إلى لوحة الإدارة', 'success');
        }
    } catch (err) {
        console.error('Admin Firebase login error:', err);
        let msg = 'فشل تسجيل الدخول. تأكدي من البريد الإلكتروني وكلمة المرور وتفعيل Email/Password في Firebase Console.';
        if (err && (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found')) {
            msg = 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
        } else if (err && err.code === 'auth/too-many-requests') {
            msg = 'تم حظر المحاولات مؤقتاً لكثرة المحاولات الخاطئة. انتظري قليلاً ثم حاولي مجدداً.';
        }
        showErr(msg);
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="fa-solid fa-lock-open"></i> تسجيل الدخول';
        }
    }
};

// Exit: Signs out of Firebase Admin session and returns safely to previous dashboard
window.exitSurveillanceBase = async function() {
    localStorage.removeItem('study_is_admin');
    localStorage.removeItem('study_admin_owner_userid');
    localStorage.removeItem('study_admin_owner_email');
    try {
        if (auth && window.isAdminAuthenticated()) {
            await auth.signOut();
        }
    } catch (e) {}
    window.syncAdminUiAccess();
    const role = localStorage.getItem('study_role') || localStorage.getItem('study_app_role') || 'student';
    if (role === 'teacher') {
        if (typeof window.switchPage === 'function') window.switchPage('teacher-dashboard');
    } else {
        if (typeof window.switchPage === 'function') window.switchPage('dashboard');
    }
    if (typeof showToast === 'function') {
        showToast('🔒 تم تسجيل الخروج وتأمين لوحة الإدارة بنجاح', 'info');
    }
};

function goToSurveillanceBasePage() {
    if (!window.isCurrentInAppAccountOwner()) {
        window.openAdminAuth();
        return;
    }
    document.querySelectorAll('.nav-links li').forEach(n => n.classList.remove('active'));
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active-page'));
    const navAdm = document.getElementById('nav-admin');
    const admPage = document.getElementById('admin');
    if (navAdm) {
        navAdm.style.display = 'flex';
        navAdm.classList.add('active');
    }
    if (admPage) admPage.classList.add('active-page');
    window.switchSurveillanceTab('teachers');
    window.refreshSurveillanceBase();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// 2. Tab Switcher inside Surveillance Base
window.switchSurveillanceTab = function(tabName, btnEl) {
    window.currentSurveillanceTab = tabName;
    document.querySelectorAll('.surv-pane').forEach(p => p.style.display = 'none');
    document.querySelectorAll('.teacher-tabs-bar .teacher-tab-btn').forEach(b => {
        b.classList.remove('active');
        b.style.borderBottom = 'none';
    });

    const targetPane = document.getElementById('surv-pane-' + tabName);
    if (targetPane) targetPane.style.display = 'block';

    const targetBtn = btnEl || document.getElementById('surv-tab-' + tabName);
    if (targetBtn) {
        targetBtn.classList.add('active');
        const color = tabName === 'teachers' ? '#ffa502' : (tabName === 'students' ? '#00e5ff' : (tabName === 'analytics' ? '#2ed573' : '#c084fc'));
        targetBtn.style.borderBottom = '3px solid ' + color;
    }

    if (tabName === 'directory') {
        if (typeof window.loadAdminData === 'function') window.loadAdminData();
    } else if (tabName === 'teachers') {
        window.renderSurveillanceStream('teacher');
    } else if (tabName === 'students') {
        window.renderSurveillanceStream('student');
    } else if (tabName === 'analytics') {
        window.renderSurveillanceAnalytics();
    }
};

// 3. Central Event Logger
window.logAppActivity = function(actorRole, category, title, details, meta = {}, icon = 'fa-solid fa-circle-check', badgeColor = '#00e5ff') {
    try {
        let logs = window.getSurveillanceLogs();
        const now = new Date();
        const timeFormatted = now.toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' }) + ' • ' + now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });

        const actorRaw = (localStorage.getItem('study_username') || '').trim();
        const actorName = actorRaw ? actorRaw.split(/\s+/)[0] : (actorRole === 'teacher' ? 'معلم' : 'طالب');
        const actorId = localStorage.getItem('study_userid') || '#user';

        const sanitizedMeta = {};
        if (meta && typeof meta === 'object') {
            Object.entries(meta).forEach(([mk, mv]) => {
                if (['الهاتف', 'رقم ولي الأمر', 'phone', 'parentPhone', 'teacherCode', 'الكود', 'المعلم المرتبط'].includes(mk)) return;
                sanitizedMeta[mk] = mv;
            });
        }

        const newLog = {
            id: 'log_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
            timestamp: now.toISOString(),
            timeFormatted: timeFormatted,
            actorRole: actorRole,
            actorName: actorName,
            actorId: actorId,
            category: category,
            title: title,
            details: details,
            meta: sanitizedMeta,
            icon: icon,
            badgeColor: badgeColor
        };

        logs.unshift(newLog);
        if (logs.length > 1000) logs = logs.slice(0, 1000);
        localStorage.setItem('study_audit_logs', JSON.stringify(logs));

        // If surveillance base is currently open, dynamically update
        const adminPage = document.getElementById('admin');
        if (adminPage && adminPage.classList.contains('active-page')) {
            window.renderSurveillanceStream(actorRole);
            window.updateSurveillanceKPIs();
        }
    } catch(err) {
        console.warn('Logging error:', err);
    }
};

window.getSurveillanceLogs = function() {
    try {
        const raw = localStorage.getItem('study_audit_logs');
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return parsed.filter(l => l && (!l.id || !String(l.id).startsWith('seed_')));
        }
    } catch(e) {}
    return [];
};

window.initSurveillanceSeedLogs = function() {
    return [];
};

// 4. Refresh & Update Surveillance Base
window.refreshSurveillanceBase = function() {
    if (!window.isCurrentInAppAccountOwner()) return;
    window.updateSurveillanceKPIs();
    if (window.currentSurveillanceTab === 'teachers') {
        window.renderSurveillanceStream('teacher');
    } else if (window.currentSurveillanceTab === 'students') {
        window.renderSurveillanceStream('student');
    } else if (window.currentSurveillanceTab === 'directory') {
        if (typeof window.loadAdminData === 'function') window.loadAdminData();
    } else if (window.currentSurveillanceTab === 'analytics') {
        window.renderSurveillanceAnalytics();
    }
};

window.updateSurveillanceKPIs = function() {
    const logs = window.getSurveillanceLogs();
    const tLogs = logs.filter(l => l.actorRole === 'teacher');
    const sLogs = logs.filter(l => l.actorRole === 'student');

    // Teacher KPIs
    const elTTotal = document.getElementById('surv-kpi-teacher-total');
    const elTExams = document.getElementById('surv-kpi-teacher-exams');
    const elTAtt = document.getElementById('surv-kpi-teacher-attendance');
    const elTWa = document.getElementById('surv-kpi-teacher-wa');
    const elTSch = document.getElementById('surv-kpi-teacher-schedule');

    if (elTTotal) elTTotal.innerText = tLogs.length;
    if (elTExams) elTExams.innerText = tLogs.filter(l => l.category === 'exams').length;
    if (elTAtt) elTAtt.innerText = tLogs.filter(l => l.category === 'attendance' || l.category === 'scores' || l.category === 'homework').length;
    if (elTWa) elTWa.innerText = tLogs.filter(l => l.category === 'whatsapp').length;
    if (elTSch) elTSch.innerText = tLogs.filter(l => l.category === 'schedule').length;

    // Student KPIs
    const elSTotal = document.getElementById('surv-kpi-student-total');
    const elSTasks = document.getElementById('surv-kpi-student-tasks');
    const elSPom = document.getElementById('surv-kpi-student-pomodoro');
    const elSQz = document.getElementById('surv-kpi-student-quizzes');

    if (elSTotal) elSTotal.innerText = sLogs.length;
    if (elSTasks) elSTasks.innerText = sLogs.filter(l => l.category === 'tasks').length;
    if (elSPom) elSPom.innerText = sLogs.filter(l => l.category === 'pomodoro').length;
    if (elSQz) elSQz.innerText = sLogs.filter(l => l.category === 'quiz').length;
};

// 5. Render Stream Cards for Teacher or Student
window.setTeacherStreamFilter = function(cat) {
    window.currentTeacherStreamFilter = cat;
    document.querySelectorAll('#surv-teacher-chips .admin-chip').forEach(btn => {
        if (btn.getAttribute('data-tfilter') === cat) btn.classList.add('active');
        else btn.classList.remove('active');
    });
    window.renderSurveillanceStream('teacher');
};

window.filterSurveillanceTeacherStream = function() {
    window.renderSurveillanceStream('teacher');
};

window.setStudentStreamFilter = function(cat) {
    window.currentStudentStreamFilter = cat;
    document.querySelectorAll('#surv-student-chips .admin-chip').forEach(btn => {
        if (btn.getAttribute('data-sfilter') === cat) btn.classList.add('active');
        else btn.classList.remove('active');
    });
    window.renderSurveillanceStream('student');
};

window.filterSurveillanceStudentStream = function() {
    window.renderSurveillanceStream('student');
};

window.renderSurveillanceStream = function(role) {
    const isTeacher = (role === 'teacher');
    const container = document.getElementById(isTeacher ? 'surv-teacher-stream-list' : 'surv-student-stream-list');
    if (!container) return;

    const searchInput = document.getElementById(isTeacher ? 'surv-teacher-search' : 'surv-student-search');
    const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
    const filterCat = isTeacher ? window.currentTeacherStreamFilter : window.currentStudentStreamFilter;

    let allLogs = window.getSurveillanceLogs();
    let streamLogs = allLogs.filter(l => l.actorRole === role);

    if (filterCat && filterCat !== 'all') {
        streamLogs = streamLogs.filter(l => l.category === filterCat);
    }

    if (query) {
        streamLogs = streamLogs.filter(l => {
            const str = (l.actorName + ' ' + l.title + ' ' + l.details + ' ' + JSON.stringify(l.meta)).toLowerCase();
            return str.includes(query);
        });
    }

    if (streamLogs.length === 0) {
        container.innerHTML = `
            <div style="background: rgba(255,255,255,0.03); border: 1.5px dashed rgba(255,255,255,0.12); border-radius: 14px; padding: 35px 20px; text-align: center; color: var(--text-muted);">
                <i class="fa-solid fa-inbox" style="font-size: 2.5rem; margin-bottom: 10px; color: #64748b;"></i>
                <h4 style="margin: 0; color: #fff; font-size: 1.1rem;">لا توجد عمليات مسجلة حتى الآن في السجل الحقيقي</h4>
                <p style="margin: 6px 0 0 0; font-size: 0.85rem;">كل حركة أو ميزة يتم استخدامها ستظهر هنا بالتفصيل لحظة بلحظة.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = streamLogs.map(l => {
        const metaEntries = Object.entries(l.meta || {});
        const safeColor = escapeHtml(l.badgeColor || '#00e5ff').replace(/[;"'<>]/g, '');
        const safeIcon = escapeHtml(l.icon || 'fa-solid fa-circle-check').replace(/["'<>]/g, '');
        const metaPills = metaEntries.map(([k, v]) => `
            <span style="background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); color: #cbd5e1; padding: 2px 8px; border-radius: 6px; font-size: 0.75rem;">
                <strong style="color: ${safeColor};">${escapeHtml(k)}:</strong> ${escapeHtml(v)}
            </span>
        `).join('');

        return `
            <div style="background: rgba(15, 23, 42, 0.7); border: 1.5px solid ${safeColor}40; border-right: 4px solid ${safeColor}; border-radius: 14px; padding: 14px 16px; display: flex; flex-direction: column; gap: 8px; transition: transform 0.15s ease, border-color 0.2s ease;">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 8px;">
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <div style="width: 36px; height: 36px; border-radius: 10px; background: ${safeColor}20; color: ${safeColor}; display: flex; align-items: center; justify-content: center; font-size: 1.1rem; flex-shrink: 0; border: 1px solid ${safeColor}50;">
                            <i class="${safeIcon}"></i>
                        </div>
                        <div>
                            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                                <strong style="color: #fff; font-size: 1.02rem;">${escapeHtml(l.title)}</strong>
                                <span style="background: ${safeColor}20; color: ${safeColor}; border: 1px solid ${safeColor}40; font-size: 0.78rem; padding: 2px 8px; border-radius: 10px; font-weight: 800;">
                                    ${escapeHtml(l.category)}
                                </span>
                            </div>
                            <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 2px;">
                                المنفذ: <strong style="color: #fff;">${escapeHtml(l.actorName)}</strong> (${l.actorRole === 'teacher' ? 'معلم' : 'طالب'}) • كود: <code style="color: #ffa502;">${escapeHtml(l.actorId)}</code>
                            </div>
                        </div>
                    </div>
                    <div style="font-size: 0.78rem; color: #94a3b8; font-family: monospace; display: flex; align-items: center; gap: 5px;">
                        <i class="fa-regular fa-clock" style="color: ${safeColor};"></i>
                        ${escapeHtml(l.timeFormatted)}
                    </div>
                </div>

                <div style="color: #e2e8f0; font-size: 0.9rem; line-height: 1.55; padding: 4px 0;">
                    ${escapeHtml(l.details)}
                </div>

                ${metaPills ? `
                    <div style="display: flex; flex-wrap: wrap; gap: 6px; padding-top: 6px; border-top: 1px solid rgba(255,255,255,0.06);">
                        ${metaPills}
                    </div>
                ` : ''}
            </div>
        `;
    }).join('');
};

// 6. Analytics Overview
window.renderSurveillanceAnalytics = function() {
    const compEl = document.getElementById('surv-analytics-comparison');
    const featEl = document.getElementById('surv-analytics-teacher-features');
    const logs = window.getSurveillanceLogs();

    const tLogs = logs.filter(l => l.actorRole === 'teacher');
    const sLogs = logs.filter(l => l.actorRole === 'student');
    const total = logs.length || 1;
    const tPercent = Math.round((tLogs.length / total) * 100);
    const sPercent = 100 - tPercent;

    if (compEl) {
        compEl.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 14px;">
                <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: 0.95rem;">
                    <span style="color: #ffa502;">👨‍🏫 نشاط المعلمين: ${tLogs.length} عملية (${tPercent}%)</span>
                    <span style="color: #00e5ff;">🎓 نشاط الطلاب: ${sLogs.length} عملية (${sPercent}%)</span>
                </div>
                <div style="height: 16px; background: rgba(0,0,0,0.3); border-radius: 10px; overflow: hidden; display: flex;">
                    <div style="width: ${tPercent}%; background: linear-gradient(90deg, #ffa502, #f59e0b);"></div>
                    <div style="width: ${sPercent}%; background: linear-gradient(90deg, #00e5ff, #00b8cc);"></div>
                </div>
                <div style="font-size: 0.85rem; color: #cbd5e1; line-height: 1.6;">
                    إجمالي ما تم رصده في قاعدة المراقبة: <strong>${total} عملية وحركة مسجلة</strong> منذ تشغيل المنظومة. التخزين يتم محلياً وسحابياً لضمان عدم ضياع أي معلومة.
                </div>
            </div>
        `;
    }

    if (featEl) {
        const counts = {};
        tLogs.forEach(l => { counts[l.category] = (counts[l.category] || 0) + 1; });
        const labels = {
            exams: 'صانع الامتحانات بالـ AI 📝',
            attendance: 'كشوف الحضور والغياب 🟢',
            scores: 'رصد درجات التسميع 💯',
            fees: 'متابعة المصروفات والاشتراكات 💰',
            whatsapp: 'إرسال تقارير واتساب 📲',
            schedule: 'جدول الحصص والسناتر 🗓️',
            students_mgmt: 'إضافة واستيراد الطلاب 👥',
            hall_of_fame: 'لوحة شرف الأسبوع 🏆',
            certificates: 'شهادات التفوق الرقمية 🌟'
        };

        const sortedFeats = Object.entries(counts).sort((a,b) => b[1] - a[1]);
        featEl.innerHTML = sortedFeats.length > 0 ? sortedFeats.map(([cat, count], idx) => `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: rgba(255,255,255,0.03); border-radius: 8px; margin-bottom: 6px; border: 1px solid rgba(255,255,255,0.06);">
                <span style="color: #fff; font-size: 0.9rem;"><strong>#${idx + 1}</strong> ${escapeHtml(labels[cat] || cat)}</span>
                <span style="background: rgba(255, 165, 2, 0.2); color: #ffa502; border: 1px solid #ffa502; font-weight: 800; font-size: 0.8rem; padding: 2px 8px; border-radius: 8px;">${Number(count) || 0} مرة</span>
            </div>
        `).join('') : '<p style="color: var(--text-muted);">لا توجد عمليات كافية للتحليل بعد.</p>';
    }
};

// 7. Export Logs to CSV with UTF-8 BOM
window.exportSurveillanceLogsCSV = function() {
    const logs = window.getSurveillanceLogs();
    if (logs.length === 0) return alert('سجل المراقبة فارغ حالياً!');

    let csv = "﻿"; // UTF-8 BOM for perfect Arabic display in Excel
    csv += "المعرف,التاريخ والوقت,نوع المستخدم,اسم المنفذ,كود المنفذ,تصنيف الميزة,عنوان العملية,التفاصيل الكاملة\n";

    logs.forEach(l => {
        const role = l.actorRole === 'teacher' ? 'معلم' : 'طالب';
        const cleanDetails = (l.details || '').replace(/"/g, '""');
        const cleanTitle = (l.title || '').replace(/"/g, '""');
        csv += `"${l.id}","${l.timeFormatted}","${role}","${l.actorName}","${l.actorId}","${l.category}","${cleanTitle}","${cleanDetails}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `سجل_مراقبة_المنظومة_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    alert('تم تصدير سجل المراقبة بالكامل لملف Excel بنجاح! 📊');
};

// 8. Print Official Surveillance Audit Report
window.printSurveillanceReport = function() {
    const logs = window.getSurveillanceLogs();
    const rows = logs.slice(0, 100).map((l, i) => `
        <tr style="border-bottom: 1px solid #ddd; font-size: 0.88rem;">
            <td style="padding: 6px; border: 1px solid #ddd; text-align: center;">${i + 1}</td>
            <td style="padding: 6px; border: 1px solid #ddd; text-align: center; white-space: nowrap;">${escapeHtml(l.timeFormatted)}</td>
            <td style="padding: 6px; border: 1px solid #ddd; text-align: center; font-weight: bold; color: ${l.actorRole === 'teacher' ? '#b45309' : '#0284c7'};">${l.actorRole === 'teacher' ? 'معلم' : 'طالب'}</td>
            <td style="padding: 6px; border: 1px solid #ddd; font-weight: bold;">${escapeHtml(l.actorName)}</td>
            <td style="padding: 6px; border: 1px solid #ddd; text-align: center;">${escapeHtml(l.category)}</td>
            <td style="padding: 6px; border: 1px solid #ddd; font-weight: bold;">${escapeHtml(l.title)}</td>
            <td style="padding: 6px; border: 1px solid #ddd; font-size: 0.82rem;">${escapeHtml(l.details)}</td>
        </tr>
    `).join('');

    let win = window.open('', '_blank');
    if (!win) return alert('يرجى السماح بالنوافذ المنبثقة للطباعة');

    win.document.write(`
        <!DOCTYPE html>
        <html dir="rtl" lang="ar">
        <head>
            <meta charset="UTF-8">
            <title>تقرير سجل المراقبة العام - م / ملاك عادل</title>
            <style>
                @page { size: A4 landscape; margin: 12mm; }
                body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; margin: 0; padding: 20px; direction: rtl; }
                table { width: 100%; border-collapse: collapse; margin-top: 15px; }
                th { background: #f1f5f9; padding: 8px; border: 1px solid #cbd5e1; font-size: 0.9rem; }
            </style>
        </head>
        <body>
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 15px;">
                <div>
                    <h2 style="margin: 0;">🛡️ تقرير سجل المراقبة والإشراف العام على المنظومة</h2>
                    <p style="margin: 4px 0 0 0; color: #475569;">إدارة وإشراف: <strong>Eng. Malak Adel Abdelhamid</strong></p>
                </div>
                <div style="text-align: left; font-size: 0.9rem;">
                    <div>تاريخ الإصدار: ${new Date().toLocaleDateString('ar-EG')}</div>
                    <div>إجمالي العمليات المرصودة: ${logs.length} عملية</div>
                </div>
            </div>
            <table>
                <thead>
                    <tr>
                        <th style="width: 35px;">م</th>
                        <th style="width: 130px;">التاريخ والوقت</th>
                        <th style="width: 60px;">النوع</th>
                        <th style="width: 120px;">اسم المنفذ</th>
                        <th style="width: 100px;">الميزة</th>
                        <th style="width: 160px;">العملية</th>
                        <th>التفاصيل الكاملة</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows}
                </tbody>
            </table>
            <div style="margin-top: 25px; display: flex; justify-content: space-between; font-weight: bold; font-size: 0.95rem;">
                <div>اعتماد الإدارة العليا: م / ملاك عادل ✍️</div>
                <div>منصة وتطبيق المذاكرة المتكامل © 2026</div>
            </div>
            <script>window.onload = function() { window.print(); }<\/script>
        </body>
        </html>
    `);
    win.document.close();
};

// 9. Clear Logs
window.clearSurveillanceLogs = function() {
    if (!confirm('هل تريدين بالتأكيد مسح وتفريغ سجل المراقبة؟')) return;
    localStorage.removeItem('study_audit_logs');
    window.refreshSurveillanceBase();
    alert('تم تفريغ السجل بنجاح.');
};


window.adminFetchedUsers = [];
window.currentAdminFilter = 'all';

window.setAdminFilter = (filterKey) => {
    window.currentAdminFilter = filterKey;
    document.querySelectorAll('#admin-filter-chips .admin-chip').forEach(chip => {
        if (chip.getAttribute('data-filter') === filterKey) {
            chip.classList.add('active');
        } else {
            chip.classList.remove('active');
        }
    });
    window.filterAdminUsers();
};

function formatTimeAgo(dateInput) {
    if (!dateInput) return 'غير معروف';
    const date = new Date(dateInput);
    const now = new Date();
    const diffSec = Math.floor((now - date) / 1000);
    if (isNaN(diffSec) || diffSec < 0) return 'الآن';
    if (diffSec < 60) return 'الآن';
    if (diffSec < 3600) return `منذ ${Math.floor(diffSec / 60)} دقيقة`;
    if (diffSec < 86400) return `منذ ${Math.floor(diffSec / 3600)} ساعة`;
    if (diffSec < 172800) return 'أمس';
    if (diffSec < 2592000) return `منذ ${Math.floor(diffSec / 86400)} يوم`;
    return date.toLocaleDateString('ar-EG');
}

window.loadAdminData = async () => {
    if (!window.isCurrentInAppAccountOwner()) return;
    const content = document.getElementById('admin-content');
    if (!content) return;
    content.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding: 40px 0;"><i class="fa-solid fa-spinner fa-spin fa-2x text-blue"></i><p style="margin-top: 15px; color: var(--text-muted);">جاري سحب بيانات الطلاب والمدرسين الحقيقية...</p></div>';
    
    window.adminFetchedUsers = [];
    let totalContentCount = 0;
    let sCount = 0;
    let tCount = 0;
    let activeTodayCount = 0;
    let apkCount = 0;
    const nowMs = Date.now();
    const oneDayMs = 24 * 60 * 60 * 1000;

    // 1. Fetch from Firestore if accessible
    if (typeof db !== 'undefined' && db) {
        try {
            const snapshot = await db.collection('users_data').get();
            snapshot.forEach(doc => {
                const data = doc.data();
                data._docId = doc.id;
                if (!data.name || data.name === 'بدون اسم' || data.name.trim() === '') return;
                window.adminFetchedUsers.push(data);
            });
        } catch(err) {
            console.warn('Firestore fetch warning (fallback to local data):', err);
        }
    }

    // 2. Always merge current local minimal profile
    const currentLocalRaw = (localStorage.getItem('study_username') || '').trim();
    const currentLocalName = currentLocalRaw ? currentLocalRaw.split(/\s+/)[0] : '';
    const currentLocalRole = localStorage.getItem('study_role') || 'student';
    if (currentLocalName && !window.adminFetchedUsers.some(u => u.name === currentLocalName)) {
        window.adminFetchedUsers.push({
            name: currentLocalName,
            role: currentLocalRole,
            stage: localStorage.getItem('study_stage') || 'غير محدد',
            specialty: localStorage.getItem('study_specialty') || '',
            xp: parseInt(localStorage.getItem('study_challenges_xp') || localStorage.getItem('study_user_xp') || '0', 10),
            streak: parseInt(localStorage.getItem('study_streak_count') || '1', 10),
            loginCount: parseInt(localStorage.getItem('study_login_count') || '1', 10),
            isAndroid: localStorage.getItem('study_is_android') === 'true',
            platform: localStorage.getItem('study_platform_name') || 'متصفح الويب',
            tasks: JSON.parse(localStorage.getItem('study_tasks') || '[]'),
            subjects: JSON.parse(localStorage.getItem('study_subjects') || '[]'),
            exams: JSON.parse(localStorage.getItem('study_exams') || '[]'),
            flashcards: JSON.parse(localStorage.getItem('study_flashcards') || '[]'),
            lastLogin: localStorage.getItem('study_last_login_time') || new Date().toISOString()
        });
    }

    // 3. Merge teacher students from gradebook if any (minimal fields only, no phone/parentPhone)
    try {
        const teacherStudents = JSON.parse(localStorage.getItem('study_teacher_students') || '[]');
        teacherStudents.forEach(st => {
            if (st.name && !window.adminFetchedUsers.some(u => u.name === st.name)) {
                window.adminFetchedUsers.push({
                    name: st.name,
                    role: 'student',
                    stage: st.stage || 'الصف الثالث الثانوي',
                    specialty: st.group || 'مجموعة المعلم',
                    tasks: [],
                    subjects: [],
                    exams: [],
                    flashcards: [],
                    lastLogin: new Date().toISOString(),
                    isAndroid: false,
                    platform: 'دفتر المعلم 📋'
                });
            }
        });
    } catch(e) {}

    // Compute metrics
    window.adminFetchedUsers.forEach(data => {
        if (data.role === 'teacher') tCount++;
        else sCount++;

        const lastActiveMs = new Date(data.lastLogin || data.lastUpdated || 0).getTime();
        if (nowMs - lastActiveMs < oneDayMs) activeTodayCount++;

        if (data.isAndroid || (data.platform && data.platform.includes('APK'))) apkCount++;

        const userContent = (data.tasks || []).length + (data.subjects || []).length + (data.exams || []).length + (data.flashcards || []).length;
        totalContentCount += userContent;
    });

    const totalUsers = window.adminFetchedUsers.length;
    const webCount = Math.max(0, totalUsers - apkCount);

    const elTotal = document.getElementById('admin-kpi-total');
    const elSubTotal = document.getElementById('admin-kpi-sub-total');
    const elActive = document.getElementById('admin-kpi-active');
    const elPlatforms = document.getElementById('admin-kpi-platforms');
    const elContentCount = document.getElementById('admin-kpi-content-count');

    if (elTotal) elTotal.innerText = totalUsers;
    if (elSubTotal) elSubTotal.innerText = sCount + ' طالب • ' + tCount + ' مدرس';
    if (elActive) elActive.innerText = activeTodayCount;
    if (elPlatforms) elPlatforms.innerText = apkCount + ' أندرويد • ' + webCount + ' ويب';
    if (elContentCount) elContentCount.innerText = totalContentCount;

    window.filterAdminUsers();
};

window.filterAdminUsers = () => {
    const searchInput = document.getElementById('admin-search-input');
    const sortSelect = document.getElementById('admin-sort-select');
    const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
    const sortBy = sortSelect ? sortSelect.value : 'latest';
    const filterKey = window.currentAdminFilter || 'all';
    
    let filtered = window.adminFetchedUsers.filter(u => {
        // Search filter
        if (query) {
            const name = (u.name || '').toLowerCase();
            const stage = (u.stage || '').toLowerCase();
            const spec = (u.specialty || '').toLowerCase();
            const tCode = (u.teacherCode || '').toLowerCase();
            const lCode = (u.linkedTeacher || '').toLowerCase();
            const dream = (u.dream || '').toLowerCase();
            const match = name.includes(query) || stage.includes(query) || spec.includes(query) || tCode.includes(query) || lCode.includes(query) || dream.includes(query);
            if (!match) return false;
        }
        
        // Category chips filter
        if (filterKey === 'activeToday') {
            const lastActiveMs = new Date(u.lastLogin || u.lastUpdated || 0).getTime();
            return (Date.now() - lastActiveMs) < 24 * 60 * 60 * 1000;
        } else if (filterKey === 'apk') {
            return u.isAndroid || (u.platform && u.platform.includes('APK'));
        } else if (filterKey === 'web') {
            return !u.isAndroid && !(u.platform && u.platform.includes('APK'));
        } else if (filterKey === 'stage3') {
            const st = (u.stage || '').toLowerCase();
            return st.includes('تالت') || st.includes('ثانوية عامة') || st.includes('ثالث');
        } else if (filterKey === 'stage12') {
            const st = (u.stage || '').toLowerCase();
            return st.includes('أولى') || st.includes('تانية') || st.includes('اولى') || st.includes('ثاني');
        } else if (filterKey === 'prep') {
            const st = (u.stage || '').toLowerCase();
            return st.includes('إعداد') || st.includes('اعداد');
        } else if (filterKey === 'uni') {
            const st = (u.stage || '').toLowerCase();
            return st.includes('جامع') || st.includes('كلية');
        } else if (filterKey === 'teachers') {
            return u.role === 'teacher';
        }
        return true;
    });
    
    // Sort
    filtered.sort((a, b) => {
        if (sortBy === 'latest') {
            const tA = new Date(a.lastLogin || a.lastUpdated || 0).getTime();
            const tB = new Date(b.lastLogin || b.lastUpdated || 0).getTime();
            return tB - tA;
        } else if (sortBy === 'xp') {
            return (b.xp || 0) - (a.xp || 0);
        } else if (sortBy === 'tasks') {
            return ((b.tasks || []).length) - ((a.tasks || []).length);
        } else if (sortBy === 'logins') {
            return (b.loginCount || 1) - (a.loginCount || 1);
        } else if (sortBy === 'name') {
            return (a.name || '').localeCompare(b.name || '', 'ar');
        }
        return 0;
    });
    
    window.renderAdminCards(filtered);
};

window.renderAdminCards = (users) => {
    const content = document.getElementById('admin-content');
    if (!content) return;
    
    if (users.length === 0) {
        content.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--text-muted); background: rgba(255,255,255,0.03); border-radius: 16px; border: 1px dashed rgba(255,255,255,0.1);">
                <i class="fa-solid fa-folder-open" style="font-size: 2.5rem; margin-bottom: 12px; color: var(--text-muted);"></i>
                <h3>لا توجد نتائج مطابقة للبحث أو الفلتر</h3>
                <p style="font-size: 0.9rem;">جرّبي اختيار فلتر آخر أو كتابة اسم مختلف.</p>
            </div>
        `;
        return;
    }
    
    let html = '';
    users.forEach(u => {
        const originalIndex = window.adminFetchedUsers.indexOf(u);
        const isTeacher = u.role === 'teacher';
        const roleBadge = isTeacher 
            ? '<span style="font-size:0.75rem; background:rgba(255, 165, 2, 0.2); color:#ffa502; border: 1px solid rgba(255, 165, 2, 0.4); padding:3px 10px; border-radius:12px; font-weight:800;">👨‍🏫 مدرس</span>'
            : '<span style="font-size:0.75rem; background:rgba(0, 229, 255, 0.2); color:#00e5ff; border: 1px solid rgba(0, 229, 255, 0.4); padding:3px 10px; border-radius:12px; font-weight:800;">🎓 طالب</span>';
        
        const lastActiveDate = u.lastLogin || u.lastUpdated;
        const timeAgoText = formatTimeAgo(lastActiveDate);
        const isOnline = (Date.now() - new Date(lastActiveDate || 0).getTime()) < 24 * 60 * 60 * 1000;
        
        const platformBadge = u.isAndroid || (u.platform && u.platform.includes('APK'))
            ? '<span style="font-size:0.75rem; background:rgba(46, 213, 115, 0.15); color:#2ed573; border: 1px solid rgba(46, 213, 115, 0.35); padding:2px 8px; border-radius:8px;">📱 APK</span>'
            : '<span style="font-size:0.75rem; background:rgba(156, 39, 176, 0.15); color:#c084fc; border: 1px solid rgba(156, 39, 176, 0.35); padding:2px 8px; border-radius:8px;">🌐 ويب</span>';
            
        const tasksCount = (u.tasks || []).length;
        const tasksDone = (u.tasks || []).filter(t => t.completed).length;
        const subjectsCount = (u.subjects || []).length;
        const examsCount = (u.exams || []).length;
        const flashcardsCount = (u.flashcards || []).length;
        const xpCount = u.xp || 0;
        const streakCount = u.streak || 0;
        const loginCount = u.loginCount || 1;
        
        let lastActivitySnippet = 'لا توجد أنشطة مسجلة';
        if (u.usageLogs && u.usageLogs.length > 0) {
            const lastLog = u.usageLogs[u.usageLogs.length - 1];
            lastActivitySnippet = `${lastLog.action} ${lastLog.duration ? `(${lastLog.duration})` : ''}`;
        }
        
        html += `
            <div class="admin-user-card" onclick="viewAdminUser(${originalIndex})" style="cursor: pointer;">
                <div>
                    <!-- Top header -->
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; margin-bottom: 12px;">
                        <div>
                            <div style="display: flex; align-items: center; gap: 8px;">
                                <h3 style="margin: 0; font-size: 1.15rem; color: #fff; font-family: 'Tajawal', sans-serif;">${escapeHtml(u.name)}</h3>
                                ${isOnline ? '<div class="admin-online-dot" title="نشط اليوم"></div>' : ''}
                            </div>
                            <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 3px;">
                                ${escapeHtml(u.stage || 'غير محدد')} • ${escapeHtml(u.specialty || '')}
                            </div>
                        </div>
                        <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 4px;">
                            ${roleBadge}
                            ${platformBadge}
                        </div>
                    </div>
                    
                    <!-- Dream snippet if student has one -->
                    ${u.dream ? `
                        <div style="background: rgba(0, 229, 255, 0.08); border-right: 3px solid #00e5ff; padding: 6px 10px; border-radius: 6px; font-size: 0.8rem; color: #00e5ff; margin-bottom: 12px; font-weight: bold; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                            🌟 ${escapeHtml(u.dream)}
                        </div>
                    ` : ''}

                    <!-- Stats chips grid -->
                    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 12px; text-align: center;">
                        <div style="background: rgba(255,255,255,0.04); padding: 6px 4px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.06);">
                            <span style="font-size: 0.78rem; color: var(--text-muted); display: block;">المهام</span>
                            <strong style="font-size: 0.88rem; color: #2ed573;">${tasksDone}/${tasksCount}</strong>
                        </div>
                        <div style="background: rgba(255,255,255,0.04); padding: 6px 4px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.06);">
                            <span style="font-size: 0.78rem; color: var(--text-muted); display: block;">المواد</span>
                            <strong style="font-size: 0.88rem; color: #ffa502;">${subjectsCount}</strong>
                        </div>
                        <div style="background: rgba(255,255,255,0.04); padding: 6px 4px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.06);">
                            <span style="font-size: 0.78rem; color: var(--text-muted); display: block;">نقاط XP</span>
                            <strong style="font-size: 0.88rem; color: #00e5ff;">${xpCount}</strong>
                        </div>
                        <div style="background: rgba(255,255,255,0.04); padding: 6px 4px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.06);">
                            <span style="font-size: 0.78rem; color: var(--text-muted); display: block;">الحماسة</span>
                            <strong style="font-size: 0.88rem; color: #ff4757;">🔥 ${streakCount}</strong>
                        </div>
                        <div style="background: rgba(255,255,255,0.04); padding: 6px 4px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.06);">
                            <span style="font-size: 0.78rem; color: var(--text-muted); display: block;">الامتحانات</span>
                            <strong style="font-size: 0.88rem; color: #c084fc;">${examsCount}</strong>
                        </div>
                        <div style="background: rgba(255,255,255,0.04); padding: 6px 4px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.06);">
                            <span style="font-size: 0.78rem; color: var(--text-muted); display: block;">الدخول</span>
                            <strong style="font-size: 0.88rem; color: #fff;">🚪 ${loginCount}</strong>
                        </div>
                    </div>

                    <!-- Last activity snippet -->
                    <div style="font-size: 0.78rem; color: var(--text-muted); margin-bottom: 12px; display: flex; align-items: center; gap: 6px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                        <i class="fa-solid fa-clock-rotate-left text-blue"></i>
                        <span style="overflow: hidden; text-overflow: ellipsis;">${escapeHtml(lastActivitySnippet)}</span>
                    </div>
                </div>

                <!-- Footer with button and time -->
                <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid rgba(255,255,255,0.08); padding-top: 10px; margin-top: 5px;">
                    <span style="font-size: 0.76rem; color: var(--text-muted);"><i class="fa-regular fa-clock"></i> ${escapeHtml(timeAgoText)}</span>
                    <button class="btn btn-outline" style="padding: 5px 12px; font-size: 0.82rem; border-color: #00e5ff; color: #00e5ff; border-radius: 8px;">
                        <i class="fa-solid fa-magnifying-glass-chart"></i> فحص شامل
                    </button>
                </div>
            </div>
        `;
    });
    
    content.innerHTML = html;
};

window.viewAdminUser = (index) => {
    const data = window.adminFetchedUsers[index];
    if (!data) return;
    
    const isTeacher = data.role === 'teacher';
    const isOnline = (Date.now() - new Date(data.lastLogin || data.lastUpdated || 0).getTime()) < 24 * 60 * 60 * 1000;
    
    const getSubjectName = (subId) => {
        if (!data.subjects || data.subjects.length === 0) return 'مادة';
        const s = data.subjects.find(x => x.id === subId);
        return s ? s.name : 'مادة';
    };
    
    const formatFullDate = (d) => {
        if (!d) return 'غير متوفر';
        try { return new Date(d).toLocaleString('ar-EG'); } catch(e) { return d; }
    };
    
    let modalHtml = `
        <!-- Profile Header -->
        <div style="display: flex; gap: 18px; align-items: center; flex-wrap: wrap; border-bottom: 2px solid rgba(255,255,255,0.08); padding-bottom: 20px; margin-bottom: 20px;">
            <div style="width: 70px; height: 70px; border-radius: 50%; background: linear-gradient(135deg, ${isTeacher ? '#ffa502, #e67e22' : '#00e5ff, #00b8cc'}); display: flex; align-items: center; justify-content: center; font-size: 2.2rem; color: #fff; box-shadow: 0 4px 15px rgba(0, 229, 255, 0.25); flex-shrink: 0;">
                <i class="fa-solid ${isTeacher ? 'fa-chalkboard-user' : 'fa-user-graduate'}"></i>
            </div>
            <div style="flex: 1; min-width: 220px;">
                <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                    <h2 style="margin: 0; color: #fff; font-size: 1.5rem; font-family: 'Tajawal', sans-serif;">${escapeHtml(data.name)}</h2>
                    <span style="font-size: 0.8rem; background: ${isTeacher ? 'rgba(255, 165, 2, 0.2)' : 'rgba(0, 229, 255, 0.2)'}; color: ${isTeacher ? '#ffa502' : '#00e5ff'}; padding: 3px 10px; border-radius: 12px; font-weight: bold; border: 1px solid ${isTeacher ? 'rgba(255, 165, 2, 0.4)' : 'rgba(0, 229, 255, 0.4)'};">
                        ${isTeacher ? '👨‍🏫 حساب مدرس' : '🎓 حساب طالب'}
                    </span>
                    ${isOnline ? '<span class="admin-online-badge"><span class="admin-online-dot"></span> نشط اليوم</span>' : '<span style="font-size: 0.75rem; color: var(--text-muted); background: rgba(255,255,255,0.05); padding: 3px 8px; border-radius: 10px;">⏳ غير متصل الآن</span>'}
                </div>
                <div style="color: var(--text-muted); font-size: 0.9rem; margin-top: 5px;">
                    <strong>المرحلة:</strong> ${escapeHtml(data.stage || 'غير محدد')} | <strong>الشعبة/المواد:</strong> ${escapeHtml(data.specialty || 'غير محدد')}
                </div>
                <div style="display: flex; gap: 12px; flex-wrap: wrap; margin-top: 8px; font-size: 0.82rem; color: var(--text-muted);">
                    <span><i class="fa-solid fa-mobile-screen text-blue"></i> المنصة: <strong>${escapeHtml(data.platform || (data.isAndroid ? 'تطبيق أندرويد (APK)' : 'متصفح الويب'))}</strong></span>
                    <span><i class="fa-solid fa-right-to-bracket text-success"></i> عدد مرات الدخول: <strong>${Number(data.loginCount) || 1} مرات</strong></span>
                    <span><i class="fa-solid fa-id-badge text-orange"></i> كود المعرف: <code style="font-size: 0.75rem;">${escapeHtml(data.userId || data._docId || 'غير معروف')}</code></span>
                </div>
                <div style="display: flex; gap: 15px; flex-wrap: wrap; margin-top: 5px; font-size: 0.8rem; color: var(--text-muted);">
                    <span><i class="fa-regular fa-calendar-plus"></i> تاريخ الانضمام: ${escapeHtml(formatFullDate(data.firstJoined))}</span>
                    <span><i class="fa-regular fa-clock"></i> آخر جلسة/نشاط: ${escapeHtml(formatFullDate(data.lastLogin || data.lastUpdated))}</span>
                </div>
            </div>
        </div>
    `;

    // Teacher specific info
    if (isTeacher) {
        let linkedStudents = window.adminFetchedUsers.filter(u => u.role !== 'teacher' && u.linkedTeacher === data.teacherCode);
        modalHtml += `
            <div style="background: rgba(255, 165, 2, 0.1); border-right: 4px solid #ffa502; padding: 15px; border-radius: 12px; margin-bottom: 20px;">
                <h3 style="color: #ffa502; margin-top: 0; margin-bottom: 8px;"><i class="fa-solid fa-id-badge"></i> كود المدرس الخاص به</h3>
                <p style="margin: 0; font-size: 1.1rem; font-weight: bold; color: #fff;">
                    الكود: <span style="background: rgba(0,0,0,0.3); padding: 4px 12px; border-radius: 8px; border: 1px dashed #ffa502; color: #ffa502;">${escapeHtml(data.teacherCode || 'لا يوجد')}</span>
                </p>
                <p style="margin: 8px 0 0 0; font-size: 0.88rem; color: var(--text-muted);">الطلاب الذين يدخلون هذا الكود في إعداداتهم يظهرون في قائمة طلاب هذا المدرس.</p>
            </div>

            <div style="margin-bottom: 25px;">
                <h3 style="color: #fff; margin-bottom: 12px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 8px;">
                    <i class="fa-solid fa-users text-blue"></i> الطلاب المرتبطين بهذا المدرس (${linkedStudents.length})
                </h3>
                ${linkedStudents.length > 0 ? `
                    <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px;">
                        ${linkedStudents.map(stu => `
                            <div style="background: rgba(255,255,255,0.04); padding: 10px 14px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.08);">
                                <strong style="color: #00e5ff; display: block;">${escapeHtml(stu.name)}</strong>
                                <small style="color: var(--text-muted);">${escapeHtml(stu.stage)} • ${escapeHtml(stu.specialty)}</small>
                            </div>
                        `).join('')}
                    </div>
                ` : '<p style="color: var(--text-muted);">لم يربط أي طالب حسابه بكود هذا المدرس حتى الآن.</p>'}
            </div>
        `;
    }

    // Student specific info
    if (!isTeacher) {
        if (data.linkedTeacher) {
            modalHtml += `
                <div style="background: rgba(0, 229, 255, 0.08); border-right: 4px solid #00e5ff; padding: 12px 15px; border-radius: 10px; margin-bottom: 20px;">
                    <p style="margin: 0; font-size: 0.92rem; color: #fff;">
                        <i class="fa-solid fa-link text-blue"></i> هذا الطالب مرتبط بالمدرس صاحب الكود: 
                        <strong style="color: #00e5ff; background: rgba(0,0,0,0.3); padding: 2px 8px; border-radius: 6px;">${escapeHtml(data.linkedTeacher)}</strong>
                    </p>
                </div>
            `;
        }

        // Student Dream
        modalHtml += `
            <div style="background: linear-gradient(135deg, rgba(0, 229, 255, 0.12), rgba(0, 184, 204, 0.05)); border: 1px solid rgba(0, 229, 255, 0.3); border-radius: 14px; padding: 16px 20px; margin-bottom: 20px; text-align: center;">
                <span style="font-size: 0.85rem; color: #00e5ff; font-weight: bold; display: block; margin-bottom: 6px;">🌟 حلم الطالب وطموحه المستقبلي 🌟</span>
                <p style="margin: 0; font-size: 1.25rem; font-weight: 800; color: #fff; font-family: 'Tajawal', sans-serif;">
                    ${data.dream && data.dream.trim() ? `« ${escapeHtml(data.dream)} »` : '<span style="color: var(--text-muted); font-size: 0.95rem; font-weight: normal;">لم يقم بكتابة حلمه بعد</span>'}
                </p>
            </div>
        `;

        // Engagement & Gamification Ribbon
        const qDone = (data.quran && data.quran.done) || 0;
        const qGoal = (data.quran && data.quran.goal) || 'غير محدد';
        const qCompleted = data.quran && data.quran.completed;
        
        modalHtml += `
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 10px; margin-bottom: 25px;">
                <div style="background: rgba(255,255,255,0.03); padding: 12px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.08); text-align: center;">
                    <i class="fa-solid fa-bolt" style="color: #00e5ff; font-size: 1.2rem; margin-bottom: 4px;"></i>
                    <div style="font-size: 0.78rem; color: var(--text-muted);">نقاط XP</div>
                    <strong style="font-size: 1.1rem; color: #00e5ff;">${data.xp || 0}</strong>
                </div>
                <div style="background: rgba(255,255,255,0.03); padding: 12px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.08); text-align: center;">
                    <i class="fa-solid fa-fire" style="color: #ff4757; font-size: 1.2rem; margin-bottom: 4px;"></i>
                    <div style="font-size: 0.78rem; color: var(--text-muted);">أيام الحماسة</div>
                    <strong style="font-size: 1.1rem; color: #ff4757;">${data.streak || 0} يوم</strong>
                    <div style="font-size: 0.78rem; color: var(--text-muted);">${data.streakShields || 0} دروع حماية</div>
                </div>
                <div style="background: rgba(255,255,255,0.03); padding: 12px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.08); text-align: center;">
                    <i class="fa-solid fa-stopwatch" style="color: #ffa502; font-size: 1.2rem; margin-bottom: 4px;"></i>
                    <div style="font-size: 0.78rem; color: var(--text-muted);">جلسات بومودورو</div>
                    <strong style="font-size: 1.1rem; color: #ffa502;">${data.pomoCount || 0} جلسة</strong>
                </div>
                <div style="background: rgba(255,255,255,0.03); padding: 12px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.08); text-align: center;">
                    <i class="fa-solid fa-book-quran" style="color: #2ed573; font-size: 1.2rem; margin-bottom: 4px;"></i>
                    <div style="font-size: 0.78rem; color: var(--text-muted);">ورد القرآن</div>
                    <strong style="font-size: 0.95rem; color: #2ed573;">${qDone} صفحة</strong>
                    <div style="font-size: 0.78rem; color: ${qCompleted ? '#2ed573' : 'var(--text-muted)'};">${qCompleted ? '✅ تم إتمام الورد' : 'الهدف: ' + escapeHtml(qGoal)}</div>
                </div>
                <div style="background: rgba(255,255,255,0.03); padding: 12px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.08); text-align: center;">
                    <i class="fa-solid fa-award" style="color: #c084fc; font-size: 1.2rem; margin-bottom: 4px;"></i>
                    <div style="font-size: 0.78rem; color: var(--text-muted);">الأوسمة المحققة</div>
                    <strong style="font-size: 1.1rem; color: #c084fc;">${data.badgesCount || 0} أوسمة</strong>
                </div>
                <div style="background: rgba(255,255,255,0.03); padding: 12px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.08); text-align: center;">
                    <i class="fa-solid fa-brain" style="color: #00e5ff; font-size: 1.2rem; margin-bottom: 4px;"></i>
                    <div style="font-size: 0.78rem; color: var(--text-muted);">الذكاء الاصطناعي</div>
                    <strong style="font-size: 0.85rem; color: ${data.hasAiKey ? '#2ed573' : 'var(--text-muted)'};">
                        ${data.hasAiKey ? '✅ مفعل API' : '❌ بدون مفتاح'}
                    </strong>
                </div>
            </div>
        `;
    }

    // Detailed Study Tasks
    const tasksList = data.tasks || [];
    const tasksPending = tasksList.filter(t => !t.completed);
    const tasksDone = tasksList.filter(t => t.completed);
    
    modalHtml += `
        <div style="margin-bottom: 25px;">
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 8px; margin-bottom: 12px;">
                <h3 style="margin: 0; color: #fff; display: flex; align-items: center; gap: 8px;">
                    <i class="fa-solid fa-list-check text-success"></i> مهام المذاكرة (To-Do)
                </h3>
                <span style="font-size: 0.85rem; color: var(--text-muted);">
                    ${tasksDone.length} مكتملة • ${tasksPending.length} متبقية (إجمالي: ${tasksList.length})
                </span>
            </div>
            
            ${tasksList.length > 0 ? `
                <div style="max-height: 280px; overflow-y: auto; padding-right: 5px;">
                    ${tasksList.map(t => {
                        const subName = getSubjectName(t.subjectId);
                        return `
                            <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; background: rgba(255,255,255,0.03); border-radius: 10px; margin-bottom: 8px; border: 1px solid rgba(255,255,255,0.06);">
                                <div style="display: flex; align-items: center; gap: 10px;">
                                    <span style="font-size: 1.1rem;">${t.completed ? '✅' : '⏳'}</span>
                                    <div>
                                        <strong style="color: ${t.completed ? 'var(--text-muted)' : '#fff'}; text-decoration: ${t.completed ? 'line-through' : 'none'}; font-size: 0.95rem;">${escapeHtml(t.desc)}</strong>
                                        <div style="font-size: 0.78rem; color: var(--text-muted); margin-top: 2px;">
                                            <span style="background: rgba(0, 229, 255, 0.15); color: #00e5ff; padding: 1px 6px; border-radius: 4px;">${escapeHtml(subName)}</span>
                                            ${t.date ? ` • ميعاد التسليم: ${escapeHtml(formatDisplayDateArabic(t.date))}` : ''}
                                        </div>
                                    </div>
                                </div>
                                <span style="font-size: 0.75rem; padding: 2px 8px; border-radius: 6px; font-weight: bold; background: ${t.completed ? 'rgba(46, 213, 115, 0.15)' : 'rgba(255, 165, 2, 0.15)'}; color: ${t.completed ? '#2ed573' : '#ffa502'};">
                                    ${t.completed ? 'تمت' : 'قيد التنفيذ'}
                                </span>
                            </div>
                        `;
                    }).join('')}
                </div>
            ` : '<p style="color: var(--text-muted); font-size: 0.9rem;">لم يقم بإضافة أي مهام للمذاكرة حتى الآن.</p>'}
        </div>
    `;

    // Subjects and Presets
    const subjectsList = data.subjects || [];
    modalHtml += `
        <div style="margin-bottom: 25px;">
            <h3 style="color: #fff; margin-bottom: 12px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 8px;">
                <i class="fa-solid fa-book-open text-blue"></i> المواد الدراسية المسجلة (${subjectsList.length})
            </h3>
            ${subjectsList.length > 0 ? `
                <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                    ${subjectsList.map(s => {
                        const safeSColor = escapeHtml(s.color || '#00e5ff').replace(/[;"'<>]/g, '');
                        return `
                        <div style="background: rgba(255,255,255,0.04); border: 1.5px solid ${safeSColor}; padding: 6px 14px; border-radius: 20px; font-size: 0.88rem; font-weight: bold; color: #fff; display: flex; align-items: center; gap: 6px;">
                            <span style="width: 10px; height: 10px; border-radius: 50%; background: ${safeSColor}; display: inline-block;"></span>
                            ${escapeHtml(s.name)}
                        </div>`;
                    }).join('')}
                </div>
            ` : '<p style="color: var(--text-muted); font-size: 0.9rem;">لم يقم بإضافة أي مواد.</p>'}
        </div>
    `;

    // Weekly Classes Schedule
    const classesList = data.classes || [];
    modalHtml += `
        <div style="margin-bottom: 25px;">
            <h3 style="color: #fff; margin-bottom: 12px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 8px;">
                <i class="fa-solid fa-calendar-week text-orange"></i> جدول الحصص والدروس الأسبوعي (${classesList.length})
            </h3>
            ${classesList.length > 0 ? `
                <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px;">
                    ${classesList.map(c => {
                        const subName = getSubjectName(c.subjectId);
                        const dayNames = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
                        const dayName = dayNames[parseInt(c.day)] || 'يوم';
                        return `
                            <div style="background: rgba(255,255,255,0.03); padding: 10px 14px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.08);">
                                <div style="display: flex; justify-content: space-between; align-items: center;">
                                    <strong style="color: #ffa502;">${escapeHtml(dayName)}</strong>
                                    <span style="font-size: 0.8rem; background: rgba(0, 229, 255, 0.15); color: #00e5ff; padding: 2px 8px; border-radius: 6px;">${escapeHtml(subName)}</span>
                                </div>
                                <div style="font-size: 0.82rem; color: var(--text-muted); margin-top: 5px;">
                                    <i class="fa-regular fa-clock"></i> الساعة: <strong>${escapeHtml(c.time || 'غير محدد')}</strong>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            ` : '<p style="color: var(--text-muted); font-size: 0.9rem;">لم يقم بإضافة جدول حصص بعد.</p>'}
        </div>
    `;

    // Exams Tracker
    const examsList = data.exams || [];
    modalHtml += `
        <div style="margin-bottom: 25px;">
            <h3 style="color: #fff; margin-bottom: 12px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 8px;">
                <i class="fa-solid fa-bullseye" style="color: #ff4757;"></i> مواعيد الامتحانات (${examsList.length})
            </h3>
            ${examsList.length > 0 ? `
                <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px;">
                    ${examsList.map(ex => {
                        const subName = getSubjectName(ex.subjectId);
                        return `
                            <div style="background: rgba(255,255,255,0.03); padding: 10px 14px; border-radius: 10px; border: 1px solid rgba(255, 71, 87, 0.25);">
                                <strong style="color: #fff; display: block;">${escapeHtml(ex.title)}</strong>
                                <div style="font-size: 0.8rem; color: #ff4757; margin-top: 4px;">
                                    <i class="fa-regular fa-calendar-check"></i> ${escapeHtml(formatDisplayDateArabic(ex.date))}
                                </div>
                                <span style="font-size: 0.75rem; background: rgba(0, 229, 255, 0.15); color: #00e5ff; padding: 1px 6px; border-radius: 4px; display: inline-block; margin-top: 5px;">${escapeHtml(subName)}</span>
                            </div>
                        `;
                    }).join('')}
                </div>
            ` : '<p style="color: var(--text-muted); font-size: 0.9rem;">لا توجد امتحانات مسجلة.</p>'}
        </div>
    `;

    // Flashcards & Backlog
    const flashcardsList = data.flashcards || [];
    const backlogsList = data.backlogs || [];
    modalHtml += `
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 20px; margin-bottom: 25px;">
            <!-- Flashcards -->
            <div>
                <h3 style="color: #fff; margin-bottom: 12px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 8px;">
                    <i class="fa-solid fa-layer-group text-blue"></i> كروت الاستذكار (${flashcardsList.length})
                </h3>
                ${flashcardsList.length > 0 ? `
                    <div style="max-height: 180px; overflow-y: auto;">
                        ${flashcardsList.map(fc => `
                            <div style="background: rgba(255,255,255,0.03); padding: 8px 12px; border-radius: 8px; margin-bottom: 6px; font-size: 0.85rem; border: 1px solid rgba(255,255,255,0.06);">
                                <strong style="color: #00e5ff;">س: ${escapeHtml(fc.q)}</strong>
                                <div style="color: var(--text-muted); margin-top: 2px;">ج: ${escapeHtml(fc.a)}</div>
                            </div>
                        `).join('')}
                    </div>
                ` : '<p style="color: var(--text-muted); font-size: 0.88rem;">لم ينشئ أي كروت استذكار.</p>'}
            </div>

            <!-- Backlogs -->
            <div>
                <h3 style="color: #fff; margin-bottom: 12px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 8px;">
                    <i class="fa-solid fa-hourglass-half text-orange"></i> التراكمات (${backlogsList.length})
                </h3>
                ${backlogsList.length > 0 ? `
                    <div style="max-height: 180px; overflow-y: auto;">
                        ${backlogsList.map(b => `
                            <div style="background: rgba(255,255,255,0.03); padding: 8px 12px; border-radius: 8px; margin-bottom: 6px; font-size: 0.85rem; border: 1px solid rgba(255,255,255,0.06);">
                                <strong style="color: #ffa502;">${escapeHtml(b.title || b.subject)}</strong>
                                <div style="color: var(--text-muted); font-size: 0.78rem;">مادة: ${escapeHtml(getSubjectName(b.subjectId))} • ذاكر: ${Number(b.studyMinutes) || 0} دقيقة</div>
                            </div>
                        `).join('')}
                    </div>
                ` : '<p style="color: var(--text-muted); font-size: 0.88rem;">لا توجد تراكمات مسجلة.</p>'}
            </div>
        </div>
    `;

    // Live Activity & Session Log Timeline
    const logsList = data.usageLogs || [];
    modalHtml += `
        <div>
            <h3 style="color: #fff; margin-bottom: 12px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 8px;">
                <i class="fa-solid fa-clock-rotate-left text-blue"></i> سجل الجلسات والنشاطات اللحظية (${logsList.length})
            </h3>
            ${logsList.length > 0 ? `
                <div style="max-height: 250px; overflow-y: auto; padding-right: 15px; margin-right: 5px;">
                    ${logsList.slice().reverse().map(log => `
                        <div class="admin-timeline-item">
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2px;">
                                <strong style="color: #fff; font-size: 0.9rem;">${escapeHtml(log.action)}</strong>
                                <small style="color: var(--text-muted); font-size: 0.76rem;">${escapeHtml(log.time)}</small>
                            </div>
                            ${log.duration ? `<div style="font-size: 0.8rem; color: #00e5ff;">${escapeHtml(log.duration)}</div>` : ''}
                        </div>
                    `).join('')}
                </div>
            ` : '<p style="color: var(--text-muted); font-size: 0.88rem;">لم تسجل له أي نشاطات بعد.</p>'}
        </div>
    `;

    const modalBody = document.getElementById('admin-modal-body');
    if (modalBody) {
        modalBody.innerHTML = modalHtml;
    }
    
    openModal('admin-user-modal');
};

// --- Welcome Quotes Logic ---
const welcomeQuotes = [
    "﴿ وَأَن لَّيْسَ لِلْإِنسَانِ إِلَّا مَا سَعَىٰ ﴾",
    "قال رسول الله ﷺ: «مَن سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا، سَهَّلَ اللَّهُ له به طَرِيقًا إلى الجَنَّةِ»",
    "المذاكرة زي الدواء، طعمها مر بس بتعالج الجهل! قوم ذاكر يا بطل 😂",
    "كل قطرة تعب دلوقتي، هتوفر عليك دموع ندم يوم النتيجة.. هانت!",
    "النجاح مش بييجي للناس اللي بتستنى، بييجي للناس اللي بتعافر 🚀",
    "التعب بيزول ويفضل الأثر والنجاح.. متستسلمش أبداً!",
    "«العلم يبني بيوتاً لا عماد لها.. والجهل يهدم بيت العز والكرم»",
    "قوم ذاكر عشان تفرح أهلك، هما مستنيين يشوفوك في أحسن مكان ❤️",
    "الفرق بين الحلم والواقع هو (العمل).. اقفل السوشيال ميديا وابدأ!",
    "مش مهم بدأت متأخر، المهم إنك تبدأ وماتقفش 🐢💪"
];

window.runStartupUiBoot = function() {
    if (window._startupUiBootDone) return;
    window._startupUiBootDone = true;

    const role = localStorage.getItem('study_role') || 'student';
    if (role === 'teacher') {
        let navTeacher = document.getElementById('nav-teacher');
        if (navTeacher) navTeacher.style.display = 'flex';
        const activeCode = (typeof window.ensureTeacherCode === 'function') ? window.ensureTeacherCode() : (localStorage.getItem('study_teacher_code') || 'T-2026');
        let displayCode = document.getElementById('display-teacher-code');
        if (displayCode) displayCode.innerText = activeCode;
        if (typeof filterTeacherLibrary === 'function') filterTeacherLibrary();
        const overlayEl = document.getElementById('welcome-quote-overlay');
        if (overlayEl) overlayEl.style.display = 'none';
    } else {
        const onboard = document.getElementById('onboarding-modal');
        const onboardHidden = !onboard || onboard.style.display === 'none' || !onboard.style.display;
        const examPendingOrActive = !!(
            window._pendingExamCode ||
            window._examLaunchActive ||
            sessionStorage.getItem('study_pending_exam_code') ||
            sessionStorage.getItem('study_skip_intro_overlays_for_exam') === '1' ||
            new URLSearchParams(window.location.search).get('exam') ||
            (document.getElementById('student-online-exam-modal') && document.getElementById('student-online-exam-modal').style.display !== 'none')
        );
        if (examPendingOrActive) {
            const overlayEl = document.getElementById('welcome-quote-overlay');
            if (overlayEl) overlayEl.style.display = 'none';
        } else if (onboardHidden) {
            const guideSeen = localStorage.getItem('study_quick_guide_seen') === 'true';
            if (!guideSeen) {
                sessionStorage.setItem('study_guide_blocking_quote', '1');
                if (typeof window.openAppGuideModal === 'function') {
                    window.openAppGuideModal();
                } else {
                    const gModal = document.getElementById('app-guide-modal');
                    if (gModal) gModal.style.display = 'flex';
                }
            } else {
                const randomQuote = welcomeQuotes[Math.floor(Math.random() * welcomeQuotes.length)];
                const quoteEl = document.getElementById('quote-text');
                const overlayEl = document.getElementById('welcome-quote-overlay');
                if (quoteEl && overlayEl) {
                    quoteEl.innerText = randomQuote;
                    overlayEl.style.display = 'flex';
                }
            }
        }
    }

    // Exclusive accordion fallback for WebViews without native <details name="..."> support
    if (!('name' in HTMLDetailsElement.prototype)) {
        document.querySelectorAll('.challenges-accordion-item[name]').forEach(det => {
            det.addEventListener('toggle', () => {
                if (det.open) {
                    const grp = det.getAttribute('name');
                    document.querySelectorAll(`.challenges-accordion-item[name="${grp}"]`).forEach(other => {
                        if (other !== det) other.open = false;
                    });
                }
            });
        });
    }

    if (typeof window.renderSavedNotebooksList === 'function') window.renderSavedNotebooksList();
    if (typeof window.updateStatisticsPageUI === 'function') window.updateStatisticsPageUI();
    if (typeof window.updateDashboardStartHero === 'function') window.updateDashboardStartHero();
    if (typeof window.updateFirstExperienceGating === 'function') window.updateFirstExperienceGating();
    if (typeof window.syncInstallBannersVisibility === 'function') {
        window.syncInstallBannersVisibility();
    }
};

window.addEventListener('DOMContentLoaded', window.runStartupUiBoot);
window.addEventListener('load', window.runStartupUiBoot);

// ====== ??? ???? ????? ??????? ======
let deferredPrompt;
const installBanner = document.getElementById('install-banner');
const installBtn = document.getElementById('install-btn');
const closeInstallBtn = document.getElementById('close-install-btn');

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (typeof window.syncInstallBannersVisibility === 'function') {
        window.syncInstallBannersVisibility();
    } else if (localStorage.getItem('pwa_banner_dismissed') === 'true' || localStorage.getItem('study_apk_banner_dismissed')) {
        if (installBanner) installBanner.style.display = 'none';
    } else if (installBanner) {
        installBanner.style.display = 'block';
    }
});

if (installBtn) {
    installBtn.addEventListener('click', async () => {
        installBanner.style.display = 'none';
        if (deferredPrompt) {
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            console.log('User response to the install prompt: ', outcome);
            deferredPrompt = null;
        }
    });
}

if (closeInstallBtn) {
    closeInstallBtn.addEventListener('click', () => {
        if (installBanner) installBanner.style.display = 'none';
        localStorage.setItem('pwa_banner_dismissed', 'true');
        localStorage.setItem('study_apk_banner_dismissed', 'true');
    });
}

// ====== Teacher Library (Official MOE, EKB, Nagwa & Khan Academy Curated Sources) ======
const LIBRARY_STAGE_LABELS = {
    all: 'جميع المراحل الدراسية',
    'ابتدائي': 'المرحلة الابتدائية',
    'إعدادي': 'المرحلة الإعدادية',
    'ثانوي': 'المرحلة الثانوية'
};
const LIBRARY_SUBJECT_LABELS = {
    all: 'مناهج ومصادر شاملة',
    'عربي': 'اللغة العربية',
    'رياضيات': 'الرياضيات',
    'علوم': 'العلوم والفيزياء والكيمياء',
    'لغات': 'اللغات الأجنبية'
};

const teacherLibraryData = [
    // اللغة العربية
    { title: "بنك المعرفة المصري — مصادر اللغة العربية للمرحلة الابتدائية", stage: "ابتدائي", subject: "عربي", type: "pdf", url: "https://study.ekb.eg/", category: "اللغة العربية والنحو والأدب" },
    { title: "منصة نجوى — دروس وتدريبات اللغة العربية للمرحلة الإعدادية", stage: "إعدادي", subject: "عربي", type: "exam", url: "https://www.nagwa.com/ar/eg/", category: "اللغة العربية والنحو والأدب" },
    { title: "مكتبة الوزارة — النحو والأدب والبلاغة للمرحلة الثانوية", stage: "ثانوي", subject: "عربي", type: "pdf", url: "https://ellibrary.moe.gov.eg/", category: "اللغة العربية والنحو والأدب" },
    { title: "منصة حصص مصر — مراجعات اللغة العربية المعتمدة", stage: "ثانوي", subject: "عربي", type: "exam", url: "https://www.hesas.eg/", category: "اللغة العربية والنحو والأدب" },

    // الرياضيات
    { title: "أكاديمية خان العربية — أساسيات الحساب والكسور والهندسة", stage: "ابتدائي", subject: "رياضيات", type: "exam", url: "https://ar.khanacademy.org/math", category: "الرياضيات والجبر والهندسة" },
    { title: "منصة نجوى — الجبر والهندسة للمرحلة الإعدادية (المنهج المصري)", stage: "إعدادي", subject: "رياضيات", type: "exam", url: "https://www.nagwa.com/ar/eg/courses/", category: "الرياضيات والجبر والهندسة" },
    { title: "بنك المعرفة المصري EKB — الرياضيات البحتة والتطبيقية للثانوية", stage: "ثانوي", subject: "رياضيات", type: "pdf", url: "https://www.ekb.eg/", category: "الرياضيات والجبر والهندسة" },
    { title: "الكتب التفاعلية للرياضيات — بوابة المناهج بوزارة التربية والتعليم", stage: "ثانوي", subject: "رياضيات", type: "pdf", url: "https://moe.gov.eg/ar/elearningedubook/", category: "الرياضيات والجبر والهندسة" },

    // العلوم / الفيزياء / الكيمياء / الأحياء
    { title: "منصة المذاكرة الرقمية EKB — مادة العلوم للمرحلة الابتدائية", stage: "ابتدائي", subject: "علوم", type: "pdf", url: "https://study.ekb.eg/", category: "العلوم والفيزياء والكيمياء والأحياء" },
    { title: "منصة نجوى — شرح وتجارب العلوم للمرحلة الإعدادية", stage: "إعدادي", subject: "علوم", type: "exam", url: "https://www.nagwa.com/ar/eg/", category: "العلوم والفيزياء والكيمياء والأحياء" },
    { title: "أكاديمية خان العربية — الفيزياء والكيمياء والأحياء التفاعلية", stage: "ثانوي", subject: "علوم", type: "exam", url: "https://ar.khanacademy.org/science", category: "العلوم والفيزياء والكيمياء والأحياء" },
    { title: "منصة البث المباشر للوزارة — مراجعات الفيزياء والكيمياء للثانوية", stage: "ثانوي", subject: "علوم", type: "exam", url: "https://stream.moe.gov.eg/", category: "العلوم والفيزياء والكيمياء والأحياء" },

    // اللغات الأجنبية
    { title: "المجلس الثقافي البريطاني — تعلم الإنجليزية للطلاب الصغار", stage: "ابتدائي", subject: "لغات", type: "exam", url: "https://learnenglishkids.britishcouncil.org/ar", category: "اللغات الأجنبية والإنجليزية" },
    { title: "المجلس الثقافي البريطاني — القواعد والاستماع للمرحلة الإعدادية", stage: "إعدادي", subject: "لغات", type: "exam", url: "https://learnenglishteens.britishcouncil.org/", category: "اللغات الأجنبية والإنجليزية" },
    { title: "بنك المعرفة المصري — مصادر اللغات الأجنبية للثانوية العامة", stage: "ثانوي", subject: "لغات", type: "pdf", url: "https://www.ekb.eg/", category: "اللغات الأجنبية والإنجليزية" },
    { title: "قاموس ومعجم أكسفورد التعليمي — نطق وتدريبات المفردات", stage: "all", subject: "لغات", type: "exam", url: "https://www.oxfordlearnersdictionaries.com/", category: "اللغات الأجنبية والإنجليزية" },

    // بوابات الوزارة الرسمية الشاملة
    { title: "مكتبة وزارة التربية والتعليم الإلكترونية (الكتب والتقييمات)", stage: "all", subject: "all", type: "pdf", url: "https://ellibrary.moe.gov.eg/", category: "البوابات الرسمية لوزارة التربية والتعليم" },
    { title: "بوابة الكتب الدراسية والأدلة — وزارة التربية والتعليم المصرية", stage: "all", subject: "all", type: "pdf", url: "https://moe.gov.eg/ar/elearningedubook/", category: "البوابات الرسمية لوزارة التربية والتعليم" },
    { title: "بوابة بنك المعرفة المصري الشاملة لجميع الصفوف", stage: "all", subject: "all", type: "pdf", url: "https://www.ekb.eg/", category: "البوابات الرسمية لوزارة التربية والتعليم" }
];

window.filterTeacherLibrary = () => {
    const sVal = document.getElementById('teacher-stage-filter')?.value || 'all';
    const subVal = document.getElementById('teacher-subject-filter')?.value || 'all';
    const grid = document.getElementById('teacher-library-grid');
    if (!grid) return;
    
    grid.innerHTML = '';
    const filtered = teacherLibraryData.filter(item => {
        const stageMatch = (sVal === 'all') || (item.stage === sVal) || (item.stage === 'all');
        const subjectMatch = (subVal === 'all') || (item.subject === subVal);
        return stageMatch && subjectMatch;
    });
    
    if (filtered.length === 0) {
        grid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 24px;">لا توجد مصادر مطابقة للفلتر المحدد حالياً.</p>'; 
        return;
    }

    const grouped = {};
    filtered.forEach(item => {
        const cat = item.category || "مصادر تعليمية";
        if (!grouped[cat]) grouped[cat] = [];
        grouped[cat].push(item);
    });

    for (const [category, items] of Object.entries(grouped)) {
        grid.innerHTML += `<div style="grid-column: 1/-1; border-bottom: 2px solid var(--primary-color); padding-bottom: 5px; margin-top: 20px; margin-bottom: 10px;">
            <h3 style="color: var(--primary-color);"><i class="fa-solid fa-layer-group"></i> ${escapeHtml(category)}</h3>
        </div>`;
        
        items.forEach(item => {
            const icon = item.type === 'pdf' ? 'fa-file-pdf' : 'fa-arrow-up-right-from-square';
            const stageLabel = LIBRARY_STAGE_LABELS[item.stage] || item.stage;
            const subjLabel = LIBRARY_SUBJECT_LABELS[item.subject] || item.subject;
            grid.innerHTML += `
            <div class="card">
                <h4 style="color:var(--primary-color); margin-bottom:10px;"><i class="fa-solid ${icon}"></i> ${escapeHtml(item.title)}</h4>
                <p style="color:var(--text-muted); font-size:0.9rem; margin-bottom:15px;">${escapeHtml(stageLabel)} • ${escapeHtml(subjLabel)}</p>
                <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline" style="display:block; text-align:center; text-decoration:none;"><i class="fa-solid fa-up-right-from-square"></i> فتح المصدر الرسمي</a>
            </div>`;
        });
    }
};

// PDF Upload Handler for AI
window.handlePdfUpload = async (e) => {
    const file = e.target.files[0];
    if(!file) return;
    const statusEl = document.getElementById('pdf-upload-status');
    const inputEl = document.getElementById('ai-input');
    
    statusEl.innerText = 'جاري قراءة الملف...';
    
    try {
        const arrayBuffer = await file.arrayBuffer();
        if (!window.pdfjsLib) {
            statusEl.innerText = 'مكتبة PDF غير متوفرة. تأكد من اتصال الإنترنت.';
            return;
        }
        
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js';
        const pdf = await window.pdfjsLib.getDocument({data: arrayBuffer}).promise;
        
        let fullText = '';
        const maxPages = Math.min(pdf.numPages, 10); // Limit to 10 pages to avoid token explosion
        for(let i = 1; i <= maxPages; i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();
            const strings = content.items.map(item => item.str);
            fullText += strings.join(' ') + '\n';
        }
        
        statusEl.innerText = 'تم رفع الملف بنجاح! اضغط إرسال للتلخيص.';
        inputEl.value = "لخص هذا النص وأخرج منه أهم الأسئلة:\n\n" + fullText;
        
    } catch (err) {
        statusEl.innerText = 'حدث خطأ أثناء قراءة الملف.';
        console.error(err);
    }
};

// --- Logout / Switch Account Logic ---
window.logoutAccount = async () => {
    if (confirm('هل أنت متأكد من تبديل الحساب؟ ستبقى موادك وملاحظاتك وسجلاتك محفوظة على هذا الجهاز مع إنهاء جلسة الحساب والإدارة الحالية.')) {
        const accountSessionKeys = [
            'study_username',
            'study_userid',
            'study_role',
            'study_stage',
            'study_specialty',
            'study_teacher_code',
            'study_teacher_centers',
            'study_my_teacher_code',
            'study_app_version',
            'study_admin_owner_userid',
            'study_admin_owner_email',
            'study_needs_first_tour',
            'study_quick_guide_seen',
            'study_teacher_guide_seen',
            'study_teacher_v21_update_announced',
            'study_pending_exam_code'
        ];
        try {
            accountSessionKeys.forEach(k => localStorage.removeItem(k));
            sessionStorage.clear();
        } catch (e) {}
        if (document.body) {
            document.body.setAttribute('data-app-role', 'student');
        }
        if (typeof window.syncAdminUiAccess === 'function') {
            window.syncAdminUiAccess();
        }
        if (auth) {
            try {
                await Promise.race([
                    auth.signOut().catch(() => {}),
                    new Promise(r => setTimeout(r, 1500))
                ]);
            } catch (e) {}
        }
        location.hash = '';
        location.reload();
    }
};
// --- Premium Mobile UX Navigation ---
window.toggleSidebar = () => {
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    sidebar.classList.toggle('open');
    
    if (sidebar.classList.contains('open')) {
        overlay.style.display = 'block';
    if (typeof window.syncInstallBannersVisibility === 'function') window.syncInstallBannersVisibility();
    } else {
        overlay.style.display = 'none';
    }
};

document.addEventListener('DOMContentLoaded', () => {
    setupVoiceRecognition();
    // Sync username to mobile header and sidebar
    if (studyUsername) {
        const mName = document.getElementById('mobile-welcome-name');
        if (mName) mName.innerText = studyUsername;
        const sName = document.getElementById('sidebar-user-name');
        if (sName) sName.innerText = studyUsername;
    }
    const sStage = document.getElementById('sidebar-user-stage');
    if (sStage) {
        const stage = localStorage.getItem('study_stage') || '';
        const specialty = localStorage.getItem('study_specialty') || '';
        sStage.innerText = [stage, specialty].filter(Boolean).join(' - ') || 'طالب';
    }

    // Mobile Bottom Nav Logic
    const bottomNavItems = document.querySelectorAll('.mobile-bottom-nav .nav-item[data-page]');
    const allPages = document.querySelectorAll('.page');
    
    bottomNavItems.forEach(item => {
        item.addEventListener('click', () => {
            // Remove active from all nav items
            document.querySelectorAll('.nav-links li, .mobile-bottom-nav .nav-item').forEach(n => n.classList.remove('active'));
            
            // Add active to clicked item and corresponding sidebar item
            item.classList.add('active');
            const pageId = item.getAttribute('data-page');
            const sideItem = document.querySelector(`.nav-links li[data-page="${pageId}"]`);
            if (sideItem) sideItem.classList.add('active');
            
            // Show page
            allPages.forEach(p => p.classList.remove('active-page'));
            const t = document.getElementById(pageId);
            if(t) t.classList.add('active-page');
        });
    });

    // Make sidebar links update bottom nav too
    const sideNavItems = document.querySelectorAll('.nav-links li[data-page]');
    sideNavItems.forEach(item => {
        item.addEventListener('click', () => {
            document.querySelectorAll('.mobile-bottom-nav .nav-item').forEach(n => n.classList.remove('active'));
            const pageId = item.getAttribute('data-page');
            const botItem = document.querySelector(`.mobile-bottom-nav .nav-item[data-page="${pageId}"]`);
            if (botItem) botItem.classList.add('active');
            
            // Auto close sidebar on mobile after clicking
            if (window.innerWidth <= 768) {
                toggleSidebar();
            }
        });
    });
});

// --- Voice Recognition Logic ---
function setupVoiceRecognition() {
    const micBtn = document.getElementById('mic-btn');
    const aiInput = document.getElementById('ai-lesson-text');
    if (!micBtn || !aiInput) return;
    if (micBtn._voiceSetupDone) return;
    micBtn._voiceSetupDone = true;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
        micBtn.style.display = 'none';
        return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'ar-EG'; 
    recognition.interimResults = true; 
    recognition.maxAlternatives = 1;
    recognition.continuous = true; 

    let isRecording = false;
    let isIntentionallyStopped = true;
    let finalTranscript = '';

    micBtn.addEventListener('click', () => {
        if (isRecording) {
            isIntentionallyStopped = true;
            recognition.stop();
            return;
        }
        
        isIntentionallyStopped = false;
        finalTranscript = aiInput.value;
        if(finalTranscript && !finalTranscript.endsWith(' ')) finalTranscript += ' ';
        try { recognition.start(); } catch(e) {}
    });

    recognition.onstart = () => {
        isRecording = true;
        micBtn.classList.add('recording');
        micBtn.innerHTML = '<i class="fa-solid fa-microphone-lines fa-fade"></i>';
        micBtn.style.backgroundColor = 'var(--danger)';
        micBtn.style.boxShadow = '0 0 15px rgba(239, 35, 60, 0.8)';
    };

    recognition.onresult = (event) => {
        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
                finalTranscript += event.results[i][0].transcript + ' ';
            } else {
                interimTranscript += event.results[i][0].transcript;
            }
        }
        aiInput.value = finalTranscript + interimTranscript;
        
        // Auto scroll to bottom
        aiInput.scrollTop = aiInput.scrollHeight;
    };

    recognition.onerror = (event) => {
        if(event.error === 'not-allowed') {
            isIntentionallyStopped = true;
            alert('الرجاء إعطاء صلاحية استخدام الميكروفون.');
        }
    };

    recognition.onend = () => {
        if (!isIntentionallyStopped) {
            // Keep listening seamlessly
            setTimeout(() => {
                try { recognition.start(); } catch(e) {}
            }, 50);
            return;
        }
        isRecording = false;
        micBtn.classList.remove('recording');
        micBtn.innerHTML = '<i class="fa-solid fa-microphone"></i>';
        micBtn.style.backgroundColor = '';
        micBtn.style.boxShadow = '';
    };
}
// --- Audio Upload Logic ---
window.summarizeAudio = async () => {
    const fileInput = document.getElementById('ai-audio-upload');
    if(fileInput.files.length === 0) return alert('يرجى اختيار ملف صوتي أولاً!');
    
    const file = fileInput.files[0];
    
    // Check size limit to avoid base64 huge payload crashing the browser
    if(file.size > 50 * 1024 * 1024) { // 50MB limit
        return alert('حجم الملف كبير جداً! أقصى حجم مسموح به هو 50 ميجابايت (حوالي ساعة من التسجيل).');
    }
    if(file.size > 15 * 1024 * 1024) {
        // Just a warning
        console.log("الملف كبير، قد يستغرق الرفع وقتاً.");
    }

    document.getElementById('ai-loading').style.display = 'block';
    
    const reader = new FileReader();
    reader.onload = async (e) => {
        const base64Data = e.target.result.split(',')[1];
        let mimeType = file.type || "audio/mp3";
        
        // Some devices don't set mime type correctly or set unsupported ones
        if(!mimeType.startsWith('audio/')) {
            mimeType = 'audio/mp3'; // fallback
        }

                const promptText = `أنت مساعد مذاكرة ذكي للطلاب. هذا تسجيل صوتي لدرس أو محاضرة.
استمع إلى التسجيل بتركيز، ثم قم بتلخيص أهم النقاط التي قالها المدرس بشكل منظم ومرتب في نقاط.
وإذا أمكن، استخرج شفرات حفظ أو طرق سهلة لتذكر المعلومات التي ذكرها.
ملاحظة: إذا كان التسجيل غير واضح، اشرح ما تمكنت من فهمه فقط.`;
        
        const parts = [{ text: promptText }, { inlineData: { mimeType: mimeType, data: base64Data } }];
        const res = await callGeminiAPI(parts, { useAssistantPrompt: true });
        if(res) processAIOutput(res);
        else document.getElementById('ai-loading').style.display = 'none';
    };
    
    reader.onerror = () => {
        alert("حدث خطأ أثناء قراءة الملف الصوتي.");
        document.getElementById('ai-loading').style.display = 'none';
    };
    
    reader.readAsDataURL(file);
};
// --- Teacher Dashboard: Load Students from Firebase ---
window.loadTeacherStudents = async () => {
    let tCode = localStorage.getItem('study_teacher_code');
    let role = localStorage.getItem('study_role');
    
    if (role !== 'teacher' || !tCode) return;
    
    const listElement = document.getElementById('teacher-students-list');
    const countElement = document.getElementById('teacher-students-count');
    
    if (!listElement) return;
    
    listElement.innerHTML = '<li class="list-item" style="justify-content:center; color:var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> جاري جلب الطلاب...</li>';
    
    try {
        if (!db) throw new Error("Database not connected");
        if (typeof ensureFirebaseAuth === 'function') await ensureFirebaseAuth();
        const snapshot = await db.collection('teachers').doc(tCode).collection('students').orderBy('joinedAt', 'desc').get();
        
        if (snapshot.empty) {
            listElement.innerHTML = '<li class="list-item" style="justify-content:center; color:var(--text-muted);">لسه مفيش طلاب. ابعت كودك للطلاب</li>';
            if(countElement) countElement.textContent = "0";
            return;
        }
        
        listElement.innerHTML = '';
        let count = 0;
        
        snapshot.forEach(doc => {
            const student = doc.data();
            if (!student || doc.id === '_teacher_meta' || student.isTeacherMeta) return;
            count++;
            const li = document.createElement('li');
            li.className = 'list-item';
            li.style.borderRight = '4px solid var(--primary-color)';
            
                        li.innerHTML = `
                <div class="task-content">
                    <div class="task-text" style="font-weight:bold; font-size:1.1rem;"><i class="fa-solid fa-user-graduate text-primary"></i> ${escapeHtml(student.name)}</div>
                    <div class="task-meta" style="margin-top:5px;">المرحلة: ${escapeHtml(student.stage)} | التخصص: ${escapeHtml(student.spec)}</div>
                </div>
            `;
            listElement.appendChild(li);
        });
        
        if(countElement) countElement.textContent = count;
        
    } catch (error) {
        console.error("Error fetching students: ", error);
        listElement.innerHTML = '<li class="list-item" style="justify-content:center; color:var(--danger);">حدث خطأ أثناء الاتصال بقاعدة البيانات. تأكد من تفعيل Firestore.</li>';
    }
};
// --- AI Providers Settings ---
window.toggleApiInputs = () => {
    const provider = document.getElementById('ai-provider-select').value;
    if(provider === 'gemini') {
        document.getElementById('gemini-input-group').style.display = 'block';
        document.getElementById('groq-input-group').style.display = 'none';
    } else {
        document.getElementById('gemini-input-group').style.display = 'none';
        document.getElementById('groq-input-group').style.display = 'block';
    }
};

window.saveApiKeys = () => {
    const aiProviderEl = document.getElementById('ai-provider-select');
    if(aiProviderEl) aiProvider = aiProviderEl.value;
    
    const geminiEl = document.getElementById('gemini-api-key-input');
    if(geminiEl) geminiApiKey = geminiEl.value.trim();
    
    const groqEl = document.getElementById('groq-api-key-input');
    if(groqEl) groqApiKey = groqEl.value.trim();

    localStorage.setItem('study_ai_provider', aiProvider);
    localStorage.setItem('study_gemini_api', geminiApiKey);
    localStorage.setItem('study_groq_api', groqApiKey);

    if (typeof window.updateAiServerStatusUI === 'function') window.updateAiServerStatusUI();
    alert('تم حفظ إعدادات الذكاء الاصطناعي بنجاح!');
};

window.openApiInstructions = () => {
    const modal = document.getElementById('api-instructions-modal');
    if (modal) {
        modal.style.display = 'flex';
    } else {
        alert('حدث خطأ: لم يتم العثور على نافذة التعليمات.');
    }
};

// ====== My Dream Logic ======
function editDream() {
    document.getElementById('dream-display-container').style.display = 'none';
    document.getElementById('dream-edit-container').style.display = 'flex';
    document.getElementById('dream-input').value = localStorage.getItem('study_dream') || '';
    document.getElementById('dream-input').focus();
}

function saveDream() {
    const val = document.getElementById('dream-input').value.trim();
    if (val) {
        localStorage.setItem('study_dream', val);
        if (window.logUsage) window.logUsage('🌟 تحديث حلم المستقبل', val);
        setTimeout(syncToCloud, 1000);
    } else {
        localStorage.removeItem('study_dream');
    }
    loadDream();
}

function loadDream() {
    const dream = localStorage.getItem('study_dream');
    const displayContainer = document.getElementById('dream-display-container');
    const editContainer = document.getElementById('dream-edit-container');
    const text = document.getElementById('dream-text');
    
    if (displayContainer && editContainer && text) {
        editContainer.style.display = 'none';
        displayContainer.style.display = 'flex';
        if (dream) {
            text.innerHTML = '✨ ' + dream + ' ✨';
            text.style.color = 'var(--primary-color)';
        } else {
            text.innerHTML = 'لم تكتب حلمك بعد..';
            text.style.color = 'var(--text-muted)';
        }
    }
}

document.addEventListener('DOMContentLoaded', loadDream);
window.loadDream = loadDream;
window.editDream = editDream;
window.saveDream = saveDream;


// ====== Test Notification (Mobile Safe) ======
function testNotification() {
    if (!('Notification' in window)) {
        alert('المتصفح ده مش بيدعم الإشعارات');
        return;
    }
    
    if (Notification.permission === 'granted') {
        sendSafeNotification('تجربة! 🔔', 'الإشعارات شغالة تمام! 🎉');
    } else if (Notification.permission === 'denied') {
        alert('يرجى السماح بالإشعارات من إعدادات المتصفح');
    } else {
        Notification.requestPermission().then(p => {
            if (p === 'granted') {
                sendSafeNotification('تجربة! 🔔', 'الإشعارات شغالة تمام! 🎉');
            } else {
                alert('يرجى السماح بالإشعارات من إعدادات المتصفح');
            }
        });
    }
}

function sendSafeNotification(title, body) {
    if (navigator.serviceWorker) {
        navigator.serviceWorker.ready.then(reg => {
            reg.showNotification(title, {
                body: body,
                icon: 'https://cdn-icons-png.flaticon.com/512/3429/3429930.png',
                dir: 'rtl'
            });
        });
    } else {
        try {
            new Notification(title, { body: body, dir: 'rtl' });
        } catch(e) {
            alert(body);
        }
    }
}

// ====== Challenges Logic ======
let flightInterval;

function startIceChallenge() {
    const btn = document.getElementById('ice-btn');
    const timerDisplay = document.getElementById('ice-timer-display');
    const meltFill = document.getElementById('ice-melt-fill');
    const statusText = document.getElementById('ice-status-text');
    const iconStage = document.getElementById('ice-icon-stage');

    if (btn && btn.innerText.includes('ابدأ')) {
        const ICE_TOTAL_SECONDS = 20 * 60;
        let iceEndTime = Date.now() + ICE_TOTAL_SECONDS * 1000;
        btn.innerHTML = '<i class="fa-solid fa-stop"></i> رمي التلج (إلغاء التحدي)';
        btn.style.background = '#7f8c8d';
        if (iconStage) iconStage.innerText = '🧊';

        clearInterval(window.iceInterval);
        window.iceInterval = setInterval(() => {
            let remaining = Math.round((iceEndTime - Date.now()) / 1000);
            if (remaining < 0) remaining = 0;

            const m = Math.floor(remaining / 60);
            const s = remaining % 60;
            if (timerDisplay) timerDisplay.innerText = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

            const remainingPct = (remaining / ICE_TOTAL_SECONDS) * 100;
            if (meltFill) meltFill.style.width = `${remainingPct}%`;

            if (statusText && iconStage) {
                if (remainingPct > 65) {
                    iconStage.innerText = '🧊';
                    statusText.innerText = 'مكعب التلج صلب ومتماسك.. واصل التركيز!';
                } else if (remainingPct > 30) {
                    iconStage.innerText = '💧';
                    statusText.innerText = 'التلج بدأ يدوب ويتحول لمياه.. رائع!';
                } else {
                    iconStage.innerText = '🌊';
                    statusText.innerText = 'التلج بيخلص خلاص.. قربت تنهي التحدي!';
                }
            }

            if (remaining <= 0) {
                clearInterval(window.iceInterval);
                window.iceInterval = null;
                btn.innerHTML = '<i class="fa-solid fa-play"></i> ابدأ التحدي دلوقتي';
                btn.style.background = 'linear-gradient(135deg, #00cec9, #0984e3)';
                if (meltFill) meltFill.style.width = '0%';
                if (timerDisplay) timerDisplay.innerText = '20:00';
                if (iconStage) iconStage.innerText = '🌊✨';
                if (statusText) statusText.innerText = 'داب التلج بالكامل وأنت منتصر بتركيزك! 🏆';
                launchChallengeVictory('تحدي كوباية التلج 🧊', 60);
            }
        }, 1000);
    } else if (btn) {
        clearInterval(window.iceInterval);
        window.iceInterval = null;
        btn.innerHTML = '<i class="fa-solid fa-play"></i> ابدأ التحدي دلوقتي';
        btn.style.background = 'linear-gradient(135deg, #00cec9, #0984e3)';
        if (timerDisplay) timerDisplay.innerText = '20:00';
        if (meltFill) meltFill.style.width = '100%';
        if (iconStage) iconStage.innerText = '🧊';
        if (statusText) statusText.innerText = 'مكعب التلج صلب ومتماسك.. ابدأ عشان يدوب!';
        if (typeof triggerChallengeForfeit === 'function') triggerChallengeForfeit('تحدي كوباية التلج 🧊');
    }
}

function startFlightChallenge() {
    const dest = document.getElementById('flight-destination');
    const btn = document.getElementById('flight-btn');
    const container = document.getElementById('flight-progress-container');
    const fill = document.getElementById('flight-progress-fill');
    const icon = document.getElementById('flight-icon');
    const timeLeftDisplay = document.getElementById('flight-time-left');

    if (btn.innerText.includes('إقلاع')) {
        const totalMinutes = parseInt(dest.value);
        let remainingSeconds = totalMinutes * 60;
        const totalSeconds = remainingSeconds;
        let flightIntervalEndTime = Date.now() + remainingSeconds * 1000;
        

        dest.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-stop"></i> هبوط اضطراري (إلغاء)';
        btn.style.background = '#e17055';
        container.style.display = 'block';

        clearInterval(flightInterval);
        flightInterval = setInterval(() => {
            remainingSeconds = Math.round((flightIntervalEndTime - Date.now()) / 1000);
            if(remainingSeconds < 0) remainingSeconds = 0;
            if (remainingSeconds <= 0) {
                clearInterval(flightInterval);
                dest.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-plane"></i> إقلاع!';
                btn.style.background = 'linear-gradient(135deg, #00b894, #00cec9)';
                timeLeftDisplay.innerText = "وصلنا بالسلامة! 🎉";
                fill.style.width = '100%';
                icon.style.left = '100%';
                launchChallengeVictory('تحدي رحلة الطيران ✈️', 80);
                return;
            }

            const m = Math.floor(remainingSeconds / 60);
            const s = remainingSeconds % 60;
            timeLeftDisplay.innerText = `${m}:${s < 10 ? '0' : ''}${s}`;

            const percent = ((totalSeconds - remainingSeconds) / totalSeconds) * 100;
            fill.style.width = percent + '%';
            // Adjust icon position slightly so it doesn't overflow
            icon.style.left = `calc(${percent}% - 10px)`;
        }, 1000);

    } else {
        clearInterval(flightInterval);
        dest.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-plane"></i> إقلاع!';
        btn.style.background = 'linear-gradient(135deg, #00b894, #00cec9)';
        container.style.display = 'none';
        if (typeof triggerChallengeForfeit === 'function') triggerChallengeForfeit('تحدي رحلة الطيران ✈️');
    }
}


// ====== Nightstand / WakeLock ======
let wakeLock = null;
let nightstandInterval = null;

async function startNightstand() {
    const nightstand = document.getElementById('nightstand-mode');
    if (!nightstand) return;
    
    // Request Wake Lock to keep screen on
    try {
        if ('wakeLock' in navigator) {
            wakeLock = await navigator.wakeLock.request('screen');
        }
    } catch (err) {
        console.log("WakeLock error: ", err);
    }
    
    nightstand.style.display = 'flex';
    if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(e => {});
    }
    
    updateNightstandTime();
    nightstandInterval = setInterval(updateNightstandTime, 1000);
    
    // Click to exit
    nightstand.onclick = exitNightstand;
}

function exitNightstand() {
    const nightstand = document.getElementById('nightstand-mode');
    if (nightstand) nightstand.style.display = 'none';
    
    if (wakeLock !== null) {
        wakeLock.release().catch(e => {});
        wakeLock = null;
    }
    
    clearInterval(nightstandInterval);
    
    if (document.fullscreenElement) {
        document.exitFullscreen().catch(e => {});
    }
}

function updateNightstandTime() {
    const timeDisplay = document.getElementById('nightstand-time');
    if (!timeDisplay) return;
    const now = new Date();
    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    timeDisplay.innerText = h + ':' + m;
    
    // Move slightly to prevent OLED burn-in
    const x = Math.floor(Math.random() * 20) - 10;
    const y = Math.floor(Math.random() * 20) - 10;
    timeDisplay.style.transform = `translate(${x}px, ${y}px)`;
}


// ====== What's New & APK Update Announcement ======
function isNativeAndroidApp() {
    return !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
}

function openWhatsNew() {
    const modal = document.getElementById('whats-new-modal');
    if (!modal) return;
    
    const nativeBox = document.getElementById('whats-new-native-badge');
    const pwaBox = document.getElementById('whats-new-pwa-warning');
    const apkDownloadBtn = document.getElementById('whats-new-download-btn');
    
    if (isNativeAndroidApp()) {
        if (nativeBox) nativeBox.style.display = 'block';
        if (pwaBox) pwaBox.style.display = 'none';
        if (apkDownloadBtn) apkDownloadBtn.style.display = 'none';
    } else {
        if (nativeBox) nativeBox.style.display = 'none';
        if (pwaBox) pwaBox.style.display = 'block';
        if (apkDownloadBtn) apkDownloadBtn.style.display = 'flex';
    }
    
    modal.style.display = 'flex';
}

function dismissApkBanner() {
    const banner = document.getElementById('apk-promo-banner');
    if (banner) banner.style.display = 'none';
    const legacyBanner = document.getElementById('install-banner');
    if (legacyBanner) legacyBanner.style.display = 'none';

    localStorage.setItem('pwa_banner_dismissed', 'true');
    localStorage.setItem('study_apk_banner_dismissed', 'true');
}

function shareUpdateOnWhatsApp() {
    const appUrl = window.location.origin + window.location.pathname.replace(/\/study-app\.apk$/i, '').replace(/\/index\.html$/i, '/');
    const text = encodeURIComponent(
        "🚀 تطبيق المذاكرة المتكامل (الإصدار الذهبي) للطلاب!\n\n" +
        "✨ مميزات التطبيق:\n" +
        "1️⃣ جدول الحصص والمذاكرة مع مؤقت ذكي بومودورو ⏱️\n" +
        "2️⃣ تلخيص مذكراتك وكتب الـ PDF بالذكاء الاصطناعي وشرح صوتي إذاعي 🎙️\n" +
        "3️⃣ تحديات يومية وشعلة الاستمرار ومكافآت إنجاز 🎁🔥\n" +
        "4️⃣ منبهات الصلاة وتذكيرات المذاكرة ومتابعة مستمرة 🕌\n\n" +
        "📲 افتح التطبيق وثبته على شاشة موبايلك فوراً بدون أي ملفات ولا يطلب أذونات (آمن 100%):\n" +
        appUrl + "\n\n" +
        "💡 نصيحة: لو فتحت الرابط من واتساب، اضغط على (⋮) واختار (الفتح في متصفح Chrome) لتثبيته بضغطة زر واحدة!"
    );
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
}
function closeWhatsNew() {
    const modal = document.getElementById('whats-new-modal');
    if (modal) {
        modal.style.display = 'none';
        localStorage.setItem('study_seen_update_v120_teacher', 'true');
    }
}

function showInstallGuide() {
    const el = document.getElementById('install-guide-steps');
    if (el) {
        el.style.display = 'block';
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

window.openWhatsNew = openWhatsNew;
window.closeWhatsNew = closeWhatsNew;
window.dismissApkBanner = dismissApkBanner;
window.shareUpdateOnWhatsApp = shareUpdateOnWhatsApp;
window.showInstallGuide = showInstallGuide;

document.addEventListener('DOMContentLoaded', () => {
    if (typeof window.syncInstallBannersVisibility === 'function') {
        window.syncInstallBannersVisibility();
    } else if (!isNativeAndroidApp()) {
        const banner = document.getElementById('apk-promo-banner');
        if (banner) {
            if (localStorage.getItem('pwa_banner_dismissed') === 'true' || localStorage.getItem('study_apk_banner_dismissed')) {
                banner.style.display = 'none';
            } else {
                banner.style.display = 'flex';
            }
        }
    }
    // Whats-new modal is now available on-demand via the sidebar button, without hijacking startup screen
});


// ====== Additional Challenges Logic ======
let marathonInterval, isolationInterval, marsInterval, trainInterval;

function formatTimeHHMMSS(totalSeconds) {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

function startCandleChallenge() {
    const btn = document.getElementById('candle-btn');
    const select = document.getElementById('candle-duration-select');
    const timerDisplay = document.getElementById('candle-timer-display');
    const burnFill = document.getElementById('candle-burn-fill');
    const statusText = document.getElementById('candle-status-text');
    const iconStage = document.getElementById('candle-icon-stage');

    if (btn && btn.innerText.includes('ابدأ')) {
        const mins = select ? (parseInt(select.value, 10) || 30) : 30;
        let candleTotalSeconds = mins * 60;
        let candleEndTime = Date.now() + candleTotalSeconds * 1000;
        if (select) select.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-fire-extinguisher"></i> إطفاء الشمعة (استسلام)';
        btn.style.background = '#7f8c8d';
        if (iconStage) iconStage.innerText = '🔥';

        clearInterval(window.candleInterval);
        window.candleInterval = setInterval(() => {
            let remaining = Math.round((candleEndTime - Date.now()) / 1000);
            if (remaining < 0) remaining = 0;

            const m = Math.floor(remaining / 60);
            const s = remaining % 60;
            if (timerDisplay) timerDisplay.innerText = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

            const remainingPct = (remaining / candleTotalSeconds) * 100;
            if (burnFill) burnFill.style.width = `${remainingPct}%`;

            if (statusText && iconStage) {
                if (remainingPct > 65) {
                    iconStage.innerText = '🕯️';
                    statusText.innerText = 'الشمعة مولعة.. هدوء تام وتركيز مطلق!';
                } else if (remainingPct > 25) {
                    iconStage.innerText = '🔥';
                    statusText.innerText = 'نصف الشمعة احترق.. استيعابك في أعلى مستوى!';
                } else {
                    iconStage.innerText = '✨';
                    statusText.innerText = 'الشمعة على وشك الانطفاء.. ثبات أسطوري!';
                }
            }

            if (remaining <= 0) {
                clearInterval(window.candleInterval);
                window.candleInterval = null;
                if (select) select.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-play"></i> ابدأ التحدي دلوقتي';
                btn.style.background = 'linear-gradient(135deg, #e17055, #d63031)';
                if (burnFill) burnFill.style.width = '0%';
                if (timerDisplay) timerDisplay.innerText = select ? `${select.value}:00` : '30:00';
                if (iconStage) iconStage.innerText = '💨';
                if (statusText) statusText.innerText = 'انطفأت الشمعة بنجاح وأنت ثابت في مكانك! 🎉';
                launchChallengeVictory('تحدي الشمعة 🕯️', 70);
            }
        }, 1000);
    } else if (btn) {
        clearInterval(window.candleInterval);
        window.candleInterval = null;
        if (select) select.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-play"></i> ابدأ التحدي دلوقتي';
        btn.style.background = 'linear-gradient(135deg, #e17055, #d63031)';
        if (timerDisplay && select) timerDisplay.innerText = `${select.value}:00`;
        if (burnFill) burnFill.style.width = '100%';
        if (iconStage) iconStage.innerText = '🕯️';
        if (statusText) statusText.innerText = 'الشمعة جاهزة للإشعال 🔥';
        if (typeof triggerChallengeForfeit === 'function') triggerChallengeForfeit('تحدي الشمعة 🕯️');
    }
}

function startMarathonChallenge() {
    const dest = document.getElementById('marathon-duration');
    const btn = document.getElementById('marathon-btn');
    const container = document.getElementById('marathon-progress-container');
    const timeLeftDisplay = document.getElementById('marathon-time-left');

    if (btn.innerText.includes('انطلاق')) {
        window.logUsage('تحدي الماراثون', dest.value + ' دقيقة');
        window.logUsage('تحدي رحلة الطيران', dest.value + ' دقيقة');
        let remainingSeconds = parseInt(dest.value) * 60;
        let marathonIntervalEndTime = Date.now() + remainingSeconds * 1000;
        
        dest.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-stop"></i> استسلام (إلغاء)';
        btn.style.background = '#7f8c8d';
        container.style.display = 'block';

        clearInterval(marathonInterval);
        marathonInterval = setInterval(() => {
            remainingSeconds = Math.round((marathonIntervalEndTime - Date.now()) / 1000);
            if(remainingSeconds < 0) remainingSeconds = 0;
            if (remainingSeconds <= 0) {
                clearInterval(marathonInterval);
                dest.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-play"></i> انطلاق الماراثون!';
                btn.style.background = 'linear-gradient(135deg, #d63031, #c0392b)';
                timeLeftDisplay.innerText = "وصلت لخط النهاية! 🏆";
                launchChallengeVictory('تحدي الماراثون 🏃‍♂️', 120);
                return;
            }
            timeLeftDisplay.innerText = formatTimeHHMMSS(remainingSeconds);
        }, 1000);
    } else {
        clearInterval(marathonInterval);
        dest.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-play"></i> انطلاق الماراثون!';
        btn.style.background = 'linear-gradient(135deg, #d63031, #c0392b)';
        container.style.display = 'none';
        if (typeof triggerChallengeForfeit === 'function') triggerChallengeForfeit('تحدي الماراثون 🏃‍♂️');
    }
}

function startIsolationChallenge() {
    const dest = document.getElementById('isolation-duration');
    const btn = document.getElementById('isolation-btn');
    const container = document.getElementById('isolation-progress-container');
    const timeLeftDisplay = document.getElementById('isolation-time-left');

    if (btn.innerText.includes('ابدأ العزل')) {
        let remainingSeconds = parseInt(dest.value) * 60;
        let isolationIntervalEndTime = Date.now() + remainingSeconds * 1000;
        dest.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-stop"></i> كسر العزل (إلغاء)';
        btn.style.background = '#e74c3c';
        container.style.display = 'block';

        clearInterval(isolationInterval);
        isolationInterval = setInterval(() => {
            remainingSeconds = Math.round((isolationIntervalEndTime - Date.now()) / 1000);
            if(remainingSeconds < 0) remainingSeconds = 0;
            if (remainingSeconds <= 0) {
                clearInterval(isolationInterval);
                dest.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-power-off"></i> ابدأ العزل!';
                btn.style.background = 'linear-gradient(135deg, #2d3436, #636e72)';
                timeLeftDisplay.innerText = "تمت المهمة بنجاح! 🌍";
                launchChallengeVictory('تحدي العزل التام 📵', 90);
                return;
            }
            timeLeftDisplay.innerText = formatTimeHHMMSS(remainingSeconds);
        }, 1000);
    } else {
        clearInterval(isolationInterval);
        dest.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-power-off"></i> ابدأ العزل!';
        btn.style.background = 'linear-gradient(135deg, #2d3436, #636e72)';
        container.style.display = 'none';
        if (typeof triggerChallengeForfeit === 'function') triggerChallengeForfeit('تحدي العزل التام 📵');
    }
}

function startBatteryChallenge() {
    const btn = document.getElementById('battery-btn');
    if (btn.innerText.includes('ابدأ')) {
        btn.innerHTML = '<i class="fa-solid fa-battery-quarter"></i> البطارية بتنقص... استعجل!';
        btn.style.background = '#c0392b';
        alert('افصل الشاحن دلوقتي.. وسابق الزمن! ⚡');
    } else {
        btn.innerHTML = '<i class="fa-solid fa-bolt"></i> ابدأ التحدي';
        btn.style.background = 'linear-gradient(135deg, #27ae60, #2ecc71)';
        if (typeof triggerChallengeForfeit === 'function') triggerChallengeForfeit('تحدي شحن البطارية 🔋');
    }
}

function startCavemanChallenge() {
    const btn = document.getElementById('caveman-btn');
    if (btn.innerText.includes('اقفل')) {
        btn.innerHTML = '<i class="fa-solid fa-fire"></i> أنت في الكهف حالياً!';
        btn.style.background = '#7f8c8d';
        alert('أبعد أي جهاز إلكتروني عنك.. ورقة وقلم وبس! 🪨');
    } else {
        btn.innerHTML = '<i class="fa-solid fa-leaf"></i> اقفل كل حاجة وابدأ';
        btn.style.background = 'linear-gradient(135deg, #00e5ff, #00e5ff)';
        if (typeof triggerChallengeForfeit === 'function') triggerChallengeForfeit('تحدي رجل الكهف 🪨');
    }
}

function startMarsChallenge() {
    const dest = document.getElementById('mars-duration');
    const btn = document.getElementById('mars-btn');
    const container = document.getElementById('mars-progress-container');
    const timeLeftDisplay = document.getElementById('mars-time-left');

    if (btn.innerText.includes('إطلاق')) {
        let remainingSeconds = parseInt(dest.value) * 60;
        let marsIntervalEndTime = Date.now() + remainingSeconds * 1000;
        dest.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-stop"></i> إلغاء المهمة';
        btn.style.background = '#c0392b';
        container.style.display = 'block';

        clearInterval(marsInterval);
        marsInterval = setInterval(() => {
            remainingSeconds = Math.round((marsIntervalEndTime - Date.now()) / 1000);
            if(remainingSeconds < 0) remainingSeconds = 0;
            if (remainingSeconds <= 0) {
                clearInterval(marsInterval);
                dest.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-rocket"></i> إطلاق الصاروخ!';
                btn.style.background = 'linear-gradient(135deg, #d35400, #e67e22)';
                timeLeftDisplay.innerText = "هبطنا على المريخ! 🔴";
                launchChallengeVictory('تحدي المريخ 🚀', 200);
                return;
            }
            timeLeftDisplay.innerText = formatTimeHHMMSS(remainingSeconds);
        }, 1000);
    } else {
        clearInterval(marsInterval);
        dest.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-rocket"></i> إطلاق الصاروخ!';
        btn.style.background = 'linear-gradient(135deg, #d35400, #e67e22)';
        container.style.display = 'none';
        if (typeof triggerChallengeForfeit === 'function') triggerChallengeForfeit('تحدي مهمة المريخ 🚀');
    }
}

function startPagesChallenge() {
    const btn = document.getElementById('pages-btn');
    if (btn.innerText.includes('قبلت')) {
        btn.innerHTML = '<i class="fa-solid fa-book-reader"></i> بتقرأ حالياً... ماتقفش!';
        btn.style.background = '#e67e22';
        alert('ابدأ من دلوقتي.. الهدف 100 صفحة! 📖');
    } else {
        btn.innerHTML = '<i class="fa-solid fa-check-double"></i> قبلت التحدي';
        btn.style.background = 'linear-gradient(135deg, #f39c12, #f1c40f)';
        if (typeof triggerChallengeForfeit === 'function') triggerChallengeForfeit('تحدي الـ 100 صفحة 📚');
    }
}

function startCoffeeChallenge() {
    const btn = document.getElementById('coffee-btn');
    if (btn.innerText.includes('جاهزة')) {
        btn.innerHTML = '<i class="fa-solid fa-mug-hot"></i> القهوة بتبرد... خلص بسرعة!';
        btn.style.background = '#e74c3c';
        alert('القهوة قدامك.. ممنوع الشرب لحد ما تخلص هدفك! ☕');
    } else {
        btn.innerHTML = '<i class="fa-solid fa-mug-hot"></i> القهوة جاهزة';
        btn.style.background = 'linear-gradient(135deg, #7f8c8d, #95a5a6)';
        if (typeof triggerChallengeForfeit === 'function') triggerChallengeForfeit('تحدي قهوة الصباح ☕');
    }
}

function startTrainChallenge() {
    const dest = document.getElementById('train-duration');
    const btn = document.getElementById('train-btn');
    const container = document.getElementById('train-progress-container');
    const timeLeftDisplay = document.getElementById('train-time-left');

    if (btn.innerText.includes('قطع التذكرة')) {
        let remainingSeconds = parseInt(dest.value) * 60;
        let trainIntervalEndTime = Date.now() + remainingSeconds * 1000;
        dest.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-stop"></i> النزول في محطة خاطئة';
        btn.style.background = '#e74c3c';
        container.style.display = 'block';

        clearInterval(trainInterval);
        trainInterval = setInterval(() => {
            remainingSeconds = Math.round((trainIntervalEndTime - Date.now()) / 1000);
            if(remainingSeconds < 0) remainingSeconds = 0;
            if (remainingSeconds <= 0) {
                clearInterval(trainInterval);
                dest.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-ticket"></i> قطع التذكرة!';
                btn.style.background = 'linear-gradient(135deg, #34495e, #2c3e50)';
                timeLeftDisplay.innerText = "وصلنا بالسلامة! 🚉";
                launchChallengeVictory('تحدي قطار منتصف الليل 🚆', 100);
                return;
            }
            timeLeftDisplay.innerText = formatTimeHHMMSS(remainingSeconds);
        }, 1000);
    } else {
        clearInterval(trainInterval);
        dest.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-ticket"></i> قطع التذكرة!';
        btn.style.background = 'linear-gradient(135deg, #34495e, #2c3e50)';
        container.style.display = 'none';
        if (typeof triggerChallengeForfeit === 'function') triggerChallengeForfeit('تحدي قطار منتصف الليل 🚆');
    }
}

function startAntChallenge() {
    const btn = document.getElementById('ant-btn');
    if (btn.innerText.includes('ابدأ')) {
        btn.innerHTML = '<i class="fa-solid fa-person-running"></i> نشاط مستمر... كمل!';
        btn.style.background = '#c0392b';
        alert('ابدأ مذاكرة.. وأول ما تخلص جزء قوم أعمل حاجة حركية! 🐜');
    } else {
        btn.innerHTML = '<i class="fa-solid fa-play"></i> ابدأ التحدي';
        btn.style.background = 'linear-gradient(135deg, #e74c3c, #c0392b)';
        if (typeof triggerChallengeForfeit === 'function') triggerChallengeForfeit('تحدي النملة النشيطة 🐜');
    }
}


// --- Mouse Trail Particles ---
function initMouseParticles() {
    // Disable on mobile/touch devices completely to guarantee zero lag and 120fps/60fps smoothness!
    if (window.innerWidth <= 900 || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)) {
        return;
    }

    const canvas = document.createElement('canvas');
    canvas.id = 'mouse-particles-canvas';
    canvas.style.position = 'fixed';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.width = '100vw';
    canvas.style.height = '100vh';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '9999';
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    let width, height;
    function resize() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resize, {passive: true});
    resize();

    let particles = [];
    let isAnimating = false;

    class Particle {
        constructor(x, y) {
            this.x = x;
            this.y = y;
            this.size = Math.random() * 2 + 0.5;
            this.speedX = Math.random() * 2 - 1;
            this.speedY = Math.random() * 2 - 1;
            this.life = 1;
            this.decay = Math.random() * 0.04 + 0.02;
        }
        update() {
            this.x += this.speedX;
            this.y += this.speedY;
            this.life -= this.decay;
        }
        draw() {
            ctx.globalAlpha = Math.max(0, this.life);
            ctx.fillStyle = '#00e5ff';
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    document.addEventListener('mousemove', (e) => {
        if(document.body.getAttribute('data-theme') === 'dark') {
            for(let i=0; i<2; i++) {
                particles.push(new Particle(e.clientX, e.clientY));
            }
            if (!isAnimating) {
                isAnimating = true;
                requestAnimationFrame(animate);
            }
        }
    }, {passive: true});

    function animate() {
        if (!particles.length) {
            ctx.clearRect(0, 0, width, height);
            isAnimating = false;
            return;
        }
        ctx.clearRect(0, 0, width, height);
        for(let i = 0; i < particles.length; i++) {
            particles[i].update();
            particles[i].draw();
            if(particles[i].life <= 0) {
                particles.splice(i, 1);
                i--;
            }
        }
        requestAnimationFrame(animate);
    }
}

window.addEventListener('DOMContentLoaded', initMouseParticles);


// --- Audio Focus Sounds Logic ---
let rainAudioContext = null;
let rainNoiseNode = null;
let rainGainNode = null;

function startSynthesizedRain() {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        if (!rainAudioContext) rainAudioContext = new AudioCtx();
        if (rainAudioContext.state === 'suspended') rainAudioContext.resume();

        const bufferSize = rainAudioContext.sampleRate * 2;
        const noiseBuffer = rainAudioContext.createBuffer(1, bufferSize, rainAudioContext.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + white * 0.0555179;
            b1 = 0.99332 * b1 + white * 0.0750759;
            b2 = 0.96900 * b2 + white * 0.1538520;
            b3 = 0.86650 * b3 + white * 0.3104856;
            b4 = 0.55000 * b4 + white * 0.5329522;
            b5 = -0.7616 * b5 - white * 0.0168980;
            output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
            b6 = white * 0.115926;
        }

        const whiteNoise = rainAudioContext.createBufferSource();
        whiteNoise.buffer = noiseBuffer;
        whiteNoise.loop = true;

        const filter = rainAudioContext.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 850;

        rainGainNode = rainAudioContext.createGain();
        rainGainNode.gain.value = 0.7;

        whiteNoise.connect(filter);
        filter.connect(rainGainNode);
        rainGainNode.connect(rainAudioContext.destination);

        whiteNoise.start(0);
        rainNoiseNode = whiteNoise;
        return true;
    } catch (e) {
        console.error('Synthesized rain error:', e);
        return false;
    }
}

function stopSynthesizedRain() {
    if (rainNoiseNode) {
        try { rainNoiseNode.stop(); rainNoiseNode.disconnect(); } catch (e) {}
        rainNoiseNode = null;
    }
}

window.toggleSound = (soundType) => {
    const audio = document.getElementById('audio-' + soundType);
    const btn = document.getElementById('btn-sound-' + soundType);
    if (!audio) return;

    if (soundType === 'rain') {
        if (!window.isRainPlaying) {
            window.isRainPlaying = true;
            try {
                const p = audio.play();
                if (p !== undefined) {
                    p.catch(() => {
                        startSynthesizedRain();
                    });
                }
            } catch (e) {
                startSynthesizedRain();
            }
            if (btn) {
                btn.style.background = 'var(--primary-color)';
                btn.style.color = 'white';
            }
        } else {
            window.isRainPlaying = false;
            audio.pause();
            stopSynthesizedRain();
            if (btn) {
                btn.style.background = 'var(--bg-color)';
                btn.style.color = 'var(--text-main)';
            }
        }
        return;
    }

    if (audio.paused) {
        audio.play().catch(e => console.log('Audio play error:', e));
        if (btn) {
            btn.style.background = 'var(--primary-color)';
            btn.style.color = 'white';
        }
    } else {
        audio.pause();
        if (btn) {
            btn.style.background = 'var(--bg-color)';
            btn.style.color = 'var(--text-main)';
        }
    }
};

window.stopAllSounds = () => {
    window.isRainPlaying = false;
    stopSynthesizedRain();
    ['rain', 'cafe', 'lofi'].forEach(type => {
        const audio = document.getElementById('audio-' + type);
        const btn = document.getElementById('btn-sound-' + type);
        if (audio) {
            audio.pause();
            audio.currentTime = 0;
        }
        if (btn) {
            btn.style.background = 'var(--bg-color)';
            btn.style.color = 'var(--text-main)';
        }
    });
};

// Warn before reload if timer is running
window.addEventListener('beforeunload', (e) => {
    const btn = document.getElementById('start-timer-btn');
    const isPomoRunning = btn && (btn.innerText.includes('إيقاف') || btn.innerText.includes('Pause'));
    
    // Check if any challenge button says 'توقف' or 'إيقاف'
    const challengeBtns = document.querySelectorAll('.challenge-card .btn');
    let isChallengeRunning = false;
    challengeBtns.forEach(b => {
        if(b.innerText.includes('توقف') || b.innerText.includes('إيقاف') || b.innerText.includes('تراجع') || b.style.background === 'rgb(127, 140, 141)' || b.style.background === '#7f8c8d') {
            isChallengeRunning = true;
        }
    });

    if (isPomoRunning || isChallengeRunning) {
        e.preventDefault();
        e.returnValue = 'يوجد تحدي أو مؤقت يعمل الآن، هل أنت متأكد من رغبتك في تحديث الصفحة وخسارة الوقت؟';
        return e.returnValue;
    }
});


// Mobile Nav sliding bubble logic
document.addEventListener('DOMContentLoaded', () => {
    const navItems = document.querySelectorAll('.mobile-bottom-nav .nav-item');
    const bottomNav = document.querySelector('.mobile-bottom-nav');
    if (navItems.length && bottomNav) {
        navItems.forEach((item, index) => {
            item.addEventListener('click', () => {
                if (item.getAttribute('data-page')) {
                    bottomNav.style.setProperty('--active-index', index);
                }
            });
        });
    }
});





// --- GPA Calculator Logic ---
let courseCount = 0;
window.addGPACourse = () => {
    courseCount++;
    const list = document.getElementById('gpa-courses-list');
    const scale = document.getElementById('gpa-scale');
    if (!list || !scale) return;
    const scaleValue = scale.value;
    const row = document.createElement('div');
    row.id = `course-row-${courseCount}`;
    row.style.display = 'grid';
    row.style.gridTemplateColumns = '2fr 1fr 1fr auto';
    row.style.gap = '10px';
    row.style.marginBottom = '15px';
    row.style.alignItems = 'center';
    let gradeOptions = '';
    if(scaleValue === '4') {
        gradeOptions = `<option value="4.0">A (4.0)</option><option value="3.7">A- (3.7)</option><option value="3.3">B+ (3.3)</option><option value="3.0">B (3.0)</option><option value="2.7">B- (2.7)</option><option value="2.3">C+ (2.3)</option><option value="2.0">C (2.0)</option><option value="1.7">C- (1.7)</option><option value="1.3">D+ (1.3)</option><option value="1.0">D (1.0)</option><option value="0">F (0)</option>`;
    } else {
        gradeOptions = `<option value="5.0">A (5.0)</option><option value="4.5">B+ (4.5)</option><option value="4.0">B (4.0)</option><option value="3.5">C+ (3.5)</option><option value="3.0">C (3.0)</option><option value="2.5">D+ (2.5)</option><option value="2.0">D (2.0)</option><option value="1.0">F (1.0)</option>`;
    }
    row.innerHTML = `
<input type="text" class="search-input" placeholder="اسم المادة (اختياري)">
<input type="number" class="search-input course-credit" min="1" value="3" onchange="calculateGPA()">
<select class="search-input course-grade" onchange="calculateGPA()">${gradeOptions}</select>
<button class="btn" style="background: var(--danger); color: white; padding: 10px;" onclick="removeGPACourse(${courseCount})"><i class="fa-solid fa-trash"></i></button>`;
    list.appendChild(row);
    calculateGPA();
};
window.removeGPACourse = (id) => {
    const row = document.getElementById(`course-row-${id}`);
    if (row) row.remove();
    calculateGPA();
};
window.calculateGPA = () => {
    const rows = document.querySelectorAll('#gpa-courses-list > div');
    let totalCredits = 0; let totalPoints = 0;
    rows.forEach(row => {
        const creditInput = row.querySelector('.course-credit');
        const gradeSelect = row.querySelector('.course-grade');
        if (creditInput && gradeSelect) {
            const credits = parseFloat(creditInput.value) || 0;
            const grade = parseFloat(gradeSelect.value) || 0;
            totalCredits += credits;
            totalPoints += (credits * grade);
        }
    });
    const gpaResult = document.getElementById('gpa-result');
    if (gpaResult) {
        if (totalCredits === 0) { gpaResult.innerText = '0.00'; } 
        else {
            const finalGpa = (totalPoints / totalCredits).toFixed(2);
            gpaResult.innerText = finalGpa;
            if (typeof logAppActivity === 'function' && totalCredits > 0) {
                clearTimeout(window._gpaLogTimeout);
                window._gpaLogTimeout = setTimeout(() => {
                    logAppActivity('student', 'gpa', 'حساب المعدل التراكمي GPA 🎓', 'قام الطالب بحساب المعدل التراكمي للفصل: (' + finalGpa + ') بإجمالي (' + totalCredits + ') ساعات معتمدة.', { 'المعدل GPA': finalGpa, 'الساعات': totalCredits }, 'fa-solid fa-calculator', '#a855f7');
                }, 1500);
            }
        }
    }
};
document.addEventListener('DOMContentLoaded', () => {
    const scaleSelect = document.getElementById('gpa-scale');
    if (scaleSelect) {
        scaleSelect.addEventListener('change', () => {
            const list = document.getElementById('gpa-courses-list');
            if(list) list.innerHTML = '';
            window.addGPACourse();
        });
    }

    // --- APK Promo Banner & Notification for Web Users ---
    initApkPromoBanner();
    notifyUsersAboutNewApk();
    if (typeof window.applyEducationalStageCustomization === 'function') {
        window.applyEducationalStageCustomization();
    }
    if (typeof window.updateStudentJourneyCard === 'function') {
        window.updateStudentJourneyCard();
    }
});

// ========================================================
// 🎓 EDUCATIONAL STAGE DYNAMIC ADAPTER (GPA & SCHEDULE)
// ========================================================
window.applyEducationalStageCustomization = function(stageOverride) {
    try {
        const stage = (stageOverride || localStorage.getItem('study_stage') || '').trim();
        const role = localStorage.getItem('study_role') || 'student';

        // Strict teacher isolation: teachers manage their own classes/schedule
        if (role === 'teacher') return;

        const isUni = stage.includes('جامعة') || stage.toLowerCase().includes('uni') || stage.includes('كلية');

        // 1. GPA Calculator Elements (Menu item & Dashboard card)
        const gpaMenuItems = document.querySelectorAll('.nav-links li[data-page="gpa-calc"]');
        const gpaDashCards = document.querySelectorAll('#dash-gpa-card, [data-page="gpa-calc"]:not(li)');

        if (isUni) {
            // University Stage: Show GPA Calculator
            gpaMenuItems.forEach(el => {
                el.style.removeProperty('display');
            });
            gpaDashCards.forEach(el => {
                el.style.display = 'flex';
            });

            // Change "جدول الدروس" to "جدول المحاضرات"
            const scheduleMenuItems = document.querySelectorAll('.nav-links li[data-page="schedule"]');
            scheduleMenuItems.forEach(el => {
                el.innerHTML = '<i class="fa-solid fa-calendar-week"></i> جدول المحاضرات';
            });

            const portalScheduleTitle = document.querySelector('.study-portal-card.theme-schedule .portal-title');
            if (portalScheduleTitle) {
                portalScheduleTitle.innerText = 'جدول المحاضرات والمذاكرة';
            }

            const portalScheduleBtn = document.querySelector('.study-portal-card.theme-schedule .portal-btn-sub');
            if (portalScheduleBtn) {
                portalScheduleBtn.innerHTML = '<i class="fa-solid fa-plus"></i> إضافة محاضرة';
            }

            const schedulePageHeader = document.querySelector('#schedule header h1');
            if (schedulePageHeader) {
                schedulePageHeader.innerHTML = 'جدول المحاضرات 🏛️';
            }

            const todayClassesTitle = document.querySelector('#today-classes-card h3 span');
            if (todayClassesTitle) {
                todayClassesTitle.innerText = 'محاضرات اليوم';
            }
        } else {
            // Preparatory (إعدادي) or Secondary (ثانوي) or other: Hide GPA Calculator
            gpaMenuItems.forEach(el => {
                el.style.setProperty('display', 'none', 'important');
            });
            gpaDashCards.forEach(el => {
                el.style.setProperty('display', 'none', 'important');
            });

            // Revert "جدول المحاضرات" to "جدول الدروس"
            const scheduleMenuItems = document.querySelectorAll('.nav-links li[data-page="schedule"]');
            scheduleMenuItems.forEach(el => {
                el.innerHTML = '<i class="fa-solid fa-calendar-week"></i> جدول الدروس';
            });

            const portalScheduleTitle = document.querySelector('.study-portal-card.theme-schedule .portal-title');
            if (portalScheduleTitle) {
                portalScheduleTitle.innerText = 'جدول الدروس والمذاكرة';
            }

            const portalScheduleBtn = document.querySelector('.study-portal-card.theme-schedule .portal-btn-sub');
            if (portalScheduleBtn) {
                portalScheduleBtn.innerHTML = '<i class="fa-solid fa-plus"></i> إضافة درس';
            }

            const schedulePageHeader = document.querySelector('#schedule header h1');
            if (schedulePageHeader) {
                schedulePageHeader.innerHTML = 'جدول الدروس 🗓️';
            }

            const todayClassesTitle = document.querySelector('#today-classes-card h3 span');
            if (todayClassesTitle) {
                todayClassesTitle.innerText = 'دروس وحصص اليوم';
            }
        }
    } catch (e) {
        console.error('Error applying educational stage customization:', e);
    }
};

// ========================================================
// 🚀 STUDENT QUICK-START 3-STEP JOURNEY
// ========================================================
window.updateStudentJourneyCard = function() {
    try {
        const role = localStorage.getItem('study_role') || 'student';
        const journeyCard = document.getElementById('student-journey-card');
        if (!journeyCard) return;

        // Hide for teachers
        if (role === 'teacher') {
            journeyCard.style.display = 'none';
            return;
        }

        // Hide if user explicitly dismissed it
        if (localStorage.getItem('study_journey_dismissed') === 'true') {
            journeyCard.style.display = 'none';
            return;
        }

        const tasks = JSON.parse(localStorage.getItem('study_tasks') || '[]');
        const classes = JSON.parse(localStorage.getItem('study_classes') || '[]');
        const notebooks = JSON.parse(localStorage.getItem('study_notebooks') || '[]');
        const pomoCount = parseInt(localStorage.getItem('study_pomo_completed_count') || '0', 10);

        // Step 1: ظبّط جدولك ومهام اليوم (auto-check if task added today or any task/class exists)
        const todayStr = new Date().toISOString().split('T')[0];
        const hasTodayTask = tasks && tasks.some(t => t.date === todayStr || t.dueDate === todayStr || (t.createdAt && t.createdAt.startsWith(todayStr)));
        const hasTasksOrClasses = (tasks && tasks.length > 0) || (classes && classes.length > 0);
        const step1Done = hasTodayTask || hasTasksOrClasses || localStorage.getItem('study_journey_step1_done') === 'true';

        // Step 2: لخّص درسك باستوديو الكتب AI (check if notebooks exist or notebook AI used)
        const hasNotebooks = (notebooks && notebooks.length > 0) || localStorage.getItem('study_notebook_ai_used') === 'true';
        const step2Done = hasNotebooks || localStorage.getItem('study_journey_step2_done') === 'true';

        // Step 3: ابدأ جلسة تركيز بومودورو (check if pomodoro session completed)
        const step3Done = pomoCount > 0 || localStorage.getItem('study_journey_step3_done') === 'true';

        const step1El = document.getElementById('journey-step-1');
        const step2El = document.getElementById('journey-step-2');
        const step3El = document.getElementById('journey-step-3');

        if (step1El) step1El.classList.toggle('completed', !!step1Done);
        if (step2El) step2El.classList.toggle('completed', !!step2Done);
        if (step3El) step3El.classList.toggle('completed', !!step3Done);

        const completedCount = (step1Done ? 1 : 0) + (step2Done ? 1 : 0) + (step3Done ? 1 : 0);
        const progressPill = document.getElementById('journey-progress-pill');
        if (progressPill) {
            progressPill.innerText = completedCount + ' من 3 مكتملة';
        }

        // Automatically hide card if all 3 steps completed
        if (completedCount === 3) {
            journeyCard.style.display = 'none';
            return;
        }

        journeyCard.style.display = 'block';
    } catch (e) {
        console.error('Error updating student journey card:', e);
    }
};

window.handleJourneyStep = function(step) {
    if (step === 1) {
        localStorage.setItem('study_journey_step1_done', 'true');
        switchPage('tasks');
    } else if (step === 2) {
        localStorage.setItem('study_journey_step2_done', 'true');
        localStorage.setItem('study_notebook_ai_used', 'true');
        switchPage('notebook-ai');
    } else if (step === 3) {
        localStorage.setItem('study_journey_step3_done', 'true');
        switchPage('pomodoro');
    }
    if (typeof window.updateStudentJourneyCard === 'function') {
        window.updateStudentJourneyCard();
    }
};

window.dismissStudentJourney = function() {
    localStorage.setItem('study_journey_dismissed', 'true');
    const journeyCard = document.getElementById('student-journey-card');
    if (journeyCard) {
        journeyCard.style.display = 'none';
    }
};

// --- APK & PWA Promo Banner Logic ---
function initApkPromoBanner() {
    if (typeof window.syncInstallBannersVisibility === 'function') {
        window.syncInstallBannersVisibility();
        return;
    }
    const isNativeApp = window.Capacitor && (typeof window.Capacitor.isNativePlatform === 'function' ? window.Capacitor.isNativePlatform() : false);
    const banner = document.getElementById('apk-promo-banner');
    if (!banner) return;
    
    if (isNativeApp || localStorage.getItem('pwa_banner_dismissed') === 'true' || localStorage.getItem('study_apk_banner_dismissed')) {
        banner.style.display = 'none';
        return;
    }

    banner.style.display = 'flex';
}

window.dismissApkBanner = function() {
    const banner = document.getElementById('apk-promo-banner');
    if (banner) banner.style.display = 'none';
    const legacyBanner = document.getElementById('install-banner');
    if (legacyBanner) legacyBanner.style.display = 'none';

    localStorage.setItem('pwa_banner_dismissed', 'true');
    localStorage.setItem('study_apk_banner_dismissed', 'true');
};

// --- Send New APK Web Notification to Existing Users ---
function notifyUsersAboutNewApk() {
    const isNativeApp = window.Capacitor && (typeof window.Capacitor.isNativePlatform === 'function' ? window.Capacitor.isNativePlatform() : true);
    if (isNativeApp) return;

    const alreadyNotified = localStorage.getItem('study_apk_v1_notified');
    if (alreadyNotified === 'true') return;

    setTimeout(() => {
        if (typeof window.isGuideOrTourActive === 'function' && window.isGuideOrTourActive()) return;
        const notifTitle = "🚀 نزل تطبيق الأندرويد الجديد للمذاكرة الآن!";
        const notifBody = "تطبيق الأندرويد الرسمي متوفر الآن مع إشعارات الصلاة والتحفيز حتى لو التطبيق مقفول تماماً! اضغط هنا لتحميله فوراً.";
        const notifIcon = "icons/app-icon.png";

        if ("Notification" in window) {
            if (Notification.permission === "granted") {
                sendIt();
            } else if (Notification.permission !== "denied") {
                Notification.requestPermission().then(perm => {
                    if (perm === "granted") sendIt();
                });
            }
        }

        function sendIt() {
            try {
                if (navigator.serviceWorker && navigator.serviceWorker.controller) {
                    navigator.serviceWorker.ready.then(reg => {
                        reg.showNotification(notifTitle, {
                            body: notifBody,
                            icon: notifIcon,
                            badge: notifIcon,
                            vibrate: [200, 100, 200],
                            dir: "rtl",
                            lang: "ar",
                            tag: "new-apk-release",
                            renotify: true,
                            data: { url: "./output/study-app-debug.apk" }
                        });
                    });
                } else {
                    const n = new Notification(notifTitle, {
                        body: notifBody,
                        icon: notifIcon,
                        dir: "rtl"
                    });
                    n.onclick = () => {
                        window.focus();
                        window.location.href = "./output/study-app-debug.apk";
                    };
                }
                localStorage.setItem('study_apk_v1_notified', 'true');
            } catch(e) {
                console.log("Notification send error:", e);
            }
        }
    }, 2500);
}

// =========================================================
// --- NOTEBOOK AI CONTROLLER (NotebookLM by Google) ---
// =========================================================
window.notebookDoc = null;
window.notebookPodcast = {
    dialogue: [],
    currentIndex: 0,
    isPlaying: false,
    speed: 1.0,
    currentUtterance: null
};

// 1. File Upload (PDF, Images, or Text)
function compressImageForOCR(file, maxDimension = 1600, quality = 0.85) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                let width = img.width;
                let height = img.height;
                if (width > maxDimension || height > maxDimension) {
                    if (width > height) {
                        height = Math.round((height * maxDimension) / width);
                        width = maxDimension;
                    } else {
                        width = Math.round((width * maxDimension) / height);
                        height = maxDimension;
                    }
                }
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                const dataUrl = canvas.toDataURL('image/jpeg', quality);
                const base64 = dataUrl.split(',')[1];
                resolve({ base64, mimeType: 'image/jpeg' });
            };
            img.onerror = () => {
                const raw = e.target.result;
                resolve({ base64: raw.split(',')[1], mimeType: file.type || 'image/jpeg' });
            };
            img.src = e.target.result;
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
    });
}

window.handleNotebookImageUpload = async function(files) {
    if (!files || files.length === 0) return;
    const fileList = Array.from(files).filter(f => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|bmp)$/i.test(f.name));
    if (fileList.length === 0) {
        return alert("يرجى اختيار صور صالحة لصفحات الكتاب (JPG, PNG, WebP).");
    }

    const activeGeminiKey = (geminiApiKey || localStorage.getItem('study_gemini_api') || '').trim();
    if (!activeGeminiKey) {
        return alert("استخراج النصوص من صور الكتب (OCR) يتطلب إضافة مفتاح Google Gemini الشخصي من الإعدادات المتقدمة في المساعد الذكي (أدوات تلخيص النصوص والشات تعمل مباشرة عبر سيرفر التطبيق).");
    }

    const loader = document.getElementById('nb-ocr-loading');
    const loadingText = document.getElementById('nb-ocr-loading-text');
    const dropzone = document.getElementById('nb-dropzone');

    if (loader) loader.style.display = 'block';
    if (dropzone) dropzone.style.display = 'none';

    try {
        let fullExtractedText = "";
        let pageCount = 0;

        for (let i = 0; i < fileList.length; i++) {
            const file = fileList[i];
            pageCount++;

            if (loadingText) {
                loadingText.innerText = `الذكاء الاصطناعي يقرأ صفحة الكتاب (${pageCount} من ${fileList.length}) بدقة... 📖✨`;
            }

            const imgData = await compressImageForOCR(file);
            if (!imgData || !imgData.base64) continue;

            const promptText = `أنت نظام ماسح ضوئي ذكي فائق الدقة (OCR) متخصص في قراءة واستخراج نصوص الكتب والمذكرات الدراسية.
اقرأ واستخرج النص الكامل المكتوب في هذه الصفحة من الكتاب بدقة 100% باللغة العربية أو الإنجليزية كما هي مكتوبة تماماً.
- حافظ على العناوين والفقرات والقوانين والمعادلات والنقاط بالترتيب السليم.
- اكتب النص فقط بدون أي تعليق أو مقدمة أو خاتمة.`;

            const parts = [
                { text: promptText },
                { inlineData: { mimeType: imgData.mimeType, data: imgData.base64 } }
            ];

            const pageText = await callGeminiAPI(parts, { silent: true });
            if (pageText && pageText.trim()) {
                fullExtractedText += (fullExtractedText ? `\n\n--- [صفحة ${pageCount}] ---\n\n` : `--- [صفحة 1] ---\n\n`) + pageText.trim();
            }
        }

        fullExtractedText = fullExtractedText.trim();
        if (!fullExtractedText) {
            alert("لم نتمكن من قراءة النص في الصورة. يرجى التأكد من وضوح إضاءة الصفحة وإعادة المحاولة.");
            return;
        }

        const wordCount = fullExtractedText.split(/\s+/).length;
        window.notebookDoc = {
            title: pageCount === 1 ? `كتاب ورقي: صفحة مصورة` : `كتاب ورقي (${pageCount} صفحات مصورة)`,
            text: fullExtractedText,
            pages: pageCount,
            words: wordCount,
            isPaperBook: true
        };

        renderNotebookDocInfo();
        switchNotebookTab('nb-summary-tab');
        generateNotebookSummary();
    } catch(err) {
        console.error("Camera OCR error:", err);
        alert("حدث خطأ أثناء قراءة صورة الكتاب. تأكد من الإضاءة وصلاحية المفتاح وجرّب مرة أخرى.");
    } finally {
        if (loader) loader.style.display = 'none';
        if (dropzone) dropzone.style.display = 'block';
        const camInput = document.getElementById('nb-camera-input');
        const galInput = document.getElementById('nb-gallery-input');
        if (camInput) camInput.value = '';
        if (galInput) galInput.value = '';
    }
};

window.handleNotebookFileUpload = async function(file) {
    if (!file) return;

    if (file.type && file.type.startsWith('image/')) {
        return window.handleNotebookImageUpload([file]);
    }

    const dropzone = document.getElementById('nb-dropzone');
    if (dropzone) dropzone.style.opacity = '0.5';

    try {
        let fullText = "";
        let pageCount = 1;

        if (file.type === "application/pdf" || file.name.endsWith('.pdf')) {
            if (typeof pdfjsLib === 'undefined') {
                throw new Error("مكتبة قراءة الـ PDF غير محملة");
            }
            pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
            const arrayBuffer = await file.arrayBuffer();
            const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
            pageCount = pdf.numPages;

            for (let i = 1; i <= Math.min(pageCount, 50); i++) {
                const page = await pdf.getPage(i);
                const textContent = await page.getTextContent();
                const pageText = textContent.items.map(item => item.str).join(" ");
                fullText += `\n\n--- [صفحة ${i}] ---\n` + pageText;
            }
        } else {
            // Text file
            fullText = await file.text();
        }

        fullText = fullText.trim();
        if (!fullText) {
            alert("لم نتمكن من استخراج نص واضح من الملف (تأكد أن الملف يحتوي على نصوص وليس صور مسحوبة بالسكانر فقط).");
            return;
        }

        const wordCount = fullText.split(/\s+/).length;
        window.notebookDoc = {
            title: file.name,
            text: fullText,
            pages: pageCount,
            words: wordCount
        };

        renderNotebookDocInfo();
        // Automatically switch to summary tab and generate summary!
        switchNotebookTab('nb-summary-tab');
        generateNotebookSummary();
    } catch(err) {
        console.error("PDF upload error:", err);
        alert("حدث خطأ أثناء قراءة ملف الـ PDF. تأكد أن الملف غير تالف وجرّب مرة أخرى.");
    } finally {
        if (dropzone) dropzone.style.opacity = '1';
    }
};

window.saveNotebookToHistory = function(doc) {
    if (!doc || !doc.title || !doc.text) return;
    try {
        let list = JSON.parse(localStorage.getItem('study_notebooks') || '[]');
        if (!Array.isArray(list)) list = [];
        const cleanTitle = String(doc.title).trim();
        list = list.filter(item => item && item.title !== cleanTitle);
        list.unshift({
            id: doc.id || ('nb_' + Date.now()),
            title: cleanTitle,
            text: String(doc.text).slice(0, 80000),
            pages: doc.pages || 1,
            words: doc.words || String(doc.text).split(/\s+/).length,
            savedAt: new Date().toISOString()
        });
        localStorage.setItem('study_notebooks', JSON.stringify(list.slice(0, 8)));
        if (typeof window.updateStudentJourneyCard === 'function') window.updateStudentJourneyCard();
    } catch (e) {}
};

window.renderSavedNotebooksList = function() {
    const card = document.getElementById('nb-saved-notebooks-card');
    const listEl = document.getElementById('nb-saved-notebooks-list');
    const countEl = document.getElementById('nb-saved-count');
    if (!card || !listEl) return;

    let saved = [];
    try {
        saved = JSON.parse(localStorage.getItem('study_notebooks') || '[]');
        if (!Array.isArray(saved)) saved = [];
    } catch (e) { saved = []; }

    card.style.display = 'block';
    if (saved.length === 0) {
        if (countEl) countEl.innerText = '0 محفوظة';
        listEl.innerHTML = '<p style="margin: 0; font-size: 0.88rem; color: var(--text-muted); line-height: 1.55;">لسه مفيش كتب أو ملازم محفوظة — لما ترفع PDF أو تصوّر صفحة أو تلصق نص من تحت هيتحفظ هنا أوتوماتيك عشان ترجع له في أي وقت.</p>';
        return;
    }

    if (countEl) countEl.innerText = `${saved.length} محفوظة`;
    const activeTitle = window.notebookDoc ? String(window.notebookDoc.title || '').trim() : '';
    listEl.innerHTML = saved.map(item => {
        const safeId = String(item.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
        const isActive = activeTitle && String(item.title || '').trim() === activeTitle;
        return `
            <div class="nb-saved-item${isActive ? ' nb-saved-item-active' : ''}">
                <div class="nb-saved-item-meta">
                    <span class="nb-saved-item-title">${isActive ? '✅' : '📄'} ${escapeHtml(item.title || 'مذكرة بدون عنوان')}</span>
                    <span class="nb-saved-item-sub">${item.pages || 1} صفحة • ${item.words || 0} كلمة${isActive ? ' • مفتوح الآن' : ''}</span>
                </div>
                <div style="display:flex; gap:6px; flex-shrink:0;">
                    ${isActive
                        ? `<button type="button" onclick="clearNotebookDocument()" class="btn btn-sm" style="background:rgba(255,165,2,0.16); color:#ffa502; border:1px solid rgba(255,165,2,0.4);">إغلاق</button>`
                        : `<button type="button" onclick="openSavedNotebook('${safeId}')" class="btn btn-primary btn-sm">فتح</button>`
                    }
                    <button type="button" onclick="deleteSavedNotebook('${safeId}')" class="btn btn-sm" style="background:rgba(239,68,68,0.14); color:#ef4444; border:1px solid rgba(239,68,68,0.35);">حذف</button>
                </div>
            </div>
        `;
    }).join('');
};

window.openSavedNotebook = function(id) {
    try {
        const saved = JSON.parse(localStorage.getItem('study_notebooks') || '[]');
        const found = saved.find(item => String(item.id) === String(id));
        if (!found) return;
        window.notebookDoc = {
            id: found.id,
            title: found.title,
            text: found.text,
            pages: found.pages || 1,
            words: found.words || 0
        };
        renderNotebookDocInfo(true);
        if (typeof switchNotebookTab === 'function') switchNotebookTab('nb-summary-tab');
        if (typeof generateNotebookSummary === 'function') generateNotebookSummary();
    } catch (e) {}
};

window.deleteSavedNotebook = function(id) {
    try {
        const saved = JSON.parse(localStorage.getItem('study_notebooks') || '[]');
        const removed = saved.find(item => String(item.id) === String(id));
        const next = saved.filter(item => String(item.id) !== String(id));
        localStorage.setItem('study_notebooks', JSON.stringify(next));
        if (removed && window.notebookDoc && String(window.notebookDoc.title || '').trim() === String(removed.title || '').trim()) {
            clearNotebookDocument();
            return;
        }
        renderSavedNotebooksList();
    } catch (e) {}
};

window.renderNotebookDocInfo = function(skipSave) {
    if (!window.notebookDoc) return;
    if (!skipSave) saveNotebookToHistory(window.notebookDoc);
    renderSavedNotebooksList();
};

window.clearNotebookDocument = function() {
    window.notebookDoc = null;
    renderSavedNotebooksList();
    const fileInput = document.getElementById('nb-file-input');
    if (fileInput) fileInput.value = '';
    const camInput = document.getElementById('nb-camera-input');
    if (camInput) camInput.value = '';
    const galInput = document.getElementById('nb-gallery-input');
    if (galInput) galInput.value = '';
    const summaryBox = document.getElementById('nb-summary-content');
    if (summaryBox) {
        summaryBox.innerHTML = `
            <div style="text-align:center; color:var(--text-muted); padding:30px 10px;">
                <i class="fa-solid fa-file-lines" style="font-size:3rem; opacity:0.3; margin-bottom:12px;"></i>
                <p>ارفع ملف PDF أو اختر درساً جاهزاً، ثم اضغط <strong>"توليد الملخص الآن"</strong> لتظهر لك خلاصة الكتاب هنا.</p>
            </div>
        `;
    }
    stopPodcastPlayback();
    const playerSec = document.getElementById('nb-podcast-player-section');
    if (playerSec) playerSec.style.display = 'none';
};

window.toggleNotebookTextInput = function() {
    const box = document.getElementById('nb-text-input-box');
    if (box) box.style.display = (box.style.display === 'none' ? 'block' : 'none');
};

window.handleNotebookRawText = function() {
    const txt = document.getElementById('nb-raw-text').value.trim();
    if (!txt) return alert("يرجى كتابة أو لصق النص أولاً!");
    const wordCount = txt.split(/\s+/).length;
    window.notebookDoc = {
        title: "مذكرة نصية يدوية",
        text: txt,
        pages: 1,
        words: wordCount
    };
    renderNotebookDocInfo();
    document.getElementById('nb-text-input-box').style.display = 'none';
    generateNotebookSummary();
};

window.loadNotebookDemo = function(demoKey) {
    let demoTitle = "";
    let demoText = "";
    if (demoKey === 'atomic_habits') {
        demoTitle = "كتاب العادات الذرية (Atomic Habits) - جيمس كلير";
        demoText = `
العادات الذرية: تغييرات صغيرة تؤدي لنتائج مذهلة
المؤلف: جيمس كلير

الفكرة الجوهرية:
إذا تحسنت بنسبة 1% يومياً لمدة سنة، ستكون أفضل بـ 37 مرة في نهاية العام. بينما إذا تراجعت بنسبة 1% يومياً، ستهبط إلى الصفر تقريباً. العادات هي الفائدة المركبة للتحسين الذاتي.

القوانين الأربعة لتغيير السلوك:
1. القانون الأول (الإشارة): اجعلها واضحة (Make it Obvious). حدد وقتاً ومكاناً ثابتاً للعادة، واستخدم استراتيجية تكديس العادات (Habit Stacking).
2. القانون الثاني (الجاذبية): اجعلها جذابة (Make it Attractive). اربط العادة التي تحتاج لفعلها بعادة تحب فعلها.
3. القانون الثالث (السهولة): اجعلها سهلة (Make it Easy). قلل الاحتكاك، واعتمد قاعدة الدقيقتين (ابدأ العادة في أقل من دقيقتين).
4. القانون الرابع (المكافأة): اجعلها مشبعة (Make it Satisfying). ما يُكافأ يُكرر، وما يُعاقب يُتجنب.

مفهوم الهوية (Identity-based Habits):
التغيير الحقيقي يبدأ بتغيير هويتك وليس أهدافك. لا تقل "أريد قراءة كتاب"، بل قل "أنا قارئ". كل فعل تفعله هو بمثابة صوت ترشيح لصالح الشخص الذي ترغب في أن تكونه.
        `.trim();
    } else {
        demoTitle = "ملزمة الأحياء: تركيب الخلية ووظائف العضيات";
        demoText = `
الوحدة الأولى: الخلية ووظائف الحياة
الخلية هي وحدة البناء والوظيفة في جميع الكائنات الحية.

أهم عضيات الخلية:
1. الغشاء البلازمي (Plasma Membrane): غشاء شبه منفذ ينظم مرور المواد من وإلى الخلية بخاصية النفاذية الاختيارية.
2. النواة (Nucleus): مركز التحكم والعمليات الحيوية، تحتوي على المادة الوراثية (DNA) والنوية المسؤولة عن تكوين الريبوسومات.
3. الميتوكوندريا (Mitochondria): مصنع الطاقة في الخلية ومقر التنفس الخلوي لإنتاج جزيئات ATP.
4. الشبكة الإندوبلازمية: خشنة (بها ريبوسومات لبناء البروتين) وملساء (لبناء الدهون والتخلص من السموم).
5. جهاز جولجي (Golgi Apparatus): يعمل على تعديل وتغليف وتوزيع البروتينات.
6. البلاستيدات الخضراء (في الخلية النباتية فقط): مقر عملية البناء الضوئي لاحتوائها على صبغة الكلوروفيل.

الفروق الجوهرية بين الخلية النباتية والحيوانية:
- الخلية النباتية تمتلك جداراً خلوياً من السيليلوز وبلاستيدات خضراء وفجوة عصارية كبيرة.
- الخلية الحيوانية لا تحتوي على جدار خلوي وتحتوي على جسم مركزي (سنتروسوم) لانقسام الخلية.
        `.trim();
    }

    window.notebookDoc = {
        title: demoTitle,
        text: demoText,
        pages: 3,
        words: demoText.split(/\s+/).length
    };
    renderNotebookDocInfo();
    switchNotebookTab('nb-summary-tab');
    generateNotebookSummary();
};

window.switchNotebookTab = function(tabId) {
    document.querySelectorAll('.nb-nav-tabs .nb-tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.nb-tab-pane').forEach(pane => pane.classList.remove('active'));
    
    const targetPane = document.getElementById(tabId);
    if (targetPane) targetPane.classList.add('active');

    const btns = document.querySelectorAll('.nb-nav-tabs .nb-tab-btn');
    if (tabId === 'nb-summary-tab' && btns[0]) btns[0].classList.add('active');
    if (tabId === 'nb-chat-tab' && btns[1]) btns[1].classList.add('active');
    if (tabId === 'nb-podcast-tab' && btns[2]) btns[2].classList.add('active');
};

// 2. Summary Generation
window.generateNotebookSummary = async function() {
    if (!window.notebookDoc || !window.notebookDoc.text) {
        return alert("يرجى رفع ملف PDF أو اختيار درس تجريبي أولاً!");
    }

    const loader = document.getElementById('nb-summary-loading');
    const contentBox = document.getElementById('nb-summary-content');
    const btn = document.getElementById('nb-generate-summary-btn');

    if (loader) loader.style.display = 'block';
    if (btn) btn.disabled = true;

    const sampleText = window.notebookDoc.text.slice(0, 12000);
    const prompt = `أنت أفضل معلم ومساعد دراسي للطلاب على غرار نظام Google NotebookLM.
مهمتك: قراءة وتحليل هذا المحتوى الدراسي وإعداد تقرير مذاكرة احترافي، مريح جداً للعين، ومنظم بأعلى دقة.

الملف: "${window.notebookDoc.title}"
المحتوى:
"""
${sampleText}
"""

⚠️ تعليمات التنسيق الإلزامية لمظهر رائع ومريح للعين:
1. ❌ ممنوع منعاً باتاً استخدام جداول الماركداون (| جدول |) نهائياً، لأنها تظهر مشوهة ومكسرة على الموبايل!
2. ❌ ممنوع كتابة أي كلمات إنجليزية وسط العناوين أو الجمل العربية لمنع تشوه النصوص وعكس اتجاه الكلمات.
3. ✅ استخدم القوائم النقطية المنظمة، والأسطر المتباعدة، والعناوين الواضحة، والرموز التعبيرية المناسبة.

المطلوب إخراجه بالتحديد بهذا الهيكل:

## 📌 الفكرة العامة والملخص الشامل
(اكتب فقرة تمهيدية تشرح لب الموضوع ببساطة، ثم 3 إلى 5 نقاط جوهرية توضح أركان الدرس).

## 🧠 المفاهيم والمصطلحات الأساسية
(قائمة بكل مصطلح هام تم تعريفه في الدرس، مع شرح مبسط له في سطر واضح ومريح للقراءة).
* 🔹 **المصطلح الأول**: الشرح والتعريف بأسلوب سهل.
* 🔹 **المصطلح الثاني**: الشرح والتعريف بأسلوب سهل.

## 🎯 أهم 5 أسئلة متوقعة في الامتحان مع الإجابة النموذجية
(صيغة أسئلة امتحانات ذكية تقيس الفهم، وتحت كل سؤال إجابته النموذجية الوافية).
1. ❓ **السؤال الأول**: نص السؤال؟
   - ✍️ **الإجابة النموذجية**: تفاصيل الإجابة بوضوح وتنسيق مرتب.
2. ❓ **السؤال الثاني**: نص السؤال؟
   - ✍️ **الإجابة النموذجية**: تفاصيل الإجابة بوضوح وتنسيق مرتب.

## 💡 نصيحة ذهبية للحفظ والتفوق
(استراتيجية عملية وسريعة لتثبيت هذا الدرس في الذاكرة وعدم نسيانه).
`;

    const nbSumAnim = createSmoothStreamAnimator((shown) => {
        if (contentBox) {
            contentBox.className = "card ai-formatted-report";
            const display = shown + " ✍️";
            contentBox.innerHTML = (typeof marked !== 'undefined' && marked.parse) ? marked.parse(display) : `<pre style="white-space:pre-wrap; font-family:inherit;">${escapeHtml(display)}</pre>`;
        }
    });

    try {
        let nbSumStarted = false;
        const result = await callGeminiAPI([{ text: prompt }], {
            silent: true,
            useAssistantPrompt: true,
            model: "gemini-3.5-flash-lite",
            onChunk: (partial) => {
                if (!nbSumStarted) {
                    nbSumStarted = true;
                    if (loader) loader.style.display = 'none';
                }
                nbSumAnim.feed(partial);
            }
        });
        if (result && contentBox) {
            await nbSumAnim.drain();
            contentBox.className = "card ai-formatted-report";
            if (typeof marked !== 'undefined') {
                contentBox.innerHTML = marked.parse(result);
            } else {
                contentBox.innerHTML = `<pre style="white-space:pre-wrap; font-family:inherit;">${escapeHtml(result)}</pre>`;
            }
        } else if (contentBox) {
            nbSumAnim.cancel();
            contentBox.className = "card";
            contentBox.innerHTML = buildAiErrorCardHtml("تعذر تلخيص الملف", window.lastAiServerError || "السيرفر مشغول دلوقتي، جرّب تاني بعد شوية.", "generateNotebookSummary()");
        }
    } catch(e) {
        nbSumAnim.cancel();
        console.error("Summary error:", e);
        if (contentBox) {
            contentBox.className = "card";
            contentBox.innerHTML = buildAiErrorCardHtml("تعذر تلخيص الملف", window.lastAiServerError || e, "generateNotebookSummary()");
        }
    } finally {
        if (loader) loader.style.display = 'none';
        if (btn) btn.disabled = false;
    }
};

// 3. Chat with Document
window.handleNotebookChatSubmit = async function(e) {
    if (e) e.preventDefault();
    const input = document.getElementById('nb-chat-input');
    const q = input.value.trim();
    if (!q) return;

    if (!window.notebookDoc || !window.notebookDoc.text) {
        return alert("يرجى رفع ملف PDF أو اختيار درس تجريبي أولاً!");
    }

    input.value = '';
    appendNotebookChatMessage('user', q);

    const chatBox = document.getElementById('nb-chat-messages');
    const typingId = 'nb-typing-' + Date.now();
    const typingDiv = document.createElement('div');
    typingDiv.className = 'nb-msg nb-msg-ai';
    typingDiv.id = typingId;
    typingDiv.innerHTML = `
        <div class="nb-msg-avatar"><i class="fa-solid fa-robot"></i></div>
        <div class="nb-msg-bubble" style="opacity:0.7;">جارِ البحث في صفحات الكتاب... ✍️</div>
    `;
    chatBox.appendChild(typingDiv);
    chatBox.scrollTop = chatBox.scrollHeight;

    const sampleText = window.notebookDoc.text.slice(0, 10000);
    const prompt = `أنت مساعد ومدرس دراسي ذكي للطلاب على غرار Google NotebookLM.
مهمتك هي الإجابة عن سؤال الطالب بناءً على محتوى الكتاب المرفق فقط:
الكتاب: "${window.notebookDoc.title}"
المحتوى:
"""
${sampleText}
"""

سؤال الطالب: "${q}"

التعليمات:
- اعتمد فقط على المحتوى المرفق واستشهد بالنص أو الصفحات إن كانت واضحة.
- بسّط الشرح واجعله مفيداً للطالب.
- إذا لم تكن الإجابة موجودة بوضوح في النص المرفق، اكتب بوضوح: «مش لاقي المعلومة دي في الملف» ولا تخترع أي معلومة غير موجودة فيه.`;

    const typingBubble = typingDiv.querySelector('.nb-msg-bubble');
    const nbChatAnim = createSmoothStreamAnimator((shown) => {
        if (!typingBubble) return;
        const display = shown + " ✍️";
        typingBubble.innerHTML = (typeof marked !== 'undefined') ? marked.parse(display) : escapeHtml(display).replace(/\n/g, '<br>');
        if (chatBox) chatBox.scrollTop = chatBox.scrollHeight;
    });

    try {
        let nbChatStarted = false;
        const res = await callGeminiAPI([{ text: prompt }], {
            silent: true,
            useAssistantPrompt: true,
            model: "gemini-3.5-flash-lite",
            onChunk: (partial) => {
                if (!typingBubble) return;
                if (!nbChatStarted) {
                    nbChatStarted = true;
                    typingBubble.style.opacity = '1';
                }
                nbChatAnim.feed(partial);
            }
        });
        const typingElem = document.getElementById(typingId);
        if (res && typingElem && typingBubble) {
            await nbChatAnim.drain();
            typingElem.removeAttribute('id');
            typingBubble.style.opacity = '1';
            typingBubble.innerHTML = (typeof marked !== 'undefined') ? marked.parse(res) : escapeHtml(res).replace(/\n/g, '<br>');
            if (chatBox) chatBox.scrollTop = chatBox.scrollHeight;
        } else {
            nbChatAnim.cancel();
            if (typingElem) typingElem.remove();
            appendNotebookChatMessage('ai', localizeAiErrorArabic(window.lastAiServerError));
        }
    } catch(err) {
        nbChatAnim.cancel();
        const typingElem = document.getElementById(typingId);
        if (typingElem) typingElem.remove();
        appendNotebookChatMessage('ai', localizeAiErrorArabic(window.lastAiServerError || err));
    }
};

window.askNotebookQuick = function(promptText) {
    const input = document.getElementById('nb-chat-input');
    if (input) {
        input.value = promptText;
        handleNotebookChatSubmit();
    }
};

window.appendNotebookChatMessage = function(role, text) {
    const chatBox = document.getElementById('nb-chat-messages');
    if (!chatBox) return;

    const div = document.createElement('div');
    div.className = `nb-msg nb-msg-${role}`;
    const avatar = role === 'user' ? '<i class="fa-solid fa-user-graduate"></i>' : '<i class="fa-solid fa-robot"></i>';
    const parsedText = (typeof marked !== 'undefined' && role === 'ai') ? marked.parse(text) : escapeHtml(text).replace(/\n/g, '<br>');

    div.innerHTML = `
        <div class="nb-msg-avatar">${avatar}</div>
        <div class="nb-msg-bubble">${parsedText}</div>
    `;
    chatBox.appendChild(div);
    chatBox.scrollTop = chatBox.scrollHeight;
};

window.clearNotebookChat = function() {
    const chatBox = document.getElementById('nb-chat-messages');
    if (chatBox) {
        chatBox.innerHTML = `
            <div class="nb-msg nb-msg-ai">
                <div class="nb-msg-avatar"><i class="fa-solid fa-robot"></i></div>
                <div class="nb-msg-bubble">
                    تم مسح المحادثة. أنا جاهز لأي سؤال جديد عن محتوى الكتاب! 📚
                </div>
            </div>
        `;
    }
};

// ====== Notebook AI Podcast Engine (Audio & Speech Synthesis) ======
let currentPodcastAudio = null;
let currentPodcastUtterance = null;
let cachedArabicVoices = [];

function updateArabicVoices() {
    if (!('speechSynthesis' in window)) return [];
    try {
        const all = window.speechSynthesis.getVoices() || [];
        cachedArabicVoices = all.filter(v => {
            if (!v || !v.lang) return false;
            const l = v.lang.toLowerCase();
            return l.startsWith('ar') || l.includes('ar-') || l.includes('ara') || l.includes('arb') || (v.name && /arabic|عربي/i.test(v.name));
        });
    } catch(e) {
        cachedArabicVoices = [];
    }
    return cachedArabicVoices;
}

if ('speechSynthesis' in window) {
    updateArabicVoices();
    window.speechSynthesis.onvoiceschanged = updateArabicVoices;
}

function cleanTextForSpeech(text) {
    return cleanAndPrepareHumanSpeech(text);
}

function splitTextIntoTTSChunks(text, maxLength = 120) {
    if (!text) return [];
    if (text.length <= maxLength) return [text];

    const chunks = [];
    const sentences = text.split(/([،,؛;.\n!?؟]+)/);
    let current = '';

    for (let i = 0; i < sentences.length; i++) {
        const part = sentences[i];
        if (!part) continue;
        if ((current + part).length <= maxLength) {
            current += part;
        } else {
            if (current.trim()) chunks.push(current.trim());
            if (part.length <= maxLength) {
                current = part;
            } else {
                const words = part.split(' ');
                current = '';
                for (const word of words) {
                    if ((current + ' ' + word).length <= maxLength) {
                        current = current ? (current + ' ' + word) : word;
                    } else {
                        if (current.trim()) chunks.push(current.trim());
                        current = word;
                    }
                }
            }
        }
    }
    if (current.trim()) chunks.push(current.trim());
    return chunks;
}

function getBestArabicVoice(isFemale = false) {
    if (!cachedArabicVoices || cachedArabicVoices.length === 0) {
        updateArabicVoices();
    }
    if (!cachedArabicVoices || cachedArabicVoices.length === 0) return null;

    if (isFemale) {
        const female = cachedArabicVoices.find(v => {
            const str = ((v.name || '') + ' ' + (v.voiceURI || '')).toLowerCase();
            return /female|hoda|salma|zeina|laila|maryam|zari|mona|nada|sara|fatima|nour|yasmin|wafa|leila|wavenet-a|wavenet-b|standard-a|standard-b/i.test(str);
        });
        if (female) return female;
        if (cachedArabicVoices.length > 1) return cachedArabicVoices[1];
    } else {
        const male = cachedArabicVoices.find(v => {
            const str = ((v.name || '') + ' ' + (v.voiceURI || '')).toLowerCase();
            return /male|naayf|tarik|maged|shakir|omar|hamed|ali|ahmed|youssef|kareem|wavenet-c|wavenet-d|standard-c|standard-d/i.test(str);
        });
        if (male) return male;
        return cachedArabicVoices[0];
    }
    return cachedArabicVoices[0];
}

function stopPodcastCurrentAudio() {
    if (currentPodcastAudio) {
        try {
            currentPodcastAudio.onended = null;
            currentPodcastAudio.onerror = null;
            currentPodcastAudio.pause();
            currentPodcastAudio.currentTime = 0;
            currentPodcastAudio.src = '';
        } catch(e) {}
        currentPodcastAudio = null;
    }
    if ('speechSynthesis' in window) {
        try {
            window.speechSynthesis.cancel();
        } catch(e) {}
    }
    currentPodcastUtterance = null;
}

function playViaSpeechSynthesis(text, speaker, speed, onDone) {
    if (!('speechSynthesis' in window)) {
        if (onDone) setTimeout(onDone, 500);
        return;
    }

    const isSara = (speaker === 'سارة');
    const bestVoice = getBestArabicVoice(isSara);
    if (!bestVoice) {
        // STRICT: Never use English system voice to read Arabic text!
        console.warn("No native Arabic TTS voice on device; avoiding English accent gibberish.");
        if (onDone) setTimeout(onDone, 1200);
        return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = bestVoice;
    utterance.lang = bestVoice.lang;

    const baseSpeed = speed || 1.0;
    if (isSara) {
        utterance.pitch = bestVoice ? 1.08 : 1.12;
        utterance.rate = baseSpeed * 0.98;
    } else {
        utterance.pitch = bestVoice ? 0.94 : 0.90;
        utterance.rate = baseSpeed * 0.92;
    }

    utterance.onend = () => {
        // Natural studio conversation pause between speakers (450ms)
        setTimeout(() => {
            if (window.notebookPodcast.isPlaying && onDone) onDone();
        }, 450);
    };

    utterance.onerror = (e) => {
        if (e.error === 'interrupted' || e.error === 'canceled') {
            return; // Normal cancel/stop, DO NOT auto-advance
        }
        console.warn("SpeechSynthesis error:", e.error);
        if (window.notebookPodcast.isPlaying) {
            setTimeout(() => {
                if (window.notebookPodcast.isPlaying && onDone) onDone();
            }, 600);
        }
    };

    currentPodcastUtterance = utterance;

    // In Chromium, small delay after cancel ensures utterance is not immediately killed
    setTimeout(() => {
        if (!window.notebookPodcast.isPlaying) return;
        try {
            window.speechSynthesis.speak(utterance);
        } catch(err) {
            console.error("Speak error:", err);
        }
    }, 50);
}

function playGoogleTTS(text, speaker, speed, onDone, onError) {
    const chunks = splitTextIntoTTSChunks(text, 120);
    if (chunks.length === 0) {
        if (onDone) setTimeout(onDone, 500);
        return;
    }

    let chunkIdx = 0;
    let fallbackTriggered = false;

    function triggerFallback() {
        if (fallbackTriggered) return;
        fallbackTriggered = true;
        if (onError) onError();
    }

    function playNextChunk() {
        if (!window.notebookPodcast.isPlaying) return;
        if (chunkIdx >= chunks.length) {
            // Natural pause between sentences (500ms)
            setTimeout(() => {
                if (window.notebookPodcast.isPlaying && onDone) onDone();
            }, 500);
            return;
        }

        const chunk = chunks[chunkIdx];
        chunkIdx++;

        const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=ar&client=tw-ob&q=${encodeURIComponent(chunk)}`;
        const audio = new Audio();
        audio.referrerPolicy = 'no-referrer';
        audio.src = url;
        currentPodcastAudio = audio;

        const isSara = (speaker === 'سارة');
        const baseRate = speed || 1.0;
        audio.playbackRate = isSara ? (baseRate * 1.04) : (baseRate * 0.94);
        try {
            audio.preservesPitch = false;
        } catch(e) {}

        audio.onended = () => {
            // Short pause between chunks of the same sentence
            setTimeout(playNextChunk, 200);
        };

        audio.onerror = (err) => {
            console.warn("Google TTS audio error, switching to SpeechSynthesis fallback:", err);
            triggerFallback();
        };

        const playPromise = audio.play();
        if (playPromise !== undefined) {
            playPromise.catch(e => {
                console.warn("Audio play() blocked or failed:", e);
                triggerFallback();
            });
        }
    }

    playNextChunk();
}

function parsePodcastDialogue(raw) {
    if (!raw) return [];
    let dialogue = [];

    const jsonMatch = raw.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
        let jsonStr = jsonMatch[0];
        try {
            jsonStr = jsonStr.replace(/"speaker"\s*:\s*([^"\s,}\]]+)/gi, (m, val) => {
                const clean = val.replace(/["']/g, '').trim();
                return `"speaker": "${clean}"`;
            });
            jsonStr = jsonStr.replace(/,\s*([}\]])/g, '$1');
            const parsed = JSON.parse(jsonStr);
            if (Array.isArray(parsed) && parsed.length > 0) {
                return parsed.map(d => {
                    const spk = (d.speaker && (d.speaker.includes('سارة') || d.speaker.toLowerCase().includes('sara'))) ? 'سارة' : 'أحمد';
                    let txt = String(d.text || d.line || d.message || '').replace(/[\r\n]+/g, ' ').trim();
                    txt = txt.replace(/^[\*\_\s]*\[?(?:أحمد|سارة|Ahmed|Sara)\]?[\*\_\s]*[:\-]\s*/i, '');
                    txt = txt.replace(/[\*\_`#]/g, '');
                    return { speaker: spk, text: txt };
                }).filter(d => d.text.length > 0);
            }
        } catch (e) {
            console.warn("JSON.parse error in podcast parser, falling back to regex:", e);
        }
    }

    const objRegex = /\{\s*["']?speaker["']?\s*:\s*["']?([^"',}]+)["']?\s*,\s*["']?text["']?\s*:\s*["']([\s\S]*?)["']\s*\}/gi;
    let match;
    while ((match = objRegex.exec(raw)) !== null) {
        const spk = match[1].includes('سارة') ? 'سارة' : 'أحمد';
        let txt = match[2].replace(/[\r\n]+/g, ' ').trim();
        txt = txt.replace(/^[\*\_\s]*\[?(?:أحمد|سارة|Ahmed|Sara)\]?[\*\_\s]*[:\-]\s*/i, '');
        txt = txt.replace(/[\*\_`#]/g, '');
        if (txt) dialogue.push({ speaker: spk, text: txt });
    }
    if (dialogue.length > 0) return dialogue;

    const lines = raw.split('\n');
    for (let line of lines) {
        line = line.trim();
        if (!line) continue;
        if (line.includes('أحمد') && (line.includes(':') || line.includes('-') || line.includes(']'))) {
            let cleanText = line.replace(/.*أحمد.*?[:\-\]]\s*/, '').replace(/["'}\]]/g, '').trim();
            cleanText = cleanText.replace(/[\*\_`#]/g, '');
            if (cleanText) dialogue.push({ speaker: 'أحمد', text: cleanText });
        } else if (line.includes('سارة') && (line.includes(':') || line.includes('-') || line.includes(']'))) {
            let cleanText = line.replace(/.*سارة.*?[:\-\]]\s*/, '').replace(/["'}\]]/g, '').trim();
            cleanText = cleanText.replace(/[\*\_`#]/g, '');
            if (cleanText) dialogue.push({ speaker: 'سارة', text: cleanText });
        }
    }
    return dialogue;
}

window.generateNotebookPodcast = async function() {
    if (!window.notebookDoc || !window.notebookDoc.text) {
        return alert("يرجى تصوير كتابك الورقي أو رفع ملف PDF أو اختيار درس تجريبي أولاً!");
    }

    const loader = document.getElementById('nb-podcast-loading');
    const playerSec = document.getElementById('nb-podcast-player-section');
    const btn = document.getElementById('nb-generate-podcast-btn');

    if (loader) loader.style.display = 'block';
    if (playerSec) playerSec.style.display = 'none';
    if (btn) btn.disabled = true;

    stopPodcastPlayback();

    const sampleText = window.notebookDoc.text.slice(0, 10000);
    const prompt = `أنت مخرج ومؤلف حلقات بودكاست إذاعية حوارية ذكية جداً للطلاب مستوحاة من خاصية Audio Overview في Google NotebookLM.
حوّل محتوى هذا الملف الدراسي إلى حلقة بودكاست إذاعية تفاعلية ممتعة وشيقة جداً بين شخصين، بترتيب حواري إذاعي متقن ومحكم:
- [أحمد]: طالب ذكي متسائل، يبدأ الحلقة بترحيب حماسي بالمستمعين، يسأل بفضول، ويبحث عن التبسيط والأمثلة العملية وأهم ما يأتي في الامتحانات.
- [سارة]: معلمة وباحثة خبيرة ذكية، تشرح بأسلوب واقعي مشوق، تعطي أمثلة حية، وتبين الفخاخ والأخطاء الشائعة في الدرس.

الملف: "${window.notebookDoc.title}"
المحتوى:
"""
${sampleText}
"""

ترتيب وتوزيع الحوار الإذاعي (صارم جداً):
1. يبدأ الحوار دائماً بـ [أحمد] يرحب بالطلاب ويعلن اسم الدرس بحماس.
2. ترد [سارة] بتلخيص الفكرة العامة للدرس في جملة مشوقة.
3. التبادل بالتناوب الصارم: أحمد -> سارة -> أحمد -> سارة (ممنوع أن يتحدث نفس الشخص مرتين متتاليتين).
4. يناقش الحوار أهم 3 نقاط في الدرس مع التركيز على المفاهيم المتوقعة في الامتحانات.
5. تنتهي الحلقة بختام تحفيزي قصير ومشجع من الطرفين.

قواعد صارمة للنطق وجودة الصوت:
1. اكتب الحوار باللغة العربية الفصحى الواضحة والسهلة فقط.
2. ممنوع تماماً كتابة أي حروف أو كلمات أو اختصارات باللغة الإنجليزية أو اللاتينية داخل الحوار (مثل: NGC أو DNA أو أسماء بين قوسين). أي مصطلح اكتبه معرباً بالكامل بحروف عربية فقط.
3. اجعل الجمل مركزة وقصيرة (من 12 إلى 22 كلمة في الجملة)، حتى يكون الإلقاء الإذاعي طبيعياً ومريحاً للأذن.
4. لا تضع أي رموز تعبيرية (إيموجي) أو رموز مثل النجوم والشرطات أو وصف للحركات مثل (يضحك) أو (مبتسمة) داخل نص الجملة.

المطلوب الإرجاع كـ JSON ARRAY حصراً بالصيغة التالية (بدون أي نصوص خارج الـ JSON):
[
  {"speaker": "أحمد", "text": "أهلاً بكم يا أصدقائي في حلقة جديدة من بودكاست المذاكرة الذكية، اليوم معنا درس رائع ومهم جداً..."},
  {"speaker": "سارة", "text": "أهلاً يا أحمد وأهلاً بكل الطلاب، والسر في هذا الدرس هو فهم الفكرة الأساسية أولاً..."},
  {"speaker": "أحمد", "text": "جميل جداً يا سارة، ما هي أهم نقطة يحتاج الطالب التركيز عليها هنا؟"},
  {"speaker": "سارة", "text": "النقطة الأولى والجوهرية هي..."}
]

اكتب حواراً من 8 إلى 10 جمل ممتعة ومفيدة جداً بالعربية فقط. أرجع الـ JSON حصراً.`;

    const existingPodcastErr = document.getElementById('nb-podcast-error');
    if (existingPodcastErr) existingPodcastErr.remove();

    try {
        let raw = await callGeminiAPI([{ text: prompt }], { silent: true, model: "gemini-3.5-flash-lite" });
        if (!raw) throw new Error(window.lastAiServerError || "لم يصل رد من سيرفر الذكاء الاصطناعي");

        let dialogueArray = parsePodcastDialogue(raw);
        if (!dialogueArray || dialogueArray.length === 0) {
            throw new Error("لم يتمكن الذكاء الاصطناعي من تنسيق حوار البودكاست بشكل صحيح. يرجى المحاولة مرة أخرى.");
        }

        window.notebookPodcast.dialogue = dialogueArray;
        window.notebookPodcast.currentIndex = 0;

        renderPodcastTranscript();
        if (playerSec) playerSec.style.display = 'block';

        // Provide a clear ready banner and let the user click to start (preserves browser audio gesture)
        updatePodcastUIPlaying(false);
    } catch(err) {
        console.error("Podcast generation error:", err);
        window.notebookPodcast.dialogue = [];
        window.notebookPodcast.currentIndex = 0;
        if (playerSec) playerSec.style.display = 'none';
        const friendlyErr = localizeAiErrorArabic(window.lastAiServerError || err);
        if (playerSec && playerSec.parentNode) {
            const errWrap = document.createElement('div');
            errWrap.id = 'nb-podcast-error';
            errWrap.style.marginTop = '16px';
            errWrap.innerHTML = buildAiErrorCardHtml('تعذر توليد البودكاست الصوتي', friendlyErr, 'generateNotebookPodcast()');
            playerSec.parentNode.insertBefore(errWrap, playerSec);
        } else {
            alert(friendlyErr);
        }
    } finally {
        if (loader) loader.style.display = 'none';
        if (btn) btn.disabled = false;
    }
};

window.renderPodcastTranscript = function() {
    const list = document.getElementById('nb-transcript-lines');
    if (!list) return;
    list.innerHTML = '';

    window.notebookPodcast.dialogue.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = `nb-transcript-line`;
        div.id = `nb-line-${index}`;
        const icon = item.speaker === 'أحمد' ? '👨‍🎓' : '👩‍🏫';
        const color = item.speaker === 'أحمد' ? '#00e5ff' : '#ff007f';
        div.innerHTML = `<strong style="color:${color}; font-size:0.95rem;">${icon} ${escapeHtml(item.speaker)}:</strong> <span style="line-height:1.6;">${escapeHtml(item.text)}</span>`;
        div.onclick = () => {
            window.notebookPodcast.isPlaying = true;
            playPodcastSentence(index);
        };
        list.appendChild(div);
    });
};

window.togglePodcastPlayback = function() {
    if (window.notebookPodcast.isPlaying) {
        pausePodcastPlayback();
    } else {
        startPodcastPlayback();
    }
};

window.startPodcastPlayback = function() {
    window.notebookPodcast.isPlaying = true;
    updatePodcastUIPlaying(true);
    playPodcastSentence(window.notebookPodcast.currentIndex);
};

window.pausePodcastPlayback = function() {
    window.notebookPodcast.isPlaying = false;
    stopPodcastCurrentAudio();
    updatePodcastUIPlaying(false);
};

window.stopPodcastPlayback = function() {
    window.notebookPodcast.isPlaying = false;
    window.notebookPodcast.currentIndex = 0;
    stopPodcastCurrentAudio();
    updatePodcastUIPlaying(false);
    clearSpeakerHighlight();
    document.querySelectorAll('.nb-transcript-line').forEach(l => l.classList.remove('active'));
};

window.skipPodcastSentence = function(dir) {
    let next = window.notebookPodcast.currentIndex + dir;
    if (next < 0) next = 0;
    if (next >= window.notebookPodcast.dialogue.length) {
        stopPodcastPlayback();
        return;
    }
    playPodcastSentence(next);
};

window.changePodcastSpeed = function(speed) {
    window.notebookPodcast.speed = parseFloat(speed) || 1.0;
    if (window.notebookPodcast.isPlaying) {
        playPodcastSentence(window.notebookPodcast.currentIndex);
    }
};

window.playPodcastSentence = function(index) {
    if (!window.notebookPodcast.dialogue || index >= window.notebookPodcast.dialogue.length) {
        stopPodcastPlayback();
        return;
    }

    stopPodcastCurrentAudio();
    window.notebookPodcast.currentIndex = index;
    const item = window.notebookPodcast.dialogue[index];

    document.querySelectorAll('.nb-transcript-line').forEach(l => l.classList.remove('active'));
    const lineElem = document.getElementById(`nb-line-${index}`);
    if (lineElem) {
        lineElem.classList.add('active');
        lineElem.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    highlightSpeaker(item.speaker);
    updatePodcastUIPlaying(true);

    const cleanText = cleanTextForSpeech(item.text);
    if (!cleanText) {
        if (window.notebookPodcast.isPlaying) window.skipPodcastSentence(1);
        return;
    }

    const onDone = () => {
        if (window.notebookPodcast.isPlaying) {
            window.skipPodcastSentence(1);
        }
    };

    // Primary: Google Natural Arabic Audio (with no-referrer)
    // Fallback: Safe SpeechSynthesis
    playGoogleTTS(
        cleanText,
        item.speaker,
        window.notebookPodcast.speed,
        onDone,
        () => {
            playViaSpeechSynthesis(cleanText, item.speaker, window.notebookPodcast.speed, onDone);
        }
    );
};

window.highlightSpeaker = function(speaker) {
    const ahmed = document.getElementById('speaker-ahmed');
    const sara = document.getElementById('speaker-sara');
    if (ahmed) ahmed.classList.remove('speaking');
    if (sara) sara.classList.remove('speaking');

    if (speaker === 'أحمد' && ahmed) {
        ahmed.classList.add('speaking');
        ahmed.style.opacity = '1';
        if (sara) sara.style.opacity = '0.55';
    }
    if (speaker === 'سارة' && sara) {
        sara.classList.add('speaking');
        sara.style.opacity = '1';
        if (ahmed) ahmed.style.opacity = '0.55';
    }
};

window.clearSpeakerHighlight = function() {
    const ahmed = document.getElementById('speaker-ahmed');
    const sara = document.getElementById('speaker-sara');
    if (ahmed) {
        ahmed.classList.remove('speaking');
        ahmed.style.opacity = '1';
    }
    if (sara) {
        sara.classList.remove('speaking');
        sara.style.opacity = '1';
    }
};

window.updatePodcastUIPlaying = function(isPlaying) {
    const playIcon = document.getElementById('nb-play-icon');
    const waveBox = document.getElementById('nb-wave-box');
    if (playIcon) {
        playIcon.className = isPlaying ? 'fa-solid fa-pause' : 'fa-solid fa-play';
    }
    if (waveBox) {
        if (isPlaying) waveBox.classList.add('playing');
        else waveBox.classList.remove('playing');
    }
};


// ====== Data Transfer (Export & Import) ======
const EXCLUDED_BACKUP_KEYS = new Set([
    'study_gemini_api',
    'study_groq_api',
    'gemini_api_key',
    'study_is_admin',
    'study_admin_owner_userid',
    'study_admin_owner_email',
    '__proto__',
    'constructor',
    'prototype'
]);

const ARRAY_BACKUP_KEYS = new Set([
    'study_subjects',
    'study_classes',
    'study_tasks',
    'study_exams',
    'study_flashcards',
    'study_backlogs',
    'study_usage_logs',
    'study_audit_logs',
    'study_teacher_gradebook_students',
    'study_teacher_schedule',
    'study_published_exams'
]);

function getStudyAppDataPayload() {
    const payload = {};
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('study_') && !EXCLUDED_BACKUP_KEYS.has(k)) {
            payload[k] = localStorage.getItem(k);
        }
    }
    return payload;
}

window.openDataTransferModal = (mode = 'export') => {
    const modal = document.getElementById('data-transfer-modal');
    if (!modal) return;
    modal.style.display = 'flex';
    window.switchDataTab(mode);
};

window.closeDataTransferModal = () => {
    const modal = document.getElementById('data-transfer-modal');
    if (modal) modal.style.display = 'none';
};

window.switchDataTab = (tab) => {
    const exportSec = document.getElementById('data-export-section');
    const importSec = document.getElementById('data-import-section');
    const exportBtn = document.getElementById('tab-export-btn');
    const importBtn = document.getElementById('tab-import-btn');

    if (tab === 'export') {
        if (exportSec) exportSec.style.display = 'block';
        if (importSec) importSec.style.display = 'none';
        if (exportBtn) {
            exportBtn.style.background = '#2ed573';
            exportBtn.style.color = '#031024';
        }
        if (importBtn) {
            importBtn.style.background = 'var(--bg-color)';
            importBtn.style.color = 'var(--text-main)';
        }
    } else {
        if (exportSec) exportSec.style.display = 'none';
        if (importSec) importSec.style.display = 'block';
        if (importBtn) {
            importBtn.style.background = '#00e5ff';
            importBtn.style.color = '#031024';
        }
        if (exportBtn) {
            exportBtn.style.background = 'var(--bg-color)';
            exportBtn.style.color = 'var(--text-main)';
        }
    }
};

window.copyDataBackupCode = () => {
    const payload = getStudyAppDataPayload();
    const str = JSON.stringify(payload);
    const code = 'STUDYAPP:' + btoa(unescape(encodeURIComponent(str)));
    navigator.clipboard.writeText(code).then(() => {
        const msg = document.getElementById('export-success-msg');
        if (msg) {
            msg.style.display = 'block';
            setTimeout(() => { msg.style.display = 'none'; }, 4000);
        }
        alert('تم نسخ كود بياناتك بنجاح! 📋\nالآن افتح تطبيق الأندرويد واختر "استيراد واستعادة" ثم الصق الكود.');
    }).catch(() => {
        prompt('انسخ كود بياناتك من هنا:', code);
    });
};

window.downloadDataBackupFile = () => {
    const payload = getStudyAppDataPayload();
    const str = JSON.stringify(payload, null, 2);
    const blob = new Blob([str], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `study-app-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
};

window.handleBackupFileSelect = (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        const textarea = document.getElementById('import-data-code');
        if (textarea) textarea.value = e.target.result;
    };
    reader.readAsText(file);
};

window.applyDataImport = async () => {
    const textarea = document.getElementById('import-data-code');
    if (!textarea || !textarea.value.trim()) {
        alert('من فضلك الصق كود البيانات أولاً!');
        return;
    }
    let raw = textarea.value.trim();
    if (raw.length > 2 * 1024 * 1024) {
        alert('عفواً، حجم كود البيانات كبير جداً (الحد الأقصى 2 ميجابايت).');
        return;
    }
    let payload = null;

    try {
        if (raw.startsWith('STUDYAPP:')) {
            const b64 = raw.replace('STUDYAPP:', '').trim();
            const decoded = decodeURIComponent(escape(atob(b64)));
            if (decoded.length > 2 * 1024 * 1024) {
                alert('عفواً، حجم البيانات بعد فك التشفير يتجاوز الحد المسموح.');
                return;
            }
            payload = JSON.parse(decoded);
        } else {
            payload = JSON.parse(raw);
        }
    } catch (e) {
        console.error('Data import parse error:', e);
        alert('عفواً، كود البيانات غير صحيح أو تالف! يرجى التأكد من نسخه بالكامل.');
        return;
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        alert('عفواً، لا توجد بيانات صالحة داخل هذا الكود!');
        return;
    }

    let count = 0;
    for (const key of Object.keys(payload)) {
        if (!Object.prototype.hasOwnProperty.call(payload, key)) continue;
        if (key.length > 100 || !key.startsWith('study_') || EXCLUDED_BACKUP_KEYS.has(key)) continue;

        const val = payload[key];
        if (typeof val !== 'string' || val.length > 512 * 1024) continue;

        if (ARRAY_BACKUP_KEYS.has(key)) {
            try {
                const parsedArr = JSON.parse(val);
                if (!Array.isArray(parsedArr) || parsedArr.length > 5000) continue;
            } catch (e) {
                continue;
            }
        }

        localStorage.setItem(key, val);
        count++;
    }

    if (count === 0) {
        alert('لم يتم العثور على بيانات مذاكرة صالحة في هذا الكود!');
        return;
    }

    localStorage.removeItem('study_admin_owner_userid');
    localStorage.removeItem('study_admin_owner_email');
    if (auth && window.isAdminAuthenticated()) {
        try { await auth.signOut(); } catch (e) {}
    }

    alert(`تمت استعادة بياناتك بنجاح! (${count} عنصر تم تحديثه) 🎉\nسيتم تحديث التطبيق الآن لعرض بياناتك.`);
    window.location.reload();
};

// ====== Quran Wird Logic ======
function initQuranWird() {
    const goalDisplay = document.getElementById('quran-goal-display');
    const doneDisplay = document.getElementById('quran-done-display');
    const completeBtn = document.getElementById('btn-complete-quran');
    if (!goalDisplay || !doneDisplay) return;

    const todayDate = new Date().toISOString().slice(0, 10);
    const savedDate = localStorage.getItem('study_quran_date');
    let done = parseInt(localStorage.getItem('study_quran_done') || '0', 10);
    const goal = localStorage.getItem('study_quran_goal') || 'صفحة واحدة';
    const isCompleted = localStorage.getItem('study_quran_completed') === 'true';

    if (savedDate !== todayDate) {
        done = 0;
        localStorage.setItem('study_quran_date', todayDate);
        localStorage.setItem('study_quran_done', '0');
        localStorage.setItem('study_quran_completed', 'false');
    }

    goalDisplay.innerText = goal;
    doneDisplay.innerText = done.toString();

    if (completeBtn) {
        if (isCompleted && savedDate === todayDate) {
            completeBtn.innerHTML = '<i class="fa-solid fa-circle-check"></i> تم إتمام الورد 🎉';
            completeBtn.style.background = '#2ed573';
            completeBtn.disabled = true;
        } else {
            completeBtn.innerHTML = '<i class="fa-solid fa-check"></i> أتممت الورد';
            completeBtn.style.background = 'var(--success)';
            completeBtn.disabled = false;
        }
    }
}

window.updateQuranWird = function(delta) {
    const doneDisplay = document.getElementById('quran-done-display');
    const todayDate = new Date().toISOString().slice(0, 10);
    localStorage.setItem('study_quran_date', todayDate);

    let current = parseInt(localStorage.getItem('study_quran_done') || '0', 10);
    current = Math.max(0, current + delta);
    localStorage.setItem('study_quran_done', current.toString());

    if (doneDisplay) {
        doneDisplay.innerText = current.toString();
    }
};

window.completeQuranWird = function() {
    const todayDate = new Date().toISOString().slice(0, 10);
    localStorage.setItem('study_quran_date', todayDate);
    localStorage.setItem('study_quran_completed', 'true');
    if (window.logUsage) window.logUsage('📖 إتمام ورد القرآن اليومي', (localStorage.getItem('study_quran_done') || '1') + ' صفحة');
    if (typeof logAppActivity === 'function') {
        const pages = localStorage.getItem('study_quran_done') || '1';
        logAppActivity('student', 'spiritual', 'إتمام ورد القرآن اليومي 📖✨', 'أتم الطالب قراءة ورده القرآني اليومي بواقع (' + pages + ') صفحة.', { 'النوع': 'ورد القرآن الكريم', 'الصفحات': pages }, 'fa-solid fa-book-quran', '#a855f7');
    }

    const completeBtn = document.getElementById('btn-complete-quran');
    if (completeBtn) {
        completeBtn.innerHTML = '<i class="fa-solid fa-circle-check"></i> تقبل الله، تم إتمام الورد! 🤲';
        completeBtn.style.background = '#2ed573';
    }

    alert('تقبل الله منك وجعله في ميزان حسناتك! 📖✨ تم تسجيل إتمام وردك القرآني اليوم بنجاح.');
};

window.initQuranWird = initQuranWird;

document.addEventListener('DOMContentLoaded', () => {
    initQuranWird();

    const quranForm = document.getElementById('quran-form');
    if (quranForm) {
        quranForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const select = document.getElementById('quran-goal-select');
            const custom = document.getElementById('custom-quran-goal');
            let goal = select ? select.value : 'صفحة واحدة';
            if (goal === 'custom' && custom && custom.value.trim()) {
                goal = custom.value.trim();
            }
            localStorage.setItem('study_quran_goal', goal);
            const goalDisplay = document.getElementById('quran-goal-display');
            if (goalDisplay) goalDisplay.innerText = goal;
            window.closeModal('quran-modal');
            alert('تم حفظ هدف وردك القرآني بنجاح! 📖');
        });
    }
});
// =====================================================================
// === CHALLENGER GAMER DASHBOARD & INTERACTIVE CHALLENGES SYSTEM ===
// =====================================================================
const CHALLENGE_RANKS = [
    { minXP: 0, maxXP: 149, name: "مقاتل تركيز مبتدئ 🥉", nextRank: "صائد الدقائق والمذاكرة 🥈", targetXP: 150 },
    { minXP: 150, maxXP: 349, name: "صائد الدقائق والمذاكرة 🥈", nextRank: "فارس التركيز الخارق 🥇", targetXP: 350 },
    { minXP: 350, maxXP: 649, name: "فارس التركيز الخارق 🥇", nextRank: "قاهر زعيم المماطلة ⚔️", targetXP: 650 },
    { minXP: 650, maxXP: 999, name: "قاهر زعيم المماطلة ⚔️", nextRank: "أسطورة المذاكرة التي لا تُقهر 👑✨", targetXP: 1000 },
    { minXP: 1000, maxXP: Infinity, name: "أسطورة المذاكرة التي لا تُقهر 👑✨", nextRank: "القمة المطلقة 🌟", targetXP: 1000 }
];

function getChallengeXP() {
    return parseInt(localStorage.getItem('study_challenges_xp') || '0', 10);
}

function getCompletedChallengesCount() {
    return parseInt(localStorage.getItem('study_challenges_completed') || '0', 10);
}

function getCurrentRankInfo(xp) {
    for (let i = 0; i < CHALLENGE_RANKS.length; i++) {
        if (xp >= CHALLENGE_RANKS[i].minXP && xp <= CHALLENGE_RANKS[i].maxXP) {
            return CHALLENGE_RANKS[i];
        }
    }
    return CHALLENGE_RANKS[CHALLENGE_RANKS.length - 1];
}

function initChallengeDashboard() {
    if (typeof initCommitmentBalanceUI === 'function') initCommitmentBalanceUI();
    if (typeof initLivePulseSystem === 'function') initLivePulseSystem();
    if (typeof initDailyStreakSystem === 'function') initDailyStreakSystem();
    if (typeof initDailyQuestSystem === 'function') initDailyQuestSystem();
    if (typeof initCsiArena === 'function') initCsiArena();

    const xp = getChallengeXP();
    const completed = getCompletedChallengesCount();
    const rankInfo = getCurrentRankInfo(xp);

    const xpDisplay = document.getElementById('challenger-xp-display');
    const compDisplay = document.getElementById('challenger-completed-count');
    const rankNameDisplay = document.getElementById('challenger-current-rank-name');
    const nextRankBadge = document.getElementById('challenger-next-rank-badge-text');
    const progressDesc = document.getElementById('challenger-progress-desc');
    const progressPct = document.getElementById('challenger-progress-pct');
    const progressFill = document.getElementById('challenger-progress-fill');

    const customTitle = localStorage.getItem('study_active_custom_title');

    if (xpDisplay) xpDisplay.innerText = `${xp} XP`;
    if (compDisplay) compDisplay.innerText = completed;
    if (rankNameDisplay) {
        rankNameDisplay.innerText = customTitle ? `${rankInfo.name} | ${customTitle}` : rankInfo.name;
    }
    if (nextRankBadge) nextRankBadge.innerText = rankInfo.nextRank;

    if (progressDesc && progressPct && progressFill) {
        if (xp >= 1000) {
            progressDesc.innerText = "وصلت لأعلى رتبة! أسطورة المذاكرة 👑";
            progressPct.innerText = "100%";
            progressFill.style.width = "100%";
        } else {
            const rangeSpan = rankInfo.targetXP - rankInfo.minXP;
            const currentInSpan = xp - rankInfo.minXP;
            const pct = Math.min(100, Math.max(0, Math.round((currentInSpan / rangeSpan) * 100)));
            progressDesc.innerText = `التقدم نحو (${rankInfo.nextRank}) - باقي ${rankInfo.targetXP - xp} XP`;
            progressPct.innerText = `${pct}%`;
            progressFill.style.width = `${pct}%`;
        }
    }

    const isMuted = localStorage.getItem('study_challenges_sound_muted') === 'true';
    const soundIcon = document.getElementById('challenger-sound-icon');
    const soundLabel = document.getElementById('challenger-sound-label');
    if (soundIcon && soundLabel) {
        if (isMuted) {
            soundIcon.className = 'fa-solid fa-volume-xmark';
            soundIcon.style.color = '#ff4757';
            soundLabel.innerText = 'المؤثرات: مكتومة';
        } else {
            soundIcon.className = 'fa-solid fa-volume-high';
            soundIcon.style.color = '#00e5ff';
            soundLabel.innerText = 'المؤثرات: مفعلة';
        }
    }
}

function toggleChallengeSound() {
    const isMuted = localStorage.getItem('study_challenges_sound_muted') === 'true';
    localStorage.setItem('study_challenges_sound_muted', isMuted ? 'false' : 'true');
    initChallengeDashboard();
    if (isMuted) {
        playWebAudioChime('levelup');
    }
}

function playWebAudioChime(type = 'victory') {
    if (localStorage.getItem('study_challenges_sound_muted') === 'true') return;
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
            ctx.resume();
        }

        if (type === 'victory') {
            const notes = [523.25, 659.25, 783.99, 1046.50];
            notes.forEach((freq, index) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = index === 3 ? 'sine' : 'triangle';
                osc.frequency.setValueAtTime(freq, ctx.currentTime + index * 0.15);
                gain.gain.setValueAtTime(0.001, ctx.currentTime + index * 0.15);
                gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + index * 0.15 + 0.05);
                gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + index * 0.15 + (index === 3 ? 0.9 : 0.4));
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(ctx.currentTime + index * 0.15);
                osc.stop(ctx.currentTime + index * 0.15 + (index === 3 ? 0.95 : 0.45));
            });
        } else if (type === 'strike') {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(220, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.35);
            gain.gain.setValueAtTime(0.4, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime);
            osc.stop(ctx.currentTime + 0.36);
        } else if (type === 'funny') {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(340, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(110, ctx.currentTime + 0.35);
            gain.gain.setValueAtTime(0.25, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime);
            osc.stop(ctx.currentTime + 0.36);
        } else if (type === 'levelup') {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(440, ctx.currentTime);
            osc.frequency.linearRampToValueAtTime(880, ctx.currentTime + 0.4);
            gain.gain.setValueAtTime(0.2, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime);
            osc.stop(ctx.currentTime + 0.46);
        }
    } catch (e) {
        console.warn('Audio chime error:', e);
    }
}

let confettiAnimId = null;
function launchChallengeConfetti(durationMs = 3800) {
    const canvas = document.getElementById('challenge-confetti-canvas');
    if (!canvas) return;
    canvas.style.display = 'block';
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#00e5ff', '#ff4757', '#fbbf24', '#2ed573', '#a55eea', '#ff6b81', '#ffffff'];
    const particles = [];
    for (let i = 0; i < 110; i++) {
        particles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * -canvas.height * 0.5,
            w: Math.random() * 10 + 6,
            h: Math.random() * 6 + 4,
            color: colors[Math.floor(Math.random() * colors.length)],
            speedY: Math.random() * 4 + 3,
            speedX: Math.random() * 4 - 2,
            angle: Math.random() * 360,
            spin: Math.random() * 10 - 5,
            opacity: 1
        });
    }

    const startTime = Date.now();
    if (confettiAnimId) cancelAnimationFrame(confettiAnimId);

    function frame() {
        const elapsed = Date.now() - startTime;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        particles.forEach(p => {
            p.y += p.speedY;
            p.x += p.speedX;
            p.angle += p.spin;
            if (elapsed > durationMs - 1000) {
                p.opacity = Math.max(0, (durationMs - elapsed) / 1000);
            }

            ctx.save();
            ctx.globalAlpha = p.opacity;
            ctx.translate(p.x, p.y);
            ctx.rotate((p.angle * Math.PI) / 180);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
            ctx.restore();
        });

        if (elapsed < durationMs) {
            confettiAnimId = requestAnimationFrame(frame);
        } else {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            canvas.style.display = 'none';
            confettiAnimId = null;
        }
    }
    frame();
}

let lastWonChallengeName = '';
let lastWonXp = 0;
function launchChallengeVictory(challengeName, xpReward) {
    if (typeof luckyChallengeBooster !== 'undefined' && luckyChallengeBooster && challengeName.includes(luckyChallengeBooster.name.split(' ')[1])) {
        xpReward += luckyChallengeBooster.bonusXP;
        luckyChallengeBooster = null;
    }

    if (challengeName.includes('قنبلة')) unlockBadge('bomb');
    else if (challengeName.includes('زعيم')) unlockBadge('boss');
    else if (challengeName.includes('شجرة')) unlockBadge('tree');
    else if (challengeName.includes('النينجا')) unlockBadge('ninja');
    else if (challengeName.includes('التلج')) unlockBadge('ice');
    else if (challengeName.includes('الشمعة')) unlockBadge('candle');

    lastWonChallengeName = challengeName;
    lastWonXp = xpReward;

    const oldXP = getChallengeXP();
    const newXP = oldXP + xpReward;
    localStorage.setItem('study_challenges_xp', newXP);
    const completedCount = getCompletedChallengesCount() + 1;
    localStorage.setItem('study_challenges_completed', completedCount);

    initChallengeDashboard();
    playWebAudioChime('victory');
    launchChallengeConfetti(4000);

    const modal = document.getElementById('challenge-victory-modal');
    const nameEl = document.getElementById('victory-challenge-name');
    const xpEl = document.getElementById('victory-xp-gained');
    const rankEl = document.getElementById('victory-rank-status');
    const currentRank = getCurrentRankInfo(newXP);

    if (nameEl) nameEl.innerText = challengeName;
    if (xpEl) xpEl.innerText = `+${xpReward} XP 🎖️`;
    if (rankEl) rankEl.innerText = `رتبتك الحالية: ${currentRank.name} (${newXP} XP)`;
    if (modal) modal.style.display = 'flex';
}

function closeVictoryModal() {
    const modal = document.getElementById('challenge-victory-modal');
    if (modal) modal.style.display = 'none';
}

function shareVictoryWhatsApp() {
    const text = encodeURIComponent(
        `🏆 انتصار جديد في تحديات المذاكرة!\n` +
        `أنهيت بنجاح: ${lastWonChallengeName}\n` +
        `وحصلت على +${lastWonXp} XP في تطبيق المذاكرة المتكامل! ⚡\n` +
        `يلا جرب تكسر الملل وتتحدى نفسك معايا!`
    );
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
}

// 💣 Focus Bomb Challenge
let bombInterval = null;
let bombEndTime = 0;
let bombTotalSeconds = 25 * 60;

function toggleBombChallenge() {
    const btn = document.getElementById('bomb-action-btn');
    const timerDisplay = document.getElementById('bomb-timer-display');
    const fuseFill = document.getElementById('bomb-fuse-fill');
    const quoteDisplay = document.getElementById('bomb-quote-display');
    const sparkle = document.getElementById('bomb-sparkle-icon');
    const card = document.getElementById('card-challenge-bomb');

    if (btn && (btn.innerText.includes('إشعال') || btn.innerText.includes('ابدأ'))) {
        bombTotalSeconds = 25 * 60;
        bombEndTime = Date.now() + bombTotalSeconds * 1000;
        btn.innerHTML = '<i class="fa-solid fa-hand"></i> إبطال القنبلة (استسلام)';
        speakCheer('اشتعل فتيل القنبلة! ركز بتمام قوتك ومتقومش من مكانك!');
        btn.style.background = '#7f8c8d';
        if (sparkle) sparkle.style.display = 'inline-block';
        if (card) card.classList.add('boss-glow');

        clearInterval(bombInterval);
        bombInterval = setInterval(() => {
            let remaining = Math.round((bombEndTime - Date.now()) / 1000);
            if (remaining < 0) remaining = 0;

            const m = Math.floor(remaining / 60);
            const s = remaining % 60;
            if (timerDisplay) timerDisplay.innerText = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

            const pct = (remaining / bombTotalSeconds) * 100;
            if (fuseFill) fuseFill.style.width = `${pct}%`;

            if (quoteDisplay) {
                if (remaining > 15 * 60) {
                    quoteDisplay.innerText = "🔥 الفتيل مشتعل.. احذر تشتيت انتباهك أو لمس الهاتف!";
                } else if (remaining > 8 * 60) {
                    quoteDisplay.innerText = "⚡ عديت نص الوقت بتركيز عالي! كمل للاخر!";
                } else if (remaining > 2 * 60) {
                    quoteDisplay.innerText = "⏳ باقي دقائق معدودة على الانفجار المعرفي العظيم!";
                } else {
                    quoteDisplay.innerText = "💥 اللحظات الأخيرة! مبروك مقدماً يا وحش!";
                }
            }

            if (remaining <= 0) {
                clearInterval(bombInterval);
                bombInterval = null;
                btn.innerHTML = '<i class="fa-solid fa-fire"></i> إشعال فتيل القنبلة (25 دقيقة)';
                btn.style.background = 'linear-gradient(135deg, #ff4757, #ee5253)';
                if (sparkle) sparkle.style.display = 'none';
                if (card) card.classList.remove('boss-glow');
                if (fuseFill) fuseFill.style.width = '100%';
                if (timerDisplay) timerDisplay.innerText = '25:00';
                if (quoteDisplay) quoteDisplay.innerText = 'جاهز للتحدي؟ اضغط ابدأ واوعى تسيب مكانك!';
                launchChallengeVictory('تحدي قنبلة التركيز 💣', 100);
            }
        }, 1000);
    } else if (btn) {
        clearInterval(bombInterval);
        bombInterval = null;
        btn.innerHTML = '<i class="fa-solid fa-fire"></i> إشعال فتيل القنبلة (25 دقيقة)';
        btn.style.background = 'linear-gradient(135deg, #ff4757, #ee5253)';
        if (sparkle) sparkle.style.display = 'none';
        if (card) card.classList.remove('boss-glow');
        if (fuseFill) fuseFill.style.width = '100%';
        if (timerDisplay) timerDisplay.innerText = '25:00';
        if (quoteDisplay) quoteDisplay.innerText = 'أبطلت مفعول القنبلة.. خسرنا الجولة بس هتعوضها في الجولة الجاية! 🛡️';
        if (typeof triggerChallengeForfeit === 'function') triggerChallengeForfeit('تحدي قنبلة التركيز 💣');
    }
}

// 🐉⚔️ Boss Fight Battle
let bossHP = 100;
let bossRound = 1;
let bossRoundInterval = null;
let bossRoundEndTime = 0;
const BOSS_ROUND_SECONDS = 15 * 60;

function toggleBossRound() {
    const roundBtn = document.getElementById('boss-round-btn');
    const timerDisplay = document.getElementById('boss-round-timer');
    const dialogue = document.getElementById('boss-battle-dialogue');
    const statusText = document.getElementById('boss-round-status');
    const strikeBtn = document.getElementById('boss-strike-btn');

    if (roundBtn && roundBtn.innerText.includes('ابدأ')) {
        bossRoundEndTime = Date.now() + BOSS_ROUND_SECONDS * 1000;
        roundBtn.innerHTML = '<i class="fa-solid fa-flag"></i> إنهاء الجولة مبكراً (انسحاب)';
        roundBtn.style.background = '#7f8c8d';
        if (strikeBtn) strikeBtn.style.display = 'none';

        clearInterval(bossRoundInterval);
        bossRoundInterval = setInterval(() => {
            let remaining = Math.round((bossRoundEndTime - Date.now()) / 1000);
            if (remaining < 0) remaining = 0;

            const m = Math.floor(remaining / 60);
            const s = remaining % 60;
            if (timerDisplay) timerDisplay.innerText = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

            if (dialogue) {
                if (remaining > 10 * 60) {
                    dialogue.innerText = `🗡️ الجولة ${bossRound}: الزعيم يهاجمك بالنعاس والمشتتات.. ارفع درع تركيزك!`;
                } else if (remaining > 5 * 60) {
                    dialogue.innerText = `🔥 ضرباتك المتتالية بالتركيز تضعف دفاعات الزعيم!`;
                } else {
                    dialogue.innerText = `⚡ سيف التركيز يشحن طاقته القصوى.. استعد للضربة القاضية!`;
                }
            }

            if (remaining <= 0) {
                clearInterval(bossRoundInterval);
                bossRoundInterval = null;
                roundBtn.style.display = 'none';
                if (strikeBtn) strikeBtn.style.display = 'block';
                if (dialogue) dialogue.innerText = `✨ جهز سيفك الآن! الزعيم منهك وساقط على الأرض.. اضغط زر الضربة القاضية!`;
                playWebAudioChime('levelup');
            }
        }, 1000);
    } else if (roundBtn) {
        clearInterval(bossRoundInterval);
        bossRoundInterval = null;
        roundBtn.innerHTML = '<i class="fa-solid fa-khanda"></i> ابدأ جولة القتال (15 دقيقة)';
        roundBtn.style.background = 'linear-gradient(135deg, #8e44ad, #9b59b6)';
        if (timerDisplay) timerDisplay.innerText = '15:00';
        if (dialogue) dialogue.innerText = 'تراجعت عن القتال.. الزعيم يسخر منك! ارجع وحاربه لما تكون جاهز! 🐉';
        if (typeof triggerChallengeForfeit === 'function') triggerChallengeForfeit('قتال زعيم الكسل 🐉');
    }
}

function strikeBoss() {
    const card = document.getElementById('card-challenge-boss');
    const avatar = document.getElementById('boss-avatar-box');
    const hpText = document.getElementById('boss-hp-text');
    const hpFill = document.getElementById('boss-hp-fill');
    const strikeBtn = document.getElementById('boss-strike-btn');
    const roundBtn = document.getElementById('boss-round-btn');
    const statusText = document.getElementById('boss-round-status');
    const dialogue = document.getElementById('boss-battle-dialogue');
    const timerDisplay = document.getElementById('boss-round-timer');

    playWebAudioChime('strike');
    if (card) {
        card.classList.remove('shake-anim');
        void card.offsetWidth;
        card.classList.add('shake-anim');
    }

    bossHP = Math.max(0, bossHP - 25);
    if (card) {
        const popup = document.createElement('div');
        popup.className = 'damage-text-popup';
        popup.innerText = '💥 -25% HP! ضربة قاضية! ⚡';
        card.appendChild(popup);
        setTimeout(() => popup.remove(), 1200);
    }
    const cheerQuotes = [
        'الله عليك يا فنان! ضربة في مقتل!',
        'عاش يا وحش! دفاعات الزعيم بتنهار!',
        'تركيز أسطوري! قربت تقضي على الكسل تماماً!',
        'ضربة سيف حاسمة! مكملين للنصر!'
    ];
    speakCheer(cheerQuotes[Math.floor(Math.random() * cheerQuotes.length)]);
    if (hpText) hpText.innerText = `${bossHP}%`;
    if (hpFill) hpFill.style.width = `${bossHP}%`;

    if (bossHP <= 0) {
        if (avatar) avatar.innerText = '💀';
        if (dialogue) dialogue.innerText = '🏆 سقط زعيم الكسل والمماطلة صريعاً! أنت بطل حقيقي!';
        if (strikeBtn) strikeBtn.style.display = 'none';
        if (roundBtn) {
            roundBtn.style.display = 'block';
            roundBtn.innerHTML = '<i class="fa-solid fa-rotate-right"></i> إعادة خوض المعركة من جديد!';
            roundBtn.style.background = 'linear-gradient(135deg, #27ae60, #2ecc71)';
            roundBtn.onclick = () => {
                bossHP = 100;
                bossRound = 1;
                if (hpText) hpText.innerText = '100%';
                if (hpFill) hpFill.style.width = '100%';
                if (avatar) avatar.innerText = '🐉';
                if (statusText) statusText.innerText = 'الجولة 1 من 4 (15 دقيقة)';
                if (timerDisplay) timerDisplay.innerText = '15:00';
                if (dialogue) dialogue.innerText = 'الزعيم يتحدى: "مش هتقدر تركز ربع ساعة على بعضها!"';
                roundBtn.innerHTML = '<i class="fa-solid fa-khanda"></i> ابدأ جولة القتال (15 دقيقة)';
                roundBtn.style.background = 'linear-gradient(135deg, #8e44ad, #9b59b6)';
                roundBtn.onclick = toggleBossRound;
            };
        }
        launchChallengeVictory('معركة زعيم الكسل والمماطلة 🐉⚔️', 150);
    } else {
        bossRound++;
        const avatars = { 75: '🐲', 50: '💥', 25: '🤕' };
        if (avatar && avatars[bossHP]) avatar.innerText = avatars[bossHP];
        if (strikeBtn) strikeBtn.style.display = 'none';
        if (roundBtn) {
            roundBtn.style.display = 'block';
            roundBtn.innerHTML = `<i class="fa-solid fa-khanda"></i> ابدأ الجولة ${bossRound} من 4 (15 دقيقة)`;
            roundBtn.style.background = 'linear-gradient(135deg, #8e44ad, #9b59b6)';
        }
        if (statusText) statusText.innerText = `الجولة ${bossRound} من 4 (15 دقيقة)`;
        if (timerDisplay) timerDisplay.innerText = '15:00';
        if (dialogue) dialogue.innerText = `⚔️ ضربة قاضية ناجحة (-25% HP)! الزعيم يتألم.. استعد للجولة التالية!`;
    }
}

// 🌱🌳 Virtual Tree Grow Challenge
let treeInterval = null;
let treeEndTime = 0;
let treeTotalSeconds = 25 * 60;

function toggleTreeChallenge() {
    const btn = document.getElementById('tree-action-btn');
    const select = document.getElementById('tree-duration-select');
    const timerDisplay = document.getElementById('tree-timer-display');
    const growthFill = document.getElementById('tree-growth-fill');
    const statusText = document.getElementById('tree-status-text');
    const iconStage = document.getElementById('tree-icon-stage');

    if (btn && (btn.innerText.includes('ازرع') || btn.innerText.includes('ابدأ'))) {
        const mins = select ? (parseInt(select.value, 10) || 25) : 25;
        treeTotalSeconds = mins * 60;
        treeEndTime = Date.now() + treeTotalSeconds * 1000;
        if (select) select.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-ban"></i> استسلام (ستذبل الشجرة 🥀)';
        btn.style.background = '#7f8c8d';
        if (iconStage) iconStage.innerText = '🌱';

        clearInterval(treeInterval);
        treeInterval = setInterval(() => {
            let remaining = Math.round((treeEndTime - Date.now()) / 1000);
            if (remaining < 0) remaining = 0;

            const m = Math.floor(remaining / 60);
            const s = remaining % 60;
            if (timerDisplay) timerDisplay.innerText = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

            const progress = 1 - (remaining / treeTotalSeconds);
            const pct = Math.round(progress * 100);
            if (growthFill) growthFill.style.width = `${pct}%`;

            if (iconStage && statusText) {
                if (progress < 0.3) {
                    iconStage.innerText = '🌱';
                    statusText.innerText = 'بذرة في التربة.. حافظ على تركيزك لتنمو!';
                } else if (progress < 0.6) {
                    iconStage.innerText = '🌿';
                    statusText.innerText = 'بدأت الأوراق الخضراء بالظهور.. ممتاز كمل!';
                } else if (progress < 0.9) {
                    iconStage.innerText = '🪴';
                    statusText.innerText = 'شجيرة وارفة تقترب من الإثمار الكامل!';
                } else {
                    iconStage.innerText = '🌳';
                    statusText.innerText = 'الشجرة تكاد تكتمل.. روعة!';
                }
            }

            if (remaining <= 0) {
                clearInterval(treeInterval);
                treeInterval = null;
                if (select) select.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-seedling"></i> ازرع الشجرة الآن';
                btn.style.background = 'linear-gradient(135deg, #2ecc71, #27ae60)';
                if (iconStage) {
                    iconStage.innerText = '🌳✨';
                    iconStage.classList.add('tree-grow-anim');
                }
                if (statusText) statusText.innerText = 'أزهرت شجرة عملاقة في بستان إنجازاتك! 🌳✨';
                launchChallengeVictory('شجرة التركيز والنمو الحية 🌱🌳', 75);
            }
        }, 1000);
    } else if (btn) {
        clearInterval(treeInterval);
        treeInterval = null;
        if (select) select.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-seedling"></i> ازرع الشجرة الآن';
        btn.style.background = 'linear-gradient(135deg, #2ecc71, #27ae60)';
        if (iconStage) iconStage.innerText = '🥀';
        if (growthFill) growthFill.style.width = '0%';
        if (timerDisplay && select) timerDisplay.innerText = `${select.value}:00`;
        if (statusText) statusText.innerText = 'ذبلت الشجرة بسبب المقاطعة.. متقلقش ازرع بذرة جديدة دلوقتي! 🥀';
        if (typeof triggerChallengeForfeit === 'function') triggerChallengeForfeit('شجرة التركيز والنمو 🌳');
    }
}

// 🥷⚡ Ninja Sprint Challenge
let ninjaInterval = null;
let ninjaEndTime = 0;
const NINJA_TOTAL_SECONDS = 15 * 60;

function toggleNinjaChallenge() {
    const btn = document.getElementById('ninja-action-btn');
    const timerDisplay = document.getElementById('ninja-timer-display');
    const progressFill = document.getElementById('ninja-progress-fill');
    const statusText = document.getElementById('ninja-status-text');
    const card = document.getElementById('card-challenge-ninja');

    if (btn && (btn.innerText.includes('انطلاق') || btn.innerText.includes('ابدأ'))) {
        ninjaEndTime = Date.now() + NINJA_TOTAL_SECONDS * 1000;
        btn.innerHTML = '<i class="fa-solid fa-stop"></i> كسر وتيرة النينجا (إلغاء)';
        btn.style.background = '#7f8c8d';
        if (card) card.classList.add('ninja-card-active');

        clearInterval(ninjaInterval);
        ninjaInterval = setInterval(() => {
            let remaining = Math.round((ninjaEndTime - Date.now()) / 1000);
            if (remaining < 0) remaining = 0;

            const m = Math.floor(remaining / 60);
            const s = remaining % 60;
            if (timerDisplay) timerDisplay.innerText = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

            const progress = 1 - (remaining / NINJA_TOTAL_SECONDS);
            const pct = Math.round(progress * 100);
            if (progressFill) progressFill.style.width = `${pct}%`;

            if (statusText) {
                if (remaining > 10 * 60) {
                    statusText.innerText = '⚡ سرعة قصوى! لا ترفع عينك عن مهمتك!';
                } else if (remaining > 5 * 60) {
                    statusText.innerText = '🥷 حركة سريعة وإنجاز لا يصدق.. واصل الركض!';
                } else {
                    statusText.innerText = '🔥 اللحظات الأخيرة للسباق.. أنهِ المهمة فوراً!';
                }
            }

            if (remaining <= 0) {
                clearInterval(ninjaInterval);
                ninjaInterval = null;
                btn.innerHTML = '<i class="fa-solid fa-bolt"></i> انطلاق بسرعة النينجا (15 دقيقة)';
                btn.style.background = 'linear-gradient(135deg, #00e5ff, #0984e3)';
                if (card) card.classList.remove('ninja-card-active');
                if (timerDisplay) timerDisplay.innerText = '15:00';
                if (progressFill) progressFill.style.width = '100%';
                if (statusText) statusText.innerText = 'أنهيت جولة النينجا الخاطفة بنجاح ساحق! ⚡';
                launchChallengeVictory('سباق النينجا الخاطف 🥷⚡', 50);
            }
        }, 1000);
    } else if (btn) {
        clearInterval(ninjaInterval);
        ninjaInterval = null;
        btn.innerHTML = '<i class="fa-solid fa-bolt"></i> انطلاق بسرعة النينجا (15 دقيقة)';
        btn.style.background = 'linear-gradient(135deg, #00e5ff, #0984e3)';
        if (card) card.classList.remove('ninja-card-active');
        if (timerDisplay) timerDisplay.innerText = '15:00';
        if (progressFill) progressFill.style.width = '0%';
        if (statusText) statusText.innerText = 'توقف سباق النينجا.. استعد وانطلق مجدداً!';
        if (typeof triggerChallengeForfeit === 'function') triggerChallengeForfeit('سباق النينجا 🥷');
    }
}

// Window global bindings
window.initChallengeDashboard = initChallengeDashboard;
window.toggleChallengeSound = toggleChallengeSound;
window.playWebAudioChime = playWebAudioChime;
window.launchChallengeConfetti = launchChallengeConfetti;
window.launchChallengeVictory = launchChallengeVictory;
window.closeVictoryModal = closeVictoryModal;
window.shareVictoryWhatsApp = shareVictoryWhatsApp;
window.toggleBombChallenge = toggleBombChallenge;
window.toggleBossRound = toggleBossRound;
window.strikeBoss = strikeBoss;
window.toggleTreeChallenge = toggleTreeChallenge;
window.toggleNinjaChallenge = toggleNinjaChallenge;
window.startIceChallenge = startIceChallenge;
window.startCandleChallenge = startCandleChallenge;

// =====================================================================
// === ADVANCED INTERACTIVE GAMIFICATION: CHEER, AMBIENT, WHEEL, BADGES ===
// =====================================================================

// --- 🗣️ Arabic Motivational Speech Cheerleader (Google Native Arabic TTS + Strict Arabic Fallback) ---
let currentCheerAudio = null;

function cleanArabicSpeechText(text) {
    if (!text) return '';
    let clean = text.replace(/[\u{1F000}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F1E6}-\u{1F1FF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}]/gu, ' ');
    clean = clean.replace(/\bXP\b/gi, ' نقطة ');
    clean = clean.replace(/\bHP\b/gi, ' طاقة ');
    clean = clean.replace(/[a-zA-Z]+/g, ' ');
    clean = clean.replace(/[:_~*#@^&|<>{}\[\]()\\/+\-=]/g, ' ');
    clean = clean.replace(/\s+/g, ' ').trim();
    return clean;
}

function speakCheer(phrase) {
    if (localStorage.getItem('study_challenges_sound_muted') === 'true') return;
    const cleanText = cleanArabicSpeechText(phrase);
    if (!cleanText) return;

    // 1. Primary: Google High-Quality Native Arabic Audio (Sounds 100% fluent Arabic)
    try {
        if (currentCheerAudio) {
            try { currentCheerAudio.pause(); } catch(e) {}
            currentCheerAudio = null;
        }
        const encoded = encodeURIComponent(cleanText.slice(0, 180));
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=ar&client=tw-ob&q=${encoded}`;
        const audio = new Audio();
        audio.referrerPolicy = 'no-referrer';
        audio.src = url;
        currentCheerAudio = audio;

        audio.onerror = () => {
            currentCheerAudio = null;
            speakCheerFallback(cleanText);
        };

        const playPromise = audio.play();
        if (playPromise !== undefined) {
            playPromise.catch(e => {
                currentCheerAudio = null;
                speakCheerFallback(cleanText);
            });
        }
    } catch (e) {
        speakCheerFallback(cleanText);
    }
}

function speakCheerFallback(cleanText) {
    if (!('speechSynthesis' in window)) return;
    try {
        window.speechSynthesis.cancel();
        const voices = window.speechSynthesis.getVoices() || [];
        // STRICT: ONLY use speech synthesis if an actual Arabic voice is installed!
        const arVoice = voices.find(v => v && v.lang && (v.lang.toLowerCase().startsWith('ar') || v.lang.toLowerCase().includes('ar')));
        
        if (!arVoice) {
            // NEVER allow English default voice (like Microsoft David) to butcher Arabic words!
            console.log("No native Arabic voice found on device; avoided English TTS gibberish.");
            return;
        }

        const utter = new SpeechSynthesisUtterance(cleanText);
        utter.voice = arVoice;
        utter.lang = arVoice.lang || 'ar-EG';
        utter.rate = 1.0;
        utter.pitch = 1.05;
        window.speechSynthesis.speak(utter);
    } catch (err) {
        console.warn("Speech cheer fallback error:", err);
    }
}

// --- 💓 Synthesized Heartbeat for Last-Minute Adrenaline ---
let heartbeatAudioCtx = null;
function playHeartbeatThump() {
    if (localStorage.getItem('study_challenges_sound_muted') === 'true') return;
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!heartbeatAudioCtx) heartbeatAudioCtx = new AudioCtx();
        if (heartbeatAudioCtx.state === 'suspended') heartbeatAudioCtx.resume();

        // Lub-dub: two quick low-frequency thumps
        [0, 0.14].forEach(delay => {
            const osc = heartbeatAudioCtx.createOscillator();
            const gain = heartbeatAudioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(65, heartbeatAudioCtx.currentTime + delay);
            osc.frequency.exponentialRampToValueAtTime(35, heartbeatAudioCtx.currentTime + delay + 0.1);
            gain.gain.setValueAtTime(0.35, heartbeatAudioCtx.currentTime + delay);
            gain.gain.exponentialRampToValueAtTime(0.001, heartbeatAudioCtx.currentTime + delay + 0.1);
            osc.connect(gain);
            gain.connect(heartbeatAudioCtx.destination);
            osc.start(heartbeatAudioCtx.currentTime + delay);
            osc.stop(heartbeatAudioCtx.currentTime + delay + 0.11);
        });
    } catch(e){}
}

// --- 🌧️ Native Web Audio API Focus Ambient Sound Synthesizer ---
let ambientAudioCtx = null;
let ambientNoiseNode = null;
let ambientGainNode = null;
let currentAmbientType = null;

function toggleAmbientSound(type) {
    if (currentAmbientType === type) {
        stopAmbientSound();
        return;
    }
    stopAmbientSound();
    playAmbientSound(type);
}

function stopAmbientSound() {
    if (ambientNoiseNode) {
        try { ambientNoiseNode.stop(); } catch(e){}
        ambientNoiseNode = null;
    }
    if (ambientGainNode) {
        try { ambientGainNode.disconnect(); } catch(e){}
        ambientGainNode = null;
    }
    currentAmbientType = null;
    updateAmbientUI();
}

function playAmbientSound(type) {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!ambientAudioCtx) ambientAudioCtx = new AudioCtx();
        if (ambientAudioCtx.state === 'suspended') ambientAudioCtx.resume();

        const bufferSize = ambientAudioCtx.sampleRate * 2;
        const noiseBuffer = ambientAudioCtx.createBuffer(1, bufferSize, ambientAudioCtx.sampleRate);
        const output = noiseBuffer.getChannelData(0);

        if (type === 'rain') {
            // Natural brown noise rain simulation
            let lastOut = 0.0;
            for (let i = 0; i < bufferSize; i++) {
                const white = Math.random() * 2 - 1;
                output[i] = (lastOut + (0.02 * white)) / 1.02;
                lastOut = output[i];
                output[i] *= 3.5;
            }
        } else if (type === 'waves') {
            for (let i = 0; i < bufferSize; i++) {
                output[i] = (Math.random() * 2 - 1) * 0.4;
            }
        } else {
            for (let i = 0; i < bufferSize; i++) {
                output[i] = (Math.random() * 2 - 1) * 0.15;
            }
        }

        const whiteNoise = ambientAudioCtx.createBufferSource();
        whiteNoise.buffer = noiseBuffer;
        whiteNoise.loop = true;

        const filter = ambientAudioCtx.createBiquadFilter();
        if (type === 'rain') {
            filter.type = 'lowpass';
            filter.frequency.value = 750;
        } else if (type === 'waves') {
            filter.type = 'bandpass';
            filter.frequency.value = 350;
        } else {
            filter.type = 'lowpass';
            filter.frequency.value = 1100;
        }

        ambientGainNode = ambientAudioCtx.createGain();
        ambientGainNode.gain.setValueAtTime(0.25, ambientAudioCtx.currentTime);

        whiteNoise.connect(filter);
        filter.connect(ambientGainNode);
        ambientGainNode.connect(ambientAudioCtx.destination);
        whiteNoise.start();
        ambientNoiseNode = whiteNoise;
        currentAmbientType = type;
        updateAmbientUI();
    } catch(e) {
        console.warn('Ambient play error:', e);
    }
}

function updateAmbientUI() {
    const types = ['rain', 'waves', 'white'];
    types.forEach(t => {
        const btn = document.getElementById('ambient-btn-' + t);
        if (btn) {
            if (currentAmbientType === t) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        }
    });
}

// =====================================================================
// --- 🎡 COMPREHENSIVE LUCKY CHALLENGE WHEEL (ALL 16+ CHALLENGES & NON-REPEATING) ---
// =====================================================================
const ALL_WHEEL_CHALLENGES = [
    // ⚡ Short (15 - 30 mins)
    {
        id: 'card-challenge-bomb',
        name: 'تحدي قنبلة التركيز 💣',
        durationText: '25 دقيقة تركيز حديدي',
        multiplierText: '2x XP',
        bonusXP: 100,
        tier: 'short',
        selectId: null,
        selectVal: null,
        desc: 'احذر أن ينفجر الفتيل قبل أن تنهي مهمتك كاملة!'
    },
    {
        id: 'card-challenge-ninja',
        name: 'سباق النينجا الخاطف 🥷⚡',
        durationText: '15 دقيقة سرعة قصوى',
        multiplierText: '2x XP',
        bonusXP: 50,
        tier: 'short',
        selectId: null,
        selectVal: null,
        desc: '15 دقيقة لحفظ المصطلحات والقوانين بسرعة البرق وبدون تردد!'
    },
    {
        id: 'card-challenge-ice',
        name: 'تحدي كوباية التلج 🧊',
        durationText: '20 دقيقة حتى ذوبان الثلج',
        multiplierText: '2x XP',
        bonusXP: 60,
        tier: 'short',
        selectId: null,
        selectVal: null,
        desc: 'املى كوباية ثلج وركز حتى تذوب بالكامل أمام عينك!'
    },
    {
        id: 'card-challenge-candle',
        name: 'تحدي الشمعة الصغيرة 🕯️',
        durationText: '30 دقيقة هدوء تام',
        multiplierText: '2x XP',
        bonusXP: 60,
        tier: 'short',
        selectId: 'candle-duration-select',
        selectVal: '30',
        desc: 'شمعة مضيئة وجلسة هادئة حتى تنطفئ لوحدها!'
    },
    {
        id: 'ant-btn',
        name: 'تحدي النملة النشيطة 🐜',
        durationText: '30 دقيقة مذاكرة ونشاط حركي',
        multiplierText: '2x XP',
        bonusXP: 60,
        tier: 'short',
        selectId: null,
        selectVal: null,
        desc: 'ذاكر بتركيز ولما تخلص تحرك واعمل تمرين خفيف وارجع فوراً!'
    },

    // 💪 Medium Sessions (40 - 60 mins)
    {
        id: 'card-challenge-boss',
        name: 'معركة زعيم الكسل والمماطلة 🐉⚔️',
        durationText: 'ساعة كاملة (4 جولات × 15 دقيقة)',
        multiplierText: '2.5x XP',
        bonusXP: 150,
        tier: 'medium',
        selectId: null,
        selectVal: null,
        desc: 'قسّم مذاكرتك لـ 4 جولات وسدد ضربة سيف قاضية كل ربع ساعة!'
    },
    {
        id: 'card-challenge-tree',
        name: 'شجرة التركيز المثمرة 🌳',
        durationText: '45 دقيقة رعاية وازدهار',
        multiplierText: '2x XP',
        bonusXP: 75,
        tier: 'medium',
        selectId: 'tree-duration-select',
        selectVal: '45',
        desc: 'ازرع شجرة برتقال مثمرة ولا تستسلم حتى تزهر بالكامل!'
    },
    {
        id: 'card-challenge-tree',
        name: 'شجرة البلوط الخالدة 🌳✨',
        durationText: 'ساعة كاملة (60 دقيقة) ثبات',
        multiplierText: '2.5x XP',
        bonusXP: 100,
        tier: 'medium',
        selectId: 'tree-duration-select',
        selectVal: '60',
        desc: 'أطول شجرة تركيز في التطبيق.. إثبات لصبرك الأسطوري!'
    },
    {
        id: 'card-challenge-candle',
        name: 'تحدي الشمعة المتوسطة 🕯️',
        durationText: '45 دقيقة استيعاب عميق',
        multiplierText: '2x XP',
        bonusXP: 70,
        tier: 'medium',
        selectId: 'candle-duration-select',
        selectVal: '45',
        desc: 'استيعاب هادئ ومستمر طوال 45 دقيقة بدون أي مقاطعة!'
    },
    {
        id: 'flight-destination',
        name: 'رحلة الطيران: مصر إلى الأردن ✈️',
        durationText: 'ساعة واحدة (60 دقيقة)',
        multiplierText: '2x XP',
        bonusXP: 70,
        tier: 'medium',
        selectId: 'flight-destination',
        selectVal: '60',
        desc: 'رحلة سريعة بدون توقف حتى هبوط الطائرة بأمان!'
    },
    {
        id: 'caveman-btn',
        name: 'تحدي رجل الكهف 🪨',
        durationText: '45 دقيقة: ورقة وقلم وكتاب فقط',
        multiplierText: '2x XP',
        bonusXP: 75,
        tier: 'medium',
        selectId: null,
        selectVal: null,
        desc: 'اقفل كل جهاز إلكتروني وارجع للمذاكرة الورقية الصافية!'
    },
    {
        id: 'battery-btn',
        name: 'تحدي شحن البطارية 🔋⚡',
        durationText: 'سباق ضد نفاذ شحن جهازك',
        multiplierText: '2x XP',
        bonusXP: 80,
        tier: 'medium',
        selectId: null,
        selectVal: null,
        desc: 'افصل الشاحن وسابق الزمن لإنهاء هدفك قبل أن يفصل الجهاز!'
    },
    {
        id: 'coffee-btn',
        name: 'تحدي قهوة الصباح ☕',
        durationText: '40 دقيقة تركيز ذهبي',
        multiplierText: '2x XP',
        bonusXP: 70,
        tier: 'medium',
        selectId: null,
        selectVal: null,
        desc: 'ممنوع شرب القهوة حتى تنتهي من كامل الجزء المحدد!'
    },
    {
        id: 'pages-btn',
        name: 'تحدي الـ 100 صفحة 📚',
        durationText: 'كمية إنجاز: 100 صفحة قراءة ومذاكرة',
        multiplierText: '2.5x XP',
        bonusXP: 120,
        tier: 'medium',
        selectId: null,
        selectVal: null,
        desc: 'التحدي ليس بالوقت فقط.. لا تقم حتى تنهي 100 صفحة كاملة!'
    },

    // 🏆 Long & Epic Sessions (ساعتين - 7 ساعات)
    {
        id: 'flight-destination',
        name: 'رحلة الطيران: مصر إلى السعودية ✈️🇸🇦',
        durationText: 'ساعتان كاملتان (120 دقيقة)',
        multiplierText: '2.5x XP',
        bonusXP: 120,
        tier: 'long',
        selectId: 'flight-destination',
        selectVal: '120',
        desc: 'جلسة تركيز دسمة لمدة ساعتين تعادل إنجاز أسبوع كامل!'
    },
    {
        id: 'isolation-duration',
        name: 'تحدي العزل التام 📵',
        durationText: 'ساعتان (120 دقيقة) بدون نت نهائياً',
        multiplierText: '2.5x XP',
        bonusXP: 120,
        tier: 'long',
        selectId: 'isolation-duration',
        selectVal: '120',
        desc: 'وضع الطيران والباب مغلق.. لا وجود لأي إشعارات أو تواصل!'
    },
    {
        id: 'marathon-duration',
        name: 'تحدي الماراثون الصامد 🏃‍♂️',
        durationText: '3 ساعات مستمرة (180 دقيقة)',
        multiplierText: '3x XP',
        bonusXP: 160,
        tier: 'long',
        selectId: 'marathon-duration',
        selectVal: '180',
        desc: 'ماراثون حقيقي لإنهاء فصول كاملة.. من سيصمد للنهاية؟'
    },
    {
        id: 'train-duration',
        name: 'قطار منتصف الليل 🚆🌙',
        durationText: '3 ساعات هدوء ليلي (180 دقيقة)',
        multiplierText: '3x XP',
        bonusXP: 160,
        tier: 'long',
        selectId: 'train-duration',
        selectVal: '180',
        desc: 'رحلة ليلية ساكنة.. المذاكرة في أهدأ أوقات الليل حتى المحطة الأخيرة!'
    },
    {
        id: 'flight-destination',
        name: 'رحلة الطيران: مصر إلى فرنسا ✈️🗼',
        durationText: '4 ساعات متواصلة (240 دقيقة)',
        multiplierText: '3.5x XP',
        bonusXP: 220,
        tier: 'epic',
        selectId: 'flight-destination',
        selectVal: '240',
        desc: 'رحلة دولية طويلة لعشاق التحديات الكبرى والإنجاز الضخم!'
    },
    {
        id: 'marathon-duration',
        name: 'ماراثون الأبطال الخارق 🏃‍♂️🔥',
        durationText: '4 ساعات متواصلة (240 دقيقة)',
        multiplierText: '3.5x XP',
        bonusXP: 220,
        tier: 'epic',
        selectId: 'marathon-duration',
        selectVal: '240',
        desc: 'تحدي النخبة! 4 ساعات من المذاكرة الصامتة والتركيز الفولاذي!'
    },
    {
        id: 'isolation-duration',
        name: 'العزل العظيم للأبطال 📵🔒',
        durationText: '4 ساعات (240 دقيقة) عزلة تامة',
        multiplierText: '3.5x XP',
        bonusXP: 220,
        tier: 'epic',
        selectId: 'isolation-duration',
        selectVal: '240',
        desc: 'أطول فترة عزل رقمي.. تفرغ كامل للمواد الصعبة والتفوق!'
    },
    {
        id: 'train-duration',
        name: 'قطار رحلة الفجر 🚆🌅',
        durationText: '4 ساعات بركة الصباح (240 دقيقة)',
        multiplierText: '3.5x XP',
        bonusXP: 220,
        tier: 'epic',
        selectId: 'train-duration',
        selectVal: '240',
        desc: 'استغل بركة الصباح الباكر حتى مطلع النهار بدون أي تشتيت!'
    },
    {
        id: 'mars-duration',
        name: 'مهمة الهبوط على المريخ 🚀🔴',
        durationText: '7 ساعات (ليفيل الوحش الفضائي!)',
        multiplierText: '4x XP الأسطوري!',
        bonusXP: 350,
        tier: 'epic',
        selectId: 'mars-duration',
        selectVal: '420',
        desc: 'أصعب وأطول تحدٍ في التطبيق! إنجاز تاريخي لمن يحققه!'
    }
];

let isWheelSpinning = false;
let currentWheelCategory = 'all';
let luckyChallengeBooster = null;

function setWheelCategory(category) {
    currentWheelCategory = category;
    const tabs = ['all', 'short', 'medium', 'long'];
    tabs.forEach(t => {
        const btn = document.getElementById('wheel-tab-' + t);
        if (btn) {
            if (t === category) btn.classList.add('active');
            else btn.classList.remove('active');
        }
    });
}

function getNonRepeatingWheelPool(category) {
    let pool = ALL_WHEEL_CHALLENGES;
    if (category === 'short') {
        pool = ALL_WHEEL_CHALLENGES.filter(c => c.tier === 'short');
    } else if (category === 'medium') {
        pool = ALL_WHEEL_CHALLENGES.filter(c => c.tier === 'medium');
    } else if (category === 'long') {
        pool = ALL_WHEEL_CHALLENGES.filter(c => c.tier === 'long' || c.tier === 'epic');
    }

    let history = [];
    try {
        history = JSON.parse(localStorage.getItem('study_wheel_recent_picks') || '[]');
    } catch(e){ history = []; }

    let available = pool.filter(c => !history.includes(c.name));
    if (available.length < 2) {
        history = [];
        available = pool;
    }

    if (category === 'all' && history.length > 0) {
        const lastPickName = history[history.length - 1];
        const lastPickObj = ALL_WHEEL_CHALLENGES.find(c => c.name === lastPickName);
        if (lastPickObj && lastPickObj.tier === 'short') {
            const longerPool = available.filter(c => c.tier !== 'short');
            if (longerPool.length > 0 && Math.random() < 0.75) {
                return longerPool;
            }
        }
    }

    return available;
}

function recordWheelPick(challengeName) {
    try {
        let history = JSON.parse(localStorage.getItem('study_wheel_recent_picks') || '[]');
        history.push(challengeName);
        if (history.length > 8) history.shift();
        localStorage.setItem('study_wheel_recent_picks', JSON.stringify(history));
    } catch(e){}
}

function spinLuckyChallengeWheel() {
    if (isWheelSpinning) return;
    isWheelSpinning = true;

    const btn = document.getElementById('spin-wheel-btn');
    const container = document.getElementById('lucky-mission-card-container');

    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جاري دوران العجلة وفحص التحديات... 🎲';
    }

    const pool = getNonRepeatingWheelPool(currentWheelCategory);

    let ticks = 0;
    const maxTicks = 24;
    const tickInterval = setInterval(() => {
        ticks++;
        playWebAudioChime('strike');
        const previewItem = pool[Math.floor(Math.random() * pool.length)];
        if (container) {
            container.style.display = 'block';
            container.innerHTML = `
                <div style="background: rgba(0,0,0,0.4); border: 1.5px dashed #fbbf24; border-radius: 16px; padding: 1rem; text-align: center;">
                    <div style="font-size: 1.2rem; font-weight: 800; color: #fbbf24;">🎲 ${escapeHtml(previewItem.name)}</div>
                    <div style="color: #00e5ff; font-size: 0.9rem; margin-top: 4px;">⏱️ ${escapeHtml(previewItem.durationText)} | 🔥 ${escapeHtml(previewItem.multiplierText)} Booster</div>
                </div>
            `;
        }

        if (ticks >= maxTicks) {
            clearInterval(tickInterval);
            const winner = pool[Math.floor(Math.random() * pool.length)];
            luckyChallengeBooster = winner;
            recordWheelPick(winner.name);
            isWheelSpinning = false;

            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-dice"></i> دور عجلة التحديات مرة تانية! 🎲';
            }

            renderMissionCard(winner);
            playWebAudioChime('victory');
            launchChallengeConfetti(3000);
            speakCheer(`مبروك يا بطل! وقع عليك ${winner.name}! المدة المطلوبة: ${winner.durationText}! وريني همتك!`);
        }
    }, 100);
}

function renderMissionCard(winner) {
    const container = document.getElementById('lucky-mission-card-container');
    if (!container) return;

    container.style.display = 'block';
    container.innerHTML = `
        <div class="lucky-mission-card">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 0.6rem;">
                <h4 style="margin: 0; color: #fbbf24; font-size: 1.3rem; font-family: 'Tajawal', sans-serif;">🎯 المهمة المحددة: ${escapeHtml(winner.name)}</h4>
                <span class="mission-tag" style="background: rgba(251, 191, 36, 0.2); color: #fbbf24; border: 1px solid #fbbf24;">
                    🔥 مضاعف: ${escapeHtml(winner.multiplierText)}
                </span>
            </div>
            <div style="display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 0.8rem;">
                <span class="mission-tag" style="background: rgba(0, 229, 255, 0.15); color: #00e5ff; border: 1px solid #00e5ff;">
                    ⏱️ المدة المستهدفة: ${escapeHtml(winner.durationText)}
                </span>
                <span class="mission-tag" style="background: rgba(46, 213, 115, 0.15); color: #2ed573; border: 1px solid #2ed573;">
                    🎖️ مكافأة إضافية: +${Number(winner.bonusXP) || 0} XP
                </span>
            </div>
            <p style="color: #cbd5e1; font-size: 0.95rem; margin: 0 0 1.2rem 0; line-height: 1.6;">${escapeHtml(winner.desc)}</p>
            <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                <button onclick="launchTargetLuckyChallenge('${winner.id}', '${winner.selectId || ''}', '${winner.selectVal || ''}', '${winner.name}')" class="theme-btn btn-hover-glow" style="background: linear-gradient(135deg, #00e5ff, #0984e3); color: #031024; font-weight: 800; font-size: 1.05rem; padding: 0.8rem 1.8rem; border-radius: 12px; border: none; cursor: pointer; display: inline-flex; align-items: center; gap: 8px;">
                    <i class="fa-solid fa-play"></i>
                    <span>انطلق للتحدي واضبط الوقت فوراً! 🚀</span>
                </button>
            </div>
        </div>
    `;
}

function launchTargetLuckyChallenge(targetId, selectId, selectVal, challengeName) {
    if (selectId && selectVal) {
        const selectEl = document.getElementById(selectId);
        if (selectEl) {
            selectEl.value = selectVal;
            selectEl.dispatchEvent(new Event('change'));
        }
    }

    const targetEl = document.getElementById(targetId);
    if (targetEl) {
        let cardEl = targetEl;
        if (!cardEl.classList.contains('card')) {
            cardEl = targetEl.closest('.card') || targetEl;
        }

        cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        cardEl.style.boxShadow = '0 0 45px rgba(0, 229, 255, 0.95)';
        cardEl.style.borderColor = '#00e5ff';
        cardEl.style.transition = 'box-shadow 0.4s ease, border-color 0.4s ease';

        setTimeout(() => {
            cardEl.style.boxShadow = '';
            cardEl.style.borderColor = '';
        }, 6000);

        speakCheer(`انطلق لتحدي ${challengeName}! ركز بتمام قوتك وأنا واثق فيك!`);
    }
}

// --- 🛡️ Badges & Trophy Engine ---
const BADGE_DEFINITIONS = {
    bomb: {
        title: 'خبير المتفجرات 💣',
        icon: '💣',
        desc: 'أنهى تحدي قنبلة التركيز 25 دقيقة كاملة بتركيز حديدي دون إبطال الفتيل!',
        challengeKey: 'bomb'
    },
    boss: {
        title: 'قاهر زعيم الكسل 🐉⚔️',
        icon: '⚔️',
        desc: 'أسقط زعيم الكسل والمماطلة صريعاً في معركة بطولية من 4 جولات!',
        challengeKey: 'boss'
    },
    tree: {
        title: 'البستاني الأسطوري 🌳',
        icon: '🌳',
        desc: 'زرع شجرة تركيز وارفة الظلال حتى أزهرت بنجاح في بستان إنجازاته!',
        challengeKey: 'tree'
    },
    ninja: {
        title: 'شبح النينجا الخاطف 🥷',
        icon: '🥷',
        desc: 'أنهى سباق النينجا الخاطف 15 دقيقة بسرعة فائقة ودون تردد!',
        challengeKey: 'ninja'
    },
    ice: {
        title: 'القلب الجليدي المقاوم 🧊',
        icon: '🧊',
        desc: 'صمد في وجه التشتت طوال 20 دقيقة حتى ذاب قالب الثلج بالكامل!',
        challengeKey: 'ice'
    },
    legend: {
        title: 'أسطورة المذاكرة الخارقة 👑',
        icon: '👑',
        desc: 'جمع أكثر من 500 نقطة خبرة XP وأثبت جدارته في قمة المتحدين!',
        challengeKey: 'legend'
    }
};

function getUnlockedBadges() {
    try {
        return JSON.parse(localStorage.getItem('study_unlocked_badges') || '[]');
    } catch(e) {
        return [];
    }
}

function unlockBadge(badgeKey) {
    const list = getUnlockedBadges();
    if (!list.includes(badgeKey)) {
        list.push(badgeKey);
        localStorage.setItem('study_unlocked_badges', JSON.stringify(list));
        initBadges();
        playWebAudioChime('levelup');
        const def = BADGE_DEFINITIONS[badgeKey];
        if (def) {
            speakCheer('عاش يا بطل! فتحت وسام جديد: ' + def.title);
        }
    }
}

function initBadges() {
    const unlocked = getUnlockedBadges();
    const xp = getChallengeXP();

    if (xp >= 500 && !unlocked.includes('legend')) {
        unlocked.push('legend');
        localStorage.setItem('study_unlocked_badges', JSON.stringify(unlocked));
    }

    const counter = document.getElementById('badges-unlocked-counter');
    if (counter) counter.innerText = unlocked.length + ' من 6 أوسمة مفتوحة';

    Object.keys(BADGE_DEFINITIONS).forEach(key => {
        const el = document.getElementById('badge-' + key);
        const tag = document.getElementById('badge-tag-' + key);
        if (el) {
            if (unlocked.includes(key)) {
                el.classList.remove('locked');
                el.classList.add('unlocked');
                if (tag) tag.innerHTML = '✨ مفتوح';
            } else {
                el.classList.remove('unlocked');
                el.classList.add('locked');
                if (tag) tag.innerHTML = '🔒 مغلق';
            }
        }
    });
}

let activeModalBadgeKey = null;
function showBadgeDetails(badgeKey) {
    activeModalBadgeKey = badgeKey;
    const def = BADGE_DEFINITIONS[badgeKey];
    if (!def) return;

    const unlocked = getUnlockedBadges().includes(badgeKey);
    const modal = document.getElementById('badge-details-modal');
    const iconEl = document.getElementById('badge-modal-icon');
    const titleEl = document.getElementById('badge-modal-title');
    const statusEl = document.getElementById('badge-modal-status-badge');
    const descEl = document.getElementById('badge-modal-desc');
    const shareBtn = document.getElementById('badge-modal-share-btn');

    if (iconEl) iconEl.innerText = def.icon;
    if (titleEl) titleEl.innerText = def.title;
    if (descEl) descEl.innerText = def.desc;

    if (statusEl) {
        if (unlocked) {
            statusEl.innerText = '✨ وسام مفتوح ومكتسب!';
            statusEl.style.background = '#fbbf24';
            statusEl.style.color = '#031024';
            if (shareBtn) shareBtn.style.display = 'inline-flex';
        } else {
            statusEl.innerText = '🔒 وسام مقفل - أكمل التحدي لفتحه!';
            statusEl.style.background = 'rgba(255,255,255,0.15)';
            statusEl.style.color = '#fff';
            if (shareBtn) shareBtn.style.display = 'none';
        }
    }

    if (modal) modal.style.display = 'flex';
}

function closeBadgeModal() {
    const modal = document.getElementById('badge-details-modal');
    if (modal) modal.style.display = 'none';
}

function shareBadgeWhatsApp() {
    const def = BADGE_DEFINITIONS[activeModalBadgeKey];
    if (!def) return;
    const text = encodeURIComponent(
        '🛡️ إنجاز أسطوري جديد في تطبيق المذاكرة المتكامل!\n' +
        'فتحت وسام: ' + def.title + ' ' + def.icon + '\n' +
        def.desc + '\n' +
        'يلا اتحدى نفسك وافتح أوسمتك معايا! 🚀'
    );
    window.open('https://api.whatsapp.com/send?text=' + text, '_blank');
}

// Global binds
window.speakCheer = speakCheer;
window.playHeartbeatThump = playHeartbeatThump;
window.toggleAmbientSound = toggleAmbientSound;
window.stopAmbientSound = stopAmbientSound;
window.spinLuckyChallengeWheel = spinLuckyChallengeWheel;
window.setWheelCategory = setWheelCategory;
window.launchTargetLuckyChallenge = launchTargetLuckyChallenge;
window.initBadges = initBadges;
window.unlockBadge = unlockBadge;
window.showBadgeDetails = showBadgeDetails;
window.closeBadgeModal = closeBadgeModal;
window.shareBadgeWhatsApp = shareBadgeWhatsApp;


// =========================================================================
// === COMMITMENT & FUN BALANCE: SELF-REWARDS & LIGHTHEARTED PENALTIES ===
// =========================================================================

const DEFAULT_PENALTIES = [
    {
        id: 'cold_water',
        icon: '🥶',
        title: 'صدمة المياه المتلجة',
        desc: 'اغسل وشك بماية متلجة جداً، وبص لنفسك في المراية وقول: "أنا بطل ومش هستسلم تاني!"',
        funTip: 'بتفوق المخ فوراً وبتطرد هرمون الكسل! 🧠⚡'
    },
    {
        id: 'pushups',
        icon: '💪',
        title: '15 ضغطة المحارب',
        desc: 'انزل على الأرض واعمل 15 عدة ضغط (أو 20 سكوات) حالاً وفوق جسمك وعضلاتك!',
        funTip: 'هتضخ دم في دماغك وهترجع تركز غصب عنك!'
    },
    {
        id: 'dishes',
        icon: '🍽️',
        title: 'بطل غسيل المواعين',
        desc: 'قوم على المطبخ فوراً واغسل كل المواعين اللي في الحوض وفرح مامتك بيك!',
        funTip: 'دعوة حلوة من والدتك هتفتحلك أبواب الفهم والتركيز ✨'
    },
    {
        id: 'desk_clean',
        icon: '🧹',
        title: 'سباق ترتيب المكتب السريع',
        desc: 'معاك 3 دقائق فقط ترتب مكتبك وسريرك وتخلي المكان حواليك يلمع بدون أي كسل!',
        funTip: 'المكان المنظم بيريح الأعصاب ويفتح النفس للمذاكرة 📚'
    },
    {
        id: 'evil_laugh',
        icon: '🪞',
        title: 'ضحكة الشر في المراية',
        desc: 'بص لنفسك في المراية واضحك ضحكة شريرة لمدة 15 ثانية وقول: "الكسل خسران وأنا اللي هكسب!"',
        funTip: 'الضحك بيطرد التوتر وبيفرفشك 😂'
    },
    {
        id: 'phone_jail',
        icon: '📵',
        title: 'حبس الموبايل ساعة في أوضة تانية',
        desc: 'شيل الموبايل حطه في أبعد درج في أوضة تانية واقفل الباب عليه لمدة ساعة كاملة!',
        funTip: 'عشان تعرف مين المتحكم في التاني! 🔒'
    },
    {
        id: 'water_jumping',
        icon: '🥛',
        title: 'شرب المياه وقفزات النشاط',
        desc: 'اشرب كوبايتين كبار مياه واعمل 15 قفزة (Jumping Jacks) فوراً في مكانك!',
        funTip: 'ترطيب + حركة = طاقة خارقة فورية ⚡'
    },
    {
        id: 'confess_friend',
        icon: '📞',
        title: 'اعتراف الكسل لصاحبك',
        desc: 'ابعت لصاحبك فويس نوت 5 ثواني قوله: "أنا استسلمت بس راجع أعوض وهكتسحك!" واقفل النت 😂',
        funTip: 'الإحراج الصحي بيولد إصرار حديدي! 🔥'
    },
    {
        id: 'no_sugar',
        icon: '🚫🍫',
        title: 'صيام السكر والمسليات',
        desc: 'امنع نفسك من أي شيبسي أو سكريات أو شيكولاتة لبقية اليوم كفارة عن الهروب!',
        funTip: 'انضباط ذاتي قوي يرجعلك السيطرة 🧠'
    },
    {
        id: 'dramatic_poem',
        icon: '🎭',
        title: 'القصيدة الحماسية المسرحية',
        desc: 'اقف في نص الأوضة وقول بصوت مسرحي مرتفع: "سأذاكر وأنتصر ولن أستسلم للكروان المنكسر!" 😂',
        funTip: 'الفرفشة بتكسر الملل والجمود!'
    },
    {
        id: 'silent_apology',
        icon: '🧘‍♂️',
        title: 'اعتذار دقيقتين للضمير',
        desc: 'اقعد على الأرض، غمض عينك وخد 10 أنفاس عميقة واعتذر لكتابك بابتسامة وارجع افتحه!',
        funTip: 'التصالح مع الذات أحسن من جلد الذات 🕊️'
    }
];

const DEFAULT_REWARDS = [
    {
        id: 'youtube_anime',
        icon: '🍿',
        title: 'ربع ساعة يوتيوب أو حلقة أنمي',
        desc: 'اتفرج على اللي بتحبه لمدة 15 دقيقة كاملة بدون ذرة تأنيب ضمير.. إنت تعبت وتستاهل!'
    },
    {
        id: 'iced_coffee',
        icon: '☕🧊',
        title: 'مشروب فاخر أو آيس كوفي',
        desc: 'اعمل لنفسك كوباية قهوة مثلجة بمزاج رايق أو عصير فريش واشربه بروقان واستمتع!'
    },
    {
        id: 'sweet_treat',
        icon: '🍫✨',
        title: 'شوكولاتة أو حلى مفضل',
        desc: 'خد قطعتين من الشوكولاتة المفضلة ليك أو تحلية بتحبها كمكافأة طاقة لمخك الشغال!'
    },
    {
        id: 'gaming_session',
        icon: '🎮🏆',
        title: '20 دقيقة جيمينج ولعبتك المفضلة',
        desc: 'العب ماتش فيفا أو جيم فري فاير أو لعبتك المفضلة لمدة 20 دقيقة وإنت رافع راسك!'
    },
    {
        id: 'power_nap',
        icon: '😴⚡',
        title: 'قيلولة ذهبية (Power Nap) 25 دقيقة',
        desc: 'افرد ضهرك وريح عينك 20-25 دقيقة في هدوء.. تصحى مفرمت كأنك لسه بادي اليوم!'
    },
    {
        id: 'friend_call',
        icon: '📞😂',
        title: 'مكالمة فرفوشة مع صاحبك المقرب',
        desc: 'كلم صاحبك الفرفوش واضحكوا وهزروا 10 دقايق عن أي حاجة غير المذاكرة والامتحانات!'
    },
    {
        id: 'guilt_free_scroll',
        icon: '📱✨',
        title: '15 دقيقة سوشيال ميديا بدون ذنب',
        desc: 'افتح ريلز أو إنستجرام وتصفح براحتك بروقان.. ضميرك راضي لأنك خلصت تحديك!'
    },
    {
        id: 'favorite_meal',
        icon: '🍕🎉',
        title: 'اطلب أو حضر وجبتك المفضلة',
        desc: 'كافئ نفسك بأكلتك المفضلة (بيتزا، برجر، شاورما..) احتفالاً بصمودك وإنجازك!'
    },
    {
        id: 'relax_shower',
        icon: '🚿🧼',
        title: 'دش دافئ منعش مع موسيقى هادية',
        desc: 'خد حمام مياه دافئة منعش يفك عضلات ضهرك ورقبتك ويروق جسمك بالكامل!'
    },
    {
        id: 'outdoor_walk',
        icon: '🚶‍♂️🌳',
        title: 'تمشية ربع ساعة في الهواء الطلق',
        desc: 'انزل اتمشى في الشارع أو البلكونة، اتنفس هواء نقي واسمع حاجة بتحبها في ودانك!'
    },
    {
        id: 'wishlist_gift',
        icon: '🎁🛍️',
        title: 'شراء حاجة كنت مأجلها',
        desc: 'اشتري لنفسك قلم جديد، نوت بوك شيك، أو حاجة بسيطة كنت حاططها في بالك!'
    }
];

let activeSelectedReward = DEFAULT_REWARDS[0];
let activeSelectedPenalty = DEFAULT_PENALTIES[0];
let customModalMode = 'reward';

function getCombinedRewards() {
    try {
        const stored = localStorage.getItem('study_custom_rewards');
        const custom = stored ? JSON.parse(stored) : [];
        return [...custom, ...DEFAULT_REWARDS];
    } catch (e) {
        return DEFAULT_REWARDS;
    }
}

function getCombinedPenalties() {
    try {
        const stored = localStorage.getItem('study_custom_penalties');
        const custom = stored ? JSON.parse(stored) : [];
        return [...custom, ...DEFAULT_PENALTIES];
    } catch (e) {
        return DEFAULT_PENALTIES;
    }
}

function getRewardsClaimedCount() {
    return parseInt(localStorage.getItem('study_rewards_claimed_count') || '0', 10);
}

function getPenaltiesClearedCount() {
    return parseInt(localStorage.getItem('study_penalties_cleared_count') || '0', 10);
}

function updateCommitmentStatsUI() {
    const rEl = document.getElementById('rewards-claimed-counter');
    const pEl = document.getElementById('penalties-cleared-counter');
    if (rEl) rEl.innerText = getRewardsClaimedCount();
    if (pEl) pEl.innerText = getPenaltiesClearedCount();
}

function renderRewardDisplay(reward) {
    if (!reward) return;
    activeSelectedReward = reward;
    const iconEl = document.getElementById('reward-display-icon');
    const titleEl = document.getElementById('reward-display-title');
    const descEl = document.getElementById('reward-display-desc');
    if (iconEl) iconEl.innerText = reward.icon || '🎁';
    if (titleEl) titleEl.innerText = reward.title;
    if (descEl) descEl.innerText = reward.desc;
}

function renderPenaltyDisplay(penalty) {
    if (!penalty) return;
    activeSelectedPenalty = penalty;
    const iconEl = document.getElementById('penalty-display-icon');
    const titleEl = document.getElementById('penalty-display-title');
    const descEl = document.getElementById('penalty-display-desc');
    const tipEl = document.getElementById('penalty-display-tip');
    if (iconEl) iconEl.innerText = penalty.icon || '🎭';
    if (titleEl) titleEl.innerText = penalty.title;
    if (descEl) descEl.innerText = penalty.desc;
    if (tipEl) tipEl.innerText = penalty.funTip || '💡 نفذ الحكم عشان ترجع للفورمة وتصالح ضميرك!';
}

function initCommitmentBalanceUI() {
    updateCommitmentStatsUI();
    const rewards = getCombinedRewards();
    const penalties = getCombinedPenalties();
    if (rewards.length > 0) renderRewardDisplay(rewards[0]);
    if (penalties.length > 0) renderPenaltyDisplay(penalties[0]);
}

function drawRandomReward() {
    const list = getCombinedRewards();
    if (!list.length) return;
    let chosen = list[Math.floor(Math.random() * list.length)];
    if (list.length > 1 && chosen.id === activeSelectedReward?.id) {
        chosen = list[(list.indexOf(chosen) + 1) % list.length];
    }
    playWebAudioChime('strike');
    renderRewardDisplay(chosen);
}

function claimCurrentReward() {
    const current = getRewardsClaimedCount() + 1;
    localStorage.setItem('study_rewards_claimed_count', current);
    updateCommitmentStatsUI();
    playWebAudioChime('victory');
    launchChallengeConfetti(2500);
    speakCheer('ألف مبروك يا بطل! كافأت نفسك وتستاهل كل خير!');
}

function drawRandomPenalty() {
    const list = getCombinedPenalties();
    if (!list.length) return;
    let chosen = list[Math.floor(Math.random() * list.length)];
    if (list.length > 1 && chosen.id === activeSelectedPenalty?.id) {
        chosen = list[(list.indexOf(chosen) + 1) % list.length];
    }
    playWebAudioChime('funny');
    renderPenaltyDisplay(chosen);
}

function serveCurrentPenalty() {
    const current = getPenaltiesClearedCount() + 1;
    localStorage.setItem('study_penalties_cleared_count', current);
    updateCommitmentStatsUI();
    playWebAudioChime('levelup');
    speakCheer('عاش يا وحش! كفارة مقبولة ورجعت للفورمة وأقوى من الأول!');
}

// --- Victory Modal Integration ---
function openRewardRevealModalFromVictory() {
    closeVictoryModal();
    const list = getCombinedRewards();
    const chosen = list[Math.floor(Math.random() * list.length)];
    activeSelectedReward = chosen;
    renderRewardDisplay(chosen);

    const modal = document.getElementById('challenge-reward-reveal-modal');
    const iconEl = document.getElementById('modal-reward-icon');
    const titleEl = document.getElementById('modal-reward-title');
    const descEl = document.getElementById('modal-reward-desc');

    if (iconEl) iconEl.innerText = chosen.icon || '🎁';
    if (titleEl) titleEl.innerText = chosen.title;
    if (descEl) descEl.innerText = chosen.desc;

    if (modal) modal.style.display = 'flex';
    playWebAudioChime('victory');
    launchChallengeConfetti(3000);
    speakCheer('تستاهل تكافئ نفسك يا بطل! اختار لك التطبيق هذه المكافأة بضمير مرتاح!');
}

function confirmClaimRewardModal() {
    claimCurrentReward();
    closeRewardModal();
}

function rollAnotherRewardModal() {
    const list = getCombinedRewards();
    let chosen = list[Math.floor(Math.random() * list.length)];
    if (list.length > 1 && chosen.id === activeSelectedReward?.id) {
        chosen = list[(list.indexOf(chosen) + 1) % list.length];
    }
    activeSelectedReward = chosen;
    renderRewardDisplay(chosen);

    const titleEl = document.getElementById('modal-reward-title');
    const descEl = document.getElementById('modal-reward-desc');
    const iconEl = document.getElementById('modal-reward-icon');
    if (iconEl) iconEl.innerText = chosen.icon || '🎁';
    if (titleEl) titleEl.innerText = chosen.title;
    if (descEl) descEl.innerText = chosen.desc;
    playWebAudioChime('strike');
}

function closeRewardModal() {
    const modal = document.getElementById('challenge-reward-reveal-modal');
    if (modal) modal.style.display = 'none';
}

// --- Forfeit / Penalty Trigger (Called on Cancel/Give Up) ---
function triggerChallengeForfeit(challengeTitle = 'التحدي') {
    const list = getCombinedPenalties();
    const chosen = list[Math.floor(Math.random() * list.length)];
    activeSelectedPenalty = chosen;
    renderPenaltyDisplay(chosen);

    const modal = document.getElementById('challenge-penalty-modal');
    const headline = document.getElementById('modal-penalty-headline');
    const subtitle = document.getElementById('modal-penalty-subtitle');
    const miniIcon = document.getElementById('modal-penalty-mini-icon');
    const titleEl = document.getElementById('modal-penalty-title');
    const descEl = document.getElementById('modal-penalty-desc');
    const tipEl = document.getElementById('modal-penalty-tip');

    if (headline) headline.innerText = `أوبااا! استسلمت في ${challengeTitle}؟ 😂`;
    if (subtitle) subtitle.innerText = 'مش هنسيبك تهرب كدة ببساطة! نفذ الحكم الطريف ده حالاً عشان تكفر عن ذنب الهروب وترجع للفورمة:';
    if (miniIcon) miniIcon.innerText = chosen.icon || '🥶';
    if (titleEl) titleEl.innerText = chosen.title;
    if (descEl) descEl.innerText = chosen.desc;
    if (tipEl) tipEl.innerText = chosen.funTip || '💡 نفذ الحكم عشان تصالح ضميرك!';

    if (modal) modal.style.display = 'flex';
    playWebAudioChime('funny');
    speakCheer('أوبااا! استسلمت وكسلت؟ مش هنسيبك تهرب كدة! لازم تنفذ الحكم ده الأول!');
}

function confirmServePenaltyModal() {
    serveCurrentPenalty();
    closePenaltyModal();
}

function rollAnotherPenaltyModal() {
    const list = getCombinedPenalties();
    let chosen = list[Math.floor(Math.random() * list.length)];
    if (list.length > 1 && chosen.id === activeSelectedPenalty?.id) {
        chosen = list[(list.indexOf(chosen) + 1) % list.length];
    }
    activeSelectedPenalty = chosen;
    renderPenaltyDisplay(chosen);

    const miniIcon = document.getElementById('modal-penalty-mini-icon');
    const titleEl = document.getElementById('modal-penalty-title');
    const descEl = document.getElementById('modal-penalty-desc');
    const tipEl = document.getElementById('modal-penalty-tip');

    if (miniIcon) miniIcon.innerText = chosen.icon || '🥶';
    if (titleEl) titleEl.innerText = chosen.title;
    if (descEl) descEl.innerText = chosen.desc;
    if (tipEl) tipEl.innerText = chosen.funTip || '💡 نفذ الحكم عشان تصالح ضميرك!';
    playWebAudioChime('funny');
}

function closePenaltyModal() {
    const modal = document.getElementById('challenge-penalty-modal');
    if (modal) modal.style.display = 'none';
}

// --- Custom Additions Modal ---
function openAddCustomModal(type = 'reward') {
    customModalMode = type;
    const modal = document.getElementById('add-custom-modal');
    const titleEl = document.getElementById('custom-modal-title');
    const subtitleEl = document.getElementById('custom-modal-subtitle');
    const titleInput = document.getElementById('custom-item-title');
    const descInput = document.getElementById('custom-item-desc');

    if (titleInput) titleInput.value = '';
    if (descInput) descInput.value = '';

    if (type === 'reward') {
        if (titleEl) titleEl.innerText = 'إضافة مكافأة ذاتية مخصصة ✨';
        if (subtitleEl) subtitleEl.innerText = 'اكتب شيئاً تحبه تكافئ به نفسك عند إنجاز التحدي والمذاكرة بضمير:';
        if (titleInput) titleInput.placeholder = 'مثال: وجبة شاورما، حلقة مسلسل، ماتش بلايستيشن...';
    } else {
        if (titleEl) titleEl.innerText = 'إضافة حكم مضحك مخصص 😂';
        if (subtitleEl) subtitleEl.innerText = 'اكتب حكماً طريفاً أو تحدياً بدنياً تنفذه لو كسلت أو استسلمت:';
        if (titleInput) titleInput.placeholder = 'مثال: غسيل الحوض، 20 ضغط، الجري في المكان...';
    }

    if (modal) modal.style.display = 'flex';
}

function closeAddCustomModal() {
    const modal = document.getElementById('add-custom-modal');
    if (modal) modal.style.display = 'none';
}

function saveCustomItem() {
    const titleInput = document.getElementById('custom-item-title');
    const descInput = document.getElementById('custom-item-desc');
    const title = titleInput?.value.trim();
    const desc = descInput?.value.trim() || title;

    if (!title) {
        alert('من فضلك اكتب عنوان المكافأة أو الحكم أولاً!');
        return;
    }

    if (customModalMode === 'reward') {
        const newItem = {
            id: 'custom_reward_' + Date.now(),
            icon: '🎁✨',
            title: title,
            desc: desc
        };
        const list = JSON.parse(localStorage.getItem('study_custom_rewards') || '[]');
        list.unshift(newItem);
        localStorage.setItem('study_custom_rewards', JSON.stringify(list));
        renderRewardDisplay(newItem);
        playWebAudioChime('levelup');
        alert('تمت إضافة مكافأتك الخاصة بنجاح! كافيء نفسك بها لما تنجز! 🥳');
    } else {
        const newItem = {
            id: 'custom_penalty_' + Date.now(),
            icon: '🎭⚡',
            title: title,
            desc: desc,
            funTip: '💡 حكمك الخاص عشان ترجع أقوى وتكسر الكسل! 💪'
        };
        const list = JSON.parse(localStorage.getItem('study_custom_penalties') || '[]');
        list.unshift(newItem);
        localStorage.setItem('study_custom_penalties', JSON.stringify(list));
        renderPenaltyDisplay(newItem);
        playWebAudioChime('funny');
        alert('تمت إضافة حكمك الطريف بنجاح! 😂');
    }

    closeAddCustomModal();
}

// Commitment binds
window.initCommitmentBalanceUI = initCommitmentBalanceUI;
window.drawRandomReward = drawRandomReward;
window.claimCurrentReward = claimCurrentReward;
window.drawRandomPenalty = drawRandomPenalty;
window.serveCurrentPenalty = serveCurrentPenalty;
window.openRewardRevealModalFromVictory = openRewardRevealModalFromVictory;
window.confirmClaimRewardModal = confirmClaimRewardModal;
window.rollAnotherRewardModal = rollAnotherRewardModal;
window.closeRewardModal = closeRewardModal;
window.triggerChallengeForfeit = triggerChallengeForfeit;
window.confirmServePenaltyModal = confirmServePenaltyModal;
window.rollAnotherPenaltyModal = rollAnotherPenaltyModal;
window.closePenaltyModal = closePenaltyModal;
window.openAddCustomModal = openAddCustomModal;
window.closeAddCustomModal = closeAddCustomModal;
window.saveCustomItem = saveCustomItem;

/* ============================================================
   🌟 LIVE & INTERACTIVE CHALLENGES SUITE (v56)
   Live Community Pulse, Daily Streak, Mystery Chest, 
   Daily Live Quest, Scientific CSI Detective Arena & XP Vault
   ============================================================ */

function addDirectChallengerXP(amount, reason = '') {
    const oldXP = getChallengeXP();
    const newXP = oldXP + amount;
    localStorage.setItem('study_challenges_xp', newXP);
    initChallengeDashboard();
    return newXP;
}

// 🟢 1. Real User Challenge Progress & Activity Summary (No fabricated counts or fake names!)
let livePulseInterval = null;

function initLivePulseSystem() {
    const countEl = document.getElementById('live-online-students-text');
    const tickerEl = document.getElementById('live-community-ticker');
    if (!countEl || !tickerEl) return;

    if (livePulseInterval) clearInterval(livePulseInterval);

    const refreshRealPulse = () => {
        const xp = typeof getChallengeXP === 'function' ? getChallengeXP() : (parseInt(localStorage.getItem('study_challenges_xp') || '0', 10) || 0);
        const streak = parseInt(localStorage.getItem('study_streak_count') || '1', 10) || 1;
        const doneTasks = Array.isArray(tasks) ? tasks.filter(t => t && t.completed).length : 0;
        const totalTasks = Array.isArray(tasks) ? tasks.length : 0;

        countEl.innerText = `رصيدك الحقيقي: ${xp} XP • شعلة الاستمرار: ${streak} يوم 🔥`;
        tickerEl.innerText = totalTasks > 0
            ? `أنجزت ${doneTasks} من أصل ${totalTasks} مهمة مذاكرة مسجلة لك حتى الآن`
            : 'أكمل تحدياتك ومهامك اليومية لتسجيل نقاط حقيقية في ملفك الشخصي!';
    };

    refreshRealPulse();
    livePulseInterval = setInterval(refreshRealPulse, 15000);
}

// 🔥 2. Daily Streak & Mystery Box System
let chestTimerInterval = null;

function initDailyStreakSystem() {
    const todayStr = new Date().toISOString().slice(0, 10);
    const lastDate = localStorage.getItem('study_last_streak_date');
    let streakCount = parseInt(localStorage.getItem('study_streak_count') || '1', 10);
    let shields = parseInt(localStorage.getItem('study_streak_shields') || '0', 10);

    if (lastDate && lastDate !== todayStr) {
        const lastTime = new Date(lastDate).getTime();
        const nowTime = new Date(todayStr).getTime();
        const diffDays = Math.round((nowTime - lastTime) / (1000 * 60 * 60 * 24));

        if (diffDays === 1) {
            streakCount += 1;
            localStorage.setItem('study_streak_count', streakCount);
        } else if (diffDays > 1) {
            if (shields > 0) {
                shields -= 1;
                localStorage.setItem('study_streak_shields', shields);
                alert('🛡️ تم تفعيل درع حماية الشعلة تلقائياً للحفاظ على رصيد أيامك المتتالية!');
            } else {
                streakCount = 1;
                localStorage.setItem('study_streak_count', streakCount);
            }
        }
    }

    localStorage.setItem('study_last_streak_date', todayStr);

    const streakDisplay = document.getElementById('streak-days-display');
    const shieldBadge = document.getElementById('streak-shields-count-badge');
    const subMsg = document.getElementById('streak-sub-message');

    // Dashboard Banner Elements
    const dashStreakTitle = document.getElementById('dash-streak-title');
    const dashMysteryBadge = document.getElementById('dash-mystery-badge');
    const dashStreakSub = document.getElementById('dash-streak-sub');

    if (streakDisplay) streakDisplay.innerText = `${streakCount} أيام متتالية 🔥`;
    if (shieldBadge) shieldBadge.innerText = `🛡️ ${shields} دروع`;
    if (dashStreakTitle) dashStreakTitle.innerText = `شعلة التزامك: ${streakCount} أيام متتالية! 🔥`;

    // Sync to Mobile Header Flame and Desktop Sidebar
    const headerStreakCount = document.getElementById('header-streak-count');
    if (headerStreakCount) headerStreakCount.innerText = streakCount;
    const desktopStreakCount = document.getElementById('desktop-streak-count');
    if (desktopStreakCount) desktopStreakCount.innerText = streakCount;

    if (subMsg) {
        if (streakCount >= 7) {
            subMsg.innerText = 'أنت أسطورة حقيقية! شعلتك مشتعلة لأسبوع كامل ومضاعف XP نشط! 👑';
        } else {
            subMsg.innerText = `أنت في اليوم ${streakCount} من الالتزام! استمر لتحمي شعلتك وتضاعف الـ XP!`;
        }
    }

    if (dashStreakSub) {
        dashStreakSub.innerText = `رصيدك: ${streakCount} أيام متتالية | ادخل لتخوض تحدي اليوم ومحقق القضايا العلمية! ⚡`;
    }

    // Mystery Box State
    const claimedDate = localStorage.getItem('study_mystery_chest_claimed_date');
    const chestIcon = document.getElementById('mystery-chest-icon');
    const statusPill = document.getElementById('mystery-chest-status-pill');
    const chestDesc = document.getElementById('mystery-chest-desc');
    const countdownWrap = document.getElementById('mystery-chest-countdown');
    const nextTimer = document.getElementById('chest-next-timer');

    if (claimedDate === todayStr) {
        if (chestIcon) chestIcon.classList.remove('chest-shaking');
        if (statusPill) {
            statusPill.innerText = 'تم الاستلام ✅';
            statusPill.style.background = 'rgba(16, 185, 129, 0.2)';
            statusPill.style.borderColor = '#10b981';
            statusPill.style.color = '#34d399';
        }
        if (dashMysteryBadge) {
            dashMysteryBadge.innerText = '✅ استلمت هدية اليوم';
            dashMysteryBadge.style.background = 'rgba(16, 185, 129, 0.2)';
            dashMysteryBadge.style.color = '#34d399';
            dashMysteryBadge.style.borderColor = 'rgba(16, 185, 129, 0.4)';
        }
        if (chestDesc) chestDesc.innerText = 'استلمت هديتك لليوم! ارجع غداً لاستلام هدية ومضاعف جديد!';
        if (countdownWrap) countdownWrap.style.display = 'block';

        if (chestTimerInterval) clearInterval(chestTimerInterval);
        const updateChestTimer = () => {
            const now = new Date();
            const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
            const diff = tomorrow - now;
            const h = String(Math.floor(diff / (1000 * 60 * 60))).padStart(2, '0');
            const m = String(Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))).padStart(2, '0');
            const s = String(Math.floor((diff % (1000 * 60)) / 1000)).padStart(2, '0');
            if (nextTimer) nextTimer.innerText = `${h}:${m}:${s}`;
        };
        updateChestTimer();
        chestTimerInterval = setInterval(() => { if (!document.hidden && document.getElementById("chest-next-timer")) updateChestTimer(); }, 1000);
    } else {
        if (chestIcon) chestIcon.classList.add('chest-shaking');
        if (statusPill) {
            statusPill.innerText = 'جاهز للفتح ✨';
            statusPill.style.background = 'rgba(245, 158, 11, 0.25)';
            statusPill.style.borderColor = '#fbbf24';
            statusPill.style.color = '#fbbf24';
        }
        if (dashMysteryBadge) {
            dashMysteryBadge.innerText = '🎁 هدية اليوم جاهزة للفتح!';
            dashMysteryBadge.style.background = 'rgba(245, 158, 11, 0.25)';
            dashMysteryBadge.style.color = '#fbbf24';
            dashMysteryBadge.style.borderColor = 'rgba(245, 158, 11, 0.5)';
        }
        if (chestDesc) chestDesc.innerText = 'اضغط هنا لاستلام هديتك المجانية اليومية ومضاعف الـ XP! 🎲';
        if (countdownWrap) countdownWrap.style.display = 'none';
        if (chestTimerInterval) clearInterval(chestTimerInterval);
    }
}

function triggerDailyMysteryChest() {
    const todayStr = new Date().toISOString().slice(0, 10);
    const claimedDate = localStorage.getItem('study_mystery_chest_claimed_date');

    if (claimedDate === todayStr) {
        speakCheer('استلمت هديتك اليومية بالفعل يا بطل! الصندوق القادم سيفتح غداً بإذن الله!');
        alert('لقد استلمت هدية اليوم بالفعل! الصندوق القادم يفتح منتصف الليل 🎁');
        return;
    }

    const roll = Math.random();
    let prize = {};

    if (roll < 0.35) {
        addDirectChallengerXP(50);
        prize = {
            icon: '⚡🎁',
            title: 'مبروك! +50 XP هدية فورية!',
            val: '+50 XP',
            desc: 'تمت إضافة 50 نقطة خبرة لرصيدك وتقدمت نحو رتبتك التالية!'
        };
    } else if (roll < 0.60) {
        addDirectChallengerXP(100);
        prize = {
            icon: '💎👑',
            title: 'جائزة كبرى نادرة: +100 XP!',
            val: '+100 XP Super Boost',
            desc: 'حظك عالي النهاردة! ربحت 100 نقطة خبرة دفعة واحدة!'
        };
    } else if (roll < 0.85) {
        let shields = parseInt(localStorage.getItem('study_streak_shields') || '0', 10) + 1;
        localStorage.setItem('study_streak_shields', shields);
        prize = {
            icon: '🛡️✨',
            title: 'درع حماية الشعلة الأسطوري!',
            val: '+1 درع حماية (Streak Freeze)',
            desc: 'تمت إضافة درع حماية لحسابك! لو انشغلت يوم وما فتحتش التطبيق، الشعلة مش هتنكسر!'
        };
    } else {
        addDirectChallengerXP(40);
        prize = {
            icon: '💡🌟',
            title: 'كبسولة الحكمة والتركيز + 40 XP!',
            val: '+40 XP & نصيحة ذهبية',
            desc: '«النجاح لا يتطلب عظمة، بل يتطلب الاستمرار والتركيز اليومي!» - تم تعزيز رصيدك بـ 40 XP!'
        };
    }

    localStorage.setItem('study_mystery_chest_claimed_date', todayStr);
    initDailyStreakSystem();
    playWebAudioChime('levelup');
    launchChallengeConfetti(3500);
    speakCheer('مبروك يا بطل! فتحت صندوق الحظ اليومي وحصلت على هديتك!');

    const modal = document.getElementById('mystery-chest-modal');
    const valEl = document.getElementById('chest-prize-value');
    const descEl = document.getElementById('chest-prize-desc');
    const titleEl = document.getElementById('chest-reveal-title');
    const iconEl = document.getElementById('chest-reveal-icon');

    if (valEl) valEl.innerText = prize.val;
    if (descEl) descEl.innerText = prize.desc;
    if (titleEl) titleEl.innerText = prize.title;
    if (iconEl) iconEl.innerText = prize.icon;
    if (modal) modal.style.display = 'flex';
}

function closeMysteryChestModal() {
    const modal = document.getElementById('mystery-chest-modal');
    if (modal) modal.style.display = 'none';
}

// 🎯 3. Daily Live Quest System
const DAILY_QUESTS = [
    {
        day: 0,
        title: "⚡ مهمة الأحد: فلاش كويز 60 ثانية للمفاهيم",
        desc: "أثبت فهمك العميق وأجب على 3 ألغاز سريعة في المحقق العلمي واكسب +200 XP مضاعفة!",
        target: "csi",
        btnText: "بدء فلاش كويز المحقق ⚡"
    },
    {
        day: 1,
        title: "📵 مهمة الاثنين: العزل الإلكتروني التام",
        desc: "أنجز جلسة قنبلة التركيز (25 دقيقة) بدون تشتت أو خروج من التطبيق لتكسب +200 XP إضافية!",
        target: "bomb",
        btnText: "إشعال فتيل قنبلة التركيز 💣"
    },
    {
        day: 2,
        title: "🕵️‍♂️ مهمة الثلاثاء: كشف الخدعة العلمية الكبرى",
        desc: "حل قضية درسك في محقق القضايا والجرائم العلمية (CSI) واكشف الخطأ العلمي في 3 دقائق!",
        target: "csi",
        btnText: "فحص مسرح الجريمة العلمية 🔍"
    },
    {
        day: 3,
        title: "🎙️ مهمة الأربعاء: تحدي فاينمان الصوتي للشرح",
        desc: "اشرح أصعب فكرة في درسك بصوتك أو في مذكرة سريعة كأنك بتشرحها لطفل لتثبيتها في عقلك للأبد!",
        target: "csi",
        btnText: "ابدأ تحدي الشرح والمحقق 🎙️"
    },
    {
        day: 4,
        title: "⚔️ مهمة الخميس: معركة سحق زعيم الكسل",
        desc: "سدد 4 ضربات قاضية لزعيم المماطلة وأنهِ 4 جولات تركيز لتنال درع الزعيم و+200 XP!",
        target: "boss",
        btnText: "دخول ساحة قتال الزعيم ⚔️"
    },
    {
        day: 5,
        title: "🌿 مهمة الجمعة: صفاء الذهن والتأمل العميق",
        desc: "شغّل صوت المطر أو هدوء الطبيعة وأنجز جلسة نمو شجرة التركيز الخالدة لتنال +200 XP!",
        target: "tree",
        btnText: "غرس شجرة التركيز 🌳"
    },
    {
        day: 6,
        title: "🎡 مهمة السبت: ماراثون عجلة الحظ الكبرى",
        desc: "دور عجلة التحديات ونفّذ التحدي الذي تختاره لك العجلة اليوم لتنال مكافأة +200 XP!",
        target: "wheel",
        btnText: "دوران عجلة الحظ الآن 🎲"
    }
];

let questCountdownInterval = null;

function initDailyQuestSystem() {
    const todayStr = new Date().toISOString().slice(0, 10);
    const dayOfWeek = new Date().getDay();
    const quest = DAILY_QUESTS.find(q => q.day === dayOfWeek) || DAILY_QUESTS[0];

    const completedDate = localStorage.getItem('study_daily_quest_completed_date');
    const isCompleted = completedDate === todayStr;

    const titleEl = document.getElementById('daily-quest-title');
    const descEl = document.getElementById('daily-quest-desc');
    const btnEl = document.getElementById('daily-quest-action-btn');
    const badgeEl = document.getElementById('quest-completion-badge');
    const timerEl = document.getElementById('quest-countdown-timer');

    if (titleEl) titleEl.innerText = quest.title;
    if (descEl) descEl.innerText = quest.desc;

    if (badgeEl) {
        if (isCompleted) {
            badgeEl.innerText = 'مكتمل بنجاح! 🏆';
            badgeEl.style.background = 'rgba(16, 185, 129, 0.25)';
            badgeEl.style.color = '#34d399';
        } else {
            badgeEl.innerText = 'غير مكتمل ⏳';
            badgeEl.style.background = 'rgba(255, 255, 255, 0.1)';
            badgeEl.style.color = '#cbd5e1';
        }
    }

    if (btnEl) {
        if (isCompleted) {
            btnEl.innerHTML = '<i class="fa-solid fa-check-double"></i> أنجزت مهمة اليوم (+200 XP)';
            btnEl.style.background = 'linear-gradient(135deg, #10b981, #059669)';
            btnEl.disabled = true;
        } else {
            btnEl.innerHTML = `<i class="fa-solid fa-play"></i> ${quest.btnText}`;
            btnEl.style.background = 'linear-gradient(135deg, #ec4899, #8b5cf6)';
            btnEl.disabled = false;
        }
    }

    if (questCountdownInterval) clearInterval(questCountdownInterval);
    const updateCountdown = () => {
        const now = new Date();
        const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        const diff = tomorrow - now;
        const h = String(Math.floor(diff / (1000 * 60 * 60))).padStart(2, '0');
        const m = String(Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))).padStart(2, '0');
        const s = String(Math.floor((diff % (1000 * 60)) / 1000)).padStart(2, '0');
        if (timerEl) timerEl.innerText = `⏳ ينتهي بعد: ${h}:${m}:${s}`;
    };
    updateCountdown();
    questCountdownInterval = setInterval(() => { if (!document.hidden && document.getElementById("daily-quest-timer")) updateCountdown(); }, 1000);
}

function launchDailyQuestAction() {
    const dayOfWeek = new Date().getDay();
    const quest = DAILY_QUESTS.find(q => q.day === dayOfWeek) || DAILY_QUESTS[0];

    if (quest.target === 'csi') {
        const el = document.getElementById('csi-arena-section');
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.style.boxShadow = '0 0 50px rgba(0, 229, 255, 0.6)';
            setTimeout(() => { el.style.boxShadow = ''; }, 2000);
            startCsiDemoCase();
        }
    } else if (quest.target === 'bomb') {
        const el = document.getElementById('card-challenge-bomb');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (quest.target === 'boss') {
        const el = document.getElementById('card-challenge-boss');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (quest.target === 'tree') {
        const el = document.getElementById('card-challenge-tree');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (quest.target === 'wheel') {
        const el = document.getElementById('spin-wheel-btn');
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            spinLuckyChallengeWheel();
        }
    }
}

function completeDailyQuest() {
    const todayStr = new Date().toISOString().slice(0, 10);
    const completedDate = localStorage.getItem('study_daily_quest_completed_date');
    if (completedDate !== todayStr) {
        localStorage.setItem('study_daily_quest_completed_date', todayStr);
        addDirectChallengerXP(200);
        initDailyQuestSystem();
        playWebAudioChime('victory');
        launchChallengeConfetti(4000);
        speakCheer('عاش يا بطل! أتممت مهمة اليوم الحصرية وحصلت على 200 XP مضاعفة!');
    }
}

// 🕵️‍♂️ 4. SCIENTIFIC CSI DETECTIVE ARENA
const CSI_PRESET_CASES = [
    {
        id: "kirchhoff",
        subject: "فيزياء - ثانوية عامة",
        topicKeyword: "كيرشوف",
        title: "⚡ قضية احتراق محول برج الأمل الكهربائي",
        incident: "تم العثور على دائرة كهربائية محترقة عند العقدة الرئيسية (Node A) في برج سكني. المهندس المسؤول ادعى أن التيار الفرعي بالسلك المجهول C كان 1 أمبير فقط، وأن المحول سليم!",
        clues: [
            "🔬 الدليل 1: جهاز الأميتر الرئيسي سجل تيار دخول مقداره 12A للعقدة.",
            "📊 الدليل 2: السلك A يسحب 5A، والسلك B يسحب 4A، والسلك C مجهول.",
            "📜 الدليل 3: قانون كيرشوف الأول ينص على حفظ الشحنة: (مجموع التيارات الداخلة = الخارجة)."
        ],
        question: "ما هي القيمة الحقيقية لتيار السلك C التي تفضح كذب المهندس وتكشف سبب الحريق؟",
        options: [
            "3 أمبير (لأن 12A الداخلة = 5A + 4A + 3A، والمهندس كذب في الـ 1A وأخفى الحمل الزائد!)",
            "1 أمبير كما ادعى المهندس",
            "8 أمبير",
            "صفر أمبير"
        ],
        correctIndex: 0,
        explanation: "طبقاً لقانون كيرشوف الأول (حفظ الشحنة): مجموع التيارات الداخلة (12A) = الخارجة (5A + 4A + C). إذن C = 12 - 9 = 3A! المهندس تستر على تيار إضافي مقداره 2A تسبب في فرقعة المحول!"
    },
    {
        id: "chemical_bonds",
        subject: "كيمياء - مرحلة ثانوية وإعدادية",
        topicKeyword: "الروابط",
        title: "🧪 لغز المسحوق الأبيض X في معمل الأبحاث",
        incident: "تم استبدال مادة تجارب بمسحوق أبيض مجهول X. الفني المتهم ادعى أن المسحوق مركب تساهمي نقي مثل السكر ولا خطر منه!",
        clues: [
            "🔥 الدليل 1: المسحوق يمتلك درجة انصهار فائقة الارتفاع تتجاوز 800 درجة مئوية.",
            "💡 الدليل 2: عند إذابته في الماء، أضاء المصباح الكهربائي بشدة وقوة.",
            "⚖️ الدليل 3: المركبات التساهمية السكرية محاليلها لا توصل الكهرباء ودرجة انصهارها منخفضة."
        ],
        question: "ما هو نوع الرابطة الحقيقية في المسحوق X الذي يدحض ادعاء الفني؟",
        options: [
            "رابطة أيونية قوية بين أيونات موجبة وسالبة (المركب ملح أيوني وليس سكر!)",
            "رابطة تساهمية نقية كما قال الفني",
            "رابطة هيدروجينية ضعيفة فقط",
            "مزيج من الغازات الخاملة"
        ],
        correctIndex: 0,
        explanation: "درجة الانصهار العالية والتوصيل الكهربائي للمحلول دليل قاطع على وجود شبكة بلورية أيونية وأيونات حرة الحركة. الفني كاذب والمركب ملح أيوني قوي!"
    },
    {
        id: "meiosis",
        subject: "أحياء - ثانوية عامة",
        topicKeyword: "ميوزي",
        title: "🧬 لغز التباين الوراثي المفاجئ في المحصول",
        incident: "مزارع اشتكى أن جميع نباتات الجيل الناتج من أبوين متطابقين أظهرت صفات جديدة ومتباينة تماماً، وادعى المهندس المشرف أن هذا انقسام ميتوزي عادي حدث فيه خطأ!",
        clues: [
            "🔬 الدليل 1: المجهر الإلكتروني كشف تبادل قطع من الكروماتيدات غير الشقيقة في الطور التمهيدي الأول.",
            "🌱 الدليل 2: الخلايا الناتجة أحادية المجموعة الصبغية (n) وليست (2n).",
            "📚 الدليل 3: الانقسام الميتوزي ينتج خلايا متطابقة تماماً ولا يحدث فيه تنوع وراثي."
        ],
        question: "ما هي الظاهرة البيولوجية الحقيقية التي تكشف كذب المهندس؟",
        options: [
            "ظاهرة العبور الوراثي (Crossing Over) أثناء الانقسام الميوزي لتكوين الأمشاج",
            "انقسام ميتوزي تعويضي عادي",
            "طفرة مميتة في الجذور",
            "تضاعف صبغي عشوائي"
        ],
        correctIndex: 0,
        explanation: "تبادل قطع الكروماتيدات هو تعريف 'ظاهرة العبور' التي تحدث حصراً في الطور التمهيدي الأول من الانقسام الميوزي، وهي المسؤولة عن التنوع الوراثي في الكائنات الحية!"
    },
    {
        id: "kana_akhwatuha",
        subject: "لغة عربية - نحو وقواعد",
        topicKeyword: "كان",
        title: "📜 لغز التزوير في حجة الوقف القضائية",
        incident: "في نزاع على عقار تاريخي، قدم أحد الأطراف وثيقة كُتب فيها: «ظلَّ المحامونَ حاضرونَ في مجلس القضاء». وادعى محاميه أن الوثيقة صحيحة وفصيحة!",
        clues: [
            "📖 الدليل 1: الفعل (ظلَّ) من أخوات كان، وهي أفعال ناسخة تدخل على الجملة الاسمية.",
            "⚖️ الدليل 2: القاعدة النحوية: ترفع كان وأخواتها المبتدأ ويسمى اسمها، وتنصب الخبر ويسمى خبرها.",
            "✍️ الدليل 3: جمع المذكر السالم يرفع بالواو وينصب ويجر بالياء."
        ],
        question: "أي الصيغ الآتية صحيحة نحوياً وتثبت تزوير الوثيقة وركاكتها؟",
        options: [
            "«ظلَّ المحامونَ حاضرينَ» لأن خبر ظل منصوب بالياء!",
            "«ظل المحامون حاضرون» كما هي صحيحة",
            "«ظل المحامين حاضرين» كلاهما منصوب",
            "كلا الجملتين خطأ نحوي"
        ],
        correctIndex: 0,
        explanation: "«ظلّ» فعل ناسخ، «المحامون» اسمها مرفوع بالواو، و«حاضرين» خبرها منصوب بالياء. كتابتها بالواو (حاضرون) خطأ نحوي فادح يكشف التزوير وركاكة الكاتب!"
    },
    {
        id: "hattin",
        subject: "تاريخ - العصور الوسطى",
        topicKeyword: "حطين",
        title: "⚔️ لغز خريطة المؤونة في معركة حطين (1187م)",
        incident: "مؤرخ من بقايا الصليبيين زعم في مذكراته أن جيشهم هُزم فقط بسبب تفوق عدد المسلمين بأضعاف، وأن القيادة الصليبية لم ترتكب أي خطأ تكتيكي!",
        clues: [
            "🌊 الدليل 1: صلاح الدين استولى على بحيرة طبرية ومنع الصليبيين من الوصول لأي قطرة ماء.",
            "🔥 الدليل 2: أشعل المسلمون النيران في الحشائش الجافة فحاصرتهم النيران والدخان والحر الشديد.",
            "📜 الدليل 3: المصادر المحايدة أكدت أن قادة الصليبيين ساروا في هضبة جرداء بلا ماء في عز الصيف."
        ],
        question: "ما هو السلاح الاستراتيجي الحاسم الذي خطط له صلاح الدين ودمر جيشهم؟",
        options: [
            "خنقهم بسلاح العطش وحرمانهم من مياه طبرية مع حصار الدخان وحرارة الصيف",
            "المفاجأة بالليل والانسحاب",
            "استخدام المدافع الثقيلة (التي لم تكن موجودة حينها)",
            "استسلام الصليبيين طواعية دون التقاء الجيوش"
        ],
        correctIndex: 0,
        explanation: "عبقرية صلاح الدين العسكرية تجلت في استدراجه لجيش الصليبيين عبر منطقة صحراوية مقطوعة في تموز (يوليو)، وسيطرته على منابع مياه طبرية، فمات نصفهم من العطش والإنهاك قبل أن تبدأ المعركة!"
    },
    {
        id: "probability",
        subject: "رياضيات - إحصاء واحتمالات",
        topicKeyword: "احتمال",
        title: "📐 لغز الرقم السري لخزنة المصرف الإلكتروني",
        incident: "مشتبه به حاول سرقة خزنة ذات رمز سري مكون من 3 أرقام مختلفة من بين الأرقام (1، 2، 3، 4، 5). زعم اللص أمام المحقق أنه جرب 15 احتمالاً وأنه كاد يفتحها لأنها ربع كل الاحتمالات!",
        clues: [
            "🔢 الدليل 1: عدد العناصر المتاحة هو 5 أرقام، وطول الرمز 3 خانات دون تكرار (تباديل P).",
            "🧮 الدليل 2: قانون التباديل لاختيار 3 من 5 هو: 5 × 4 × 3.",
            "📊 الدليل 3: الخانة الأولى لها 5 خيارات، والثانية 4، والثالثة 3."
        ],
        question: "كم عدد الاحتمالات الإجمالية للرمز؟ وهل كلام اللص صحيح بأنه جرب الربع؟",
        options: [
            "60 احتمالاً (5 × 4 × 3 = 60)، و15 محاولة تمثل ربع الاحتمالات فعلاً (15 / 60 = 0.25)!",
            "15 احتمالاً فقط (5 + 4 + 3)",
            "125 احتمالاً (5 × 5 × 5)",
            "30 احتمالاً فقط"
        ],
        correctIndex: 0,
        explanation: "عدد التباديل P(5,3) = 5 × 4 × 3 = 60 احتمالاً! و15 من 60 تعادل بالضبط 25% (الربع)! حساباتك دقيقة يا حضرة المحقق!"
    }
];

let activeCsiCase = null;

function initCsiArena() {
    // Initialized ready
}

function selectCsiPreset(topicName) {
    const input = document.getElementById('csi-topic-input');
    if (input) input.value = topicName;
    generateCsiCase();
}

function startCsiDemoCase() {
    const input = document.getElementById('csi-topic-input');
    if (input) input.value = "قانون كيرشوف الأول والثاني (فيزياء 3 ثانوي)";
    generateCsiCase();
}

function startCsiVoiceInput() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const voiceIcon = document.getElementById('csi-voice-icon');
    const input = document.getElementById('csi-topic-input');

    if (!SpeechRecognition) {
        alert('المتصفح لا يدعم الإدخال الصوتي المباشر، يمكنك كتابة اسم الدرس في ثوانٍ!');
        return;
    }

    try {
        const recognition = new SpeechRecognition();
        recognition.lang = 'ar-EG';
        recognition.interimResults = false;

        if (voiceIcon) voiceIcon.className = 'fa-solid fa-spinner fa-spin';

        recognition.onresult = (event) => {
            const spoken = event.results[0][0].transcript;
            if (input) input.value = spoken;
            if (voiceIcon) voiceIcon.className = 'fa-solid fa-microphone';
            generateCsiCase();
        };

        recognition.onerror = () => {
            if (voiceIcon) voiceIcon.className = 'fa-solid fa-microphone';
        };

        recognition.onend = () => {
            if (voiceIcon) voiceIcon.className = 'fa-solid fa-microphone';
        };

        recognition.start();
    } catch(e) {
        if (voiceIcon) voiceIcon.className = 'fa-solid fa-microphone';
    }
}

function generateCsiCase() {
    const input = document.getElementById('csi-topic-input');
    const topic = (input?.value || '').trim();

    if (!topic) {
        alert('من فضلك اكتب اسم الدرس أو اختر موضوعاً جاهزاً (مثال: كيرشوف، الروابط، كان وأخواتها)!');
        return;
    }

    let matched = CSI_PRESET_CASES.find(c => 
        topic.includes(c.topicKeyword) || topic.includes(c.subject) || c.title.includes(topic)
    );

    if (!matched) {
        matched = {
            id: "dynamic_" + Date.now(),
            subject: "المفهوم المختار: " + topic,
            title: `🔍 قضية اللغز العلمي حول: ${topic}`,
            incident: `حدث خلل غير متوقع أثناء تطبيق درس (${topic}) في أحد المشاريع، وقدم أحد الأطراف تفسيراً خاطئاً محاولاً تبرير النتيجة السلبية. مهمتك كمحقق علمي هي كشف الخطأ واسترجاع الحقيقة!`,
            clues: [
                `🔬 الدليل 1: الملاحظات التجريبية الأولية تدل على خرق في القواعد الأساسية لدرس (${topic}).`,
                `📜 الدليل 2: النظريات العلمية المعتمدة تنص على أن المخرجات يجب أن تطابق القوانين الثابتة.`,
                `⚖️ الدليل 3: اعتراف مسجل يشير إلى إهمال أحد الشروط الواجب توفرها في (${topic}).`
            ],
            question: `بصفتك المحقق العلمي، ما هو الاستنتاج الصحيح الذي يعيد الأمور لنصابها في (${topic})؟`,
            options: [
                `تطبيق المفهوم العلمي الصحيح لـ (${topic}) بدقة ومراعاة شروطه المعيارية!`,
                `إلغاء التجربة وتجاهل القواعد العلمية`,
                `الاعتماد على التخمين العشوائي فقط`,
                `لا توجد إجابة صحيحة`
            ],
            correctIndex: 0,
            explanation: `تحليل ممتاز يا حضرة المحقق! فهم القواعد الأساسية وتطبيق شروط (${topic}) هو السبيل الوحيد لاكتشاف الخطأ وإنجاز المهمة بنجاح!`
        };
    }

    activeCsiCase = matched;
    renderCsiCase(matched);
    playWebAudioChime('strike');
}

function renderCsiCase(caseObj) {
    const container = document.getElementById('csi-active-case-container');
    if (!container) return;

    container.style.display = 'block';
    container.innerHTML = `
        <div class="csi-case-file">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 8px; border-bottom: 1px dashed rgba(0, 229, 255, 0.3); padding-bottom: 0.8rem; margin-bottom: 0.8rem;">
                <div>
                    <span style="background: rgba(0, 229, 255, 0.2); color: #00e5ff; padding: 2px 10px; border-radius: 12px; font-size: 0.8rem; font-weight: 700;">
                        📁 ملف قضية نشطة: ${escapeHtml(caseObj.subject)}
                    </span>
                    <h4 style="margin: 6px 0 0 0; color: #fbbf24; font-size: 1.25rem; font-family: 'Tajawal', sans-serif;">
                        ${escapeHtml(caseObj.title)}
                    </h4>
                </div>
                <span style="color: #10b981; font-weight: 800; font-size: 0.95rem; background: rgba(16, 185, 129, 0.15); padding: 4px 12px; border-radius: 20px; border: 1px solid rgba(16, 185, 129, 0.3);">
                    +120 XP 🎖️
                </span>
            </div>

            <div style="background: rgba(0, 0, 0, 0.35); border-radius: 12px; padding: 0.9rem; margin-bottom: 1rem; border-right: 3px solid #ff4757;">
                <strong style="color: #ff6b81; font-size: 0.95rem; display: block; margin-bottom: 4px;">🚨 ملخص البلاغ ومسرح الجريمة:</strong>
                <p style="margin: 0; color: #f1f5f9; font-size: 0.92rem; line-height: 1.6;">${escapeHtml(caseObj.incident)}</p>
            </div>

            <div style="margin-bottom: 0.6rem; font-size: 0.9rem; font-weight: 700; color: #00e5ff;">
                🔬 الأدلة الجنائية المعملية المضبوطة:
            </div>
            <div class="csi-clues-grid">
                ${caseObj.clues.map((c, i) => `
                    <div class="csi-clue-card">
                        ${escapeHtml(c)}
                    </div>
                `).join('')}
            </div>

            <div style="background: rgba(0, 229, 255, 0.08); border-radius: 14px; padding: 1rem; margin-top: 1rem; border: 1px solid rgba(0, 229, 255, 0.3);">
                <div style="font-weight: 800; color: #fff; font-size: 1rem; margin-bottom: 0.8rem;">
                    ⚖️ سؤال المحقق: ${escapeHtml(caseObj.question)}
                </div>
                <div id="csi-options-list">
                    ${caseObj.options.map((opt, idx) => `
                        <button class="csi-choice-btn" id="csi-opt-btn-${idx}" onclick="submitCsiChoice(${idx})">
                            <span style="font-weight: 800; color: #00e5ff;">[${['أ', 'ب', 'ج', 'د'][idx]}]</span>
                            <span>${escapeHtml(opt)}</span>
                        </button>
                    `).join('')}
                </div>
                <div id="csi-verdict-result" style="display: none; margin-top: 1rem;"></div>
            </div>
        </div>
    `;

    container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function submitCsiChoice(selectedIdx) {
    if (!activeCsiCase) return;

    const resultBox = document.getElementById('csi-verdict-result');
    const clickedBtn = document.getElementById(`csi-opt-btn-${selectedIdx}`);

    if (selectedIdx === activeCsiCase.correctIndex) {
        if (clickedBtn) clickedBtn.classList.add('correct');
        addDirectChallengerXP(120);
        completeDailyQuest();
        playWebAudioChime('victory');
        launchChallengeConfetti(3500);
        speakCheer('عاش يا سيادة المحقق! حُكم صحيح ودقيق، كشفت الخدعة وفزت بالقضية!');

        if (resultBox) {
            resultBox.style.display = 'block';
            resultBox.innerHTML = `
                <div style="background: rgba(16, 185, 129, 0.2); border: 1.5px solid #10b981; border-radius: 14px; padding: 1rem; text-align: right;">
                    <div style="display: flex; align-items: center; gap: 8px; color: #34d399; font-size: 1.15rem; font-weight: 800; margin-bottom: 6px;">
                        <span>🏆 حُكم صائب يا سيادة المحقق العبقري! (+120 XP)</span>
                    </div>
                    <p style="margin: 0; color: #f1f5f9; font-size: 0.92rem; line-height: 1.6;">
                        ${activeCsiCase.explanation}
                    </p>
                    <div style="margin-top: 10px; display: flex; gap: 8px; flex-wrap: wrap;">
                        <button onclick="startCsiDemoCase()" class="theme-btn" style="background: linear-gradient(135deg, #00e5ff, #0284c7); color: #031024; border: none; padding: 6px 14px; border-radius: 10px; font-weight: 800; font-size: 0.85rem; cursor: pointer;">
                            🔎 حل قضية أخرى
                        </button>
                    </div>
                </div>
            `;
        }

        activeCsiCase.options.forEach((_, i) => {
            const b = document.getElementById(`csi-opt-btn-${i}`);
            if (b) b.disabled = true;
        });
    } else {
        if (clickedBtn) clickedBtn.classList.add('wrong');
        playWebAudioChime('funny');
        speakCheer('ركز شوية يا حضرة المحقق، الدليل لسه ناقص، فكر مرة تانية!');
        if (resultBox) {
            resultBox.style.display = 'block';
            resultBox.innerHTML = `
                <div style="background: rgba(239, 68, 68, 0.15); border: 1px solid #ef4444; border-radius: 12px; padding: 0.8rem; color: #fca5a5; font-size: 0.88rem;">
                    ⚠️ حُكم غير دقيق! افحص الأدلة الجنائية المعملية بالأعلى جيداً وحاول مرة أخرى!
                </div>
            `;
        }
    }
}

function openCSIHowToModal() {
    const modal = document.getElementById('csi-how-to-modal');
    if (modal) modal.style.display = 'flex';
}
function closeCSIHowToModal() {
    const modal = document.getElementById('csi-how-to-modal');
    if (modal) modal.style.display = 'none';
}

// 💡 5. Smart Guide Modal
function openChallengeGuideModal() {
    const modal = document.getElementById('challenge-how-it-works-modal');
    if (modal) modal.style.display = 'flex';
}
function closeChallengeGuideModal() {
    const modal = document.getElementById('challenge-how-it-works-modal');
    if (modal) modal.style.display = 'none';
}

// 👑 6. XP Rewards Vault & Shields
function openXpVaultModal() {
    const modal = document.getElementById('xp-vault-modal');
    const xpVal = document.getElementById('vault-user-xp');
    if (xpVal) xpVal.innerText = `${getChallengeXP()} XP`;
    if (modal) modal.style.display = 'flex';
}
function closeXpVaultModal() {
    const modal = document.getElementById('xp-vault-modal');
    if (modal) modal.style.display = 'none';
}

function buyVaultItem(itemType, cost) {
    const currentXP = getChallengeXP();
    if (currentXP < cost) {
        speakCheer('نقاط الـ XP بتاعتك لسه مش كفاية يا بطل! كمّل تحديات واكسب نقاط زيادة!');
        alert(`عفواً! رصيدك الحالي (${currentXP} XP) أقل من المطلوب (${cost} XP). أنجز بعض التحديات لتجمع النقاط!`);
        return;
    }

    const newXP = currentXP - cost;
    localStorage.setItem('study_challenges_xp', newXP);

    if (itemType === 'shield') {
        let shields = parseInt(localStorage.getItem('study_streak_shields') || '0', 10) + 1;
        localStorage.setItem('study_streak_shields', shields);
        playWebAudioChime('levelup');
        alert('🎉 مبروك! اشتريت درع حماية الشعلة (Streak Freeze)! لو نسيت تفتح يوم، الشعلة مش هتنكسر!');
    } else if (itemType === 'title_csi') {
        localStorage.setItem('study_active_custom_title', 'محقق العباقرة الخارق 🕵️‍♂️');
        playWebAudioChime('victory');
        alert('👑 مبروك! تم تفعيل لقب «محقق العباقرة الخارق 🕵️‍♂️» على لوحة إنجازاتك!');
    } else if (itemType === 'title_boss') {
        localStorage.setItem('study_active_custom_title', 'سفاح المناهج وقاهر المماطلة ⚔️');
        playWebAudioChime('victory');
        alert('👑 مبروك! تم تفعيل لقب «سفاح المناهج وقاهر المماطلة ⚔️» على لوحة إنجازاتك!');
    }

    initChallengeDashboard();
    const xpVal = document.getElementById('vault-user-xp');
    if (xpVal) xpVal.innerText = `${newXP} XP`;
}


// ==========================================
// 🎯 1. DAILY QUESTION OF THE DAY (سؤال التحدي اليومي السريع)
// ==========================================
const DAILY_EXAM_QUESTIONS = [
    {
        subject: 'اللغة العربية (نحو)',
        tag: 'تريكة امتحانات 🎯',
        question: 'ما إعراب كلمة «معاً» في جملة: «جلس الطلاب معاً يستمعون إلى الشرح»؟',
        options: ['حال منصوبة وعلامة نصبها الفتحة', 'ظرف زمان منصوب وعلامة نصبه الفتحة', 'توكيد معنوي منصوب بالفتحة', 'مفعول به ثانٍ منصوب'],
        correct: 0,
        explanation: 'قاعدة نحوية ثابتة: كلمة «معاً» إذا كانت منونة تُعرب حالاً منصوبة دائماً. أما إذا جاءت غير منونة ومضافة لما بعدها مثل «معَ الطلاب» فإنها تعرب ظرفاً.'
    },
    {
        subject: 'الكيمياء (الجدول الدوري)',
        tag: 'سؤال المتفوقين 🧪',
        question: 'أي من العناصر التالية يمتلك أعلى طاقة تأين أول في الجدول الدوري بالكامل؟',
        options: ['الهيليوم (He)', 'الفلور (F)', 'السيزيوم (Cs)', 'النيون (Ne)'],
        correct: 0,
        explanation: 'عنصر الهيليوم يمتلك أعلى طاقة تأين أول بسبب صغر نصف قطره الذري الشديد واكتمال مستوى طاقته الوحيد K بإلكترونين مستقرين بقوة جذب كهربي هائلة للنواة.'
    },
    {
        subject: 'الأحياء (التكاثر والهرمونات)',
        tag: 'ثانوية عامة 🧬',
        question: 'ما هو الهرمون المسؤول مباشرة عن الحفاظ على بطانة الرحم ومنع تمزقها طوال فترة الحمل؟',
        options: ['البروجسترون', 'الإستروجين', 'الأوكسيتوسين', 'البرولاكتين'],
        correct: 0,
        explanation: 'هرمون البروجسترون يفرز في البداية من الجسم الأصفر ثم من المشيمة، ويعمل على زيادة سمك بطانة الرحم وإمدادها الدموي اللازم لتغذية وتثبيت الجنين.'
    },
    {
        subject: 'الفيزياء (الكهربية)',
        tag: 'مسائل فيزيائية ⚡',
        question: 'عند زيادة طول سلك موصل منتظم المقطع للضعف وإنقاص مساحة مقطعه للنصف، فإن مقاومته الكهربية:',
        options: ['تزداد إلى أربعة أمثالها', 'تزداد للضعف فقط', 'تظل ثابتة لا تتغير', 'تقل إلى النصف'],
        correct: 0,
        explanation: 'طبقاً للقانون R = ρ · (L / A)، عندما يتضاعف L (×2) وتقل المساحة A إلى (1/2)، تصبح المقاومة الجديدة R\' = 2 / (1/2) = 4 أمثال قيمتها الأولى.'
    },
    {
        subject: 'اللغة الإنجليزية',
        tag: 'Idioms & Vocab 🇬🇧',
        question: 'Choose the correct idiom: When someone makes a difficult situation much worse, they...',
        options: ['Add fuel to the fire', 'Bite the bullet', 'Break a leg', 'Hit the nail on the head'],
        correct: 0,
        explanation: 'المصطلح "Add fuel to the fire" يعني حرفياً صب الزيت على النار أو يزيد الطين بلّة، في حين أن "Bite the bullet" يعني يتحامل على نفسه ويصبر.'
    },
    {
        subject: 'الرياضيات (التفاضل والتكامل)',
        tag: 'خدع رياضية 📐',
        question: 'ما هو مشتقة المقدار f(x) = sin²(x) + cos²(x) بالنسبة للمتغير x؟',
        options: ['0', '2 sin(x) cos(x)', '1', 'cos(2x)'],
        correct: 0,
        explanation: 'من المتطابقات المثلثية الأساسية: sin²(x) + cos²(x) = 1 (دالة ثابتة قيمتها دائماً 1 لجميع قيم x)، ومشتقة أي مقدار ثابت هي صفر (0) دائماً!'
    },
    {
        subject: 'الجغرافيا السياسية',
        tag: 'مفاهيم جغرافية 🌍',
        question: 'أي المضايق البحرية الآتية يتحكم بشكل مباشر في المدخل الجنوبي للبحر الأحمر؟',
        options: ['مضيق باب المندب', 'مضيق هرمز', 'مضيق جبل طارق', 'مضيق البسفور'],
        correct: 0,
        explanation: 'مضيق باب المندب يقع جنوب البحر الأحمر وتطل عليه دولتا اليمن وجيبوتي، وله أهمية استراتيجية عالمية كبرى للملاحة وقناة السويس.'
    },
    {
        subject: 'اللغة العربية (بلاغة)',
        tag: 'جماليات البلاغة 📖',
        question: 'في قول الشاعر: «وسلا مصر: هل سلا القلبُ عنها؟»، نوع المحسن البديعي بين الكلمتين «سلا» و«سلا» هو:',
        options: ['جناس تام', 'جناس ناقص', 'طباق إيجاب', 'مقابلة'],
        correct: 0,
        explanation: 'جناس تام لاتفاق اللفظين في عدد الحروف ونوعها وترتيبها وضبطها مع اختلاف المعنى التام؛ فالأولى بمعنى (اسألا) والثانية بمعنى (نسي وغفل).'
    },
    {
        subject: 'التاريخ (مصر الحديثة)',
        tag: 'أحداث تاريخية 📜',
        question: 'في أي معركة تاريخية قضى محمد علي نهائياً على فلول المماليك واستأصل شوكتهم السياسية عام 1811م؟',
        options: ['مذبحة القلعة', 'معركة كفر الدوار', 'معركة التل الكبير', 'معركة نزيب'],
        correct: 0,
        explanation: 'دبّر محمد علي مذبحة القلعة في مارس 1811م للتخلص النهائي من زعماء المماليك بمناسبة خروج جيشه إلى بلاد الحجاز بقيادة ابنه طوسون.'
    },
    {
        subject: 'الفيزياء (الحديثة)',
        tag: 'فيزياء الكم 🔬',
        question: 'الظاهرة التي أثبتت بلا شك الصفة الجسيمية للإشعاع الكهرومغناطيسي والفوتونات هي ظاهرة:',
        options: ['ظاهرة كومتون (Compton Effect)', 'ظاهرة التداخل الضوئي', 'ظاهرة الحيود', 'ظاهرة الانكسار'],
        correct: 0,
        explanation: 'أثبتت ظاهرة كومتون أن الفوتون يعامل كجسيم يمتلك كمية حركة وكتلة أثناء حركته ويتصادم تصادماً مرناً مع الإلكترون مع حفظ طاقتي الحركة والكمية.'
    },
    {
        subject: 'الأحياء (المناعة)',
        tag: 'الجهاز المناعي 🛡️',
        question: 'الخلايا اللمفاوية المسؤولة بشكل مباشر عن إنتاج الأجسام المضادة (Antibodies) في الدم هي:',
        options: ['الخلايا البائية البلازمية', 'الخلايا التائية القاتلة', 'الخلايا البلعمية الكبيرة', 'الخلايا القاتلة الطبيعية'],
        correct: 0,
        explanation: 'تتمايز الخلايا اللمفاوية البائية بعد تنشيطها بالخلايا التائية المساعدة إلى خلايا بائية بلازمية وظيفتها المتخصصة إفراز آلاف الأجسام المضادة لمكافحة الميكروب.'
    },
    {
        subject: 'علم النفس والاجتماع',
        tag: 'مهارات عقلية 🧠',
        question: 'أي نظريات التعلم الآتية اعتمدت على مفهوم «الاستبصار وإدراك الموقف ككل لا كأجزاء منفصلة»؟',
        options: ['نظرية الجشطالت (Gestalt)', 'الارتباط الشرطي (بافلوف)', 'المحاولة والخطأ (ثرونديك)', 'معالجة المعلومات (نورمان)'],
        correct: 0,
        explanation: 'مدرسة الجشطالت (كوهلر وكوفكا وفرتهيمر) ركّزت على التعلم بالفهم والاستبصار والإدراك الكلي المنظم للموقف التعليمي بدلاً من مجرد الحفظ الآلي.'
    },
    {
        subject: 'اللغة العربية (نحو)',
        tag: 'إعراب ونحو 📝',
        question: '«ألا إنّ نصرَ اللهِ قريبٌ».. سبب كسر همزة «إنّ» في هذه الجملة الكريمة هو أنها:',
        options: ['وقعت بعد ألا الاستفتاحية', 'وقعت في صدر جملة الصلة', 'وقعت في صدر جملة الحال', 'وقعت في أول الكلام ابتداءً'],
        correct: 0,
        explanation: 'تُكسر همزة «إنّ» وجوباً إذا وقعت بعد «ألا» الاستفتاحية، أو بعد «كلا» الردعية، أو في أول جملة القسم، أو في صدر جملة الصلة والمقول بالقول.'
    },
    {
        subject: 'استراتيجيات التفوق والمذاكرة',
        tag: 'علم الأعصاب الدراسي 💡',
        question: 'علمياً، أفضل توقيت لإعادة مراجعة معلومة صعبة لتثبيتها في الذاكرة طويلة المدى وفق منحنى النسيان لإبنجهاوس هو:',
        options: ['خلال 24 ساعة من المذاكرة الأولى', 'بعد شهر كامل من الامتحان', 'أثناء ليلة الامتحان فقط', 'بعد أسبوعين بدون مراجعة مسبقة'],
        correct: 0,
        explanation: 'أثبتت أبحاث الذاكرة أن المخ يفقد 70% من المعلومات بعد أول 24 ساعة؛ والمراجعة الأولى السريعة خلال هذا اليوم تعيد منحنى الاسترجاع إلى 100% وتثبته بقوة.'
    }
];

function initDailyQuestion() {
    const container = document.getElementById('daily-question-container');
    const loading = document.getElementById('daily-q-loading');
    const body = document.getElementById('daily-q-body');
    if (!container || !body) return;

    const todayStr = new Date().toISOString().slice(0, 10);
    const startOfYear = new Date(new Date().getFullYear(), 0, 1);
    const dayOfYear = Math.floor((new Date() - startOfYear) / (1000 * 60 * 60 * 24));
    const qIndex = dayOfYear % DAILY_EXAM_QUESTIONS.length;
    const q = DAILY_EXAM_QUESTIONS[qIndex];

    const subjectTag = document.getElementById('daily-q-subject-tag');
    const diffTag = document.getElementById('daily-q-difficulty-tag');
    const qText = document.getElementById('daily-q-text');
    const optionsContainer = document.getElementById('daily-q-options');
    const expBox = document.getElementById('daily-q-explanation');
    const expText = document.getElementById('daily-q-explanation-text');
    const rewardBadge = document.getElementById('daily-q-reward-badge');

    if (subjectTag) subjectTag.innerText = q.subject;
    if (diffTag) diffTag.innerText = q.tag;
    if (qText) qText.innerText = q.question;
    if (expText) expText.innerText = q.explanation;

    const savedAnswer = localStorage.getItem('study_daily_q_answered_date');
    const savedChoice = localStorage.getItem('study_daily_q_choice');

    if (optionsContainer) {
        optionsContainer.innerHTML = '';
        q.options.forEach((opt, idx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'daily-opt-btn';
            btn.innerHTML = `<span style="width: 26px; height: 26px; border-radius: 50%; background: rgba(255,255,255,0.08); display: inline-flex; align-items: center; justify-content: center; font-weight: 800; font-size: 0.85rem; flex-shrink: 0;">${['أ', 'ب', 'ج', 'د'][idx]}</span> <span>${escapeHtml(opt)}</span>`;
            
            if (savedAnswer === todayStr) {
                btn.disabled = true;
                const chosenIdx = parseInt(savedChoice, 10);
                if (idx === q.correct) {
                    btn.classList.add('opt-correct');
                    btn.innerHTML += ' <span style="margin-right: auto;">✅ الإجابة الصحيحة</span>';
                } else if (idx === chosenIdx) {
                    btn.classList.add('opt-wrong');
                    btn.innerHTML += ' <span style="margin-right: auto;">❌ إجابتك</span>';
                }
            } else {
                btn.onclick = () => submitDailyQuestion(idx, qIndex);
            }
            optionsContainer.appendChild(btn);
        });
    }

    if (savedAnswer === todayStr) {
        if (expBox) expBox.style.display = 'block';
        if (rewardBadge) {
            rewardBadge.innerText = '✅ تم إنجاز سؤال اليوم!';
            rewardBadge.style.background = 'rgba(46, 213, 115, 0.2)';
            rewardBadge.style.color = '#2ed573';
        }
    } else {
        if (expBox) expBox.style.display = 'none';
        if (rewardBadge) {
            rewardBadge.innerText = '+50 XP ⚡';
            rewardBadge.style.background = 'rgba(16, 185, 129, 0.2)';
            rewardBadge.style.color = '#34d399';
        }
    }

    if (loading) loading.style.display = 'none';
    if (body) body.style.display = 'block';
}

function submitDailyQuestion(chosenIdx, qIndex) {
    const todayStr = new Date().toISOString().slice(0, 10);
    const q = DAILY_EXAM_QUESTIONS[qIndex];
    if (!q) return;

    localStorage.setItem('study_daily_q_answered_date', todayStr);
    localStorage.setItem('study_daily_q_choice', chosenIdx.toString());

    const isCorrect = chosenIdx === q.correct;
    if (isCorrect) {
        if (typeof addChallengeXP === 'function') addChallengeXP(50);
        if (typeof playWebAudioChime === 'function') playWebAudioChime('levelup');
        if (typeof launchChallengeConfetti === 'function') launchChallengeConfetti(2500);
        if (typeof speakCheer === 'function') speakCheer('إجابة عبقرية وصحيحة! كسبت 50 نقطة خبرة!');
    } else {
        if (typeof playWebAudioChime === 'function') playWebAudioChime('tap');
        if (typeof speakCheer === 'function') speakCheer('محاولة جيدة يا بطل، راجع التوضيح العلمي واستعد لسؤال الغد!');
    }

    initDailyQuestion();
    if (typeof renderLeaderboard === 'function') renderLeaderboard();
    if (typeof logAppActivity === 'function') {
        logAppActivity('student', 'challenges', isCorrect ? 'إجابة صحيحة لسؤال التحدي اليومي 🎯' : 'محاولة حل سؤال التحدي اليومي 💡',
            'أجاب الطالب على سؤال التحدي اليومي (' + (q.subject || 'عام') + '): "' + (q.question ? q.question.slice(0, 45) : '') + '..." - النتيجة: ' + (isCorrect ? 'إجابة صحيحة (+50 XP) ⚡' : 'إجابة خاطئة'),
            { 'المادة': q.subject || 'عام', 'الحالة': isCorrect ? 'صحيحة ✅' : 'خاطئة ❌', 'النقاط': isCorrect ? '+50 XP' : '0' },
            'fa-solid fa-bullseye', isCorrect ? '#2ed573' : '#f59e0b');
    }
}

// ==========================================
// 🏆 2. PRIVATE PERSONAL RANK & PERFORMANCE SHOWCASE
// ==========================================
async function renderLeaderboard(forceRefresh = false) {
    const cardEl = document.getElementById('dashboard-leaderboard-card');
    if (!cardEl) return;

    const rankNumberEl = document.getElementById('user-rank-number');
    const medalIconEl = document.getElementById('user-rank-medal-icon');
    const tierBadgeEl = document.getElementById('user-tier-badge');
    const subtitleEl = document.getElementById('user-rank-subtitle');
    const statXpEl = document.getElementById('user-stat-xp');
    const statStreakEl = document.getElementById('user-stat-streak');
    const statTasksEl = document.getElementById('user-stat-tasks');
    const statFocusEl = document.getElementById('user-stat-focus');
    const targetTextEl = document.getElementById('user-next-target-text');

    // 1. Calculate Current User's Real Stats
    const streakCount = parseInt(localStorage.getItem('study_streak_count') || '1', 10);
    const completedTasksCount = tasks ? tasks.filter(t => t.completed).length : 0;
    const baseChallengeXP = (typeof getChallengeXP === 'function' ? getChallengeXP() : 0);
    const totalPomoSessions = parseInt(localStorage.getItem('study_pomo_completed_count') || '0', 10);

    // Dynamic XP Score calculation
    const myScore = baseChallengeXP + (completedTasksCount * 60) + (streakCount * 50) + (totalPomoSessions * 40);

    if (statXpEl) statXpEl.innerText = `${Math.max(myScore, 100)} XP`;
    if (statStreakEl) statStreakEl.innerText = `${streakCount} أيام`;
    if (statTasksEl) statTasksEl.innerText = `${completedTasksCount} مهمة`;
    if (statFocusEl) statFocusEl.innerText = `${totalPomoSessions} جلسة`;

    // 2. Fetch Anonymous Scores from Firebase (Strictly numbers only, no names, 100% private)
    let peerScores = [];
    const cacheKey = 'study_peer_scores_cache';
    const cacheTimeKey = 'study_peer_scores_time';
    const cachedScores = localStorage.getItem(cacheKey);
    const cachedTime = localStorage.getItem(cacheTimeKey);
    const now = Date.now();

    if (!forceRefresh && cachedScores && cachedTime && (now - parseInt(cachedTime, 10) < 5 * 60 * 1000)) {
        try { peerScores = JSON.parse(cachedScores); } catch(e) {}
    }

    if (peerScores.length === 0 && typeof db !== 'undefined' && db && typeof window.isCurrentInAppAccountOwner === 'function' && window.isCurrentInAppAccountOwner()) {
        try {
            const snap = await db.collection('users_data').limit(60).get();
            if (snap && !snap.empty) {
                snap.forEach(doc => {
                    if (studyUserId && doc.id === studyUserId) return;
                    const data = doc.data();
                    if (data) {
                        const s = Number(data.xp) || 200;
                        peerScores.push(s);
                    }
                });
                if (peerScores.length > 0) {
                    localStorage.setItem(cacheKey, JSON.stringify(peerScores));
                    localStorage.setItem(cacheTimeKey, now.toString());
                }
            }
        } catch(e) {
            console.log("Peer score fetch info: ", e);
        }
    }

    if (peerScores.length === 0) {
        peerScores = [1200, 1050, 920, 840, 750, 680, 590, 510, 430, 370, 310, 260, 200];
    }

    // 3. Determine User's Exact Rank
    const higherPeers = peerScores.filter(s => s > myScore).length;
    const myRank = higherPeers + 1;
    const totalStudents = peerScores.length + 1;

    // 4. Update UI with Rank and Medal
    if (rankNumberEl) rankNumberEl.innerText = `#${myRank}`;
    const kpiRankEl = document.getElementById('dash-kpi-rank');
    if (kpiRankEl) kpiRankEl.innerText = `#${myRank} (${myScore} XP)`;
    localStorage.setItem('study_user_rank', '#' + myRank);
    
    if (myRank === 1) {
        if (medalIconEl) medalIconEl.innerText = '🥇';
        if (tierBadgeEl) {
            tierBadgeEl.innerText = '👑 متصدر طلاب التطبيق بلا منازع!';
            tierBadgeEl.style.color = '#fbbf24';
            tierBadgeEl.style.borderColor = '#fbbf24';
        }
        if (subtitleEl) subtitleEl.innerText = `ما شاء الله! أنت الأول بين ${totalStudents} طالباً مسجلاً! استمر لتحمي صدارتك كل يوم! 🔥`;
        if (targetTextEl) targetTextEl.innerText = '👑 أنت في المركز الأول! ذاكر جلسة جديدة للحفاظ على الفارق!';
    } else if (myRank === 2) {
        if (medalIconEl) medalIconEl.innerText = '🥈';
        if (tierBadgeEl) {
            tierBadgeEl.innerText = '⚡ وصيف الصدارة - المركز الثاني';
            tierBadgeEl.style.color = '#cbd5e1';
            tierBadgeEl.style.borderColor = '#cbd5e1';
        }
        const topScore = Math.max(...peerScores);
        const diff = topScore - myScore + 10;
        if (subtitleEl) subtitleEl.innerText = `إنجاز جبار! أنت في المركز الثاني بين ${totalStudents} طالباً مسجلاً! 🚀`;
        if (targetTextEl) targetTextEl.innerText = `باقي لك ${diff} XP فقط لتتخطى الصدارة وتصبح #1! 🥇`;
    } else if (myRank === 3) {
        if (medalIconEl) medalIconEl.innerText = '🥉';
        if (tierBadgeEl) {
            tierBadgeEl.innerText = '🌟 منصة التتويج - المركز الثالث';
            tierBadgeEl.style.color = '#f59e0b';
            tierBadgeEl.style.borderColor = '#f59e0b';
        }
        if (subtitleEl) subtitleEl.innerText = `رائع! أنت ضمن أفضل 3 طلاب الأكثر التزاماً في التطبيق! 🎯`;
        if (targetTextEl) targetTextEl.innerText = `جلسة بومودورو واحدة تفصلك عن المركز الثاني! 🔥`;
    } else {
        if (medalIconEl) medalIconEl.innerText = '🎖️';
        if (tierBadgeEl) {
            const topPct = Math.max(5, Math.round((myRank / totalStudents) * 100));
            tierBadgeEl.innerText = `🚀 ضمن أفضل ${topPct}% من طلاب التطبيق`;
            tierBadgeEl.style.color = '#00e5ff';
            tierBadgeEl.style.borderColor = '#00e5ff';
        }
        const scoresAbove = peerScores.filter(s => s > myScore).sort((a,b) => a - b);
        const nextAboveScore = scoresAbove[0] || (myScore + 50);
        const diff = nextAboveScore - myScore + 10;
        if (subtitleEl) subtitleEl.innerText = `أنت في المركز #${myRank} بين ${totalStudents} طالباً مسجلاً في التطبيق!`;
        if (targetTextEl) targetTextEl.innerText = `باقي لك ${diff} XP فقط للارتقاء للمركز #${myRank - 1}! ⚡`;
    }
}

// Window exports
window.initLivePulseSystem = initLivePulseSystem;
window.initDailyStreakSystem = initDailyStreakSystem;
window.triggerDailyMysteryChest = triggerDailyMysteryChest;
window.closeMysteryChestModal = closeMysteryChestModal;
window.initDailyQuestSystem = initDailyQuestSystem;
window.launchDailyQuestAction = launchDailyQuestAction;
window.completeDailyQuest = completeDailyQuest;
window.initCsiArena = initCsiArena;
window.selectCsiPreset = selectCsiPreset;
window.startCsiDemoCase = startCsiDemoCase;
window.startCsiVoiceInput = startCsiVoiceInput;
window.generateCsiCase = generateCsiCase;
window.submitCsiChoice = submitCsiChoice;
window.openCSIHowToModal = openCSIHowToModal;
window.closeCSIHowToModal = closeCSIHowToModal;
window.openChallengeGuideModal = openChallengeGuideModal;
window.closeChallengeGuideModal = closeChallengeGuideModal;
window.openXpVaultModal = openXpVaultModal;
window.closeXpVaultModal = closeXpVaultModal;
window.buyVaultItem = buyVaultItem;
window.showPage = window.switchPage;


window.initDailyQuestion = initDailyQuestion;
window.submitDailyQuestion = submitDailyQuestion;
window.renderLeaderboard = renderLeaderboard;

// Auto-initialize retention systems on startup
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        if (typeof initDailyStreakSystem === 'function') initDailyStreakSystem();
        if (typeof initDailyQuestion === 'function') initDailyQuestion();
        if (typeof renderLeaderboard === 'function') renderLeaderboard();
    }, 150);
});


// --- Quick-Start Breakthrough Handlers for New Students ---
window.applySmartStagePreset = function() {
    const stage = (localStorage.getItem('study_stage') || '').toLowerCase();
    const spec = (localStorage.getItem('study_specialty') || '').toLowerCase();
    
    let targetKey = 'thanawya_sci';
    if (stage.includes('تالت') || stage.includes('ثانوية عامة') || stage.includes('ثالث')) {
        if (spec.includes('رياض')) targetKey = 'thanawya_math';
        else if (spec.includes('أدب') || spec.includes('ادب')) targetKey = 'thanawya_art';
        else targetKey = 'thanawya_sci';
    } else if (stage.includes('تاني') || stage.includes('ثاني')) {
        if (spec.includes('أدب') || spec.includes('ادب')) targetKey = 'sec2_art';
        else targetKey = 'sec2_sci';
    } else if (stage.includes('أول') || stage.includes('اول')) {
        targetKey = 'sec1';
    } else if (stage.includes('إعداد') || stage.includes('اعداد')) {
        targetKey = 'prep3';
    }
    
    if (typeof applyGradePreset === 'function') {
        applyGradePreset(targetKey);
    } else {
        switchPage('subjects');
    }
};

window.addHeroQuickTask = function() {
    const input = document.getElementById('hero-quick-task');
    if (!input) return;
    const desc = input.value.trim();
    if (!desc) return alert('برجاء كتابة اسم الدرس أو المهمة أولاً');
    
    const today = getTodayInfo();
    const newTask = {
        id: Date.now().toString(),
        desc: desc,
        subjectId: (subjects && subjects.length > 0) ? subjects[0].id : '',
        date: today.dateString,
        completed: false
    };
    tasks.push(newTask);
    saveData();
    input.value = '';
    
    if (typeof playWebAudioChime === 'function') playWebAudioChime('success');
    if (typeof launchChallengeConfetti === 'function') launchChallengeConfetti(2000);
    if (window.logUsage) window.logUsage('📝 إضافة أول مهمة من البداية السريعة', desc);
    alert('🎉 عاش يا بطل! تم إضافة المهمة لقائمتك اليومية بنجاح 🚀 ابدأ مذاكرتها الآن!');
};

window.addDashInlineTask = function() {
    const input = document.getElementById('dash-inline-task-input');
    if (!input) return;
    const desc = input.value.trim();
    if (!desc) return alert('برجاء كتابة اسم الدرس أو المهمة أولاً');
    
    const today = getTodayInfo();
    const newTask = {
        id: Date.now().toString(),
        desc: desc,
        subjectId: (subjects && subjects.length > 0) ? subjects[0].id : '',
        date: today.dateString,
        completed: false
    };
    tasks.push(newTask);
    saveData();
    input.value = '';
    
    if (typeof playWebAudioChime === 'function') playWebAudioChime('success');
    if (typeof launchChallengeConfetti === 'function') launchChallengeConfetti(1500);
    if (window.logUsage) window.logUsage('📝 إضافة مهمة سريعة في لوحة التحكم', desc);
};

window.toggleQuickFab = function() {
    const menu = document.getElementById('quick-fab-menu');
    const icon = document.getElementById('quick-fab-icon');
    if (!menu) return;
    if (menu.style.display === 'flex') {
        menu.style.display = 'none';
        if (icon) icon.className = 'fa-solid fa-plus';
    } else {
        menu.style.display = 'flex';
        if (icon) icon.className = 'fa-solid fa-xmark';
    }
};

window.openAppGuideModal = function() {
    openModal('app-guide-modal');
};


// --- Smart PWA Installation Controller ---
window.installPwaApp = async function() {
    if (typeof isNativeAndroidApp === 'function' && isNativeAndroidApp()) {
        alert('أنت بالفعل تستخدم التطبيق المثبت على جهازك! 🚀');
        return;
    }

    if (deferredPrompt) {
        try {
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            console.log('User response to install: ', outcome);
            deferredPrompt = null;
            return;
        } catch (e) {
            console.log('Error triggering prompt:', e);
        }
    }

    // Fallback: Open guided visual modal
    openPwaGuideModal();
};

window.openPwaGuideModal = function() {
    const isInsideWhatsApp = /WhatsApp|FBAN|FBAV|Instagram/i.test(navigator.userAgent);
    const waNotice = document.getElementById('pwa-whatsapp-notice');
    if (waNotice) {
        waNotice.style.display = isInsideWhatsApp ? 'block' : 'none';
    }
    openModal('pwa-guide-modal');
};


// --- 1-Click Pomodoro Task Launcher ---
window.startPomodoroForTask = function(taskDesc) {
    const taskName = decodeURIComponent(taskDesc || '');
    if (typeof switchPage === 'function') switchPage('pomodoro');
    if (typeof setPomodoroMode === 'function') setPomodoroMode('work', 25);
    
    // Set active task title in pomodoro page if element exists
    const pomoTaskEl = document.getElementById('pomodoro-active-task-badge');
    if (pomoTaskEl) {
        pomoTaskEl.innerText = 'مهمة التركيز الحالية: ' + taskName;
        pomoTaskEl.style.display = 'inline-block';
    }
    
    if (typeof toggleTimer === 'function' && !isRunning) {
        toggleTimer();
    }
};

// --- Quick Start Hero Collapse / Expand ---
window.toggleQuickStartHero = function() {
    const content = document.getElementById('quick-start-hero-content');
    const btn = document.getElementById('toggle-hero-btn');
    if (!content) return;
    const isHidden = (content.style.display === 'none');
    content.style.display = isHidden ? 'grid' : 'none';
    if (btn) {
        btn.innerHTML = isHidden 
            ? '<i class="fa-solid fa-chevron-up"></i> <span>إخفاء الدليل</span>' 
            : '<i class="fa-solid fa-chevron-down"></i> <span>إظهار الدليل</span>';
    }
    localStorage.setItem('study_quick_hero_collapsed', isHidden ? 'false' : 'true');
};

function initQuickStartHeroState() {
    const collapsed = localStorage.getItem('study_quick_hero_collapsed');
    const hasData = (typeof tasks !== 'undefined' && tasks.length > 0) && (typeof subjects !== 'undefined' && subjects.length > 0);
    if (collapsed === 'true' || (collapsed === null && hasData)) {
        const content = document.getElementById('quick-start-hero-content');
        const btn = document.getElementById('toggle-hero-btn');
        if (content) content.style.display = 'none';
        if (btn) btn.innerHTML = '<i class="fa-solid fa-chevron-down"></i> <span>إظهار الدليل</span>';
    }
}
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(initQuickStartHeroState, 500);
});


// ========================================================
// 🌟 INDEPENDENT TEACHER SUITE CONTROLLER
// ========================================================

window.getTeacherFirstMappedStage = function() {
    const raw = (localStorage.getItem('study_stage') || '').trim();
    if (!raw) return null;
    const chosen = raw.split(/[،,]+/).map(s => s.trim()).filter(Boolean);
    for (const st of chosen) {
        if (st.includes('إعدادي')) return 'الصف الأول الإعدادي';
        if (st.includes('ابتدائي') || st.includes('تأسيس')) return 'الصف الأول الابتدائي';
        if (st.includes('ثانوي')) return 'الصف الأول الثانوي';
    }
    return null;
};

window.applyTeacherDefaultStages = function() {
    const mapped = window.getTeacherFirstMappedStage();
    if (!mapped) return;
    ['texam-stage', 'tlesson-stage', 'tsched-stage'].forEach(selId => {
        const sel = document.getElementById(selId);
        if (sel && !sel.dataset.userChanged) {
            const hasOption = Array.from(sel.options || []).some(o => o.value === mapped);
            if (hasOption) sel.value = mapped;
        }
    });
};

// 1. Role-Based Interface Switcher
window.initRoleInterface = function() {
    const role = localStorage.getItem('study_role') || 'student';
    const isTeacher = (role === 'teacher');
    const isMobile = window.innerWidth <= 900;
    if (document.body) {
        document.body.setAttribute('data-app-role', isTeacher ? 'teacher' : 'student');
    }
    
    const sidebarLogoText = document.querySelector('.sidebar .logo h2');
    const profileName = document.getElementById('sidebar-user-name');
    const profileStage = document.getElementById('sidebar-user-stage');
    const streakBadge = document.getElementById('desktop-streak-badge');
    const studentNav = document.getElementById('student-nav-links');
    const teacherNav = document.getElementById('teacher-nav-links');
    const studentBottomNav = document.getElementById('student-bottom-nav');
    const teacherBottomNav = document.getElementById('teacher-bottom-nav');
    const quickStartHero = document.getElementById('quick-start-hero');
    const fabContainer = document.getElementById('quick-fab-container');

    const uName = localStorage.getItem('study_username') || '';
    const uSpec = localStorage.getItem('study_specialty') || '';
    const tCode = (typeof window.ensureTeacherCode === 'function') ? window.ensureTeacherCode() : (localStorage.getItem('study_teacher_code') || 'T-2026');
    const uStage = localStorage.getItem('study_stage') || '';
    const uCenters = localStorage.getItem('study_teacher_centers') || '';

    // FAB Button visibility: strictly hidden on Desktop OR if Teacher
    if (fabContainer) {
        if (isTeacher || !isMobile) {
            fabContainer.style.setProperty('display', 'none', 'important');
        } else {
            fabContainer.style.removeProperty('display');
        }
    }

    // Bottom Navigation visibility: strictly hidden on Desktop (>900px)
    if (!isMobile) {
        if (studentBottomNav) {
            studentBottomNav.classList.add('nav-hidden');
            studentBottomNav.style.setProperty('display', 'none', 'important');
        }
        if (teacherBottomNav) {
            teacherBottomNav.classList.add('nav-hidden');
            teacherBottomNav.style.setProperty('display', 'none', 'important');
        }
    }

    if (isTeacher) {
        const tDash = document.getElementById('teacher-dashboard');
        if (tDash) tDash.style.removeProperty('display');
        const cleanTeacherBase = stripTeacherHonorific(uName, 'المعلم');
        const formalTeacherName = formatTeacherHonorificName(uName, 'المعلم');
        if (sidebarLogoText) sidebarLogoText.innerText = 'منصة المعلم الذكية 👨‍🏫';
        if (profileName) profileName.innerText = formalTeacherName;
        const mobName = document.getElementById('mobile-welcome-name');
        if (mobName) mobName.innerText = formalTeacherName;
        if (profileStage) profileStage.innerText = (uSpec ? uSpec + ' • ' : '') + 'كود: ' + tCode;
        if (streakBadge) streakBadge.style.display = 'none';

        // STRICT TEACHER ISOLATION: Hide student navigation completely
        if (studentNav) studentNav.style.setProperty('display', 'none', 'important');
        if (teacherNav) teacherNav.style.setProperty('display', 'block', 'important');

        if (isMobile) {
            if (studentBottomNav) {
                studentBottomNav.classList.add('nav-hidden');
                studentBottomNav.style.setProperty('display', 'none', 'important');
            }
            if (teacherBottomNav) {
                teacherBottomNav.classList.remove('nav-hidden');
                teacherBottomNav.style.removeProperty('display');
            }
        }
        
        if (quickStartHero) quickStartHero.style.display = 'none';

        // Pre-fill teacher UI elements (strip duplicated honorifics cleanly!)
        const tDispName = document.getElementById('teacher-display-name');
        if (tDispName) tDispName.innerText = cleanTeacherBase || 'أستاذنا';
        const tCardName = document.getElementById('tcard-name');
        if (tCardName) tCardName.innerText = formalTeacherName;
        const tCardSpec = document.getElementById('tcard-specialty');
        if (tCardSpec) tCardSpec.innerText = uSpec ? ('خبير مادة: ' + uSpec) : 'خبير تربوي';
        const tCardCode = document.getElementById('tcard-code');
        if (tCardCode) tCardCode.innerText = tCode;
        const tCardStages = document.getElementById('tcard-stages');
        if (tCardStages) tCardStages.innerText = uStage || 'المراحل والصفوف الدراسية';
        const tCardCenters = document.getElementById('tcard-centers');
        if (tCardCenters) tCardCenters.innerText = uCenters || 'متاح أونلاين وعبر المراكز التعليمية';

        const tCardQr = document.getElementById('tcard-qr-img');
        if (tCardQr) {
            const inviteUrl = window.location.origin + window.location.pathname.replace(/\/[^/]*$/, '') + '/?teacher=' + encodeURIComponent(tCode);
            tCardQr.src = 'https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=' + encodeURIComponent(inviteUrl);
        }

        const dispCode = document.getElementById('display-teacher-code');
        if (dispCode) dispCode.innerText = tCode;

        const exTeacherInput = document.getElementById('texam-teacher-name');
        if (exTeacherInput && (!exTeacherInput.value || /^(?:أ\s*[\/\.])/.test(exTeacherInput.value.trim())) && uName) {
            exTeacherInput.value = formalTeacherName;
        }
        const exSubjectInput = document.getElementById('texam-subject');
        if (exSubjectInput && !exSubjectInput.value && uSpec) exSubjectInput.value = uSpec;
        if (typeof window.applyTeacherDefaultStages === 'function') window.applyTeacherDefaultStages();

        if (typeof updateTeacherGroupDropdowns === 'function') updateTeacherGroupDropdowns();
        if (typeof renderTeacherGradebook === 'function') renderTeacherGradebook();
        if (typeof renderTeacherAcademicRadar === 'function') renderTeacherAcademicRadar();
        if (typeof renderTeacherSchedule === 'function') renderTeacherSchedule();
        if (typeof updateTodayTeacherScheduleWidget === 'function') updateTodayTeacherScheduleWidget();
        if (typeof renderSavedLessonPlans === 'function') renderSavedLessonPlans();
        if (typeof restoreTeacherExamDraft === 'function') restoreTeacherExamDraft();
        if (typeof populateLiveExamDropdown === 'function') populateLiveExamDropdown();
        if (typeof renderTeacherMyDataPane === 'function') renderTeacherMyDataPane();
        if (typeof window.syncAppVersionBadges === 'function') window.syncAppVersionBadges();

        const exCount = localStorage.getItem('study_teacher_exams_count') || '0';
        const exBadge = document.getElementById('teacher-exams-count');
        if (exBadge) exBadge.innerText = exCount + ' امتحان';

        const activePage = document.querySelector('.page.active-page');
        if (!activePage || (activePage.id !== 'teacher-dashboard' && activePage.id !== 'admin')) {
            switchPage('teacher-dashboard', false);
        }

        const codeModal = document.getElementById('teacher-code-welcome-modal');
        const isCodeModalOpen = codeModal && codeModal.style.display === 'flex';
        if (!isCodeModalOpen && localStorage.getItem('study_teacher_v21_update_announced') !== 'true') {
            setTimeout(() => {
                const cm = document.getElementById('teacher-code-welcome-modal');
                if (!cm || cm.style.display === 'none' || !cm.style.display) {
                    window.openTeacherGuideModal();
                }
            }, 600);
        }
    } else {
        // STRICT STUDENT ISOLATION: Hide teacher navigation completely
        const tDash = document.getElementById('teacher-dashboard');
        if (tDash) {
            tDash.classList.remove('active-page');
            tDash.style.setProperty('display', 'none', 'important');
        }
        if (sidebarLogoText) sidebarLogoText.innerText = 'الأدوات والأقسام';
        if (profileName) profileName.innerText = 'يا بطل: ' + (uName || 'طالب');
        const mobName = document.getElementById('mobile-welcome-name');
        if (mobName) mobName.innerText = uName || 'بطل';
        if (profileStage) profileStage.innerText = localStorage.getItem('study_stage') || '';
        if (streakBadge) streakBadge.style.display = 'flex';

        if (studentNav) studentNav.style.setProperty('display', 'block', 'important');
        if (teacherNav) teacherNav.style.setProperty('display', 'none', 'important');

        if (isMobile) {
            if (studentBottomNav) {
                studentBottomNav.classList.remove('nav-hidden');
                studentBottomNav.style.setProperty('display', 'flex', 'important');
            }
            if (teacherBottomNav) {
                teacherBottomNav.classList.add('nav-hidden');
                teacherBottomNav.style.setProperty('display', 'none', 'important');
            }
        }
        
        const discBanner = document.getElementById('teacher-discovery-banner');
        if (discBanner) discBanner.style.setProperty('display', 'none', 'important');

        const activePage = document.querySelector('.page.active-page');
        if (activePage && activePage.id === 'teacher-dashboard') {
            switchPage('dashboard', false);
        }

        if (typeof window.applyEducationalStageCustomization === 'function') {
            window.applyEducationalStageCustomization(uStage);
        }
        if (typeof window.updateStudentJourneyCard === 'function') {
            window.updateStudentJourneyCard();
        }
        if (typeof window.updateDashboardStartHero === 'function') {
            window.updateDashboardStartHero();
        }
        if (typeof window.updateStatisticsPageUI === 'function') {
            window.updateStatisticsPageUI();
        }
        if (typeof window.updateFirstExperienceGating === 'function') {
            window.updateFirstExperienceGating();
        }
        if (typeof window.renderSavedNotebooksList === 'function') {
            window.renderSavedNotebooksList();
        }
    }
};

window.addEventListener('resize', () => {
    if (typeof window.initRoleInterface === 'function') {
        window.initRoleInterface();
    }
});

// Teacher Visual Quick Guide Handlers
window.openTeacherGuideModal = function() {
    const uName = localStorage.getItem('study_username') || '';
    const titleEl = document.getElementById('teacher-guide-title');
    if (titleEl) {
        if (uName) {
            titleEl.innerHTML = `أهلاً بعودتك يا أستاذ ${escapeHtml(uName)}! 👨‍🏫✨<br><span style="font-size: 1.02rem; color: #cbd5e1; font-weight: normal; display: block; margin-top: 4px;">دليل منصتك المطورة: كيف توفر ساعات من وقتك أسبوعياً؟</span>`;
        } else {
            titleEl.innerHTML = `دليل المعلم الذكي: كيف توفر ساعات أسبوعياً؟ 🚀`;
        }
    }
    openModal('teacher-guide-modal');
    if (typeof window.syncInstallBannersVisibility === 'function') window.syncInstallBannersVisibility();
};

window.closeTeacherGuideModal = function() {
    localStorage.setItem('study_teacher_guide_seen', 'true');
    localStorage.setItem('study_teacher_v21_update_announced', 'true');
    closeModal('teacher-guide-modal');
    if (typeof window.syncInstallBannersVisibility === 'function') {
        setTimeout(window.syncInstallBannersVisibility, 150);
    }
};

window.dismissTeacherDiscoveryBanner = function() {
    localStorage.setItem('study_hide_teacher_discovery_banner', 'true');
    const banner = document.getElementById('teacher-discovery-banner');
    if (banner) banner.style.display = 'none';
};

// ========================================================
// 🧭 INTERACTIVE SPOTLIGHT TOUR ENGINE (مرشد الجولة التفاعلية الحية)
// ========================================================
window.currentTourStep = 0;
window.currentTourSteps = [];
window.currentTourType = 'student';

window.startStudentInteractiveTour = function() {
    window._launchingStudentTour = true;
    localStorage.setItem('study_quick_guide_seen', 'true');
    localStorage.removeItem('study_needs_first_tour');
    if (typeof closeModal === 'function') closeModal('app-guide-modal');
    if (typeof switchPage === 'function') switchPage('dashboard');
    window.currentTourType = 'student';
    window.currentTourSteps = [
        {
            target: '#dash-start-here-card',
            title: '🚀 نقطة انطلاقك في التطبيق',
            desc: 'هنا بتلاقي خطوتك الأولى الجاهزة وزرار واحد يوديك مباشرة لإضافة مادتك الأولى أو استكمال مذاكرتك بدون تشتيت!'
        },
        {
            target: '#dash-today-unified-block',
            title: '☀️ خطة النهاردة في مكان واحد',
            desc: 'كل مهام اليوم، دروس وحصص اليوم، وأقرب الامتحانات متجمعة قدامك في كارت واحد بنظرة سريعة.'
        },
        {
            target: '#tour-student-exam-card',
            title: '🎯 امتحانات المستر أونلاين',
            desc: 'لو مسترك باعتلك كود امتحان، اكتب الكود هنا واضغط "دخول الامتحان". هتحل في ثواني ودرجتك هتظهرلك مع نموذج الإجابة وتتسجل عند مسترك!'
        },
        {
            target: '#islamic-widget',
            title: '🕌 البركة ومواقيت الصلاة والأذكار',
            desc: 'صلاتك هي سر بركتك وتوفيقك.. التطبيق بينبهك بمواقيت الأذان والصلوات وورد أذكارك اليومية عشان تبدأ مذاكرتك براحة بال!'
        },
        {
            target: '#student-bottom-nav',
            title: '🚀 شريط أدواتك السريع بالأسفل',
            desc: 'من هنا هتوصل لمؤقت بومودورو للتركيز، جدول الدروس والمهام، المساعد الذكي، واستوديو المذاكرة. استعد للتفوق!'
        }
    ];
    window.currentTourStep = 0;
    renderTourStep();
};

window.startTeacherInteractiveTour = function() {
    localStorage.setItem('study_teacher_v21_update_announced', 'true');
    if (typeof closeModal === 'function') closeModal('teacher-guide-modal');
    if (typeof switchPage === 'function') switchPage('teacher-dashboard');
    window.currentTourType = 'teacher';
    window.currentTourSteps = [
        {
            target: '#teacher-code-badge',
            title: '🔑 كودك الخاص لدعوة الطلاب',
            desc: 'ده كودك المميز كمعلم! انسخه بضغطة واحدة وشاركه مع طلابك على جروب الواتساب عشان ينضموا لمنصتك تلقائياً.',
            action: () => { if (typeof switchTeacherTab === 'function') switchTeacherTab('overview'); }
        },
        {
            target: '#ttab-exams',
            title: '📄 صانع الامتحانات الفوري بالـ AI',
            desc: 'اكتب بس اسم أي درس، والذكاء الاصطناعي هيولدلك امتحان وزاري كامل بنموذج الإجابة في 5 ثواني! اطبعه A4 فخم أو انشره بكود للطلاب أونلاين.',
            action: () => { if (typeof switchTeacherTab === 'function') switchTeacherTab('exams'); }
        },
        {
            target: '#ttab-live-results',
            title: '🎯 نتائج الاختبارات الحية والتقييم اللحظي',
            desc: 'هتشوف درجات وسرعة كل طالب امتحن لحظة بلحظة، وترتيب الأوائل تلقائياً بدون ما تضيع دقيقة واحدة في التصحيح اليدوي!',
            action: () => { if (typeof switchTeacherTab === 'function') switchTeacherTab('live-results'); }
        },
        {
            target: '#ttab-attendance',
            title: '📲 دفتر الحضور والدرجات وواتساب',
            desc: 'رصد الحضور، الواجب، واشتراكات الشهرية بلمسة زر، وكمان إرسال تقرير فوري لواتساب ولي الأمر بدون ما تحفظ أرقام الطلاب على موبايلك!',
            action: () => { if (typeof switchTeacherTab === 'function') switchTeacherTab('attendance'); }
        },
        {
            target: '#ttab-schedule',
            title: '🗓️ جدول الحصص والسناتر وكارتك الرقمي',
            desc: 'نظم مواعيد سناترك ومجموعاتك أسبوعياً، مع كارت رقمي ورمز QR يمسحه الطالب بالهاتف للانضمام لمنصتك في ثانية واحدة!',
            action: () => { if (typeof switchTeacherTab === 'function') switchTeacherTab('schedule'); }
        }
    ];
    window.currentTourStep = 0;
    renderTourStep();
};

window.renderTourStep = function() {
    const overlay = document.getElementById('interactive-tour-overlay');
    if (!overlay) return;

    if (window.currentTourStep >= window.currentTourSteps.length) {
        endTour();
        return;
    }

    const step = window.currentTourSteps[window.currentTourStep];
    if (step.action && typeof step.action === 'function') {
        try { step.action(); } catch(e) {}
    }

    overlay.style.display = 'block';
    if (typeof window.syncInstallBannersVisibility === 'function') window.syncInstallBannersVisibility();

    setTimeout(() => {
        let el = document.querySelector(step.target);
        if (!el || el.offsetParent === null) {
            if (step.target === '#bottom-nav' || step.target === '#student-bottom-nav') el = document.querySelector('.sidebar') || document.body;
            else el = document.querySelector('#dashboard') || document.body;
        }

        if (el && el !== document.body) {
            try {
                el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
            } catch(e) {}
        }

        setTimeout(() => {
            const rect = (el && el !== document.body) ? el.getBoundingClientRect() : { top: 120, left: 20, width: Math.min(window.innerWidth - 40, 500), height: 100 };
            const spotlight = document.getElementById('tour-spotlight-box');
            const popover = document.getElementById('tour-popover-card');

            const isTeacher = window.currentTourType === 'teacher';
            const accentColor = isTeacher ? '#ffa502' : '#00e5ff';

            if (spotlight) {
                const pad = 6;
                spotlight.style.top = Math.max(0, rect.top - pad) + 'px';
                spotlight.style.left = Math.max(0, rect.left - pad) + 'px';
                spotlight.style.width = Math.min(window.innerWidth, rect.width + (pad * 2)) + 'px';
                spotlight.style.height = (rect.height + (pad * 2)) + 'px';
                spotlight.style.borderColor = accentColor;
            }

            if (popover) {
                const total = window.currentTourSteps.length;
                const current = window.currentTourStep + 1;

                const badge = document.getElementById('tour-step-badge');
                if (badge) {
                    badge.innerText = `خطوة ${current} من ${total}`;
                    badge.style.background = isTeacher ? 'rgba(255,165,2,0.2)' : 'rgba(0,229,255,0.2)';
                    badge.style.color = accentColor;
                }

                const titleEl = document.getElementById('tour-step-title');
                if (titleEl) titleEl.innerText = step.title;

                const descEl = document.getElementById('tour-step-desc');
                if (descEl) descEl.innerText = step.desc;

                const prevBtn = document.getElementById('tour-prev-btn');
                const nextBtn = document.getElementById('tour-next-btn');
                if (prevBtn) prevBtn.style.display = window.currentTourStep > 0 ? 'inline-flex' : 'none';
                if (nextBtn) {
                    nextBtn.innerText = current === total ? 'إنهاء الجولة 🎉' : 'التالي ➡️';
                    nextBtn.style.background = isTeacher ? 'linear-gradient(135deg, #ffa502, #f59e0b)' : 'linear-gradient(135deg, #00e5ff, #00b8cc)';
                }

                const popHeight = 210;
                let topPos;
                if (rect.bottom + popHeight + 20 < window.innerHeight) {
                    topPos = rect.bottom + 14;
                } else if (rect.top - popHeight - 20 > 0) {
                    topPos = rect.top - popHeight - 14;
                } else {
                    topPos = Math.max(10, window.innerHeight - popHeight - 25);
                }

                let leftPos = Math.max(15, Math.min(window.innerWidth - 380, rect.left));
                if (window.innerWidth <= 420) {
                    leftPos = (window.innerWidth - Math.min(window.innerWidth - 32, 370)) / 2;
                }

                popover.style.top = topPos + 'px';
                popover.style.left = Math.max(10, leftPos) + 'px';
                popover.style.borderColor = accentColor;
            }
        }, 220);
    }, 60);
};

window.nextTourStep = function() {
    window.currentTourStep++;
    renderTourStep();
};

window.prevTourStep = function() {
    if (window.currentTourStep > 0) {
        window.currentTourStep--;
        renderTourStep();
    }
};

window.endTour = function() {
    const overlay = document.getElementById('interactive-tour-overlay');
    if (overlay) overlay.style.display = 'none';
    if (window.currentTourType === 'student') {
        localStorage.setItem('study_student_tour_completed', 'true');
    } else {
        localStorage.setItem('study_teacher_tour_completed', 'true');
        localStorage.setItem('study_teacher_v21_update_announced', 'true');
    }
    if (typeof window.syncInstallBannersVisibility === 'function') {
        setTimeout(window.syncInstallBannersVisibility, 150);
    }
};

window.addEventListener('resize', () => {
    const overlay = document.getElementById('interactive-tour-overlay');
    if (overlay && overlay.style.display === 'block') {
        renderTourStep();
    }
});


// 2. Switch Role between Student and Teacher
window.switchAppRole = function(newRole) {
    localStorage.setItem('study_role', newRole);
    window.initRoleInterface();
    if (newRole === 'teacher') {
        switchPage('teacher-dashboard');
        switchTeacherTab('overview');
        if (localStorage.getItem('study_teacher_v21_update_announced') !== 'true') {
            setTimeout(window.openTeacherGuideModal, 500);
        }
    } else {
        switchPage('dashboard');
    }
};

// 3. Switch Teacher Sub-Tabs
window.switchTeacherTab = function(tabName, btnElement) {
    if ((localStorage.getItem('study_role') || 'student') !== 'teacher') {
        if (typeof switchPage === 'function') switchPage('dashboard');
        return;
    }
    document.querySelectorAll('.teacher-pane').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.teacher-tab-btn').forEach(b => b.classList.remove('active'));
    
    const targetPane = document.getElementById('teacher-pane-' + tabName);
    if (targetPane) targetPane.classList.add('active');
    
    const targetBtn = btnElement || document.getElementById('ttab-' + tabName);
    if (targetBtn) {
        targetBtn.classList.add('active');
        if (window.innerWidth > 900) {
            try { targetBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); } catch(e) {}
        }
    }

    try {
        const teacherLinks = document.querySelectorAll('#teacher-nav-links li');
        teacherLinks.forEach(li => {
            const oc = li.getAttribute('onclick') || '';
            if (oc.includes("switchTeacherTab('" + tabName + "')")) {
                li.classList.add('active');
            } else if (oc.includes("switchTeacherTab(")) {
                li.classList.remove('active');
            }
        });
    } catch(e) {}

    try {
        if (tabName === 'attendance') {
            renderTeacherGradebook();
        } else if (tabName === 'overview') {
            loadTeacherStudents();
            if (typeof renderTeacherAcademicRadar === 'function') renderTeacherAcademicRadar();
            if (typeof updateTodayTeacherScheduleWidget === 'function') updateTodayTeacherScheduleWidget();
        } else if (tabName === 'schedule') {
            if (typeof renderTeacherSchedule === 'function') renderTeacherSchedule();
        } else if (tabName === 'library') {
            if (typeof filterTeacherLibrary === 'function') filterTeacherLibrary();
        } else if (tabName === 'live-results') {
            if (typeof renderLiveExamSubmissions === 'function') renderLiveExamSubmissions();
        } else if (tabName === 'my-data') {
            if (typeof renderTeacherMyDataPane === 'function') renderTeacherMyDataPane();
        }
    } catch(err) {
        console.error('Error switching teacher tab to ' + tabName, err);
    }
};

// 4. Copy & Share Teacher Code
window.copyTeacherCode = function() {
    const code = (typeof window.ensureTeacherCode === 'function') ? window.ensureTeacherCode() : (localStorage.getItem('study_teacher_code') || 'T-2026');
    const dispCode = document.getElementById('display-teacher-code');
    if (dispCode) dispCode.innerText = code;
    navigator.clipboard.writeText(code).then(() => {
        alert('تم نسخ كود المدرس بنجاح: ' + code + ' 📋\nشاركه مع طلابك ليرتبطوا بحسابك!');
    }).catch(() => {
        prompt('انسخ كود المدرس الخاص بك:', code);
    });
};

window.shareTeacherCodeOnWhatsApp = function() {
    const code = localStorage.getItem('study_teacher_code') || 'T-2026';
    const teacherName = localStorage.getItem('study_username') || 'أستاذ المادة';
    const subject = localStorage.getItem('study_specialty') || 'المادة';
    const appUrl = window.location.origin + window.location.pathname.replace(/\/[^/]*$/, '') + '/';

    const msg = encodeURIComponent(
        "👋 السلام عليكم يا شباب، مع تحيات " + formatTeacherHonorificName(teacherName) + " (مدرس " + subject + ") 👨‍🏫\n\n" +
        "📲 للانضمام لجروب المتابعة واستلام الامتحانات ومتابعة الدرجات والواجبات على تطبيق المذاكرة:\n" +
        "1️⃣ افتح رابط المنصة:\n" + appUrl + "\n\n" +
        "2️⃣ عند التسجيل اكتب كود المدرس الخاص بنا:\n" +
        "🔑 [ " + code + " ]\n\n" +
        "✨ بالتوفيق لجميع أبنائي وبناتي المتفوقين! 🚀"
    );
    window.open("https://api.whatsapp.com/send?text=" + msg, "_blank");
};

// 5. AI Exam Generator
window.openAiKeySettingsFromTeacher = function() {
    if (typeof switchPage === 'function') switchPage('ai-assistant');
    const box = document.getElementById('api-key-alert');
    if (box) {
        box.dataset.userToggled = 'true';
        box.style.display = 'block';
        try { box.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch(e) {}
    }
};

function showTeacherExamError(titleText, htmlDetails) {
    const errorEl = document.getElementById('texam-error-box');
    const loadingEl = document.getElementById('texam-loading');
    const resultEl = document.getElementById('texam-result-container');
    if (loadingEl) loadingEl.style.display = 'none';
    if (resultEl) resultEl.style.display = 'none';
    if (errorEl) {
        errorEl.innerHTML = `
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;">
                <i class="fa-solid fa-triangle-exclamation" style="font-size: 1.5rem; color: #ef4444;"></i>
                <h3 style="margin: 0; color: #fca5a5; font-size: 1.15rem;">${escapeHtml(titleText)}</h3>
            </div>
            ${htmlDetails}
        `;
        errorEl.style.display = 'block';
        try { errorEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch(e) {}
    } else {
        alert(titleText);
    }
}

window.generateTeacherExam = async function() {
    const subject = document.getElementById('texam-subject').value.trim();
    const stage = document.getElementById('texam-stage').value;
    const type = document.getElementById('texam-type').value;
    const count = parseInt(document.getElementById('texam-count').value) || 10;
    const topic = document.getElementById('texam-topic').value.trim();
    const teacherName = document.getElementById('texam-teacher-name').value.trim() || localStorage.getItem('study_username') || 'معلم المادة';
    const phoneEl = document.getElementById('texam-phone');
    const phoneRaw = phoneEl ? phoneEl.value.trim() : '';

    if (!subject) return alert('من فضلك حدد المادة الدراسية أولاً!');
    if (!topic) return alert('من فضلك اكتب عنوان الدرس أو موضوع الامتحان بدقة!');
    const phoneRes = validateEgyptianPhone(phoneRaw, { required: false });
    if (!phoneRes.valid) {
        return markFieldInvalidAndFocus(phoneEl, phoneRes.error);
    }
    const phone = phoneRes.normalized || '';

    const loadingEl = document.getElementById('texam-loading');
    const errorEl = document.getElementById('texam-error-box');
    const resultEl = document.getElementById('texam-result-container');
    const btn = document.getElementById('btn-generate-exam');

    if (errorEl) errorEl.style.display = 'none';
    if (resultEl) resultEl.style.display = 'none';

    const storedGeminiKey = (geminiApiKey || localStorage.getItem('study_gemini_api') || '').trim();
    const storedGroqKey = (groqApiKey || localStorage.getItem('study_groq_api') || '').trim();
    if (storedGeminiKey && !geminiApiKey) geminiApiKey = storedGeminiKey;
    if (storedGroqKey && !groqApiKey) groqApiKey = storedGroqKey;
    if (aiProvider === 'groq' && !storedGroqKey && storedGeminiKey) aiProvider = 'gemini';
    if (aiProvider !== 'groq' && !storedGeminiKey && storedGroqKey) aiProvider = 'groq';

    if (loadingEl) loadingEl.style.display = 'block';
    if (btn) btn.disabled = true;

    const systemStrictExamPrompt =
        "أنت نظام رسمي صامت لإعداد امتحانات وزارة التربية والتعليم المصرية للمرحلة (" + stage + ") في مادة (" + subject + ").\n" +
        "قواعد إلزامية لا مخالفة لها:\n" +
        "1. ابدأ ردك مباشرة برقم السؤال الأول (1.) فقط، ويُمنع منعاً باتاً كتابة أي تحية أو ترحيب أو مقدمة أو مخاطبة (مثل أهلاً بك أو بصفتي موجهاً أو إليك الامتحان) أو أي خاتمة.\n" +
        "2. يمنع استخدام صيغ LaTeX الخام ($ أو $$ أو \\frac أو \\times) ويمنع استخدام وسوم HTML الخام (<sub> أو <sup> أو <br> أو <b>) في النص أو الاختيارات. اكتب الكسور والأسس والرموز الرياضية والوحدات بشكل واضح ومقروء (مثل ½ أو 1/3 أو باستخدام Unicode مثل Ω و× و÷ و°).\n" +
        "3. يمنع منعاً باتاً كتابة أي سؤال يشير إلى شكل أو رسم أو دائرة غير مرسومة (مثل: في الشكل المقابل، في الدائرة الكهربية المقابلة، من الرسم البياني التالي، انظر الصورة). اكتب كل المعطيات والقيم والأوصاف نصياً بالكامل داخل السؤال.\n" +
        "4. اكتب باللغة العربية الفصحى الدقيقة دون أي حروف عبرية أو رموز غريبة.\n" +
        "5. التزم بتطابق مفتاح الإجابة في قسم النموذج مع التفسير العلمي بنسبة 100%.";

    const promptText = 
        "أنشئ امتحاناً احترافياً في مادة (" + subject + ") للمرحلة (" + stage + ").\n" +
        "- عنوان الدرس: " + topic + "\n" +
        "- نوع الأسئلة: " + type + "\n" +
        "- عدد الأسئلة: " + count + " أسئلة دقيقة متدرجة المستوى، تقيس الفهم والتطبيق والتحليل.\n\n" +
        "شروط الصياغة الصارمة:\n" +
        "- ابدأ فوراً بالسطر: 1. نص السؤال الأول\n" +
        "- لا تكتب أي ترحيب أو مقدمة أو عبارة مثل 'أهلاً بك' أو 'بصفتي' نهائياً.\n" +
        "- كل سؤال يجب أن يكون نصياً ومكتفياً بذاته بدون أي عبارة مثل 'في الشكل المقابل' أو 'الدائرة المقابلة'.\n" +
        "- بدون وسوم HTML (مثل <sub> أو <sup> أو <br>) وبدون معادلات LaTeX خام ($...$ أو \\frac).\n" +
        "- لا تُدخل أي حروف عبرية أو رموز مشوهة.\n" +
        "- في أسئلة الاختيار من متعدد، اكتب 4 بدائل كل بديل في سطر مستقل كالتالي:\n" +
        "(أ) البديل الأول\n(ب) البديل الثاني\n(ج) البديل الثالث\n(د) البديل الرابع\n\n" +
        "بعد الانتهاء من جميع الأسئلة، ضع السطر الفاصل التالي نصاً وحرفاً:\n" +
        "===نموذج الإجابة والتفسير===\n" +
        "واكتب الإجابة لكل سؤال بنفس الرقم بهذا التنسيق الحرفي:\n" +
        "1. (أ) نص البديل — التفسير: السبب العلمي الموافق لنفس الحرف تماماً دون أي تناقض.";

    try {
        resetLoadingStreamPreview(loadingEl, 'texam-stream-preview', 'جاري تأليف أسئلة الامتحان بالذكاء الاصطناعي...');
        const texamAnim = createSmoothStreamAnimator((shown) => {
            updateLoadingStreamPreview(loadingEl, 'texam-stream-preview', shown, 'جاري كتابة أسئلة الامتحان...');
        });
        let texamBlockedPreview = false;
        let aiResponse = "";
        if (typeof callGeminiAPI === 'function') {
            aiResponse = await callGeminiAPI([{ text: promptText }], {
                requireRealAI: true,
                silent: true,
                model: "gemini-3.5-flash",
                systemInstruction: systemStrictExamPrompt,
                onChunk: (partial) => {
                    if (texamBlockedPreview || !partial) return;
                    if (partial.includes('أنت موجه أول') || partial.includes('انت مساعد مذاكرة اسمه')) {
                        texamBlockedPreview = true;
                        texamAnim.cancel();
                        resetLoadingStreamPreview(loadingEl, 'texam-stream-preview', 'جاري تأليف أسئلة الامتحان بالذكاء الاصطناعي...');
                        return;
                    }
                    texamAnim.feed(partial);
                }
            });
        }

        let trimmed = (typeof aiResponse === 'string') ? aiResponse.trim() : '';
        const promptLeakMarkers = [
            'أنت موجه أول',
            'قواعد إلزامية لا مخالفة لها',
            'شروط الصياغة الصارمة',
            'ضع السطر الفاصل التالي نصاً وحرفاً',
            'انت مساعد مذاكرة اسمه',
            'متخترعش معلومة'
        ];
        const hasPromptLeak = promptLeakMarkers.some(m => trimmed.includes(m));

        if (!trimmed || trimmed.length < 50 || hasPromptLeak) {
            texamAnim.cancel();
            resetLoadingStreamPreview(loadingEl, 'texam-stream-preview', 'جاري تأليف أسئلة الامتحان بالذكاء الاصطناعي...');
            const msgText = (!trimmed)
                ? localizeAiErrorArabic(window.lastAiServerError)
                : 'لم يرجع سيرفر الذكاء الاصطناعي أسئلة امتحان حقيقية صالحة، لذلك تم إلغاء العرض والطباعة. جرّب مرة أخرى.';
            showTeacherExamError(
                'تعذر توليد الامتحان بالذكاء الاصطناعي',
                `<p style="margin: 0 0 12px; color: #f1f5f9; font-size: 0.94rem; line-height: 1.7;">
                    ${escapeHtml(msgText)}
                </p>
                <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                    <button type="button" onclick="generateTeacherExam()" class="btn" style="background: linear-gradient(135deg, #f97316, #ea580c); color: #fff; font-weight: 800; padding: 8px 16px; border-radius: 10px; border: none; cursor: pointer; display: inline-flex; align-items: center; gap: 6px;">
                        <i class="fa-solid fa-rotate-right"></i> إعادة المحاولة
                    </button>
                    <button type="button" onclick="openAiKeySettingsFromTeacher()" class="btn" style="background: rgba(0, 229, 255, 0.16); color: #00e5ff; border: 1px solid #00e5ff; font-weight: 700; padding: 8px 14px; border-radius: 10px; cursor: pointer;">
                        إعدادات مفتاح AI (اختياري) 🔑
                    </button>
                </div>`
            );
            return;
        }

        await texamAnim.drain();

        // Automatically ask AI once for self-contained replacement if it referenced any missing diagram/circuit
        if (typeof examTextHasMissingDiagramRef === 'function' && examTextHasMissingDiagramRef(trimmed) && typeof callGeminiAPI === 'function') {
            try {
                const repairPrompt =
                    "النص التالي يحتوي على أسئلة تشير إلى شكل أو رسم أو دائرة غير موجودة (مثل الشكل المقابل أو الدائرة المقابلة).\n" +
                    "أعد كتابة الامتحان كاملاً (" + count + " أسئلة) بحيث تصبح جميع الأسئلة نصية مكتفية بذاتها تماماً ومذكوراً بها كل المعطيات والأرقام، مع حذف أي إشارة لرسم أو شكل أو صورة، والحفاظ على السطر الفاصل ===نموذج الإجابة والتفسير=== دون أي مقدمة أو ترحيب أو LaTeX أو HTML:\n\n" +
                    trimmed;
                const repaired = await callGeminiAPI([{ text: repairPrompt }], {
                    requireRealAI: true,
                    silent: true,
                    model: "gemini-3.5-flash",
                    systemInstruction: systemStrictExamPrompt
                });
                if (repaired && repaired.trim().length >= 50 && !examTextHasMissingDiagramRef(repaired)) {
                    trimmed = repaired.trim();
                }
            } catch (repairErr) {
                console.warn('Exam diagram-ref repair skipped:', repairErr);
            }
        }

        resetLoadingStreamPreview(loadingEl, 'texam-stream-preview', 'جاري تأليف أسئلة الامتحان بالذكاء الاصطناعي...');

        // Parse Response into Questions & Model Answer
        let questionsPart = trimmed;
        let answerPart = "نموذج الإجابة متاح لدى معلم المادة.";

        if (trimmed.includes("===نموذج الإجابة والتفسير===")) {
            const parts = trimmed.split("===نموذج الإجابة والتفسير===");
            questionsPart = parts[0].trim();
            answerPart = parts[1].trim();
        } else if (trimmed.includes("نموذج الإجابة")) {
            const idx = trimmed.indexOf("نموذج الإجابة");
            questionsPart = trimmed.substring(0, idx).trim();
            answerPart = trimmed.substring(idx).trim();
        }

        // Sanitize AI output: strip conversational chatter/intros, diagram-only stubs, HTML tags, Hebrew chars, and convert LaTeX cleanly
        if (typeof sanitizeAiExamSections === 'function') {
            const sanitized = sanitizeAiExamSections(questionsPart, answerPart);
            questionsPart = sanitized.questionsPart;
            answerPart = sanitized.answerPart;
        }

        const hasNumberedQuestion = /(?:^|\n|\r)\s*(?:\*{0,2}\s*)?(?:س\s*)?[1١]\s*[\.\-\)\:]/m.test(questionsPart);
        if (!questionsPart || questionsPart.length < 30 || !hasNumberedQuestion) {
            showTeacherExamError(
                'فشل تنسيق أسئلة الامتحان',
                `<p style="margin: 0; color: #f1f5f9; font-size: 0.92rem; line-height: 1.7;">
                    لم يقم الذكاء الاصطناعي بإرجاع أسئلة مرقمة صالحة للامتحان. يرجى المحاولة مرة أخرى.
                </p>`
            );
            return;
        }

        // Parse into structured draft with auto-save + per-question image & editor support
        const draftDuration = parseInt(document.getElementById('texam-duration')?.value || '30', 10) || 30;
        const parsedDraftQuestions = (typeof parseExamTextToQuestions === 'function')
            ? parseExamTextToQuestions(stripExamTokensToPlainText(questionsPart), stripExamTokensToPlainText(answerPart))
            : [];

        const examDraft = {
            id: 'draft_current',
            subject,
            stage,
            type,
            count,
            duration: draftDuration,
            topic,
            teacherName,
            phone,
            questionsPart,
            answerPart,
            questions: parsedDraftQuestions.map((q, idx) => ({
                num: q.num || (idx + 1),
                question: q.question,
                options: Array.isArray(q.options) ? q.options.slice() : [],
                correctIndex: Number.isInteger(q.correctIndex) ? q.correctIndex : 0,
                explanation: q.explanation || '',
                imageData: ''
            })),
            sourceTextEdited: false,
            updatedAt: new Date().toISOString()
        };

        if (typeof saveTeacherExamDraft === 'function') saveTeacherExamDraft(examDraft);
        if (typeof renderTeacherExamDraftToSheet === 'function') {
            renderTeacherExamDraftToSheet(examDraft, { restored: false });
        }

        // Increment saved exam counter
        let currCount = parseInt(localStorage.getItem('study_teacher_exams_count') || '0', 10) + 1;
        localStorage.setItem('study_teacher_exams_count', currCount.toString());
        const exBadge = document.getElementById('teacher-exams-count');
        if (exBadge) exBadge.innerText = currCount + ' امتحان';
        if (typeof logAppActivity === 'function') {
            logAppActivity('teacher', 'exams', 'توليد امتحان وزاري بالذكاء الاصطناعي 📝',
                'إنشاء امتحان (' + subject + ') للمرحلة (' + stage + ') - درس: (' + topic + ') - عدد الأسئلة: (' + count + ')',
                { 'المادة': subject, 'المرحلة': stage, 'الدرس': topic, 'الأسئلة': count },
                'fa-solid fa-wand-magic-sparkles', '#00e5ff');
        }

        if (loadingEl) loadingEl.style.display = 'none';
        if (resultEl) {
            resultEl.style.display = 'block';
            resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    } catch (e) {
        console.error("Exam generation error:", e);
        showTeacherExamError(
            'تعذر توليد الامتحان',
            `<p style="margin: 0; color: #f1f5f9; font-size: 0.92rem; line-height: 1.7;">حدث خطأ أثناء الاتصال بالذكاء الاصطناعي. تأكد من الاتصال بالإنترنت وصلاحية مفتاح AI وحاول مرة أخرى.</p>`
        );
    } finally {
        if (btn) btn.disabled = false;
    }
};

// 6. Print Exam (Triggers Clean A4 Native Print)
window.printTeacherExam = function() {
    window.print();
};

window.copyTeacherExam = function() {
    const content = document.getElementById('printable-exam-sheet');
    if (!content) return;
    const text = content.innerText;
    navigator.clipboard.writeText(text).then(() => {
        alert('تم نسخ ورقة الامتحان إلى الحافظة بنجاح! 📋\nيمكنك لصقها الآن في برنامج Word والتعديل عليها بحرية.');
    }).catch(() => {
        prompt('انسخ نص الامتحان:', text);
    });
};

window.shareTeacherExamWhatsApp = function() {
    const subject = document.getElementById('texam-subject').value || 'المادة';
    const topic = document.getElementById('texam-topic').value || 'الدرس';
    const teacherName = document.getElementById('texam-teacher-name').value || localStorage.getItem('study_username') || 'معلم المادة';
    const questionsText = document.getElementById('exam-questions-content').innerText;

    const msg = encodeURIComponent(
        "📝 اختبار تقييم لمادة: " + subject + " (" + topic + ")\n" +
        "👨‍🏫 إعداد الأستاذ: " + teacherName + "\n" +
        "------------------------------------\n\n" +
        questionsText + "\n\n" +
        "✨ بالتوفيق والنجاح لجميع الطلاب!"
    );
    window.open("https://api.whatsapp.com/send?text=" + msg, "_blank");
};

// 7. Teacher Groups Management
window.getTeacherGroups = function() {
    const raw = localStorage.getItem('study_teacher_groups');
    if (!raw) return ['المجموعة العامة'];
    try {
        const list = JSON.parse(raw);
        return Array.isArray(list) && list.length > 0 ? list : ['المجموعة العامة'];
    } catch(e) {
        return ['المجموعة العامة'];
    }
};

window.saveTeacherGroups = function(groups) {
    localStorage.setItem('study_teacher_groups', JSON.stringify(groups));
    updateTeacherGroupDropdowns();
};

function isValidTeacherGroupName(name) {
    const clean = String(name || '').trim();
    if (clean.length < 2 || clean === 'all' || clean === '__add_new__') return false;
    return /[\u0621-\u064AA-Za-z]/.test(clean);
}

window.renderTeacherGroupsModalList = function(editingIdx = -1) {
    const listEl = document.getElementById('teacher-groups-modal-list');
    if (!listEl) return;
    const groups = getTeacherGroups();
    const students = typeof getTeacherStudents === 'function' ? getTeacherStudents() : [];

    if (!groups.length) {
        listEl.innerHTML = '<div style="color:var(--text-muted); text-align:center; padding:12px;">لا توجد مجموعات حالياً.</div>';
        return;
    }

    listEl.innerHTML = groups.map((groupName, idx) => {
        const count = students.filter(s => (s.group || 'المجموعة العامة') === groupName).length;
        if (editingIdx === idx) {
            return `
                <div class="tgroup-row" data-group-index="${idx}" style="display:flex; gap:8px; align-items:center; background:rgba(255,165,2,0.08); border:1px solid #ffa502; border-radius:10px; padding:10px;">
                    <input type="text" id="tgroup-edit-input-${idx}" class="search-input" value="${escapeHtml(groupName)}" style="flex:1; min-width:0;">
                    <button type="button" onclick="saveRenamedTeacherGroup(${idx})" class="btn btn-sm" style="background:#2ed573; color:#020d1a; font-weight:800; padding:6px 12px; border-radius:8px;">حفظ</button>
                    <button type="button" onclick="renderTeacherGroupsModalList(-1)" class="btn btn-sm" style="background:rgba(255,255,255,0.08); color:#cbd5e1; padding:6px 10px; border-radius:8px;">إلغاء</button>
                </div>
            `;
        }
        return `
            <div class="tgroup-row" data-group-index="${idx}" style="display:flex; justify-content:space-between; align-items:center; gap:10px; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.12); border-radius:10px; padding:10px 12px;">
                <div style="min-width:0; flex:1;">
                    <div style="font-weight:700; color:#f8fafc; overflow-wrap:anywhere;">${escapeHtml(groupName)}</div>
                    <div style="font-size:0.78rem; color:#94a3b8;">${count} طالب</div>
                </div>
                <div style="display:flex; gap:6px; flex-shrink:0;">
                    <button type="button" onclick="renderTeacherGroupsModalList(${idx})" class="btn btn-sm" style="background:rgba(0,229,255,0.14); color:#00e5ff; border:1px solid rgba(0,229,255,0.35); padding:6px 10px; border-radius:8px;" title="تعديل الاسم">
                        <i class="fa-solid fa-pen"></i> تعديل
                    </button>
                    <button type="button" onclick="deleteTeacherGroup(${idx})" class="btn btn-sm" style="background:rgba(239,68,68,0.14); color:#ef4444; border:1px solid rgba(239,68,68,0.35); padding:6px 10px; border-radius:8px;" title="حذف المجموعة">
                        <i class="fa-solid fa-trash"></i> حذف
                    </button>
                </div>
            </div>
        `;
    }).join('');
};

window.openTeacherGroupsModal = function() {
    const input = document.getElementById('tgroup-new-name');
    if (input) input.value = '';
    renderTeacherGroupsModalList(-1);
    openModal('teacher-groups-modal');
    if (input) {
        setTimeout(() => { try { input.focus(); } catch (e) {} }, 60);
    }
};

window.createTeacherGroupFromModal = function() {
    const input = document.getElementById('tgroup-new-name');
    const cleanName = (input ? input.value : '').trim();
    if (!isValidTeacherGroupName(cleanName)) {
        alert('من فضلك أدخل اسم مجموعة صحيحاً يحتوي على حروف.');
        return;
    }
    const groups = getTeacherGroups();
    if (groups.includes(cleanName)) {
        alert('هذه المجموعة موجودة بالفعل.');
        return;
    }
    groups.push(cleanName);
    saveTeacherGroups(groups);
    if (input) input.value = '';
    const select = document.getElementById('teacher-group-select');
    if (select) {
        select.value = cleanName;
        renderTeacherGradebook();
    }
    renderTeacherGroupsModalList(-1);
};

window.saveRenamedTeacherGroup = function(idx) {
    const groups = getTeacherGroups();
    if (idx < 0 || idx >= groups.length) return;
    const oldName = groups[idx];
    const editInput = document.getElementById('tgroup-edit-input-' + idx);
    const cleanNew = (editInput ? editInput.value : '').trim();
    if (!isValidTeacherGroupName(cleanNew)) {
        alert('من فضلك أدخل اسم مجموعة صحيحاً يحتوي على حروف.');
        return;
    }
    if (cleanNew !== oldName && groups.includes(cleanNew)) {
        alert('يوجد مجموعة أخرى بنفس هذا الاسم بالفعل.');
        return;
    }
    if (cleanNew === oldName) {
        renderTeacherGroupsModalList(-1);
        return;
    }
    const select = document.getElementById('teacher-group-select');
    const wasSelected = select && select.value === oldName;

    groups[idx] = cleanNew;
    saveTeacherGroups(groups);

    const students = getTeacherStudents();
    let changedStudents = false;
    students.forEach(s => {
        if ((s.group || 'المجموعة العامة') === oldName) {
            s.group = cleanNew;
            changedStudents = true;
            if (typeof syncStudentToCloud === 'function') syncStudentToCloud(s);
        }
    });
    if (changedStudents) {
        saveTeacherStudents(students);
    }

    if (select) {
        select.value = wasSelected ? cleanNew : (select.value || 'all');
    }
    renderTeacherGroupsModalList(-1);
    renderTeacherGradebook();
};

window.deleteTeacherGroup = function(idx) {
    const groups = getTeacherGroups();
    if (idx < 0 || idx >= groups.length) return;
    if (groups.length <= 1) {
        alert('يجب الإبقاء على مجموعة واحدة على الأقل.');
        return;
    }
    const targetName = groups[idx];
    if (!confirm('هل تريد حذف المجموعة "' + targetName + '"؟ سيتم نقل أي طلاب مسجلين بها تلقائياً إلى المجموعة البديلة.')) {
        return;
    }
    const remaining = groups.filter((_, i) => i !== idx);
    const fallbackGroup = remaining.includes('المجموعة العامة') ? 'المجموعة العامة' : remaining[0];

    const select = document.getElementById('teacher-group-select');
    const wasSelected = select && select.value === targetName;

    saveTeacherGroups(remaining);

    const students = getTeacherStudents();
    let changedStudents = false;
    students.forEach(s => {
        if ((s.group || 'المجموعة العامة') === targetName) {
            s.group = fallbackGroup;
            changedStudents = true;
            if (typeof syncStudentToCloud === 'function') syncStudentToCloud(s);
        }
    });
    if (changedStudents) {
        saveTeacherStudents(students);
    }

    if (select && wasSelected) {
        select.value = 'all';
    }
    renderTeacherGroupsModalList(-1);
    renderTeacherGradebook();
};

window.addNewTeacherGroup = function() {
    openTeacherGroupsModal();
};

window.updateTeacherGroupDropdowns = function() {
    const groups = getTeacherGroups();
    const groupSelect = document.getElementById('teacher-group-select');
    const newStudentGroupSelect = document.getElementById('tnew-student-group');
    const groupsCountEl = document.getElementById('teacher-groups-count');

    if (groupsCountEl) {
        groupsCountEl.innerText = groups.length + ' مجموعة';
    }

    if (groupSelect) {
        const currentVal = groupSelect.value;
        let html = '<option value="all">جميع المجموعات والطلاب</option>';
        groups.forEach(g => {
            html += `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`;
        });
        html += '<option value="__add_new__">➕ إضافة مجموعة جديدة...</option>';
        groupSelect.innerHTML = html;
        if (currentVal && (groups.includes(currentVal) || currentVal === 'all')) {
            groupSelect.value = currentVal;
        } else {
            groupSelect.value = 'all';
        }
    }

    if (newStudentGroupSelect) {
        let html = '';
        groups.forEach(g => {
            html += `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`;
        });
        newStudentGroupSelect.innerHTML = html;
    }
};

// 8. Teacher Gradebook & Parent WhatsApp Messenger
window.getTeacherStudents = function() {
    const raw = localStorage.getItem('study_teacher_gradebook_students');
    if (!raw) return [];
    try {
        const list = JSON.parse(raw);
        if (!Array.isArray(list)) return [];
        // Purge any legacy mock students
        const cleaned = list.filter(s => s && s.id && !['ts_1', 'ts_2', 'ts_3', 'ts_4', 'ts_5'].includes(s.id) && s.name !== 'أحمد محمد محمود');
        if (cleaned.length !== list.length) {
            localStorage.setItem('study_teacher_gradebook_students', JSON.stringify(cleaned));
        }
        return cleaned;
    } catch(e) {
        return [];
    }
};

window.saveTeacherStudents = function(list) {
    localStorage.setItem('study_teacher_gradebook_students', JSON.stringify(list));
};

window.renderTeacherGradebook = function() {
    const tbody = document.getElementById('teacher-gradebook-tbody');
    if (!tbody) return;

    const groupSelect = document.getElementById('teacher-group-select');
    const selectedGroup = groupSelect ? groupSelect.value : 'all';

    if (selectedGroup === '__add_new__') {
        if (groupSelect) groupSelect.value = 'all';
        addNewTeacherGroup();
        return;
    }

    const stageSelect = document.getElementById('teacher-stage-select');
    const selectedStage = stageSelect ? stageSelect.value : 'all';

    const students = getTeacherStudents();
    const filtered = students.filter(s => {
        const matchGroup = (selectedGroup === 'all' || !selectedGroup) || (s.group === selectedGroup);
        const matchStage = (selectedStage === 'all' || !selectedStage) || 
            (selectedStage === 'مرحلة ابتدائية' ? (s.stage && s.stage.includes('ابتدائي')) : (s.stage === selectedStage));
        return matchGroup && matchStage;
    });

    const dateInput = document.getElementById('teacher-session-date');
    if (dateInput && !dateInput.value) {
        dateInput.value = new Date().toISOString().split('T')[0];
    }

    const countEl = document.getElementById('teacher-students-count');
    if (countEl) countEl.innerText = students.length + ' طالب';

    const feeChip = document.getElementById('teacher-fee-summary-chip');
    if (feeChip) {
        const paidCount = filtered.filter(s => (s.feeStatus || 'paid') === 'paid').length;
        feeChip.innerText = `💰 سددوا الشهر: ${paidCount} / ${filtered.length} طالب`;
    }

    if (typeof renderTeacherFinanceStats === 'function') {
        renderTeacherFinanceStats(filtered);
    }

    let displayStudents = filtered;
    if (window.currentFeeFilter && window.currentFeeFilter !== 'all') {
        displayStudents = filtered.filter(s => (s.feeStatus || 'paid') === window.currentFeeFilter);
    }

    if (displayStudents.length === 0) {
        const isFilterActive = window.currentFeeFilter && window.currentFeeFilter !== 'all';
        const filterNames = { paid: 'المسددين بالكامل ✅', partial: 'متبقي عليهم جزء ⚠️', unpaid: 'لم يسددوا بعد ❌' };
        tbody.innerHTML = `
            <tr>
                <td colspan="8" style="text-align:center; padding: 45px 20px; color: var(--text-muted);">
                    <div style="display:flex; flex-direction:column; align-items:center; gap:10px;">
                        <i class="fa-solid fa-users-rectangle" style="font-size: 2.5rem; color: #2ed573; opacity: 0.8;"></i>
                        <h4 style="margin:0; color:#fff; font-size:1.1rem;">${isFilterActive ? 'لا توجد بيانات مطابقة للفلتر' : 'لسه مفيش طلاب. ابعت كودك للطلاب'}</h4>
                        <p style="margin:0; font-size:0.86rem; color:#94a3b8; max-width:440px; line-height:1.6;">
                            ${isFilterActive ? ('لا يوجد أي طلاب في تصنيف (' + (filterNames[window.currentFeeFilter] || '') + ') حالياً في هذه المجموعة.') : 'ابعت كودك للطلاب ليرتبطوا بحسابك، أو أضفهم عبر <strong>(إضافة طالب)</strong> أو <strong>(استيراد سريع 📋)</strong>.'}
                        </p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = displayStudents.map(s => {
        const hw = s.homework || 'done';
        let hwLabel = 'كامل ✅';
        let hwBg = 'rgba(46, 213, 115, 0.2)';
        let hwColor = '#2ed573';
        if (hw === 'partial') {
            hwLabel = 'ناقص ⚠️';
            hwBg = 'rgba(255, 165, 2, 0.2)';
            hwColor = '#ffa502';
        } else if (hw === 'missing') {
            hwLabel = 'لم يسلم ❌';
            hwBg = 'rgba(239, 68, 68, 0.2)';
            hwColor = '#ef4444';
        }

        const fee = s.feeStatus || 'paid';
        let feeLabel = 'تم السداد ✅';
        let feeBg = 'rgba(46, 213, 115, 0.2)';
        let feeColor = '#2ed573';
        if (fee === 'partial') {
            feeLabel = 'متبقي ⚠️';
            feeBg = 'rgba(255, 165, 2, 0.2)';
            feeColor = '#ffa502';
        } else if (fee === 'unpaid') {
            feeLabel = 'لم يسدد ❌';
            feeBg = 'rgba(239, 68, 68, 0.2)';
            feeColor = '#ef4444';
        }

        const safeSid = String(s.id || '').replace(/[^a-zA-Z0-9_.-]/g, '');
        return `
        <tr style="border-bottom: 1px solid rgba(255,255,255,0.06); transition:background 0.2s;">
            <td style="padding: 12px 14px; font-weight: bold; color: #fff;">
                <i class="fa-solid fa-user-graduate" style="color: #00e5ff; margin-left: 6px;"></i>
                ${escapeHtml(s.name)}
                <div style="font-size: 0.76rem; color: var(--text-muted); font-weight: normal; margin-top: 2px;">
                    ${s.stage ? `<span style="background: rgba(0, 229, 255, 0.15); color: #00e5ff; border: 1px solid rgba(0, 229, 255, 0.3); padding: 1px 6px; border-radius: 4px; font-size: 0.78rem; margin-left: 4px;">${escapeHtml(s.stage)}</span>` : ''}
                    المجموعة: ${escapeHtml(s.group || 'المجموعة العامة')}
                </div>
            </td>
            <td style="padding: 12px 14px; color: #ffa502; font-family: monospace; font-size: 0.95rem;">
                ${escapeHtml(s.code || '---')}
            </td>
            <td style="padding: 12px 14px;">
                <button type="button" onclick="toggleStudentAttendance('${safeSid}')" class="btn" style="padding: 4px 10px; font-size: 0.8rem; border-radius: 8px; font-weight: bold; background: ${s.attended ? 'rgba(46, 213, 115, 0.2)' : 'rgba(239, 68, 68, 0.2)'}; color: ${s.attended ? '#2ed573' : '#ef4444'}; border: 1px solid ${s.attended ? '#2ed573' : '#ef4444'}">
                    ${s.attended ? 'حاضر 🟢' : 'غائب 🔴'}
                </button>
            </td>
            <td style="padding: 12px 14px;">
                <button type="button" onclick="toggleStudentHomework('${safeSid}')" class="btn" style="padding: 4px 10px; font-size: 0.8rem; border-radius: 8px; font-weight: bold; background: ${hwBg}; color: ${hwColor}; border: 1px solid ${hwColor}; cursor: pointer;" title="اضغط لتغيير حالة الواجب">
                    ${hwLabel}
                </button>
            </td>
            <td style="padding: 12px 14px;">
                <button type="button" onclick="toggleStudentFee('${safeSid}')" class="btn" style="padding: 4px 10px; font-size: 0.8rem; border-radius: 8px; font-weight: bold; background: ${feeBg}; color: ${feeColor}; border: 1px solid ${feeColor}; cursor: pointer;" title="اضغط لتغيير حالة المصروفات">
                    ${feeLabel}
                </button>
            </td>
            <td style="padding: 12px 14px;">
                <input type="number" min="0" max="10" step="0.5" value="${Number(s.score !== undefined ? s.score : 10)}" onchange="updateStudentScore('${safeSid}', this.value)" style="width: 65px; padding: 4px 8px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.2); background: rgba(0,0,0,0.3); color: #fff; text-align: center; font-weight: bold;">
                <span style="font-size: 0.8rem; color: var(--text-muted);"> / 10</span>
            </td>
            <td style="padding: 12px 14px;">
                <input type="text" value="${escapeHtml(s.note || '')}" placeholder="ملاحظة المدرس..." onchange="updateStudentNote('${safeSid}', this.value)" style="width: 100%; min-width: 130px; padding: 4px 8px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.15); background: rgba(0,0,0,0.2); color: #cbd5e1; font-size: 0.84rem;">
            </td>
            <td style="padding: 12px 14px; text-align: center; white-space: nowrap;">
                <button type="button" onclick="sendParentReportWhatsApp('${safeSid}')" class="btn" style="background: #25d366; color: #020d1a; font-weight: 800; font-size: 0.82rem; padding: 6px 11px; border-radius: 8px; border: none; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; box-shadow: 0 2px 8px rgba(37, 211, 102, 0.3);">
                    <i class="fa-brands fa-whatsapp" style="font-size: 1rem;"></i>
                    <span>واتساب</span>
                </button>
                ${(s.feeStatus === 'partial' || s.feeStatus === 'unpaid') ? `
                <button type="button" onclick="sendSingleFeeReminderWhatsApp('${safeSid}')" class="btn" style="background: rgba(255, 165, 2, 0.2); color: #ffa502; border: 1px solid rgba(255, 165, 2, 0.4); font-size: 0.8rem; padding: 6px 9px; border-radius: 8px; cursor: pointer; margin-right: 4px;" title="تذكير بالمصروفات 💰">
                    <i class="fa-solid fa-coins"></i>
                </button>` : ''}
                <button type="button" onclick="openStudentCertificate('${safeSid}')" class="btn" style="background: rgba(251, 191, 36, 0.2); color: #fbbf24; border: 1px solid rgba(251, 191, 36, 0.4); font-size: 0.8rem; padding: 6px 9px; border-radius: 8px; cursor: pointer; margin-right: 4px;" title="شهادة تفوق">
                    <i class="fa-solid fa-award"></i>
                </button>
                <button type="button" onclick="deleteTeacherStudent('${safeSid}')" class="btn" style="background: rgba(239, 68, 68, 0.15); color: #ef4444; border: 1px solid rgba(239, 68, 68, 0.3); font-size: 0.78rem; padding: 6px 8px; border-radius: 8px; cursor: pointer; margin-right: 4px;" title="حذف الطالب">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </td>
        </tr>
    `}).join('');
};

window.deleteTeacherStudent = function(id) {
    if (!confirm('هل تريد بالتأكيد حذف هذا الطالب من دفترك؟')) return;
    let list = getTeacherStudents();
    const st = list.find(s => s.id === id);
    const stName = st ? st.name : 'طالب';
    list = list.filter(s => s.id !== id);
    saveTeacherStudents(list);
    renderTeacherGradebook();
    if (typeof logAppActivity === 'function') {
        logAppActivity('teacher', 'students_mgmt', 'حذف طالب من الدفتر 🗑️',
            'تم حذف الطالب (' + stName + ') من كشف دفتر الدرجات',
            { 'اسم الطالب': stName },
            'fa-solid fa-user-minus', '#ef4444');
    }
};

window.toggleStudentAttendance = function(id) {
    let list = getTeacherStudents();
    let s = list.find(x => x.id === id);
    if (s) {
        s.attended = !s.attended;
        saveTeacherStudents(list);
        renderTeacherGradebook();
        if (typeof logAppActivity === 'function') {
            logAppActivity('teacher', 'attendance', s.attended ? 'تسجيل حضور طالب 🟢' : 'تسجيل غياب طالب 🔴',
                'تم رصد الطالب (' + s.name + ') [' + (s.attended ? 'حاضر ✅' : 'غائب ❌') + '] في حصة اليوم',
                { 'الطالب': s.name, 'الحالة': s.attended ? 'حاضر' : 'غائب', 'المجموعة': s.group || 'عامة' },
                'fa-solid fa-clipboard-user', s.attended ? '#2ed573' : '#ef4444');
        }
    }
};

window.toggleStudentHomework = function(id) {
    let list = getTeacherStudents();
    let s = list.find(x => x.id === id);
    if (s) {
        if (!s.homework || s.homework === 'done') s.homework = 'partial';
        else if (s.homework === 'partial') s.homework = 'missing';
        else s.homework = 'done';
        saveTeacherStudents(list);
        renderTeacherGradebook();
        if (typeof logAppActivity === 'function') {
            const hwStatus = s.homework === 'done' ? 'كامل ✅' : (s.homework === 'partial' ? 'ناقص ⚠️' : 'لم يسلم ❌');
            logAppActivity('teacher', 'homework', 'تعديل حالة الواجب المدرسي 📚',
                'تم تقييم واجب الطالب (' + s.name + ') إلى [' + hwStatus + ']',
                { 'الطالب': s.name, 'حالة الواجب': hwStatus },
                'fa-solid fa-book-open', '#f59e0b');
        }
    }
};

window.toggleStudentFee = function(id) {
    let list = getTeacherStudents();
    let s = list.find(x => x.id === id);
    if (s) {
        if (!s.feeStatus || s.feeStatus === 'paid') s.feeStatus = 'partial';
        else if (s.feeStatus === 'partial') s.feeStatus = 'unpaid';
        else s.feeStatus = 'paid';
        saveTeacherStudents(list);
        renderTeacherGradebook();
        if (typeof logAppActivity === 'function') {
            const feeStatus = s.feeStatus === 'paid' ? 'تم السداد ✅' : (s.feeStatus === 'partial' ? 'متبقي جزء ⚠️' : 'لم يسدد ❌');
            logAppActivity('teacher', 'fees', 'تعديل حالة المصروفات والشهرية 💰',
                'تم تحديث اشتراك الطالب (' + s.name + ') إلى [' + feeStatus + ']',
                { 'الطالب': s.name, 'حالة المصروفات': feeStatus },
                'fa-solid fa-money-bill-wave', '#2ed573');
        }
    }
};

window.updateStudentScore = function(id, val) {
    let list = getTeacherStudents();
    let s = list.find(x => x.id === id);
    if (s) {
        s.score = parseFloat(val) || 0;
        saveTeacherStudents(list);
        if (typeof logAppActivity === 'function') {
            logAppActivity('teacher', 'scores', 'تسجيل درجة التسميع / الكويز 💯',
                'تم رصد درجة الطالب (' + s.name + '): [' + s.score + ' من 10]',
                { 'الطالب': s.name, 'الدرجة': s.score + ' / 10' },
                'fa-solid fa-star', '#ffd700');
        }
    }
};

window.updateStudentNote = function(id, val) {
    let list = getTeacherStudents();
    let s = list.find(x => x.id === id);
    if (s) {
        s.note = val.trim();
        saveTeacherStudents(list);
    }
};

// 9. 1-Click WhatsApp Parent Report Generator
window.sendParentReportWhatsApp = function(studentId) {
    let list = getTeacherStudents();
    let student = list.find(x => x.id === studentId);
    if (!student) return;

    const teacherName = localStorage.getItem('study_username') || 'أستاذ المادة';
    const subject = localStorage.getItem('study_specialty') || 'المادة الدراسية';
    const dateInput = document.getElementById('teacher-session-date');
    const sessionDateRaw = dateInput && dateInput.value ? dateInput.value : new Date().toLocaleDateString('ar-EG');
    const sessionDate = formatDisplayDateArabic(sessionDateRaw);

    const phoneRes = validateEgyptianPhone(student.parentPhone, { required: true });
    if (!phoneRes.valid) {
        if (typeof openBulkWhatsAppPrecheckDialog === 'function') {
            alert('رقم هاتف ولي أمر الطالب (' + student.name + ') غير مسجل أو غير صحيح! أضف الرقم الصحيح أولاً من القائمة.');
            openBulkWhatsAppPrecheckDialog('no-phone', student.id);
        } else {
            alert(phoneRes.error);
        }
        return;
    }
    let phone = phoneRes.normalized;

    if (phone.startsWith('01')) {
        phone = '2' + phone; // Egyptian international format
    }

    let statusText = student.attended ? '✅ حاضر ومشارك بالحصة' : '🔴 غائب عن الحصة';
    let hwText = '📚 الواجب المنزلي: سلم الواجب كاملاً ومتقناً 🌟';
    if (student.homework === 'partial') hwText = '⚠️ الواجب المنزلي: سلم جزءاً من الواجب ويحتاج لإكماله 📝';
    if (student.homework === 'missing') hwText = '❌ الواجب المنزلي: لم يقم بتسليم الواجب المطلوب اليوم 🔴';

    let scoreText = student.attended ? ('درجة التسميع / الاختبار: [' + (student.score !== undefined ? student.score : 10) + ' من 10]') : 'لم يؤدِ الاختبار بسبب الغياب';
    let noteText = student.note ? ('💡 ملاحظة وتقييم المعلم: ' + student.note) : 'طالب مجتهد وملتزم.';

    let feeText = '💰 المصروفات: تم سداد اشتراك الشهر بالكامل ✅ شكراً لحرصكم.';
    if (student.feeStatus === 'partial') feeText = '⚠️ المصروفات: تم سداد جزء ومتبقي متبقي بسيط من اشتراك الشهر.';
    if (student.feeStatus === 'unpaid') feeText = '💳 المصروفات: تذكير بموعد سداد اشتراك الشهر مع الحصة القادمة.';

    const reportMessage = encodeURIComponent(
        "السلام عليكم ورحمة الله وبركاته يا فندم 👋\n\n" +
        "📋 تقرير متابعة الحصة - مادة " + subject + "\n" +
        "👤 اسم الطالب: " + student.name + "\n" +
        "📅 تاريخ الحصة: " + sessionDate + "\n" +
        "📊 حالة الحضور: " + statusText + "\n" +
        hwText + "\n" +
        feeText + "\n" +
        "📝 " + scoreText + "\n" +
        noteText + "\n\n" +
        "نحرص دائماً على إحاطتكم بمستوى نجلكم أولاً بأول لتحقيق أعلى درجات التفوق.\n" +
        "مع خالص تحياتي وتقديري،\n" +
        formatTeacherHonorificName(teacherName) + " 👨‍🏫\n" +
        "منصة المذاكرة وإدارة الطلاب"
    );

    window.open("https://api.whatsapp.com/send?phone=" + phone + "&text=" + reportMessage, "_blank");
};

// Bulk absent WhatsApp broadcaster -> opens Pre-Send Checklist first
window.sendBulkAbsentWhatsApp = function() {
    if (typeof openBulkWhatsAppPrecheckDialog === 'function') {
        openBulkWhatsAppPrecheckDialog('absent');
    }
};

// 10. Bulk Import Students from WhatsApp/Excel
// 10. Comprehensive Multi-Channel Bulk Import & Registration
window.switchTeacherBulkTab = function(tabName) {
    const tabs = ['paste', 'group', 'camera'];
    tabs.forEach(t => {
        const btn = document.getElementById('tbulk-tab-' + t);
        const pane = document.getElementById('tbulk-pane-' + t);
        if (btn) {
            btn.style.background = (t === tabName) ? '#00e5ff' : 'transparent';
            btn.style.color = (t === tabName) ? '#020d1a' : '#cbd5e1';
        }
        if (pane) pane.style.display = (t === tabName) ? 'block' : 'none';
    });
    if (tabName === 'group') {
        window.updateGroupInvitePreview();
    }
};

window.openBulkImportModal = function() {
    updateTeacherGroupDropdowns();
    const grpSelect = document.getElementById('tbulk-import-group');
    if (grpSelect) {
        const groups = getTeacherGroups();
        grpSelect.innerHTML = groups.map(g => `<option value="${g}">${g}</option>`).join('');
    }
    window.switchTeacherBulkTab('paste');
    openModal('teacher-bulk-import-modal');
};

window.updateGroupInvitePreview = function() {
    const grpEl = document.getElementById('tbulk-import-group');
    const stageEl = document.getElementById('tbulk-import-stage');
    const previewEl = document.getElementById('tbulk-invite-preview');
    if (!previewEl) return;

    const teacherName = localStorage.getItem('study_username') || 'أستاذ المادة';
    const subject = localStorage.getItem('study_teacher_subject') || 'المادة التعليمية';
    const group = grpEl ? grpEl.value : 'المجموعة العامة';
    const stage = stageEl ? stageEl.value : 'الصف الثالث الثانوي';

    const msg = `السلام عليكم ورحمة الله وبركاته يا شباب 🌟\nمعكم: أ/ ${teacherName} (${subject})\n\nيرجى من جميع طلاب [${stage} - ${group}] تسجيل بياناتكم بالرابط لإدراجكم فوراً في كشف الحضور ورصد الدرجات والواجبات:\n👉 كود مجموعتكم: ${group}\n👉 افتحوا التطبيق واضغطوا (تسجيل طالب في كشف المعلم) أو تواصلوا للتسجيل المباشر.\n\nبالتوفيق والتفوق الدائم لكم جميعاً! 🚀`;
    previewEl.textContent = msg;
};

window.sendGroupInviteToWhatsApp = function() {
    window.updateGroupInvitePreview();
    const previewEl = document.getElementById('tbulk-invite-preview');
    const text = previewEl ? previewEl.textContent : '';
    if (!text) return;

    if (navigator.clipboard) {
        navigator.clipboard.writeText(text).catch(() => {});
    }
    const url = 'https://wa.me/?text=' + encodeURIComponent(text);
    window.open(url, '_blank');
};

window.copyGroupInviteMessage = function() {
    window.updateGroupInvitePreview();
    const previewEl = document.getElementById('tbulk-invite-preview');
    const text = previewEl ? previewEl.textContent : '';
    if (!text) return;

    if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(() => {
            alert('📋 تم نسخ رسالة دعوة الجروب بنجاح! يمكنك لصقها الآن في جروب واتساب أو تليجرام.');
        }).catch(() => {
            alert('📋 تم نسخ النص: \n' + text);
        });
    } else {
        alert('📋 تم نسخ النص: \n' + text);
    }
};

// Voice Dictation for Bulk Import
let tbulkSpeechRecognition = null;
let isTbulkListening = false;
window.toggleTeacherBulkVoice = function() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        alert('عذراً، ميزة الإملاء الصوتي غير مدعومة على هذا المتصفح. يمكنك استخدام الكتابة العادية أو رفع ملف.');
        return;
    }

    const btn = document.getElementById('tbulk-voice-btn');
    const label = document.getElementById('tbulk-voice-label');
    const textEl = document.getElementById('tbulk-import-text');

    if (isTbulkListening && tbulkSpeechRecognition) {
        tbulkSpeechRecognition.stop();
        isTbulkListening = false;
        if (label) label.textContent = 'إملاء صوتي بالمايك 🎙️';
        if (btn) btn.style.background = 'rgba(239, 68, 68, 0.15)';
        return;
    }

    try {
        tbulkSpeechRecognition = new SpeechRecognition();
        tbulkSpeechRecognition.lang = 'ar-EG';
        tbulkSpeechRecognition.continuous = true;
        tbulkSpeechRecognition.interimResults = false;

        tbulkSpeechRecognition.onstart = function() {
            isTbulkListening = true;
            if (label) label.textContent = '🔴 جاري الاستماع.. اقرأ أسماء الكشف';
            if (btn) btn.style.background = 'rgba(239, 68, 68, 0.4)';
        };

        tbulkSpeechRecognition.onresult = function(event) {
            for (let i = event.resultIndex; i < event.results.length; i++) {
                if (event.results[i].isFinal) {
                    const transcript = event.results[i][0].transcript.trim();
                    if (transcript && textEl) {
                        textEl.value += (textEl.value ? '\n' : '') + transcript;
                    }
                }
            }
        };

        tbulkSpeechRecognition.onerror = function() {
            isTbulkListening = false;
            if (label) label.textContent = 'إملاء صوتي بالمايك 🎙️';
            if (btn) btn.style.background = 'rgba(239, 68, 68, 0.15)';
        };

        tbulkSpeechRecognition.onend = function() {
            isTbulkListening = false;
            if (label) label.textContent = 'إملاء صوتي بالمايك 🎙️';
            if (btn) btn.style.background = 'rgba(239, 68, 68, 0.15)';
        };

        tbulkSpeechRecognition.start();
    } catch(err) {
        console.warn(err);
        alert('تعذر تشغيل الميكروفون. تأكد من منح إذن الميكروفون وجرّب مرة أخرى.');
    }
};

// WhatsApp Group Members Text Cleaner
window.cleanWhatsAppGroupMembersText = function() {
    const textEl = document.getElementById('tbulk-import-text');
    if (!textEl || !textEl.value.trim()) {
        alert('يرجى لصق قائمة أعضاء الجروب المنسوخة من واتساب أولاً في المربع!');
        return;
    }

    let raw = textEl.value;
    raw = raw.replace(/\+20\s?/g, '0');
    raw = raw.replace(/[ \t]+/g, ' ');

    let parts = raw.split(/[,;\n\r]+/).map(p => p.trim()).filter(p => p.length > 0);
    let cleanedLines = [];

    for (let p of parts) {
        let phoneMatch = p.match(/(01[0125][0-9]{8})/);
        if (phoneMatch) {
            let phone = phoneMatch[1];
            let namePart = p.replace(/(01[0125][0-9]{8})/, '').replace(/~|[-–—:|\t]/g, '').trim();
            if (namePart) {
                cleanedLines.push(`${namePart} - ${phone}`);
            } else {
                cleanedLines.push(`طالب - ${phone}`);
            }
        } else if (p.startsWith('~') && cleanedLines.length > 0) {
            let realName = p.replace('~', '').trim();
            let lastIdx = cleanedLines.length - 1;
            if (cleanedLines[lastIdx].startsWith('طالب - ')) {
                cleanedLines[lastIdx] = cleanedLines[lastIdx].replace('طالب - ', realName + ' - ');
            }
        } else if (p.length > 1) {
            cleanedLines.push(p);
        }
    }

    if (cleanedLines.length > 0) {
        textEl.value = cleanedLines.join('\n');
        alert(`✨ تم تنظيف وتنسيق (${cleanedLines.length}) طالب من أعضاء الجروب بنجاح! راجع القائمة واضغط استيراد 🚀`);
    } else {
        alert('لم يتم العثور على أرقام أو أسماء أعضاء في النص المدخل.');
    }
};

// Excel / CSV File Import
window.handleTeacherBulkFile = function(input) {
    if (!input || !input.files || !input.files[0]) return;
    const file = input.files[0];
    const reader = new FileReader();

    reader.onload = function(e) {
        const content = e.target.result;
        const lines = content.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
        let extracted = [];

        lines.forEach(line => {
            if (line.includes('اسم') && line.includes('هاتف')) return;
            let parts = line.split(/[,;\t]/).map(p => p.replace(/"/g, '').trim()).filter(p => p.length > 0);
            if (parts.length >= 2) {
                let name = parts[0];
                let phone = parts.find(p => p.match(/(01[0125][0-9]{8})/)) || parts[1];
                extracted.push(`${name} - ${phone}`);
            } else if (parts.length === 1) {
                extracted.push(parts[0]);
            }
        });

        const textEl = document.getElementById('tbulk-import-text');
        if (textEl && extracted.length > 0) {
            textEl.value = extracted.join('\n');
            window.switchTeacherBulkTab('paste');
            alert(`📊 تم قراءة ملف الكشف بنجاح! تم استخراج (${extracted.length}) سطر. راجع الأسماء واضغط استيراد 🚀`);
        } else {
            alert('تم قراءة الملف ولكن لم يتم العثور على أسطر بيانات صالحة.');
        }
    };

    reader.onerror = function() {
        alert('حدث خطأ أثناء قراءة الملف!');
    };

    reader.readAsText(file, 'utf-8');
    input.value = '';
};

// Camera & AI Roster OCR Scanner
window.handleTeacherBulkCamera = function(input) {
    if (!input || !input.files || !input.files[0]) return;
    const file = input.files[0];
    const statusEl = document.getElementById('tbulk-camera-status');
    if (statusEl) statusEl.style.display = 'block';

    const reader = new FileReader();
    reader.onload = async function(e) {
        const base64Data = e.target.result.split(',')[1];
        const apiKey = (localStorage.getItem('study_gemini_api') || localStorage.getItem('gemini_api_key') || (typeof geminiApiKey !== 'undefined' ? geminiApiKey : '')).trim();

        if (!apiKey) {
            if (statusEl) statusEl.style.display = 'none';
            alert('💡 لاستخدام ميزة مسح الكشف الورقي بالكاميرا، يرجى وضع مفتاح Google Gemini الشخصي في إعدادات المساعد الذكي أولاً، أو استخدام الإملاء الصوتي/رفع ملف.');
            return;
        }

        try {
            const prompt = "أنت مساعد معلم خبير. استخرج من صورة هذا الكشف الورقي أو جدول الحضور أسماء الطلاب وأرقام هواتف أولياء أمورهم إن وجدت. أخرج النتيجة فقط في شكل سطور واضحة، كل طالب في سطر بالصيغة:\nاسم الطالب - رقم الهاتف\nإذا لم يوجد رقم هاتف اكتب الاسم فقط. لا تكتب أي مقدمات أو شروحات إضافية.";
            const payload = {
                contents: [{
                    parts: [
                        { text: prompt },
                        { inline_data: { mime_type: file.type || "image/jpeg", data: base64Data } }
                    ]
                }]
            };

            const ocrModels = ["gemini-3.5-flash", "gemini-3.5-flash-lite"];
            let resp = null;
            for (let m = 0; m < ocrModels.length; m++) {
                const url = `https://generativelanguage.googleapis.com/v1beta/models/${ocrModels[m]}:generateContent?key=${apiKey}`;
                resp = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (resp.status === 429) {
                    console.warn('Gemini OCR 429 rate limit hit. Retrying once...');
                    await new Promise(r => setTimeout(r, 2000));
                    resp = await fetch(url, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });
                }
                if (resp.ok || (resp.status !== 404 && resp.status !== 400)) break;
            }

            if (statusEl) statusEl.style.display = 'none';

            if (resp.ok) {
                const data = await resp.json();
                const resText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
                const textEl = document.getElementById('tbulk-import-text');
                if (textEl && resText.trim()) {
                    textEl.value = resText.trim();
                    window.switchTeacherBulkTab('paste');
                    alert('✨ نجح الذكاء الاصطناعي في قراءة الكشف الورقي واستخراج الأسماء! راجع البيانات واضغط استيراد الآن 🚀');
                } else {
                    alert('تم مسح الصورة ولكن لم يتمكن الذكاء الاصطناعي من قراءة أي أسماء واضحة.');
                }
            } else {
                alert('تعذر الاتصال بخادم الذكاء الاصطناعي، يرجى التأكد من مفتاح الـ API والاتصال بالإنترنت.');
            }
        } catch(err) {
            if (statusEl) statusEl.style.display = 'none';
            console.error(err);
            alert(localizeAiErrorArabic(err));
        }
    };
    reader.readAsDataURL(file);
    input.value = '';
};

// Student Self-Register Modal
window.openStudentSelfRegisterModal = function() {
    const grpSelect = document.getElementById('tself-reg-group');
    if (grpSelect) {
        const groups = getTeacherGroups();
        grpSelect.innerHTML = groups.map(g => `<option value="${g}">${g}</option>`).join('');
    }
    const nameEl = document.getElementById('tself-reg-name');
    const phoneEl = document.getElementById('tself-reg-phone');
    if (nameEl) nameEl.value = '';
    if (phoneEl) phoneEl.value = '';
    closeModal('teacher-bulk-import-modal');
    openModal('student-self-register-modal');
};

window.submitStudentSelfRegister = function() {
    const nameEl = document.getElementById('tself-reg-name');
    const phoneEl = document.getElementById('tself-reg-phone');
    const grpEl = document.getElementById('tself-reg-group');

    const name = nameEl ? nameEl.value.trim() : '';
    const phoneRaw = phoneEl ? phoneEl.value.trim() : '';
    const group = grpEl ? grpEl.value : 'المجموعة العامة';

    if (!isValidRealPersonName(name)) {
        return markFieldInvalidAndFocus(nameEl, 'يرجى كتابة اسم طالب حقيقي ثلاثي (بدون رموز أو أرقام فقط)!');
    }
    const phoneRes = validateEgyptianPhone(phoneRaw, { required: false });
    if (!phoneRes.valid) {
        return markFieldInvalidAndFocus(phoneEl, phoneRes.error);
    }

    let currentList = getTeacherStudents();
    if (phoneRes.normalized && currentList.some(s => validateEgyptianPhone(s.parentPhone).normalized === phoneRes.normalized)) {
        return markFieldInvalidAndFocus(phoneEl, 'رقم الهاتف (' + phoneRes.normalized + ') مسجل بالفعل لطالب آخر!');
    }
    const stage = document.getElementById('tbulk-import-stage')?.value || 'الصف الثالث الثانوي';

    currentList.push({
        id: 'ts_' + Date.now(),
        name: name,
        code: generateNextFreeStudentCode(currentList),
        parentPhone: phoneRes.normalized,
        group: group,
        stage: stage,
        attended: true,
        homework: 'done',
        score: 10,
        note: 'تسجيل ذاتي'
    });

    saveTeacherStudents(currentList);
    renderTeacherGradebook();
    if (typeof logAppActivity === 'function') {
        logAppActivity('teacher', 'students_mgmt', 'تسجيل طالب جديد ذاتياً 🎓',
            `قام الطالب [${name}] بالتسجيل ذاتياً في مجموعة [${group}]`,
            { 'اسم الطالب': name, 'المجموعة': group },
            'fa-solid fa-user-check', '#2ed573');
    }

    alert(`🎉 أهلاً بك يا ${name}! تم تسجيلك بنجاح في كشف الحضور لمجموعة [${group}] ✅`);
    if (nameEl) nameEl.value = '';
    if (phoneEl) phoneEl.value = '';
    closeModal('student-self-register-modal');
};

// Enhanced Bulk Import Student Processor
window.executeBulkImportStudents = function() {
    const textEl = document.getElementById('tbulk-import-text');
    const groupEl = document.getElementById('tbulk-import-group');
    const stageEl = document.getElementById('tbulk-import-stage');
    if (!textEl) return;
    const text = textEl.value.trim();
    if (!text) return markFieldInvalidAndFocus(textEl, 'يرجى كتابة أو لصق قائمة الطلاب أولاً!');

    const group = groupEl ? groupEl.value : 'المجموعة العامة';
    const stage = stageEl ? stageEl.value : 'الصف الثالث الثانوي';
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);

    let currentList = getTeacherStudents();
    const seenPhones = new Set(currentList.map(s => validateEgyptianPhone(s.parentPhone).normalized).filter(Boolean));
    let addedCount = 0;
    let skippedCount = 0;

    lines.forEach((line, index) => {
        let cleanLine = normalizeDigitsToAscii(line).replace(/^\d+[\.\-\)]\s*/, '').trim();
        let phoneMatch = cleanLine.match(/(?:(?:\+?20|0020)\s*)?(0?1[0125][0-9]{8})/);
        let rawExtractedPhone = phoneMatch ? phoneMatch[1] : '';
        if (rawExtractedPhone && !rawExtractedPhone.startsWith('0')) rawExtractedPhone = '0' + rawExtractedPhone;
        let phoneCheck = validateEgyptianPhone(rawExtractedPhone, { required: false });
        let phone = phoneCheck.valid ? phoneCheck.normalized : '';

        let rawName = cleanLine
            .replace(/(?:(?:\+?20|0020)\s*)?0?1[0125][0-9]{8}/g, '')
            .replace(/[-–—,;:|~•\t]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();

        // Reject lines with non-Egyptian invalid tokens or pure garbage symbols ("%%% 123 !!!") without a real name
        const hasRealName = isValidRealPersonName(rawName);
        if (!hasRealName && !phone) {
            skippedCount++;
            return;
        }
        // Even if phone is present, sanitize residual symbol noise from name
        let finalName = hasRealName ? rawName.replace(/^[^\u0621-\u064AA-Za-z]+|[^\u0621-\u064AA-Za-z]+$/g, '').trim() : ('طالب ' + (currentList.length + addedCount + 1));
        if (!isValidRealPersonName(finalName)) {
            skippedCount++;
            return;
        }

        if (phone) {
            if (seenPhones.has(phone)) {
                skippedCount++;
                return;
            }
            seenPhones.add(phone);
        }

        addedCount++;
        currentList.push({
            id: 'ts_' + (Date.now() + index),
            name: finalName,
            code: generateNextFreeStudentCode(currentList),
            parentPhone: phone,
            group: group,
            stage: stage,
            attended: true,
            homework: 'done',
            score: 10,
            note: 'طالب متميز'
        });
    });

    if (addedCount === 0) {
        return markFieldInvalidAndFocus(textEl, 'لم يتم العثور على أي طالب صالح للإضافة! تأكد من كتابة أسماء عربية أو إنجليزية واضحة (وتجنب الرموز أو الأرقام العشوائية).');
    }

    saveTeacherStudents(currentList);
    closeModal('teacher-bulk-import-modal');
    renderTeacherGradebook();
    textEl.value = '';
    if (typeof logAppActivity === 'function') {
        logAppActivity('teacher', 'students_mgmt', 'استيراد سريع لدفعة طلاب 📋',
            'تم استيراد (' + addedCount + ') طالب دفعة واحدة وإضافتهم لمجموعة [' + group + '] في (' + stage + ')',
            { 'العدد': addedCount + ' طالب', 'المجموعة': group, 'المرحلة': stage },
            'fa-solid fa-file-import', '#ffa502');
    }
    const skipNote = skippedCount > 0 ? `\n⚠️ تم تجاهل (${skippedCount}) سطر غير صالح أو مكرر.` : '';
    alert('🎉 تم استيراد (' + addedCount + ') طالب بنجاح وإضافتهم لمجموعة [' + group + '] في (' + stage + ')!' + skipNote);
};

// 11. Export Gradebook to Excel (CSV with UTF-8 BOM for Arabic)
window.exportTeacherGradebookCSV = function() {
    const students = getTeacherStudents();
    if (students.length === 0) return alert('لا يوجد طلاب لتصديرهم في الدفتر!');

    const groupSelect = document.getElementById('teacher-group-select');
    const selectedGroup = groupSelect ? groupSelect.value : 'all';
    const filtered = (selectedGroup === 'all' || !selectedGroup) ? students : students.filter(s => s.group === selectedGroup);

    if (filtered.length === 0) return alert('لا يوجد طلاب في هذه المجموعة لتصديرهم.');

    let csvContent = "\uFEFF"; // UTF-8 BOM so Excel opens Arabic correctly
    csvContent += "اسم الطالب,الكود,المجموعة,رقم ولي الأمر,حالة الحضور,حالة الواجب,درجة التسميع (من 10),ملاحظة المعلم\n";

    filtered.forEach(s => {
        const att = s.attended ? 'حاضر' : 'غائب';
        const hw = s.homework === 'done' ? 'كامل' : (s.homework === 'partial' ? 'ناقص' : 'لم يسلم');
        csvContent += `"${s.name}","${s.code || ''}","${s.group || ''}","${s.parentPhone || ''}","${att}","${hw}","${s.score !== undefined ? s.score : 0}","${(s.note || '').replace(/"/g, '""')}"\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `كشف_درجات_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
};

// 12. Print Gradebook A4 Official Sheet (In-Page @media print — zero popup block, zero overlapping header, zero emoji boxes!)
window.printTeacherGradebook = function() {
    const students = getTeacherStudents();
    if (students.length === 0) return alert('دفتر الدرجات فارغ، لا يوجد بيانات لطباعتها!');

    const groupSelect = document.getElementById('teacher-group-select');
    const selectedGroup = groupSelect ? groupSelect.value : 'all';
    const filtered = (selectedGroup === 'all' || !selectedGroup) ? students : students.filter(s => s.group === selectedGroup);
    if (filtered.length === 0) return alert('لا يوجد طلاب في هذه المجموعة للطباعة.');

    const rawTeacher = localStorage.getItem('study_username') || 'معلم المادة';
    const formalTeacher = formatTeacherHonorificName(rawTeacher, 'معلم المادة');
    const subject = localStorage.getItem('study_specialty') || 'المادة الدراسية';
    const dateInput = document.getElementById('teacher-session-date');
    const sessionDateRaw = dateInput && dateInput.value ? dateInput.value : new Date().toLocaleDateString('ar-EG');
    const sessionDate = formatDisplayDateArabic(sessionDateRaw);
    const groupName = selectedGroup === 'all' ? 'جميع المجموعات' : stripPictographsForPrint(selectedGroup);

    const rowsHtml = filtered.map((s, idx) => `
        <tr style="border-bottom: 1px solid #cbd5e1; text-align: center;">
            <td style="padding: 7px 6px; border: 1px solid #cbd5e1;">${idx + 1}</td>
            <td style="padding: 7px 8px; border: 1px solid #cbd5e1; text-align: right; font-weight: 700; overflow-wrap: anywhere;">${escapeHtml(stripPictographsForPrint(s.name))}</td>
            <td style="padding: 7px 6px; border: 1px solid #cbd5e1; font-family: monospace;">${escapeHtml(s.code || '---')}</td>
            <td style="padding: 7px 6px; border: 1px solid #cbd5e1; font-family: monospace;">${escapeHtml(s.parentPhone || '---')}</td>
            <td style="padding: 7px 6px; border: 1px solid #cbd5e1; font-weight: 700; color: ${s.attended ? '#15803d' : '#b91c1c'};">${s.attended ? 'حاضر' : 'غائب'}</td>
            <td style="padding: 7px 6px; border: 1px solid #cbd5e1;">${s.homework === 'done' ? 'كامل (✓)' : (s.homework === 'partial' ? 'ناقص (!)' : 'لم يسلم (✗)')}</td>
            <td style="padding: 7px 6px; border: 1px solid #cbd5e1; font-weight: 700;">${s.score !== undefined ? escapeHtml(s.score) : '-'}/10</td>
            <td style="padding: 7px 6px; border: 1px solid #cbd5e1; font-size: 0.84rem; text-align: right;">${escapeHtml(stripPictographsForPrint(s.note || ''))}</td>
        </tr>
    `).join('');

    let sheet = document.getElementById('printable-attendance-sheet');
    if (!sheet) {
        sheet = document.createElement('div');
        sheet.id = 'printable-attendance-sheet';
        document.body.appendChild(sheet);
    }

    sheet.innerHTML = `
        <div style="display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 16px; align-items: start; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px;">
            <div style="min-width: 0; text-align: right;">
                <h2 style="margin: 0 0 4px 0; font-size: 1.25rem; color: #0f172a;">كشف حضور وتسميع الحصة</h2>
                <div style="color: #334155; font-size: 0.9rem; line-height: 1.5; overflow-wrap: anywhere;">
                    المادة: <strong>${escapeHtml(subject)}</strong> | المجموعة: <strong>${escapeHtml(groupName)}</strong>
                </div>
            </div>
            <div style="min-width: 0; text-align: left; line-height: 1.55;">
                <div style="font-weight: 800; color: #0f172a; overflow-wrap: anywhere;">${escapeHtml(formalTeacher)}</div>
                <div style="font-size: 0.86rem; color: #475569;">تاريخ الحصة: ${escapeHtml(sessionDate)}</div>
                <div style="font-size: 0.86rem; color: #475569;">عدد الطلاب: ${filtered.length}</div>
            </div>
        </div>
        <table style="width: 100%; border-collapse: collapse; table-layout: auto; font-size: 0.86rem;">
            <thead>
                <tr style="background: #f1f5f9; color: #0f172a;">
                    <th style="width: 36px; padding: 8px 6px; border: 1px solid #94a3b8;">م</th>
                    <th style="padding: 8px; border: 1px solid #94a3b8; text-align: right;">اسم الطالب</th>
                    <th style="padding: 8px 6px; border: 1px solid #94a3b8;">الكود</th>
                    <th style="padding: 8px 6px; border: 1px solid #94a3b8;">هاتف ولي الأمر</th>
                    <th style="padding: 8px 6px; border: 1px solid #94a3b8;">الحضور</th>
                    <th style="padding: 8px 6px; border: 1px solid #94a3b8;">الواجب</th>
                    <th style="padding: 8px 6px; border: 1px solid #94a3b8;">الدرجة</th>
                    <th style="padding: 8px 6px; border: 1px solid #94a3b8; text-align: right;">ملاحظات</th>
                </tr>
            </thead>
            <tbody>
                ${rowsHtml}
            </tbody>
        </table>
        <div style="margin-top: 20px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 16px; font-weight: bold; font-size: 0.88rem; color: #334155;">
            <div>توقيع المعلم: ${escapeHtml(formalTeacher)}</div>
            <div>توقيع المشرف / إدارة السنتر: ...............................</div>
        </div>
    `;

    if (typeof window.openPrintPreviewModal === 'function') {
        window.openPrintPreviewModal({
            title: 'معاينة كشف حضور وتسميع الحصة (A4)',
            meta: 'المجموعة: ' + groupName + ' • عدد الطلاب: ' + filtered.length,
            printClass: 'printing-attendance-sheet',
            html: sheet.innerHTML
        });
        return true;
    }
    if (typeof window.prepareSheetForPrint === 'function') window.prepareSheetForPrint('printing-attendance-sheet');
    window.print();
    return true;
};

// 13. Classroom Quiz Timer (Offline Audio Synth Chime)
let teacherTimerInterval = null;
let teacherTimerSeconds = 300;
let teacherTimerInitial = 300;
let teacherTimerRunning = false;

window.playTimerAlarmBeep = function() {
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
        osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.15); // A5
        gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.8);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.8);
    } catch(e) {}
};

window.openTeacherTimerModal = function() {
    openModal('teacher-timer-modal');
    updateTeacherTimerDisplay();
};

window.setTeacherTimerMinutes = function(mins) {
    if (teacherTimerInterval) clearInterval(teacherTimerInterval);
    teacherTimerRunning = false;
    teacherTimerSeconds = mins * 60;
    teacherTimerInitial = mins * 60;
    updateTeacherTimerDisplay();
    const btn = document.getElementById('ttimer-start-btn');
    if (btn) btn.innerHTML = '<i class="fa-solid fa-play"></i> بدء الوقت';
};

window.toggleTeacherTimer = function() {
    const btn = document.getElementById('ttimer-start-btn');
    if (teacherTimerRunning) {
        clearInterval(teacherTimerInterval);
        teacherTimerRunning = false;
        if (btn) btn.innerHTML = '<i class="fa-solid fa-play"></i> استئناف';
    } else {
        teacherTimerRunning = true;
        if (btn) btn.innerHTML = '<i class="fa-solid fa-pause"></i> إيقاف مؤقت';
        teacherTimerInterval = setInterval(() => {
            if (teacherTimerSeconds > 0) {
                teacherTimerSeconds--;
                updateTeacherTimerDisplay();
            } else {
                clearInterval(teacherTimerInterval);
                teacherTimerRunning = false;
                playTimerAlarmBeep();
                if (btn) btn.innerHTML = '<i class="fa-solid fa-rotate-left"></i> إعادة';
                alert('⏰ انتهى وقت الاختبار / الكويز!');
            }
        }, 1000);
    }
};

window.resetTeacherTimer = function() {
    if (teacherTimerInterval) clearInterval(teacherTimerInterval);
    teacherTimerRunning = false;
    teacherTimerSeconds = teacherTimerInitial;
    updateTeacherTimerDisplay();
    const btn = document.getElementById('ttimer-start-btn');
    if (btn) btn.innerHTML = '<i class="fa-solid fa-play"></i> بدء الوقت';
};

window.updateTeacherTimerDisplay = function() {
    const disp = document.getElementById('ttimer-digits');
    if (!disp) return;
    const m = Math.floor(teacherTimerSeconds / 60);
    const s = teacherTimerSeconds % 60;
    disp.innerText = (m < 10 ? '0' + m : m) + ':' + (s < 10 ? '0' + s : s);
};

// 14. Digital Certificate of Excellence Maker
window.openStudentCertificate = function(studentId) {
    let list = getTeacherStudents();
    let student = list.find(x => x.id === studentId);
    if (!student) return;

    const teacherName = localStorage.getItem('study_username') || 'معلم المادة';
    const subject = localStorage.getItem('study_specialty') || 'المادة الدراسية';
    const date = new Date().toLocaleDateString('ar-EG');

    const certStudentName = document.getElementById('cert-student-name');
    const certSubject = document.getElementById('cert-subject');
    const certTeacher = document.getElementById('cert-teacher');
    const certDate = document.getElementById('cert-date');
    const certScore = document.getElementById('cert-score');

    if (certStudentName) certStudentName.innerText = student.name;
    if (certSubject) certSubject.innerText = subject;
    if (certTeacher) certTeacher.innerText = formatTeacherHonorificName(teacherName);
    if (certDate) certDate.innerText = date;
    if (certScore) certScore.innerText = (student.score !== undefined ? student.score : 10) + ' / 10';

    window._currentCertStudent = student;
    openModal('teacher-certificate-modal');
};

window.printStudentCertificate = function() {
    const cert = document.getElementById('printable-certificate-box');
    if (cert && typeof window.openPrintPreviewModal === 'function') {
        window.openPrintPreviewModal({
            title: 'معاينة شهادة التقدير والتفوق (A4)',
            meta: 'راجع بيانات الطالب والتوقيع قبل الطباعة أو الحفظ PDF',
            printClass: 'printing-cert-sheet',
            html: cert.outerHTML
        });
        return true;
    }
    if (typeof window.prepareSheetForPrint === 'function') window.prepareSheetForPrint('printing-cert-sheet');
    window.print();
};

window.shareStudentCertificateWhatsApp = function() {
    const student = window._currentCertStudent;
    if (!student) return;
    const teacherName = localStorage.getItem('study_username') || 'معلم المادة';
    const subject = localStorage.getItem('study_specialty') || 'المادة الدراسية';
    let phone = (student.parentPhone || '').replace(/[^0-9]/g, '');
    if (phone.startsWith('01')) phone = '2' + phone;

    const msg = encodeURIComponent(
        "🌟 شهادة تفوق وتقدير لولي أمر الطالب البطل / " + student.name + " 👑\n\n" +
        "يسر الأستاذ: " + teacherName + " (مدرس " + subject + ")\n" +
        "أن يتقدم بخالص التهنئة والتقدير للطالب لتفوقه الباهر وحصوله على الدرجة النهائية وتألقه بالحصة! 🌟\n\n" +
        "نسأل الله له دوام التوفيق والوصول لأعلى كليات القمة بإذن الله 🎓🚀"
    );
    const url = phone ? ("https://api.whatsapp.com/send?phone=" + phone + "&text=" + msg) : ("https://api.whatsapp.com/send?text=" + msg);
    if (typeof logAppActivity === 'function') {
        logAppActivity('teacher', 'certificates', 'إصدار ومشاركة شهادة تفوق رقمية 🌟',
            'تم إصدار ومشاركة شهادة تفوق للطالب (' + student.name + ') بدرجة [' + (student.score !== undefined ? student.score : 10) + ' / 10]',
            { 'اسم الطالب': student.name, 'الدرجة': (student.score !== undefined ? student.score : 10) + ' / 10' },
            'fa-solid fa-award', '#fbbf24');
    }
    window.open(url, "_blank");
};

// 15. Modal for Adding Single Student
window.openAddStudentModal = function() {
    updateTeacherGroupDropdowns();
    openModal('teacher-add-student-modal');
};

window.saveNewTeacherStudent = function() {
    const nameInput = document.getElementById('tnew-student-name');
    const phoneInput = document.getElementById('tnew-parent-phone');
    const codeInput = document.getElementById('tnew-student-code');
    const groupInput = document.getElementById('tnew-student-group');
    const stageInput = document.getElementById('tnew-student-stage');

    const name = nameInput ? nameInput.value.trim() : '';
    const phoneRaw = phoneInput ? phoneInput.value.trim() : '';
    const rawCodeInput = codeInput ? codeInput.value.trim() : '';
    const group = groupInput ? groupInput.value : 'المجموعة العامة';
    const stage = stageInput ? stageInput.value : 'الصف الثالث الثانوي';

    if (!isValidRealPersonName(name)) {
        return markFieldInvalidAndFocus(nameInput, 'يرجى كتابة اسم طالب حقيقي أولاً (حرفان على الأقل دون رموز فقط)!');
    }
    const phoneCheck = validateEgyptianPhone(phoneRaw, { required: true });
    if (!phoneCheck.valid) {
        return markFieldInvalidAndFocus(phoneInput, phoneCheck.error);
    }

    let list = getTeacherStudents();

    const dupPhone = list.find(s => validateEgyptianPhone(s.parentPhone).normalized === phoneCheck.normalized);
    if (dupPhone) {
        return markFieldInvalidAndFocus(phoneInput, 'رقم هاتف ولي الأمر (' + phoneCheck.normalized + ') مسجل بالفعل لطالب آخر (' + dupPhone.name + ')!');
    }

    let code = rawCodeInput;
    if (code) {
        const normCode = code.replace(/^#+/, '').trim().toUpperCase();
        if (!normCode) {
            return markFieldInvalidAndFocus(codeInput, 'كود الطالب المدخل غير صالح!');
        }
        if (!code.startsWith('#') && /^\d+$/.test(normCode)) code = '#' + normCode;
        const dupCode = list.find(s => String(s.code || '').replace(/^#+/, '').trim().toUpperCase() === normCode);
        if (dupCode) {
            return markFieldInvalidAndFocus(codeInput, 'كود الطالب (' + code + ') مكرر ومسجل بالفعل للطالب (' + dupCode.name + ')! اختر كوداً آخر.');
        }
    } else {
        code = generateNextFreeStudentCode(list);
    }

    list.push({
        id: 'ts_' + Date.now(),
        name: name,
        code: code,
        parentPhone: phoneCheck.normalized,
        group: group,
        stage: stage,
        attended: true,
        homework: 'done',
        score: 10,
        note: 'طالب متميز'
    });

    saveTeacherStudents(list);
    closeModal('teacher-add-student-modal');
    renderTeacherGradebook();
    if (typeof logAppActivity === 'function') {
        logAppActivity('teacher', 'students_mgmt', 'إضافة طالب جديد للدفتر 👤',
            'تمت إضافة الطالب (' + name + ') - مجموعة: [' + group + '] في (' + stage + ')',
            { 'اسم الطالب': name, 'المجموعة': group, 'المرحلة': stage },
            'fa-solid fa-user-plus', '#2ed573');
    }
    alert('تمت إضافة الطالب (' + name + ') إلى دفترك بنجاح! 💾');

    if (nameInput) nameInput.value = '';
    if (phoneInput) phoneInput.value = '';
    if (codeInput) codeInput.value = '';
};

// 11. Modal for Editing Teacher Profile & Subject
window.openEditTeacherProfileModal = function() {
    const nameEl = document.getElementById('tedit-name');
    const specEl = document.getElementById('tedit-specialty');
    const stageEl = document.getElementById('tedit-stage');
    const centersEl = document.getElementById('tedit-centers');

    if (nameEl) nameEl.value = localStorage.getItem('study_username') || '';
    if (specEl) specEl.value = localStorage.getItem('study_specialty') || '';
    if (stageEl) stageEl.value = localStorage.getItem('study_stage') || '';
    if (centersEl) centersEl.value = localStorage.getItem('study_teacher_centers') || '';

    openModal('edit-teacher-profile-modal');
};

window.saveTeacherProfileEdits = function() {
    const nameEl = document.getElementById('tedit-name');
    const specEl = document.getElementById('tedit-specialty');
    const stageEl = document.getElementById('tedit-stage');
    const centersEl = document.getElementById('tedit-centers');

    const rawNewName = nameEl ? nameEl.value.trim() : '';
    const newName = stripTeacherHonorific(rawNewName);
    const newSpec = specEl ? specEl.value.trim() : '';
    const newStage = stageEl ? stageEl.value.trim() : '';
    const newCenters = centersEl ? centersEl.value.trim() : '';

    if (!isValidRealPersonName(newName)) return markFieldInvalidAndFocus(nameEl, 'يرجى كتابة اسم معلم صالح!');
    if (!newSpec) return markFieldInvalidAndFocus(specEl, 'يرجى كتابة المادة / التخصص!');

    localStorage.setItem('study_username', newName);
    localStorage.setItem('study_specialty', newSpec);
    if (newStage) localStorage.setItem('study_stage', newStage);
    if (newCenters) localStorage.setItem('study_teacher_centers', newCenters);

    closeModal('edit-teacher-profile-modal');
    window.initRoleInterface();
    alert('تم تحديث بيانات المعلم بنجاح! 💾');
};

// Share Teacher Digital Profile
window.shareTeacherProfileWhatsApp = function() {
    const teacherName = localStorage.getItem('study_username') || 'أستاذ المادة';
    const subject = localStorage.getItem('study_specialty') || 'المادة الدراسية';
    const code = localStorage.getItem('study_teacher_code') || 'T-2026';
    const appUrl = window.location.origin + window.location.pathname.replace(/\/[^/]*$/, '') + '/';

    const text = encodeURIComponent(
        "🌟 بطاقة المعلم الرقمية - " + formatTeacherHonorificName(teacherName) + "\n" +
        "📚 خبير مادة: " + subject + "\n\n" +
        "أهلاً بجميع أولياء الأمور والطلاب! يمكنكم الآن متابعة الحصص وحجز المجموعات وتلقي الامتحانات الأسبوعية عبر منصتنا الذكية.\n\n" +
        "📲 رابط الانضمام لمنصة المعلم:\n" + appUrl + "\n" +
        "🔑 كود الانضمام: [ " + code + " ]\n\n" +
        "للحجز والاستفسار يرجى التواصل معنا مباشرة."
    );
    window.open("https://api.whatsapp.com/send?text=" + text, "_blank");
};

// 🌟 12. Weekly Hall of Fame (لوحة شرف الأسبوع التلقائية)
window.openTeacherHallOfFame = function() {
    let groupSelect = document.getElementById('teacher-group-select');
    let selectedGroup = groupSelect ? groupSelect.value : 'all';
    let groupName = groupSelect && groupSelect.selectedIndex >= 0 ? groupSelect.options[groupSelect.selectedIndex].text : 'جميع المجموعات';

    let list = getTeacherStudents();
    let filtered = (selectedGroup === 'all') ? list : list.filter(s => s.group === selectedGroup);

    if (filtered.length === 0) {
        return alert('لا يوجد طلاب مسجلون في هذه المجموعة حالياً لعرض لوحة الشرف!\nأضف طلاب أولاً أو استخدم الاستيراد السريع 📋');
    }

    const subTitle = document.getElementById('hall-of-fame-subtitle');
    if (subTitle) subTitle.innerText = `أوائل (${groupName}) الأكثر تميزاً والتزاماً بالواجب والتسميع`;

    // Sort students: Score desc, Homework done, Attended
    let sorted = [...filtered].sort((a, b) => {
        let scA = a.score !== undefined ? a.score : (a.attended ? 10 : 0);
        let scB = b.score !== undefined ? b.score : (b.attended ? 10 : 0);
        if (scB !== scA) return scB - scA;
        if (a.homework === 'done' && b.homework !== 'done') return -1;
        if (b.homework === 'done' && a.homework !== 'done') return 1;
        return 0;
    });

    let topStudents = sorted.slice(0, 5);
    window.currentHallOfFameList = topStudents;
    window.currentHallOfFameGroup = groupName;

    const medals = [
        { title: 'المركز الأول 🥇', badgeBg: 'linear-gradient(135deg, #ffd700, #ffae19)', color: '#000' },
        { title: 'المركز الثاني 🥈', badgeBg: 'linear-gradient(135deg, #e2e8f0, #94a3b8)', color: '#000' },
        { title: 'المركز الثالث 🥉', badgeBg: 'linear-gradient(135deg, #d97706, #b45309)', color: '#fff' },
        { title: 'المركز الرابع ⭐', badgeBg: 'rgba(255,255,255,0.1)', color: '#ffa502' },
        { title: 'المركز الخامس ⭐', badgeBg: 'rgba(255,255,255,0.08)', color: '#00e5ff' }
    ];

    const container = document.getElementById('hall-of-fame-list');
    if (container) {
        container.innerHTML = topStudents.map((st, i) => {
            const m = medals[i] || medals[4];
            const score = st.score !== undefined ? st.score : (st.attended ? 10 : 0);
            return `
            <div style="background: rgba(255,255,255,0.04); border: 1.5px solid ${i === 0 ? '#ffd700' : 'rgba(255,255,255,0.15)'}; border-radius: 14px; padding: 12px 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px;">
                <div style="display: flex; align-items: center; gap: 12px;">
                    <div style="background: ${m.badgeBg}; color: ${m.color}; width: 38px; height: 38px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 1.1rem; flex-shrink: 0;">
                        ${i + 1}
                    </div>
                    <div>
                        <strong style="color: #fff; font-size: 1.05rem; display: block;">${escapeHtml(st.name)}</strong>
                        <span style="color: var(--text-muted); font-size: 0.8rem;">${escapeHtml(m.title)} • كود: ${escapeHtml(st.code || '---')}</span>
                    </div>
                </div>
                <div style="text-align: left;">
                    <span style="background: rgba(46, 213, 115, 0.15); color: #2ed573; border: 1px solid rgba(46, 213, 115, 0.3); padding: 4px 10px; border-radius: 8px; font-weight: 800; font-size: 0.88rem;">
                        ${score} / 10 🌟
                    </span>
                    <div style="font-size: 0.75rem; color: #ffa502; margin-top: 3px;">
                        ${st.homework === 'done' ? 'واجب كامل ✅' : 'واجب ممتاز'}
                    </div>
                </div>
            </div>
            `;
        }).join('');
    }

    if (typeof logAppActivity === 'function') {
        logAppActivity('teacher', 'hall_of_fame', 'عرض وتكريم أوائل لوحة شرف الأسبوع 🏆',
            'تم استخراج وتكريم أوائل (' + groupName + ') لعرض لوحة شرف المتفوقين الأسبوعية',
            { 'المجموعة': groupName, 'عدد المكرمين': topStudents.length + ' طلاب' },
            'fa-solid fa-trophy', '#ffd700');
    }
    openModal('teacher-hall-of-fame-modal');
};

window.copyHallOfFamePost = function() {
    let topStudents = window.currentHallOfFameList || [];
    let groupName = window.currentHallOfFameGroup || 'مجموعتنا المتميزة';
    if (topStudents.length === 0) return;

    const teacherName = localStorage.getItem('study_username') || 'أستاذ المادة';
    const subject = localStorage.getItem('study_specialty') || 'المادة الدراسية';

    const medals = ['🥇 المركز الأول', '🥈 المركز الثاني', '🥉 المركز الثالث', '⭐ المركز الرابع', '⭐ المركز الخامس'];
    let post = `🌟🏆 لوحة شرف فرسان وفراشات التميز الأسبوعية 🏆🌟\n` +
        `👨‍🏫 إعداد ${formatTeacherHonorificName(teacherName)} (مادة ${subject})\n` +
        `📚 ${groupName}\n\n` +
        `يسعدني ويشرفني أن أتقدم بخالص التهنئة والتبريكات لأبنائي وبناتي الحاصلين على أعلى الدرجات والالتزام التام بالواجب والتسميع هذا الأسبوع:\n\n`;

    topStudents.forEach((st, idx) => {
        const sc = st.score !== undefined ? st.score : (st.attended ? 10 : 0);
        post += `${medals[idx] || '⭐'}: الطالب المتميز / ${st.name} 👏 (درجة التسميع: ${sc} من 10)\n`;
    });

    post += `\n✨ فخور بكم جميعاً ونسأل الله أن يديم عليكم التوفيق والتألق والوصول لأعلى كليات القمة!\n` +
        `${formatTeacherHonorificName(teacherName)} 🌟\n#لوحة_الشرف #أوائل_الحصة #تطبيق_المذاكرة_المتكامل`;

    navigator.clipboard.writeText(post).then(() => {
        alert('تم نسخ بوست لوحة الشرف بنجاح! 📋✨\nيمكنك الآن لصقه على جروب الواتساب أو صفحتك الشخصية بضغطة زر واحدة.');
    }).catch(() => {
        alert('بوست لوحة الشرف:\n\n' + post);
    });
};

window.printHallOfFameSheet = function() {
    let topStudents = window.currentHallOfFameList || [];
    let groupName = window.currentHallOfFameGroup || 'المجموعة الدراسية';
    const teacherName = localStorage.getItem('study_username') || 'أستاذ المادة';
    const subject = localStorage.getItem('study_specialty') || 'المادة الدراسية';
    const medals = ['🥇 المركز الأول', '🥈 المركز الثاني', '🥉 المركز الثالث', '⭐ المركز الرابع', '⭐ المركز الخامس'];

    let rowsHtml = topStudents.map((st, i) => {
        const sc = st.score !== undefined ? st.score : (st.attended ? 10 : 0);
        return `
        <tr style="border-bottom: 2px solid #e2e8f0; font-size: 1.15rem; height: 50px;">
            <td style="padding: 10px; font-weight: 900; text-align: center; color: #b45309;">${medals[i] || '⭐'}</td>
            <td style="padding: 10px; font-weight: 800; font-size: 1.25rem;">${escapeHtml(st.name)}</td>
            <td style="padding: 10px; text-align: center; font-weight: 700; color: #15803d;">${Number(sc) || 0} / 10 🌟</td>
            <td style="padding: 10px; text-align: center; color: #334155;">التزام كامل وتفوق</td>
        </tr>
        `;
    }).join('');

    if (typeof logAppActivity === 'function') {
        logAppActivity('teacher', 'schedule', 'طباعة جدول الحصص الأسبوعي A4 🖨️',
            'تم إنشاء وطباعة كشف جدول المواعيد والسناتر الأسبوعي الرسمي A4',
            {},
            'fa-solid fa-print', '#cbd5e1');
    }
    let printWin = window.open('', '_blank');
    if (!printWin) return alert('يرجى السماح بالنوافذ المنبثقة للطباعة');

    printWin.document.write(`
        <!DOCTYPE html>
        <html dir="rtl" lang="ar">
        <head>
            <meta charset="UTF-8">
            <title>لوحة شرف أوائل الحصة - ${escapeHtml(formatTeacherHonorificName(teacherName))}</title>
            <style>
                @page { size: A4 portrait; margin: 15mm; }
                body { font-family: 'Tajawal', Arial, sans-serif; margin: 0; padding: 25px; color: #0f172a; direction: rtl; }
                .hall-border { border: 4px double #d97706; padding: 30px; border-radius: 18px; box-shadow: inset 0 0 15px rgba(217, 119, 6, 0.15); }
                .header { text-align: center; border-bottom: 3px solid #d97706; padding-bottom: 20px; margin-bottom: 25px; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th { background: #fef3c7; color: #92400e; padding: 12px; font-size: 1.1rem; border-bottom: 2px solid #d97706; }
            </style>
        </head>
        <body>
            <div class="hall-border">
                <div class="header">
                    <div style="font-size: 2rem; font-weight: 900; color: #b45309;">لوحة شرف المتفوقين الأسبوعية</div>
                    <div style="font-size: 1.3rem; margin-top: 8px; color: #1e293b;">مادة ${escapeHtml(subject)} • ${escapeHtml(stripPictographsForPrint(groupName))}</div>
                    <div style="font-size: 1.1rem; margin-top: 5px; color: #64748b;">إعداد: ${escapeHtml(formatTeacherHonorificName(teacherName))}</div>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th style="width: 25%;">الترتيب</th>
                            <th style="width: 45%;">اسم الطالب</th>
                            <th style="width: 15%;">الدرجة</th>
                            <th style="width: 15%;">التقييم</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                </table>
                <div style="margin-top: 40px; display: flex; justify-content: space-between; align-items: center; font-weight: bold; font-size: 1.1rem;">
                    <div>ختم وتوقيع المعلم: ${escapeHtml(formatTeacherHonorificName(teacherName))}</div>
                    <div>تاريخ الإصدار: ${new Date().toLocaleDateString('ar-EG')}</div>
                </div>
            </div>
            <script>window.onload = function() { window.print(); }<\/script>
        </body>
        </html>
    `);
    printWin.document.close();
};

// 🌟 13. Upcoming Session Reminder (تذكير موعد الحصة القادمة)
window.openSessionReminderModal = function() {
    let groupSelect = document.getElementById('teacher-group-select');
    let groupName = groupSelect && groupSelect.selectedIndex >= 0 ? groupSelect.options[groupSelect.selectedIndex].text : 'جميع المجموعات';
    if (groupName.includes('جميع المجموعات')) groupName = 'مجموعة الصف الثالث الثانوي';

    const centers = localStorage.getItem('study_teacher_centers') || 'السنتر التعليمي';
    
    const grpInput = document.getElementById('reminder-group-name');
    const timeInput = document.getElementById('reminder-session-time');
    const locInput = document.getElementById('reminder-location');
    const taskInput = document.getElementById('reminder-tasks');

    if (grpInput) grpInput.value = groupName;
    if (timeInput) timeInput.value = 'غداً في موعدنا المحدد تماماً';
    if (locInput) locInput.value = centers;
    if (taskInput) taskInput.value = 'إحضار شيت الواجب، ملزمة الشرح، والاستعداد لكويز الحصة 🎯';

    const updatePreview = () => {
        const tName = localStorage.getItem('study_username') || 'أستاذ المادة';
        const tSpec = localStorage.getItem('study_specialty') || 'المادة';
        const g = grpInput ? grpInput.value.trim() : groupName;
        const tm = timeInput ? timeInput.value.trim() : '';
        const lc = locInput ? locInput.value.trim() : '';
        const tk = taskInput ? taskInput.value.trim() : '';

        const msg = `📢⏰ تذكير هام بموعد حصتنا القادمة ⏰📢\n` +
            `👨‍🏫 مادة: ${tSpec} - ${formatTeacherHonorificName(tName)}\n` +
            `👥 مجموعة: ${g}\n\n` +
            `⏰ الموعد: ${tm}\n` +
            `📍 المكان: ${lc}\n\n` +
            `📝 المطلوب تجهيزه للحصة:\n${tk}\n\n` +
            `⚠️ تنبيه: الحضور بالموعد تماماً لمنع التأخير، والالتزام بالواجب شرط أساسي لدخول الحصة.\n` +
            `بالتوفيق لجميع أبطالنا 🌟`;

        const prevEl = document.getElementById('reminder-preview-text');
        if (prevEl) prevEl.value = msg;
    };

    if (grpInput) grpInput.oninput = updatePreview;
    if (timeInput) timeInput.oninput = updatePreview;
    if (locInput) locInput.oninput = updatePreview;
    if (taskInput) taskInput.oninput = updatePreview;

    updatePreview();
    openModal('teacher-session-reminder-modal');
};

window.shareSessionReminderWhatsApp = function() {
    if (typeof logAppActivity === 'function') {
        logAppActivity('teacher', 'whatsapp', 'إرسال تذكير بموعد الحصة والواجبات 📢',
            'تم إرسال تذكير بموعد الحصة القادمة والمطلوب تجهيزه لجروب الطلاب',
            {},
            'fa-brands fa-whatsapp', '#25d366');
    }
    const prevEl = document.getElementById('reminder-preview-text');
    const msg = prevEl ? prevEl.value : '';
    if (!msg) return;

    navigator.clipboard.writeText(msg).then(() => {
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
    }).catch(() => {
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
    });
};

// 🌟 14. Teacher Schedule & Weekly Sessions Management
const TEACHER_DAYS_OF_WEEK = ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

function getTodayArabicDay() {
    const days = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    return days[new Date().getDay()];
}

window.getTeacherSchedule = function() {
    try {
        const raw = localStorage.getItem('study_teacher_schedule');
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                const cleaned = parsed.filter(s => !(
                    s && (
                        (s.id === 'sch_1' && s.center === 'سنتر النور - قاعة 1') ||
                        (s.id === 'sch_2' && s.center === 'سنتر الأوائل - قاعة 3') ||
                        (s.id === 'sch_3' && s.center === 'سنتر النور - قاعة 1') ||
                        (s.id === 'sch_4' && s.center === 'أونلاين عبر المنصة')
                    )
                ));
                if (cleaned.length !== parsed.length) {
                    localStorage.setItem('study_teacher_schedule', JSON.stringify(cleaned));
                }
                return cleaned;
            }
        }
    } catch(e) {}
    return [];
};

window.saveTeacherSchedule = function(list) {
    localStorage.setItem('study_teacher_schedule', JSON.stringify(list));
    if (typeof renderTeacherSchedule === 'function') renderTeacherSchedule();
    if (typeof updateTodayTeacherScheduleWidget === 'function') updateTodayTeacherScheduleWidget();
};

window.updateTodayTeacherScheduleWidget = function() {
    const listEl = document.getElementById('today-teacher-sessions-list');
    const titleEl = document.getElementById('today-teacher-schedule-title');
    const subEl = document.getElementById('today-teacher-schedule-sub');
    if (!listEl) return;

    const todayDay = getTodayArabicDay();
    if (titleEl) titleEl.innerHTML = `حصص اليوم (${todayDay}) 📍`;

    const allSessions = getTeacherSchedule();
    const todaySessions = allSessions.filter(s => s.day === todayDay);

    if (subEl) {
        subEl.innerText = todaySessions.length > 0
            ? `لديك اليوم (${todaySessions.length}) حصص مجدولة بمواعيدها ومقراتها`
            : `لا توجد حصص مجدولة اليوم (${todayDay}) 🎉 • يوم راحة أو تحضير`;
    }

    if (todaySessions.length === 0) {
        listEl.innerHTML = `
            <div style="background: rgba(255,255,255,0.04); border: 1px dashed rgba(255,255,255,0.15); border-radius: 12px; padding: 14px; text-align: center; color: var(--text-muted); font-size: 0.88rem;">
                <i class="fa-solid fa-mug-hot" style="color: #fbbf24; font-size: 1.2rem; margin-left: 6px;"></i>
                لا توجد حصص مجدولة اليوم. اضغط على زر <strong>(عرض وتعديل جدول الأسبوع)</strong> بالجانب لمعاينة أو إضافة مواعيد.
            </div>
        `;
        return;
    }

    listEl.innerHTML = todaySessions.map(s => {
        const safeStageJs = escapeHtml(String(s.stage || '').replace(/['"\\<>]/g, ''));
        return `
        <div style="background: rgba(0,0,0,0.25); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 12px; padding: 10px 14px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
            <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                <span style="background: linear-gradient(135deg, #ffa502, #f59e0b); color: #020d1a; font-weight: 900; font-size: 0.76rem; padding: 3px 8px; border-radius: 6px;">
                    ${escapeHtml(s.stage)}
                </span>
                <span style="color: #fff; font-weight: 700; font-size: 0.92rem;">
                    <i class="fa-solid fa-location-dot" style="color: #00e5ff; margin-left: 4px;"></i>${escapeHtml(s.center || 'المقر المحدد')}
                </span>
                <span style="color: #fbbf24; font-size: 0.84rem; font-family: monospace;">
                    <i class="fa-regular fa-clock" style="margin-left: 3px;"></i>${escapeHtml(s.startTime)} - ${escapeHtml(s.endTime)}
                </span>
            </div>
            <button onclick="goToGradebookForStage('${safeStageJs}')" class="btn" style="background: rgba(46, 213, 115, 0.2); color: #2ed573; border: 1px solid #2ed573; font-size: 0.8rem; font-weight: 800; padding: 4px 10px; border-radius: 8px; cursor: pointer;">
                <i class="fa-solid fa-clipboard-check"></i> تحضير الحصة 📲
            </button>
        </div>
    `;
    }).join('');
};

window.goToGradebookForStage = function(stageName) {
    switchTeacherTab('attendance');
    const stageSelect = document.getElementById('teacher-stage-select');
    if (stageSelect && stageName) {
        stageSelect.value = stageName;
        renderTeacherGradebook();
    }
};

window.renderTeacherSchedule = function() {
    const gridEl = document.getElementById('teacher-schedule-days-grid');
    if (!gridEl) return;

    const todayDay = getTodayArabicDay();
    const allSessions = getTeacherSchedule();

    gridEl.innerHTML = TEACHER_DAYS_OF_WEEK.map(day => {
        const isToday = (day === todayDay);
        const daySessions = allSessions.filter(s => s.day === day);

        return `
            <div style="background: ${isToday ? 'linear-gradient(145deg, rgba(245, 158, 11, 0.12), rgba(15, 23, 42, 0.7))' : 'rgba(255,255,255,0.03)'}; border: 1.5px solid ${isToday ? '#ffa502' : 'rgba(255,255,255,0.1)'}; border-radius: 14px; padding: 14px; display: flex; flex-direction: column; gap: 10px; transition: transform 0.2s, border-color 0.2s;">
                <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 8px;">
                    <div style="display: flex; align-items: center; gap: 6px;">
                        <span style="font-weight: 900; font-size: 1.05rem; color: ${isToday ? '#fbbf24' : '#fff'};">
                            ${day}
                        </span>
                        ${isToday ? `<span style="background: #ffa502; color: #020d1a; font-size: 0.78rem; font-weight: 900; padding: 2px 7px; border-radius: 12px; box-shadow: 0 0 10px rgba(245, 158, 11, 0.5);">اليوم 📍</span>` : ''}
                    </div>
                    <span style="font-size: 0.78rem; color: var(--text-muted);">
                        ${daySessions.length} ${daySessions.length === 1 ? 'حصة' : 'حصص'}
                    </span>
                </div>

                <div style="display: flex; flex-direction: column; gap: 8px; min-height: 80px;">
                    ${daySessions.length === 0 ? `
                        <div style="text-align: center; color: var(--text-muted); font-size: 0.8rem; margin: auto 0; padding: 15px 0;">
                            لا توجد حصص في هذا اليوم
                        </div>
                    ` : daySessions.map(s => {
                        const safeSchId = String(s.id || '').replace(/[^a-zA-Z0-9_.-]/g, '');
                        const safeStageJs = escapeHtml(String(s.stage || '').replace(/['"\\<>]/g, ''));
                        return `
                        <div style="background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; padding: 8px 10px; display: flex; flex-direction: column; gap: 4px;">
                            <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 6px;">
                                <span style="background: rgba(0, 229, 255, 0.15); color: #00e5ff; border: 1px solid rgba(0, 229, 255, 0.3); font-size: 0.78rem; font-weight: 800; padding: 2px 6px; border-radius: 5px;">
                                    ${escapeHtml(s.stage)}
                                </span>
                                <button type="button" onclick="deleteScheduleSession('${safeSchId}')" class="btn" style="background: none; border: none; color: #ef4444; font-size: 0.78rem; cursor: pointer; padding: 0 4px;" title="حذف هذه الحصة">
                                    <i class="fa-solid fa-trash-can"></i>
                                </button>
                            </div>
                            <div style="color: #fff; font-size: 0.86rem; font-weight: 700;">
                                <i class="fa-solid fa-map-pin" style="color: #ffa502; font-size: 0.8rem; margin-left: 4px;"></i>${escapeHtml(s.center || 'المقر')}
                            </div>
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 4px;">
                                <span style="color: #fbbf24; font-size: 0.78rem; font-family: monospace;">
                                    ⏰ ${escapeHtml(s.startTime)} - ${escapeHtml(s.endTime)}
                                </span>
                                <button type="button" onclick="goToGradebookForStage('${safeStageJs}')" class="btn" style="background: rgba(46, 213, 115, 0.18); color: #2ed573; border: 1px solid rgba(46, 213, 115, 0.4); font-size: 0.78rem; font-weight: 800; padding: 2px 7px; border-radius: 6px; cursor: pointer;">
                                    دفتر الحضور 📲
                                </button>
                            </div>
                        </div>
                    `;
                    }).join('')}
                </div>

                <button onclick="openAddScheduleModal('${day}')" class="btn" style="width: 100%; margin-top: auto; background: rgba(255,255,255,0.05); color: #cbd5e1; border: 1px dashed rgba(255,255,255,0.2); font-size: 0.78rem; padding: 6px; border-radius: 8px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 5px;">
                    <i class="fa-solid fa-plus"></i> إضافة حصة لـ ${day}
                </button>
            </div>
        `;
    }).join('');
};

function formatTimeInputToArabic(timeVal, fallbackText) {
    const val = (timeVal || '').trim();
    if (!val) return fallbackText;
    const match = val.match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return val;
    const h24 = parseInt(match[1], 10);
    const mins = match[2];
    const period = h24 >= 12 ? 'م' : 'ص';
    const h12 = h24 % 12 || 12;
    return `${h12}:${mins} ${period}`;
}

window.openAddScheduleModal = function(defaultDay) {
    const daySelect = document.getElementById('tsched-day');
    if (daySelect && defaultDay) {
        daySelect.value = defaultDay;
    }
    const stageSelect = document.getElementById('tsched-stage');
    if (stageSelect && !stageSelect.dataset.userChanged && typeof window.getTeacherFirstMappedStage === 'function') {
        const mapped = window.getTeacherFirstMappedStage();
        if (mapped && Array.from(stageSelect.options || []).some(o => o.value === mapped)) {
            stageSelect.value = mapped;
        }
    }
    const startEl = document.getElementById('tsched-start-time');
    const endEl = document.getElementById('tsched-end-time');
    if (startEl && !startEl.value) startEl.value = '17:00';
    if (endEl && !endEl.value) endEl.value = '19:00';
    const centerInput = document.getElementById('tsched-center');
    if (centerInput && !centerInput.value) {
        centerInput.value = localStorage.getItem('study_teacher_centers') || '';
    }
    openModal('teacher-add-schedule-modal');
};

window.saveNewScheduleSession = function() {
    const day = document.getElementById('tsched-day')?.value || 'السبت';
    const fallbackStage = (typeof window.getTeacherFirstMappedStage === 'function' ? window.getTeacherFirstMappedStage() : null) || 'الصف الأول الإعدادي';
    const stage = document.getElementById('tsched-stage')?.value || fallbackStage;
    const centerEl = document.getElementById('tsched-center');
    const startEl = document.getElementById('tsched-start-time');
    const endEl = document.getElementById('tsched-end-time');

    const center = centerEl ? centerEl.value.trim() : '';
    const rawStart = startEl ? startEl.value.trim() : '';
    const rawEnd = endEl ? endEl.value.trim() : '';

    if (!center) return markFieldInvalidAndFocus(centerEl, 'يرجى كتابة اسم السنتر أو القاعة أو (أونلاين)!');
    if (!rawStart) return markFieldInvalidAndFocus(startEl, 'يرجى تحديد وقت بدء الحصة!');
    if (!rawEnd) return markFieldInvalidAndFocus(endEl, 'يرجى تحديد وقت انتهاء الحصة!');

    const startMins = parseTimeToMinutes(rawStart);
    const endMins = parseTimeToMinutes(rawEnd);
    if (startMins !== null && endMins !== null && endMins <= startMins) {
        return markFieldInvalidAndFocus(endEl, 'وقت نهاية الحصة يجب أن يكون بعد وقت البداية! (لا يمكن أن ينتهي الدرس قبل بدئه)');
    }

    const startTime = formatTimeInputToArabic(rawStart, '5:00 م');
    const endTime = formatTimeInputToArabic(rawEnd, '7:00 م');

    const list = getTeacherSchedule();
    list.push({
        id: 'sch_' + Date.now(),
        day: day,
        stage: stage,
        center: center,
        startTime: startTime,
        endTime: endTime
    });

    saveTeacherSchedule(list);
    if (typeof logAppActivity === 'function') {
        logAppActivity('teacher', 'schedule', 'إضافة موعد حصة جديد بالجدول الأسبوعي 🗓️',
            'إضافة حصة (' + stage + ') يوم (' + day + ') في (' + center + ') من (' + startTime + ') إلى (' + endTime + ')',
            { 'اليوم': day, 'الصف': stage, 'المقر': center, 'التوقيت': startTime + ' - ' + endTime },
            'fa-solid fa-calendar-plus', '#ffa502');
    }
    closeModal('teacher-add-schedule-modal');
    alert(`🎉 تمت إضافة حصة (${stage}) يوم (${day}) بنجاح إلى جدولك!`);
};

window.deleteScheduleSession = function(id) {
    if (!confirm('هل تريد بالتأكيد حذف هذه الحصة من جدول المواعيد؟')) return;
    let list = getTeacherSchedule();
    list = list.filter(s => s.id !== id);
    saveTeacherSchedule(list);
    if (typeof logAppActivity === 'function') {
        logAppActivity('teacher', 'schedule', 'حذف موعد حصة من الجدول الأسبوعي 🗑️',
            'تم حذف حصة من جدول المواعيد الأسبوعي',
            { 'معرف الحصة': id },
            'fa-solid fa-calendar-xmark', '#ef4444');
    }
};

window.shareTeacherScheduleWhatsApp = function() {
    const list = getTeacherSchedule();
    if (list.length === 0) return alert('جدول المواعيد فارغ حالياً! أضف مواعيد حصصك أولاً.');

    const teacherName = localStorage.getItem('study_username') || 'أستاذ المادة';
    const subject = localStorage.getItem('study_specialty') || 'المادة الدراسية';

    let text = `🗓️✨ جدول مواعيد الحصص الأسبوعية ✨🗓️\n` +
        `👨‍🏫 إعداد ${formatTeacherHonorificName(teacherName)} (مدرس ${subject})\n` +
        `━━━━━━━━━━━━━━━━━━\n\n`;

    TEACHER_DAYS_OF_WEEK.forEach(day => {
        const daySessions = list.filter(s => s.day === day);
        if (daySessions.length > 0) {
            text += `📌 يوم (${day}):\n`;
            daySessions.forEach(s => {
                text += `  • [${s.stage}]\n    ⏰ الموعد: ${s.startTime} إلى ${s.endTime}\n    📍 المقر: ${s.center}\n`;
            });
            text += `\n`;
        }
    });

    text += `━━━━━━━━━━━━━━━━━━\n` +
        `⚠️ برجاء الالتزام التام بالمواعيد والحضور قبل موعد الحصة بـ 10 دقائق.\n` +
        `للحجز والاستفسار يرجى التواصل معنا مباشرة 📲✨\n#جدول_الحصص #أ_` + teacherName.replace(/\s+/g, '_');

    navigator.clipboard.writeText(text).then(() => {
        if (typeof logAppActivity === 'function') {
        logAppActivity('teacher', 'whatsapp', 'مشاركة جدول الحصص الأسبوعي على واتساب 📲',
            'تم نسخ وتجهيز جدول الحصص بالكامل للمشاركة مع جروبات أولياء الأمور والطلاب',
            {},
            'fa-brands fa-whatsapp', '#25d366');
    }
    alert('تم نسخ جدول المواعيد بنجاح! 📋✨\nسيتم فتح واتساب الآن لتشاركه مع جروبات طلابك وأولياء الأمور.');
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
    }).catch(() => {
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
    });
};

window.printTeacherSchedule = function() {
    const list = getTeacherSchedule();
    if (list.length === 0) return alert('جدول المواعيد فارغ حالياً!');

    const teacherName = localStorage.getItem('study_username') || 'أستاذ المادة';
    const subject = localStorage.getItem('study_specialty') || 'المادة الدراسية';

    const rowsHtml = TEACHER_DAYS_OF_WEEK.map(day => {
        const daySessions = list.filter(s => s.day === day);
        if (daySessions.length === 0) {
            return `
            <tr style="border-bottom: 1px solid #cbd5e1; height: 40px;">
                <td style="padding: 8px 10px; font-weight: 800; background: #f8fafc; text-align: center; border: 1px solid #cbd5e1;">${day}</td>
                <td colspan="4" style="padding: 8px 10px; text-align: center; color: #64748b; border: 1px solid #cbd5e1;">--- يوم إجازة / لا توجد حصص ---</td>
            </tr>`;
        }
        return daySessions.map((s, idx) => `
            <tr style="border-bottom: 1px solid #cbd5e1; height: 42px;">
                ${idx === 0 ? `<td rowspan="${daySessions.length}" style="padding: 8px 10px; font-weight: 800; background: #f8fafc; text-align: center; border: 1px solid #cbd5e1; vertical-align: middle;">${day}</td>` : ''}
                <td style="padding: 8px 10px; font-weight: bold; border: 1px solid #cbd5e1;">${escapeHtml(s.stage)}</td>
                <td style="padding: 8px 10px; border: 1px solid #cbd5e1;">${escapeHtml(s.center)}</td>
                <td style="padding: 8px 10px; text-align: center; font-family: monospace; font-weight: bold; border: 1px solid #cbd5e1;">${escapeHtml(s.startTime)} - ${escapeHtml(s.endTime)}</td>
                <td style="padding: 8px 10px; text-align: center; border: 1px solid #cbd5e1; color: #16a34a; font-weight: bold;">مفعلة أسبوعياً (✓)</td>
            </tr>
        `).join('');
    }).join('');

    const formalSchedTeacher = formatTeacherHonorificName(teacherName, 'أستاذ المادة');
    const html = `
        <div style="border: 2px solid #d97706; padding: 18px; border-radius: 12px; color: #0f172a; background: #fff;">
            <div style="text-align: center; border-bottom: 2px solid #d97706; padding-bottom: 12px; margin-bottom: 14px;">
                <h2 style="margin: 0 0 4px 0; font-size: 1.3rem; color: #92400e;">جدول مواعيد الحصص الأسبوعية</h2>
                <div style="font-size: 0.92rem; color: #334155;">إعداد: <strong>${escapeHtml(formalSchedTeacher)}</strong> • مادة: <strong>${escapeHtml(subject)}</strong></div>
            </div>
            <table style="width: 100%; border-collapse: collapse; font-size: 0.88rem; direction: rtl;">
                <thead>
                    <tr style="background: #fffbeb; color: #92400e;">
                        <th style="padding: 8px 10px; border: 1px solid #cbd5e1;">اليوم</th>
                        <th style="padding: 8px 10px; border: 1px solid #cbd5e1;">الصف / المرحلة</th>
                        <th style="padding: 8px 10px; border: 1px solid #cbd5e1;">المقر / السنتر</th>
                        <th style="padding: 8px 10px; border: 1px solid #cbd5e1;">التوقيت</th>
                        <th style="padding: 8px 10px; border: 1px solid #cbd5e1;">الحالة</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>
        </div>
    `;

    let sheet = document.getElementById('printable-teacher-schedule-sheet');
    if (!sheet) {
        sheet = document.createElement('div');
        sheet.id = 'printable-teacher-schedule-sheet';
        document.body.appendChild(sheet);
    }
    sheet.innerHTML = html;

    if (typeof window.openPrintPreviewModal === 'function') {
        window.openPrintPreviewModal({
            title: 'معاينة جدول مواعيد الحصص الأسبوعية (A4)',
            meta: 'عدد الحصص المجدولة: ' + list.length,
            printClass: 'printing-teacher-schedule-sheet',
            html: html
        });
        return true;
    }
    if (typeof window.prepareSheetForPrint === 'function') window.prepareSheetForPrint('printing-teacher-schedule-sheet');
    window.print();
    return true;
};

window._legacyPrintTeacherScheduleUnused = function() {
    let printWin = null;
    if (!printWin) return alert('يرجى السماح بالنوافذ المنبثقة للطباعة');
    const teacherName = localStorage.getItem('study_username') || 'أستاذ المادة';
    const formalSchedTeacher = formatTeacherHonorificName(teacherName, 'أستاذ المادة');
    let rowsHtml = '';
    printWin.document.write(`
        <!DOCTYPE html>
        <html dir="rtl" lang="ar">
        <head>
            <meta charset="UTF-8">
            <title>جدول مواعيد الحصص الأسبوعية - ${escapeHtml(formalSchedTeacher)}</title>
            <style>
                @page { size: A4 portrait; margin: 15mm; }
                body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; margin: 0; padding: 25px; color: #0f172a; direction: rtl; }
                .border-wrap { border: 3px solid #d97706; padding: 25px; border-radius: 14px; }
                .header { text-align: center; border-bottom: 2px solid #d97706; padding-bottom: 15px; margin-bottom: 20px; }
                table { width: 100%; border-collapse: collapse; margin-top: 15px; }
                th { background: #fef3c7; color: #92400e; padding: 10px; font-size: 1rem; border: 1px solid #cbd5e1; }
            </style>
        </head>
        <body>
            <div class="border-wrap">
                <div class="header">
                    <div style="font-size: 1.7rem; font-weight: 900; color: #b45309;">جدول مواعيد الحصص والمجموعات الأسبوعية</div>
                    <div style="font-size: 1.15rem; margin-top: 6px; color: #1e293b;">مادة ${escapeHtml(subject)} • إعداد: ${escapeHtml(formalSchedTeacher)}</div>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th style="width: 15%;">اليوم</th>
                            <th style="width: 25%;">الصف الدراسي</th>
                            <th style="width: 30%;">المقر / السنتر / القاعة</th>
                            <th style="width: 18%;">الموعد والتوقيت</th>
                            <th style="width: 12%;">الحالة</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                </table>
                <div style="margin-top: 30px; display: flex; justify-content: space-between; font-weight: bold; font-size: 0.95rem;">
                    <div>توقيع المعلم: ${escapeHtml(formalSchedTeacher)}</div>
                    <div>تاريخ الإصدار: ${new Date().toLocaleDateString('ar-EG')}</div>
                </div>
            </div>
            <script>window.onload = function() { window.print(); }<\/script>
        </body>
        </html>
    `);
    printWin.document.close();
};


// =====================================================================
// 🔮 MODULE A: AI STUDENT ACADEMIC RADAR (رادار المتابعة والتنبؤ الأكاديمي)
// =====================================================================
window.renderTeacherAcademicRadar = function() {
    const radarGrid = document.getElementById('radar-categories-grid');
    if (!radarGrid) return;

    const students = getTeacherStudents();
    if (!students || students.length === 0) {
        radarGrid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 28px 18px; background: rgba(0,0,0,0.25); border-radius: 14px; border: 1px dashed rgba(0, 229, 255, 0.3);">
                <div style="font-size: 2.2rem; margin-bottom: 8px;">🔮⚡</div>
                <h4 style="margin: 0 0 6px; color: #00e5ff; font-size: 1.05rem;">رادار المتابعة جاهز ومستعد للعمل!</h4>
                <p style="margin: 0; color: #cbd5e1; font-size: 0.86rem; line-height: 1.6; max-width: 520px; margin: 0 auto;">
                    بمجرد تسجيل طلابك ورصد درجات أول حصة، سيقوم الرادار بتحليل مستواهم فوراً والتنبؤ بالمتعثرين وتكريم المتفوقين تلقائياً دون أي مجهود منك!
                </p>
            </div>
        `;
        return;
    }

    const atRisk = [];
    const needsNudge = [];
    const champions = [];

    students.forEach(s => {
        const score = s.score !== undefined ? parseFloat(s.score) : 10;
        const attended = s.attended !== false;
        const hw = s.homework || 'done';
        const fee = s.feeStatus || 'paid';

        // Critical Risk Criteria
        if (!attended || score <= 4 || hw === 'missing') {
            let reasons = [];
            if (!attended) reasons.push('غياب عن الحصة ❌');
            if (score <= 4) reasons.push('درجة متدنية (' + score + '/10) 📉');
            if (hw === 'missing') reasons.push('لم يسلم الواجب ⚠️');
            atRisk.push({ student: s, reasons: reasons });
        }
        // Champions Criteria
        else if (attended && score >= 9 && hw === 'done') {
            let honors = [];
            honors.push('تفوق في التسميع (' + score + '/10) 🌟');
            honors.push('التزام تام بالواجب والحضور 👑');
            champions.push({ student: s, honors: honors });
        }
        // Fluctuating / Needs Nudge Criteria
        else {
            let notes = [];
            if (score > 4 && score < 9) notes.push('درجة متوسطة (' + score + '/10) 📊');
            if (hw === 'partial') notes.push('واجب غير مكتمل ⚠️');
            if (fee === 'partial' || fee === 'unpaid') notes.push('اشتراك متبقي 💰');
            needsNudge.push({ student: s, notes: notes });
        }
    });

    const renderCardList = (items, type) => {
        if (items.length === 0) {
            if (type === 'risk') return '<div style="text-align: center; padding: 18px 10px; color: #94a3b8; font-size: 0.85rem;"><i class="fa-solid fa-circle-check" style="color: #2ed573;"></i> ممتاز جداً! لا يوجد طلاب في منطقة الخطر حالياً 🎉</div>';
            if (type === 'nudge') return '<div style="text-align: center; padding: 18px 10px; color: #94a3b8; font-size: 0.85rem;">جميع الطلاب في حالة استقرار أكاديمي ✨</div>';
            return '<div style="text-align: center; padding: 18px 10px; color: #94a3b8; font-size: 0.85rem;">سجل درجات الحصة لتحديد أوائل المجموعة 🏆</div>';
        }

        return items.slice(0, 6).map(item => {
            const st = item.student;
            const safeStId = String(st.id || '').replace(/[^a-zA-Z0-9_.-]/g, '');
            if (type === 'risk') {
                return `
                    <div style="background: rgba(239, 68, 68, 0.08); border: 1px solid rgba(239, 68, 68, 0.25); border-radius: 10px; padding: 10px 12px; display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                        <div>
                            <strong style="color: #fff; font-size: 0.88rem; display: block;">${escapeHtml(st.name)}</strong>
                            <span style="color: #fca5a5; font-size: 0.78rem;">${escapeHtml(item.reasons.join(' • '))}</span>
                        </div>
                        <button onclick="sendRadarAlertWhatsApp('${safeStId}', '${encodeURIComponent(item.reasons.join(', ')).replace(/'/g, '%27')}')" class="btn" style="background: #25d366; color: #020d1a; font-size: 0.78rem; font-weight: bold; padding: 5px 10px; border-radius: 6px; border: none; cursor: pointer; flex-shrink: 0;" title="تواصل مع ولي الأمر فوراً">
                            <i class="fa-brands fa-whatsapp"></i> تنبيه
                        </button>
                    </div>
                `;
            } else if (type === 'nudge') {
                return `
                    <div style="background: rgba(251, 191, 36, 0.08); border: 1px solid rgba(251, 191, 36, 0.25); border-radius: 10px; padding: 10px 12px; display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                        <div>
                            <strong style="color: #fff; font-size: 0.88rem; display: block;">${escapeHtml(st.name)}</strong>
                            <span style="color: #fde68a; font-size: 0.78rem;">${escapeHtml(item.notes.join(' • '))}</span>
                        </div>
                        <button onclick="sendParentReportWhatsApp('${safeStId}')" class="btn" style="background: rgba(251, 191, 36, 0.2); color: #fbbf24; border: 1px solid rgba(251, 191, 36, 0.4); font-size: 0.78rem; font-weight: bold; padding: 5px 10px; border-radius: 6px; cursor: pointer; flex-shrink: 0;" title="إرسال تقرير المتابعة">
                            <i class="fa-solid fa-message"></i> متابعة
                        </button>
                    </div>
                `;
            } else {
                return `
                    <div style="background: rgba(46, 213, 115, 0.08); border: 1px solid rgba(46, 213, 115, 0.25); border-radius: 10px; padding: 10px 12px; display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                        <div>
                            <strong style="color: #fff; font-size: 0.88rem; display: block;">👑 ${escapeHtml(st.name)}</strong>
                            <span style="color: #86efac; font-size: 0.78rem;">${escapeHtml(item.honors.join(' • '))}</span>
                        </div>
                        <button onclick="openStudentCertificate('${safeStId}')" class="btn" style="background: rgba(46, 213, 115, 0.2); color: #2ed573; border: 1px solid rgba(46, 213, 115, 0.4); font-size: 0.78rem; font-weight: bold; padding: 5px 10px; border-radius: 6px; cursor: pointer; flex-shrink: 0;" title="إصدار شهادة تقدير">
                            <i class="fa-solid fa-award"></i> شهادة
                        </button>
                    </div>
                `;
            }
        }).join('');
    };

    radarGrid.innerHTML = `
        <!-- Column 1: At Risk (Red) -->
        <div style="background: rgba(239, 68, 68, 0.06); border: 1.5px solid rgba(239, 68, 68, 0.35); border-radius: 14px; padding: 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; border-bottom: 1px solid rgba(239, 68, 68, 0.2); padding-bottom: 8px;">
                <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 1.2rem;">🔴</span>
                    <div>
                        <strong style="color: #ef4444; font-size: 0.95rem; display: block;">حالات حرجة (تدخل عاجل)</strong>
                        <span style="color: var(--text-muted); font-size: 0.78rem;">غياب متكرر أو درجات متدنية</span>
                    </div>
                </div>
                <span style="background: #ef4444; color: #fff; font-weight: bold; font-size: 0.8rem; padding: 2px 8px; border-radius: 12px;">${atRisk.length}</span>
            </div>
            <div style="display: flex; flex-direction: column; gap: 8px;">
                ${renderCardList(atRisk, 'risk')}
            </div>
        </div>

        <!-- Column 2: Fluctuating / Needs Nudge (Yellow) -->
        <div style="background: rgba(245, 158, 11, 0.06); border: 1.5px solid rgba(245, 158, 11, 0.35); border-radius: 14px; padding: 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; border-bottom: 1px solid rgba(245, 158, 11, 0.2); padding-bottom: 8px;">
                <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 1.2rem;">🟡</span>
                    <div>
                        <strong style="color: #fbbf24; font-size: 0.95rem; display: block;">مستوى متذبذب (يحتاج دفعة)</strong>
                        <span style="color: var(--text-muted); font-size: 0.78rem;">واجب ناقص أو درجات متوسطة</span>
                    </div>
                </div>
                <span style="background: #f59e0b; color: #020d1a; font-weight: bold; font-size: 0.8rem; padding: 2px 8px; border-radius: 12px;">${needsNudge.length}</span>
            </div>
            <div style="display: flex; flex-direction: column; gap: 8px;">
                ${renderCardList(needsNudge, 'nudge')}
            </div>
        </div>

        <!-- Column 3: Top Champions (Green) -->
        <div style="background: rgba(46, 213, 115, 0.06); border: 1.5px solid rgba(46, 213, 115, 0.35); border-radius: 14px; padding: 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; border-bottom: 1px solid rgba(46, 213, 115, 0.2); padding-bottom: 8px;">
                <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 1.2rem;">🟢</span>
                    <div>
                        <strong style="color: #2ed573; font-size: 0.95rem; display: block;">فرسان القمة والتفوق</strong>
                        <span style="color: var(--text-muted); font-size: 0.78rem;">التزام كامل ودرجات نهائية</span>
                    </div>
                </div>
                <span style="background: #2ed573; color: #020d1a; font-weight: bold; font-size: 0.8rem; padding: 2px 8px; border-radius: 12px;">${champions.length}</span>
            </div>
            <div style="display: flex; flex-direction: column; gap: 8px;">
                ${renderCardList(champions, 'champions')}
            </div>
        </div>
    `;
};

window.sendRadarAlertWhatsApp = function(studentId, encodedReasons) {
    const students = getTeacherStudents();
    const st = students.find(s => s.id === studentId);
    if (!st) return;
    const reasons = decodeURIComponent(encodedReasons || '');
    const teacherName = localStorage.getItem('study_username') || 'المعلم';
    const subject = localStorage.getItem('study_specialty') || 'المادة الدراسية';

    const msg = encodeURIComponent(
        `السلام عليكم ورحمة الله وبركاته، تحيات ${formatTeacherHonorificName(teacherName)} (معلم ${subject}) 👨‍🏫\n\n` +
        `حرصاً منا على مصلحة ومستقبل الطالب/ـة (${st.name})، نود إحاطتكم علماً بالملاحظات التالية على أدائه في الحصة:\n` +
        `⚠️ الملاحظات: ${reasons}\n\n` +
        `نأمل التكرم بمتابعته وتشجيعه بالمنزل لتعويض ما فاته والعودة لمستواه المعهود بإذن الله، ونحن في خدمتكم دائماً لأي استفسار. 🌸`
    );

    const cleanPhone = (st.parentPhone || '').replace(/\D/g, '');
    if (cleanPhone) {
        let fullPhone = cleanPhone;
        if (!fullPhone.startsWith('20') && fullPhone.length === 11 && fullPhone.startsWith('01')) {
            fullPhone = '2' + fullPhone;
        }
        window.open(`https://api.whatsapp.com/send?phone=${fullPhone}&text=${msg}`, '_blank');
    } else {
        window.open(`https://api.whatsapp.com/send?text=${msg}`, '_blank');
    }
};

// =====================================================================
// 💰 MODULE B: SMART FINANCIAL & FEE MANAGEMENT (لوحة الحسابات والمصروفات)
// =====================================================================
window.saveGroupFeeSetting = function() {
    const input = document.getElementById('group-fee-input');
    if (!input) return;
    const amount = parseFloat(input.value) || 0;
    if (amount <= 0) {
        alert('من فضلك أدخل قيمة اشتراك صحيحة (مثال: 200)');
        return;
    }
    const groupSelect = document.getElementById('teacher-group-select');
    const groupName = groupSelect ? groupSelect.value : 'all';

    let groupFees = {};
    try {
        groupFees = JSON.parse(localStorage.getItem('study_teacher_group_fees') || '{}');
    } catch(e) {
        groupFees = {};
    }

    groupFees[groupName] = amount;
    if (groupName === 'all') groupFees['default'] = amount;
    localStorage.setItem('study_teacher_group_fees', JSON.stringify(groupFees));

    alert(`تم حفظ اشتراك الطالب الشهري (${amount} ج) للمجموعة بنجاح! 💰`);
    renderTeacherGradebook();
};

window.renderTeacherFinanceStats = function(filteredStudents) {
    const groupSelect = document.getElementById('teacher-group-select');
    const currentGroup = groupSelect ? groupSelect.value : 'all';

    let groupFees = {};
    try {
        groupFees = JSON.parse(localStorage.getItem('study_teacher_group_fees') || '{}');
    } catch(e) {
        groupFees = {};
    }

    const feePerStudent = groupFees[currentGroup] || groupFees['all'] || groupFees['default'] || 200;
    const input = document.getElementById('group-fee-input');
    if (input && !input.value) {
        input.value = feePerStudent;
    }

    const totalStudents = filteredStudents ? filteredStudents.length : 0;
    let paidCount = 0;
    let partialCount = 0;
    let unpaidCount = 0;

    if (filteredStudents && filteredStudents.length > 0) {
        filteredStudents.forEach(s => {
            const fee = s.feeStatus || 'paid';
            if (fee === 'paid') paidCount++;
            else if (fee === 'partial') partialCount++;
            else unpaidCount++;
        });
    }

    const collected = (paidCount * feePerStudent) + (partialCount * (feePerStudent / 2));
    const totalExpected = totalStudents * feePerStudent;
    const pending = totalExpected - collected;
    const rate = totalExpected > 0 ? Math.round((collected / totalExpected) * 100) : 0;

    const colEl = document.getElementById('fin-total-collected');
    const penEl = document.getElementById('fin-total-pending');
    const rateEl = document.getElementById('fin-collection-rate');
    const countEl = document.getElementById('fin-paid-count');

    if (colEl) colEl.innerText = collected.toLocaleString('ar-EG') + ' ج';
    if (penEl) penEl.innerText = pending.toLocaleString('ar-EG') + ' ج';
    if (rateEl) rateEl.innerText = rate + '%';
    if (countEl) countEl.innerText = paidCount + ' / ' + totalStudents + ' طالب';
};

window.currentFeeFilter = 'all';

window.setFeeFilter = function(filterType, btn) {
    window.currentFeeFilter = filterType;
    document.querySelectorAll('.fee-filter-btn').forEach(b => {
        b.classList.remove('active');
        b.style.background = 'transparent';
        b.style.color = 'var(--text-muted)';
    });
    if (btn) {
        btn.classList.add('active');
        btn.style.background = 'rgba(255,255,255,0.1)';
        btn.style.color = '#fff';
    }
    renderTeacherGradebook();
};

window.sendBulkFeeReminderWhatsApp = function() {
    if (typeof openBulkWhatsAppPrecheckDialog === 'function') {
        openBulkWhatsAppPrecheckDialog('fees');
    }
};

window.sendSingleFeeReminderWhatsApp = function(studentId) {
    const students = getTeacherStudents();
    const st = students.find(s => s.id === studentId);
    if (!st) return;

    const teacherName = localStorage.getItem('study_username') || 'المعلم';
    const subject = localStorage.getItem('study_specialty') || 'المادة الدراسية';
    const feeStatus = st.feeStatus === 'partial' ? 'متبقي جزء من الاشتراك' : 'الاشتراك الشهري';

    const msg = encodeURIComponent(
        `السلام عليكم ورحمة الله وبركاته، مع تحيات ${formatTeacherHonorificName(teacherName)} (معلم ${subject}) 🌸\n\n` +
        `نود التذكير اللطيف لولي أمر الطالب/ـة (${st.name}) بخصوص استحقاق (${feeStatus}) لمجموعة (${st.group || 'العامة'}).\n` +
        `شاكرين جداً اهتمامكم وحرصكم الدائم على استمرار تفوق وتميز الطالب معنا. 🌟`
    );

    const cleanPhone = (st.parentPhone || '').replace(/\D/g, '');
    if (cleanPhone) {
        let fullPhone = cleanPhone;
        if (!fullPhone.startsWith('20') && fullPhone.length === 11 && fullPhone.startsWith('01')) {
            fullPhone = '2' + fullPhone;
        }
        window.open(`https://api.whatsapp.com/send?phone=${fullPhone}&text=${msg}`, '_blank');
    } else {
        window.open(`https://api.whatsapp.com/send?text=${msg}`, '_blank');
    }
};

// =====================================================================
// 📝 MODULE C: TEACHER AI LESSON COPILOT (تحضير درس نموذجي فائق الدقة)
// =====================================================================
window.switchExamMakerMode = function(mode) {
    const examSubpane = document.getElementById('subpane-exam-maker');
    const lessonSubpane = document.getElementById('subpane-lesson-planner');
    const btnExam = document.getElementById('btn-mode-exam');
    const btnLesson = document.getElementById('btn-mode-lesson');

    if (mode === 'lesson') {
        if (examSubpane) examSubpane.style.display = 'none';
        if (lessonSubpane) lessonSubpane.style.display = 'block';

        if (btnExam) {
            btnExam.style.background = 'rgba(255,255,255,0.05)';
            btnExam.style.color = '#cbd5e1';
            btnExam.style.border = '1px solid rgba(255,255,255,0.18)';
        }
        if (btnLesson) {
            btnLesson.style.background = 'rgba(255, 165, 2, 0.2)';
            btnLesson.style.color = '#ffa502';
            btnLesson.style.border = '1.5px solid #ffa502';
        }

        const spec = localStorage.getItem('study_specialty') || '';
        const lSubj = document.getElementById('tlesson-subject');
        if (lSubj && !lSubj.value && spec) lSubj.value = spec;
        if (typeof renderSavedLessonPlans === 'function') renderSavedLessonPlans();
    } else {
        if (examSubpane) examSubpane.style.display = 'block';
        if (lessonSubpane) lessonSubpane.style.display = 'none';

        if (btnExam) {
            btnExam.style.background = 'rgba(0, 229, 255, 0.2)';
            btnExam.style.color = '#00e5ff';
            btnExam.style.border = '1.5px solid #00e5ff';
        }
        if (btnLesson) {
            btnLesson.style.background = 'rgba(255,255,255,0.05)';
            btnLesson.style.color = '#cbd5e1';
            btnLesson.style.border = '1px solid rgba(255,255,255,0.18)';
        }
    }
};

window.getSavedLessonPlans = function() {
    try {
        const list = JSON.parse(localStorage.getItem('study_teacher_lesson_plans') || '[]');
        return Array.isArray(list) ? list : [];
    } catch (e) {
        return [];
    }
};

window.saveLessonPlansList = function(plans) {
    localStorage.setItem('study_teacher_lesson_plans', JSON.stringify(plans));
};

function formatLessonPlanHtml(rawText) {
    const safeText = typeof stripAlienScriptHallucinations === 'function'
        ? stripAlienScriptHallucinations(String(rawText || ''))
        : String(rawText || '');
    return escapeHtml(safeText)
        .replace(/\*\*(.*?)\*\*/g, '<strong style="color: #0f172a;">$1</strong>')
        .replace(/### (.*?)(?=\n|\r|$)/g, '<h4 style="color: #d97706; margin: 18px 0 8px; font-size: 1.15rem; border-bottom: 2px solid #fef3c7; padding-bottom: 4px;">$1</h4>')
        .replace(/## (.*?)(?=\n|\r|$)/g, '<h3 style="color: #b45309; margin: 22px 0 10px; font-size: 1.25rem;">$1</h3>')
        .replace(/\n/g, '<br>');
}

window.renderTeacherLessonPlanSheet = function(plan) {
    const sheetEl = document.getElementById('printable-lesson-sheet');
    if (!sheetEl || !plan) return;
    const teacherName = plan.teacherName || localStorage.getItem('study_username') || 'معلم المادة';
    const dateLabel = formatDisplayDateArabic(plan.updatedAt || plan.createdAt || new Date().toISOString());
    const formattedPlan = formatLessonPlanHtml(plan.contentRaw || '');

    window.currentTeacherLessonPlanId = plan.id || null;
    sheetEl.innerHTML = `
        <!-- Sheet Header -->
        <div style="border-bottom: 3px double #0f172a; padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
            <div style="text-align: right;">
                <div style="font-size: 1.15rem; font-weight: 900; color: #0f172a;">جمهورية مصر العربية - وزارة التربية والتعليم</div>
                <div style="font-size: 0.95rem; font-weight: bold; color: #b45309;">خطة تحضير درس نموذجي (دفتر التحضير الإلكتروني)</div>
                <div style="font-size: 0.88rem; color: #475569;">المادة: ${escapeHtml(plan.subject || '')} • ${escapeHtml(plan.stage || '')}</div>
            </div>
            <div style="text-align: center; border: 2px solid #b45309; padding: 6px 18px; border-radius: 10px; background: #fffbeb;">
                <div style="font-size: 1.25rem; font-weight: 900; color: #92400e;">${escapeHtml(plan.title || '')}</div>
                <div style="font-size: 0.8rem; color: #78350f; margin-top: 2px;">الاستراتيجية: ${escapeHtml(plan.strategy || '')} • الزمن: ${escapeHtml(plan.duration || '')}</div>
            </div>
            <div style="text-align: left;">
                <div style="font-weight: 900; font-size: 1.05rem; color: #0f172a;">إعداد: ${escapeHtml(formatTeacherHonorificName(teacherName))}</div>
                <div style="font-size: 0.82rem; color: #64748b;">تاريخ التحضير: ${escapeHtml(dateLabel)}</div>
                <div style="font-size: 0.82rem; font-weight: bold; color: #16a34a;">معتمد من الموجه الفني</div>
            </div>
        </div>

        <!-- Sheet Content Body -->
        <div style="font-size: 1rem; line-height: 2; color: #1e293b;">
            ${formattedPlan}
        </div>

        <!-- Sheet Footer -->
        <div style="margin-top: 35px; border-top: 2px solid #cbd5e1; padding-top: 14px; display: flex; justify-content: space-between; font-weight: bold; font-size: 0.92rem; color: #334155;">
            <div>توقيع المعلم: ${escapeHtml(formatTeacherHonorificName(teacherName))}</div>
            <div>ملاحظات الموجه الفني: متميز ومستوفٍ لنواتج التعلم (✓)</div>
        </div>
    `;
};

window.renderSavedLessonPlans = function() {
    const listEl = document.getElementById('tlesson-saved-list');
    const countEl = document.getElementById('tlesson-saved-count');
    if (!listEl) return;
    const plans = getSavedLessonPlans();
    if (countEl) countEl.innerText = plans.length + ' خطة';

    if (!plans.length) {
        listEl.innerHTML = '<div style="color: var(--text-muted); font-size: 0.88rem; text-align: center; padding: 14px;">لم يتم حفظ أي خطط تحضير بعد. ولّد خطة جديدة وسيتم حفظها هنا تلقائياً.</div>';
        return;
    }

    listEl.innerHTML = plans.map(plan => {
        const dateStr = formatDisplayDateArabic(plan.updatedAt || plan.createdAt);
        return `
            <div class="saved-lesson-card" data-plan-id="${escapeHtml(plan.id)}" style="background: rgba(255,255,255,0.04); border: 1px solid rgba(255,165,2,0.28); border-radius: 12px; padding: 12px 14px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                <div style="min-width: 0; flex: 1 1 240px;">
                    <div style="font-weight: 800; color: #f8fafc; font-size: 0.98rem; overflow-wrap: anywhere;">${escapeHtml(plan.title)}</div>
                    <div style="font-size: 0.8rem; color: #94a3b8; margin-top: 3px;">${escapeHtml(plan.subject)} • ${escapeHtml(plan.stage)} • ${escapeHtml(dateStr)}</div>
                </div>
                <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                    <button type="button" onclick="loadSavedLessonPlan('${escapeHtml(plan.id)}')" class="btn btn-sm" style="background: rgba(255,165,2,0.18); color: #fbbf24; border: 1px solid rgba(255,165,2,0.45); padding: 6px 11px; border-radius: 8px;">
                        <i class="fa-solid fa-eye"></i> عرض
                    </button>
                    <button type="button" onclick="openEditLessonPlanModal('${escapeHtml(plan.id)}')" class="btn btn-sm" style="background: rgba(0,229,255,0.15); color: #00e5ff; border: 1px solid rgba(0,229,255,0.38); padding: 6px 11px; border-radius: 8px;">
                        <i class="fa-solid fa-pen"></i> تعديل
                    </button>
                    <button type="button" onclick="deleteSavedLessonPlan('${escapeHtml(plan.id)}')" class="btn btn-sm" style="background: rgba(239,68,68,0.15); color: #ef4444; border: 1px solid rgba(239,68,68,0.38); padding: 6px 11px; border-radius: 8px;">
                        <i class="fa-solid fa-trash"></i> حذف
                    </button>
                </div>
            </div>
        `;
    }).join('');
};

window.loadSavedLessonPlan = function(planId) {
    const plan = getSavedLessonPlans().find(p => p.id === planId);
    if (!plan) return;
    renderTeacherLessonPlanSheet(plan);
    const resultEl = document.getElementById('tlesson-result-container');
    if (resultEl) {
        resultEl.style.display = 'block';
        try { resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
    }
};

window.openEditLessonPlanModal = function(planId) {
    const plan = getSavedLessonPlans().find(p => p.id === planId);
    if (!plan) return;
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    setVal('edit-lp-id', plan.id);
    setVal('edit-lp-title', plan.title);
    setVal('edit-lp-subject', plan.subject);
    setVal('edit-lp-stage', plan.stage);
    setVal('edit-lp-strategy', plan.strategy);
    setVal('edit-lp-duration', plan.duration);
    setVal('edit-lp-content', plan.contentRaw);
    openModal('edit-lesson-plan-modal');
};

window.saveEditedLessonPlan = function() {
    const id = (document.getElementById('edit-lp-id')?.value || '').trim();
    const title = (document.getElementById('edit-lp-title')?.value || '').trim();
    const subject = (document.getElementById('edit-lp-subject')?.value || '').trim();
    const stage = (document.getElementById('edit-lp-stage')?.value || '').trim();
    const strategy = (document.getElementById('edit-lp-strategy')?.value || '').trim();
    const duration = (document.getElementById('edit-lp-duration')?.value || '').trim();
    const contentRaw = (document.getElementById('edit-lp-content')?.value || '').trim();

    if (!title || !subject || !contentRaw) {
        alert('من فضلك أدخل عنوان الدرس والمادة ومحتوى التحضير.');
        return;
    }

    const plans = getSavedLessonPlans();
    const idx = plans.findIndex(p => p.id === id);
    if (idx === -1) return;

    plans[idx] = {
        ...plans[idx],
        title,
        subject,
        stage: stage || plans[idx].stage,
        strategy: strategy || plans[idx].strategy,
        duration: duration || plans[idx].duration,
        contentRaw,
        updatedAt: new Date().toISOString()
    };
    saveLessonPlansList(plans);
    renderSavedLessonPlans();
    renderTeacherLessonPlanSheet(plans[idx]);

    const resultEl = document.getElementById('tlesson-result-container');
    if (resultEl) resultEl.style.display = 'block';
    closeModal('edit-lesson-plan-modal');
};

window.deleteSavedLessonPlan = function(planId) {
    if (!confirm('هل تريد حذف خطة التحضير هذه نهائياً؟')) return;
    const plans = getSavedLessonPlans().filter(p => p.id !== planId);
    saveLessonPlansList(plans);
    if (window.currentTeacherLessonPlanId === planId) {
        window.currentTeacherLessonPlanId = null;
        const resultEl = document.getElementById('tlesson-result-container');
        if (resultEl) resultEl.style.display = 'none';
    }
    renderSavedLessonPlans();
};

window.generateTeacherLessonPlan = async function() {
    const subject = (document.getElementById('tlesson-subject')?.value || '').trim();
    const stage = document.getElementById('tlesson-stage')?.value || 'الصف الثالث الثانوي';
    const strategy = document.getElementById('tlesson-strategy')?.value || 'عصف ذهني ومناقشة تفاعلية';
    const duration = document.getElementById('tlesson-duration')?.value || '90 دقيقة';
    const title = (document.getElementById('tlesson-title')?.value || '').trim();
    const teacherName = localStorage.getItem('study_username') || 'معلم المادة';

    if (!subject) return alert('من فضلك حدد المادة الدراسية أولاً!');
    if (!title) return alert('من فضلك اكتب عنوان الدرس بالتفصيل!');

    const loadingEl = document.getElementById('tlesson-loading');
    const errorEl = document.getElementById('tlesson-error-box');
    const resultEl = document.getElementById('tlesson-result-container');
    const btn = document.getElementById('btn-generate-lesson');
    const sheetEl = document.getElementById('printable-lesson-sheet');

    if (loadingEl) loadingEl.style.display = 'block';
    if (errorEl) errorEl.style.display = 'none';
    if (resultEl) resultEl.style.display = 'none';
    if (btn) btn.disabled = true;

    const promptText = 
        'أنت خبير تربوي وموجه أول بوزارة التربية والتعليم المصرية ومصمم مناهج خبير.\n' +
        'المطلوب: تحضير درس نموذجي فائق الإتقان لمادة (' + subject + ') للصف (' + stage + ').\n' +
        '- عنوان الدرس: ' + title + '\n' +
        '- زمن الحصة: ' + duration + '\n' +
        '- استراتيجية التدريس المفضلة: ' + strategy + '\n' +
        '- اسم المعلم: ' + formatTeacherHonorificName(teacherName) + '\n\n' +
        'قم بصياغة خطة الدرس بالكامل وفق العناصر الستة الإلزامية التالية بتنسيق احترافي واضح:\n' +
        '1. التهيئة الحافزة والمقدمة المشوقة (Hook): فكرة افتتاحية أو لغز أو قصة من الحياة اليومية تجذب انتباه الطلاب في أول 5 دقائق.\n' +
        '2. نواتج التعلم المستهدفة (Learning Objectives): 3 أهداف سلوكية مصاغة بدقة (أن يتعرف، أن يفسر، أن يحلل ويطبق).\n' +
        '3. خطوات الشرح والتنفيذ التفاعلي: توزيع عناصر الدرس مقسمة حسب الزمن مع إبراز دور المعلم ودور الطالب.\n' +
        '4. مصايد امتحانات الوزارة والتابلت (Exam Pitfalls): أهم التريكات والأخطاء الشائعة في الامتحانات لهذا الدرس.\n' +
        '5. كويز ختام الحصة السريع (Exit Ticket): 3 أسئلة سريعة لقياس الفهم الفوري قبل خروج الطلاب.\n' +
        '6. التكليف المنزلي والواجب المقترح.\n\n' +
        'اكتب التحضير مباشرة بلغة عربية تربوية أنيقة بدون مقدمات عامة.';

    try {
        resetLoadingStreamPreview(loadingEl, 'tlesson-stream-preview', 'جاري صياغة خطة التحضير ونواتج التعلم بالـ AI...');
        const tlessonAnim = createSmoothStreamAnimator((shown) => {
            updateLoadingStreamPreview(loadingEl, 'tlesson-stream-preview', shown, 'جاري كتابة خطة التحضير...');
        });
        let aiResponse = "";
        if (typeof callGeminiAPI === 'function') {
            aiResponse = await callGeminiAPI([{ text: promptText }], {
                silent: true,
                model: "gemini-3.5-flash",
                onChunk: (partial) => {
                    if (partial) tlessonAnim.feed(partial);
                }
            });
        }

        if (!aiResponse || typeof aiResponse !== 'string' || aiResponse.trim().length < 50) {
            tlessonAnim.cancel();
            resetLoadingStreamPreview(loadingEl, 'tlesson-stream-preview', 'جاري صياغة خطة التحضير ونواتج التعلم بالـ AI...');
            if (loadingEl) loadingEl.style.display = 'none';
            if (resultEl) resultEl.style.display = 'none';
            const friendlyErr = localizeAiErrorArabic(window.lastAiServerError);
            const keyBtnHtml = `<button type="button" onclick="openAiKeySettingsFromTeacher()" class="btn" style="background: rgba(0, 229, 255, 0.16); color: #00e5ff; border: 1px solid #00e5ff; font-weight: 700; padding: 8px 14px; border-radius: 10px; cursor: pointer;">إعدادات مفتاح AI (اختياري) 🔑</button>`;
            if (errorEl) {
                errorEl.innerHTML = buildAiErrorCardHtml('تعذر توليد تحضير الدرس بالذكاء الاصطناعي', friendlyErr, 'generateTeacherLessonPlan()', keyBtnHtml);
                errorEl.style.display = 'block';
                try { errorEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch(e) {}
            } else {
                alert(friendlyErr);
            }
            return;
        }
        await tlessonAnim.drain();
        resetLoadingStreamPreview(loadingEl, 'tlesson-stream-preview', 'جاري صياغة خطة التحضير ونواتج التعلم بالـ AI...');

        const savedPlan = {
            id: 'lp_' + Date.now(),
            subject,
            stage,
            strategy,
            duration,
            title,
            teacherName,
            contentRaw: aiResponse,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        const plans = getSavedLessonPlans();
        plans.unshift(savedPlan);
        saveLessonPlansList(plans);
        renderSavedLessonPlans();

        renderTeacherLessonPlanSheet(savedPlan);

        if (typeof logAppActivity === 'function') {
            logAppActivity('teacher', 'lessons', 'تحضير درس نموذجي بالـ AI 📝✨',
                'تم إعداد خطة درس (' + title + ') لمادة (' + subject + ') للصف (' + stage + ') وفق معايير الوزارة',
                { 'المادة': subject, 'المرحلة': stage, 'الدرس': title, 'الاستراتيجية': strategy },
                'fa-solid fa-chalkboard-user', '#ffa502');
        }

        if (loadingEl) loadingEl.style.display = 'none';
        if (resultEl) {
            resultEl.style.display = 'block';
            resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    } catch(err) {
        console.error("Lesson Plan Error:", err);
        resetLoadingStreamPreview(loadingEl, 'tlesson-stream-preview', 'جاري صياغة خطة التحضير ونواتج التعلم بالـ AI...');
        if (loadingEl) loadingEl.style.display = 'none';
        if (resultEl) resultEl.style.display = 'none';
        const friendlyErr = localizeAiErrorArabic(window.lastAiServerError || err);
        if (errorEl) {
            errorEl.innerHTML = buildAiErrorCardHtml('تعذر توليد تحضير الدرس بالذكاء الاصطناعي', friendlyErr, 'generateTeacherLessonPlan()');
            errorEl.style.display = 'block';
        } else {
            alert(friendlyErr);
        }
    } finally {
        if (btn) btn.disabled = false;
    }
};

/**
 * Formats teacher exam questions into atomic question blocks (.exam-question-block)
 * and section headings (.exam-section-heading) so @media print never splits a question across pages.
 */
function examTextHasMissingDiagramRef(text) {
    const s = String(text || '');
    return /(?:في|من|بالنظر\s+إلى|طبقاً\s+ل|حسب|بناءً\s+على)\s+(?:الشكل|الرسم|الدائرة(?:\s+الكهربية)?|الصورة|المنحنى|الجدول)\s+(?:المقابل|المقابلة|التالي|التالية|أدناه|المجاور|المجاورة|الموضح|الموضحة)|كما\s+(?:بالشكل|في\s+الشكل|بالرسم|في\s+الرسم)\s+(?:المقابل|الموضح|التالي)?|انظر\s+(?:الشكل|الرسم|الصورة)/i.test(s);
}

function replaceLatexTwoArgCmd(input, cmdName, builder) {
    let str = String(input || '');
    const token = '\\' + cmdName;
    let safety = 0;
    while (safety++ < 40) {
        const idx = str.indexOf(token);
        if (idx === -1) break;
        const afterCmd = idx + token.length;
        if (afterCmd >= str.length || (str[afterCmd] !== '{' && str[afterCmd] !== ' ')) break;
        const readBraceGroup = (pos) => {
            while (pos < str.length && str[pos] === ' ') pos++;
            if (str[pos] !== '{') return null;
            let depth = 0, start = pos + 1;
            for (let i = pos; i < str.length; i++) {
                if (str[i] === '{') depth++;
                else if (str[i] === '}') {
                    depth--;
                    if (depth === 0) return { content: str.slice(start, i), nextPos: i + 1 };
                }
            }
            return null;
        };
        const g1 = readBraceGroup(afterCmd);
        if (!g1) break;
        const g2 = readBraceGroup(g1.nextPos);
        if (!g2) break;
        str = str.slice(0, idx) + builder(g1.content.trim(), g2.content.trim()) + str.slice(g2.nextPos);
    }
    return str;
}

function replaceLatexOneArgCmd(input, cmdName, builder) {
    let str = String(input || '');
    const token = '\\' + cmdName;
    let safety = 0;
    while (safety++ < 40) {
        const idx = str.indexOf(token);
        if (idx === -1) break;
        let pos = idx + token.length;
        // Skip optional [n] root index
        while (pos < str.length && str[pos] === ' ') pos++;
        if (str[pos] === '[') {
            const closeBr = str.indexOf(']', pos);
            if (closeBr !== -1) pos = closeBr + 1;
            while (pos < str.length && str[pos] === ' ') pos++;
        }
        if (str[pos] !== '{') break;
        let depth = 0, start = pos + 1, end = -1;
        for (let i = pos; i < str.length; i++) {
            if (str[i] === '{') depth++;
            else if (str[i] === '}') {
                depth--;
                if (depth === 0) { end = i; break; }
            }
        }
        if (end === -1) break;
        str = str.slice(0, idx) + builder(str.slice(start, end).trim()) + str.slice(end + 1);
    }
    return str;
}

function cleanExamRawMathAndHtml(rawStr) {
    let s = String(rawStr || '');
    // Strip stray Hebrew characters if hallucinated in Arabic text
    s = s.replace(/[\u0590-\u05FF]+/g, '');
    // Repair accidental control chars when LLM JSON unescapes \frac -> \f+rac, \times -> \t+imes, \text -> \t+ext
    s = s
        .replace(/\u000c(?:rac|dfrac|tfrac)/g, '\\frac')
        .replace(/\u0009imes\b/g, '\\times')
        .replace(/\u0009ext\b/g, '\\text');
    // Decode HTML-escaped formatting tags first so literal &lt;sub&gt; doesn't show
    s = s
        .replace(/&lt;(\/?)(sub|sup|b|strong|i|em|br)\s*\/?&gt;/gi, '<$1$2>')
        .replace(/&lt;\/?(?:p|div|span|font|u|small|mark|center)[^&]*&gt;/gi, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&');

    // Convert safe HTML formatting to internal safe tokens, strip any remaining raw HTML tags
    s = s
        .replace(/<br\s*\/?>/gi, ' ')
        .replace(/<sub[^>]*>(.*?)<\/sub>/gi, '{{SUB:$1}}')
        .replace(/<sup[^>]*>(.*?)<\/sup>/gi, '{{SUP:$1}}')
        .replace(/<(?:b|strong)[^>]*>(.*?)<\/(?:b|strong)>/gi, '**$1**')
        .replace(/<[^>]+>/g, '');

    // Convert common LaTeX wrappers and math commands cleanly (multi-pass for nested braces)
    s = s
        .replace(/\\(?:text|mathrm|mathbf|mathit|operatorname|units?)\s*\{([^{}]*)\}/g, '$1')
        .replace(/\\(?:left|right|big|Big|bigg|Bigg)\b/g, '')
        .replace(/\\(?:quad|qquad|,|;|:|!)/g, ' ');

    s = replaceLatexTwoArgCmd(s, 'dfrac', (a, b) => `{{FRAC:${a}|${b}}}`);
    s = replaceLatexTwoArgCmd(s, 'tfrac', (a, b) => `{{FRAC:${a}|${b}}}`);
    s = replaceLatexTwoArgCmd(s, 'frac', (a, b) => `{{FRAC:${a}|${b}}}`);
    s = replaceLatexOneArgCmd(s, 'sqrt', (a) => `{{SQRT:${a}}}`);
    s = replaceLatexOneArgCmd(s, 'vec', (a) => a + '\u20d7');
    s = replaceLatexOneArgCmd(s, 'bar', (a) => a);
    s = replaceLatexOneArgCmd(s, 'overline', (a) => a);

    const symbolMap = {
        '\\times': ' × ',
        '\\cdot': ' · ',
        '\\div': ' ÷ ',
        '\\pm': ' ± ',
        '\\mp': ' ∓ ',
        '\\neq': ' ≠ ',
        '\\ne': ' ≠ ',
        '\\leq': ' ≤ ',
        '\\le': ' ≤ ',
        '\\geq': ' ≥ ',
        '\\ge': ' ≥ ',
        '\\approx': ' ≈ ',
        '\\equiv': ' ≡ ',
        '\\propto': ' ∝ ',
        '\\infty': ' ∞ ',
        '\\rightarrow': ' → ',
        '\\Rightarrow': ' ⇒ ',
        '\\leftarrow': ' ← ',
        '\\leftrightarrow': ' ↔ ',
        '\\to': ' → ',
        '\\Omega': 'Ω',
        '\\omega': 'ω',
        '\\mu': 'μ',
        '\\alpha': 'α',
        '\\beta': 'β',
        '\\gamma': 'γ',
        '\\Delta': 'Δ',
        '\\delta': 'δ',
        '\\theta': 'θ',
        '\\pi': 'π',
        '\\rho': 'ρ',
        '\\lambda': 'λ',
        '\\phi': 'φ',
        '\\sigma': 'σ',
        '\\epsilon': 'ε',
        '\\varepsilon': 'ε',
        '\\circ': '°',
        '\\degree': '°',
        '\\angle': '∠',
        '\\perp': '⊥',
        '\\parallel': '∥',
        '\\triangle': '△'
    };
    for (const [cmd, rep] of Object.entries(symbolMap)) {
        const escapedCmd = cmd.replace(/\\/g, '\\\\');
        s = s.replace(new RegExp(escapedCmd + '(?![A-Za-z])', 'g'), rep);
    }

    // Subscripts & superscripts inside formulas (e.g. V_{1}, V_1, 10^{-3}, x^2, H_2O)
    s = s
        .replace(/([A-Za-z0-9\)\]])\s*_\s*\{([^{}]+)\}/g, '$1{{SUB:$2}}')
        .replace(/([A-Za-z0-9\)\]])_([A-Za-z0-9\+\-]{1,6})/g, '$1{{SUB:$2}}')
        .replace(/([A-Za-z0-9\)\]])\s*\^\s*\{\\circ\}|\^°/g, '$1°')
        .replace(/([A-Za-z0-9\)\]])\s*\^\s*\{([^{}]+)\}/g, '$1{{SUP:$2}}')
        .replace(/([A-Za-z0-9\)\]])\^([A-Za-z0-9\+\-]{1,6})/g, '$1{{SUP:$2}}');

    // Remove dollar math delimiters ($..$, $$..$$) and \( \) \[ \] and stray backslashes before punctuation
    s = s
        .replace(/\$\$([\s\S]*?)\$\$/g, '$1')
        .replace(/\$([^$\n]+?)\$/g, '$1')
        .replace(/\\([\(\)\[\]])/g, '')
        .replace(/\$/g, '')
        .replace(/[ \t]{2,}/g, ' ');

    return s;
}

function stripExamTokensToPlainText(str) {
    const subDigits = { '0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉','+':'₊','-':'₋' };
    const supDigits = { '0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻' };
    const toUnicodeSub = (t) => /^[0-9+\-]+$/.test(t) ? t.split('').map(c => subDigits[c] || c).join('') : t;
    const toUnicodeSup = (t) => /^[0-9+\-]+$/.test(t) ? t.split('').map(c => supDigits[c] || c).join('') : ('^' + t);
    let out = cleanExamRawMathAndHtml(str);
    out = out
        .replace(/\{\{FRAC:([^{}|]+)\|([^{}]+)\}\}/g, (_, a, b) => (/^[A-Za-z0-9.\u0660-\u0669]+$/.test(a.trim()) && /^[A-Za-z0-9.\u0660-\u0669]+$/.test(b.trim())) ? `${a.trim()}/${b.trim()}` : `(${a.trim()})/(${b.trim()})`)
        .replace(/\{\{SQRT:([^{}]+)\}\}/g, (_, a) => `√(${a.trim()})`)
        .replace(/\{\{SUB:([^{}]+)\}\}/g, (_, a) => toUnicodeSub(a.trim()))
        .replace(/\{\{SUP:([^{}]+)\}\}/g, (_, a) => toUnicodeSup(a.trim()));
    return out;
}

function formatExamMathSafeHtml(rawStr) {
    const cleaned = cleanExamRawMathAndHtml(rawStr);
    let safe = escapeHtml(cleaned);
    safe = safe.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    let guard = 0;
    while (/\{\{(?:FRAC|SQRT|SUB|SUP):/.test(safe) && guard++ < 10) {
        safe = safe
            .replace(/\{\{FRAC:([^{}|]+)\|([^{}]+)\}\}/g, (_, num, den) =>
                `<span class="math-expr"><span class="math-frac"><span class="math-frac-num">${num.trim()}</span><span class="math-frac-den">${den.trim()}</span></span></span>`
            )
            .replace(/\{\{SQRT:([^{}]+)\}\}/g, (_, body) =>
                `<span class="math-expr"><span class="math-sqrt"><span class="math-sqrt-rad">√</span><span class="math-sqrt-body">${body.trim()}</span></span></span>`
            )
            .replace(/\{\{SUB:([^{}]+)\}\}/g, (_, sub) => `<sub dir="ltr">${sub.trim()}</sub>`)
            .replace(/\{\{SUP:([^{}]+)\}\}/g, (_, sup) => `<sup dir="ltr">${sup.trim()}</sup>`);
    }
    return safe;
}

function sanitizeAiExamSections(rawQuestionsPart, rawAnswerPart) {
    const toAsciiDigits = (s) => String(s || '').replace(/[٠-٩]/g, d => '0123456789'['٠١٢٣٤٥٦٧٨٩'.indexOf(d)]);
    let qLines = String(rawQuestionsPart || '').replace(/\r\n?/g, '\n').split('\n');

    // Drop conversational preamble lines before Question 1 (e.g. "أهلاً بك يا بطل، بصفتي موجهاً أول...")
    const firstQIdx = qLines.findIndex(line => {
        const clean = line.replace(/\*\*/g, '').trim();
        return /^(?:س\s*)?[1١]\s*[\.\-\)\:\u061B]\s*\S/.test(clean) && !/مقدمه|مقدمة|توجيه/i.test(clean);
    });
    if (firstQIdx > 0) {
        const keptBefore = qLines.slice(0, firstQIdx).filter(line => {
            const clean = line.replace(/\*\*/g, '').trim();
            if (!clean) return false;
            if (/أهلاً|اهلا|مرحباً|مرحبا|بصفتي|يسعدني|بكل سرور|عزيزي|يا بطل|يا أبطال|تفضل|إليك|اليك|نتمنى|بالتوفيق|بناءً على طلبك|بصفتي موجها/i.test(clean)) {
                return false;
            }
            return /^(?:#{1,4}\s*)?(?:أولاً|القسم\s+الأول|السؤال\s+الأول)\b/.test(clean);
        });
        qLines = [...keptBefore, ...qLines.slice(firstQIdx)];
    }

    // Strip conversational outro at the end of questions
    while (qLines.length > 0) {
        const lastClean = qLines[qLines.length - 1].replace(/\*\*/g, '').trim();
        if (!lastClean || /^(?:أتمنى|بالتوفيق|مع تحياتي|انتهى|انتهت الأسئلة|إذا كنت|هل تريد)/i.test(lastClean)) {
            qLines.pop();
        } else {
            break;
        }
    }

    const cleanedQuestionsPart = qLines
        .map(line => cleanExamRawMathAndHtml(line))
        .join('\n')
        .trim();

    let aLines = String(rawAnswerPart || '').replace(/\r\n?/g, '\n').split('\n')
        .filter(line => !/^(?:أهلاً|اهلا|بالتوفيق|مع أطيب|أتمنى لك|مرحباً)/i.test(line.replace(/\*\*/g, '').trim()));
    let cleanedAnswerPart = aLines.map(line => cleanExamRawMathAndHtml(line)).join('\n').trim();

    // Reconcile any answer-key letter contradicting its own scientific explanation
    try {
        const parsedQs = parseExamTextToQuestions(stripExamTokensToPlainText(cleanedQuestionsPart), stripExamTokensToPlainText(cleanedAnswerPart));
        if (parsedQs && parsedQs.length) {
            const letters = ['أ', 'ب', 'ج', 'د'];
            const letterMap = { 'أ': 0, 'ا': 0, 'إ': 0, 'آ': 0, 'A': 0, 'ب': 1, 'B': 1, 'ج': 2, 'C': 2, 'د': 3, 'D': 3 };
            cleanedAnswerPart = cleanedAnswerPart.split('\n').map(line => {
                const lineTrim = line.trim();
                const m = lineTrim.match(/^((?:إجابة\s*)?(?:السؤال\s*)?(?:[سج]\s*)?([\d٠-٩]+)\s*[\.\-\)\:\u061B]\s*)(.*)$/i);
                if (!m) return line;
                const qNum = parseInt(toAsciiDigits(m[2]), 10);
                const q = parsedQs[qNum - 1];
                if (!q || !Array.isArray(q.options) || !q.options.length) return line;

                const rest = m[3];
                const prefixMatch = rest.match(/^[\(\[]?\s*([أاإآبجدABCD])\s*[\)\]]?(?:\s+|$)(.*)$/i);
                const declaredExpMatch = rest.match(/(?:(?:إذن|فتكون|وبالتالي|لذلك)?\s*(?:الإجابة|الاختيار|البديل)(?:\s+(?:الصحيحة|الصحيح))?(?:\s+هي|\s+هو)?|الصحيح\s+(?:هو|هي))\s*[:\-]?\s*[\(\[]?\s*([أاإآبجدABCD])\s*[\)\]]?(?:\s|[\.\-\),]|$)/i);
                if (prefixMatch && declaredExpMatch) {
                    const prefIdx = letterMap[prefixMatch[1].toUpperCase()];
                    const expIdx = letterMap[declaredExpMatch[1].toUpperCase()];
                    if (prefIdx !== undefined && expIdx !== undefined && prefIdx !== expIdx && q.options[expIdx]) {
                        const chosenLetter = letters[expIdx];
                        const sepMatch = rest.match(/(—|-\s*التفسير|التفسير\s*:|الشرح\s*:|:\s)/);
                        const sepIdx = sepMatch ? sepMatch.index : -1;
                        const tailExplanation = sepIdx >= 0 ? rest.slice(sepIdx) : '';
                        return `${m[1]}(${chosenLetter}) ${q.options[expIdx]}${tailExplanation ? (' ' + tailExplanation.trim()) : ''}`.trim();
                    }
                }
                return line;
            }).join('\n');
        }
    } catch (reconcileErr) {
        console.warn('Answer reconciliation skipped:', reconcileErr);
    }

    return {
        questionsPart: cleanedQuestionsPart,
        answerPart: cleanedAnswerPart
    };
}

function formatTeacherExamAnswersHtml(answerPart) {
    return String(answerPart || '')
        .replace(/\r\n?/g, '\n')
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean)
        .map(line => `<div style="margin-bottom: 6px;">${formatExamMathSafeHtml(line)}</div>`)
        .join('');
}

function formatTeacherExamQuestionsHtml(questionsPart) {
    const rawLines = String(questionsPart || '').replace(/\r\n?/g, '\n').split('\n');
    const normalizeDigits = (s) => s.replace(/[٠-٩]/g, (d) => '0123456789'['٠١٢٣٤٥٦٧٨٩'.indexOf(d)]);

    const qStartRe = /^(?:\*{1,2})?\s*(?:س\s*)?([\d٠-٩]+)\s*[\.\-\)\:\u061B]\s*(.+)$/;
    const choiceSingleRe = /^\(?([أاببججد])(?:[\)\.\-]|\s+)\s*(.+)$/;
    const choiceMultiSplitRe = /(?=\([أاببججد](?:\)|\s+)\s*)/g;
    const sectionRe = /^(?:#{1,4}\s*(.+)|((?:أولاً|ثانياً|ثالثاً|رابعاً|خامساً|السؤال\s+(?:الأول|الثاني|الثالث|الرابع|الخامس)|القسم\s+(?:الأول|الثاني|الثالث|الرابع))(?:\s*[:\-–].*)?))$/;

    const htmlParts = [];
    let currentQ = null;

    const flushQuestion = () => {
        if (!currentQ) return;
        const allShort = currentQ.choices.length >= 2 && currentQ.choiceTextLengths && currentQ.choiceTextLengths.every(len => len <= 18);
        const choicesClass = allShort ? 'exam-question-choices compact-4col' : 'exam-question-choices';
        const choicesHtml = currentQ.choices.length
            ? `<div class="${choicesClass}">${currentQ.choices.join('')}</div>`
            : '';
        const extrasHtml = currentQ.extras.length
            ? `<div class="exam-question-extras">${currentQ.extras.join('')}</div>`
            : '';
        htmlParts.push(
            `<div class="exam-question-block">` +
                `<div class="exam-question-stem"><span class="exam-q-badge">س ${escapeHtml(currentQ.num)}</span><span class="exam-q-text">${currentQ.stemHtml}</span></div>` +
                extrasHtml +
                choicesHtml +
            `</div>`
        );
        currentQ = null;
    };

    for (const rawLine of rawLines) {
        const line = rawLine.trim();
        if (!line) continue;

        let unwrapped = line;
        if (unwrapped.startsWith('**') && unwrapped.endsWith('**') && unwrapped.indexOf('**', 2) === unwrapped.length - 2) {
            unwrapped = unwrapped.slice(2, -2).trim();
        }
        const cleanForMatch = unwrapped.replace(/\*\*/g, '').trim();

        const qMatch = cleanForMatch.match(qStartRe);
        if (qMatch) {
            const numVal = parseInt(normalizeDigits(qMatch[1]), 10);
            if (numVal >= 1 && numVal <= 200) {
                const stemRaw = unwrapped
                    .replace(/^(?:\*{1,2})?\s*(?:س\s*)?[\d٠-٩]+\s*[\.\-\)\:\u061B]\s*(?:\*{1,2})?\s*/, '')
                    .trim();
                flushQuestion();
                currentQ = {
                    num: String(numVal),
                    stemHtml: formatExamMathSafeHtml(stripPictographsForPrint(stemRaw || qMatch[2].trim())),
                    extras: [],
                    choices: [],
                    choiceTextLengths: []
                };
                continue;
            }
        }

        const isChoiceLine = /^\([أاببججد]\)/.test(cleanForMatch) || /^\([أاببججد]\s+\S/.test(cleanForMatch) || /^[أاببججد][\)\-]\s+/.test(cleanForMatch);
        const secMatch = !isChoiceLine ? cleanForMatch.match(sectionRe) : null;
        if (secMatch) {
            flushQuestion();
            const headingText = (secMatch[1] || secMatch[2] || cleanForMatch).trim();
            if (headingText) {
                htmlParts.push(`<h4 class="exam-section-heading">${formatExamMathSafeHtml(headingText)}</h4>`);
                continue;
            }
        }

        if (isChoiceLine || /\([أاببججد]\)/.test(cleanForMatch)) {
            const segments = /\([أاببججد]\)/.test(cleanForMatch)
                ? unwrapped.split(choiceMultiSplitRe).map(s => s.trim()).filter(Boolean)
                : [unwrapped];
            let matchedChoice = false;
            for (const seg of segments) {
                const segClean = seg.replace(/\*\*/g, '').trim();
                const cm = segClean.match(choiceSingleRe);
                if (cm && (/^\([أاببججد](?:\)|\s+)/.test(segClean) || /^[أاببججد][\)\-]\s+/.test(segClean))) {
                    matchedChoice = true;
                    const letter = cm[1] === 'ا' ? 'أ' : cm[1];
                    const optBody = seg.replace(/^(?:\*{1,2})?(?:\([أاببججد](?:\)|\s+)|[أاببججد][\)\-])\s*(?:\*{1,2})?\s*/, '').trim();
                    const cleanChoiceBody = stripPictographsForPrint(optBody || cm[2].trim());
                    const choiceHtml = `<div class="exam-question-choice"><strong class="exam-choice-letter">(${escapeHtml(letter)})</strong> <span>${formatExamMathSafeHtml(cleanChoiceBody)}</span></div>`;
                    if (currentQ) {
                        currentQ.choices.push(choiceHtml);
                        currentQ.choiceTextLengths.push(stripExamTokensToPlainText(cleanChoiceBody).length);
                    } else {
                        htmlParts.push(choiceHtml);
                    }
                }
            }
            if (matchedChoice) continue;
        }

        // Ignore greeting chatter even if mixed inside body before first Q
        if (!currentQ && /أهلاً|اهلا|مرحباً|بصفتي|يا بطل|تفضل|إليك الامتحان/i.test(cleanForMatch)) {
            continue;
        }

        const safeLineHtml = formatExamMathSafeHtml(unwrapped);
        if (currentQ) {
            currentQ.extras.push(`<div class="exam-question-extra">${safeLineHtml}</div>`);
        } else {
            htmlParts.push(`<p class="exam-intro-line">${safeLineHtml}</p>`);
        }
    }

    flushQuestion();
    return htmlParts.join('\n');
}
window.formatTeacherExamQuestionsHtml = formatTeacherExamQuestionsHtml;
window.sanitizeAiExamSections = sanitizeAiExamSections;
window.formatExamMathSafeHtml = formatExamMathSafeHtml;
window.examTextHasMissingDiagramRef = examTextHasMissingDiagramRef;

(function initPrintSheetHelpers() {
    const ALL_PRINT_CLASSES = [
        'printing-exam-sheet',
        'printing-lesson-sheet',
        'printing-cert-sheet',
        'printing-schedule-sheet',
        'printing-schedule-ai-sheet',
        'printing-backlog-sheet',
        'printing-attendance-sheet',
        'printing-teacher-schedule-sheet',
        'printing-student-result-sheet',
        'printing-not-submitted-sheet'
    ];
    function clearPrintClasses() {
        document.body.classList.remove(...ALL_PRINT_CLASSES);
    }
    function detectActivePrintClass() {
        const certModal = document.getElementById('teacher-certificate-modal');
        if (certModal && getComputedStyle(certModal).display !== 'none') return 'printing-cert-sheet';
        const schedPage = document.getElementById('schedule');
        if (schedPage && schedPage.classList.contains('active-page') && getComputedStyle(schedPage).display !== 'none') {
            const aiSched = document.getElementById('schedule-ai-result');
            if (aiSched && getComputedStyle(aiSched).display !== 'none') return 'printing-schedule-ai-sheet';
            return 'printing-schedule-sheet';
        }
        const backlogPage = document.getElementById('backlog');
        if (backlogPage && backlogPage.classList.contains('active-page') && getComputedStyle(backlogPage).display !== 'none') {
            const aiBacklog = document.getElementById('backlog-ai-result');
            if (aiBacklog && getComputedStyle(aiBacklog).display !== 'none') return 'printing-backlog-sheet';
        }
        const teacherDash = document.getElementById('teacher-dashboard');
        const examPane = document.getElementById('teacher-pane-exams');
        const teacherVisible = teacherDash && teacherDash.classList.contains('active-page') && getComputedStyle(teacherDash).display !== 'none';
        const examPaneVisible = examPane && examPane.classList.contains('active') && getComputedStyle(examPane).display !== 'none';
        if (teacherVisible && examPaneVisible) {
            const lessonSubpane = document.getElementById('subpane-lesson-planner');
            const lessonRes = document.getElementById('tlesson-result-container');
            if (lessonSubpane && getComputedStyle(lessonSubpane).display !== 'none' && lessonRes && getComputedStyle(lessonRes).display !== 'none') {
                return 'printing-lesson-sheet';
            }
            const examRes = document.getElementById('texam-result-container');
            if (examRes && getComputedStyle(examRes).display !== 'none') {
                return 'printing-exam-sheet';
            }
        }
        return '';
    }
    window.prepareSheetForPrint = function(explicitClass) {
        clearPrintClasses();
        const cls = explicitClass || detectActivePrintClass();
        if (cls) document.body.classList.add(cls);
    };
    window.addEventListener('beforeprint', () => {
        const alreadySet = ALL_PRINT_CLASSES.some(c => document.body.classList.contains(c));
        if (!alreadySet) window.prepareSheetForPrint();
    });
    window.addEventListener('afterprint', clearPrintClasses);
    window.printTeacherExam = function() {
        const sheetEl = document.getElementById('printable-exam-sheet');
        if (!sheetEl || !(document.getElementById('exam-questions-content')?.innerText || '').trim()) {
            return alert('ولّد الامتحان أولاً قبل المعاينة والطباعة.');
        }
        const clone = sheetEl.cloneNode(true);
        clone.querySelectorAll('.no-print').forEach(el => el.remove());
        if (typeof window.openPrintPreviewModal === 'function') {
            window.openPrintPreviewModal({
                title: 'معاينة ورقة الامتحان قبل الطباعة (A4)',
                meta: (document.getElementById('exam-print-subject')?.innerText || '') + ' • ' + (document.getElementById('exam-print-total-score')?.innerText || ''),
                printClass: 'printing-exam-sheet',
                html: clone.outerHTML
            });
            return true;
        }
        window.prepareSheetForPrint('printing-exam-sheet');
        window.print();
    };
})();

// =====================================================================
// 📅 MODULE: SCHEDULE & BACKLOG EXPORT / PRINT / WHATSAPP ACTIONS
// =====================================================================
async function exportPrintableElementAsImage({ sourceEl, title, subtitle, filename }) {
    if (!sourceEl) {
        alert('تعذر العثور على المحتوى المطلوب تصديره.');
        return false;
    }
    const textContent = (sourceEl.textContent || '').trim();
    if (!textContent) {
        alert('المحتوى فارغ حالياً! أضف بيانات أو أنشئ الخطة أولاً.');
        return false;
    }
    if (typeof html2canvas !== 'function') {
        alert('أداة تصدير الصور غير جاهزة حالياً. يمكنك استخدام زر الطباعة وحفظها كملف PDF.');
        return false;
    }

    const host = document.createElement('div');
    host.dir = 'rtl';
    host.style.cssText = 'position:fixed;left:-99999px;top:0;width:820px;background:#ffffff;color:#0f172a;padding:28px 32px;font-family:Tajawal,Arial,sans-serif;border-radius:16px;box-sizing:border-box;z-index:-1;';
    const header = document.createElement('div');
    header.style.cssText = 'border-bottom:2px solid #0284c7;padding-bottom:12px;margin-bottom:18px;display:flex;justify-content:space-between;align-items:center;';
    header.innerHTML =
        '<div>' +
            '<div style="font-size:1.35rem;font-weight:900;color:#0369a1;">' + escapeHtml(title || 'تطبيق المذاكرة المتكاملة') + '</div>' +
            (subtitle ? '<div style="font-size:0.86rem;color:#475569;margin-top:3px;">' + escapeHtml(subtitle) + '</div>' : '') +
        '</div>' +
        '<div style="font-size:0.8rem;color:#64748b;text-align:left;">' + escapeHtml(new Date().toLocaleDateString('ar-EG')) + '</div>';

    const bodyClone = sourceEl.cloneNode(true);
    bodyClone.querySelectorAll('button, .no-print').forEach(el => el.remove());
    bodyClone.style.cssText = 'color:#0f172a;background:transparent;width:100%;max-height:none;overflow:visible;';
    // Ensure cloned cards/lists have legible light-surface contrast
    if (bodyClone.id === 'schedule-grid') {
        bodyClone.style.display = 'grid';
        bodyClone.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
        bodyClone.style.gap = '12px';
        bodyClone.querySelectorAll('.day-card').forEach(c => {
            c.style.cssText = 'background:#f8fafc;color:#0f172a;border:1.5px solid #cbd5e1;border-radius:12px;padding:12px;';
        });
        bodyClone.querySelectorAll('.day-card h3').forEach(h => {
            h.style.cssText = 'color:#0369a1;margin:0 0 8px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;font-size:1.05rem;';
        });
        bodyClone.querySelectorAll('.list-item').forEach(li => {
            li.style.cssText = 'background:#ffffff;color:#0f172a;border:1px solid #e2e8f0;border-right:4px solid #0284c7;border-radius:8px;padding:8px 10px;margin-bottom:6px;list-style:none;';
        });
    } else {
        bodyClone.querySelectorAll('*').forEach(node => {
            if (node.style) {
                node.style.color = '#0f172a';
                if (node.tagName === 'H1' || node.tagName === 'H2' || node.tagName === 'H3') {
                    node.style.color = '#0369a1';
                }
            }
        });
    }

    host.appendChild(header);
    host.appendChild(bodyClone);
    document.body.appendChild(host);

    try {
        const canvas = await html2canvas(host, {
            backgroundColor: '#ffffff',
            scale: 2,
            useCORS: true,
            logging: false
        });
        const dataUrl = canvas.toDataURL('image/png');
        const pngBlob = await new Promise(resolve => {
            if (typeof canvas.toBlob === 'function') {
                canvas.toBlob(b => resolve(b), 'image/png');
            } else {
                resolve(null);
            }
        }) || (() => {
            const parts = dataUrl.split(',');
            const bin = atob(parts[1] || '');
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            return new Blob([bytes], { type: 'image/png' });
        })();

        const targetName = String(filename || 'study-plan.png').endsWith('.png')
            ? String(filename || 'study-plan.png')
            : (String(filename || 'study-plan') + '.png');
        const blobUrl = URL.createObjectURL(pngBlob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = targetName;
        link.rel = 'noopener';
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        setTimeout(() => {
            try { link.remove(); } catch (e) {}
            try { URL.revokeObjectURL(blobUrl); } catch (e) {}
        }, 5000);

        window.lastExportedImageDataUrl = dataUrl;
        return true;
    } catch (err) {
        console.error('Image export failed:', err);
        alert('تعذر حفظ الصورة حالياً. يمكنك استخدام زر الطباعة وحفظها كملف PDF.');
        return false;
    } finally {
        host.remove();
    }
}

function shareTextReportToWhatsApp(text, emptyMessage) {
    const clean = String(text || '').trim();
    if (!clean) {
        alert(emptyMessage || 'المحتوى فارغ حالياً!');
        return false;
    }
    const shareUrl = 'https://api.whatsapp.com/send?text=' + encodeURIComponent(clean);
    window.lastSharedWhatsAppText = clean;
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(clean).catch(() => {});
        }
    } catch (e) {}
    window.open(shareUrl, '_blank');
    return true;
}

function buildWeeklyScheduleSummaryText() {
    if (!Array.isArray(classes) || classes.length === 0) return '';
    const userName = localStorage.getItem('study_username') || 'الطالب';
    let out = '📅 جدول الدروس الأسبوعي — ' + userName + '\n━━━━━━━━━━━━━━━━━━\n\n';
    daysOfWeek.forEach((dayName, idx) => {
        const dayClasses = classes.filter(c => String(c.day) === String(idx)).sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
        if (dayClasses.length > 0) {
            out += '📌 ' + dayName + ':\n';
            dayClasses.forEach(cls => {
                const sub = typeof getSubject === 'function' ? getSubject(cls.subjectId) : null;
                const subName = sub ? sub.name : 'مادة دراسية';
                const parts = String(cls.time || '00:00').split(':');
                const hRaw = parseInt(parts[0], 10) || 0;
                const h12 = hRaw % 12 || 12;
                const ampm = hRaw >= 12 ? 'م' : 'ص';
                out += '  • ' + subName + ' — ⏰ ' + h12 + ':' + (parts[1] || '00') + ' ' + ampm + '\n';
            });
            out += '\n';
        }
    });
    out += '✨ من تطبيق المذاكرة المتكاملة';
    return out;
}

window.exportScheduleAsImage = async function() {
    const grid = document.getElementById('schedule-grid');
    if (!Array.isArray(classes) || classes.length === 0) {
        alert('جدول الدروس فارغ حالياً! أضف درسك الأول لتنزيله كصورة.');
        return false;
    }
    return await exportPrintableElementAsImage({
        sourceEl: grid,
        title: 'جدول الدروس الأسبوعي',
        subtitle: localStorage.getItem('study_username') || '',
        filename: 'جدول-الدروس-الاسبوعي.png'
    });
};

window.shareWeeklyScheduleToWhatsApp = function() {
    const text = buildWeeklyScheduleSummaryText();
    return shareTextReportToWhatsApp(text, 'جدول الدروس فارغ حالياً! أضف درسك الأول للمشاركة.');
};

window.printSchedule = function() {
    if (!Array.isArray(classes) || classes.length === 0) {
        alert('جدول الدروس فارغ حالياً! أضف درسك الأول قبل الطباعة.');
        return false;
    }
    const grid = document.getElementById('schedule-grid');
    if (grid && typeof window.openPrintPreviewModal === 'function') {
        window.openPrintPreviewModal({
            title: 'معاينة جدول الدروس الأسبوعي (A4)',
            meta: 'عدد الحصص: ' + classes.length,
            printClass: 'printing-schedule-sheet',
            html: '<h2 style="margin:0 0 12px; color:#0369a1;">جدول الدروس الأسبوعي</h2>' + grid.outerHTML
        });
        return true;
    }
    if (typeof window.prepareSheetForPrint === 'function') window.prepareSheetForPrint('printing-schedule-sheet');
    window.print();
    return true;
};

window.exportScheduleAiAsImage = async function() {
    const content = document.getElementById('schedule-ai-content');
    const wrap = document.getElementById('schedule-ai-result');
    if (!wrap || wrap.style.display === 'none' || !(content?.textContent || '').trim()) {
        alert('أنشئ جدول المذاكرة الذكي أولاً لتنزيله كصورة.');
        return false;
    }
    return await exportPrintableElementAsImage({
        sourceEl: content,
        title: 'جدول المذاكرة الذكي',
        subtitle: 'خطة متوازنة بنظام البومودورو والتركيز العالي',
        filename: 'جدول-المذاكرة-الذكي.png'
    });
};

window.shareCurrentAiScheduleToWhatsApp = function() {
    const content = document.getElementById('schedule-ai-content');
    const wrap = document.getElementById('schedule-ai-result');
    const text = (wrap && wrap.style.display !== 'none' && content) ? ('📅 جدول المذاكرة الذكي:\n\n' + content.innerText.trim()) : '';
    return shareTextReportToWhatsApp(content && content.innerText.trim() ? text : '', 'أنشئ جدول المذاكرة الذكي أولاً لمشاركته.');
};

window.printScheduleAi = function() {
    const content = document.getElementById('schedule-ai-content');
    const wrap = document.getElementById('schedule-ai-result');
    if (!wrap || wrap.style.display === 'none' || !(content?.textContent || '').trim()) {
        alert('أنشئ جدول المذاكرة الذكي أولاً قبل الطباعة.');
        return false;
    }
    if (typeof window.openPrintPreviewModal === 'function') {
        window.openPrintPreviewModal({
            title: 'معاينة جدول المذاكرة الذكي (A4)',
            meta: 'جدول المذاكرة المقترح جاهز للطباعة أو الحفظ PDF',
            printClass: 'printing-schedule-ai-sheet',
            html: content.innerHTML
        });
        return true;
    }
    if (typeof window.prepareSheetForPrint === 'function') window.prepareSheetForPrint('printing-schedule-ai-sheet');
    window.print();
    return true;
};

window.exportBacklogPlanAsImage = async function() {
    const content = document.getElementById('backlog-ai-content');
    const wrap = document.getElementById('backlog-ai-result');
    if (!wrap || wrap.style.display === 'none' || !(content?.textContent || '').trim()) {
        alert('ولّد خطة لمّ المتراكم أولاً لتنزيلها كصورة.');
        return false;
    }
    return await exportPrintableElementAsImage({
        sourceEl: content,
        title: 'خطة لمّ المتراكم الذكية',
        subtitle: 'جاهزة للتنفيذ التدريجي دون ضغط',
        filename: 'خطة-لم-المتراكم.png'
    });
};

window.shareCurrentBacklogPlanToWhatsApp = function() {
    const content = document.getElementById('backlog-ai-content');
    const wrap = document.getElementById('backlog-ai-result');
    const text = (wrap && wrap.style.display !== 'none' && content && content.innerText.trim()) ? ('✨ خطة لمّ المتراكم الذكية:\n\n' + content.innerText.trim()) : '';
    return shareTextReportToWhatsApp(text, 'ولّد خطة لمّ المتراكم أولاً لمشاركتها.');
};

window.printBacklogPlan = function() {
    const content = document.getElementById('backlog-ai-content');
    const wrap = document.getElementById('backlog-ai-result');
    if (!wrap || wrap.style.display === 'none' || !(content?.textContent || '').trim()) {
        alert('ولّد خطة لمّ المتراكم أولاً قبل الطباعة.');
        return false;
    }
    if (typeof window.openPrintPreviewModal === 'function') {
        window.openPrintPreviewModal({
            title: 'معاينة خطة لمّ المتراكم الذكية (A4)',
            meta: 'خطة علاج المتراكم جاهزة للطباعة أو الحفظ PDF',
            printClass: 'printing-backlog-sheet',
            html: content.innerHTML
        });
        return true;
    }
    if (typeof window.prepareSheetForPrint === 'function') window.prepareSheetForPrint('printing-backlog-sheet');
    window.print();
    return true;
};

window.printTeacherLessonPlan = function() {
    const sheet = document.getElementById('printable-lesson-sheet');
    if (sheet && typeof window.openPrintPreviewModal === 'function') {
        window.openPrintPreviewModal({
            title: 'معاينة كشف تحضير الدرس (A4)',
            meta: 'راجع الخطة وتوقيع المعلم قبل الطباعة',
            printClass: 'printing-lesson-sheet',
            html: sheet.innerHTML
        });
        return true;
    }
    if (typeof window.prepareSheetForPrint === 'function') window.prepareSheetForPrint('printing-lesson-sheet');
    window.print();
};

window.copyTeacherLessonPlan = function() {
    const sheet = document.getElementById('printable-lesson-sheet');
    if (!sheet) return;
    const text = sheet.innerText;
    navigator.clipboard.writeText(text).then(() => {
        alert('تم نسخ خطة تحضير الدرس بالكامل إلى الحافظة! 📋\nيمكنك لصقها الآن في برنامج Word والتعديل عليها بحرية.');
    }).catch(() => {
        prompt('انسخ نص التحضير:', text);
    });
};

window.shareTeacherLessonPlanWhatsApp = function() {
    const subject = document.getElementById('tlesson-subject')?.value || 'المادة';
    const title = document.getElementById('tlesson-title')?.value || 'الدرس';
    const teacherName = localStorage.getItem('study_username') || 'معلم المادة';
    const text = document.getElementById('printable-lesson-sheet')?.innerText || '';

    const summary = text.split('\n').slice(0, 15).join('\n');

    const msg = encodeURIComponent(
        `📝 خطة تحضير درس: ${title} (${subject})\n` +
        `👨‍🏫 إعداد الأستاذ: ${teacherName}\n` +
        `------------------------------------\n\n` +
        summary + `\n\n... (باقي تفاصيل الدرس في كشف التحضير المعتمد) 🌟`
    );
    window.open(`https://api.whatsapp.com/send?text=${msg}`, '_blank');
};


// =====================================================================
// 🎯 MODULE: LIVE ONLINE EXAM PLATFORM & STUDENT SUBMISSIONS
// =====================================================================

window.currentLiveOnlineExam = null;
window.currentExamQIndex = 0;
window.currentExamStudentAnswers = {};
window.currentExamTimerInterval = null;
window.currentExamTimeRemaining = 0;
window.currentExamStartTime = null;
window.currentExamStudentSession = null;
window.currentPublishedExamObj = null;
window.lastStudentSubmission = null;

// Helper to get published exams
window.getPublishedExams = function() {
    try {
        const raw = localStorage.getItem('study_published_exams');
        return raw ? JSON.parse(raw) : [];
    } catch(e) {
        return [];
    }
};

window.savePublishedExams = function(list) {
    localStorage.setItem('study_published_exams', JSON.stringify(list));
};

function extractPlainTextPreservingBreaks(el) {
    if (!el) return '';
    const html = el.innerHTML || '';
    if (!html) return (el.textContent || '').trim();
    const withBreaks = html
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(?:div|p|li|tr|h[1-6])>/gi, '\n');
    const tmp = document.createElement('div');
    tmp.innerHTML = withBreaks;
    return (tmp.textContent || '').replace(/\n{2,}/g, '\n').trim();
}

// Helper to serialize formatted DOM questions cleanly if raw markdown is absent/edited
function extractExamTextFromDom() {
    const qBox = document.getElementById('exam-questions-content');
    if (!qBox) return '';
    const blocks = qBox.querySelectorAll('.exam-question-block');
    if (!blocks.length) {
        return extractPlainTextPreservingBreaks(qBox);
    }
    const lines = [];
    blocks.forEach((blk, idx) => {
        const badge = (blk.querySelector('.exam-q-badge')?.textContent || '').trim() || ('س ' + (idx + 1));
        const stem = (blk.querySelector('.exam-q-text')?.textContent || '').trim();
        const qNumMatch = badge.match(/[\d٠-٩]+/);
        const qNum = qNumMatch ? qNumMatch[0] : String(idx + 1);
        lines.push(qNum + '. ' + stem);
        blk.querySelectorAll('.exam-question-extra').forEach(ex => {
            const t = (ex.textContent || '').trim();
            if (t) lines.push(t);
        });
        blk.querySelectorAll('.exam-question-choice').forEach(ch => {
            const letter = (ch.querySelector('.exam-choice-letter')?.textContent || '').trim();
            const bodyEl = ch.querySelector('span');
            const body = (bodyEl ? bodyEl.textContent : ch.textContent || '').trim();
            if (letter && body) {
                lines.push((letter.startsWith('(') ? letter : '(' + letter + ')') + ' ' + body);
            } else if (body) {
                lines.push(body);
            }
        });
    });
    return lines.join('\n');
}

function generateSecureExamCode(length = 8) {
    const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    const existing = new Set((typeof getPublishedExams === 'function' ? getPublishedExams() : []).map(x => String(x.code || '').toUpperCase()));
    for (let attempt = 0; attempt < 10; attempt++) {
        let randomPart = '';
        if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
            const arr = new Uint32Array(length);
            window.crypto.getRandomValues(arr);
            for (let i = 0; i < length; i++) {
                randomPart += alphabet[arr[i] % alphabet.length];
            }
        } else {
            for (let i = 0; i < length; i++) {
                randomPart += alphabet[Math.floor(Math.random() * alphabet.length)];
            }
        }
        const candidate = 'EX-' + randomPart;
        if (!existing.has(candidate)) return candidate;
    }
    return 'EX-' + Date.now().toString(36).toUpperCase();
}

// 1. Publish Exam for Students
window.publishOnlineStudentExam = async function() {
    const subject = (document.getElementById('texam-subject')?.value || '').trim();
    const stage = document.getElementById('texam-stage')?.value || 'الصف الثالث الثانوي';
    const topic = (document.getElementById('texam-topic')?.value || '').trim();
    const teacherName = (document.getElementById('texam-teacher-name')?.value || '').trim() || localStorage.getItem('study_username') || 'معلم المادة';
    const duration = parseInt(document.getElementById('texam-duration')?.value || '30', 10);
    const teacherCode = (typeof window.ensureTeacherCode === 'function')
        ? window.ensureTeacherCode()
        : (localStorage.getItem('study_teacher_code') || 'T-2026');

    const phoneEl = document.getElementById('texam-phone');
    const rawPhone = phoneEl ? phoneEl.value.trim() : '';
    const phoneCheck = validateEgyptianPhone(rawPhone, { required: false });
    if (!phoneCheck.valid) {
        markFieldInvalidAndFocus(phoneEl, phoneCheck.error);
        return false;
    }

    const qBoxEl = document.getElementById('exam-questions-content');
    const domQuestionsText = extractExamTextFromDom();
    const aBoxEl = document.getElementById('exam-model-answer-content');
    const domAnswersText = extractPlainTextPreservingBreaks(aBoxEl);

    const raw = window.lastGeneratedTeacherExamRaw;
    const useRaw = raw && raw.questionsPart && qBoxEl && (!raw.htmlSnapshot || qBoxEl.innerHTML === raw.htmlSnapshot);
    const useRawAns = raw && raw.answerPart && aBoxEl && (!raw.ansSnapshot || aBoxEl.innerHTML === raw.ansSnapshot);
    const questionsText = stripExamTokensToPlainText(useRaw ? raw.questionsPart : domQuestionsText);
    const answersText = stripExamTokensToPlainText(useRawAns ? raw.answerPart : domAnswersText);

    const activeDraft = window.currentTeacherExamDraft;
    let structuredQuestions = [];
    if (activeDraft && Array.isArray(activeDraft.questions) && activeDraft.questions.length &&
        (activeDraft.sourceTextEdited || (qBoxEl && activeDraft.htmlSnapshot === qBoxEl.innerHTML))) {
        structuredQuestions = activeDraft.questions.map(q => ({
            question: q.question,
            options: Array.isArray(q.options) ? q.options.slice() : [],
            correctIndex: Number(q.correctIndex) || 0,
            explanation: q.explanation || '',
            imageData: q.imageData || ''
        }));
    } else {
        if (!questionsText || questionsText.length < 15) {
            alert('من فضلك قم بتوليد الامتحان أولاً قبل نشره للطلاب!');
            return false;
        }
        structuredQuestions = parseExamTextToQuestions(questionsText, answersText);
        if (activeDraft && Array.isArray(activeDraft.questions)) {
            structuredQuestions = structuredQuestions.map((q, idx) => ({
                ...q,
                imageData: activeDraft.questions[idx]?.imageData || ''
            }));
        }
    }

    if (!structuredQuestions.length) {
        alert('تعذر استخراج أسئلة اختيار من متعدد صالحة من الورقة الحالية. تأكد من وجود أسئلة مرقمة بخيارات واضحة.');
        return false;
    }

    // Block publish if any question's answer key contradicts its explanation
    const contradictions = typeof findExamKeyExplanationContradictions === 'function'
        ? findExamKeyExplanationContradictions(structuredQuestions)
        : [];
    if (contradictions.length > 0) {
        const summary = contradictions.map(c => 'س' + c.num + ': ' + c.reason).join('\n');
        alert('⛔ تم إيقاف النشر لوجود تعارض بين مفتاح الإجابة والشرح:\n\n' + summary + '\n\nراجع الأسئلة المحددة بالأحمر وعدّلها ثم أعد النشر.');
        if (typeof openExamReviewEditorDialog === 'function') {
            openExamReviewEditorDialog(contradictions);
        }
        return false;
    }

    const examCode = generateSecureExamCode(8);

    const examObj = {
        id: examCode,
        code: examCode,
        subject: subject || 'المادة',
        stage: stage,
        topic: topic || 'اختبار تقييم',
        teacherName: teacherName,
        teacherCode: teacherCode,
        durationMinutes: duration,
        questionsCount: structuredQuestions.length,
        questions: structuredQuestions,
        createdAt: new Date().toISOString(),
        createdFormatted: new Date().toLocaleDateString('ar-EG') + ' • ' + new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
    };

    let list = getPublishedExams();
    list.unshift(examObj);
    savePublishedExams(list);

    let cloudSynced = false;
    if (typeof db !== 'undefined' && db) {
        try {
            const usr = await ensureFirebaseAuth();
            if (usr) {
                const payloadToSync = { ...examObj, ownerUid: usr.uid || '' };
                await db.collection('published_exams').doc(examCode).set(payloadToSync);
                cloudSynced = true;
            }
        } catch(err) {
            console.log('Firestore published exam sync error:', err);
        }
    }

    const codeEl = document.getElementById('published-exam-code-disp');
    const detailsEl = document.getElementById('published-exam-details-disp');
    if (codeEl) codeEl.innerText = examCode;
    if (detailsEl) {
        detailsEl.innerText = 'مادة ' + (subject || '') + ' • ' + stage + ' • ' + structuredQuestions.length + ' أسئلة • المدة: ' + duration + ' دقيقة' +
            (cloudSynced ? ' • محفوظ سحابياً ✅' : ' • محفوظ محلياً فقط (تأكد من الاتصال بالإنترنت للمشاركة مع الطلاب)');
    }

    window.currentPublishedExamObj = examObj;

    populateLiveExamDropdown(examCode);

    openModal('exam-publish-modal');
};

function parseExamTextToQuestions(qText, aText) {
    const toAsciiDigits = (s) => String(s || '').replace(/[٠-٩]/g, d => '0123456789'['٠١٢٣٤٥٦٧٨٩'.indexOf(d)]);
    const mapChoiceLetterToIndex = (rawLetter) => {
        const l = String(rawLetter || '').trim().toUpperCase();
        if (['أ', 'ا', 'إ', 'آ', 'A'].includes(l)) return 0;
        if (['ب', 'B'].includes(l)) return 1;
        if (['ج', 'C'].includes(l)) return 2;
        if (['د', 'D'].includes(l)) return 3;
        return -1;
    };
    const stripMd = (s) => String(s || '').replace(/\*\*(.*?)\*\*/g, '$1').replace(/__(.*?)__/g, '$1').trim();

    // Expand inline options like "(أ) كذا (ب) كذا" onto separate lines cleanly
    const expanded = String(qText || '')
        .replace(/\r\n?/g, '\n')
        .replace(/\s+(?=[\(\[]?[أاإبجدABCD][\)\]]\s+)/g, '\n')
        .replace(/(س\s*[\d٠-٩]+[^\n]*)([\(\[]?[أاإبجد][\)\]])/g, '$1\n$2');

    const lines = expanded.split('\n').map(l => stripMd(l)).filter(l => l.length > 0);
    const questions = [];
    let currentQ = null;

    const qStartRe = /^(?:السؤال\s*)?(?:س\s*)?([\d٠-٩]+)\s*[\.\-\)\:\u061B]?\s*(.+)$/i;
    const choiceStartRe = /^[\(\[]?\s*([أاإبجدABCD])\s*(?:[\)\]\.\-:\u061B])\s*(.+)$/i;
    const parenChoiceRe = /^\(\s*([أاإبجدABCD])\s*\)\s*(.+)$/i;

    lines.forEach(line => {
        const normalizedLine = line;
        const cParen = normalizedLine.match(parenChoiceRe);
        const cOther = cParen || normalizedLine.match(choiceStartRe);
        if (cOther && currentQ && mapChoiceLetterToIndex(cOther[1]) !== -1) {
            const body = (cOther[2] || '').trim();
            if (body) currentQ.options.push(body);
            return;
        }

        const qMatch = normalizedLine.match(qStartRe);
        if (qMatch && !/^[\(\[]?[أاإبجدABCD][\)\]]/i.test(normalizedLine)) {
            const numVal = parseInt(toAsciiDigits(qMatch[1]), 10);
            if (numVal >= 1 && numVal <= 200) {
                if (currentQ) questions.push(currentQ);
                currentQ = {
                    num: numVal,
                    question: (qMatch[2] || line).trim(),
                    options: [],
                    correctIndex: null,
                    explanation: ''
                };
                return;
            }
        }

        if (currentQ) {
            if (currentQ.options.length === 0) {
                currentQ.question += ' ' + line;
            } else {
                currentQ.options[currentQ.options.length - 1] += ' ' + line;
            }
        }
    });

    if (currentQ) questions.push(currentQ);

    // Filter out pure section headers with no options unless they clearly hold content
    const validQuestions = questions.filter(q => q.question && q.options.length >= 2);
    if (!validQuestions.length) {
        return [];
    }

    // Build per-question answer blocks from aText (also split inline numbered answers if concatenated)
    const answerBlocksByNum = {};
    const expandedAnswers = String(aText || '')
        .replace(/\r\n?/g, '\n')
        .replace(/\s+(?=(?:إجابة\s*)?(?:السؤال\s*)?(?:[سج]\s*[\d٠-٩]+|[\d٠-٩]+(?:\.(?!\d)|[\-\)\:\u061B]))\s*(?:[\(\[]?[أاإآابجدABCD]|الإجابة|البديل|الحل))/g, '\n');
    const answerLines = expandedAnswers.split('\n').map(l => stripMd(l)).filter(Boolean);
    let activeAnsNum = null;
    answerLines.forEach(line => {
        const m = line.match(/^(?:إجابة\s*)?(?:السؤال\s*)?(?:[سج]\s*)?([\d٠-٩]+)\s*[\.\-\)\:\u061B]\s*(.*)$/i);
        if (m) {
            const n = parseInt(toAsciiDigits(m[1]), 10);
            if (n >= 1 && n <= 200) {
                activeAnsNum = n;
                answerBlocksByNum[n] = m[2] ? [m[2].trim()] : [];
                return;
            }
        }
        if (activeAnsNum !== null) {
            answerBlocksByNum[activeAnsNum].push(line);
        }
    });

    validQuestions.forEach((q, idx) => {
        const lookupNum = q.num || (idx + 1);
        const ansEntryLines = answerBlocksByNum[lookupNum] || answerBlocksByNum[idx + 1] || [];
        const ansBlock = ansEntryLines.join(' ').trim();

        let matchedIdx = -1;
        let explanation = '';

        if (ansBlock) {
            const explicitParen = ansBlock.match(/[\(\[]\s*([أاإآابجدABCD])\s*[\)\]]/i);
            const labeledLetter = ansBlock.match(/(?:الإجابة(?:\s+الصحيحة)?|الاختيار(?:\s+الصحيح)?|الصحيح|البديل|الحل)\s*[:\-]?\s*[\(\[]?\s*([أاإآبجدABCD])(?:\s*[\)\]\.\-:]|\s|$)/i);
            const leadingLetter = ansBlock.match(/^\s*([أاإآبجدABCD])(?:\s*[\)\]\.\-:]|\s|$)/i);
            const letterToken = (explicitParen && explicitParen[1]) || (labeledLetter && labeledLetter[1]) || (leadingLetter && leadingLetter[1]) || '';
            if (letterToken) {
                matchedIdx = mapChoiceLetterToIndex(letterToken);
            }

            // Fallback: match answer text against option strings if letter wasn't clear
            if (matchedIdx < 0 || matchedIdx >= q.options.length) {
                const normAns = ansBlock.replace(/[\(\)أبجدABCD:\-\.]/g, ' ').trim();
                let bestIdx = -1;
                let bestLen = 0;
                q.options.forEach((opt, optI) => {
                    const optClean = String(opt || '').trim();
                    if (optClean.length >= 2 && normAns.includes(optClean) && optClean.length > bestLen) {
                        bestIdx = optI;
                        bestLen = optClean.length;
                    }
                });
                if (bestIdx !== -1) matchedIdx = bestIdx;
            }

            // Extract clean explanation after removing prefix labels / option letter
            let exp = ansBlock
                .replace(/^(?:الإجابة(?:\s+الصحيحة)?|الاختيار(?:\s+الصحيح)?|البديل|الحل)?\s*[:\-]?\s*[\(\[]?\s*[أاإآبجدABCD]?\s*[\)\]\.\-:]?\s*/i, '')
                .replace(/^(?:التفسير|التعليل|الشرح|السبب)\s*[:\-]\s*/i, '')
                .trim();
            if (matchedIdx >= 0 && q.options[matchedIdx] && exp.startsWith(q.options[matchedIdx])) {
                exp = exp.slice(q.options[matchedIdx].length).replace(/^[\s\-\.:—•]+/, '').trim();
            }
            exp = exp.replace(/^(?:لأن|التفسير|التعليل|الشرح|السبب)\s*[:\-]\s*/i, (m) => m);
            explanation = exp;
        }

        if (matchedIdx < 0 || matchedIdx >= q.options.length) {
            matchedIdx = 0;
        }
        q.correctIndex = matchedIdx;
        q.explanation = explanation || 'وفق نموذج الإجابة المعتمد لهذا السؤال.';
        delete q.num;
    });

    return validQuestions;
}

// 2. Open Student Online Exam Modal
window.startStudentOnlineExamByInput = function() {
    window._examLaunchActive = true;
    const qOverlay = document.getElementById('welcome-quote-overlay');
    if (qOverlay) qOverlay.style.display = 'none';
    const gModal = document.getElementById('app-guide-modal');
    if (gModal) gModal.style.display = 'none';

    const input = document.getElementById('input-student-exam-code');
    const code = (input?.value || '').trim().toUpperCase();
    if (!code) {
        window._examLaunchActive = false;
        alert('من فضلك اكتب كود الامتحان أولاً (مثال: EX-K7M9P2X4)! ✍️');
        return;
    }
    openStudentExamModal(code);
};

window.openStudentExamModal = async function(examCode) {
    window._examLaunchActive = true;
    const qOverlay = document.getElementById('welcome-quote-overlay');
    if (qOverlay) qOverlay.style.display = 'none';
    const gModal = document.getElementById('app-guide-modal');
    if (gModal) gModal.style.display = 'none';

    let cleanCode = normalizeExamCodeInput(examCode);

    let exam = null;
    const list = getPublishedExams();
    exam = list.find(x => x.code === cleanCode || x.id === cleanCode);

    if (!exam && typeof db !== 'undefined' && db) {
        try {
            await ensureFirebaseAuth();
            const doc = await db.collection('published_exams').doc(cleanCode).get();
            if (doc.exists) {
                exam = doc.data();
            }
        } catch(e) {
            console.log('Error fetching published exam:', e);
        }
    }

    if (!exam) {
        window._examLaunchActive = false;
        alert('عفواً، لم نتمكن من العثور على امتحان بالكود (' + cleanCode + ')! ❌\nيرجى التأكد من كتابة الكود بشكل صحيح.');
        return;
    }

    window.currentLiveOnlineExam = exam;

    const subjBadge = document.getElementById('st-exam-subject-badge');
    const teacherBadge = document.getElementById('st-exam-teacher-badge');
    const durBadge = document.getElementById('st-exam-duration-badge');
    const nameInput = document.getElementById('st-exam-student-name');
    const stageSelect = document.getElementById('st-exam-student-stage');

    if (subjBadge) subjBadge.innerText = (exam.subject || '') + ' (' + (exam.topic || '') + ')';
    if (teacherBadge) teacherBadge.innerText = formatTeacherHonorificName(exam.teacherName, 'معلم المادة');
    if (durBadge) durBadge.innerText = (exam.durationMinutes || 30) + ' دقيقة ⏱️';

    const existingName = localStorage.getItem('study_username') || '';
    const existingStage = localStorage.getItem('study_stage') || '';
    if (nameInput && !nameInput.value && existingName && existingName !== 'طالب' && existingName !== 'المعلم') {
        nameInput.value = existingName;
    }
    if (stageSelect && existingStage) {
        stageSelect.value = existingStage;
    }

    document.getElementById('student-exam-screen-intro').style.display = 'block';
    document.getElementById('student-exam-screen-test').style.display = 'none';
    document.getElementById('student-exam-screen-result').style.display = 'none';

    openModal('student-online-exam-modal');
};

// 3. Start Active Exam Session
window.startStudentOnlineExamActiveSession = function() {
    const exam = window.currentLiveOnlineExam;
    if (!exam) return;

    const nameEl = document.getElementById('st-exam-student-name');
    const phoneEl = document.getElementById('st-exam-parent-phone');
    const name = (nameEl?.value || '').trim();
    const stage = document.getElementById('st-exam-student-stage')?.value || 'الصف السادس الابتدائي';
    const parentPhoneRaw = (phoneEl?.value || '').trim();

    if (!isValidRealPersonName(name)) {
        markFieldInvalidAndFocus(nameEl, 'من فضلك اكتب اسمك الحقيقي أولاً يا بطل! ✍️');
        return;
    }
    const phoneRes = validateEgyptianPhone(parentPhoneRaw, { required: false });
    if (!phoneRes.valid) {
        markFieldInvalidAndFocus(phoneEl, phoneRes.error);
        return;
    }

    window.currentExamStudentSession = {
        name: name,
        stage: stage,
        parentPhone: phoneRes.normalized
    };

    window.currentExamQIndex = 0;
    window.currentExamStudentAnswers = {};
    window.currentExamStartTime = Date.now();
    window.currentExamTimeRemaining = (exam.durationMinutes || 30) * 60;

    document.getElementById('student-exam-screen-intro').style.display = 'none';
    document.getElementById('student-exam-screen-test').style.display = 'block';
    document.getElementById('student-exam-screen-result').style.display = 'none';

    startExamCountdownTimer();
    renderStudentExamQuestion(0);
};

function startExamCountdownTimer() {
    if (window.currentExamTimerInterval) clearInterval(window.currentExamTimerInterval);

    const timerDisp = document.getElementById('st-exam-timer-disp');
    const timerBox = document.getElementById('st-exam-timer-box');

    const updateDisp = () => {
        const mins = Math.floor(window.currentExamTimeRemaining / 60);
        const secs = window.currentExamTimeRemaining % 60;
        const fmt = String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
        if (timerDisp) timerDisp.innerText = fmt;

        if (window.currentExamTimeRemaining <= 120) {
            if (timerBox) {
                timerBox.style.background = 'rgba(239, 68, 68, 0.2)';
                timerBox.style.borderColor = '#ef4444';
                timerBox.style.color = '#ef4444';
            }
        }
    };

    updateDisp();

    window.currentExamTimerInterval = setInterval(() => {
        window.currentExamTimeRemaining--;
        updateDisp();

        if (window.currentExamTimeRemaining <= 0) {
            clearInterval(window.currentExamTimerInterval);
            alert('انتهى الوقت المحدد للامتحان! ⏱️\nسيتم تسليم إجاباتك الآن وإظهار النتيجة.');
            submitStudentOnlineExam();
        }
    }, 1000);
}

function renderStudentExamQuestion(qIdx) {
    const exam = window.currentLiveOnlineExam;
    if (!exam || !exam.questions || exam.questions.length === 0) return;

    window.currentExamQIndex = qIdx;
    const totalQ = exam.questions.length;
    const q = exam.questions[qIdx];

    const progChip = document.getElementById('st-exam-progress-chip');
    if (progChip) progChip.innerText = 'سؤال ' + (qIdx + 1) + ' من ' + totalQ + ' 🌟';

    const qText = document.getElementById('st-exam-question-text');
    if (qText) qText.innerHTML = '<span style="background: #00e5ff; color: #020d1a; padding: 2px 10px; border-radius: 8px; margin-left: 8px; font-size: 1rem;">س ' + (qIdx + 1) + '</span> ' + formatExamMathSafeHtml(q.question);

    const imgWrap = document.getElementById('st-exam-question-image-wrap');
    const imgEl = document.getElementById('st-exam-question-image');
    if (imgWrap && imgEl) {
        if (q.imageData) {
            imgEl.src = q.imageData;
            imgWrap.style.display = 'block';
        } else {
            imgEl.removeAttribute('src');
            imgWrap.style.display = 'none';
        }
    }

    const container = document.getElementById('st-exam-choices-container');
    if (!container) return;
    container.innerHTML = '';

    const letters = ['أ', 'ب', 'ج', 'د'];
    const letterColors = ['#00e5ff', '#ffa502', '#2ed573', '#e056fd'];

    q.options.forEach((optText, optIdx) => {
        const isSelected = window.currentExamStudentAnswers[qIdx] === optIdx;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'exam-choice-btn';
        btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        btn.style.cssText = 'width: 100%; text-align: right; font-family: inherit; background: ' + (isSelected ? 'rgba(0, 229, 255, 0.18)' : 'rgba(255,255,255,0.04)') + '; border: 2px solid ' + (isSelected ? '#00e5ff' : 'rgba(255,255,255,0.14)') + '; border-radius: 14px; padding: 14px 18px; display: flex; align-items: center; gap: 12px; cursor: pointer; transition: all 0.2s ease; box-shadow: ' + (isSelected ? '0 0 15px rgba(0, 229, 255, 0.3)' : 'none') + ';';

        btn.innerHTML = '<div style="background: ' + (isSelected ? '#00e5ff' : 'rgba(255,255,255,0.1)') + '; color: ' + (isSelected ? '#020d1a' : (letterColors[optIdx] || '#fff')) + '; width: 34px; height: 34px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 1rem; flex-shrink: 0;">' + (letters[optIdx] || (optIdx + 1)) + '</div><div style="font-size: 1.05rem; color: #fff; font-weight: ' + (isSelected ? 'bold' : 'normal') + '; line-height: 1.5;">' + formatExamMathSafeHtml(optText) + '</div>';

        btn.onclick = () => {
            window.currentExamStudentAnswers[qIdx] = optIdx;
            renderStudentExamQuestion(qIdx);
        };

        container.appendChild(btn);
    });

    const btnPrev = document.getElementById('btn-st-exam-prev');
    const btnNext = document.getElementById('btn-st-exam-next');
    const btnFinish = document.getElementById('btn-st-exam-finish');

    if (btnPrev) btnPrev.style.visibility = qIdx > 0 ? 'visible' : 'hidden';

    if (qIdx === totalQ - 1) {
        if (btnNext) btnNext.style.display = 'none';
        if (btnFinish) btnFinish.style.display = 'block';
    } else {
        if (btnNext) btnNext.style.display = 'block';
        if (btnFinish) btnFinish.style.display = 'none';
    }
}

window.goToStudentExamQuestion = function(newIdx) {
    const exam = window.currentLiveOnlineExam;
    if (!exam || !exam.questions) return;
    if (newIdx >= 0 && newIdx < exam.questions.length) {
        renderStudentExamQuestion(newIdx);
    }
};

window.confirmSubmitStudentOnlineExam = function() {
    const exam = window.currentLiveOnlineExam;
    if (!exam || !exam.questions) return;

    const total = exam.questions.length;
    const answeredCount = Object.keys(window.currentExamStudentAnswers).length;

    if (answeredCount < total) {
        const remaining = total - answeredCount;
        if (!confirm('يا بطل، باقي ' + remaining + ' أسئلة لم تختر إجابتها بعد! 🤔\nهل أنت متأكد أنك تريد تسليم الامتحان الآن؟')) {
            return;
        }
    } else {
        if (!confirm('هل راجعت إجاباتك وجاهز لتسليم الامتحان يا بطل؟ 🌟')) {
            return;
        }
    }

    submitStudentOnlineExam();
};

function formatExamDurationArabic(totalSeconds) {
    const secs = Math.max(1, Math.round(Number(totalSeconds) || 0));
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    const minStr = mins === 1 ? 'دقيقة واحدة' : (mins === 2 ? 'دقيقتان' : (mins + ' ' + (mins <= 10 ? 'دقائق' : 'دقيقة')));
    const secStr = remSecs === 1 ? 'ثانية واحدة' : (remSecs === 2 ? 'ثانيتان' : (remSecs + ' ' + (remSecs <= 10 ? 'ثوانٍ' : 'ثانية')));
    if (mins > 0 && remSecs > 0) return minStr + ' و ' + secStr;
    if (mins > 0) return minStr;
    return secStr;
}

function saveSubmissionToLocalStorage(exam, submissionObj) {
    const examDocId = exam.id || exam.code;
    const keysToUpdate = Array.from(new Set([
        'study_exam_submissions_' + examDocId,
        exam.code ? ('study_exam_submissions_' + exam.code) : ''
    ].filter(Boolean)));

    keysToUpdate.forEach(subKey => {
        let currentSubs = [];
        try { currentSubs = JSON.parse(localStorage.getItem(subKey) || '[]'); } catch (e) { currentSubs = []; }
        if (!Array.isArray(currentSubs)) currentSubs = [];
        currentSubs = [submissionObj, ...currentSubs.filter(s => s && s.id !== submissionObj.id)];
        localStorage.setItem(subKey, JSON.stringify(currentSubs));
    });

    let allSubs = [];
    try { allSubs = JSON.parse(localStorage.getItem('study_all_exam_submissions') || '[]'); } catch (e) { allSubs = []; }
    if (!Array.isArray(allSubs)) allSubs = [];
    allSubs = [submissionObj, ...allSubs.filter(s => s && s.id !== submissionObj.id)];
    localStorage.setItem('study_all_exam_submissions', JSON.stringify(allSubs));
}

function formatCloudErrorArabic(err, fallbackMsg = 'تعذر الاتصال بالخادم السحابي حالياً، يرجى المحاولة مجدداً.') {
    const rawCode = String(err?.code || '').trim().toLowerCase();
    const rawMsg = String(err?.message || err || '').trim();
    const combined = (rawCode + ' ' + rawMsg).toLowerCase();

    if (combined.includes('auth_unavailable') || combined.includes('auth/network') || combined.includes('المصادقة السحابية')) {
        return 'تعذر توثيق جلسة الاتصال بالخادم حالياً، يرجى التأكد من الإنترنت وإعادة المحاولة.';
    }
    if (combined.includes('firestore_unavailable')) {
        return 'خدمة حفظ النتائج السحابية غير متاحة حالياً، يرجى المحاولة بعد قليل.';
    }
    if (combined.includes('missing_exam_id')) {
        return 'تعذر تحديد رمز الامتحان لإرسال النتيجة.';
    }
    if (combined.includes('permission-denied') || combined.includes('insufficient permissions')) {
        return 'لا توجد صلاحية كافية في قاعدة البيانات لتنفيذ هذا الإجراء حالياً.';
    }
    if (combined.includes('unavailable') || combined.includes('offline') || combined.includes('network') || combined.includes('failed to get document')) {
        return 'انقطع الاتصال بالإنترنت حالياً أو تعذر الوصول للخادم، يرجى استعادة الشبكة وإعادة المحاولة.';
    }
    if (combined.includes('deadline-exceeded') || combined.includes('timeout') || combined.includes('مهلة')) {
        return 'انتهت مهلة الاتصال بالخادم (10 ثوانٍ)، يرجى التحقق من سرعة الإنترنت والضغط على إعادة المحاولة.';
    }
    const hasArabic = /[\u0600-\u06FF]/.test(rawMsg);
    const hasRawCodeToken = /\b[A-Z][A-Z0-9_]{3,}\b/.test(rawMsg);
    if (hasArabic && !hasRawCodeToken) return rawMsg;
    return fallbackMsg;
}
window.formatCloudErrorArabic = formatCloudErrorArabic;

async function writeSubmissionToFirestore(examId, submissionObj) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        throw new Error('انقطع الاتصال بالإنترنت حالياً، يرجى استعادة الشبكة وإعادة المحاولة.');
    }
    if (typeof db === 'undefined' || !db) {
        throw new Error('خدمة حفظ النتائج السحابية غير متاحة حالياً، يرجى إعادة المحاولة.');
    }
    const targetDocId = String(examId || submissionObj.examId || submissionObj.examCode || '').trim();
    if (!targetDocId) {
        throw new Error('تعذر تحديد رمز الامتحان لإرسال النتيجة.');
    }

    let timeoutHandle = null;
    const timeoutPromise = new Promise((_, reject) => {
        timeoutHandle = setTimeout(() => {
            reject(new Error('انتهت مهلة الاتصال بالخادم (10 ثوانٍ)، يرجى التحقق من الإنترنت والضغط على إعادة المحاولة.'));
        }, 10000);
    });

    const sendFlow = (async () => {
        const usr = await Promise.race([
            ensureFirebaseAuth(),
            new Promise((_, reject) => setTimeout(() => reject(new Error('تعذر توثيق جلسة الاتصال بالخادم حالياً، يرجى التأكد من الإنترنت.')), 3500))
        ]);
        if (!usr) {
            throw new Error('تعذر توثيق جلسة الاتصال بالخادم حالياً، يرجى التأكد من الإنترنت.');
        }
        const payload = {
            ...submissionObj,
            cloudSynced: true,
            submitterUid: usr.uid || ''
        };
        const subDocRef = db.collection('published_exams').doc(targetDocId).collection('submissions').doc(submissionObj.id);
        try {
            await subDocRef.set(payload);
        } catch (setErr) {
            const setErrCode = String(setErr?.code || '').toLowerCase();
            if (setErrCode === 'permission-denied') {
                const alreadySnap = await subDocRef.get({ source: 'server' }).catch(() => null);
                if (alreadySnap && alreadySnap.exists) {
                    return payload;
                }
            }
            throw setErr;
        }
        // Ensure write actually reached Firestore servers and did not resolve only from local offline queue
        const serverSnap = await subDocRef.get({ source: 'server' });
        if (!serverSnap || !serverSnap.exists) {
            throw new Error('لم يتأكد وصول النتيجة إلى الخادم السحابي بعد، اضغط إعادة المحاولة.');
        }
        return payload;
    })();

    try {
        return await Promise.race([sendFlow, timeoutPromise]);
    } finally {
        if (timeoutHandle) clearTimeout(timeoutHandle);
    }
}

function updateStudentResultSyncBanner(state, studentName, errorDetail) {
    const titleEl = document.getElementById('st-result-title');
    const greeting = document.getElementById('st-result-greeting');
    const syncBox = document.getElementById('st-result-sync-box');
    const syncMsg = document.getElementById('st-result-sync-msg');
    const retryBtn = document.getElementById('btn-st-retry-sync');

    if (state === 'saving') {
        if (titleEl) titleEl.innerText = 'جاري تصحيح وتسجيل الاختبار... ⏳';
        if (greeting) greeting.innerText = 'يرجى الانتظار لحظات حتى يتم تأكيد حفظ نتيجتك للمعلم.';
        if (syncBox) {
            syncBox.style.display = 'block';
            syncBox.style.background = 'rgba(0, 229, 255, 0.1)';
            syncBox.style.border = '1px solid rgba(0, 229, 255, 0.35)';
            syncBox.style.color = '#7dd3fc';
        }
        if (syncMsg) syncMsg.innerText = '⏳ جاري إرسال إجاباتك إلى سجل المعلم السحابي...';
        if (retryBtn) retryBtn.style.display = 'none';
    } else if (state === 'synced') {
        if (titleEl) titleEl.innerText = 'ألف مبروك يا بطل! تم تسليم الامتحان بنجاح!';
        if (greeting) greeting.innerText = 'ما شاء الله عليك يا بطل (' + studentName + ')! نتيجتك سُجلت ووصلت لمعلمك فوراً ⚡';
        if (syncBox) {
            syncBox.style.display = 'block';
            syncBox.style.background = 'rgba(46, 213, 115, 0.12)';
            syncBox.style.border = '1px solid rgba(46, 213, 115, 0.4)';
            syncBox.style.color = '#86efac';
        }
        if (syncMsg) syncMsg.innerText = '✅ تم حفظ التسليم في قاعدة البيانات وإرساله إلى لوحة المعلم بنجاح.';
        if (retryBtn) retryBtn.style.display = 'none';
    } else {
        if (titleEl) titleEl.innerText = 'تم تصحيح الاختبار محلياً';
        if (greeting) greeting.innerText = 'تم حساب درجتك وحفظها على جهازك، ولكن تعذر إرسالها إلى المعلم سحابياً حتى الآن.';
        if (syncBox) {
            syncBox.style.display = 'block';
            syncBox.style.background = 'rgba(245, 158, 11, 0.14)';
            syncBox.style.border = '1px solid rgba(245, 158, 11, 0.45)';
            syncBox.style.color = '#fde68a';
        }
        if (syncMsg) {
            const friendlyDetail = formatCloudErrorArabic(errorDetail, 'تحقق من الاتصال بالإنترنت');
            syncMsg.innerText = '⚠️ لم يكتمل الحفظ في سجل المعلم السحابي (' + friendlyDetail + '). اضغط زر إعادة المحاولة أدناه.';
        }
        if (retryBtn) {
            retryBtn.style.display = 'inline-flex';
            retryBtn.disabled = false;
        }
    }
}

window.retryStudentExamCloudSubmit = async function() {
    const sub = window.lastStudentSubmission;
    if (!sub) return;
    const retryBtn = document.getElementById('btn-st-retry-sync');
    if (retryBtn) retryBtn.disabled = true;
    updateStudentResultSyncBanner('saving', sub.studentName);
    try {
        await writeSubmissionToFirestore(sub.examId || sub.examCode, sub);
        sub.cloudSynced = true;
        saveSubmissionToLocalStorage({ id: sub.examId, code: sub.examCode }, sub);
        updateStudentResultSyncBanner('synced', sub.studentName);
        launchCanvasConfetti();
    } catch (err) {
        updateStudentResultSyncBanner('error', sub.studentName, formatCloudErrorArabic(err));
    }
};

window.submitStudentOnlineExam = async function() {
    if (window._isSubmittingOnlineExam) return;
    window._isSubmittingOnlineExam = true;

    const btnFinish = document.getElementById('btn-st-exam-finish');
    const prevFinishHtml = btnFinish ? btnFinish.innerHTML : '';
    if (btnFinish) {
        btnFinish.disabled = true;
        btnFinish.innerText = 'جاري التسليم والحفظ... ⏳';
    }

    try {
        if (window.currentExamTimerInterval) clearInterval(window.currentExamTimerInterval);

        const exam = window.currentLiveOnlineExam;
        if (!exam || !Array.isArray(exam.questions) || !exam.questions.length) return;

        const session = window.currentExamStudentSession || {
            name: localStorage.getItem('study_username') || 'طالب متميز',
            stage: localStorage.getItem('study_stage') || 'الصف السادس الابتدائي',
            parentPhone: ''
        };

        const letters = ['أ', 'ب', 'ج', 'د'];
        let correctCount = 0;
        const detailedAnswers = [];

        exam.questions.forEach((q, idx) => {
            const options = Array.isArray(q.options) ? q.options : [];
            const rawStudent = window.currentExamStudentAnswers ? window.currentExamStudentAnswers[idx] : undefined;
            const hasAnswer = rawStudent !== undefined && rawStudent !== null && !Number.isNaN(Number(rawStudent));
            const studentAns = hasAnswer ? Number(rawStudent) : null;

            let correctIdx = Number(q.correctIndex);
            if (!Number.isInteger(correctIdx) || correctIdx < 0 || correctIdx >= options.length) {
                correctIdx = 0;
            }

            const isCorrect = studentAns !== null && studentAns === correctIdx;
            if (isCorrect) correctCount++;

            const studentOptLabel = studentAns !== null && options[studentAns] !== undefined
                ? ('(' + (letters[studentAns] || (studentAns + 1)) + ') ' + options[studentAns])
                : 'لم تتم الإجابة';
            const correctOptLabel = options[correctIdx] !== undefined
                ? ('(' + (letters[correctIdx] || (correctIdx + 1)) + ') ' + options[correctIdx])
                : 'غير محدد';

            detailedAnswers.push({
                questionNumber: idx + 1,
                questionText: q.question || ('سؤال ' + (idx + 1)),
                options: options.slice(),
                imageData: q.imageData || '',
                studentAnswerIndex: studentAns,
                studentAnswerText: studentOptLabel,
                correctAnswerIndex: correctIdx,
                correctAnswerText: correctOptLabel,
                isCorrect: isCorrect,
                explanation: q.explanation || ''
            });
        });

        const totalQuestions = exam.questions.length;
        const percentage = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

        const elapsedByClock = window.currentExamStartTime
            ? Math.round((Date.now() - window.currentExamStartTime) / 1000)
            : 0;
        const totalDurationSec = (Number(exam.durationMinutes) || 30) * 60;
        const elapsedByTimer = Math.max(0, totalDurationSec - (Number(window.currentExamTimeRemaining) || 0));
        const timeSpentSeconds = Math.max(1, elapsedByClock > 0 ? elapsedByClock : elapsedByTimer);
        const timeTakenFormatted = formatExamDurationArabic(timeSpentSeconds);

        const submissionObj = {
            id: 'sub_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
            examId: exam.id || exam.code,
            examCode: exam.code,
            subject: exam.subject,
            topic: exam.topic,
            studentName: session.name,
            stage: session.stage,
            parentPhone: session.parentPhone,
            score: correctCount,
            total: totalQuestions,
            percentage: percentage,
            timeTakenSeconds: timeSpentSeconds,
            timeTakenFormatted: timeTakenFormatted,
            submittedAt: new Date().toISOString(),
            submittedFormatted: new Date().toLocaleDateString('ar-EG') + ' • ' + new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
            cloudSynced: false,
            answers: detailedAnswers
        };

        // Always persist locally first + store full student review history
        saveSubmissionToLocalStorage(exam, submissionObj);
        if (typeof saveStudentResultToHistory === 'function') saveStudentResultToHistory(submissionObj, exam);
        window.lastStudentSubmission = submissionObj;

        // Auto-register student into teacher gradebook on same device if teacher is previewing
        try {
            let gradebookStudents = getTeacherStudents();
            let existingSt = gradebookStudents.find(s => s.name === session.name);
            const scoreTen = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 10) : 0;
            if (existingSt) {
                existingSt.score = scoreTen;
                existingSt.attended = true;
                existingSt.homework = 'done';
                existingSt.note = 'أنجز اختبار (' + (exam.topic || '') + ') بنسبة ' + percentage + '% في ' + timeTakenFormatted;
            } else {
                gradebookStudents.push({
                    id: 'st_online_' + Date.now(),
                    name: session.name,
                    code: 'ONL-' + Math.floor(100 + Math.random() * 900),
                    stage: session.stage,
                    group: 'طلاب الأونلاين 🌐',
                    attended: true,
                    homework: 'done',
                    feeStatus: 'paid',
                    score: scoreTen,
                    note: 'أنجز اختبار (' + (exam.topic || '') + ') بنسبة ' + percentage + '%',
                    parentPhone: session.parentPhone || ''
                });
            }
            saveTeacherStudents(gradebookStudents);
            if (typeof renderTeacherAcademicRadar === 'function') renderTeacherAcademicRadar();
        } catch(e) {}

        // Switch to Screen 3 and render exact grade, real elapsed time, and full per-question review
        document.getElementById('student-exam-screen-test').style.display = 'none';
        document.getElementById('student-exam-screen-result').style.display = 'block';

        const scoreDisp = document.getElementById('st-result-score-disp');
        const timeDisp = document.getElementById('st-result-time-disp');
        if (scoreDisp) scoreDisp.innerText = correctCount + ' من ' + totalQuestions + ' (' + percentage + '%) 🌟';
        if (timeDisp) timeDisp.innerText = '⏱️ الوقت المستغرق: ' + timeTakenFormatted;

        const reviewList = document.getElementById('st-result-review-list');
        if (reviewList) {
            reviewList.innerHTML = detailedAnswers.map(ans =>
                '<div style="background: ' + (ans.isCorrect ? 'rgba(46, 213, 115, 0.08)' : 'rgba(239, 68, 68, 0.08)') + '; border: 1px solid ' + (ans.isCorrect ? 'rgba(46, 213, 115, 0.3)' : 'rgba(239, 68, 68, 0.3)') + '; border-radius: 10px; padding: 10px 14px;">' +
                    '<div style="font-weight: bold; color: #fff; margin-bottom: 4px;">' +
                        (ans.isCorrect ? '✅' : '❌') + ' س ' + (Number(ans.questionNumber) || 0) + ': ' + formatExamMathSafeHtml(ans.questionText) +
                    '</div>' +
                    (ans.imageData ? ('<div class="exam-question-image-wrap"><img src="' + escapeHtml(ans.imageData) + '" class="exam-question-image" alt="صورة السؤال"></div>') : '') +
                    '<div style="font-size: 0.84rem; color: ' + (ans.isCorrect ? '#86efac' : '#fca5a5') + '; line-height: 1.6;">' +
                        'إجابتك: ' + formatExamMathSafeHtml(ans.studentAnswerText) + (ans.isCorrect ? ' (صحيحة 🌟)' : (' • الإجابة الصحيحة: ' + formatExamMathSafeHtml(ans.correctAnswerText))) +
                    '</div>' +
                    (ans.explanation ? ('<div style="font-size: 0.8rem; color: #cbd5e1; margin-top: 4px;">💡 ' + formatExamMathSafeHtml(ans.explanation) + '</div>') : '') +
                '</div>'
            ).join('');
        }

        // Wait for Firestore submission write BEFORE showing success arrival message
        updateStudentResultSyncBanner('saving', session.name);
        try {
            await writeSubmissionToFirestore(exam.id || exam.code, submissionObj);
            submissionObj.cloudSynced = true;
            saveSubmissionToLocalStorage(exam, submissionObj);
            updateStudentResultSyncBanner('synced', session.name);
            launchCanvasConfetti();
        } catch (err) {
            console.error('Firestore submission write error:', err);
            updateStudentResultSyncBanner('error', session.name, formatCloudErrorArabic(err));
        }
    } finally {
        window._isSubmittingOnlineExam = false;
        if (btnFinish) {
            btnFinish.disabled = false;
            if (prevFinishHtml) btnFinish.innerHTML = prevFinishHtml;
        }
    }
};

function launchCanvasConfetti() {
    const canvas = document.getElementById('exam-confetti-canvas');
    if (!canvas) return;
    canvas.style.display = 'block';
    const ctx = canvas.getContext('2d');
    canvas.width = canvas.parentElement.offsetWidth;
    canvas.height = canvas.parentElement.offsetHeight;

    const pieces = [];
    const colors = ['#00e5ff', '#ffa502', '#2ed573', '#ff4757', '#e056fd', '#feca57'];

    for (let i = 0; i < 70; i++) {
        pieces.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height - canvas.height,
            size: Math.random() * 8 + 4,
            speed: Math.random() * 4 + 2,
            angle: Math.random() * 360,
            color: colors[Math.floor(Math.random() * colors.length)],
            rotation: Math.random() * 0.2 - 0.1
        });
    }

    let frames = 0;
    function render() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        pieces.forEach(p => {
            p.y += p.speed;
            p.angle += p.rotation;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
            ctx.restore();
        });

        frames++;
        if (frames < 180) {
            requestAnimationFrame(render);
        } else {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            canvas.style.display = 'none';
        }
    }

    render();
}

window.isExamOwnedByCurrentTeacher = function(exam) {
    if (!exam || typeof exam !== 'object') return false;
    const myCode = (localStorage.getItem('study_teacher_code') || '').trim().toUpperCase();
    const exCode = String(exam.teacherCode || '').trim().toUpperCase();
    if (myCode && exCode) {
        return exCode === myCode;
    }
    const myUid = (typeof auth !== 'undefined' && auth && auth.currentUser) ? String(auth.currentUser.uid || '').trim() : '';
    const exUid = String(exam.ownerUid || '').trim();
    if (myUid && exUid) {
        return exUid === myUid;
    }
    const myName = stripTeacherHonorific(localStorage.getItem('study_username') || '').trim().toLowerCase();
    const exName = stripTeacherHonorific(exam.teacherName || '').trim().toLowerCase();
    return !!(myName && exName && myName === exName);
};

window.getTeacherOwnPublishedExams = function() {
    return getPublishedExams().filter(isExamOwnedByCurrentTeacher);
};

async function deleteDoc(docRef) {
    if (!docRef || typeof docRef.delete !== 'function') {
        throw new Error('INVALID_DOC_REF');
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        throw new Error('لا يمكن حذف الامتحان من السحابة أثناء انقطاع الإنترنت.');
    }
    return await Promise.race([
        docRef.delete(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('انتهت مهلة الحذف من السحابة')), 9000))
    ]);
}
window.deleteDoc = deleteDoc;

window.deletePublishedExamFromCloudAndUi = async function(examId, { skipConfirm = false } = {}) {
    const cleanId = String(examId || '').trim();
    if (!cleanId) return false;
    if (!skipConfirm && !confirm('هل تريد حذف هذا الامتحان وجميع تسليمات الطلاب الخاصة به نهائياً من السحابة؟')) {
        return false;
    }

    if (typeof db !== 'undefined' && db) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            alert('تعذر حذف الامتحان لعدم توفر اتصال بالإنترنت. يرجى الاتصال أولاً حتى يتم الحذف من السحابة.');
            return false;
        }
        try {
            const usr = await ensureFirebaseAuth();
            if (!usr) {
                alert('تعذر توثيق جلسة Firebase لحذف الامتحان من السحابة.');
                return false;
            }
            const examRef = db.collection('published_exams').doc(cleanId);
            const subsSnap = await Promise.race([
                examRef.collection('submissions').get({ source: 'server' }),
                new Promise((_, reject) => setTimeout(() => reject(new Error('انتهت مهلة جلب تسليمات الامتحان من السحابة')), 9000))
            ]);
            for (const subDoc of subsSnap.docs) {
                await deleteDoc(subDoc.ref);
            }
            await deleteDoc(examRef);
        } catch (err) {
            console.error('Cloud exam deletion failed:', err);
            alert('تعذر حذف الامتحان أو تسليماته من السحابة (' + formatCloudErrorArabic(err) + ')، لذلك لم يتم مسحه من الشاشة. تأكد من صلاحية قواعد Firestore والاتصال بالإنترنت.');
            return false;
        }
    }

    // Only remove locally and update UI AFTER cloud deletion succeeded!
    savePublishedExams(getPublishedExams().filter(e => e && e.code !== cleanId && e.id !== cleanId));
    try { localStorage.removeItem('study_exam_submissions_' + cleanId); } catch (e) {}
    try {
        const allSubs = JSON.parse(localStorage.getItem('study_all_exam_submissions') || '[]');
        if (Array.isArray(allSubs)) {
            localStorage.setItem('study_all_exam_submissions', JSON.stringify(
                allSubs.filter(s => s && s.examCode !== cleanId && s.examId !== cleanId)
            ));
        }
    } catch (e) {}

    populateLiveExamDropdown('all');
    if (typeof renderTeacherMyDataPane === 'function') renderTeacherMyDataPane();
    if (document.getElementById('teacher-pane-live-results')?.classList.contains('active')) {
        renderLiveExamSubmissions('all');
    }
    return true;
};

window.deletePublishedExamFromLiveResults = async function() {
    const sel = document.getElementById('live-results-exam-select');
    const code = sel ? sel.value : 'all';
    if (!code || code === 'all') {
        return alert('اختر الامتحان الذي تريد حذفه أولاً.');
    }
    const ok = await deletePublishedExamFromCloudAndUi(code, { skipConfirm: false });
    if (ok) {
        alert('تم حذف الامتحان وجميع تسليماته من السحابة والشاشة بنجاح 🗑️✅');
    }
};

window.populateLiveExamDropdown = function(preferredCode) {
    const select = document.getElementById('live-results-exam-select');
    if (!select) return;

    const currentVal = preferredCode !== undefined ? preferredCode : (select.value || 'all');
    const exams = getTeacherOwnPublishedExams();
    let html = '<option value="all">جميع اختباراتك المنشورة</option>';
    exams.forEach(ex => {
        const val = ex.code || ex.id;
        html += '<option value="' + escapeHtml(val) + '">[' + escapeHtml(val) + '] ' + escapeHtml(ex.subject) + ' - ' + escapeHtml(ex.topic) + ' (' + escapeHtml(ex.stage) + ')</option>';
    });
    select.innerHTML = html;

    const hasOpt = Array.from(select.options).some(o => o.value === currentVal);
    select.value = hasOpt ? currentVal : 'all';
};

async function syncPublishedExamsFromCloud() {
    if (typeof db === 'undefined' || !db) return getTeacherOwnPublishedExams();
    const localOwnExams = getTeacherOwnPublishedExams();
    try {
        const usr = await ensureFirebaseAuth();
        if (!usr) return localOwnExams;
        const teacherCode = (localStorage.getItem('study_teacher_code') || '').trim();
        const queries = [];
        if (teacherCode) {
            queries.push(db.collection('published_exams').where('teacherCode', '==', teacherCode).get().catch(() => null));
        } else {
            queries.push(db.collection('published_exams').where('ownerUid', '==', usr.uid).get().catch(() => null));
        }
        const snaps = await Promise.all(queries);
        const byCode = new Map();
        localOwnExams.forEach(ex => {
            const k = ex.code || ex.id;
            if (k) byCode.set(k, ex);
        });
        snaps.forEach(snap => {
            if (!snap || snap.empty) return;
            snap.forEach(doc => {
                const data = doc.data();
                if (!data) return;
                const cand = { ...data, id: data.id || doc.id, code: data.code || doc.id };
                if (!isExamOwnedByCurrentTeacher(cand)) return;
                const k = cand.code || cand.id;
                if (k && !byCode.has(k)) {
                    byCode.set(k, cand);
                }
            });
        });
        const mergedOwn = Array.from(byCode.values()).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        const otherTeachersCached = getPublishedExams().filter(ex => !isExamOwnedByCurrentTeacher(ex));
        savePublishedExams([...mergedOwn, ...otherTeachersCached]);
        return mergedOwn;
    } catch (e) {
        console.log('Error syncing published exams:', e);
        return localOwnExams;
    }
}

window.renderLiveExamSubmissions = async function(preferredCode) {
    const tbody = document.getElementById('live-exam-submissions-tbody');
    if (!tbody) return;

    const select = document.getElementById('live-results-exam-select');
    // Read teacher selection (or explicit preferredCode) BEFORE rebuilding the dropdown!
    const selectedCode = preferredCode || (select ? (select.value || 'all') : 'all');

    await syncPublishedExamsFromCloud();
    populateLiveExamDropdown(selectedCode);

    const activeCode = select ? (select.value || 'all') : selectedCode;
    const ownExams = getTeacherOwnPublishedExams();
    const ownExamIds = new Set(ownExams.map(ex => String(ex.code || ex.id || '').trim().toUpperCase()).filter(Boolean));

    const shareChip = document.getElementById('live-exam-share-chip');
    if (shareChip) {
        shareChip.style.display = activeCode !== 'all' ? 'flex' : 'none';
    }

    let submissions = [];
    if (activeCode === 'all') {
        try {
            const rawAll = JSON.parse(localStorage.getItem('study_all_exam_submissions') || '[]');
            submissions = Array.isArray(rawAll)
                ? rawAll.filter(s => s && ownExamIds.has(String(s.examCode || s.examId || '').trim().toUpperCase()))
                : [];
        } catch(e) {}
    } else {
        if (!ownExamIds.has(String(activeCode).trim().toUpperCase())) {
            submissions = [];
        } else {
            try {
                submissions = JSON.parse(localStorage.getItem('study_exam_submissions_' + activeCode) || '[]');
            } catch(e) {}
        }
    }
    if (!Array.isArray(submissions)) submissions = [];

    if (typeof db !== 'undefined' && db) {
        try {
            await ensureFirebaseAuth();
            if (activeCode === 'all') {
                const examIds = Array.from(new Set(ownExams.map(ex => ex.id || ex.code).filter(Boolean))).slice(0, 25);
                if (examIds.length > 0) {
                    const snaps = await Promise.all(
                        examIds.map(eid =>
                            db.collection('published_exams').doc(eid).collection('submissions').limit(50).get().catch(() => null)
                        )
                    );
                    const cloudSubs = [];
                    snaps.forEach(snap => {
                        if (!snap || snap.empty) return;
                        snap.forEach(doc => {
                            const d = doc.data();
                            if (d) cloudSubs.push({ ...d, id: d.id || doc.id });
                        });
                    });
                    cloudSubs.forEach(cs => {
                        if (!submissions.some(s => s && s.id === cs.id)) {
                            submissions.push(cs);
                        }
                    });
                }
            } else if (ownExamIds.has(String(activeCode).trim().toUpperCase())) {
                const snap = await db.collection('published_exams').doc(activeCode).collection('submissions').limit(50).get();
                if (!snap.empty) {
                    const cloudSubs = [];
                    snap.forEach(doc => {
                        const d = doc.data();
                        if (d) cloudSubs.push({ ...d, id: d.id || doc.id });
                    });
                    cloudSubs.forEach(cs => {
                        if (!submissions.some(s => s && s.id === cs.id)) {
                            submissions.push(cs);
                        }
                    });
                }
            }
        } catch(e) {
            console.log('Error fetching cloud submissions:', e);
        }
    }

    // Sort newest first & cache into localStorage so report actions work seamlessly
    submissions = submissions
        .filter(Boolean)
        .sort((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')));

    try {
        let cachedAll = JSON.parse(localStorage.getItem('study_all_exam_submissions') || '[]');
        if (!Array.isArray(cachedAll)) cachedAll = [];
        submissions.forEach(s => {
            if (!cachedAll.some(x => x && x.id === s.id)) cachedAll.unshift(s);
        });
        localStorage.setItem('study_all_exam_submissions', JSON.stringify(cachedAll));
    } catch (e) {}

    const countEl = document.getElementById('live-kpi-count');
    const avgEl = document.getElementById('live-kpi-avg');
    const topEl = document.getElementById('live-kpi-top');
    const fastestEl = document.getElementById('live-kpi-fastest');

    if (countEl) countEl.innerText = submissions.length + ' طالب';

    if (submissions.length === 0) {
        if (avgEl) avgEl.innerText = '-- %';
        if (topEl) topEl.innerText = '--';
        if (fastestEl) fastestEl.innerText = '--';

        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 40px 20px; color: var(--text-muted);"><div style="display: flex; flex-direction: column; align-items: center; gap: 8px;"><i class="fa-solid fa-hourglass-half" style="font-size: 2.2rem; color: #10b981; opacity: 0.8;"></i><h4 style="margin: 0; color: #fff; font-size: 1.05rem;">لسه مفيش طلاب. ابعت كودك للطلاب</h4><p style="margin: 0; font-size: 0.84rem; color: #94a3b8;">شارك كودك أو كود الامتحان مع طلابك، وستظهر كل نتيجة فور تسليمها هنا!</p></div></td></tr>';
        if (typeof renderLiveNotSubmittedReport === 'function') renderLiveNotSubmittedReport(activeCode, submissions);
        return;
    }

    const totalPct = submissions.reduce((sum, s) => sum + (Number(s.percentage) || 0), 0);
    const avgPct = Math.round(totalPct / submissions.length);
    const maxScore = Math.max(...submissions.map(s => Number(s.score) || 0));
    const fastestSec = Math.min(...submissions.map(s => Number(s.timeTakenSeconds) || 999999));
    const fastestSub = submissions.find(s => Number(s.timeTakenSeconds) === fastestSec);

    if (avgEl) avgEl.innerText = avgPct + '%';
    if (topEl) topEl.innerText = maxScore + ' درجة 🌟';
    if (fastestEl) fastestEl.innerText = fastestSub ? (fastestSub.timeTakenFormatted) : '--';

    tbody.innerHTML = submissions.map(sub => {
        const safeSubId = String(sub.id || '').replace(/[^a-zA-Z0-9_.-]/g, '');
        const examBadge = (activeCode === 'all' && (sub.examCode || sub.topic))
            ? '<div style="font-size: 0.74rem; color: #94a3b8; margin-top: 2px;">[' + escapeHtml(sub.examCode || sub.examId || '') + '] ' + escapeHtml(sub.topic || sub.subject || '') + '</div>'
            : '';
        return '<tr style="border-bottom: 1px solid rgba(255,255,255,0.06); transition: background 0.2s;">' +
            '<td style="padding: 12px 14px; font-weight: bold; color: #fff;">' +
                '<i class="fa-solid fa-user-graduate" style="color: #34d399; margin-left: 6px;"></i> ' +
                escapeHtml(sub.studentName) + examBadge +
            '</td>' +
            '<td style="padding: 12px 14px; color: #cbd5e1; font-size: 0.86rem;">' +
                '<span style="background: rgba(0, 229, 255, 0.12); color: #00e5ff; border: 1px solid rgba(0, 229, 255, 0.3); padding: 2px 8px; border-radius: 6px;">' +
                    escapeHtml(sub.stage || 'عام') +
                '</span>' +
            '</td>' +
            '<td style="padding: 12px 14px;">' +
                '<span style="font-weight: 900; font-size: 0.95rem; color: ' + (sub.percentage >= 80 ? '#2ed573' : (sub.percentage >= 50 ? '#ffa502' : '#ef4444')) + ';">' +
                    (Number(sub.score) || 0) + ' / ' + (Number(sub.total) || 0) + ' (' + (Number(sub.percentage) || 0) + '%)' +
                '</span>' +
            '</td>' +
            '<td style="padding: 12px 14px; color: #fde68a; font-size: 0.88rem; font-family: monospace;">' +
                '⏱️ ' + escapeHtml(sub.timeTakenFormatted || '--') +
            '</td>' +
            '<td style="padding: 12px 14px; color: var(--text-muted); font-size: 0.82rem;">' +
                escapeHtml(sub.submittedFormatted || 'الآن') +
            '</td>' +
            '<td style="padding: 12px 14px; text-align: center; white-space: nowrap;">' +
                '<button onclick="sendStudentExamReportWhatsApp(\'' + safeSubId + '\')" class="btn" style="background: #25d366; color: #020d1a; font-weight: 800; font-size: 0.8rem; padding: 6px 12px; border-radius: 8px; border: none; cursor: pointer; display: inline-flex; align-items: center; gap: 5px;">' +
                    '<i class="fa-brands fa-whatsapp"></i> تقرير ولي الأمر 📲' +
                '</button>' +
            '</td>' +
        '</tr>';
    }).join('');
    if (typeof renderLiveNotSubmittedReport === 'function') renderLiveNotSubmittedReport(activeCode, submissions);
};

window.refreshLiveExamSubmissions = function() {
    renderLiveExamSubmissions();
};

window.sendStudentExamReportWhatsApp = function(submissionId) {
    let allSubs = [];
    try {
        allSubs = JSON.parse(localStorage.getItem('study_all_exam_submissions') || '[]');
    } catch(e) {}

    const sub = allSubs.find(s => s.id === submissionId);
    if (!sub) return;

    const teacherName = localStorage.getItem('study_username') || 'معلم المادة';
    const msg = encodeURIComponent(
        'السلام عليكم ورحمة الله وبركاته، تحيات ' + formatTeacherHonorificName(teacherName) + ' 👨‍🏫\n\n' +
        'يسعدنا إبلاغكم بنتيجة الطالب/ـة (' + sub.studentName + ') في اختبار مادة (' + (sub.subject || '') + ') - [' + (sub.topic || '') + ']:\n' +
        '🎯 الدرجة المحققة: ' + sub.score + ' من ' + sub.total + ' بنسبة (' + sub.percentage + '%).\n' +
        '⏱️ زمن الإنجاز: ' + sub.timeTakenFormatted + '.\n' +
        '🌟 تقييم المعلم: ' + (sub.percentage >= 85 ? 'ممتاز وفائق التميز، بارك الله في جهده!' : (sub.percentage >= 60 ? 'جيد جداً مع الحاجة لمراجعة بعض النقاط البسيطة.' : 'يحتاج لمزيد من التدريب ومراجعة الدرس بعناية.')) + '\n\n' +
        'مع أطيب أمنياتنا بدوام التفوق والنجاح! 🌸'
    );

    const cleanPhone = (sub.parentPhone || '').replace(/\D/g, '');
    if (cleanPhone) {
        let fullPhone = cleanPhone;
        if (!fullPhone.startsWith('20') && fullPhone.length === 11 && fullPhone.startsWith('01')) {
            fullPhone = '2' + fullPhone;
        }
        window.open('https://api.whatsapp.com/send?phone=' + fullPhone + '&text=' + msg, '_blank');
    } else {
        window.open('https://api.whatsapp.com/send?text=' + msg, '_blank');
    }
};

window.sharePublishedExamWhatsApp = function() {
    const exam = window.currentPublishedExamObj;
    if (!exam) return;
    const appUrl = window.location.origin + window.location.pathname.replace(/\/[^/]*$/, '') + '/?exam=' + encodeURIComponent(exam.code);

    const msg = encodeURIComponent(
        '👋 السلام عليكم يا أبطال، مع تحيات ' + formatTeacherHonorificName(exam.teacherName) + ' 👨‍🏫\n\n' +
        '📝 تم نشر اختبار إلكتروني تفاعلي جديد في مادة (' + exam.subject + '):\n' +
        '📖 عنوان الدرس: ' + exam.topic + '\n' +
        '🎒 المرحلة: ' + exam.stage + '\n' +
        '⏱️ مدة الامتحان: ' + exam.durationMinutes + ' دقيقة\n\n' +
        '🔑 كود الامتحان للدخول السريع:\n' +
        '[ ' + exam.code + ' ]\n\n' +
        '📲 أو افتح رابط الامتحان مباشرة الآن وابدأ التحدي:\n' +
        appUrl + '\n\n' +
        '✨ بالتوفيق لجميع أبنائي وبناتي المتفوقين! 🚀'
    );

    window.open('https://api.whatsapp.com/send?text=' + msg, '_blank');
};

window.copyPublishedExamLink = function() {
    const exam = window.currentPublishedExamObj;
    if (!exam) return;
    const appUrl = window.location.origin + window.location.pathname.replace(/\/[^/]*$/, '') + '/?exam=' + encodeURIComponent(exam.code);
    navigator.clipboard.writeText(appUrl).then(() => {
        alert('تم نسخ رابط الامتحان بنجاح! 📋\nيمكنك الآن لصقه وإرساله للطلاب على واتساب أو تليجرام.');
    });
};

window.shareCurrentExamWhatsApp = function() {
    const select = document.getElementById('live-results-exam-select');
    const code = select ? select.value : '';
    const exam = getPublishedExams().find(x => x.code === code);
    if (!exam) return;
    window.currentPublishedExamObj = exam;
    sharePublishedExamWhatsApp();
};

window.copyCurrentExamLink = function() {
    const select = document.getElementById('live-results-exam-select');
    const code = select ? select.value : '';
    const exam = getPublishedExams().find(x => x.code === code);
    if (!exam) return;
    window.currentPublishedExamObj = exam;
    copyPublishedExamLink();
};

window.shareStudentResultWhatsApp = function() {
    const sub = window.lastStudentSubmission;
    if (!sub) return;
    const msg = encodeURIComponent(
        '🎉 ماما / بابا، أنا حليت اختبار (' + (sub.subject || '') + ') بعنوان [' + (sub.topic || '') + '] على تطبيق المذاكرة!\n\n' +
        '🌟 درجتي الجميلة: ' + sub.score + ' من ' + sub.total + ' بنسبة (' + sub.percentage + '%).\n' +
        '⏱️ وحليته في زمن: ' + sub.timeTakenFormatted + '!\n\n' +
        '👨‍🏫 إعداد أستاذ: ' + (window.currentLiveOnlineExam?.teacherName || 'معلم المادة') + ' ✨'
    );
    window.open('https://api.whatsapp.com/send?text=' + msg, '_blank');
};

// Check for ?exam=CODE or ?admin=1 in URL or pending post-onboarding exam on startup
function launchPendingExamOrAdminFromUrl() {
    try {
        const urlParams = new URLSearchParams(window.location.search);
        const onboard = document.getElementById('onboarding-modal');
        const onboardOpen = onboard && onboard.style.display === 'flex';
        const profileComplete = !!(localStorage.getItem('study_username') && localStorage.getItem('study_stage') && isCompatibleStudyAppVersion(localStorage.getItem('study_app_version')));

        const rawExamParam = urlParams.get('exam') || sessionStorage.getItem('study_pending_exam_code') || window._pendingExamCode || '';
        const normExam = normalizeExamCodeInput(rawExamParam);

        if (normExam && profileComplete && !onboardOpen) {
            window._examLaunchActive = true;
            sessionStorage.removeItem('study_pending_exam_code');
            sessionStorage.removeItem('study_skip_intro_overlays_for_exam');
            const qOverlay = document.getElementById('welcome-quote-overlay');
            if (qOverlay) qOverlay.style.display = 'none';
            const gModal = document.getElementById('app-guide-modal');
            if (gModal) gModal.style.display = 'none';
            const codeInput = document.getElementById('input-student-exam-code');
            if (codeInput) codeInput.value = normExam;
            setTimeout(() => {
                if (typeof openStudentExamModal === 'function') {
                    openStudentExamModal(normExam);
                }
            }, 300);
        }
        if (urlParams.get('admin') === '1') {
            setTimeout(() => {
                if (typeof window.openAdminAuth === 'function') {
                    window.openAdminAuth();
                }
            }, 600);
        }
    } catch(e) {}
}

// Secret 3-tap owner access on developer watermark (#secret-admin-btn / #secret-watermark-btn)
(function bindSecretAdminTriggers() {
    let taps = 0;
    let resetTimer = null;
    ['secret-admin-btn', 'secret-watermark-btn'].forEach(elId => {
        const el = document.getElementById(elId);
        if (!el) return;
        el.addEventListener('click', () => {
            taps++;
            clearTimeout(resetTimer);
            resetTimer = setTimeout(() => { taps = 0; }, 2500);
            if (taps >= 3) {
                taps = 0;
                if (typeof window.openAdminAuth === 'function') {
                    window.openAdminAuth();
                }
            }
        });
    });
})();

// Hook into DOMContentLoaded immediately with zero artificial delay
window.addEventListener('DOMContentLoaded', () => {
    if (typeof window.initRoleInterface === 'function') window.initRoleInterface();
    if (typeof window.syncAppVersionBadges === 'function') window.syncAppVersionBadges();
    if (typeof window.syncAdminUiAccess === 'function') window.syncAdminUiAccess();
    if (typeof window.initEgyptianPhoneValidation === 'function') window.initEgyptianPhoneValidation();
    if (typeof window.initNativeDialogLightDismiss === 'function') window.initNativeDialogLightDismiss();
    if (typeof launchPendingExamOrAdminFromUrl === 'function') launchPendingExamOrAdminFromUrl();
    const examCodeField = document.getElementById('input-student-exam-code');
    if (examCodeField && !examCodeField._boundEnterKey) {
        examCodeField._boundEnterKey = true;
        examCodeField.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                if (typeof startStudentOnlineExamByInput === 'function') startStudentOnlineExamByInput();
            }
        });
    }
});

// =====================================================================
// 📦 FEATURE PACK: NATIVE DIALOGS, PRINT PREVIEW, EXAM REVIEW/DRAFT/IMAGES,
// MY DATA ARCHIVE, BULK WHATSAPP PRECHECK, MISSING ROSTER, STUDENT RESULTS PAGE
// =====================================================================

window.closeNativeDialog = function(dialogId) {
    const dlg = document.getElementById(dialogId);
    if (dlg && typeof dlg.close === 'function' && dlg.open) {
        dlg.close();
    } else if (dlg) {
        dlg.removeAttribute('open');
        dlg.style.display = 'none';
    }
};

window.openNativeDialog = function(dialogId) {
    const dlg = document.getElementById(dialogId);
    if (!dlg) return;
    if (typeof dlg.showModal === 'function') {
        if (!dlg.open) dlg.showModal();
    } else {
        dlg.setAttribute('open', 'open');
        dlg.style.display = 'flex';
    }
};

window.initNativeDialogLightDismiss = function() {
    if (!('closedBy' in HTMLDialogElement.prototype)) {
        const outside = (e, dialog) => {
            const r = dialog.getBoundingClientRect();
            return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        document.querySelectorAll('dialog.native-app-dialog').forEach(dialog => {
            if (dialog._boundLightDismiss) return;
            dialog._boundLightDismiss = true;
            let pressedOutside = false;
            dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
            dialog.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, dialog)) dialog.close(); });
        });
    }
};

// --- 1. Print Preview Dialog (#print-preview-dialog) ---
window.openPrintPreviewModal = function({ title, meta, printClass, html }) {
    window._activePrintPreviewClass = printClass || '';
    const titleEl = document.getElementById('print-preview-dialog-title');
    const metaEl = document.getElementById('print-preview-meta');
    const paperEl = document.getElementById('print-preview-paper');
    if (titleEl) titleEl.innerHTML = '<i class="fa-solid fa-eye"></i> ' + escapeHtml(title || 'معاينة قبل الطباعة (A4)');
    if (metaEl) metaEl.innerText = meta || 'تحقق من الشكل النهائي للصفحة قبل الطباعة أو الحفظ بصيغة PDF.';
    if (paperEl) paperEl.innerHTML = html || '';
    openNativeDialog('print-preview-dialog');
};

window.confirmExecutePrintPreview = function() {
    const cls = window._activePrintPreviewClass || '';
    closeNativeDialog('print-preview-dialog');
    if (typeof window.prepareSheetForPrint === 'function') {
        window.prepareSheetForPrint(cls);
    }
    window.print();
};

// --- 2. Egyptian Mobile Inline Validation (After Interaction + Clear Errors) ---
window.initEgyptianPhoneValidation = function() {
    const ids = ['tnew-parent-phone', 'tself-reg-phone', 'st-exam-parent-phone', 'texam-phone'];
    const touched = new WeakMap();

    const ensureErrorNode = (input) => {
        const errId = input.id + '-eg-error';
        let errNode = document.getElementById(errId);
        if (!errNode) {
            errNode = document.createElement('div');
            errNode.id = errId;
            errNode.className = 'error-msg';
            input.insertAdjacentElement('afterend', errNode);
        }
        input.dataset.error = errId;
        return errNode;
    };

    const validateOne = (input, isRequired) => {
        const errNode = ensureErrorNode(input);
        const val = (input.value || '').trim();
        const res = validateEgyptianPhone(val, { required: isRequired });
        if (!res.valid) {
            input.setCustomValidity(res.error);
            input.classList.add('user-invalid-fallback');
            input.classList.remove('user-valid-fallback');
            input.setAttribute('aria-invalid', 'true');
            input.setAttribute('aria-describedby', errNode.id);
            errNode.innerHTML = '<span role="img" aria-label="خطأ">❌</span> ' + escapeHtml(res.error);
            errNode.classList.add('visible-error');
        } else {
            input.setCustomValidity('');
            input.classList.remove('user-invalid-fallback');
            if (val) input.classList.add('user-valid-fallback');
            input.setAttribute('aria-invalid', 'false');
            input.removeAttribute('aria-describedby');
            errNode.textContent = '';
            errNode.classList.remove('visible-error');
        }
        return res.valid;
    };

    ids.forEach(id => {
        const el = document.getElementById(id);
        if (!el || el._boundEgPhone) return;
        el._boundEgPhone = true;
        const isReq = (id === 'tnew-parent-phone');
        el.setAttribute('aria-invalid', 'false');
        ensureErrorNode(el);

        el.addEventListener('input', () => {
            const st = touched.get(el) || { interacted: false, blurred: false };
            st.interacted = true;
            touched.set(el, st);
            if (st.blurred) validateOne(el, isReq);
        });
        el.addEventListener('blur', () => {
            const st = touched.get(el) || { interacted: false, blurred: false };
            st.blurred = true;
            touched.set(el, st);
            if (st.interacted || el.value.trim()) validateOne(el, isReq);
        });
    });
};

// --- 3. Auto-Saved Exam Draft, Per-Question Images & Pre-Publish Contradiction Editor ---
const TEACHER_EXAM_DRAFT_KEY = 'study_teacher_exam_draft';

window.getTeacherExamDraft = function() {
    try {
        const raw = localStorage.getItem(TEACHER_EXAM_DRAFT_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (e) {
        return null;
    }
};

window.saveTeacherExamDraft = function(draft) {
    if (!draft) return false;
    draft.updatedAt = new Date().toISOString();
    window.currentTeacherExamDraft = draft;
    try {
        localStorage.setItem(TEACHER_EXAM_DRAFT_KEY, JSON.stringify(draft));
        return true;
    } catch (e) {
        console.warn('Could not persist exam draft cleanly:', e);
        return false;
    }
};

window.clearTeacherExamDraft = function(askConfirm = false) {
    if (askConfirm && !confirm('هل تريد مسح مسودة الامتحان الحالية والبدء من جديد؟')) return;
    localStorage.removeItem(TEACHER_EXAM_DRAFT_KEY);
    window.currentTeacherExamDraft = null;
    window.lastGeneratedTeacherExamRaw = null;
    const resultEl = document.getElementById('texam-result-container');
    if (resultEl) resultEl.style.display = 'none';
    const banner = document.getElementById('texam-draft-banner');
    if (banner) banner.style.display = 'none';
};

window.restoreTeacherExamDraft = function() {
    const draft = getTeacherExamDraft();
    if (!draft || (!draft.questionsPart && !(Array.isArray(draft.questions) && draft.questions.length))) return false;
    window.currentTeacherExamDraft = draft;
    const setVal = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined && v !== null && String(v) !== '') el.value = String(v); };
    setVal('texam-subject', draft.subject);
    setVal('texam-stage', draft.stage);
    setVal('texam-type', draft.type);
    setVal('texam-count', draft.count);
    setVal('texam-duration', draft.duration);
    setVal('texam-topic', draft.topic);
    setVal('texam-teacher-name', draft.teacherName);
    setVal('texam-phone', draft.phone);

    renderTeacherExamDraftToSheet(draft, { restored: true });
    const resultEl = document.getElementById('texam-result-container');
    if (resultEl) resultEl.style.display = 'block';
    return true;
};

function buildQuestionsTextFromStructured(questions) {
    const letters = ['أ', 'ب', 'ج', 'د'];
    return (questions || []).map((q, idx) => {
        const num = idx + 1;
        const opts = (q.options || []).map((opt, oi) => `(${letters[oi] || (oi + 1)}) ${opt}`).join('\n');
        return `${num}. ${q.question}\n${opts}`;
    }).join('\n');
}

function buildAnswersTextFromStructured(questions) {
    const letters = ['أ', 'ب', 'ج', 'د'];
    return (questions || []).map((q, idx) => {
        const num = idx + 1;
        const cIdx = Number.isInteger(q.correctIndex) && q.correctIndex >= 0 ? q.correctIndex : 0;
        const l = letters[cIdx] || 'أ';
        const optTxt = (q.options && q.options[cIdx]) ? q.options[cIdx] : '';
        const exp = (q.explanation || '').trim();
        return `${num}. (${l}) ${optTxt}${exp ? (' — التفسير: ' + exp) : ''}`;
    }).join('\n');
}

window.renderTeacherExamDraftToSheet = function(draft, { restored = false } = {}) {
    if (!draft) return;
    const qBox = document.getElementById('exam-questions-content');
    const aBox = document.getElementById('exam-model-answer-content');
    if (!qBox || !aBox) return;

    const questionsText = draft.sourceTextEdited
        ? buildQuestionsTextFromStructured(draft.questions)
        : (draft.questionsPart || buildQuestionsTextFromStructured(draft.questions));
    const answersText = draft.sourceTextEdited
        ? buildAnswersTextFromStructured(draft.questions)
        : (draft.answerPart || buildAnswersTextFromStructured(draft.questions));

    let formattedQuestions = typeof formatTeacherExamQuestionsHtml === 'function'
        ? formatTeacherExamQuestionsHtml(questionsText)
        : formatExamMathSafeHtml(questionsText).replace(/\n/g, '<br>');
    let formattedAnswers = typeof formatTeacherExamAnswersHtml === 'function'
        ? formatTeacherExamAnswersHtml(answersText)
        : formatExamMathSafeHtml(answersText).replace(/\n/g, '<br>');

    qBox.innerHTML = formattedQuestions;
    aBox.innerHTML = formattedAnswers;

    // Attach per-question image preview + quick no-print edit/image button onto rendered blocks
    const blocks = qBox.querySelectorAll('.exam-question-block');
    const qs = Array.isArray(draft.questions) ? draft.questions : [];
    blocks.forEach((blk, idx) => {
        const q = qs[idx];
        if (q && q.imageData) {
            const imgWrap = document.createElement('div');
            imgWrap.className = 'exam-question-image-wrap';
            const img = document.createElement('img');
            img.className = 'exam-question-image';
            img.src = q.imageData;
            img.alt = 'صورة السؤال ' + (idx + 1);
            imgWrap.appendChild(img);
            const choicesEl = blk.querySelector('.exam-question-choices');
            if (choicesEl) blk.insertBefore(imgWrap, choicesEl);
            else blk.appendChild(imgWrap);
        }
        const tools = document.createElement('div');
        tools.className = 'no-print';
        tools.style.cssText = 'display:flex; gap:6px; flex-wrap:wrap; margin-top:6px;';
        tools.innerHTML = `<button type="button" onclick="openExamReviewEditorDialog([], ${idx})" style="background:rgba(255,165,2,0.14); color:#b45309; border:1px solid rgba(217,119,6,0.35); border-radius:6px; padding:3px 9px; font-size:0.76rem; font-weight:700; cursor:pointer;">${q && q.imageData ? '🖼️ تعديل السؤال / الصورة' : '🖼️ إضافة صورة أو تعديل الإجابة'}</button>`;
        blk.appendChild(tools);
    });

    const htmlSnapshot = qBox.innerHTML;
    const ansSnapshot = aBox.innerHTML;
    draft.htmlSnapshot = htmlSnapshot;
    window.lastGeneratedTeacherExamRaw = {
        questionsPart: questionsText,
        answerPart: answersText,
        htmlSnapshot: htmlSnapshot,
        ansSnapshot: ansSnapshot,
        subject: draft.subject,
        stage: draft.stage,
        topic: draft.topic,
        teacherName: draft.teacherName,
        count: (qs.length || draft.count || 10)
    };

    // Update printable header metadata & total mark
    const actualQCount = blocks.length || qs.length || draft.count || 10;
    const formatArabicMarksCount = (n) => n === 1 ? 'درجة واحدة' : (n === 2 ? 'درجتان' : (n <= 10 ? n + ' درجات' : n + ' درجة'));
    const rawTeacherInput = draft.teacherName || document.getElementById('texam-teacher-name')?.value.trim() || localStorage.getItem('study_username') || 'معلم المادة';
    const formalTeacherDisp = formatTeacherHonorificName(rawTeacherInput, 'معلم المادة');
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
    setTxt('exam-print-stage', draft.stage || 'الصف الدراسي');
    setTxt('exam-print-subject', 'المادة: ' + (draft.subject || '') + ' (' + (draft.topic || '') + ')');
    setTxt('exam-print-teacher', 'إعداد: ' + formalTeacherDisp);
    setTxt('exam-print-phone', draft.phone ? ('هاتف: ' + draft.phone) : '');
    setTxt('exam-print-date', 'التاريخ: ' + formatDisplayDateArabic(draft.updatedAt || new Date().toISOString()));
    setTxt('exam-watermark-text', stripTeacherHonorific(rawTeacherInput, 'معلم المادة') + (draft.phone ? ' - ' + draft.phone : ''));
    setTxt('exam-footer-teacher', formalTeacherDisp);
    setTxt('exam-print-total-score', 'الدرجة الكلية: (' + formatArabicMarksCount(actualQCount) + ')');
    setTxt('exam-print-score-denom', '/ ' + actualQCount);

    const draftBanner = document.getElementById('texam-draft-banner');
    const draftBannerTxt = document.getElementById('texam-draft-banner-text');
    if (draftBanner) draftBanner.style.display = 'flex';
    if (draftBannerTxt) {
        draftBannerTxt.innerText = (restored ? '💾 تم استرجاع آخر مسودة امتحان محفوظة تلقائياً: ' : '💾 مسودة الامتحان محفوظة تلقائياً: ') + (draft.topic || draft.subject || 'امتحان') + ' (' + formatDisplayDateArabic(draft.updatedAt) + ')';
    }
};

window.compressExamImageFile = function(file, maxWidth = 900, quality = 0.78) {
    return new Promise((resolve, reject) => {
        if (!file || !file.type || !file.type.startsWith('image/')) {
            return reject(new Error('الملف المختار ليس صورة صالحة.'));
        }
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error('ملف الصورة غير مدعوم أو تالف.'));
            img.onload = () => {
                let w = img.naturalWidth || img.width;
                let h = img.naturalHeight || img.height;
                if (w > maxWidth && w > 0) {
                    h = Math.round((h * maxWidth) / w);
                    w = maxWidth;
                }
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, w);
                canvas.height = Math.max(1, h);
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', quality));
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
};

window.findExamKeyExplanationContradictions = function(questions) {
    const letters = ['أ', 'ب', 'ج', 'د'];
    const letterMap = { 'أ': 0, 'ا': 0, 'إ': 0, 'آ': 0, 'A': 0, 'ب': 1, 'B': 1, 'ج': 2, 'C': 2, 'د': 3, 'D': 3 };
    const conflicts = [];

    (questions || []).forEach((q, idx) => {
        const num = idx + 1;
        const cIdx = Number(q.correctIndex);
        const options = Array.isArray(q.options) ? q.options : [];
        const exp = String(q.explanation || '').trim();

        if (!Number.isInteger(cIdx) || cIdx < 0 || cIdx >= options.length) {
            conflicts.push({ idx, num, reason: 'لم يتم تحديد إجابة صحيحة ضمن الخيارات.' });
            return;
        }
        if (!exp) return;

        // 1. Check explicit letter in explanation (e.g. "الإجابة الصحيحة (ج)" or "إذن الاختيار (ب)")
        const explicitLetterMatches = [
            ...exp.matchAll(/(?:(?:إذن|فتكون|وبالتالي|لذلك|وعليه)\s+)?(?:الإجابة|الاختيار|البديل|الصحيح|الحل)(?:\s+(?:الصحيحة|الصحيح))?(?:\s+(?:هي|هو))?\s*[:\-]?\s*[\(\[]?\s*([أاإآبجدABCD])(?:\s*[\)\]\.\-:,]|\s|$)/gi),
            ...exp.matchAll(/\(\s*([أاإآبجدABCD])\s*\)/gi)
        ];
        for (const m of explicitLetterMatches) {
            const declaredIdx = letterMap[String(m[1] || '').toUpperCase()];
            if (declaredIdx !== undefined && declaredIdx !== cIdx && declaredIdx < options.length) {
                conflicts.push({
                    idx,
                    num,
                    reason: `المفتاح المحدد هو (${letters[cIdx]}) بينما الشرح يذكر (${letters[declaredIdx]})`
                });
                return;
            }
        }

        // 2. Check explicit wrong option text asserted after "الإجابة هي / الناتج =" while chosen option is absent
        const normOpt = (t) => String(t || '').replace(/\s+/g, ' ').trim();
        const chosenOptText = normOpt(options[cIdx]);
        const conclusionMatch = exp.match(/(?:الإجابة(?:\s+الصحيحة)?|الاختيار(?:\s+الصحيح)?|الناتج|الصحيح)(?:\s+(?:هي|هو|تساوي|يساوي|=))?\s*[:=]?\s*(.+)$/);
        if (conclusionMatch) {
            const tail = normOpt(conclusionMatch[1]);
            const chosenMentioned = chosenOptText.length >= 2 && tail.includes(chosenOptText);
            if (!chosenMentioned) {
                for (let j = 0; j < options.length; j++) {
                    if (j === cIdx) continue;
                    const otherOptText = normOpt(options[j]);
                    if (otherOptText.length >= 2 && tail.includes(otherOptText)) {
                        conflicts.push({
                            idx,
                            num,
                            reason: `المفتاح هو (${letters[cIdx]}: ${chosenOptText}) بينما الشرح ينتهي بالبديل (${letters[j]}: ${otherOptText})`
                        });
                        return;
                    }
                }
            }
        }
    });

    return conflicts;
};

window.openExamReviewEditorDialog = function(highlightedConflicts = [], focusQIdx = -1) {
    let draft = window.currentTeacherExamDraft || getTeacherExamDraft();
    if (!draft || !Array.isArray(draft.questions) || !draft.questions.length) {
        const qText = extractExamTextFromDom();
        const aText = extractPlainTextPreservingBreaks(document.getElementById('exam-model-answer-content'));
        const parsed = parseExamTextToQuestions(stripExamTokensToPlainText(qText), stripExamTokensToPlainText(aText));
        if (!parsed.length) return alert('ولّد الامتحان أولاً لفتحه في شاشة المراجعة والتعديل.');
        draft = {
            id: 'draft_current',
            subject: document.getElementById('texam-subject')?.value.trim() || 'المادة',
            stage: document.getElementById('texam-stage')?.value || 'الصف الثالث الثانوي',
            type: document.getElementById('texam-type')?.value || '',
            count: parsed.length,
            duration: parseInt(document.getElementById('texam-duration')?.value || '30', 10) || 30,
            topic: document.getElementById('texam-topic')?.value.trim() || 'اختبار',
            teacherName: document.getElementById('texam-teacher-name')?.value.trim() || '',
            phone: document.getElementById('texam-phone')?.value.trim() || '',
            questions: parsed,
            sourceTextEdited: false
        };
        saveTeacherExamDraft(draft);
    }

    window._editingExamQuestions = draft.questions.map(q => ({
        ...q,
        options: Array.isArray(q.options) ? q.options.slice() : [],
        imageData: q.imageData || ''
    }));
    renderExamReviewEditorRows(highlightedConflicts);
    openNativeDialog('exam-review-dialog');
    if (focusQIdx >= 0) {
        setTimeout(() => {
            document.getElementById('exam-rev-card-' + focusQIdx)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 80);
    } else if (highlightedConflicts && highlightedConflicts.length > 0) {
        setTimeout(() => {
            document.getElementById('exam-rev-card-' + highlightedConflicts[0].idx)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 80);
    }
};

function renderExamReviewEditorRows(initialConflicts = []) {
    const container = document.getElementById('exam-review-questions-editor');
    const alertEl = document.getElementById('exam-review-contradiction-alert');
    if (!container) return;

    const list = window._editingExamQuestions || [];
    const conflicts = initialConflicts.length ? initialConflicts : findExamKeyExplanationContradictions(list);
    const conflictMap = new Map(conflicts.map(c => [c.idx, c.reason]));

    if (alertEl) {
        if (conflicts.length > 0) {
            alertEl.innerHTML = '⛔ يوجد تعارض بين الإجابة الصحيحة والشرح في: ' + conflicts.map(c => `س${c.num} (${escapeHtml(c.reason)})`).join(' • ');
            alertEl.style.display = 'block';
        } else {
            alertEl.style.display = 'none';
            alertEl.textContent = '';
        }
    }

    const letters = ['أ', 'ب', 'ج', 'د'];
    container.innerHTML = list.map((q, idx) => {
        const conflictMsg = conflictMap.get(idx) || '';
        const opts = Array.isArray(q.options) ? q.options : [];
        return `
            <div id="exam-rev-card-${idx}" class="exam-review-qcard ${conflictMsg ? 'has-conflict' : ''}">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                    <strong style="color:#00e5ff;">السؤال رقم ${idx + 1}</strong>
                    <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                        <label style="background:rgba(255,165,2,0.16); color:#fbbf24; border:1px solid rgba(255,165,2,0.45); border-radius:8px; padding:5px 10px; font-size:0.78rem; font-weight:700; cursor:pointer;">
                            <i class="fa-solid fa-image"></i> ${q.imageData ? 'تغيير صورة السؤال' : 'إرفاق صورة للسؤال'}
                            <input type="file" accept="image/*" style="display:none;" onchange="handleExamReviewQuestionImage(${idx}, this)">
                        </label>
                        ${q.imageData ? `<button type="button" onclick="removeExamReviewQuestionImage(${idx})" class="btn btn-sm" style="background:rgba(239,68,68,0.16); color:#fca5a5; border:1px solid rgba(239,68,68,0.4); font-size:0.78rem;">حذف الصورة</button>` : ''}
                    </div>
                </div>
                ${conflictMsg ? `<div style="background:rgba(239,68,68,0.2); color:#fecaca; padding:6px 10px; border-radius:8px; font-size:0.82rem; font-weight:700; margin-bottom:10px;">⚠️ ${escapeHtml(conflictMsg)}</div>` : ''}
                ${q.imageData ? `<div class="exam-question-image-wrap"><img src="${escapeHtml(q.imageData)}" class="exam-question-image" alt="صورة السؤال ${idx + 1}"></div>` : ''}
                <div style="margin-bottom:8px;">
                    <label style="display:block; font-size:0.78rem; color:var(--text-muted); margin-bottom:3px;">نص السؤال:</label>
                    <textarea rows="2" class="search-input" style="width:100%; height:auto; min-height:56px; padding:8px 10px;" onchange="updateExamReviewField(${idx}, 'question', this.value)">${escapeHtml(q.question || '')}</textarea>
                </div>
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(min(200px,100%), 1fr)); gap:8px; margin-bottom:10px;">
                    ${opts.map((opt, oi) => `
                        <div>
                            <label style="display:block; font-size:0.76rem; color:var(--text-muted); margin-bottom:2px;">البديل (${letters[oi] || (oi + 1)}):</label>
                            <input type="text" class="search-input" value="${escapeHtml(opt)}" style="width:100%;" onchange="updateExamReviewOption(${idx}, ${oi}, this.value)">
                        </div>
                    `).join('')}
                </div>
                <div style="display:grid; grid-template-columns:minmax(150px, 220px) 1fr; gap:10px; align-items:start;">
                    <div>
                        <label style="display:block; font-size:0.78rem; color:#2ed573; font-weight:700; margin-bottom:3px;">الإجابة الصحيحة:</label>
                        <select id="exam-rev-key-${idx}" class="search-input" style="width:100%;" onchange="updateExamReviewField(${idx}, 'correctIndex', Number(this.value))">
                            ${opts.map((opt, oi) => `<option value="${oi}" ${Number(q.correctIndex) === oi ? 'selected' : ''}>(${letters[oi] || (oi + 1)}) ${escapeHtml(String(opt).slice(0, 32))}</option>`).join('')}
                        </select>
                    </div>
                    <div>
                        <label style="display:block; font-size:0.78rem; color:#fbbf24; font-weight:700; margin-bottom:3px;">الشرح العلمي (يجب أن يوافق الإجابة):</label>
                        <textarea id="exam-rev-exp-${idx}" rows="2" class="search-input" style="width:100%; height:auto; min-height:54px; padding:8px 10px;" onchange="updateExamReviewField(${idx}, 'explanation', this.value)">${escapeHtml(q.explanation || '')}</textarea>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

window.updateExamReviewField = function(qIdx, field, val) {
    if (!window._editingExamQuestions || !window._editingExamQuestions[qIdx]) return;
    window._editingExamQuestions[qIdx][field] = val;
    renderExamReviewEditorRows();
};

window.updateExamReviewOption = function(qIdx, optIdx, val) {
    if (!window._editingExamQuestions || !window._editingExamQuestions[qIdx]) return;
    window._editingExamQuestions[qIdx].options[optIdx] = val;
    renderExamReviewEditorRows();
};

window.handleExamReviewQuestionImage = async function(qIdx, input) {
    const file = input?.files?.[0];
    if (!file || !window._editingExamQuestions || !window._editingExamQuestions[qIdx]) return;
    try {
        const compressed = await compressExamImageFile(file);
        window._editingExamQuestions[qIdx].imageData = compressed;
        renderExamReviewEditorRows();
    } catch (err) {
        alert(err?.message || 'تعذر رفع الصورة.');
    } finally {
        if (input) input.value = '';
    }
};

window.removeExamReviewQuestionImage = function(qIdx) {
    if (!window._editingExamQuestions || !window._editingExamQuestions[qIdx]) return;
    window._editingExamQuestions[qIdx].imageData = '';
    renderExamReviewEditorRows();
};

window.saveExamReviewEdits = async function(shouldPublish = false) {
    const list = window._editingExamQuestions || [];
    const conflicts = findExamKeyExplanationContradictions(list);
    renderExamReviewEditorRows(conflicts);
    if (shouldPublish && conflicts.length > 0) {
        alert('⛔ لا يمكن النشر الآن لوجود تعارض بين مفتاح الإجابة والشرح في السؤال رقم (' + conflicts.map(c => c.num).join('، ') + ').');
        document.getElementById('exam-rev-card-' + conflicts[0].idx)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return false;
    }

    const baseDraft = window.currentTeacherExamDraft || getTeacherExamDraft() || { id: 'draft_current' };
    const updatedDraft = {
        ...baseDraft,
        subject: document.getElementById('texam-subject')?.value.trim() || baseDraft.subject || 'المادة',
        stage: document.getElementById('texam-stage')?.value || baseDraft.stage || 'الصف الثالث الثانوي',
        duration: parseInt(document.getElementById('texam-duration')?.value || String(baseDraft.duration || 30), 10) || 30,
        topic: document.getElementById('texam-topic')?.value.trim() || baseDraft.topic || 'اختبار',
        teacherName: document.getElementById('texam-teacher-name')?.value.trim() || baseDraft.teacherName || '',
        phone: validateEgyptianPhone(document.getElementById('texam-phone')?.value || baseDraft.phone || '').normalized,
        questions: list.map((q, i) => ({ ...q, num: i + 1 })),
        sourceTextEdited: true
    };
    updatedDraft.questionsPart = buildQuestionsTextFromStructured(updatedDraft.questions);
    updatedDraft.answerPart = buildAnswersTextFromStructured(updatedDraft.questions);

    saveTeacherExamDraft(updatedDraft);
    renderTeacherExamDraftToSheet(updatedDraft, { restored: false });
    closeNativeDialog('exam-review-dialog');

    if (shouldPublish) {
        await publishOnlineStudentExam();
    } else if (conflicts.length > 0) {
        alert('تم حفظ المسودة مع تنبيه: لا يزال هناك تعارض بين المفتاح والشرح يجب تعديله قبل النشر.');
    }
    return true;
};

// --- 4. My Data Pane: Archive & Delete Students, Exams, Schedule, Groups (#teacher-pane-my-data) ---
const TEACHER_ARCHIVE_KEY = 'study_teacher_archive';

window.getTeacherArchive = function() {
    const empty = { students: [], exams: [], schedule: [], groups: [] };
    try {
        const parsed = JSON.parse(localStorage.getItem(TEACHER_ARCHIVE_KEY) || 'null');
        if (!parsed || typeof parsed !== 'object') return empty;
        return {
            students: Array.isArray(parsed.students) ? parsed.students : [],
            exams: Array.isArray(parsed.exams) ? parsed.exams : [],
            schedule: Array.isArray(parsed.schedule) ? parsed.schedule : [],
            groups: Array.isArray(parsed.groups) ? parsed.groups : []
        };
    } catch (e) {
        return empty;
    }
};

window.saveTeacherArchive = function(arch) {
    localStorage.setItem(TEACHER_ARCHIVE_KEY, JSON.stringify(arch));
};

window.switchTeacherMyDataTab = function(tabName, btnEl) {
    window._activeMyDataTab = tabName || 'students';
    document.querySelectorAll('#mydata-category-tabs .my-data-tab-btn').forEach(b => b.classList.remove('active'));
    const target = btnEl || document.querySelector('#mydata-category-tabs [data-mydata-tab="' + window._activeMyDataTab + '"]');
    if (target) target.classList.add('active');
    renderTeacherMyDataPane();
};

window.renderTeacherMyDataPane = function() {
    const container = document.getElementById('mydata-list-container');
    if (!container) return;

    const students = getTeacherStudents();
    const exams = getTeacherOwnPublishedExams();
    const schedule = getTeacherSchedule();
    const groups = getTeacherGroups();
    const arch = getTeacherArchive();
    const archTotal = arch.students.length + arch.exams.length + arch.schedule.length + arch.groups.length;

    const setCount = (id, n) => { const el = document.getElementById(id); if (el) el.innerText = String(n); };
    setCount('mydata-count-students', students.length);
    setCount('mydata-count-exams', exams.length);
    setCount('mydata-count-schedule', schedule.length);
    setCount('mydata-count-groups', groups.length);
    setCount('mydata-count-archive', archTotal);

    const activeTab = window._activeMyDataTab || 'students';
    const q = (document.getElementById('mydata-search-input')?.value || '').trim().toLowerCase();
    const matchesQ = (txt) => !q || String(txt || '').toLowerCase().includes(q);

    if (activeTab === 'students') {
        const filtered = students.filter(s => matchesQ(s.name + ' ' + s.code + ' ' + s.group + ' ' + s.stage));
        container.innerHTML = filtered.length ? filtered.map(s => `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.12); border-radius:12px; padding:12px 14px;">
                <div>
                    <strong style="color:#fff;">${escapeHtml(s.name)}</strong>
                    <div style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(s.code || '')} • ${escapeHtml(s.stage || '')} • ${escapeHtml(s.group || 'المجموعة العامة')}</div>
                </div>
                <div style="display:flex; gap:6px;">
                    <button type="button" onclick="archiveTeacherDataItem('students', '${escapeHtml(s.id)}')" class="btn btn-sm" style="background:rgba(255,165,2,0.16); color:#fbbf24; border:1px solid rgba(255,165,2,0.4);">أرشفة 🗄️</button>
                    <button type="button" onclick="deleteTeacherDataItemPermanent('students', '${escapeHtml(s.id)}')" class="btn btn-sm" style="background:rgba(239,68,68,0.16); color:#fca5a5; border:1px solid rgba(239,68,68,0.4);">حذف 🗑️</button>
                </div>
            </div>`).join('') : '<div style="text-align:center; padding:18px; color:var(--text-muted);">لا يوجد طلاب مطابقون للعرض.</div>';
        return;
    }

    if (activeTab === 'exams') {
        const filtered = exams.filter(e => matchesQ(e.code + ' ' + e.topic + ' ' + e.subject + ' ' + e.stage));
        container.innerHTML = filtered.length ? filtered.map(e => `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.12); border-radius:12px; padding:12px 14px;">
                <div>
                    <strong style="color:#00e5ff;">${escapeHtml(e.topic || e.subject)} (${escapeHtml(e.code)})</strong>
                    <div style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(e.subject || '')} • ${escapeHtml(e.stage || '')} • ${(e.questionsCount || e.questions?.length || 0)} سؤال</div>
                </div>
                <div style="display:flex; gap:6px;">
                    <button type="button" onclick="archiveTeacherDataItem('exams', '${escapeHtml(e.code || e.id)}')" class="btn btn-sm" style="background:rgba(255,165,2,0.16); color:#fbbf24; border:1px solid rgba(255,165,2,0.4);">أرشفة 🗄️</button>
                    <button type="button" onclick="deleteTeacherDataItemPermanent('exams', '${escapeHtml(e.code || e.id)}')" class="btn btn-sm" style="background:rgba(239,68,68,0.16); color:#fca5a5; border:1px solid rgba(239,68,68,0.4);">حذف 🗑️</button>
                </div>
            </div>`).join('') : '<div style="text-align:center; padding:18px; color:var(--text-muted);">لا توجد امتحانات منشورة مطابقة للعرض.</div>';
        return;
    }

    if (activeTab === 'schedule') {
        const filtered = schedule.filter(s => matchesQ(s.day + ' ' + s.stage + ' ' + s.center));
        container.innerHTML = filtered.length ? filtered.map(s => `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.12); border-radius:12px; padding:12px 14px;">
                <div>
                    <strong style="color:#fbbf24;">${escapeHtml(s.day)} • ${escapeHtml(s.stage)}</strong>
                    <div style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(s.center)} (${escapeHtml(s.startTime)} - ${escapeHtml(s.endTime)})</div>
                </div>
                <div style="display:flex; gap:6px;">
                    <button type="button" onclick="archiveTeacherDataItem('schedule', '${escapeHtml(s.id)}')" class="btn btn-sm" style="background:rgba(255,165,2,0.16); color:#fbbf24; border:1px solid rgba(255,165,2,0.4);">أرشفة 🗄️</button>
                    <button type="button" onclick="deleteTeacherDataItemPermanent('schedule', '${escapeHtml(s.id)}')" class="btn btn-sm" style="background:rgba(239,68,68,0.16); color:#fca5a5; border:1px solid rgba(239,68,68,0.4);">حذف 🗑️</button>
                </div>
            </div>`).join('') : '<div style="text-align:center; padding:18px; color:var(--text-muted);">لا توجد مواعيد حصص مطابقة للعرض.</div>';
        return;
    }

    if (activeTab === 'groups') {
        const filtered = groups.filter(g => matchesQ(g));
        container.innerHTML = filtered.length ? filtered.map(g => {
            const stuCount = students.filter(s => (s.group || 'المجموعة العامة') === g).length;
            return `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.12); border-radius:12px; padding:12px 14px;">
                <div>
                    <strong style="color:#2ed573;">${escapeHtml(g)}</strong>
                    <div style="font-size:0.8rem; color:var(--text-muted);">${stuCount} طالب</div>
                </div>
                <div style="display:flex; gap:6px;">
                    <button type="button" onclick="openTeacherGroupsModal()" class="btn btn-sm" style="background:rgba(0,229,255,0.16); color:#00e5ff; border:1px solid rgba(0,229,255,0.4);">تعديل ✏️</button>
                    <button type="button" onclick="archiveTeacherDataItem('groups', '${encodeURIComponent(g)}')" class="btn btn-sm" style="background:rgba(255,165,2,0.16); color:#fbbf24; border:1px solid rgba(255,165,2,0.4);">أرشفة 🗄️</button>
                    <button type="button" onclick="deleteTeacherDataItemPermanent('groups', '${encodeURIComponent(g)}')" class="btn btn-sm" style="background:rgba(239,68,68,0.16); color:#fca5a5; border:1px solid rgba(239,68,68,0.4);">حذف 🗑️</button>
                </div>
            </div>`;
        }).join('') : '<div style="text-align:center; padding:18px; color:var(--text-muted);">لا توجد مجموعات مطابقة.</div>';
        return;
    }

    // Archive tab
    const archRows = [
        ...arch.students.map((item, i) => ({ cat: 'students', catLabel: 'طالب', title: item.name, sub: (item.stage || '') + ' • ' + (item.group || ''), idx: i })),
        ...arch.exams.map((item, i) => ({ cat: 'exams', catLabel: 'امتحان', title: (item.topic || item.subject) + ' (' + (item.code || '') + ')', sub: item.stage || '', idx: i })),
        ...arch.schedule.map((item, i) => ({ cat: 'schedule', catLabel: 'موعد حصة', title: (item.day || '') + ' - ' + (item.stage || ''), sub: item.center || '', idx: i })),
        ...arch.groups.map((item, i) => ({ cat: 'groups', catLabel: 'مجموعة', title: String(item), sub: 'مجموعة مؤرشفة', idx: i }))
    ].filter(r => matchesQ(r.catLabel + ' ' + r.title + ' ' + r.sub));

    container.innerHTML = archRows.length ? archRows.map(r => `
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; background:rgba(255,165,2,0.06); border:1px solid rgba(255,165,2,0.3); border-radius:12px; padding:12px 14px;">
            <div>
                <span style="font-size:0.74rem; background:rgba(255,165,2,0.2); color:#fbbf24; padding:2px 8px; border-radius:6px; margin-left:6px;">${escapeHtml(r.catLabel)}</span>
                <strong style="color:#fff;">${escapeHtml(r.title)}</strong>
                <div style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(r.sub)}</div>
            </div>
            <div style="display:flex; gap:6px;">
                <button type="button" onclick="restoreTeacherArchiveItem('${r.cat}', ${r.idx})" class="btn btn-sm" style="background:rgba(46,213,115,0.18); color:#2ed573; border:1px solid rgba(46,213,115,0.45);">استعادة ↩️</button>
                <button type="button" onclick="deleteTeacherArchiveItemPermanent('${r.cat}', ${r.idx})" class="btn btn-sm" style="background:rgba(239,68,68,0.16); color:#fca5a5; border:1px solid rgba(239,68,68,0.4);">حذف نهائي 🗑️</button>
            </div>
        </div>`).join('') : '<div style="text-align:center; padding:18px; color:var(--text-muted);">الأرشيف فارغ حالياً.</div>';
};

window.archiveTeacherDataItem = function(category, rawId) {
    const arch = getTeacherArchive();
    if (category === 'students') {
        const list = getTeacherStudents();
        const item = list.find(s => s.id === rawId);
        if (!item) return;
        arch.students.unshift({ ...item, archivedAt: new Date().toISOString() });
        saveTeacherStudents(list.filter(s => s.id !== rawId));
        saveTeacherArchive(arch);
        renderTeacherGradebook();
    } else if (category === 'exams') {
        const list = getPublishedExams();
        const item = list.find(e => (e.code === rawId || e.id === rawId) && isExamOwnedByCurrentTeacher(e));
        if (!item) return;
        arch.exams.unshift({ ...item, archivedAt: new Date().toISOString() });
        savePublishedExams(list.filter(e => e.code !== rawId && e.id !== rawId));
        saveTeacherArchive(arch);
        populateLiveExamDropdown();
        renderLiveExamSubmissions();
    } else if (category === 'schedule') {
        const list = getTeacherSchedule();
        const item = list.find(s => s.id === rawId);
        if (!item) return;
        arch.schedule.unshift({ ...item, archivedAt: new Date().toISOString() });
        saveTeacherSchedule(list.filter(s => s.id !== rawId));
        saveTeacherArchive(arch);
    } else if (category === 'groups') {
        const gName = decodeURIComponent(rawId);
        const groups = getTeacherGroups();
        if (groups.length <= 1) return alert('يجب الإبقاء على مجموعة واحدة نشطة على الأقل.');
        const remaining = groups.filter(g => g !== gName);
        const fallback = remaining.includes('المجموعة العامة') ? 'المجموعة العامة' : remaining[0];
        arch.groups.unshift(gName);
        saveTeacherGroups(remaining);
        const students = getTeacherStudents();
        students.forEach(s => { if ((s.group || 'المجموعة العامة') === gName) s.group = fallback; });
        saveTeacherStudents(students);
        saveTeacherArchive(arch);
        renderTeacherGradebook();
    }
    renderTeacherMyDataPane();
};

window.deleteTeacherDataItemPermanent = async function(category, rawId) {
    if (!confirm('هل تريد حذف هذا السجل نهائياً؟ لا يمكن التراجع بعد الحذف النهائي.')) return;
    if (category === 'students') {
        saveTeacherStudents(getTeacherStudents().filter(s => s.id !== rawId));
        renderTeacherGradebook();
    } else if (category === 'exams') {
        await deletePublishedExamFromCloudAndUi(rawId, { skipConfirm: true });
    } else if (category === 'schedule') {
        saveTeacherSchedule(getTeacherSchedule().filter(s => s.id !== rawId));
    } else if (category === 'groups') {
        const gName = decodeURIComponent(rawId);
        const groups = getTeacherGroups();
        if (groups.length <= 1) return alert('يجب الإبقاء على مجموعة واحدة نشطة على الأقل.');
        const remaining = groups.filter(g => g !== gName);
        const fallback = remaining.includes('المجموعة العامة') ? 'المجموعة العامة' : remaining[0];
        saveTeacherGroups(remaining);
        const students = getTeacherStudents();
        students.forEach(s => { if ((s.group || 'المجموعة العامة') === gName) s.group = fallback; });
        saveTeacherStudents(students);
        renderTeacherGradebook();
    }
    renderTeacherMyDataPane();
};

window.restoreTeacherArchiveItem = function(category, idx) {
    const arch = getTeacherArchive();
    const bucket = arch[category];
    if (!Array.isArray(bucket) || !bucket[idx]) return;
    const item = bucket.splice(idx, 1)[0];
    saveTeacherArchive(arch);

    if (category === 'students') {
        const list = getTeacherStudents();
        if (!list.some(s => s.id === item.id)) list.unshift(item);
        saveTeacherStudents(list);
        renderTeacherGradebook();
    } else if (category === 'exams') {
        const list = getPublishedExams();
        if (!list.some(e => e.code === item.code)) list.unshift(item);
        savePublishedExams(list);
        populateLiveExamDropdown();
    } else if (category === 'schedule') {
        const list = getTeacherSchedule();
        if (!list.some(s => s.id === item.id)) list.push(item);
        saveTeacherSchedule(list);
    } else if (category === 'groups') {
        const groups = getTeacherGroups();
        if (!groups.includes(item)) groups.push(item);
        saveTeacherGroups(groups);
        renderTeacherGradebook();
    }
    renderTeacherMyDataPane();
};

window.deleteTeacherArchiveItemPermanent = function(category, idx) {
    if (!confirm('حذف هذا العنصر نهائياً من الأرشيف؟')) return;
    const arch = getTeacherArchive();
    if (!Array.isArray(arch[category])) return;
    arch[category].splice(idx, 1);
    saveTeacherArchive(arch);
    renderTeacherMyDataPane();
};

// --- 5. Pre-Send Bulk WhatsApp Review Dialog (#bulk-wa-precheck-dialog) ---
window.openBulkWhatsAppPrecheckDialog = function(initialTab = 'absent', focusStudentId = '') {
    const allStudents = getTeacherStudents();
    const groupSelect = document.getElementById('teacher-group-select');
    const selectedGroup = groupSelect ? groupSelect.value : 'all';
    const scoped = (selectedGroup === 'all' || !selectedGroup || selectedGroup === '__add_new__')
        ? allStudents
        : allStudents.filter(s => s.group === selectedGroup);

    const hasValidPhone = (s) => validateEgyptianPhone(s.parentPhone, { required: true }).valid;
    const absentList = scoped.filter(s => !s.attended);
    const feeList = scoped.filter(s => s.feeStatus === 'partial' || s.feeStatus === 'unpaid');
    const noPhoneList = scoped.filter(s => !hasValidPhone(s));

    window._bulkPrecheckState = {
        absentList,
        feeList,
        noPhoneList,
        selectedIds: new Set(
            (initialTab === 'fees' ? feeList : absentList)
                .filter(hasValidPhone)
                .map(s => s.id)
        ),
        activeTab: initialTab === 'overview' ? 'absent' : initialTab,
        focusStudentId
    };

    const subEl = document.getElementById('bulk-wa-summary-subtitle');
    if (subEl) {
        subEl.innerText = `غائب النهاردة: ${absentList.length} • عليه فلوس: ${feeList.length} • من غير رقم: ${noPhoneList.length}`;
    }
    const setC = (id, n) => { const el = document.getElementById(id); if (el) el.innerText = String(n); };
    setC('bulk-tab-count-absent', absentList.length);
    setC('bulk-tab-count-fees', feeList.length);
    setC('bulk-tab-count-nophone', noPhoneList.length);

    switchBulkPrecheckTab(window._bulkPrecheckState.activeTab);
    openNativeDialog('bulk-wa-precheck-dialog');
};

window.switchBulkPrecheckTab = function(tabName, btnEl) {
    const st = window._bulkPrecheckState;
    if (!st) return;
    st.activeTab = tabName;
    if (tabName === 'absent') {
        st.selectedIds = new Set(st.absentList.filter(s => validateEgyptianPhone(s.parentPhone, { required: true }).valid).map(s => s.id));
    } else if (tabName === 'fees') {
        st.selectedIds = new Set(st.feeList.filter(s => validateEgyptianPhone(s.parentPhone, { required: true }).valid).map(s => s.id));
    }

    document.querySelectorAll('#bulk-wa-precheck-dialog .bulk-precheck-tab-btn').forEach(b => b.classList.remove('active'));
    const activeBtn = btnEl || document.querySelector(`#bulk-wa-precheck-dialog [data-bulk-tab="${tabName}"]`);
    if (activeBtn) activeBtn.classList.add('active');

    renderBulkPrecheckList();
};

function renderBulkPrecheckList() {
    const st = window._bulkPrecheckState;
    const container = document.getElementById('bulk-wa-precheck-list');
    const sendBtn = document.getElementById('btn-confirm-bulk-wa-send');
    if (!st || !container) return;

    const tab = st.activeTab;
    const rows = tab === 'absent' ? st.absentList : (tab === 'fees' ? st.feeList : st.noPhoneList);

    if (tab === 'no-phone') {
        if (sendBtn) sendBtn.style.display = 'none';
        container.innerHTML = rows.length ? rows.map(s => {
            const tags = [];
            if (!s.attended) tags.push('غائب النهاردة');
            if (s.feeStatus === 'partial' || s.feeStatus === 'unpaid') tags.push('عليه فلوس');
            if (!tags.length) tags.push('بدون رقم صحيح');
            return `
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; background:rgba(245,158,11,0.08); border:1px solid ${st.focusStudentId === s.id ? '#ef4444' : 'rgba(245,158,11,0.35)'}; border-radius:12px; padding:10px 12px; margin-bottom:8px;">
                    <div style="min-width:170px;">
                        <strong style="color:#fff;">${escapeHtml(s.name)}</strong>
                        <div style="font-size:0.78rem; color:#fde68a;">${escapeHtml(tags.join(' • '))} • ${escapeHtml(s.group || '')}</div>
                    </div>
                    <div style="display:flex; gap:6px; flex:1; max-width:340px;">
                        <input type="tel" id="bulk-fix-phone-${escapeHtml(s.id)}" class="search-input" value="${escapeHtml(s.parentPhone || '')}" placeholder="01012345678" style="flex:1; min-width:130px;">
                        <button type="button" onclick="saveMissingPhoneFromBulk('${escapeHtml(s.id)}')" class="btn btn-sm" style="background:#2ed573; color:#020d1a; font-weight:800;">حفظ 💾</button>
                    </div>
                </div>`;
        }).join('') : '<div style="text-align:center; padding:18px; color:#2ed573;">جميع الطلاب لديهم أرقام موبايل مصرية صحيحة! ✅</div>';
        return;
    }

    if (sendBtn) {
        sendBtn.style.display = 'inline-flex';
        const validSelected = rows.filter(s => validateEgyptianPhone(s.parentPhone, { required: true }).valid && st.selectedIds.has(s.id)).length;
        sendBtn.innerHTML = `<i class="fa-brands fa-whatsapp"></i> إرسال للمحددين (${validSelected}) 📲`;
    }

    if (!rows.length) {
        container.innerHTML = `<div style="text-align:center; padding:18px; color:#2ed573;">${tab === 'absent' ? 'لا يوجد طلاب غائبون اليوم 🎉' : 'لا يوجد طلاب متأخرون في المصروفات 🎉'}</div>`;
        return;
    }

    container.innerHTML = rows.map(s => {
        const phoneRes = validateEgyptianPhone(s.parentPhone, { required: true });
        const checked = phoneRes.valid && st.selectedIds.has(s.id);
        return `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.12); border-radius:12px; padding:10px 12px; margin-bottom:8px;">
                <label style="display:flex; align-items:center; gap:10px; cursor:${phoneRes.valid ? 'pointer' : 'not-allowed'}; flex:1;">
                    <input type="checkbox" ${checked ? 'checked' : ''} ${phoneRes.valid ? '' : 'disabled'} onchange="toggleBulkPrecheckRecipient('${escapeHtml(s.id)}', this.checked)">
                    <div>
                        <strong style="color:#fff;">${escapeHtml(s.name)}</strong>
                        <div style="font-size:0.78rem; color:${phoneRes.valid ? '#86efac' : '#fca5a5'};">
                            ${escapeHtml(s.group || '')} • ${phoneRes.valid ? escapeHtml(phoneRes.normalized) : 'من غير رقم صالح (أضفه من تبويب من غير رقم)'}
                        </div>
                    </div>
                </label>
                ${!phoneRes.valid ? `<button type="button" onclick="switchBulkPrecheckTab('no-phone')" class="btn btn-sm" style="background:rgba(245,158,11,0.2); color:#fbbf24; border:1px solid rgba(245,158,11,0.4);">إضافة رقم ✏️</button>` : ''}
            </div>`;
    }).join('');
}

window.toggleBulkPrecheckRecipient = function(studentId, checked) {
    const st = window._bulkPrecheckState;
    if (!st) return;
    if (checked) st.selectedIds.add(studentId);
    else st.selectedIds.delete(studentId);
    renderBulkPrecheckList();
};

window.saveMissingPhoneFromBulk = function(studentId) {
    const inp = document.getElementById('bulk-fix-phone-' + studentId);
    const phoneRes = validateEgyptianPhone(inp?.value || '', { required: true });
    if (!phoneRes.valid) {
        return markFieldInvalidAndFocus(inp, phoneRes.error);
    }
    const list = getTeacherStudents();
    const stu = list.find(s => s.id === studentId);
    if (!stu) return;
    stu.parentPhone = phoneRes.normalized;
    saveTeacherStudents(list);
    renderTeacherGradebook();
    openBulkWhatsAppPrecheckDialog(window._bulkPrecheckState?.activeTab || 'no-phone');
};

window.confirmSendSelectedBulkWhatsApp = function() {
    const st = window._bulkPrecheckState;
    if (!st) return;
    const rows = st.activeTab === 'fees' ? st.feeList : st.absentList;
    const targets = rows.filter(s => validateEgyptianPhone(s.parentPhone, { required: true }).valid && st.selectedIds.has(s.id));
    if (!targets.length) {
        return alert('لم يتم تحديد أي طالب برقم موبايل مصري صالح للإرسال.');
    }
    closeNativeDialog('bulk-wa-precheck-dialog');
    targets.forEach((stu, idx) => {
        const sendOne = () => {
            if (st.activeTab === 'fees') sendSingleFeeReminderWhatsApp(stu.id);
            else sendParentReportWhatsApp(stu.id);
        };
        if (idx === 0) sendOne();
        else setTimeout(sendOne, idx * 800);
    });
};

// --- 6. Per-Exam "Not Submitted Yet" Roster (#live-not-submitted-card) ---
function normalizeArabicNameForCompare(name) {
    return String(name || '')
        .replace(/[\u064B-\u065F\u0670]/g, '')
        .replace(/[أإآ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
}

window.renderLiveNotSubmittedReport = function(explicitExamCode, explicitSubmissions) {
    const bodyEl = document.getElementById('live-not-submitted-body');
    const countEl = document.getElementById('live-not-submitted-count');
    if (!bodyEl) return;

    const selectEl = document.getElementById('live-results-exam-select');
    const activeCode = explicitExamCode || (selectEl ? selectEl.value : 'all') || 'all';
    const exams = getTeacherOwnPublishedExams();

    if (activeCode === 'all') {
        if (countEl) countEl.innerText = 'اختر امتحاناً محدداً';
        if (!exams.length) {
            bodyEl.innerHTML = '<div style="color:var(--text-muted); font-size:0.86rem; text-align:center; padding:12px;">لا توجد امتحانات منشورة حتى الآن.</div>';
            return;
        }
        bodyEl.innerHTML = `
            <div style="color:#cbd5e1; font-size:0.88rem; margin-bottom:10px;">اختر امتحاناً لعرض كشف الطلاب الذين لم يسلموا بعد:</div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
                ${exams.map(ex => `<button type="button" onclick="selectExamForMissingReport('${escapeHtml(ex.code)}')" class="btn btn-sm" style="background:rgba(0,229,255,0.14); color:#00e5ff; border:1px solid rgba(0,229,255,0.35);">${escapeHtml(ex.topic || ex.subject)} (${escapeHtml(ex.code)})</button>`).join('')}
            </div>`;
        return;
    }

    const examObj = exams.find(e => e.code === activeCode || e.id === activeCode);
    let subs = Array.isArray(explicitSubmissions) ? explicitSubmissions : [];
    if (!subs.length) {
        try { subs = JSON.parse(localStorage.getItem('study_exam_submissions_' + activeCode) || '[]'); } catch (e) { subs = []; }
    }
    const submittedNames = new Set(subs.map(s => normalizeArabicNameForCompare(s.studentName)).filter(Boolean));
    const submittedPhones = new Set(subs.map(s => validateEgyptianPhone(s.parentPhone).normalized).filter(Boolean));

    const scopeVal = document.getElementById('live-missing-scope-select')?.value || 'matching-stage';
    const allRoster = getTeacherStudents();
    let targetRoster = allRoster;
    if (scopeVal === 'matching-stage' && examObj && examObj.stage) {
        const stageMatched = allRoster.filter(s => s.stage === examObj.stage);
        if (stageMatched.length > 0) targetRoster = stageMatched;
    }

    const missingStudents = targetRoster.filter(s => {
        const normName = normalizeArabicNameForCompare(s.name);
        const normPhone = validateEgyptianPhone(s.parentPhone).normalized;
        if (normName && submittedNames.has(normName)) return false;
        if (normPhone && submittedPhones.has(normPhone)) return false;
        return true;
    });

    window._lastNotSubmittedReport = { examCode: activeCode, examObj, missingStudents };
    if (countEl) countEl.innerText = missingStudents.length + ' طالب لم يسلم';

    if (!allRoster.length) {
        bodyEl.innerHTML = '<div style="color:var(--text-muted); font-size:0.86rem; text-align:center; padding:12px;">دفتر الطلاب فارغ؛ أضف طلابك للمقارنة ومعرفة من لم يسلم بعد.</div>';
        return;
    }
    if (!missingStudents.length) {
        bodyEl.innerHTML = '<div style="color:#2ed573; font-weight:700; text-align:center; padding:14px;">جميع طلاب هذه القائمة سلموا هذا الامتحان بنجاح! 🎉</div>';
        return;
    }

    bodyEl.innerHTML = `
        <div style="overflow-x:auto;">
            <table style="width:100%; border-collapse:collapse; text-align:right; font-size:0.88rem;">
                <thead>
                    <tr style="background:rgba(239,68,68,0.12); color:#fca5a5; border-bottom:1.5px solid rgba(239,68,68,0.35);">
                        <th style="padding:9px 10px;">م</th>
                        <th style="padding:9px 10px;">اسم الطالب</th>
                        <th style="padding:9px 10px;">الكود</th>
                        <th style="padding:9px 10px;">الصف والمجموعة</th>
                        <th style="padding:9px 10px;">هاتف ولي الأمر</th>
                        <th style="padding:9px 10px;">تذكير</th>
                    </tr>
                </thead>
                <tbody>
                    ${missingStudents.map((s, idx) => {
                        const phoneRes = validateEgyptianPhone(s.parentPhone, { required: true });
                        return `
                            <tr style="border-bottom:1px solid rgba(255,255,255,0.06);">
                                <td style="padding:8px 10px;">${idx + 1}</td>
                                <td style="padding:8px 10px; font-weight:700; color:#fff;">${escapeHtml(s.name)}</td>
                                <td style="padding:8px 10px; font-family:monospace; color:#fbbf24;">${escapeHtml(s.code || '---')}</td>
                                <td style="padding:8px 10px; color:#cbd5e1;">${escapeHtml(s.stage || '')} • ${escapeHtml(s.group || '')}</td>
                                <td style="padding:8px 10px; color:${phoneRes.valid ? '#86efac' : '#fca5a5'};">${phoneRes.valid ? escapeHtml(phoneRes.normalized) : 'من غير رقم'}</td>
                                <td style="padding:8px 10px;">
                                    <button type="button" onclick="sendMissingExamReminderWhatsApp('${escapeHtml(s.id)}', '${escapeHtml(activeCode)}')" class="btn btn-sm" style="background:#25d366; color:#020d1a; font-weight:800;">
                                        <i class="fa-brands fa-whatsapp"></i> تذكير
                                    </button>
                                </td>
                            </tr>`;
                    }).join('')}
                </tbody>
            </table>
        </div>`;
};

window.selectExamForMissingReport = function(examCode) {
    const select = document.getElementById('live-results-exam-select');
    if (select) select.value = examCode;
    renderLiveExamSubmissions(examCode);
};

window.sendMissingExamReminderWhatsApp = function(studentId, examCode) {
    const stu = getTeacherStudents().find(s => s.id === studentId);
    const exam = getPublishedExams().find(e => e.code === examCode || e.id === examCode);
    if (!stu || !exam) return;
    const link = window.location.origin + window.location.pathname + '?exam=' + encodeURIComponent(exam.code);
    const msg = encodeURIComponent(`السلام عليكم، تذكير للطالب (${stu.name}) بسرعة حل امتحان (${exam.subject}: ${exam.topic}) عبر كود: ${exam.code}\n${link}`);
    const phoneRes = validateEgyptianPhone(stu.parentPhone, { required: true });
    if (phoneRes.valid) {
        window.open('https://api.whatsapp.com/send?phone=2' + phoneRes.normalized + '&text=' + msg, '_blank');
    } else {
        window.open('https://api.whatsapp.com/send?text=' + msg, '_blank');
    }
};

window.printNotSubmittedExamReport = function() {
    const rep = window._lastNotSubmittedReport;
    if (!rep || !rep.examObj) return alert('اختر امتحاناً محدداً أولاً لمعاينة وطباعة كشف «لم يسلم بعد».');
    const teacherName = formatTeacherHonorificName(localStorage.getItem('study_username') || 'معلم المادة');
    const html = `
        <div style="color:#0f172a; background:#fff; padding:12px;">
            <div style="border-bottom:2px solid #0f172a; padding-bottom:10px; margin-bottom:12px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px;">
                <div>
                    <h2 style="margin:0 0 4px;">كشف الطلاب «لم يسلم بعد»</h2>
                    <div>الامتحان: <strong>${escapeHtml(rep.examObj.topic || rep.examObj.subject)}</strong> (${escapeHtml(rep.examCode)})</div>
                </div>
                <div style="text-align:left;">
                    <div><strong>${escapeHtml(teacherName)}</strong></div>
                    <div>عدد المتبقين: ${rep.missingStudents.length} طالب</div>
                </div>
            </div>
            <table style="width:100%; border-collapse:collapse; font-size:0.88rem; direction:rtl;">
                <thead>
                    <tr style="background:#fee2e2; color:#991b1b;">
                        <th style="padding:8px; border:1px solid #cbd5e1;">م</th>
                        <th style="padding:8px; border:1px solid #cbd5e1;">اسم الطالب</th>
                        <th style="padding:8px; border:1px solid #cbd5e1;">الكود</th>
                        <th style="padding:8px; border:1px solid #cbd5e1;">الصف والمجموعة</th>
                        <th style="padding:8px; border:1px solid #cbd5e1;">هاتف ولي الأمر</th>
                    </tr>
                </thead>
                <tbody>
                    ${rep.missingStudents.length ? rep.missingStudents.map((s, i) => `
                        <tr>
                            <td style="padding:7px; border:1px solid #cbd5e1; text-align:center;">${i + 1}</td>
                            <td style="padding:7px; border:1px solid #cbd5e1; font-weight:700;">${escapeHtml(s.name)}</td>
                            <td style="padding:7px; border:1px solid #cbd5e1; text-align:center;">${escapeHtml(s.code || '---')}</td>
                            <td style="padding:7px; border:1px solid #cbd5e1;">${escapeHtml(s.stage || '')} • ${escapeHtml(s.group || '')}</td>
                            <td style="padding:7px; border:1px solid #cbd5e1;">${escapeHtml(s.parentPhone || 'من غير رقم')}</td>
                        </tr>`).join('') : '<tr><td colspan="5" style="padding:14px; text-align:center;">لا يوجد طلاب متخلفون عن التسليم.</td></tr>'}
                </tbody>
            </table>
        </div>`;
    let sheet = document.getElementById('printable-not-submitted-sheet');
    if (!sheet) {
        sheet = document.createElement('div');
        sheet.id = 'printable-not-submitted-sheet';
        document.body.appendChild(sheet);
    }
    sheet.innerHTML = html;
    openPrintPreviewModal({
        title: 'معاينة كشف «لم يسلم بعد» (A4)',
        meta: 'كود الامتحان: ' + rep.examCode + ' • متبقي: ' + rep.missingStudents.length,
        printClass: 'printing-not-submitted-sheet',
        html
    });
};

// --- 7. Standalone Student Result & Full Per-Question Review Page (#student-results) ---
const STUDENT_RESULTS_HISTORY_KEY = 'study_student_exam_results';

window.getStudentResultsHistory = function() {
    try {
        const list = JSON.parse(localStorage.getItem(STUDENT_RESULTS_HISTORY_KEY) || '[]');
        return Array.isArray(list) ? list : [];
    } catch (e) {
        return [];
    }
};

window.saveStudentResultToHistory = function(submissionObj, exam) {
    if (!submissionObj) return;
    const entry = {
        ...submissionObj,
        teacherName: exam?.teacherName || window.currentLiveOnlineExam?.teacherName || 'معلم المادة',
        stage: submissionObj.stage || exam?.stage || ''
    };
    const list = [entry, ...getStudentResultsHistory().filter(x => x && x.id !== entry.id)].slice(0, 30);
    localStorage.setItem(STUDENT_RESULTS_HISTORY_KEY, JSON.stringify(list));
};

window.openStudentResultsHistoryPage = function(preferredId) {
    const list = getStudentResultsHistory();
    const targetId = preferredId || window.lastStudentSubmission?.id || (list[0] && list[0].id) || '';
    switchPage('student-results');
    renderStudentFullResultPage(targetId);
};

window.openStudentFullResultPage = function() {
    const subId = window.lastStudentSubmission?.id || '';
    if (window.lastStudentSubmission && !getStudentResultsHistory().some(x => x.id === subId)) {
        saveStudentResultToHistory(window.lastStudentSubmission, window.currentLiveOnlineExam);
    }
    closeModal('student-online-exam-modal');
    openStudentResultsHistoryPage(subId);
};

window.renderStudentFullResultPage = function(selectedId) {
    const selectEl = document.getElementById('student-results-history-select');
    const bodyEl = document.getElementById('student-result-page-body');
    if (!bodyEl) return;

    const list = getStudentResultsHistory();
    if (selectEl) {
        if (!list.length) {
            selectEl.innerHTML = '<option value="">لا توجد نتائج امتحانات مسجلة بعد</option>';
        } else {
            selectEl.innerHTML = list.map(r => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.subject || '')} (${escapeHtml(r.topic || '')}) — ${r.score}/${r.total} (${r.percentage}%)</option>`).join('');
            if (selectedId && list.some(r => r.id === selectedId)) {
                selectEl.value = selectedId;
            }
        }
    }

    const active = (selectedId && list.find(r => r.id === selectedId)) || list[0] || window.lastStudentSubmission || null;
    window._activeStudentResultRecord = active;
    if (!active) {
        bodyEl.innerHTML = '<div class="card" style="padding:28px; text-align:center; color:var(--text-muted);">لم تقم بحل أي اختبار إلكتروني بعد. أدخل كود الامتحان من لوحة التحكم لتظهر نتيجتك ومراجعة كل سؤال هنا.</div>';
        return;
    }

    const answers = Array.isArray(active.answers) ? active.answers : [];
    const letters = ['أ', 'ب', 'ج', 'د'];
    bodyEl.innerHTML = `
        <div class="card" style="padding:20px; margin-bottom:18px; border:1.5px solid rgba(46,213,115,0.45); background:linear-gradient(135deg, rgba(46,213,115,0.12), rgba(0,229,255,0.06));">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                <div>
                    <h2 style="margin:0 0 4px; color:#2ed573; font-size:1.35rem;">${escapeHtml(active.subject || '')} — ${escapeHtml(active.topic || '')}</h2>
                    <div style="font-size:0.88rem; color:#cbd5e1;">الطالب: <strong>${escapeHtml(active.studentName || '')}</strong> • المعلم: ${escapeHtml(formatTeacherHonorificName(active.teacherName || 'معلم المادة'))}</div>
                    <div style="font-size:0.82rem; color:var(--text-muted); margin-top:4px;">الوقت المستغرق: ${escapeHtml(active.timeTakenFormatted || '')} • التاريخ: ${escapeHtml(formatDisplayDateArabic(active.submittedAt))}</div>
                </div>
                <div style="text-align:center; padding:12px 20px; border-radius:14px; background:rgba(0,0,0,0.3); border:1px solid rgba(46,213,115,0.45);">
                    <div style="font-size:2rem; font-weight:900; color:#2ed573;">${Number(active.score) || 0} / ${Number(active.total) || 0}</div>
                    <div style="font-size:0.95rem; font-weight:700; color:#86efac;">${Number(active.percentage) || 0}%</div>
                </div>
            </div>
        </div>
        <div style="display:flex; flex-direction:column; gap:12px;">
            ${answers.map(ans => {
                const opts = Array.isArray(ans.options) ? ans.options : [];
                return `
                    <div class="card" style="padding:16px; border:1.5px solid ${ans.isCorrect ? 'rgba(46,213,115,0.4)' : 'rgba(239,68,68,0.4)'};">
                        <div style="font-weight:800; font-size:1.05rem; color:#fff; margin-bottom:8px;">
                            ${ans.isCorrect ? '✅' : '❌'} سؤال ${Number(ans.questionNumber) || 1}: ${formatExamMathSafeHtml(ans.questionText)}
                        </div>
                        ${ans.imageData ? `<div class="exam-question-image-wrap"><img src="${escapeHtml(ans.imageData)}" class="exam-question-image" alt="صورة السؤال ${Number(ans.questionNumber) || 1}"></div>` : ''}
                        ${opts.length ? `<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(min(210px,100%),1fr)); gap:8px; margin:10px 0;">
                            ${opts.map((opt, oi) => {
                                const isC = oi === ans.correctAnswerIndex;
                                const isS = oi === ans.studentAnswerIndex;
                                const bg = isC ? 'rgba(46,213,115,0.16)' : (isS && !isC ? 'rgba(239,68,68,0.16)' : 'rgba(255,255,255,0.03)');
                                const br = isC ? '#2ed573' : (isS && !isC ? '#ef4444' : 'rgba(255,255,255,0.12)');
                                return `<div style="padding:8px 10px; border-radius:8px; background:${bg}; border:1px solid ${br}; font-size:0.88rem;">
                                    <strong>(${letters[oi] || (oi + 1)})</strong> ${formatExamMathSafeHtml(opt)}
                                    ${isC ? ' <span style="color:#2ed573; font-weight:800;">✓ الصحيحة</span>' : ''}
                                    ${isS && !isC ? ' <span style="color:#fca5a5; font-weight:800;">✗ إجابتك</span>' : ''}
                                </div>`;
                            }).join('')}
                        </div>` : ''}
                        <div style="font-size:0.86rem; color:${ans.isCorrect ? '#86efac' : '#fca5a5'}; margin-top:6px;">
                            إجابتك: ${formatExamMathSafeHtml(ans.studentAnswerText)} • الإجابة الصحيحة: ${formatExamMathSafeHtml(ans.correctAnswerText)}
                        </div>
                        ${ans.explanation ? `<div style="font-size:0.84rem; color:#fde68a; margin-top:6px; background:rgba(255,165,2,0.08); padding:8px 10px; border-radius:8px;">💡 التفسير: ${formatExamMathSafeHtml(ans.explanation)}</div>` : ''}
                    </div>`;
            }).join('')}
        </div>`;
};

window.printStudentExamResultPage = function() {
    const rec = window._activeStudentResultRecord || window.lastStudentSubmission;
    if (!rec) return alert('لا توجد نتيجة امتحان محددة للطباعة.');
    const answers = Array.isArray(rec.answers) ? rec.answers : [];
    const html = `
        <div style="color:#0f172a; background:#fff; padding:12px;">
            <div style="border-bottom:2px solid #0f172a; padding-bottom:10px; margin-bottom:14px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px;">
                <div>
                    <h2 style="margin:0 0 4px;">تقرير نتيجة الطالب والمراجعة النموذجية</h2>
                    <div>${escapeHtml(rec.subject || '')} — ${escapeHtml(rec.topic || '')}</div>
                    <div>الطالب: <strong>${escapeHtml(rec.studentName || '')}</strong></div>
                </div>
                <div style="text-align:left;">
                    <div style="font-size:1.35rem; font-weight:900; color:#15803d;">${rec.score} / ${rec.total} (${rec.percentage}%)</div>
                    <div>الوقت: ${escapeHtml(rec.timeTakenFormatted || '')}</div>
                </div>
            </div>
            ${answers.map(a => `
                <div style="border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px; margin-bottom:10px; page-break-inside:avoid; break-inside:avoid;">
                    <div style="font-weight:800; margin-bottom:4px;">${a.isCorrect ? '✓' : '✗'} س ${Number(a.questionNumber) || 1}: ${formatExamMathSafeHtml(a.questionText)}</div>
                    ${a.imageData ? `<div class="exam-question-image-wrap"><img src="${escapeHtml(a.imageData)}" class="exam-question-image" alt="صورة السؤال"></div>` : ''}
                    <div style="font-size:0.86rem; color:#334155;">إجابتك: ${formatExamMathSafeHtml(a.studentAnswerText)} | الصحيحة: ${formatExamMathSafeHtml(a.correctAnswerText)}</div>
                    ${a.explanation ? `<div style="font-size:0.84rem; color:#475569; margin-top:4px;">التفسير: ${formatExamMathSafeHtml(a.explanation)}</div>` : ''}
                </div>`).join('')}
        </div>`;

    let sheet = document.getElementById('printable-student-result-sheet');
    if (!sheet) {
        sheet = document.createElement('div');
        sheet.id = 'printable-student-result-sheet';
        document.body.appendChild(sheet);
    }
    sheet.innerHTML = html;
    openPrintPreviewModal({
        title: 'معاينة نتيجة الطالب قبل الطباعة (A4)',
        meta: rec.studentName + ' • ' + rec.score + '/' + rec.total,
        printClass: 'printing-student-result-sheet',
        html
    });
};
