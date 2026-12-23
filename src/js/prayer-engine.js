/* ══════════════════════════════════════════════════════════════════
   Prayer Times, Qibla, & Hijri Calendar Engine (100% Offline)
   Based on standard astronomical solar equations (PrayTimes algorithm)
   ══════════════════════════════════════════════════════════════════ */

(function (global) {
  const KAABA_LAT = 21.422487;
  const KAABA_LNG = 39.826206;

  const METHODS = {
    Egypt: { name: 'الهيئة المصرية العامة للمساحة', fajr: 19.5, isha: 17.5 },
    Makkah: { name: 'أم القرى (مكة المكرمة)', fajr: 18.5, isha: '90 min' },
    MWL: { name: 'رابطة العالم الإسلامي', fajr: 18, isha: 17 },
    ISNA: { name: 'الجمعية الإسلامية لأمريكا الشمالية', fajr: 15, isha: 15 },
    Karachi: { name: 'جامعة العلوم الإسلامية بكراتشي', fajr: 18, isha: 18 },
    Dubai: { name: 'دبي / الإمارات', fajr: 18.2, isha: 18.2 },
    Kuwait: { name: 'الكويت', fajr: 18, isha: 17.5 },
    Qatar: { name: 'قطر', fajr: 18, isha: '90 min' }
  };

  const dtr = (d) => (d * Math.PI) / 180;
  const rtd = (r) => (r * 180) / Math.PI;
  const sin = (d) => Math.sin(dtr(d));
  const cos = (d) => Math.cos(dtr(d));
  const tan = (d) => Math.tan(dtr(d));
  const arcsin = (x) => rtd(Math.asin(x));
  const arccos = (x) => rtd(Math.acos(Math.max(-1, Math.min(1, x))));
  const arctan2 = (y, x) => rtd(Math.atan2(y, x));
  const arccot = (x) => rtd(Math.atan(1 / x));
  const fix = (a, b) => a - b * Math.floor(a / b);
  const fixAngle = (a) => fix(a, 360);
  const fixHour = (a) => fix(a, 24);

  function julianDate(year, month, day) {
    if (month <= 2) {
      year -= 1;
      month += 12;
    }
    const A = Math.floor(year / 100);
    const B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5;
  }

  function sunPosition(jd) {
    const D = jd - 2451545.0;
    const g = fixAngle(357.529 + 0.98560028 * D);
    const q = fixAngle(280.459 + 0.98564736 * D);
    const L = fixAngle(q + 1.915 * sin(g) + 0.020 * sin(2 * g));
    const e = 23.439 - 0.00000036 * D;
    const RA = arctan2(cos(e) * sin(L), cos(L)) / 15;
    const eqt = q / 15 - fixHour(RA);
    const decl = arcsin(sin(e) * sin(L));
    return { decl, eqt };
  }

  function midDay(jd, t) {
    const eqt = sunPosition(jd + t).eqt;
    return fixHour(12 - eqt);
  }

  function sunAngleTime(jd, lat, angle, t, ccw) {
    const decl = sunPosition(jd + t).decl;
    const noon = midDay(jd, t);
    const cosH = (-sin(angle) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat));
    if (cosH > 1 || cosH < -1) return NaN;
    const H = arccos(cosH) / 15;
    return noon + (ccw ? -H : H);
  }

  function asrTime(jd, lat, factor, t) {
    const decl = sunPosition(jd + t).decl;
    const angle = -arccot(factor + tan(Math.abs(lat - decl)));
    return sunAngleTime(jd, lat, angle, t, false);
  }

  function getTimezoneOffsetHours(date, timeZone) {
    if (!timeZone) return -date.getTimezoneOffset() / 60;
    try {
      const dtf = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      });
      const parts = dtf.formatToParts(date);
      const map = {};
      for (const p of parts) map[p.type] = p.value;
      const hr = map.hour === '24' ? 0 : Number(map.hour);
      const asUTC = Date.UTC(Number(map.year), Number(map.month) - 1, Number(map.day), hr, Number(map.minute), Number(map.second));
      return Math.round((asUTC - date.getTime()) / 60000) / 60;
    } catch (_e) {
      return -date.getTimezoneOffset() / 60;
    }
  }

  function calculatePrayerTimes(date, lat, lng, options = {}) {
    const methodKey = options.method && METHODS[options.method] ? options.method : 'Egypt';
    const method = METHODS[methodKey];
    const asrFactor = options.madhab === 'hanafi' ? 2 : 1;
    const tz = options.tzOffset != null ? options.tzOffset : getTimezoneOffsetHours(date, options.timeZone);
    const jd = julianDate(date.getFullYear(), date.getMonth() + 1, date.getDate()) - lng / (15 * 24);

    const tFajr = sunAngleTime(jd, lat, method.fajr, 5 / 24, true);
    const tSunrise = sunAngleTime(jd, lat, 0.833, 6 / 24, true);
    const tDhuhr = midDay(jd, 12 / 24);
    const tAsr = asrTime(jd, lat, asrFactor, 13 / 24);
    const tMaghrib = sunAngleTime(jd, lat, 0.833, 18 / 24, false);
    let tIsha;
    if (typeof method.isha === 'string' && method.isha.includes('min')) {
      tIsha = tMaghrib + parseFloat(method.isha) / 60;
    } else {
      tIsha = sunAngleTime(jd, lat, method.isha, 18 / 24, false);
    }

    const shift = (h) => (isNaN(h) ? null : fixHour(h + tz - lng / 15));

    const fajr = shift(tFajr);
    const sunrise = shift(tSunrise);
    const dhuhr = shift(tDhuhr + 1 / 60); // 1 min safety ihtiyat
    const asr = shift(tAsr);
    const maghrib = shift(tMaghrib);
    const isha = shift(tIsha);

    // Night duration from Maghrib to next Fajr
    let nightDur = fajr !== null && maghrib !== null ? fixHour(fajr - maghrib) : 11;
    const midnight = maghrib !== null ? fixHour(maghrib + nightDur / 2) : null;
    const lastThird = maghrib !== null ? fixHour(maghrib + (nightDur * 2) / 3) : null;

    const toDate = (hoursFloat) => {
      if (hoursFloat == null) return null;
      const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
      const mins = Math.round(hoursFloat * 60);
      d.setMinutes(mins);
      return d;
    };

    const raw = { fajr, sunrise, dhuhr, asr, maghrib, isha, midnight, lastThird };
    const dates = {};
    Object.keys(raw).forEach((k) => { dates[k] = toDate(raw[k]); });

    return {
      hours: raw,
      dates,
      tz,
      methodKey,
      methodName: method.name
    };
  }

  function formatTime12Ar(hoursFloat) {
    if (hoursFloat == null || isNaN(hoursFloat)) return '--:--';
    let totalMin = Math.round(hoursFloat * 60) % 1440;
    if (totalMin < 0) totalMin += 1440;
    let h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    const suffix = h >= 12 ? 'م' : 'ص';
    h = h % 12 || 12;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
  }

  function formatDuration(ms) {
    if (ms < 0) ms = 0;
    const totalSec = Math.floor(ms / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function calculateQibla(lat, lng) {
    const phi1 = dtr(lat);
    const phi2 = dtr(KAABA_LAT);
    const dLng = dtr(KAABA_LNG - lng);
    const y = Math.sin(dLng);
    const x = Math.cos(phi1) * Math.tan(phi2) - Math.sin(phi1) * Math.cos(dLng);
    const bearing = fixAngle(rtd(Math.atan2(y, x)));

    // Haversine distance (km)
    const R = 6371;
    const dLat = dtr(KAABA_LAT - lat);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLng / 2) ** 2;
    const distanceKm = Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));

    const dirs = ['شمال', 'شمال شرق', 'شرق', 'جنوب شرق', 'جنوب', 'جنوب غرب', 'غرب', 'شمال غرب'];
    const dirName = dirs[Math.round(bearing / 45) % 8];
    return { bearing: Math.round(bearing * 10) / 10, distanceKm, dirName };
  }

  const HIJRI_MONTHS = [
    'محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر',
    'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان',
    'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'
  ];

  // Fallback Kuwaiti tabular Hijri algorithm in case Intl Islamic calendar is unavailable
  function gregorianToHijriTabular(date) {
    const d = date.getDate();
    const m = date.getMonth() + 1;
    const y = date.getFullYear();
    const jd = julianDate(y, m, d) + 0.5;
    let l = Math.floor(jd - 1948440 + 10632);
    const n = Math.floor((l - 1) / 10631);
    l = l - 10631 * n + 354;
    const j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) + Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
    l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
    const month = Math.floor((24 * l) / 709);
    const day = l - Math.floor((709 * month) / 24);
    const year = 30 * n + j - 30;
    return { year, month, day, monthName: HIJRI_MONTHS[month - 1] || '' };
  }

  function getHijriDate(date, offsetDays = 0) {
    const adjusted = new Date(date.getTime() + offsetDays * 86400000);
    try {
      const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
        year: 'numeric',
        month: 'numeric',
        day: 'numeric'
      });
      const parts = fmt.formatToParts(adjusted);
      const map = {};
      parts.forEach((p) => { map[p.type] = p.value; });
      const day = Number(map.day);
      const month = Number(map.month);
      const year = Number(map.year);
      if (day && month && year) {
        return {
          day,
          month,
          year,
          monthName: HIJRI_MONTHS[month - 1] || '',
          formatted: `${day} ${HIJRI_MONTHS[month - 1] || ''} ${year} هـ`
        };
      }
    } catch (_e) { /* fallback */ }
    const fb = gregorianToHijriTabular(adjusted);
    return { ...fb, formatted: `${fb.day} ${fb.monthName} ${fb.year} هـ` };
  }

  function findGregorianForHijri(targetMonth, targetDay, refDate = new Date(), offsetDays = 0) {
    for (let i = 0; i <= 370; i++) {
      const d = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate() + i);
      const h = getHijriDate(d, offsetDays);
      if (h.month === targetMonth && h.day === targetDay) {
        return { date: d, daysAway: i, hijri: h };
      }
    }
    return null;
  }

  global.SakeenaPrayer = {
    METHODS,
    HIJRI_MONTHS,
    calculatePrayerTimes,
    formatTime12Ar,
    formatDuration,
    calculateQibla,
    getHijriDate,
    findGregorianForHijri
  };
})(window);
