/* ══════════════════════════════════════════════════════════════════
   سَكِينَة — Core Application Controller, State, Scheduler & Home
   ══════════════════════════════════════════════════════════════════ */

(function () {
  const STORE_KEY = 'sakeena_state_v1';
  const TODAY = () => new Date().toISOString().slice(0, 10);

  const DEFAULT_STATE = {
    theme: 'light',
    quranSize: 1.95,
    cityId: 'cairo',
    method: 'Egypt',
    madhab: 'shafi',
    hijriOffset: 0,
    keepInTray: true,
    autoStart: false,
    notifyPrayers: true,
    notifyAdhanSound: true,
    notifyAdhkar: true,
    notifyFridayKahf: true,
    notifyFasting: true,
    notifyHourlyDhikr: false,
    prayerToggles: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
    lastRead: { surah: 1, ayah: 1, page: 1 },
    bookmarks: [], // { surah, ayah, text, surahName, date }
    quranMode: 'mushaf', // 'mushaf' | 'ayah'
    tafsirEdition: 'ar.muyassar',
    reciter: 'ar.alafasy',
    khatma: { targetDays: 30, pagesRead: 0, startDate: TODAY() },
    tasbih: { activeId: 'subhan', counts: {}, todayTotal: 0, todayDate: TODAY(), lifetime: 0, sound: true, custom: [] },
    adhkarProgress: {}, // date -> { "catId:itemId": remaining }
    worshipLog: {}, // date -> { habitId: true }
    duas: [
      { id: 'd1', text: 'اللهم ارزقني الإخلاص في القول والعمل، وثبّت قلبي على دينك، وحبّب إليّ الإيمان وزيّنه في قلبي.', cat: 'القلب والثبات', date: TODAY(), answered: false }
    ],
    muhasabaLog: {}, // date -> { good, improve, gratitude }
    hadithBookmarks: [],
    lastNotified: {}
  };

  let state = loadStateSync();
  let currentView = 'home';
  let quranLoaded = false;
  let quranLoadingPromise = null;
  let tafsirLoaded = false;
  let tafsirLoadingPromise = null;
  let lastPrayerCalc = null;

  const VIEW_TITLES = {
    home: 'الرئيسية — سَكِينَة',
    quran: 'القرآن الكريم والتفسير',
    prayer: 'مواقيت الصلاة والأذان',
    adhkar: 'حصن المسلم والأذكار',
    tasbih: 'السبحة الإلكترونية',
    hadith: 'الأربعون النووية والأحاديث القدسية',
    names: 'أسماء الله الحسنى',
    worship: 'قربك من الله والمحاسبة اليومية',
    tools: 'اتجاه القبلة والتقويم الهجري والزكاة',
    settings: 'الإعدادات والنسخ الاحتياطي'
  };

  function deepMerge(target, src) {
    if (!src || typeof src !== 'object') return target;
    const out = Array.isArray(target) ? [...target] : { ...target };
    for (const k of Object.keys(src)) {
      if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && target[k] && typeof target[k] === 'object') {
        out[k] = deepMerge(target[k], src[k]);
      } else {
        out[k] = src[k];
      }
    }
    return out;
  }

  function loadStateSync() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return deepMerge(DEFAULT_STATE, JSON.parse(raw));
    } catch (_e) {}
    return structuredClone(DEFAULT_STATE);
  }

  let saveTimer = null;
  function saveState() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (_e) {}
    if (window.sakeenaDesktop && window.sakeenaDesktop.writeState) {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        window.sakeenaDesktop.writeState(state).catch(() => {});
      }, 300);
    }
  }

  function esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function toast(msg, ms = 2800) {
    const stack = document.getElementById('toastStack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity 0.25s'; setTimeout(() => el.remove(), 260); }, ms);
  }

  function openModal(title, html) {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = html;
    document.getElementById('modalBackdrop').classList.add('open');
  }

  function closeModal() {
    document.getElementById('modalBackdrop').classList.remove('open');
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme === 'dark' ? 'dark' : 'light');
    document.documentElement.style.setProperty('--quran-size', `${state.quranSize}rem`);
    const icon = document.getElementById('themeIcon');
    if (icon) {
      icon.innerHTML = state.theme === 'dark'
        ? '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>'
        : '<path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/>';
    }
  }

  function getCurrentCity() {
    return window.SAKEENA_EXTRAS.cities.find((c) => c.id === state.cityId) || window.SAKEENA_EXTRAS.cities[0];
  }

  function stripArabic(text) {
    return String(text || '')
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[ٱأإآ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه');
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function ensureQuran() {
    if (window.SAKEENA_QURAN) {
      quranLoaded = true;
      return Promise.resolve(window.SAKEENA_QURAN);
    }
    if (!quranLoadingPromise) {
      quranLoadingPromise = loadScript('./data/quran-data.js').then(() => {
        quranLoaded = true;
        return window.SAKEENA_QURAN;
      });
    }
    return quranLoadingPromise;
  }

  function ensureTafsir() {
    if (window.SAKEENA_TAFSIR) {
      tafsirLoaded = true;
      return Promise.resolve(window.SAKEENA_TAFSIR);
    }
    if (!tafsirLoadingPromise) {
      tafsirLoadingPromise = loadScript('./data/tafsir-data.js').then(() => {
        tafsirLoaded = true;
        return window.SAKEENA_TAFSIR;
      });
    }
    return tafsirLoadingPromise;
  }

  function sendNotification(title, body, section = 'home') {
    if (window.sakeenaDesktop && window.sakeenaDesktop.notify) {
      window.sakeenaDesktop.notify({ title, body, section });
    } else if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  }

  function computeNextPrayer(now = new Date()) {
    const city = getCurrentCity();
    const todayCalc = window.SakeenaPrayer.calculatePrayerTimes(now, city.lat, city.lng, {
      method: state.method,
      madhab: state.madhab,
      timeZone: city.tz
    });
    const order = [
      { key: 'fajr', label: 'الفجر' },
      { key: 'sunrise', label: 'الشروق' },
      { key: 'dhuhr', label: 'الظهر' },
      { key: 'asr', label: 'العصر' },
      { key: 'maghrib', label: 'المغرب' },
      { key: 'isha', label: 'العشاء' }
    ];
    const obligatory = order.filter((o) => o.key !== 'sunrise');
    const nowMin = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;

    // Compare using city's current wall clock
    let cityNowMin = nowMin;
    try {
      const dtf = new Intl.DateTimeFormat('en-US', { timeZone: city.tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
      const parts = dtf.formatToParts(now);
      const map = {};
      parts.forEach((p) => { map[p.type] = p.value; });
      const h = map.hour === '24' ? 0 : Number(map.hour);
      cityNowMin = h * 60 + Number(map.minute) + Number(map.second) / 60;
    } catch (_e) {}

    let next = null;
    for (const o of obligatory) {
      const hr = todayCalc.hours[o.key];
      if (hr != null && hr * 60 > cityNowMin) {
        next = { ...o, hours: hr, remainingMs: (hr * 60 - cityNowMin) * 60000 };
        break;
      }
    }
    if (!next) {
      const tom = new Date(now.getTime() + 86400000);
      const tomCalc = window.SakeenaPrayer.calculatePrayerTimes(tom, city.lat, city.lng, {
        method: state.method,
        madhab: state.madhab,
        timeZone: city.tz
      });
      const hr = tomCalc.hours.fajr;
      next = { key: 'fajr', label: 'الفجر', hours: hr, remainingMs: ((24 + hr) * 60 - cityNowMin) * 60000, tomorrow: true };
    }
    lastPrayerCalc = { todayCalc, next, city, cityNowMin };
    return lastPrayerCalc;
  }

  function updateClockAndScheduler() {
    const now = new Date();
    const { todayCalc, next, city } = computeNextPrayer(now);
    const hijri = window.SakeenaPrayer.getHijriDate(now, state.hijriOffset);
    const gregStr = now.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    const topH = document.getElementById('topHijriDate');
    const topG = document.getElementById('topGregDate');
    if (topH) topH.textContent = hijri.formatted;
    if (topG) topG.textContent = gregStr;

    const dur = window.SakeenaPrayer.formatDuration(next.remainingMs);
    const sbName = document.getElementById('sbNextName');
    const sbTimer = document.getElementById('sbNextTimer');
    if (sbName) sbName.textContent = `${next.label} • ${window.SakeenaPrayer.formatTime12Ar(next.hours)}`;
    if (sbTimer) sbTimer.textContent = dur;

    // Update Home countdown if visible
    const hcPrayer = document.getElementById('hcPrayer');
    const hcTimer = document.getElementById('hcTimer');
    if (hcPrayer) hcPrayer.textContent = `صلاة ${next.label}`;
    if (hcTimer) hcTimer.textContent = dur;

    // Update Electron tray label roughly every 30s
    if (window.sakeenaDesktop && window.sakeenaDesktop.updateTray && now.getSeconds() % 30 === 0) {
      window.sakeenaDesktop.updateTray(`${next.label} بعد ${dur.slice(0, 5)} (${city.name})`);
    }

    // Native Prayer & Reminders Scheduler (once per minute)
    const minuteKey = `${TODAY()}_${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    if (state.lastNotified._lastMin !== minuteKey) {
      state.lastNotified._lastMin = minuteKey;

      if (state.notifyPrayers) {
        const curTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const labels = { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
        for (const k of Object.keys(labels)) {
          if (!state.prayerToggles[k]) continue;
          const hr = todayCalc.hours[k];
          if (hr == null) continue;
          const tm = Math.round(hr * 60) % 1440;
          const pStr = `${String(Math.floor(tm / 60)).padStart(2, '0')}:${String(tm % 60).padStart(2, '0')}`;
          const nKey = `prayer_${k}_${TODAY()}`;
          if (pStr === curTime && !state.lastNotified[nKey]) {
            state.lastNotified[nKey] = true;
            saveState();
            if (state.notifyAdhanSound) window.SakeenaSound.playAdhanChime();
            sendNotification(`حان الآن وقت صلاة ${labels[k]}`, `حسب توقيت مدينة ${city.name} — تقبّل الله طاعتكم.`, 'prayer');
            toast(`حان الآن وقت صلاة ${labels[k]}`);
          }
        }
      }

      // Friday Surah Al-Kahf reminder at 10:00
      if (state.notifyFridayKahf && now.getDay() === 5 && now.getHours() === 10 && now.getMinutes() === 0) {
        const kKey = `kahf_${TODAY()}`;
        if (!state.lastNotified[kKey]) {
          state.lastNotified[kKey] = true;
          saveState();
          sendNotification('جمعة مباركة — سورة الكهف', 'لا تنس قراءة سورة الكهف والإكثار من الصلاة على النبي ﷺ.', 'quran');
        }
      }

      // Hourly gentle dhikr reminder
      if (state.notifyHourlyDhikr && now.getMinutes() === 0 && now.getHours() >= 8 && now.getHours() <= 22) {
        const hKey = `dhikr_${TODAY()}_${now.getHours()}`;
        if (!state.lastNotified[hKey]) {
          state.lastNotified[hKey] = true;
          saveState();
          const phrases = ['سبحان الله وبحمده، سبحان الله العظيم', 'أستغفر الله العظيم وأتوب إليه', 'اللهم صلّ وسلّم على نبينا محمد ﷺ', 'لا حول ولا قوة إلا بالله العلي العظيم', 'لا إله إلا أنت سبحانك إني كنت من الظالمين'];
          sendNotification('تذكير بذكر الله', phrases[now.getHours() % phrases.length], 'tasbih');
        }
      }
    }
  }

  function updateOnlineBadge() {
    const badge = document.getElementById('netStatusBadge');
    if (!badge) return;
    if (navigator.onLine) {
      badge.textContent = 'أونلاين';
      badge.classList.remove('offline');
    } else {
      badge.textContent = 'أوفلاين';
      badge.classList.add('offline');
    }
  }

  function navigate(view) {
    if (!VIEW_TITLES[view]) view = 'home';
    currentView = view;
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    document.querySelectorAll('.view-panel').forEach((p) => p.classList.toggle('active', p.id === `view-${view}`));
    document.getElementById('pageHeading').textContent = VIEW_TITLES[view];
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('contentScroll').scrollTop = 0;

    renderView(view);
  }

  function renderView(view) {
    if (view === 'home') renderHome();
    else if (view === 'quran' && window.SakeenaViews?.quran) window.SakeenaViews.quran();
    else if (view === 'prayer' && window.SakeenaViews?.prayer) window.SakeenaViews.prayer();
    else if (view === 'adhkar' && window.SakeenaViews?.adhkar) window.SakeenaViews.adhkar();
    else if (view === 'tasbih' && window.SakeenaViews?.tasbih) window.SakeenaViews.tasbih();
    else if (view === 'hadith' && window.SakeenaViews?.hadith) window.SakeenaViews.hadith();
    else if (view === 'names' && window.SakeenaViews?.names) window.SakeenaViews.names();
    else if (view === 'worship' && window.SakeenaViews?.worship) window.SakeenaViews.worship();
    else if (view === 'tools' && window.SakeenaViews?.tools) window.SakeenaViews.tools();
    else if (view === 'settings' && window.SakeenaViews?.settings) window.SakeenaViews.settings();
  }

  // ═══════════════ Home Sanctuary View ═══════════════
  function renderHome() {
    const el = document.getElementById('view-home');
    const now = new Date();
    const { todayCalc, next, city } = computeNextPrayer(now);
    const hijri = window.SakeenaPrayer.getHijriDate(now, state.hijriOffset);
    const hr = now.getHours();
    const greeting = hr < 12 ? 'صباح الخير والبركة' : hr < 17 ? 'طاب يومك بذكر الله' : 'مساء السكينة والطمأنينة';

    // Determine daily rotating Hadith from Nawawi
    const dayIdx = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
    const nawawiList = window.SAKEENA_NAWAWI?.hadiths || [];
    const todayHadith = nawawiList.length ? nawawiList[dayIdx % nawawiList.length] : null;

    // Worship progress today
    const habits = window.SAKEENA_EXTRAS.worshipHabits;
    const todayLog = state.worshipLog[TODAY()] || {};
    const doneCount = habits.filter((h) => todayLog[h.id]).length;
    const pct = Math.round((doneCount / habits.length) * 100);
    const circ = 2 * Math.PI * 38;
    const offset = circ - (pct / 100) * circ;

    // Sunnah banners (Friday Kahf / Monday-Thursday fasting / White days)
    const dow = now.getDay();
    let sunnahHtml = '';
    if (dow === 5) {
      sunnahHtml = `
        <div class="sunnah-banner">
          <div class="sunnah-banner-text">
            <strong>جمعة مباركة — سُنن يوم الجمعة</strong>
            <span>لا تنس قراءة سورة الكهف، الإكثار من الصلاة على النبي ﷺ، وتحرّي ساعة الاستجابة آخر النهار.</span>
          </div>
          <button class="btn btn-primary btn-sm" id="homeKahfBtn">اقرأ سورة الكهف</button>
        </div>`;
    } else if (hijri.day >= 13 && hijri.day <= 15) {
      sunnahHtml = `
        <div class="sunnah-banner">
          <div class="sunnah-banner-text">
            <strong>الأيام البيض (${hijri.day} ${hijri.monthName})</strong>
            <span>صيام ثلاثة أيام من كل شهر يعدل صيام الدهر كله.</span>
          </div>
          <button class="btn btn-gold btn-sm" data-goto="worship">سجّل صيامك</button>
        </div>`;
    } else if (dow === 0 || dow === 3) {
      sunnahHtml = `
        <div class="sunnah-banner">
          <div class="sunnah-banner-text">
            <strong>تذكير بالصيام: غداً ${dow === 0 ? 'الإثنين' : 'الخميس'}</strong>
            <span>تُعرض الأعمال على الله يومَي الإثنين والخميس، وكان النبي ﷺ يتحرى صيامهما.</span>
          </div>
          <button class="btn btn-gold btn-sm" data-goto="prayer">وقت الفجر</button>
        </div>`;
    }

    const prayerOrder = [
      { key: 'fajr', label: 'الفجر' },
      { key: 'sunrise', label: 'الشروق' },
      { key: 'dhuhr', label: 'الظهر' },
      { key: 'asr', label: 'العصر' },
      { key: 'maghrib', label: 'المغرب' },
      { key: 'isha', label: 'العشاء' }
    ];

    const curatedAyahs = [
      { t: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ', ref: 'سورة الرعد: 28', taf: 'بذكر الله وحده وعبادته وتلاوة كتابه تسكن القلوب وتطمئن وتزول وحشتها.', s: 13, a: 28 },
      { t: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا', ref: 'سورة الشرح: 5-6', taf: 'وعدٌ إلهي مؤكد بأن بعد كل شدة فرجاً ويسراً قريباً، ولن يغلب عسرٌ يُسرَين.', s: 94, a: 5 },
      { t: 'وَمَن يَتَّقِ اللَّهَ يَجْعَل لَّهُ مَخْرَجًا وَيَرْزُقْهُ مِنْ حَيْثُ لَا يَحْتَسِبُ', ref: 'سورة الطلاق: 2-3', taf: 'تقوى الله سبب للخروج من كل ضيق وفتح أبواب الرزق من جهات لم تخطر على البال.', s: 65, a: 2 },
      { t: 'وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ ۖ أُجِيبُ دَعْوَةَ الدَّاعِ إِذَا دَعَانِ', ref: 'سورة البقرة: 186', taf: 'الله قريب من عباده بلا واسطة، يسمع النجوى ويجيب دعاء الصادق الملحّ.', s: 2, a: 186 },
      { t: 'قُلْ يَا عِبَادِيَ الَّذِينَ أَسْرَفُوا عَلَىٰ أَنفُسِهِمْ لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ', ref: 'سورة الزمر: 53', taf: 'باب التوبة مفتوح مهما عظمت الذنوب، إن الله يغفر الذنوب جميعاً للتائبين.', s: 39, a: 53 }
    ];
    const dAyah = curatedAyahs[dayIdx % curatedAyahs.length];

    el.innerHTML = `
      <div class="hero-sanctuary">
        <div style="position:relative;z-index:1">
          <div class="hero-greeting">${greeting} • ${esc(city.name)}، ${esc(city.country)}</div>
          <h2 class="hero-title">اجعل يومك عامراً بالذكر والقرآن</h2>
          <p class="hero-sub">المساحة الهادئة لصلواتك، وردك القرآني، أذكارك، محاسبتك اليومية، وكل ما يقرّبك إلى الله عزّ وجل — متاح أوفلاين بالكامل.</p>
          <div class="hero-actions">
            <button class="hero-btn-light" id="homeResumeQuran">أكمل ورد القرآن (سورة ${state.lastRead.surah} • آية ${state.lastRead.ayah})</button>
            <button class="hero-btn-ghost" data-goto="adhkar">${hr < 15 ? 'أذكار الصباح' : 'أذكار المساء'}</button>
            <button class="hero-btn-ghost" data-goto="tasbih">ابدأ التسبيح</button>
          </div>
        </div>
        <div class="hero-countdown-box">
          <div class="hc-label">الوقت المتبقي على</div>
          <div class="hc-prayer" id="hcPrayer">صلاة ${next.label}</div>
          <div class="hc-timer" id="hcTimer">${window.SakeenaPrayer.formatDuration(next.remainingMs)}</div>
          <div class="hc-meta">موعد الأذان: ${window.SakeenaPrayer.formatTime12Ar(next.hours)} • الثلث الأخير: ${window.SakeenaPrayer.formatTime12Ar(todayCalc.hours.lastThird)}</div>
        </div>
      </div>

      ${sunnahHtml}

      <div class="prayer-strip">
        ${prayerOrder.map((p) => `
          <div class="p-cell ${next.key === p.key ? 'next' : ''}">
            <div class="p-name">${p.label}</div>
            <div class="p-time">${window.SakeenaPrayer.formatTime12Ar(todayCalc.hours[p.key])}</div>
            <div class="p-status">${next.key === p.key ? 'الصلاة القادمة' : ''}</div>
          </div>
        `).join('')}
      </div>

      <div class="grid-2 mb-4">
        <div class="card">
          <div class="card-header">
            <div class="card-title">آية اليوم والتدبر</div>
            <button class="btn btn-soft btn-sm" id="homeOpenAyahBtn">افتح في المصحف</button>
          </div>
          <div class="daily-ayah-text">﴿${dAyah.t}﴾</div>
          <div style="text-align:center;font-size:0.8rem;font-weight:700;color:var(--gold)">${dAyah.ref}</div>
          <div class="daily-tafsir-box">${dAyah.taf}</div>
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title">ورد الطاعات اليومي</div>
            <button class="btn btn-soft btn-sm" data-goto="worship">فتح المحاسبة</button>
          </div>
          <div class="progress-ring-wrap">
            <svg class="progress-ring-svg" viewBox="0 0 96 96">
              <circle class="progress-ring-bg" cx="48" cy="48" r="38"></circle>
              <circle class="progress-ring-fg" cx="48" cy="48" r="38" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"></circle>
            </svg>
            <div>
              <div style="font-size:1.65rem;font-weight:800;color:var(--primary)">${pct}%</div>
              <div style="font-size:0.88rem;font-weight:700">أنجزت ${doneCount} من ${habits.length} طاعة اليوم</div>
              <div class="card-subtitle mt-2">مجموع التسبيحات اليوم: <strong>${state.tasbih.todayDate === TODAY() ? state.tasbih.todayTotal : 0}</strong></div>
            </div>
          </div>
          <div class="mt-3" style="padding-top:12px;border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center">
            <span class="card-subtitle">الثلث الأخير من الليل (قيام ودعاء):</span>
            <strong style="color:var(--gold);font-size:0.88rem">${window.SakeenaPrayer.formatTime12Ar(todayCalc.hours.lastThird)}</strong>
          </div>
        </div>
      </div>

      ${todayHadith ? `
      <div class="card mb-4">
        <div class="card-header">
          <div class="card-title">حديث اليوم — الأربعون النووية (حديث ${todayHadith.hadithnumber})</div>
          <button class="btn btn-outline btn-sm" data-goto="hadith">تصفح كل الأحاديث</button>
        </div>
        <div class="hadith-body" style="font-size:1.25rem">${esc(todayHadith.text.slice(0, 420))}${todayHadith.text.length > 420 ? '...' : ''}</div>
      </div>` : ''}

      <div class="grid-4">
        <button class="quick-tile" data-goto="quran">
          <div class="quick-tile-title">القرآن الكريم</div>
          <div class="quick-tile-desc">114 سورة كاملة أوفلاين، بحث فوري، 6 تفاسير وتلاوات 6 قرّاء.</div>
        </button>
        <button class="quick-tile" data-goto="adhkar">
          <div class="quick-tile-title">حصن المسلم</div>
          <div class="quick-tile-desc">132 باباً من الأذكار الصحيحة مع عدادات تفاعلية وصوتيات.</div>
        </button>
        <button class="quick-tile" data-goto="names">
          <div class="quick-tile-title">أسماء الله الحسنى</div>
          <div class="quick-tile-desc">99 اسماً بمعانيها الإيمانية لتعرف ربك وتدعوه بها.</div>
        </button>
        <button class="quick-tile" data-goto="tools">
          <div class="quick-tile-title">القبلة والزكاة والتقويم</div>
          <div class="quick-tile-desc">بوصلة قبلة دقيقة، تقويم هجري بالمناسبات، وحاسبة زكاة شاملة.</div>
        </button>
      </div>
    `;

    el.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.goto));
    });
    const resumeBtn = document.getElementById('homeResumeQuran');
    if (resumeBtn) resumeBtn.addEventListener('click', () => {
      window.SakeenaQuranTarget = { surah: state.lastRead.surah, ayah: state.lastRead.ayah };
      navigate('quran');
    });
    const ayahBtn = document.getElementById('homeOpenAyahBtn');
    if (ayahBtn) ayahBtn.addEventListener('click', () => {
      window.SakeenaQuranTarget = { surah: dAyah.s, ayah: dAyah.a };
      navigate('quran');
    });
    const kahfBtn = document.getElementById('homeKahfBtn');
    if (kahfBtn) kahfBtn.addEventListener('click', () => {
      window.SakeenaQuranTarget = { surah: 18, ayah: 1 };
      navigate('quran');
    });
  }

  // ═══════════════ Global Search (Ctrl+K) ═══════════════
  function openGlobalSearch() {
    openModal('البحث الشامل في سكينة', `
      <input type="text" class="input" id="globalSearchInput" placeholder="ابحث في القرآن، الأذكار، الأحاديث النووية والقدسية، أو أسماء الله..." autofocus />
      <div id="globalSearchResults" class="mt-3" style="max-height:52vh;overflow-y:auto">
        <div class="card-subtitle" style="text-align:center;padding:24px">اكتب كلمة للبحث الفوري (بدون تشكيل أيضاً!)</div>
      </div>
    `);
    const inp = document.getElementById('globalSearchInput');
    const res = document.getElementById('globalSearchResults');
    let timer = null;

    inp.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        const q = stripArabic(inp.value.trim());
        if (q.length < 2) {
          res.innerHTML = '<div class="card-subtitle" style="text-align:center;padding:20px">اكتب حرفين على الأقل...</div>';
          return;
        }
        const hits = [];

        // 1. Names of Allah
        (window.SAKEENA_NAMES || []).forEach((n, idx) => {
          const m = window.SAKEENA_EXTRAS.namesMeaningsAr[idx] || '';
          if (stripArabic(n.name + ' ' + m).includes(q)) {
            hits.push({ type: 'اسم من أسماء الله', title: n.name, text: m, action: () => navigate('names') });
          }
        });

        // 2. Adhkar
        (window.SAKEENA_ADHKAR || []).forEach((cat) => {
          if (stripArabic(cat.category).includes(q)) {
            hits.push({ type: 'حصن المسلم', title: cat.category, text: `${cat.array.length} ذكر/دعاء`, action: () => { window.SakeenaAdhkarCat = cat.id; navigate('adhkar'); } });
          }
        });

        // 3. Nawawi + Qudsi
        (window.SAKEENA_NAWAWI?.hadiths || []).forEach((h) => {
          if (stripArabic(h.text).includes(q) && hits.length < 20) {
            hits.push({ type: `الأربعون النووية #${h.hadithnumber}`, title: 'حديث نبوي', text: h.text.slice(0, 140) + '...', action: () => { window.SakeenaHadithTab = 'nawawi'; navigate('hadith'); } });
          }
        });
        (window.SAKEENA_QUDSI?.hadiths || []).forEach((h) => {
          if (stripArabic(h.text).includes(q) && hits.length < 25) {
            hits.push({ type: `الأحاديث القدسية #${h.hadithnumber}`, title: 'حديث قدسي', text: h.text.slice(0, 140) + '...', action: () => { window.SakeenaHadithTab = 'qudsi'; navigate('hadith'); } });
          }
        });

        // 4. Quran (lazy load if needed)
        await ensureQuran();
        let qHits = 0;
        for (const s of window.SAKEENA_QURAN) {
          if (stripArabic(s.name).includes(q)) {
            hits.unshift({ type: 'سورة قرآنية', title: s.name, text: `${s.count} آية • ${s.rev === 'Meccan' ? 'مكية' : 'مدنية'}`, action: () => { window.SakeenaQuranTarget = { surah: s.num, ayah: 1 }; navigate('quran'); } });
          }
          for (const a of s.ayahs) {
            if (a.k && a.k.includes(q)) {
              hits.push({ type: `${s.name} • آية ${a.n}`, title: '', text: a.t, isQuran: true, action: () => { window.SakeenaQuranTarget = { surah: s.num, ayah: a.n }; navigate('quran'); } });
              qHits++;
              if (qHits >= 18) break;
            }
          }
          if (qHits >= 18) break;
        }

        if (!hits.length) {
          res.innerHTML = '<div class="card-subtitle" style="text-align:center;padding:24px">لا توجد نتائج مطابقة</div>';
          return;
        }

        res.innerHTML = hits.slice(0, 35).map((h, i) => `
          <div class="search-hit" data-hit="${i}">
            <div class="search-hit-meta">${esc(h.type)} ${h.title ? '— ' + esc(h.title) : ''}</div>
            <div class="${h.isQuran ? 'search-hit-text' : ''}" style="font-size:${h.isQuran ? '1.22rem' : '0.84rem'};color:var(--ink-secondary)">${esc(h.text)}</div>
          </div>
        `).join('');
        res.querySelectorAll('[data-hit]').forEach((node) => {
          node.addEventListener('click', () => {
            closeModal();
            hits[Number(node.dataset.hit)].action();
          });
        });
      }, 180);
    });
  }

  // Expose Core API for View Modules
  window.SakeenaApp = {
    get state() { return state; },
    setState(newState) { state = deepMerge(DEFAULT_STATE, newState); saveState(); },
    saveState,
    TODAY,
    esc,
    stripArabic,
    toast,
    openModal,
    closeModal,
    applyTheme,
    getCurrentCity,
    computeNextPrayer,
    ensureQuran,
    ensureTafsir,
    sendNotification,
    navigate,
    renderView,
    updateClockAndScheduler,
    DEFAULT_STATE
  };
  window.SakeenaViews = {};

  // Bootstrap App
  async function init() {
    // Hydrate from Electron userData file if newer/available
    if (window.sakeenaDesktop && window.sakeenaDesktop.readState) {
      const diskState = await window.sakeenaDesktop.readState();
      if (diskState) {
        state = deepMerge(DEFAULT_STATE, diskState);
      }
      window.sakeenaDesktop.setKeepInTray(state.keepInTray);
      window.sakeenaDesktop.onNavigate((sec) => navigate(sec));
      window.sakeenaDesktop.onTrayPrefChanged((val) => { state.keepInTray = val; saveState(); });
    }

    // Reset daily tasbih counter if date changed
    if (state.tasbih.todayDate !== TODAY()) {
      state.tasbih.todayDate = TODAY();
      state.tasbih.todayTotal = 0;
      saveState();
    }

    applyTheme();
    updateOnlineBadge();

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.view));
    });
    document.getElementById('sidebarNextPrayer').addEventListener('click', () => navigate('prayer'));
    document.getElementById('themeToggleBtn').addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      applyTheme();
      saveState();
    });
    document.getElementById('globalSearchBtn').addEventListener('click', openGlobalSearch);
    document.getElementById('modalCloseBtn').addEventListener('click', closeModal);
    document.getElementById('modalBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modalBackdrop') closeModal();
    });
    document.getElementById('mobileMenuBtn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.toggle('open');
    });

    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openGlobalSearch();
      } else if (e.key === 'Escape') {
        closeModal();
      } else if (currentView === 'tasbih' && e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
        e.preventDefault();
        document.getElementById('tasbihMainBtn')?.click();
      }
    });

    window.addEventListener('online', updateOnlineBadge);
    window.addEventListener('offline', updateOnlineBadge);

    navigate('home');
    updateClockAndScheduler();
    setInterval(updateClockAndScheduler, 1000);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
