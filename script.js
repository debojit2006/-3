/* আবর্তন – Digital Invitation (2nd Year Batch edition) | interactions */
(() => {
  'use strict';

  /* ---- Config: edit these ---- */
  const EVENT_START = new Date('2026-12-18T09:00:00+05:30'); // 18 Dec, 9:00 AM IST
  const EVENT_HOURS = 4;                                    // calendar length (assumed)
  const VENUE = 'Charnock Healthcare Institute';
  const RSVP_EMAIL = 'your-email@example.com';             // where replies are sent
  const RSVP_WHATSAPP = '';                                // e.g. '919876543210' (optional)

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));

  /* ---- Envelope -> site ---- */
  const envelope = $('#envelope'), welcome = $('#welcome'), site = $('#site');
  const openBtn = $('#openBtn'), burst = $('#burst');
  const audio = $('#bgm'), musicBtn = $('#musicBtn');

  function openInvitation() {
    if (openBtn.disabled) return;
    openBtn.disabled = true;
    envelope.classList.add('open');
    burst.classList.add('go');
    startMusic();                                    // the click allows audio playback
    later(() => {
      site.hidden = false;
      welcome.classList.add('done');
      document.body.classList.remove('locked');
      document.body.classList.add('entered');
      musicBtn.hidden = false;
      window.scrollTo(0, 0);
      initReveal();
    }, reduceMotion ? 100 : 2000);
  }
  openBtn.addEventListener('click', openInvitation);
  envelope.addEventListener('click', openInvitation);

  /* ---- Close and replay ---- */
  $('#replayBtn').addEventListener('click', () => {
    timers.splice(0).forEach(clearTimeout);
    window.scrollTo(0, 0);
    site.hidden = true;
    document.body.classList.add('locked');
    document.body.classList.remove('entered');
    $$('.reveal').forEach(el => el.classList.remove('in'));
    $$('.polaroid').forEach(p => p.classList.remove('flipped'));
    envelope.classList.remove('open');
    burst.classList.remove('go');
    openBtn.disabled = false;
    welcome.classList.remove('done');
    openBtn.focus();
  });

  /* ---- Music toggle ---- */
  function startMusic() {
    audio.volume = 0.35;
    audio.play().then(() => musicBtn.setAttribute('aria-pressed', 'true'))
      .catch(() => musicBtn.setAttribute('aria-pressed', 'false')); // file missing or blocked
  }
  musicBtn.addEventListener('click', () => {
    if (audio.paused) startMusic();
    else { audio.pause(); musicBtn.setAttribute('aria-pressed', 'false'); }
  });

  /* ---- Scroll reveal ---- */
  let io;
  function initReveal() {
    const items = $$('.reveal');
    if (!('IntersectionObserver' in window)) return items.forEach(i => i.classList.add('in'));
    io && io.disconnect();
    io = new IntersectionObserver((entries) => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.2 });
    items.forEach((el, i) => { el.style.transitionDelay = (i % 3) * 120 + 'ms'; io.observe(el); });
  }

  /* ---- Tap-to-flip polaroids ---- */
  $$('.polaroid').forEach(p => {
    p.addEventListener('click', () => p.classList.toggle('flipped'));
    $('img', p).addEventListener('error', e => { e.target.removeAttribute('src'); }); // gradient placeholder stays
  });

  /* ---- Countdown ---- */
  const cd = { d: $('#cd-d'), h: $('#cd-h'), m: $('#cd-m'), s: $('#cd-s') };
  const pad = n => String(n).padStart(2, '0');
  function tick() {
    const diff = EVENT_START - new Date();
    if (diff <= 0) {
      $('#countdown').innerHTML = '<p class="serif" style="font-size:2rem;color:var(--gold)">The celebration is here.</p>';
      return clearInterval(cdTimer);
    }
    const s = Math.floor(diff / 1000);
    cd.d.textContent = pad(Math.floor(s / 86400));
    cd.h.textContent = pad(Math.floor(s % 86400 / 3600));
    cd.m.textContent = pad(Math.floor(s % 3600 / 60));
    cd.s.textContent = pad(s % 60);
  }
  const cdTimer = setInterval(tick, 1000); tick();

  /* ---- Save to calendar (.ics works on Apple, Google, Outlook) ---- */
  $('#calBtn').addEventListener('click', () => {
    const fmt = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const end = new Date(EVENT_START.getTime() + EVENT_HOURS * 3600e3);
    const ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Abartan//Farewell//EN', 'BEGIN:VEVENT',
      `UID:abartan-${EVENT_START.getTime()}@farewell`, `DTSTAMP:${fmt(new Date())}`,
      `DTSTART:${fmt(EVENT_START)}`, `DTEND:${fmt(end)}`,
      'SUMMARY:আবর্তন – Farewell Celebration', `LOCATION:${VENUE}`,
      'DESCRIPTION:A farewell celebration for the Fourth-Year Intern Batch\\, from the 2nd Year Batch.',
      'END:VEVENT', 'END:VCALENDAR'
    ].join('\r\n');
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })), download: 'abartan-farewell.ics'
    });
    document.body.appendChild(a); a.click(); a.remove();
  });

  /* ---- Reply / wish (static-site friendly: opens email or WhatsApp) ---- */
  const form = $('#rsvpForm'), err = $('#rError');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#rName').value.trim();
    if (name.length < 2) { err.textContent = 'Please enter your name so we know who replied.'; $('#rName').focus(); return; }
    err.textContent = '';
    const attend = form.attend.value, guests = $('#rGuests').value, msg = $('#rMsg').value.trim();
    const body = `আবর্তন – Reply\nName: ${name}\nAttending: ${attend}\nGuests: ${guests}\nWish: ${msg || '-'}`;
    if (RSVP_WHATSAPP) window.open(`https://wa.me/${RSVP_WHATSAPP}?text=${encodeURIComponent(body)}`, '_blank');
    else location.href = `mailto:${RSVP_EMAIL}?subject=${encodeURIComponent('আবর্তন reply – ' + name)}&body=${encodeURIComponent(body)}`;
    form.hidden = true; $('#rThanks').hidden = false;
  });

  /* ---- Golden particle field ---- */
  const canvas = $('#particles'), ctx = canvas.getContext('2d');
  let W, H, dots = [];
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.width = innerWidth * dpr; H = canvas.height = innerHeight * dpr;
    dots = Array.from({ length: Math.round(innerWidth / 18) }, () => ({
      x: Math.random() * W, y: Math.random() * H, r: (Math.random() * 1.6 + .4) * dpr,
      vy: -(Math.random() * .25 + .05) * dpr, vx: (Math.random() - .5) * .12 * dpr, a: Math.random() * 6.28
    }));
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    for (const d of dots) {
      d.x += d.vx; d.y += d.vy; d.a += .02;
      if (d.y < -10) { d.y = H + 10; d.x = Math.random() * W; }
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.283);
      ctx.fillStyle = `rgba(210,180,124,${.25 + .35 * Math.sin(d.a) ** 2})`;
      ctx.shadowColor = 'rgba(210,180,124,.8)'; ctx.shadowBlur = 8; ctx.fill();
    }
    if (!reduceMotion) requestAnimationFrame(draw);
  }
  addEventListener('resize', resize);
  resize(); draw();
})();
