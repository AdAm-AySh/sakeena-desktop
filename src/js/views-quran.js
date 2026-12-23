/* ══════════════════════════════════════════════════════════════════
   سَكِينَة — Holy Quran Reader, Search, Tafsir & Audio Player
   114 Surahs • 6,236 Ayahs • Offline Muyassar + 5 Online Tafsirs
   ══════════════════════════════════════════════════════════════════ */

(function () {
  const App = () => window.SakeenaApp;
  let activeSurah = 1;
  let filterText = '';
  let sidebarTab = 'surahs'; // 'surahs' | 'search' | 'bookmarks'
  let searchQuery = '';

  // Audio player state
  const audio = new Audio();
  let playerState = { active: false, playing: false, surah: 1, ayah: 1, globalNum: 1, repeatAyah: false };
  const onlineTafsirCache = {};

  function getSurah(num) {
    return (window.SAKEENA_QURAN || []).find((s) => s.num === Number(num));
  }

  function updateAudioUI() {
    const bar = document.getElementById('audioBar');
    const shell = document.getElementById('appShell');
    if (!bar) return;
    bar.classList.toggle('visible', playerState.active);
    shell.classList.toggle('has-player', playerState.active);

    const s = getSurah(playerState.surah);
    document.getElementById('audioTitle').textContent = s ? `${s.name} — الآية ${playerState.ayah}` : '—';
    const rec = window.SAKEENA_EXTRAS.reciters.find((r) => r.id === App().state.reciter);
    document.getElementById('audioSub').textContent = rec ? rec.name : '';
    document.getElementById('audioPlayIcon').innerHTML = playerState.playing
      ? '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>'
      : '<polygon points="6 4 20 12 6 20 6 4"/>';
    document.getElementById('audioRepeatBtn').textContent = `تكرار: ${playerState.repeatAyah ? 'نعم' : 'لا'}`;

    // Highlight active playing ayah
    document.querySelectorAll('.mushaf-ayah.playing, .ayah-row.playing').forEach((el) => el.classList.remove('playing'));
    const cur = document.querySelector(`[data-surah="${playerState.surah}"][data-ayah="${playerState.ayah}"]`);
    if (cur) {
      cur.classList.add('playing');
      if (playerState.playing) cur.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function playAyah(surahNum, ayahNum) {
    const s = getSurah(surahNum);
    if (!s) return;
    const a = s.ayahs.find((x) => x.n === ayahNum);
    if (!a) return;
    playerState.active = true;
    playerState.surah = surahNum;
    playerState.ayah = ayahNum;
    playerState.globalNum = a.g;
    audio.src = `https://cdn.islamic.network/quran/audio/128/${App().state.reciter}/${a.g}.mp3`;
    audio.play().then(() => {
      playerState.playing = true;
      updateAudioUI();
    }).catch(() => {
      playerState.playing = false;
      updateAudioUI();
      App().toast('تعذّر تشغيل الصوت — تأكد من الاتصال بالإنترنت للتلاوة الأونلاين.');
    });
    updateAudioUI();
  }

  function stepAyah(delta) {
    const s = getSurah(playerState.surah);
    if (!s) return;
    let nextA = playerState.ayah + delta;
    let nextS = playerState.surah;
    if (nextA > s.count) {
      if (nextS < 114) { nextS++; nextA = 1; } else { playerState.playing = false; updateAudioUI(); return; }
    } else if (nextA < 1) {
      if (nextS > 1) {
        nextS--;
        nextA = getSurah(nextS).count;
      } else nextA = 1;
    }
    if (nextS !== activeSurah && document.getElementById('view-quran').classList.contains('active')) {
      activeSurah = nextS;
      renderQuranContent();
    }
    playAyah(nextS, nextA);
  }

  audio.addEventListener('ended', () => {
    if (playerState.repeatAyah) {
      playAyah(playerState.surah, playerState.ayah);
    } else {
      stepAyah(1);
    }
  });

  function wirePlayerOnce() {
    const sel = document.getElementById('audioReciterSelect');
    if (sel.dataset.ready) return;
    sel.dataset.ready = '1';
    sel.innerHTML = window.SAKEENA_EXTRAS.reciters.map((r) => `<option value="${r.id}">${r.name}</option>`).join('');
    sel.value = App().state.reciter;
    sel.addEventListener('change', () => {
      App().state.reciter = sel.value;
      App().saveState();
      if (playerState.active) playAyah(playerState.surah, playerState.ayah);
    });
    document.getElementById('audioPlayPauseBtn').addEventListener('click', () => {
      if (!playerState.active) return;
      if (playerState.playing) { audio.pause(); playerState.playing = false; }
      else { audio.play().catch(() => App().toast('تعذّر الاتصال بخادم الصوتيات')); playerState.playing = true; }
      updateAudioUI();
    });
    document.getElementById('audioNextBtn').addEventListener('click', () => stepAyah(1));
    document.getElementById('audioPrevBtn').addEventListener('click', () => stepAyah(-1));
    document.getElementById('audioRepeatBtn').addEventListener('click', () => {
      playerState.repeatAyah = !playerState.repeatAyah;
      updateAudioUI();
    });
    document.getElementById('audioCloseBtn').addEventListener('click', () => {
      audio.pause();
      playerState.active = false;
      playerState.playing = false;
      updateAudioUI();
    });
  }

  function isBookmarked(sNum, aNum) {
    return App().state.bookmarks.some((b) => b.surah === sNum && b.ayah === aNum);
  }

  function toggleBookmark(s, a) {
    const list = App().state.bookmarks;
    const idx = list.findIndex((b) => b.surah === s.num && b.ayah === a.n);
    if (idx >= 0) {
      list.splice(idx, 1);
      App().toast('أُزيلت العلامة المرجعية');
    } else {
      list.unshift({ surah: s.num, ayah: a.n, surahName: s.name, text: a.t.slice(0, 120), date: App().TODAY() });
      App().toast('تم حفظ الآية في العلامات المرجعية');
    }
    App().saveState();
    renderQuranContent();
    if (sidebarTab === 'bookmarks') renderSidebarList();
  }

  async function fetchTafsir(sNum, aNum, globalNum, edition) {
    if (edition === 'ar.muyassar') {
      await App().ensureTafsir();
      return window.SAKEENA_TAFSIR[String(sNum)]?.[aNum - 1] || 'لا يتوفر تفسير.';
    }
    const cacheKey = `${edition}:${globalNum}`;
    if (onlineTafsirCache[cacheKey]) return onlineTafsirCache[cacheKey];
    const r = await fetch(`https://api.alquran.cloud/v1/ayah/${globalNum}/${edition}`);
    if (!r.ok) throw new Error('network');
    const data = await r.json();
    const txt = data?.data?.text || 'لا يتوفر تفسير لهذه الآية.';
    onlineTafsirCache[cacheKey] = txt;
    return txt;
  }

  async function showAyahModal(sNum, aNum) {
    const s = getSurah(sNum);
    const a = s?.ayahs.find((x) => x.n === aNum);
    if (!s || !a) return;
    const saved = isBookmarked(s.num, a.n);
    const edOpts = window.SAKEENA_EXTRAS.tafsirs.map((t) => `<option value="${t.id}" ${App().state.tafsirEdition === t.id ? 'selected' : ''}>${t.name}</option>`).join('');

    App().openModal(`${s.name} — الآية ${a.n} (صفحة ${a.p} • جزء ${a.j})`, `
      <div class="quran-text" style="font-size:1.75rem;line-height:2.2;text-align:center;padding:10px 4px;margin-bottom:14px">${App().esc(a.t)}</div>
      <div class="flex-row mb-4" style="justify-content:center">
        <button class="btn btn-primary btn-sm" id="mPlayAyah">▶ استمع للآية</button>
        <button class="btn btn-gold btn-sm" id="mBookmarkAyah">${saved ? 'إزالة العلامة' : 'حفظ علامة مرجعية'}</button>
        <button class="btn btn-outline btn-sm" id="mCopyAyah">نسخ الآية</button>
        <button class="btn btn-soft btn-sm" id="mLastRead">تحديد كموضع القراءة</button>
      </div>
      <div class="flex-between mb-3">
        <strong style="font-size:0.9rem">التفسير:</strong>
        <select class="select" id="mTafsirSelect" style="width:230px;padding:6px 10px;font-size:0.8rem">${edOpts}</select>
      </div>
      <div class="daily-tafsir-box" id="mTafsirContent" style="font-size:0.94rem;line-height:2">جاري تحميل التفسير...</div>
    `);

    const loadTaf = async (ed) => {
      const box = document.getElementById('mTafsirContent');
      box.textContent = 'جاري تحميل التفسير...';
      try {
        box.textContent = await fetchTafsir(s.num, a.n, a.g, ed);
      } catch (_e) {
        box.textContent = 'تعذّر جلب التفسير الأونلاين — يمكنك استخدام «التفسير الميسر» المتاح أوفلاين بالكامل.';
      }
    };
    loadTaf(App().state.tafsirEdition);

    document.getElementById('mTafsirSelect').addEventListener('change', (e) => {
      App().state.tafsirEdition = e.target.value;
      App().saveState();
      loadTaf(e.target.value);
    });
    document.getElementById('mPlayAyah').addEventListener('click', () => playAyah(s.num, a.n));
    document.getElementById('mBookmarkAyah').addEventListener('click', () => { toggleBookmark(s, a); App().closeModal(); });
    document.getElementById('mCopyAyah').addEventListener('click', () => {
      navigator.clipboard?.writeText(`﴿${a.t}﴾ [${s.name}: ${a.n}]`);
      App().toast('تم نسخ الآية مع اسم السورة');
    });
    document.getElementById('mLastRead').addEventListener('click', () => {
      App().state.lastRead = { surah: s.num, ayah: a.n, page: a.p };
      App().state.khatma.pagesRead = a.p;
      App().saveState();
      App().toast(`تم حفظ موضع القراءة عند صفحة ${a.p}`);
    });
  }

  function renderSidebarList() {
    const box = document.getElementById('qSideList');
    if (!box) return;
    if (sidebarTab === 'surahs') {
      const q = App().stripArabic(filterText.trim());
      const list = (window.SAKEENA_QURAN || []).filter((s) => !q || App().stripArabic(s.name).includes(q) || String(s.num) === q || s.en.toLowerCase().includes(filterText.toLowerCase()));
      box.innerHTML = list.map((s) => `
        <button class="surah-row ${s.num === activeSurah ? 'active' : ''}" data-snum="${s.num}">
          <span class="surah-num-badge">${s.num}</span>
          <div>
            <div class="surah-meta-name">${App().esc(s.name)}</div>
            <div class="surah-meta-sub">${s.rev === 'Meccan' ? 'مكية' : 'مدنية'} • ${s.count} آية</div>
          </div>
        </button>
      `).join('');
      box.querySelectorAll('[data-snum]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeSurah = Number(btn.dataset.snum);
          renderSidebarList();
          renderQuranContent();
          const s = getSurah(activeSurah);
          if (s) {
            App().state.lastRead = { surah: s.num, ayah: 1, page: s.ayahs[0].p };
            App().saveState();
          }
        });
      });
    } else if (sidebarTab === 'bookmarks') {
      const bms = App().state.bookmarks;
      if (!bms.length) {
        box.innerHTML = '<div class="card-subtitle" style="text-align:center;padding:24px">لا توجد علامات مرجعية بعد.<br>اضغط على أي آية لحفظها.</div>';
        return;
      }
      box.innerHTML = bms.map((b, i) => `
        <button class="search-hit" style="width:100%;text-align:right" data-bm="${i}">
          <div class="search-hit-meta">${App().esc(b.surahName)} • آية ${b.ayah}</div>
          <div class="search-hit-text" style="font-size:1.05rem">${App().esc(b.text)}...</div>
        </button>
      `).join('');
      box.querySelectorAll('[data-bm]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const b = bms[Number(btn.dataset.bm)];
          activeSurah = b.surah;
          renderQuranContent(b.ayah);
        });
      });
    } else if (sidebarTab === 'search') {
      const q = App().stripArabic(searchQuery.trim());
      if (q.length < 2) {
        box.innerHTML = '<div class="card-subtitle" style="text-align:center;padding:24px">اكتب كلمة للبحث في جميع آيات القرآن (6,236 آية) بدون الحاجة لتشكيل.</div>';
        return;
      }
      const hits = [];
      for (const s of window.SAKEENA_QURAN || []) {
        for (const a of s.ayahs) {
          if (a.k && a.k.includes(q)) {
            hits.push({ s: s.num, sName: s.name, a: a.n, t: a.t });
            if (hits.length >= 60) break;
          }
        }
        if (hits.length >= 60) break;
      }
      if (!hits.length) {
        box.innerHTML = '<div class="card-subtitle" style="text-align:center;padding:24px">لا توجد نتائج مطابقة.</div>';
        return;
      }
      box.innerHTML = `<div class="card-subtitle" style="padding:8px 12px">${hits.length >= 60 ? 'أول 60 نتيجة' : hits.length + ' نتيجة'}</div>` +
        hits.map((h, i) => `
          <button class="search-hit" style="width:100%;text-align:right" data-qh="${i}">
            <div class="search-hit-meta">${App().esc(h.sName)} • آية ${h.a}</div>
            <div class="search-hit-text" style="font-size:1.05rem">${App().esc(h.t)}</div>
          </button>
        `).join('');
      box.querySelectorAll('[data-qh]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const h = hits[Number(btn.dataset.qh)];
          activeSurah = h.s;
          renderQuranContent(h.a);
        });
      });
    }
  }

  function renderQuranContent(scrollToAyah = null) {
    const card = document.getElementById('qReaderCard');
    const s = getSurah(activeSurah);
    if (!card || !s) return;

    const showBismillah = s.num !== 1 && s.num !== 9;
    const mode = App().state.quranMode;
    const pct = Math.min(100, Math.round((s.ayahs[0].p / 604) * 100));

    let bodyHtml = '';
    if (mode === 'mushaf') {
      bodyHtml = `<div class="mushaf-flow">${s.ayahs.map((a) => {
        const cleanText = showBismillah && a.n === 1 ? a.t.replace(/^بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\s*/, '') : a.t;
        const bm = isBookmarked(s.num, a.n) ? 'bookmarked' : '';
        const pl = playerState.active && playerState.surah === s.num && playerState.ayah === a.n ? 'playing' : '';
        return `<span class="mushaf-ayah ${bm} ${pl}" data-surah="${s.num}" data-ayah="${a.n}" title="اضغط للتفسير والاستماع والعلامة">${App().esc(cleanText)}<span class="ayah-end-mark">﴿${a.n}﴾</span></span>`;
      }).join(' ')}</div>`;
    } else {
      bodyHtml = s.ayahs.map((a) => {
        const cleanText = showBismillah && a.n === 1 ? a.t.replace(/^بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\s*/, '') : a.t;
        const bm = isBookmarked(s.num, a.n);
        const pl = playerState.active && playerState.surah === s.num && playerState.ayah === a.n ? 'playing' : '';
        return `
          <div class="ayah-row ${pl}" data-surah="${s.num}" data-ayah="${a.n}">
            <div class="ayah-row-text">${App().esc(cleanText)} <span class="ayah-end-mark">﴿${a.n}﴾</span></div>
            <div class="ayah-row-actions">
              <span class="ayah-badge">آية ${a.n} • صفحة ${a.p} • جزء ${a.j}${a.s ? ' • ۩ سجدة' : ''}</span>
              <div class="flex-row">
                <button class="btn btn-soft btn-sm" data-play="${a.n}">▶ استماع</button>
                <button class="btn btn-outline btn-sm" data-taf="${a.n}">التفسير</button>
                <button class="btn btn-gold btn-sm" data-bm="${a.n}">${bm ? 'محفوظة ★' : 'حفظ'}</button>
              </div>
            </div>
            <div class="ayah-tafsir-inline" id="inlineTaf-${a.n}" style="display:none"></div>
          </div>
        `;
      }).join('');
    }

    card.innerHTML = `
      <div class="quran-toolbar">
        <div class="flex-row">
          <button class="btn btn-outline btn-sm" id="qPrevSurah" ${s.num <= 1 ? 'disabled' : ''}>السورة السابقة</button>
          <button class="btn btn-outline btn-sm" id="qNextSurah" ${s.num >= 114 ? 'disabled' : ''}>السورة التالية</button>
          <button class="btn btn-primary btn-sm" id="qPlaySurahBtn">▶ تلاوة السورة</button>
        </div>
        <div class="flex-row">
          <button class="chip ${mode === 'mushaf' ? 'active' : ''}" id="qModeMushaf">نمط المصحف</button>
          <button class="chip ${mode === 'ayah' ? 'active' : ''}" id="qModeAyah">آية بآية</button>
          <button class="icon-btn" id="qFontDec" title="تصغير الخط">أ-</button>
          <button class="icon-btn" id="qFontInc" title="تكبير الخط">أ+</button>
        </div>
      </div>
      <div class="surah-header-ornament">
        <h2>${App().esc(s.name)}</h2>
        <div class="s-info">${s.rev === 'Meccan' ? 'مكية' : 'مدنية'} • ${s.count} آية • تبدأ من صفحة ${s.ayahs[0].p} • الجزء ${s.ayahs[0].j} (${pct}% من المصحف)</div>
        ${showBismillah ? '<div class="bismillah">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>' : ''}
      </div>
      <div class="quran-body">${bodyHtml}</div>
    `;

    document.getElementById('qPrevSurah').addEventListener('click', () => { if (activeSurah > 1) { activeSurah--; renderSidebarList(); renderQuranContent(); } });
    document.getElementById('qNextSurah').addEventListener('click', () => { if (activeSurah < 114) { activeSurah++; renderSidebarList(); renderQuranContent(); } });
    document.getElementById('qPlaySurahBtn').addEventListener('click', () => playAyah(s.num, 1));
    document.getElementById('qModeMushaf').addEventListener('click', () => { App().state.quranMode = 'mushaf'; App().saveState(); renderQuranContent(); });
    document.getElementById('qModeAyah').addEventListener('click', () => { App().state.quranMode = 'ayah'; App().saveState(); renderQuranContent(); });
    document.getElementById('qFontInc').addEventListener('click', () => { App().state.quranSize = Math.min(3.1, +(App().state.quranSize + 0.15).toFixed(2)); App().applyTheme(); App().saveState(); });
    document.getElementById('qFontDec').addEventListener('click', () => { App().state.quranSize = Math.max(1.3, +(App().state.quranSize - 0.15).toFixed(2)); App().applyTheme(); App().saveState(); });

    if (mode === 'mushaf') {
      card.querySelectorAll('.mushaf-ayah').forEach((span) => {
        span.addEventListener('click', () => showAyahModal(Number(span.dataset.surah), Number(span.dataset.ayah)));
      });
    } else {
      card.querySelectorAll('[data-play]').forEach((b) => b.addEventListener('click', () => playAyah(s.num, Number(b.dataset.play))));
      card.querySelectorAll('[data-bm]').forEach((b) => b.addEventListener('click', () => {
        const a = s.ayahs.find((x) => x.n === Number(b.dataset.bm));
        if (a) toggleBookmark(s, a);
      }));
      card.querySelectorAll('[data-taf]').forEach((b) => b.addEventListener('click', async () => {
        const aNum = Number(b.dataset.taf);
        const box = document.getElementById(`inlineTaf-${aNum}`);
        if (box.style.display === 'block') { box.style.display = 'none'; return; }
        box.style.display = 'block';
        box.textContent = 'جاري تحميل التفسير...';
        const a = s.ayahs.find((x) => x.n === aNum);
        try {
          box.textContent = await fetchTafsir(s.num, a.n, a.g, App().state.tafsirEdition);
        } catch (_e) {
          box.textContent = 'تعذّر الاتصال — غيّر التفسير إلى التفسير الميسر الأوفلاين.';
        }
      }));
    }

    if (scrollToAyah) {
      setTimeout(() => {
        const target = card.querySelector(`[data-surah="${s.num}"][data-ayah="${scrollToAyah}"]`);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
    }
  }

  window.SakeenaViews.quran = async function () {
    const el = document.getElementById('view-quran');
    wirePlayerOnce();

    if (window.SakeenaQuranTarget) {
      activeSurah = window.SakeenaQuranTarget.surah || 1;
      const targetAyah = window.SakeenaQuranTarget.ayah || 1;
      window.SakeenaQuranTarget = null;
      el.innerHTML = '<div class="card" style="text-align:center;padding:48px">جاري فتح المصحف الشريف...</div>';
      await App().ensureQuran();
      buildShell(el, targetAyah);
      return;
    }

    if (!window.SAKEENA_QURAN) {
      el.innerHTML = '<div class="card" style="text-align:center;padding:48px">جاري تحميل المصحف الشريف كاملاً (114 سورة • 6,236 آية)...</div>';
      await App().ensureQuran();
    }
    if (!activeSurah) activeSurah = App().state.lastRead.surah || 1;
    buildShell(el, null);
  };

  function buildShell(el, scrollToAyah) {
    el.innerHTML = `
      <div class="quran-layout">
        <aside class="surah-sidebar">
          <div class="surah-sidebar-head">
            <div class="chip-row mb-3">
              <button class="chip ${sidebarTab === 'surahs' ? 'active' : ''}" data-qtab="surahs">السور</button>
              <button class="chip ${sidebarTab === 'search' ? 'active' : ''}" data-qtab="search">بحث بالآيات</button>
              <button class="chip ${sidebarTab === 'bookmarks' ? 'active' : ''}" data-qtab="bookmarks">العلامات</button>
            </div>
            <input type="text" class="input" id="qSideSearch" placeholder="${sidebarTab === 'search' ? 'ابحث في 6,236 آية بدون تشكيل...' : 'ابحث عن اسم أو رقم سورة...'}" value="${App().esc(sidebarTab === 'search' ? searchQuery : filterText)}" />
          </div>
          <div class="surah-list" id="qSideList"></div>
        </aside>
        <div class="quran-reader-card" id="qReaderCard"></div>
      </div>
    `;

    el.querySelectorAll('[data-qtab]').forEach((b) => {
      b.addEventListener('click', () => {
        sidebarTab = b.dataset.qtab;
        el.querySelectorAll('[data-qtab]').forEach((x) => x.classList.toggle('active', x.dataset.qtab === sidebarTab));
        const inp = document.getElementById('qSideSearch');
        inp.style.display = sidebarTab === 'bookmarks' ? 'none' : 'block';
        inp.placeholder = sidebarTab === 'search' ? 'ابحث في 6,236 آية بدون تشكيل...' : 'ابحث عن اسم أو رقم سورة...';
        inp.value = sidebarTab === 'search' ? searchQuery : filterText;
        renderSidebarList();
      });
    });

    const inp = document.getElementById('qSideSearch');
    inp.style.display = sidebarTab === 'bookmarks' ? 'none' : 'block';
    inp.addEventListener('input', () => {
      if (sidebarTab === 'search') searchQuery = inp.value;
      else filterText = inp.value;
      renderSidebarList();
    });

    renderSidebarList();
    renderQuranContent(scrollToAyah);
  }
})();
