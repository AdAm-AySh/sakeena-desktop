/* ══════════════════════════════════════════════════════════════════
   سَكِينَة — Prayer Times, Adhan, Qibla Compass, Hijri Calendar & Zakat
   ══════════════════════════════════════════════════════════════════ */

(function () {
  const App = () => window.SakeenaApp;
  const P = () => window.SakeenaPrayer;
  let toolsTab = 'qibla'; // 'qibla' | 'calendar' | 'zakat'
  let calOffsetMonths = 0;

  // ═══════════════ PRAYER TIMES & ADHAN ═══════════════
  window.SakeenaViews.prayer = function () {
    const el = document.getElementById('view-prayer');
    const st = App().state;
    const { todayCalc, next, city } = App().computeNextPrayer(new Date());
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const prayers = [
      { key: 'fajr', label: 'الفجر', toggle: true },
      { key: 'sunrise', label: 'الشروق', toggle: false },
      { key: 'dhuhr', label: 'الظهر', toggle: true },
      { key: 'asr', label: 'العصر', toggle: true },
      { key: 'maghrib', label: 'المغرب', toggle: true },
      { key: 'isha', label: 'العشاء', toggle: true }
    ];

    const cityOpts = window.SAKEENA_EXTRAS.cities.map((c) => `<option value="${c.id}" ${c.id === st.cityId ? 'selected' : ''}>${c.name} — ${c.country}</option>`).join('');
    const methodOpts = Object.entries(P().METHODS).map(([k, v]) => `<option value="${k}" ${k === st.method ? 'selected' : ''}>${v.name}</option>`).join('');

    let rowsHtml = '';
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month, d);
      const calc = P().calculatePrayerTimes(dt, city.lat, city.lng, { method: st.method, madhab: st.madhab, timeZone: city.tz });
      const h = P().getHijriDate(dt, st.hijriOffset);
      const isToday = d === now.getDate();
      rowsHtml += `
        <tr class="${isToday ? 'today-row' : ''}">
          <td>${d}</td>
          <td>${h.day} ${h.monthName}</td>
          <td>${P().formatTime12Ar(calc.hours.fajr)}</td>
          <td>${P().formatTime12Ar(calc.hours.sunrise)}</td>
          <td>${P().formatTime12Ar(calc.hours.dhuhr)}</td>
          <td>${P().formatTime12Ar(calc.hours.asr)}</td>
          <td>${P().formatTime12Ar(calc.hours.maghrib)}</td>
          <td>${P().formatTime12Ar(calc.hours.isha)}</td>
        </tr>`;
    }

    el.innerHTML = `
      <div class="grid-3 mb-4">
        <div class="card">
          <div class="card-subtitle">المدينة الحالية</div>
          <select class="select mt-2" id="pCitySelect">${cityOpts}</select>
        </div>
        <div class="card">
          <div class="card-subtitle">طريقة الحساب</div>
          <select class="select mt-2" id="pMethodSelect">${methodOpts}</select>
        </div>
        <div class="card">
          <div class="card-subtitle">مذهب صلاة العصر</div>
          <select class="select mt-2" id="pMadhabSelect">
            <option value="shafi" ${st.madhab === 'shafi' ? 'selected' : ''}>الجمهور (الشافعي / المالكي / الحنبلي)</option>
            <option value="hanafi" ${st.madhab === 'hanafi' ? 'selected' : ''}>الحنفي</option>
          </select>
        </div>
      </div>

      <div class="grid-2 mb-4">
        <div class="card">
          <div class="card-header">
            <div class="card-title">مواقيت اليوم — ${App().esc(city.name)}</div>
            <button class="btn btn-gold btn-sm" id="testAdhanBtn">تجربة صوت التنبيه</button>
          </div>
          ${prayers.map((p) => `
            <div class="toggle-row">
              <div>
                <strong style="color:${next.key === p.key ? 'var(--primary)' : 'inherit'}">${p.label} ${next.key === p.key ? '(القادمة)' : ''}</strong>
                <div style="font-size:1.1rem;font-weight:800;direction:ltr;display:inline-block;margin-right:10px">${P().formatTime12Ar(todayCalc.hours[p.key])}</div>
              </div>
              ${p.toggle ? `
                <label class="switch" title="تفعيل إشعار ${p.label}">
                  <input type="checkbox" data-ptoggle="${p.key}" ${st.prayerToggles[p.key] ? 'checked' : ''} />
                  <span class="slider"></span>
                </label>` : '<span class="card-subtitle">وقت إشراق</span>'}
            </div>
          `).join('')}
        </div>

        <div class="card-warm" style="display:flex;flex-direction:column;justify-content:space-between">
          <div>
            <div class="card-title mb-3">أوقات الليل المباركة</div>
            <div class="toggle-row">
              <span>منتصف الليل الشرعي</span>
              <strong style="color:var(--primary);direction:ltr">${P().formatTime12Ar(todayCalc.hours.midnight)}</strong>
            </div>
            <div class="toggle-row">
              <span>بداية الثلث الأخير من الليل</span>
              <strong style="color:var(--gold);direction:ltr">${P().formatTime12Ar(todayCalc.hours.lastThird)}</strong>
            </div>
            <div class="daily-tafsir-box mt-3">
              «يَنْزِلُ رَبُّنَا تَبَارَكَ وَتَعَالَى كُلَّ لَيْلَةٍ إِلَى السَّمَاءِ الدُّنْيَا حِينَ يَبْقَى ثُلُثُ اللَّيْلِ الْآخِرُ يَقُولُ: مَنْ يَدْعُونِي فَأَسْتَجِيبَ لَهُ، مَنْ يَسْأَلُنِي فَأُعْطِيَهُ، مَنْ يَسْتَغْفِرُنِي فَأَغْفِرَ لَهُ» — متفق عليه.
            </div>
          </div>
          <div class="mt-4">
            <div class="flex-between">
              <span class="card-subtitle">الإحداثيات: ${city.lat.toFixed(3)}° , ${city.lng.toFixed(3)}°</span>
              <button class="btn btn-soft btn-sm" id="testNotifBtn">اختبار إشعار النظام</button>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title">إمساكية ومواقيت شهر ${now.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' })}</div>
          <span class="card-subtitle">${P().METHODS[st.method].name}</span>
        </div>
        <div class="table-wrap" style="max-height:420px;overflow-y:auto">
          <table>
            <thead>
              <tr><th>اليوم</th><th>التاريخ الهجري</th><th>الفجر</th><th>الشروق</th><th>الظهر</th><th>العصر</th><th>المغرب</th><th>العشاء</th></tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('pCitySelect').addEventListener('change', (e) => {
      st.cityId = e.target.value;
      const c = App().getCurrentCity();
      if (c.method) st.method = c.method;
      App().saveState();
      App().updateClockAndScheduler();
      window.SakeenaViews.prayer();
      App().toast(`تم تحديث المواقيت لمدينة ${c.name}`);
    });
    document.getElementById('pMethodSelect').addEventListener('change', (e) => {
      st.method = e.target.value;
      App().saveState();
      App().updateClockAndScheduler();
      window.SakeenaViews.prayer();
    });
    document.getElementById('pMadhabSelect').addEventListener('change', (e) => {
      st.madhab = e.target.value;
      App().saveState();
      window.SakeenaViews.prayer();
    });
    el.querySelectorAll('[data-ptoggle]').forEach((chk) => {
      chk.addEventListener('change', () => {
        st.prayerToggles[chk.dataset.ptoggle] = chk.checked;
        App().saveState();
      });
    });
    document.getElementById('testAdhanBtn').addEventListener('click', () => {
      window.SakeenaSound.playAdhanChime();
      App().toast('تم تشغيل نغمة التنبيه الهادئة');
    });
    document.getElementById('testNotifBtn').addEventListener('click', () => {
      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
      App().sendNotification('اختبار إشعارات سكينة', 'الإشعارات تعمل بنجاح وستذكّرك بمواقيت الصلاة في الخلفية.', 'prayer');
      App().toast('تم إرسال إشعار تجريبي');
    });
  };

  // ═══════════════ TOOLS (QIBLA / HIJRI / ZAKAT) ═══════════════
  window.SakeenaViews.tools = function () {
    const el = document.getElementById('view-tools');
    el.innerHTML = `
      <div class="chip-row mb-4">
        <button class="chip ${toolsTab === 'qibla' ? 'active' : ''}" data-ttab="qibla">اتجاه القبلة</button>
        <button class="chip ${toolsTab === 'calendar' ? 'active' : ''}" data-ttab="calendar">التقويم الهجري والمناسبات</button>
        <button class="chip ${toolsTab === 'zakat' ? 'active' : ''}" data-ttab="zakat">حاسبة الزكاة الشاملة</button>
      </div>
      <div id="toolsBody"></div>
    `;
    el.querySelectorAll('[data-ttab]').forEach((b) => {
      b.addEventListener('click', () => {
        toolsTab = b.dataset.ttab;
        window.SakeenaViews.tools();
      });
    });
    const body = document.getElementById('toolsBody');
    if (toolsTab === 'qibla') renderQibla(body);
    else if (toolsTab === 'calendar') renderCalendar(body);
    else renderZakat(body);
  };

  function renderQibla(el) {
    const city = App().getCurrentCity();
    const q = P().calculateQibla(city.lat, city.lng);
    el.innerHTML = `
      <div class="grid-2">
        <div class="card compass-wrap">
          <div class="card-title mb-3">بوصلة القبلة — ${App().esc(city.name)}</div>
          <svg class="compass-svg" viewBox="0 0 300 300" aria-label="بوصلة اتجاه القبلة">
            <circle cx="150" cy="150" r="134" fill="var(--bg-surface-soft)" stroke="var(--border-strong)" stroke-width="2"/>
            <circle cx="150" cy="150" r="112" fill="none" stroke="var(--border)" stroke-width="1" stroke-dasharray="4 6"/>
            <text x="150" y="34" text-anchor="middle" fill="var(--danger)" font-size="16" font-weight="800">N شمال</text>
            <text x="150" y="278" text-anchor="middle" fill="var(--ink-muted)" font-size="14" font-weight="700">S جنوب</text>
            <text x="272" y="155" text-anchor="middle" fill="var(--ink-muted)" font-size="14" font-weight="700">E</text>
            <text x="28" y="155" text-anchor="middle" fill="var(--ink-muted)" font-size="14" font-weight="700">W</text>
            <!-- Rotated needle pointing to Qibla from True North -->
            <g transform="rotate(${q.bearing} 150 150)">
              <polygon points="150,42 162,150 150,136 138,150" fill="var(--primary)"/>
              <polygon points="150,248 158,150 150,162 142,150" fill="var(--border-strong)"/>
              <!-- Kaaba marker -->
              <rect x="140" y="22" width="20" height="20" rx="3" fill="#17231f" stroke="var(--gold)" stroke-width="2"/>
              <line x1="140" y1="28" x2="160" y2="28" stroke="var(--gold)" stroke-width="2"/>
            </g>
            <circle cx="150" cy="150" r="8" fill="var(--gold)"/>
          </svg>
        </div>

        <div class="card" style="display:flex;flex-direction:column;justify-content:center;gap:14px">
          <div class="card-title">تفاصيل زاوية القبلة الدقيقة</div>
          <div class="toggle-row">
            <span>المدينة الحالية</span>
            <strong>${App().esc(city.name)}، ${App().esc(city.country)}</strong>
          </div>
          <div class="toggle-row">
            <span>الزاوية من الشمال الحقيقي</span>
            <strong style="color:var(--primary);font-size:1.3rem">${q.bearing}°</strong>
          </div>
          <div class="toggle-row">
            <span>الاتجاه التقريبي</span>
            <strong style="color:var(--gold)">${q.dirName}</strong>
          </div>
          <div class="toggle-row">
            <span>المسافة إلى الكعبة المشرفة</span>
            <strong>${q.distanceKm.toLocaleString('ar-EG')} كم</strong>
          </div>
          <div class="daily-tafsir-box">
            <strong>كيف تستخدمها على الكمبيوتر:</strong> وجّه أعلى البوصلة (N) نحو الشمال الجغرافي في غرفتك؛ فيشير السهم الأخضر ومربع الكعبة مباشرةً نحو القبلة المشرفة.
          </div>
          <button class="btn btn-soft btn-sm" id="qChangeCityBtn">تغيير المدينة من مواقيت الصلاة</button>
        </div>
      </div>
    `;
    document.getElementById('qChangeCityBtn').addEventListener('click', () => App().navigate('prayer'));
  }

  function renderCalendar(el) {
    const now = new Date();
    const viewDate = new Date(now.getFullYear(), now.getMonth() + calOffsetMonths, 1);
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDow = viewDate.getDay(); // 0=Sun
    const daysCount = new Date(year, month + 1, 0).getDate();
    const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

    let cells = dayNames.map((n) => `<div class="cal-head">${n}</div>`).join('');
    for (let i = 0; i < firstDow; i++) cells += '<div class="cal-day empty"></div>';
    for (let d = 1; d <= daysCount; d++) {
      const dt = new Date(year, month, d);
      const h = P().getHijriDate(dt, App().state.hijriOffset);
      const isToday = dt.toDateString() === now.toDateString();
      const isWhite = h.day >= 13 && h.day <= 15;
      cells += `
        <div class="cal-day ${isToday ? 'today' : isWhite ? 'white-day' : ''}">
          <div class="cal-hijri">${h.day} ${d === 1 || h.day === 1 ? `<span style="font-size:0.65rem;color:var(--primary)">${h.monthName}</span>` : ''}</div>
          <div class="cal-greg">${d} م ${isWhite ? '• أبيض' : ''}</div>
        </div>`;
    }

    const upcoming = window.SAKEENA_EXTRAS.islamicEvents.map((ev) => {
      const found = P().findGregorianForHijri(ev.month, ev.day, now, App().state.hijriOffset);
      return found ? { ...ev, ...found } : null;
    }).filter(Boolean).sort((a, b) => a.daysAway - b.daysAway);

    el.innerHTML = `
      <div class="card mb-4">
        <div class="card-header">
          <div class="card-title">${viewDate.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' })} — ${P().getHijriDate(new Date(year, month, 15), App().state.hijriOffset).monthName}</div>
          <div class="flex-row">
            <button class="btn btn-outline btn-sm" id="calPrev">الشهر السابق</button>
            <button class="btn btn-soft btn-sm" id="calToday">اليوم</button>
            <button class="btn btn-outline btn-sm" id="calNext">الشهر التالي</button>
          </div>
        </div>
        <div class="cal-grid">${cells}</div>
        <div class="card-subtitle mt-3">الأيام المظللة بالذهبي هي <strong>الأيام البيض</strong> (13، 14، 15 هجرياً) التي يُستحب صيامها.</div>
      </div>

      <div class="card">
        <div class="card-title mb-3">المناسبات الإسلامية القادمة</div>
        <div class="grid-2">
          ${upcoming.map((ev) => `
            <div class="toggle-row" style="padding:12px;border:1px solid var(--border);border-radius:var(--radius-sm);margin-bottom:4px">
              <div>
                <strong>${ev.name}</strong>
                <div class="card-subtitle">${ev.day} ${P().HIJRI_MONTHS[ev.month - 1]} • ${ev.note}</div>
              </div>
              <div style="text-align:left">
                <strong style="color:var(--primary)">${ev.daysAway === 0 ? 'اليوم!' : `بعد ${ev.daysAway} يوم`}</strong>
                <div class="card-subtitle">${ev.date.toLocaleDateString('ar-EG')}</div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    document.getElementById('calPrev').addEventListener('click', () => { calOffsetMonths--; renderCalendar(el); });
    document.getElementById('calNext').addEventListener('click', () => { calOffsetMonths++; renderCalendar(el); });
    document.getElementById('calToday').addEventListener('click', () => { calOffsetMonths = 0; renderCalendar(el); });
  }

  function renderZakat(el) {
    el.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-title mb-3">أدخل ممتلكاتك التي حال عليها الحول</div>
          <div class="mb-3">
            <label class="card-subtitle">سعر جرام الذهب عيار 24 اليوم (بالعملة المحلية — لتحديد النصاب)</label>
            <input type="number" class="input mt-2" id="zGoldPrice" value="4400" min="0" step="10" />
          </div>
          <div class="mb-3">
            <label class="card-subtitle">النقود والمدخرات البنكية والعملات</label>
            <input type="number" class="input mt-2" id="zCash" value="0" min="0" />
          </div>
          <div class="grid-3 mb-3">
            <div>
              <label class="card-subtitle">ذهب 24 (جرام)</label>
              <input type="number" class="input mt-2" id="zG24" value="0" min="0" step="0.5" />
            </div>
            <div>
              <label class="card-subtitle">ذهب 21 (جرام)</label>
              <input type="number" class="input mt-2" id="zG21" value="0" min="0" step="0.5" />
            </div>
            <div>
              <label class="card-subtitle">ذهب 18 (جرام)</label>
              <input type="number" class="input mt-2" id="zG18" value="0" min="0" step="0.5" />
            </div>
          </div>
          <div class="mb-3">
            <label class="card-subtitle">قيمة الأسهم / عروض التجارة / الفضة</label>
            <input type="number" class="input mt-2" id="zInvest" value="0" min="0" />
          </div>
          <div class="mb-3">
            <label class="card-subtitle">الديون المستحقة عليك (تُخصم)</label>
            <input type="number" class="input mt-2" id="zDebt" value="0" min="0" />
          </div>
        </div>

        <div class="card-warm" style="display:flex;flex-direction:column;justify-content:center">
          <div class="card-title mb-3">نتيجة حساب الزكاة (2.5%)</div>
          <div class="toggle-row"><span>قيمة النصاب (85 جرام ذهب عيار 24)</span><strong id="zNisabVal">0</strong></div>
          <div class="toggle-row"><span>إجمالي الثروة الصافية</span><strong id="zNetVal">0</strong></div>
          <div class="toggle-row"><span>الحالة الشرعية</span><strong id="zStatus">—</strong></div>
          <div style="text-align:center;margin-top:20px;padding:20px;background:var(--bg-surface);border-radius:var(--radius-md);border:1px solid var(--border)">
            <div class="card-subtitle">مقدار الزكاة الواجب إخراجه</div>
            <div id="zDue" style="font-size:2.3rem;font-weight:800;color:var(--primary);margin-top:6px">0</div>
          </div>
          <div class="card-subtitle mt-3">ملاحظة: عدّل سعر جرام الذهب عيار 24 حسب سعر بلدك اليوم. النصاب القياسي هو قيمة 85 جرام ذهب خالص (عيار 24).</div>
        </div>
      </div>
    `;

    const calc = () => {
      const gp = Number(document.getElementById('zGoldPrice').value) || 0;
      const cash = Number(document.getElementById('zCash').value) || 0;
      const g24 = Number(document.getElementById('zG24').value) || 0;
      const g21 = Number(document.getElementById('zG21').value) || 0;
      const g18 = Number(document.getElementById('zG18').value) || 0;
      const inv = Number(document.getElementById('zInvest').value) || 0;
      const debt = Number(document.getElementById('zDebt').value) || 0;

      const goldVal = (g24 + g21 * (21 / 24) + g18 * (18 / 24)) * gp;
      const nisab = 85 * gp;
      const net = Math.max(0, cash + goldVal + inv - debt);
      const due = net >= nisab && nisab > 0 ? net * 0.025 : 0;

      document.getElementById('zNisabVal').textContent = Math.round(nisab).toLocaleString('ar-EG');
      document.getElementById('zNetVal').textContent = Math.round(net).toLocaleString('ar-EG');
      document.getElementById('zStatus').textContent = net >= nisab && nisab > 0 ? 'تجب الزكاة' : 'أقل من النصاب (لا زكاة)';
      document.getElementById('zStatus').style.color = due > 0 ? 'var(--primary)' : 'var(--ink-muted)';
      document.getElementById('zDue').textContent = Math.round(due).toLocaleString('ar-EG');
    };
    el.querySelectorAll('input').forEach((inp) => inp.addEventListener('input', calc));
    calc();
  }
})();
