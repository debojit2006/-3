/* আবর্তন – Digital Invitation v3 (BSc OTT & BSc CTT) | interactions */
(() => {
  'use strict';

  /* ---- Config: edit these ---- */
  const EVENT_START = new Date('2026-12-18T09:00:00+05:30'); // 18 Dec, 9:00 AM IST
  const EVENT_HOURS = 4;                                    // calendar length (assumed)
  const VENUE = 'Charnock Healthcare Institute';
  const WA_NUMBER = '';   // e.g. '919876543210'. Leave empty to let the guest pick a contact.

  const $ = (s, r = document) => r.querySelector(s);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- Monitor beep (synthesised, no audio file needed) ---- */
  let actx = null, soundOn = true;
  function beep() {
    if (!soundOn || !actx) return;
    const t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
    o.type = 'sine'; o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.14);
  }

  /* ---- ECG trace (P, QRS, T waves as gaussians) ---- */
  const g = (t, c, w, a) => a * Math.exp(-((t - c) ** 2) / (2 * w * w));
  const beatShape = t =>
    g(t, .10, .025, .12) + g(t, .19, .008, -.12) + g(t, .21, .009, 1) + g(t, .235, .009, -.25) + g(t, .38, .045, .22);

  class Ecg {
    constructor(canvas, { color = '#5CF28F', lw = 2, amp = 1, speed = 140, onBeat = null } = {}) {
      Object.assign(this, { canvas, color, lw, amp, speed, onBeat });
      this.ctx = canvas.getContext('2d');
      this.bpm = 0; this.phase = 0; this.fired = false; this.head = 0; this.running = false;
      this.resize(); addEventListener('resize', () => this.resize());
    }
    resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2), r = this.canvas.getBoundingClientRect();
      this.dpr = dpr; this.w = Math.max(1, Math.floor(r.width * dpr)); this.h = Math.max(1, Math.floor(r.height * dpr));
      this.canvas.width = this.w; this.canvas.height = this.h;
      this.buf = new Float32Array(this.w); this.head = 0;
    }
    sample() {
      if (this.bpm <= 0) return (Math.random() - .5) * .02;      // flatline with tiny noise
      const period = 60 / this.bpm;
      this.phase += 1 / (this.speed * this.dpr);
      if (this.phase >= period) { this.phase -= period; this.fired = false; }
      if (!this.fired && this.phase >= .21) { this.fired = true; this.onBeat && this.onBeat(); }
      return beatShape(this.phase);
    }
    step(cols) { for (let i = 0; i < cols; i++) { this.buf[this.head] = this.sample(); this.head = (this.head + 1) % this.w; } }
    draw() {
      const { ctx, w, h, buf, head } = this, mid = h * .62, k = h * .5 * this.amp, gap = 26 * this.dpr;
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = this.lw * this.dpr; ctx.strokeStyle = this.color; ctx.lineJoin = 'round';
      ctx.shadowColor = this.color; ctx.shadowBlur = 8; ctx.beginPath();
      let pen = false;
      for (let x = 0; x < w; x++) {
        if (((x - head + w) % w) < gap) { pen = false; continue; }   // gap ahead of the sweep
        const y = mid - buf[x] * k;
        if (!pen) { ctx.moveTo(x, y); pen = true; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    start() {
      if (reduce) { this.step(this.w); this.head = 0; this.draw(); return; }  // static trace
      if (this.running) return; this.running = true; let last = performance.now(), acc = 0;
      const loop = now => {
        if (!this.running) return;
        acc += Math.min(now - last, 60) / 1000 * this.speed * this.dpr; last = now;
        const n = Math.floor(acc); if (n) { acc -= n; this.step(n); }
        this.draw(); requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
    stop() { this.running = false; }
  }

  /* ---- Elements ---- */
  const boot = $('#boot'), site = $('#site'), hint = $('#bootHint'), title = $('#bootTitle');
  const hrEl = $('#bootHr'), spoEl = $('#bootSpo'), startBtn = $('#startBtn');

  const bootEcg = new Ecg($('#bootEcg'), { lw: 3, onBeat: beep });
  bootEcg.start();                                        // flatline until the rhythm starts

  let stripEcg = null, endEcg = null;
  function startSite() {
    stripEcg = stripEcg || new Ecg($('#stripEcg'), { lw: 2, amp: .9, speed: 120, onBeat: beep });
    endEcg = endEcg || new Ecg($('#endEcg'), { color: '#D7263D', lw: 3, speed: 110 });
    stripEcg.resize(); endEcg.resize();
    stripEcg.bpm = 72; endEcg.bpm = 72;
    stripEcg.start(); endEcg.start();
  }

  /* ---- Start the rhythm ---- */
  let timers = [];
  startBtn.addEventListener('click', () => {
    startBtn.disabled = true;
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (e) { actx = null; }
    hint.textContent = 'Rhythm detected.';
    bootEcg.bpm = 72;
    // count HR up to 72
    let hr = 0; const iv = setInterval(() => { hr = Math.min(72, hr + 6); hrEl.textContent = hr; if (hr === 72) { spoEl.textContent = '98'; clearInterval(iv); } }, 120);
    timers.push(iv);
    timers.push(setTimeout(() => title.classList.add('show'), reduce ? 0 : 1400));
    timers.push(setTimeout(() => {
      site.hidden = false; boot.classList.add('gone'); document.body.classList.remove('locked');
      bootEcg.stop(); startSite(); scrollTo(0, 0);
    }, reduce ? 200 : 4200));
  });

  /* ---- Beep toggle ---- */
  const soundBtn = $('#soundBtn');
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    soundBtn.setAttribute('aria-pressed', soundOn);
    soundBtn.textContent = soundOn ? 'Beep on' : 'Beep off';
  });

  /* ---- Replay ---- */
  $('#replayBtn').addEventListener('click', () => {
    timers.forEach(t => { clearTimeout(t); clearInterval(t); }); timers = [];
    stripEcg && stripEcg.stop(); endEcg && endEcg.stop();
    scrollTo(0, 0); site.hidden = true; document.body.classList.add('locked');
    title.classList.remove('show'); hrEl.textContent = '--'; spoEl.textContent = '--';
    hint.textContent = 'No rhythm detected.'; startBtn.disabled = false;
    bootEcg.bpm = 0; bootEcg.resize(); bootEcg.start();
    boot.classList.remove('gone'); startBtn.focus();
  });

  /* ---- Countdown ---- */
  const cd = { d: $('#cd-d'), h: $('#cd-h'), m: $('#cd-m'), s: $('#cd-s') }, pad = n => String(n).padStart(2, '0');
  function tick() {
    const diff = EVENT_START - new Date();
    if (diff <= 0) { $('#countdown').innerHTML = '<p style="font-size:1.8rem;color:var(--phos)">The rhythm has started. See you there.</p>'; return clearInterval(cdTimer); }
    const s = Math.floor(diff / 1000);
    cd.d.textContent = pad(Math.floor(s / 86400)); cd.h.textContent = pad(Math.floor(s % 86400 / 3600));
    cd.m.textContent = pad(Math.floor(s % 3600 / 60)); cd.s.textContent = pad(s % 60);
  }
  const cdTimer = setInterval(tick, 1000); tick();

  /* ---- Confirm on WhatsApp ---- */
  const msg = 'Hello juniors! I will be attending the আবর্তন farewell on 18 December at Charnock Healthcare Institute. 🫀';
  $('#waBtn').href = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`;

  /* ---- Save to calendar (.ics) ---- */
  $('#calBtn').addEventListener('click', () => {
    const fmt = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const end = new Date(EVENT_START.getTime() + EVENT_HOURS * 3600e3);
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Abartan//Farewell//EN', 'BEGIN:VEVENT',
      `UID:abartan-${EVENT_START.getTime()}@farewell`, `DTSTAMP:${fmt(new Date())}`,
      `DTSTART:${fmt(EVENT_START)}`, `DTEND:${fmt(end)}`, 'SUMMARY:আবর্তন – Farewell Celebration', `LOCATION:${VENUE}`,
      'DESCRIPTION:Farewell for the BSc OTT and BSc CTT Fourth-Year Intern Batch\\, from the 2nd Year Batch.',
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })), download: 'abartan-farewell.ics' });
    document.body.appendChild(a); a.click(); a.remove();
  });
})();
