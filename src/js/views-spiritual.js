/* ══════════════════════════════════════════════════════════════════
   سَكِينَة — Adhkar (Hisn al-Muslim 132 Categories), Digital Tasbih,
   40 Nawawi & Qudsi, 99 Names of Allah, Worship/Muhasaba, Settings
   ══════════════════════════════════════════════════════════════════ */

(function () {
  const App = () => window.SakeenaApp;
  let activeAdhkarCatId = 1;
  let adhkarSearch = '';
  let hadithTab = 'nawawi'; // 'nawawi' | 'qudsi' | 'saved'
  let hadithSearch = '';
  let worshipTab = 'habits'; // 'habits' | 'duas' | 'muhasaba' | 'khatma'
  const dhikrAudio = new Audio();

  // ═══════════════ ADHKAR (HISN AL-MUSLIM) ═══════════════
  window.SakeenaViews.adhkar = function () {
    const el = document.getElementById('view-adhkar');
    const cats = window.SAKEENA_ADHKAR || [];
    if (window.SakeenaAdhkarCat) {
      activeAdhkarCatId = window.SakeenaAdhkarCat;
      window.SakeenaAdhkarCat = null;
    }
    if (!cats.some((c) => c.id === activeAdhkarCatId) && cats.length) {
      activeAdhkarCatId = cats[0].id;
    }

    const pinned = [
      { id: 1, label: 'الصباح والمساء' },
      { id: 2, label: 'النوم' },
      { id: 3, label: 'الاستيقاظ' },
      { id: 25, label: 'بعد الصلاة' },
      { id: 34, label: 'الكرب والهم' },
      { id: 129, label: 'الاستغفار والتوبة' }
    ].filter((p) => cats.some((c) => c.id === p.id));

    el.innerHTML = `
      <div class="chip-row mb-3">
        ${pinned.map((p) => `<button class="chip ${activeAdhkarCatId === p.id ? 'active' : ''}" data-pin="${p.id}">${p.label}</button>`).join('')}
        <button class="chip" id="resetTodayAdhkar">إعادة عدادات اليوم</button>
      </div>
      <div class="adhkar-layout">
        <aside class="surah-sidebar">
          <div class="surah-sidebar-head">
            <input type="text" class="input" id="adhkarCatSearch" placeholder="ابحث في 132 باباً من حصن المسلم..." value="${App().esc(adhkarSearch)}" />
          </div>
          <div class="surah-list" id="adhkarCatList"></div>
        </aside>
        <div id="adhkarItemsPane"></div>
      </div>
    `;

    el.querySelectorAll('[data-pin]').forEach((b) => {
      b.addEventListener('click', () => { activeAdhkarCatId = Number(b.dataset.pin); window.SakeenaViews.adhkar(); });
    });
    document.getElementById('resetTodayAdhkar').addEventListener('click', () => {
      App().state.adhkarProgress[App().TODAY()] = {};
      App().saveState();
      renderAdhkarItems();
      App().toast('تم تصفير عدادات الأذكار لليوم');
    });
    document.getElementById('adhkarCatSearch').addEventListener('input', (e) => {
      adhkarSearch = e.target.value;
      renderAdhkarCats();
    });

    renderAdhkarCats();
    renderAdhkarItems();
  };

  function renderAdhkarCats() {
    const box = document.getElementById('adhkarCatList');
    if (!box) return;
    const q = App().stripArabic(adhkarSearch.trim());
    const list = (window.SAKEENA_ADHKAR || []).filter((c) => !q || App().stripArabic(c.category).includes(q));
    box.innerHTML = list.map((c) => `
      <button class="surah-row ${c.id === activeAdhkarCatId ? 'active' : ''}" data-cid="${c.id}">
        <span class="surah-num-badge">${c.id}</span>
        <div>
          <div class="surah-meta-name" style="font-size:0.84rem">${App().esc(c.category)}</div>
          <div class="surah-meta-sub">${c.array.length} ذكر</div>
        </div>
      </button>
    `).join('');
    box.querySelectorAll('[data-cid]').forEach((b) => {
      b.addEventListener('click', () => {
        activeAdhkarCatId = Number(b.dataset.cid);
        renderAdhkarCats();
        renderAdhkarItems();
      });
    });
  }

  function renderAdhkarItems() {
    const pane = document.getElementById('adhkarItemsPane');
    const cat = (window.SAKEENA_ADHKAR || []).find((c) => c.id === activeAdhkarCatId);
    if (!pane || !cat) return;
    const todayKey = App().TODAY();
    if (!App().state.adhkarProgress[todayKey]) App().state.adhkarProgress[todayKey] = {};
    const prog = App().state.adhkarProgress[todayKey];

    pane.innerHTML = `
      <div class="card mb-3 flex-between">
        <div>
          <div class="card-title">${App().esc(cat.category)}</div>
          <div class="card-subtitle">اضغط على بطاقة الذكر للعد التنازلي • ${cat.array.length} ذكر مأثور</div>
        </div>
        ${cat.audio ? `<button class="btn btn-soft btn-sm" id="playCatAudio">▶ سماع الباب كاملاً</button>` : ''}
      </div>
      ${cat.array.map((item) => {
        const key = `${cat.id}:${item.id}`;
        const total = item.count || 1;
        const left = prog[key] != null ? prog[key] : total;
        const done = left === 0;
        return `
          <div class="dhikr-card ${done ? 'done' : ''}" data-dkey="${key}" data-total="${total}">
            <div class="dhikr-text">${App().esc(item.text)}</div>
            <div class="dhikr-footer">
              <div class="flex-row">
                <span class="dhikr-counter-pill">${done ? '✓ اكتمل' : `المتبقي ${left} / ${total}`}</span>
                <button class="btn btn-outline btn-sm" data-copy-dhikr="${App().esc(item.text)}">نسخ</button>
              </div>
              ${item.filename ? `<button class="btn btn-soft btn-sm" data-audio-fn="${item.filename}">▶ صوت</button>` : ''}
            </div>
          </div>`;
      }).join('')}
    `;

    const playAll = document.getElementById('playCatAudio');
    if (playAll && cat.audio) {
      playAll.addEventListener('click', () => {
        const url = cat.audio.startsWith('http') ? cat.audio : `https://www.hisnmuslim.com${cat.audio}`;
        dhikrAudio.src = url;
        dhikrAudio.play().catch(() => App().toast('تعذّر تشغيل الصوت — تأكد من الاتصال بالإنترنت.'));
      });
    }

    pane.querySelectorAll('[data-dkey]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        const key = card.dataset.dkey;
        const total = Number(card.dataset.total);
        const cur = prog[key] != null ? prog[key] : total;
        if (cur > 0) {
          const next = cur - 1;
          prog[key] = next;
          App().saveState();
          if (next === 0) window.SakeenaSound.playChime();
          else window.SakeenaSound.playClick();
          renderAdhkarItems();
        }
      });
    });

    pane.querySelectorAll('[data-copy-dhikr]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        navigator.clipboard?.writeText(btn.dataset.copyDhikr);
        App().toast('تم نسخ الذكر');
      });
    });
    pane.querySelectorAll('[data-audio-fn]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        dhikrAudio.src = `https://www.hisnmuslim.com/audio/ar/${btn.dataset.audioFn}.mp3`;
        dhikrAudio.play().catch(() => App().toast('الصوت يحتاج اتصالاً بالإنترنت'));
      });
    });
  }

  // ═══════════════ DIGITAL TASBIH ═══════════════
  window.SakeenaViews.tasbih = function () {
    const el = document.getElementById('view-tasbih');
    const tb = App().state.tasbih;
    const all = [...window.SAKEENA_EXTRAS.tasbihPresets, ...(tb.custom || [])];
    const active = all.find((x) => x.id === tb.activeId) || all[0];
    const count = tb.counts[active.id] || 0;
    const target = active.target || 33;
    const pct = Math.min(1, (count % target === 0 && count > 0 ? 1 : (count % target) / target));
    const r = 116;
    const circ = 2 * Math.PI * r;
    const offset = circ - pct * circ;

    el.innerHTML = `
      <div class="grid-3 mb-4">
        <div class="card" style="text-align:center">
          <div class="card-subtitle">مجموع اليوم</div>
          <div style="font-size:1.9rem;font-weight:800;color:var(--primary)">${tb.todayDate === App().TODAY() ? tb.todayTotal : 0}</div>
        </div>
        <div class="card" style="text-align:center">
          <div class="card-subtitle">المجموع التراكمي الكلي</div>
          <div style="font-size:1.9rem;font-weight:800;color:var(--gold)">${tb.lifetime}</div>
        </div>
        <div class="card" style="text-align:center;display:flex;align-items:center;justify-content:center;gap:10px">
          <button class="btn btn-outline btn-sm" id="tbToggleSound">${tb.sound ? 'الصوت: مفعّل' : 'الصوت: صامت'}</button>
          <button class="btn btn-soft btn-sm" id="tbAddCustom">+ ذكر مخصص</button>
        </div>
      </div>

      <div class="card tasbih-stage">
        <div class="tasbih-phrase">${App().esc(active.text)}</div>
        <div class="tasbih-virtue">${App().esc(active.virtue || 'اضغط على الدائرة أو زر المسافة (Space) للتسبيح')}</div>

        <button class="tasbih-button" id="tasbihMainBtn" aria-label="اضغط للتسبيح">
          <svg class="tasbih-ring-svg" viewBox="0 0 248 248">
            <circle cx="124" cy="124" r="${r}" fill="none" stroke="var(--border)" stroke-width="7"/>
            <circle cx="124" cy="124" r="${r}" fill="none" stroke="var(--primary)" stroke-width="7" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${offset}" style="transition:stroke-dashoffset 0.15s ease"/>
          </svg>
          <span class="tasbih-count-num">${count}</span>
          <span class="tasbih-target-lbl">الهدف: ${target} (الدورة ${Math.floor(count / target) + 1})</span>
        </button>

        <div class="flex-row mt-4">
          <button class="btn btn-danger btn-sm" id="tbResetOne">تصفير هذا الذكر</button>
          <span class="card-subtitle">اختصار لوحة المفاتيح: <strong>Space</strong></span>
        </div>
      </div>

      <div class="card mt-4">
        <div class="card-title mb-3">اختر الذكر</div>
        <div class="grid-3">
          ${all.map((p) => `
            <button class="quick-tile" style="${p.id === active.id ? 'border-color:var(--primary);background:var(--bg-surface-soft)' : ''}" data-tpid="${p.id}">
              <div class="quick-tile-title" style="font-family:var(--font-quran);font-size:1.2rem">${App().esc(p.text.slice(0, 48))}${p.text.length > 48 ? '...' : ''}</div>
              <div class="quick-tile-desc">العداد: ${tb.counts[p.id] || 0} • الهدف: ${p.target}</div>
            </button>
          `).join('')}
        </div>
      </div>
    `;

    document.getElementById('tasbihMainBtn').addEventListener('click', () => {
      if (tb.todayDate !== App().TODAY()) { tb.todayDate = App().TODAY(); tb.todayTotal = 0; }
      tb.counts[active.id] = (tb.counts[active.id] || 0) + 1;
      tb.todayTotal++;
      tb.lifetime++;
      App().saveState();
      if (tb.sound) {
        if (tb.counts[active.id] % target === 0) window.SakeenaSound.playChime();
        else window.SakeenaSound.playClick();
      }
      if (tb.counts[active.id] % target === 0) App().toast(`تقبّل الله! أتممت ${tb.counts[active.id]} تسبيحة.`);
      window.SakeenaViews.tasbih();
    });

    document.getElementById('tbResetOne').addEventListener('click', () => {
      tb.counts[active.id] = 0;
      App().saveState();
      window.SakeenaViews.tasbih();
    });
    document.getElementById('tbToggleSound').addEventListener('click', () => {
      tb.sound = !tb.sound;
      App().saveState();
      window.SakeenaViews.tasbih();
    });
    document.getElementById('tbAddCustom').addEventListener('click', () => {
      App().openModal('إضافة ذكر مخصص للسبحة', `
        <input class="input mb-3" id="custDhikrTxt" placeholder="نص الذكر (مثلاً: رَبِّ اغْفِرْ لِي وَلِوَالِدَيَّ)" />
        <input class="input mb-3" id="custDhikrTarget" type="number" value="33" min="1" placeholder="الهدف" />
        <button class="btn btn-primary" id="saveCustDhikr">حفظ الذكر</button>
      `);
      document.getElementById('saveCustDhikr').addEventListener('click', () => {
        const txt = document.getElementById('custDhikrTxt').value.trim();
        const trg = Math.max(1, Number(document.getElementById('custDhikrTarget').value) || 33);
        if (!txt) return;
        const id = 'c_' + Date.now();
        tb.custom = tb.custom || [];
        tb.custom.push({ id, text: txt, target: trg, virtue: 'ذكر مخصص' });
        tb.activeId = id;
        App().saveState();
        App().closeModal();
        window.SakeenaViews.tasbih();
      });
    });
    el.querySelectorAll('[data-tpid]').forEach((b) => {
      b.addEventListener('click', () => {
        tb.activeId = b.dataset.tpid;
        App().saveState();
        window.SakeenaViews.tasbih();
      });
    });
  };

  // ═══════════════ 40 NAWAWI & 40 QUDSI ═══════════════
  window.SakeenaViews.hadith = function () {
    const el = document.getElementById('view-hadith');
    if (window.SakeenaHadithTab) {
      hadithTab = window.SakeenaHadithTab;
      window.SakeenaHadithTab = null;
    }
    const nawawi = (window.SAKEENA_NAWAWI?.hadiths || []).map((h) => ({ ...h, src: 'الأربعون النووية', uid: `n_${h.hadithnumber}` }));
    const qudsi = (window.SAKEENA_QUDSI?.hadiths || []).map((h) => ({ ...h, src: 'الأحاديث القدسية', uid: `q_${h.hadithnumber}` }));

    el.innerHTML = `
      <div class="flex-between mb-4" style="flex-wrap:wrap">
        <div class="chip-row">
          <button class="chip ${hadithTab === 'nawawi' ? 'active' : ''}" data-htab="nawawi">الأربعون النووية (${nawawi.length})</button>
          <button class="chip ${hadithTab === 'qudsi' ? 'active' : ''}" data-htab="qudsi">الأحاديث القدسية (${qudsi.length})</button>
          <button class="chip ${hadithTab === 'saved' ? 'active' : ''}" data-htab="saved" id="hSavedTabBtn">المحفوظة (${(App().state.hadithBookmarks || []).length})</button>
        </div>
        <input class="input" id="hadithSearchInp" style="max-width:280px" placeholder="ابحث في نص الحديث..." value="${App().esc(hadithSearch)}" />
      </div>
      <div id="hadithListWrap"></div>
    `;

    const drawHadiths = () => {
      const savedIds = App().state.hadithBookmarks || [];
      let list = hadithTab === 'nawawi' ? nawawi : hadithTab === 'qudsi' ? qudsi : [...nawawi, ...qudsi].filter((h) => savedIds.includes(h.uid));
      const q = App().stripArabic(hadithSearch.trim());
      if (q) list = list.filter((h) => App().stripArabic(h.text).includes(q));
      const wrap = document.getElementById('hadithListWrap');
      wrap.innerHTML = list.length ? list.map((h) => {
        const isSaved = savedIds.includes(h.uid);
        return `
          <div class="hadith-card">
            <div class="flex-between">
              <span class="ayah-badge">${h.src} — حديث رقم ${h.hadithnumber}</span>
              <div class="flex-row">
                <button class="btn btn-gold btn-sm" data-hbm="${h.uid}">${isSaved ? 'محفوظ ★' : 'حفظ'}</button>
                <button class="btn btn-outline btn-sm" data-hcopy="${h.uid}">نسخ</button>
              </div>
            </div>
            <div class="hadith-body">${App().esc(h.text)}</div>
          </div>`;
      }).join('') : '<div class="card muted" style="text-align:center;padding:40px">لا توجد أحاديث مطابقة.</div>';

      wrap.querySelectorAll('[data-hbm]').forEach((b) => b.addEventListener('click', () => {
        const uid = b.dataset.hbm;
        const arr = App().state.hadithBookmarks;
        const idx = arr.indexOf(uid);
        if (idx >= 0) arr.splice(idx, 1); else arr.push(uid);
        App().saveState();
        document.getElementById('hSavedTabBtn').textContent = `المحفوظة (${arr.length})`;
        drawHadiths();
      }));
      wrap.querySelectorAll('[data-hcopy]').forEach((b) => b.addEventListener('click', () => {
        const all = [...nawawi, ...qudsi];
        const h = all.find((x) => x.uid === b.dataset.hcopy);
        if (h) { navigator.clipboard?.writeText(`${h.text}\n[${h.src} - ${h.hadithnumber}]`); App().toast('تم نسخ الحديث الشريف'); }
      }));
    };

    drawHadiths();
    el.querySelectorAll('[data-htab]').forEach((b) => b.addEventListener('click', () => { hadithTab = b.dataset.htab; window.SakeenaViews.hadith(); }));
    document.getElementById('hadithSearchInp').addEventListener('input', (e) => { hadithSearch = e.target.value; drawHadiths(); });
  };

  // ═══════════════ 99 NAMES OF ALLAH ═══════════════
  window.SakeenaViews.names = function () {
    const el = document.getElementById('view-names');
    const names = window.SAKEENA_NAMES || [];
    const meanings = window.SAKEENA_EXTRAS.namesMeaningsAr || [];

    el.innerHTML = `
      <div class="card mb-4 flex-between" style="flex-wrap:wrap">
        <div>
          <div class="card-title">أسماء الله الحسنى</div>
          <div class="card-subtitle">«إِنَّ لِلَّهِ تِسْعَةً وَتِسْعِينَ اسْمًا، مِائَةً إِلَّا وَاحِدًا، مَنْ أَحْصَاهَا دَخَلَ الْجَنَّةَ» — متفق عليه</div>
        </div>
        <input class="input" id="namesSearchInp" style="max-width:250px" placeholder="ابحث عن اسم أو معنى..." />
      </div>
      <div class="names-grid" id="namesGrid"></div>
    `;

    const draw = (qRaw) => {
      const q = App().stripArabic(qRaw.trim());
      const grid = document.getElementById('namesGrid');
      const items = names.map((n, i) => ({ ...n, arMeaning: meanings[i] || '' }))
        .filter((x) => !q || App().stripArabic(x.name + ' ' + x.arMeaning).includes(q));
      grid.innerHTML = items.map((x) => `
        <div class="name-card" data-nidx="${x.number}">
          <div class="n-num">${x.number}</div>
          <div class="n-ar">${App().esc(x.name)}</div>
          <div class="n-meaning">${App().esc(x.arMeaning)}</div>
        </div>
      `).join('');
      grid.querySelectorAll('[data-nidx]').forEach((card) => {
        card.addEventListener('click', () => {
          const idx = Number(card.dataset.nidx) - 1;
          const n = names[idx];
          const m = meanings[idx] || '';
          App().openModal(`من أسماء الله الحسنى — ${n.number}`, `
            <div style="text-align:center;padding:12px 0">
              <div style="font-family:var(--font-quran);font-size:3.2rem;color:var(--primary)">${App().esc(n.name)}</div>
              <div class="mt-2" style="font-size:1.05rem;line-height:1.9;color:var(--ink-primary)">${App().esc(m)}</div>
              <div class="daily-tafsir-box mt-4">
                <strong>كيف تحيا بهذا الاسم اليوم:</strong> استحضِر معناه في صلاتك ودعائك، وادعُ الله به متوسلاً: «يا ${App().esc(n.name.replace(/^ال/, ''))}...» بقلبٍ حاضر ويقين بالإجابة.
              </div>
              <button class="btn btn-soft btn-sm mt-3" id="copyNameBtn">نسخ الاسم ومعناه</button>
            </div>
          `);
          document.getElementById('copyNameBtn').addEventListener('click', () => {
            navigator.clipboard?.writeText(`${n.name}: ${m}`);
            App().toast('تم النسخ');
          });
        });
      });
    };
    draw('');
    document.getElementById('namesSearchInp').addEventListener('input', (e) => draw(e.target.value));
  };

  // ═══════════════ WORSHIP TRACKER, DUAS, MUHASABA & KHATMA ═══════════════
  window.SakeenaViews.worship = function () {
    const el = document.getElementById('view-worship');
    el.innerHTML = `
      <div class="chip-row mb-4">
        <button class="chip ${worshipTab === 'habits' ? 'active' : ''}" data-wtab="habits">ورد الطاعات اليومي</button>
        <button class="chip ${worshipTab === 'duas' ? 'active' : ''}" data-wtab="duas">دفتر الأدعية وجوامع الدعاء</button>
        <button class="chip ${worshipTab === 'muhasaba' ? 'active' : ''}" data-wtab="muhasaba">جلسة محاسبة النفس</button>
        <button class="chip ${worshipTab === 'khatma' ? 'active' : ''}" data-wtab="khatma">خطة ختم القرآن</button>
      </div>
      <div id="worshipBody"></div>
    `;
    el.querySelectorAll('[data-wtab]').forEach((b) => b.addEventListener('click', () => { worshipTab = b.dataset.wtab; window.SakeenaViews.worship(); }));
    const body = document.getElementById('worshipBody');
    if (worshipTab === 'habits') renderHabits(body);
    else if (worshipTab === 'duas') renderDuas(body);
    else if (worshipTab === 'muhasaba') renderMuhasaba(body);
    else renderKhatma(body);
  };

  function renderHabits(el) {
    const today = App().TODAY();
    if (!App().state.worshipLog[today]) App().state.worshipLog[today] = {};
    const log = App().state.worshipLog[today];
    const habits = window.SAKEENA_EXTRAS.worshipHabits;
    const groups = [...new Set(habits.map((h) => h.group))];
    const doneCount = habits.filter((h) => log[h.id]).length;
    const pct = Math.round((doneCount / habits.length) * 100);

    // Last 7 days bar chart
    const days7 = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(Date.now() - i * 86400000);
      const key = dt.toISOString().slice(0, 10);
      const dLog = App().state.worshipLog[key] || {};
      const dc = habits.filter((h) => dLog[h.id]).length;
      days7.push({ label: dt.toLocaleDateString('ar-EG', { weekday: 'short' }), pct: Math.round((dc / habits.length) * 100), dc });
    }

    el.innerHTML = `
      <div class="card mb-4">
        <div class="flex-between">
          <div>
            <div class="card-title">إنجازك الروحي اليوم: ${doneCount} / ${habits.length} (${pct}%)</div>
            <div class="card-subtitle">«أَحَبُّ الْأَعْمَالِ إِلَى اللَّهِ أَدْوَمُهَا وَإِنْ قَلَّ» — متفق عليه</div>
          </div>
          <button class="btn btn-outline btn-sm" id="resetHabitsToday">إعادة تعيين اليوم</button>
        </div>
        <div class="heatmap-row">
          ${days7.map((d) => `
            <div class="hm-day">
              <div style="font-size:0.72rem;font-weight:700;color:var(--primary)">${d.pct}%</div>
              <div class="hm-bar-wrap"><div class="hm-bar" style="height:${Math.max(4, d.pct * 0.54)}px"></div></div>
              <div style="font-size:0.72rem;color:var(--ink-muted)">${d.label}</div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="grid-2">
        ${groups.map((g) => `
          <div class="card">
            <div class="card-title mb-3">${g}</div>
            ${habits.filter((h) => h.group === g).map((h) => `
              <div class="habit-item ${log[h.id] ? 'checked' : ''}" data-hid="${h.id}">
                <span class="habit-check">✓</span>
                <div>
                  <div class="habit-label">${h.label}</div>
                  <div class="habit-sub">${h.sub}</div>
                </div>
              </div>
            `).join('')}
          </div>
        `).join('')}
      </div>
    `;

    el.querySelectorAll('[data-hid]').forEach((item) => {
      item.addEventListener('click', () => {
        const id = item.dataset.hid;
        log[id] = !log[id];
        App().saveState();
        if (log[id]) window.SakeenaSound.playClick();
        renderHabits(el);
      });
    });
    document.getElementById('resetHabitsToday').addEventListener('click', () => {
      App().state.worshipLog[today] = {};
      App().saveState();
      renderHabits(el);
    });
  }

  function renderDuas(el) {
    const duas = App().state.duas || [];
    el.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-title mb-3">دفتر أدعيتك الخاصة (الخاص بك أوفلاين)</div>
          <div class="flex-row mb-3">
            <textarea class="textarea" id="newDuaTxt" placeholder="اكتب دعاءً تلحّ به على الله..."></textarea>
            <button class="btn btn-primary" id="addDuaBtn">إضافة إلى دفتر الأدعية</button>
          </div>
          <div id="myDuasList">
            ${duas.map((d) => `
              <div class="card-soft mb-3" style="padding:14px">
                <div class="quran-text" style="font-size:1.25rem;line-height:1.9">${App().esc(d.text)}</div>
                <div class="flex-between mt-2">
                  <span class="card-subtitle">${d.answered ? 'الحمد لله — استُجيب ★' : d.date}</span>
                  <div class="flex-row">
                    <button class="btn btn-gold btn-sm" data-ans="${d.id}">${d.answered ? 'تراجع' : 'استُجيب!'}</button>
                    <button class="btn btn-danger btn-sm" data-deldua="${d.id}">حذف</button>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-title mb-3">جوامع الدعاء من القرآن والسنة</div>
          ${window.SAKEENA_EXTRAS.quickDuas.map((d, i) => `
            <div class="hadith-card" style="padding:14px;margin-bottom:10px">
              <div class="flex-between">
                <span class="ayah-badge">${d.cat}</span>
                <button class="btn btn-outline btn-sm" data-qdua="${i}">نسخ</button>
              </div>
              <div class="quran-text mt-2" style="font-size:1.22rem;line-height:1.95">${d.text}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    document.getElementById('addDuaBtn').addEventListener('click', () => {
      const txt = document.getElementById('newDuaTxt').value.trim();
      if (!txt) return;
      App().state.duas.unshift({ id: 'd_' + Date.now(), text: txt, cat: 'خاص', date: App().TODAY(), answered: false });
      App().saveState();
      renderDuas(el);
      App().toast('تم حفظ الدعاء — اللهم استجب!');
    });
    el.querySelectorAll('[data-ans]').forEach((b) => b.addEventListener('click', () => {
      const d = App().state.duas.find((x) => x.id === b.dataset.ans);
      if (d) { d.answered = !d.answered; App().saveState(); renderDuas(el); }
    }));
    el.querySelectorAll('[data-deldua]').forEach((b) => b.addEventListener('click', () => {
      App().state.duas = App().state.duas.filter((x) => x.id !== b.dataset.deldua);
      App().saveState();
      renderDuas(el);
    }));
    el.querySelectorAll('[data-qdua]').forEach((b) => b.addEventListener('click', () => {
      navigator.clipboard?.writeText(window.SAKEENA_EXTRAS.quickDuas[Number(b.dataset.qdua)].text);
      App().toast('تم نسخ الدعاء');
    }));
  }

  function renderMuhasaba(el) {
    const today = App().TODAY();
    const cur = App().state.muhasabaLog[today] || { good: '', improve: '', gratitude: '' };
    const prevKeys = Object.keys(App().state.muhasabaLog).sort().reverse().slice(0, 7);

    el.innerHTML = `
      <div class="card mb-4">
        <div class="card-title mb-2">جلسة محاسبة النفس اليومية (${today})</div>
        <div class="card-subtitle mb-4">«حَاسِبُوا أَنْفُسَكُمْ قَبْلَ أَنْ تُحَاسَبُوا» — دوّن بصراحة وهدوء كل ليلة قبل النوم.</div>
        <div class="mb-3">
          <label class="card-subtitle"><strong>1.</strong> عمل صالح اليوم تقرّبت به إلى الله أو جبرت به خاطر إنسان:</label>
          <textarea class="textarea mt-2" id="mhGood" placeholder="مثال: حافظت على صلاة الفجر في وقتها، تصدّقت...">${App().esc(cur.good)}</textarea>
        </div>
        <div class="mb-3">
          <label class="card-subtitle"><strong>2.</strong> أمر قصّرت فيه اليوم وتنوي التوبة منه وتحسينه غداً:</label>
          <textarea class="textarea mt-2" id="mhImprove" placeholder="مثال: التسرّع في الغضب، تأخير ورد القرآن...">${App().esc(cur.improve)}</textarea>
        </div>
        <div class="mb-3">
          <label class="card-subtitle"><strong>3.</strong> ثلاث نعم تحمد الله عليها اليوم:</label>
          <textarea class="textarea mt-2" id="mhGrat" placeholder="الحمد لله على نعمة...">${App().esc(cur.gratitude)}</textarea>
        </div>
        <button class="btn btn-primary" id="saveMuhasabaBtn">حفظ جلسة اليوم</button>
      </div>

      ${prevKeys.length ? `
        <div class="card">
          <div class="card-title mb-3">سجل جلساتك السابقة</div>
          ${prevKeys.map((k) => {
            const m = App().state.muhasabaLog[k];
            return `<div class="card-soft mb-2" style="padding:12px"><strong>${k}</strong><div class="card-subtitle mt-1">${App().esc(m.good || '—')}</div></div>`;
          }).join('')}
        </div>` : ''}
    `;

    document.getElementById('saveMuhasabaBtn').addEventListener('click', () => {
      App().state.muhasabaLog[today] = {
        good: document.getElementById('mhGood').value.trim(),
        improve: document.getElementById('mhImprove').value.trim(),
        gratitude: document.getElementById('mhGrat').value.trim()
      };
      App().saveState();
      App().toast('تم حفظ جلسة محاسبة النفس — غفر الله لك وبارك في سعيك');
      renderMuhasaba(el);
    });
  }

  function renderKhatma(el) {
    const k = App().state.khatma;
    const totalPages = 604;
    const pagesPerDay = Math.ceil(totalPages / Math.max(1, k.targetDays));
    const pagesPerPrayer = Math.ceil(pagesPerDay / 5);
    const pct = Math.min(100, Math.round((k.pagesRead / totalPages) * 100));

    el.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-title mb-3">إعداد خطة ختم القرآن الكريم</div>
          <div class="mb-3">
            <label class="card-subtitle">مدة الختمة المستهدفة (بالأيام)</label>
            <select class="select mt-2" id="khDays">
              ${[7, 10, 15, 20, 30, 40, 60, 90].map((d) => `<option value="${d}" ${k.targetDays === d ? 'selected' : ''}>ختمة في ${d} يوم (${Math.ceil(604 / d)} صفحة/يوم)</option>`).join('')}
            </select>
          </div>
          <div class="mb-3">
            <label class="card-subtitle">أين وصلت الآن؟ (رقم الصفحة من 0 إلى 604)</label>
            <input type="number" class="input mt-2" id="khPage" value="${k.pagesRead}" min="0" max="604" />
          </div>
          <div class="flex-row">
            <button class="btn btn-primary" id="khSaveBtn">تحديث الخطة</button>
            <button class="btn btn-soft" id="khPlusOne">+ قرأت ${pagesPerDay} صفحة اليوم</button>
          </div>
        </div>

        <div class="card-warm" style="display:flex;flex-direction:column;justify-content:center;text-align:center">
          <div class="card-subtitle">تقدمك في الختمة الحالية</div>
          <div style="font-size:3rem;font-weight:800;color:var(--primary);margin:6px 0">${pct}%</div>
          <div style="background:var(--border);height:12px;border-radius:99px;overflow:hidden;margin:10px 0 16px">
            <div style="height:100%;width:${pct}%;background:var(--primary);border-radius:99px;transition:width 0.3s"></div>
          </div>
          <div><strong>${k.pagesRead}</strong> من <strong>604</strong> صفحة</div>
          <div class="daily-tafsir-box mt-4">
            لتختم في <strong>${k.targetDays} يوماً</strong>: اقرأ <strong>${pagesPerDay} صفحة يومياً</strong> — أي فقط <strong>${pagesPerPrayer} صفحات بعد كل صلاة مكتوبة</strong>!
          </div>
        </div>
      </div>
    `;

    document.getElementById('khSaveBtn').addEventListener('click', () => {
      k.targetDays = Number(document.getElementById('khDays').value);
      k.pagesRead = Math.min(604, Math.max(0, Number(document.getElementById('khPage').value) || 0));
      App().saveState();
      renderKhatma(el);
      App().toast('تم تحديث خطة الختمة');
    });
    document.getElementById('khPlusOne').addEventListener('click', () => {
      k.pagesRead = Math.min(604, k.pagesRead + pagesPerDay);
      App().saveState();
      renderKhatma(el);
      App().toast(k.pagesRead >= 604 ? 'مبارك! أتممت ختمة القرآن الكريم كاملة!' : `بارك الله فيك! وصلت إلى صفحة ${k.pagesRead}`);
    });
  }

  // ═══════════════ SETTINGS & BACKUP ═══════════════
  window.SakeenaViews.settings = function () {
    const el = document.getElementById('view-settings');
    const st = App().state;
    const isDesktop = Boolean(window.sakeenaDesktop?.isElectron);

    el.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-title mb-3">التنبيهات والتشغيل بالخلفية</div>
          <div class="toggle-row">
            <div><strong>إشعارات مواقيت الصلاة</strong><div class="card-subtitle">تنبيه تلقائي عند دخول وقت كل صلاة</div></div>
            <label class="switch"><input type="checkbox" id="sNotifyPrayers" ${st.notifyPrayers ? 'checked' : ''}/><span class="slider"></span></label>
          </div>
          <div class="toggle-row">
            <div><strong>نغمة تنبيه هادئة مع الأذان</strong><div class="card-subtitle">تعمل أوفلاين بدون أي ملفات خارجية</div></div>
            <label class="switch"><input type="checkbox" id="sNotifySound" ${st.notifyAdhanSound ? 'checked' : ''}/><span class="slider"></span></label>
          </div>
          <div class="toggle-row">
            <div><strong>تذكير سورة الكهف يوم الجمعة</strong><div class="card-subtitle">كل جمعة الساعة 10 صباحاً</div></div>
            <label class="switch"><input type="checkbox" id="sFriday" ${st.notifyFridayKahf ? 'checked' : ''}/><span class="slider"></span></label>
          </div>
          <div class="toggle-row">
            <div><strong>تذكير لطيف بالذكر كل ساعة</strong><div class="card-subtitle">من 8 صباحاً حتى 10 مساءً</div></div>
            <label class="switch"><input type="checkbox" id="sHourly" ${st.notifyHourlyDhikr ? 'checked' : ''}/><span class="slider"></span></label>
          </div>
          <div class="toggle-row">
            <div><strong>إبقاء التطبيق في صينية النظام عند الإغلاق</strong><div class="card-subtitle">${isDesktop ? 'مُفعّل لبيئة سطح المكتب Electron' : 'متاح عند التشغيل داخل تطبيق Electron'}</div></div>
            <label class="switch"><input type="checkbox" id="sTray" ${st.keepInTray ? 'checked' : ''}/><span class="slider"></span></label>
          </div>
          <div class="toggle-row">
            <div><strong>تشغيل تلقائي مع فتح الكمبيوتر</strong><div class="card-subtitle">لضمان عدم تفويت أي صلاة أو ذكر</div></div>
            <label class="switch"><input type="checkbox" id="sAutoStart" ${st.autoStart ? 'checked' : ''}/><span class="slider"></span></label>
          </div>
        </div>

        <div class="card">
          <div class="card-title mb-3">المظهر والتقويم والنسخ الاحتياطي</div>
          <div class="mb-3">
            <label class="card-subtitle">تعديل التاريخ الهجري حسب رؤية الهلال في بلدك</label>
            <select class="select mt-2" id="sHijriOffset">
              ${[-2, -1, 0, 1, 2].map((v) => `<option value="${v}" ${st.hijriOffset === v ? 'selected' : ''}>${v === 0 ? 'بدون تعديل (أم القرى)' : (v > 0 ? `+${v} يوم` : `${v} يوم`)}</option>`).join('')}
            </select>
          </div>
          <div class="mb-3">
            <label class="card-subtitle">حجم خط المصحف</label>
            <input type="range" id="sFontRange" min="1.3" max="3.0" step="0.1" value="${st.quranSize}" style="width:100%;margin-top:8px" />
          </div>
          <div class="flex-row mt-4 mb-3">
            <button class="btn btn-primary" id="sExportBtn">تصدير نسخة احتياطية (JSON)</button>
            <button class="btn btn-outline" id="sImportBtn">استعادة نسخة احتياطية</button>
          </div>
          <div class="daily-tafsir-box">
            <strong>حالة البيانات المدمجة أوفلاين:</strong><br>
            • المصحف الشريف كاملاً (114 سورة • 6,236 آية)<br>
            • التفسير الميسر كاملاً لجميع الآيات<br>
            • حصن المسلم (132 باباً من الأذكار والأدعية)<br>
            • الأربعون النووية (42) والأحاديث القدسية (40)<br>
            • أسماء الله الحسنى (99) بمعانيها الإيمانية<br>
            • حساب مواقيت الصلاة والقبلة والتقويم الهجري أوفلاين 100%
          </div>
        </div>
      </div>
    `;

    const bind = (id, key, extra) => {
      document.getElementById(id).addEventListener('change', (e) => {
        st[key] = e.target.checked;
        App().saveState();
        if (extra) extra(e.target.checked);
      });
    };
    bind('sNotifyPrayers', 'notifyPrayers');
    bind('sNotifySound', 'notifyAdhanSound');
    bind('sFriday', 'notifyFridayKahf');
    bind('sHourly', 'notifyHourlyDhikr');
    bind('sTray', 'keepInTray', (v) => window.sakeenaDesktop?.setKeepInTray?.(v));
    bind('sAutoStart', 'autoStart', (v) => window.sakeenaDesktop?.setAutoStart?.(v));

    document.getElementById('sHijriOffset').addEventListener('change', (e) => {
      st.hijriOffset = Number(e.target.value);
      App().saveState();
      App().updateClockAndScheduler();
      App().toast('تم تحديث التاريخ الهجري');
    });
    document.getElementById('sFontRange').addEventListener('input', (e) => {
      st.quranSize = Number(e.target.value);
      App().applyTheme();
      App().saveState();
    });

    document.getElementById('sExportBtn').addEventListener('click', async () => {
      const json = JSON.stringify(st, null, 2);
      if (window.sakeenaDesktop?.exportBackup) {
        const res = await window.sakeenaDesktop.exportBackup(json);
        if (res?.ok) App().toast('تم حفظ النسخة الاحتياطية بنجاح');
      } else {
        const blob = new Blob([json], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `sakeena-backup-${App().TODAY()}.json`;
        a.click();
        App().toast('تم تنزيل النسخة الاحتياطية');
      }
    });

    document.getElementById('sImportBtn').addEventListener('click', async () => {
      if (window.sakeenaDesktop?.importBackup) {
        const res = await window.sakeenaDesktop.importBackup();
        if (res?.ok && res.data) {
          App().setState(JSON.parse(res.data));
          App().applyTheme();
          App().toast('تمت استعادة البيانات بنجاح!');
          window.SakeenaViews.settings();
        }
      } else {
        const inp = document.createElement('input');
        inp.type = 'file'; inp.accept = '.json';
        inp.onchange = () => {
          const f = inp.files[0]; if (!f) return;
          const r = new FileReader();
          r.onload = () => {
            try {
              App().setState(JSON.parse(r.result));
              App().applyTheme();
              App().toast('تمت استعادة البيانات بنجاح!');
              window.SakeenaViews.settings();
            } catch (_e) { App().toast('ملف غير صالح'); }
          };
          r.readAsText(f);
        };
        inp.click();
      }
    });
  };
})();
