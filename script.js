/* আবর্তন – interactions */
(() => {
  'use strict';

  /* ---- Config ---- */
  const EVENT_START = new Date('2026-12-18T09:00:00+05:30'); // 18 Dec, 9:00 AM IST
  const EVENT_HOURS = 4;                                    // assumed length for calendar
  const VENUE = 'Charnock Healthcare Institute';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const welcome = $('#welcome'), site = $('#site'), openBtn = $('#openBtn');

  /* ---- ECG waveform (one beat, t in 0..1) ---- */
  const g = (t, c, w) => Math.exp(-0.5 * ((t - c) / w) ** 2);
  const beatShape = t => 0.12 * g(t, .14, .025) - 0.15 * g(t, .28, .008) + g(t, .305, .009) - 0.25 * g(t, .33, .01) + 0.3 * g(t, .58, .05);

  /* ---- Welcome monitor: sweeping trace ---- */
  const cv = $('#ecg'), ctx = cv.getContext('2d');
  const BPM = 72, PERIOD = 60 / BPM, SPEED = 260; // px per second
  let W, H, head = 0, prevY = null, t0 = performance.now(), last = t0, raf;
  function sizeCanvas() {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = cv.width = innerWidth * d; H = cv.height = innerHeight * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    W /= d; H /= d; head = 0; prevY = null;
  }
  const yAt = x => { const t = ((x / SPEED) % PERIOD) / PERIOD; return H * 0.78 - beatShape(t) * H * 0.2; };
  function sweep(now) {
    const dt = (now - last) / 1000; last = now;
    const nx = head + SPEED * dt;
    ctx.strokeStyle = '#7CF0B0'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    ctx.shadowColor = '#7CF0B0'; ctx.shadowBlur = 10;
    ctx.beginPath();
    if (prevY !== null) ctx.moveTo(head, prevY);
    for (let x = Math.floor(head) + 1; x <= nx; x++) { prevY = yAt(x); ctx.lineTo(x, prevY); }
    ctx.stroke();
    ctx.clearRect(nx + 2, 0, 28, H);   // eraser gap ahead of the trace
    head = nx;
    if (head >= W) { head = 0; prevY = null; }
    raf = requestAnimationFrame(sweep);
  }
  sizeCanvas(); addEventListener('resize', sizeCanvas);
  if (!reduce) raf = requestAnimationFrame(sweep);

  /* HR number gently varies */
  const hr = $('#hr');
  const hrTimer = setInterval(() => { hr.textContent = 70 + Math.floor(Math.random() * 5); }, 1500);

  /* ---- Monitor beep (Web Audio, no file needed) ---- */
  const soundBtn = $('#soundBtn'); let ac = null, beepTimer = null;
  function beep() {
    if (!ac) return;
    const o = ac.createOscillator(), v = ac.createGain();
    o.frequency.value = 880; o.connect(v); v.connect(ac.destination);
    v.gain.setValueAtTime(.0001, ac.currentTime);
    v.gain.exponentialRampToValueAtTime(.12, ac.currentTime + .01);
    v.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + .14);
    o.start(); o.stop(ac.currentTime + .16);
    soundBtn.classList.add('beat'); setTimeout(() => soundBtn.classList.remove('beat'), 300);
  }
  function setSound(on) {
    soundBtn.setAttribute('aria-pressed', on);
    $('.sound-text', soundBtn).textContent = on ? 'Beep on' : 'Beep off';
    clearInterval(beepTimer);
    if (on) { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); beepTimer = setInterval(beep, PERIOD * 1000); }
  }
  soundBtn.addEventListener('click', () => setSound(soundBtn.getAttribute('aria-pressed') !== 'true'));

  /* ---- Open: circle closes over the monitor, site appears ---- */
  openBtn.addEventListener('click', () => {
    site.hidden = false; soundBtn.hidden = false;
    document.body.classList.remove('locked');
    welcome.classList.add('closing');
    document.body.classList.add('entered');
    window.scrollTo(0, 0);
    setTimeout(() => { welcome.classList.add('gone'); cancelAnimationFrame(raf); clearInterval(hrTimer); }, reduce ? 50 : 1400);
    initReveal(); initCounters();
  });

  /* ---- Replay ---- */
  $('#replayBtn').addEventListener('click', () => location.reload());

  /* ---- Reveal on scroll ---- */
  function initReveal() {
    const items = $$('.reveal');
    if (!('IntersectionObserver' in window)) return items.forEach(i => i.classList.add('in'));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .15 });
    items.forEach(i => io.observe(i));
  }

  /* ---- Vitals count-up when visible ---- */
  function initCounters() {
    const els = $$('[data-count]');
    const run = el => {
      const end = +el.dataset.count, plus = el.dataset.plus ? '+' : '', dur = 1600, s = performance.now();
      const step = n => { const p = Math.min((n - s) / dur, 1); el.textContent = Math.round(end * (1 - (1 - p) ** 3)).toLocaleString('en-IN') + (p === 1 ? plus : ''); if (p < 1) requestAnimationFrame(step); };
      reduce ? el.textContent = end.toLocaleString('en-IN') + plus : requestAnimationFrame(step);
    };
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { run(e.target); io.unobserve(e.target); } }), { threshold: .6 });
    els.forEach(e => io.observe(e));
  }

  /* ---- Department tabs (arrow keys supported) ---- */
  const tabs = $$('[role=tab]');
  function selectTab(tab) {
    tabs.forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
      $('#' + t.getAttribute('aria-controls')).hidden = !on;
    });
    tab.focus();
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => selectTab(t));
    t.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') selectTab(tabs[(i + 1) % tabs.length]);
      if (e.key === 'ArrowLeft') selectTab(tabs[(i - 1 + tabs.length) % tabs.length]);
    });
  });

  /* ---- Handover checklist ---- */
  const boxes = $$('.checks input'), bar = $('#bar'), ready = $('#ready');
  boxes.forEach(b => b.addEventListener('change', () => {
    const n = boxes.filter(x => x.checked).length;
    bar.style.width = (n / boxes.length * 100) + '%';
    ready.textContent = n === boxes.length ? 'All clear. See you on 18 December.' : `${n} of ${boxes.length} done`;
  }));

  /* ---- Countdown ---- */
  const pad = n => String(n).padStart(2, '0');
  function tick() {
    const diff = EVENT_START - new Date();
    if (diff <= 0) { $('#countdown').innerHTML = '<p style="font:800 2rem var(--head)">The day is here.</p>'; return clearInterval(cd); }
    const s = Math.floor(diff / 1000);
    $('#cd-d').textContent = pad(Math.floor(s / 86400));
    $('#cd-h').textContent = pad(Math.floor(s % 86400 / 3600));
    $('#cd-m').textContent = pad(Math.floor(s % 3600 / 60));
    $('#cd-s').textContent = pad(s % 60);
  }
  const cd = setInterval(tick, 1000); tick();

  /* ---- Save to calendar (.ics) ---- */
  $('#calBtn').addEventListener('click', () => {
    const f = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const end = new Date(EVENT_START.getTime() + EVENT_HOURS * 3600e3);
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Abartan//Farewell//EN', 'BEGIN:VEVENT',
      `UID:abartan-${EVENT_START.getTime()}@farewell`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(EVENT_START)}`, `DTEND:${f(end)}`,
      'SUMMARY:আবর্তন – Farewell Celebration', `LOCATION:${VENUE}`,
      'DESCRIPTION:Farewell for the Fourth-Year Intern Batch\\, from the 2nd Year Batch.', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })), download: 'abartan-farewell.ics' });
    document.body.appendChild(a); a.click(); a.remove();
  });

  /* ---- WhatsApp share ---- */
  const msg = `আবর্তন – a farewell for the Fourth-Year Intern Batch\n18 December, 9:00 AM onwards\n${VENUE}\n${location.href}`;
  $('#shareBtn').href = 'https://wa.me/?text=' + encodeURIComponent(msg);
})();
