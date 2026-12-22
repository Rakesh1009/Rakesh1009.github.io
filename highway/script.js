{
  const $ = id => document.getElementById(id), root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const LIMIT = 80, PX_PER_M = 100; // 100 px of scrolling counts as one metre

  /* ---- Driving and the speed trap ---- */
  const big = $('big'), mini = $('mini'), kmh = $('kmh'), dial = $('speed'), hero = $('home');
  const places = [...document.querySelectorAll('[data-place]')];
  let moved = 0, samples = [], speed = 0, running = false, quietUntil = performance.now() + 1200, over = 0, peak = 0, lastTicket = -1e9, count = 0, locked = null;
  let vh, vw, max, heroH;
  const measure = () => { vh = innerHeight; vw = root.clientWidth; max = Math.max(1, root.scrollHeight - vh); heroH = hero.offsetHeight };
  const hush = ms => quietUntil = performance.now() + ms;

  const draw = now => {
    const y = scrollY;
    samples.push([now, y]);
    while (samples.length > 2 && now - samples[0][0] > 200) samples.shift();
    const [t0, y0] = samples[0], dt = now - t0;
    const raw = dt > 30 ? Math.abs(y - y0) / PX_PER_M / (dt / 1000) * 3.6 : 0;
    speed += (raw - speed) * .3;
    const quiet = now < quietUntil, shown = Math.min(999, Math.round(speed));
    kmh.textContent = shown;
    dial.classList.toggle('over', !quiet && shown > LIMIT);

    if (y < heroH) { big.style.transform = `translateX(${y / heroH * vw * 1.1}px)`; big.style.setProperty('--w', y * .9 + 'deg'); big.dataset.l = `truck, ${shown} km/h` }
    const on = y > heroH * .6; mini.classList.toggle('on', on);
    if (on) { const p = Math.min(1, (y - heroH * .6) / (max - heroH * .6)); mini.style.transform = `translateX(${p * Math.max(0, vw - 340) + 12}px)`; mini.style.setProperty('--w', y * .9 + 'deg') }
    if (locked) locked.dataset.l = `${locked.dataset.lock}, ${shown} km/h`;

    if (!quiet && shown > LIMIT) { over++; peak = Math.max(peak, shown) }
    else { if (over > 5 && now - lastTicket > 12000) fine(peak, now); over = 0; peak = 0 }

    if (now - moved < 260 || speed > .4) requestAnimationFrame(draw);
    else { speed = 0; kmh.textContent = 0; if (locked) locked.dataset.l = locked.dataset.lock + ', parked'; if (y < heroH) big.dataset.l = 'truck, 0 km/h'; running = false; samples = [] }
  };
  const wake = () => { if (!running) { running = true; requestAnimationFrame(draw) } };
  addEventListener('scroll', () => { moved = performance.now(); wake() }, { passive: true });
  addEventListener('resize', () => { measure(); hush(500); wake() });
  addEventListener('load', () => { measure(); wake() });
  new ResizeObserver(measure).observe(document.body);
  measure(); wake();
  document.addEventListener('click', e => { if (e.target.closest('a[href^="#"]')) hush(2000) });

  let shut;
  const ticket = $('ticket'), closeTicket = () => { ticket.hidden = true };
  function fine(v, now) {
    lastTicket = now; count++;
    const place = places.filter(p => p.getBoundingClientRect().top < vh / 2).pop()?.dataset.place || 'the start line';
    ticket.innerHTML = `<h3>Speeding ticket</h3><dl><div><dt>You were doing</dt><dd>${v} km/h</dd></div><div><dt>Limit</dt><dd>${LIMIT} km/h</dd></div><div><dt>Caught at</dt><dd>${place}</dd></div><div><dt>Offence number</dt><dd>${count}</dd></div></dl><p>Fine: one email to Rakesh.</p><footer><a href="mailto:rakeshkumarr1009@gmail.com?subject=${encodeURIComponent('Paying my speeding ticket: ' + v + ' km/h')}">Pay up</a><button type="button">Drive off</button></footer>`;
    ticket.hidden = false; ticket.style.animation = 'none'; ticket.offsetWidth; ticket.style.animation = '';
    ticket.querySelector('button').onclick = closeTicket;
    clearTimeout(shut); shut = setTimeout(closeTicket, 12000);
    if (!calm.matches) { const f = $('flash'); f.classList.remove('go'); f.offsetWidth; f.classList.add('go') }
  }
  ticket.addEventListener('pointerenter', () => clearTimeout(shut));
  ticket.addEventListener('focusin', () => clearTimeout(shut));
  addEventListener('keydown', e => { if (e.key === 'Escape') closeTicket() });

  /* Detection box follows whatever is mid-screen */
  const watch = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { locked?.classList.remove('locked'); locked = e.target; locked.dataset.l = locked.dataset.lock + ', parked'; locked.classList.add('locked') }
    else if (e.target === locked) { locked.classList.remove('locked'); locked = null }
  }), { rootMargin: '-46% 0px -46% 0px' });
  document.querySelectorAll('[data-lock]').forEach(e => watch.observe(e));

  /* ---- Horn ---- */
  let ac;
  $('horn').onclick = () => {
    try {
      ac ??= new (window.AudioContext || webkitAudioContext)(); ac.resume();
      [392, 494, 587, 494, 392].forEach((f, i) => [1, 1.26].forEach(k => {
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .13;
        o.type = 'sawtooth'; o.frequency.value = f * k; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.05, t + .02); g.gain.linearRampToValueAtTime(.0001, t + .125);
        o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .13);
      }));
    } catch { }
    for (const e of [big, mini]) { e.classList.remove('honk'); e.offsetWidth; e.classList.add('honk') }
  };

  /* ---- Draggable windows ---- */
  let z = 1; const wins = [...document.querySelectorAll('.win')], desk = $('desk');
  const place = (w, x, y) => { w.X = x; w.Y = y; w.style.transform = x || y ? `translate(${x}px,${y}px)` : '' };
  const nudge = (w, x, y) => { // keep the window on the desk
    const d = desk.getBoundingClientRect(), r = w.getBoundingClientRect(), l = r.left - (w.X || 0), t = r.top - (w.Y || 0);
    place(w, Math.min(d.right - l - 90, Math.max(d.left - l - r.width + 90, x)), Math.min(d.bottom - t - 50, Math.max(d.top - t, y)));
  };
  wins.forEach(w => {
    const bar = w.querySelector('.bar'); let s;
    bar.onpointerdown = e => { if (e.button) return; bar.setPointerCapture(e.pointerId); s = [e.clientX - (w.X || 0), e.clientY - (w.Y || 0)]; w.style.zIndex = ++z };
    bar.onpointermove = e => { if (s) nudge(w, e.clientX - s[0], e.clientY - s[1]) };
    bar.onpointerup = bar.onpointercancel = () => s = null;
    bar.onkeydown = e => { const k = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key]; if (k) { e.preventDefault(); w.style.zIndex = ++z; nudge(w, (w.X || 0) + k[0], (w.Y || 0) + k[1]) } };
  });
  $('tidy').onclick = () => wins.forEach(w => { place(w, 0, 0); w.style.zIndex = '' });
  addEventListener('resize', () => wins.forEach(w => place(w, 0, 0)));

  /* ---- Toy motion-adaptive compression ---- */
  const cv = $('cv'), out = cv.getContext('2d'), W = 320, H = 192, B = 16;
  const src = Object.assign(document.createElement('canvas'), { width: W, height: H }), s = src.getContext('2d', { willReadFrequently: true });
  let prev = null, q = 40, seen = false, frame = 0, last = 0;
  const img = out.createImageData(W, H);
  const rect = (c, x, y, w, h) => { s.fillStyle = c; s.fillRect(x, y, w, h) }, disc = (c, x, y, r) => { s.fillStyle = c; s.beginPath(); s.arc(x, y, r, 0, 7); s.fill() };
  function lorry(x, y, d, c1, c2) {
    s.save(); s.translate(x, y); s.scale(d, 1);
    rect(c1, 0, 0, 62, 36); rect('#ffc21a', 0, 0, 62, 5); [10, 31, 52].forEach(a => { disc('#fff', a, 18, 7); disc(c2, a, 18, 4) });
    rect(c2, 64, 6, 28, 30); rect('#bfeaf0', 74, 10, 14, 12); [14, 30, 78].forEach(a => { disc('#17141c', a, 40, 7); disc('#d9d4cc', a, 40, 3) }); s.restore();
  }
  function scene(f) {
    rect('#38b9c5', 0, 0, W, H); disc('#ffc21a', 252, 42, 24);
    s.fillStyle = '#0d7f8c'; s.beginPath(); s.moveTo(0, 96); s.quadraticCurveTo(70, 40, 150, 84); s.quadraticCurveTo(230, 56, 320, 88); s.lineTo(320, 130); s.lineTo(0, 130); s.fill();
    [22, 118, 206, 296].forEach((x, i) => { rect('#5a3a22', x, 84, 5, 30); disc('#04414b', x + 2, 78, 13 + i % 2 * 4) });
    rect('#e0a35a', 0, 112, W, 12); rect('#2a2730', 0, 122, W, 70); for (let x = 6; x < W; x += 44) rect('#fff', x, 153, 24, 4);
    lorry(f * 2.6 % 460 - 110, 104, 1, '#f2681c', '#d3122f'); lorry(430 - f * 1.7 % 540, 146, -1, '#0f8e9c', '#7d0f2b');
  }
  function encode() {
    scene(frame++);
    const a = s.getImageData(0, 0, W, H).data, o = img.data, ad = $('ad').checked, moved = [];
    const cell = q >= 90 ? 1 : q >= 65 ? 2 : q >= 35 ? 4 : q >= 12 ? 8 : 16; let sent = 0;
    for (let by = 0; by < H; by += B) for (let bx = 0; bx < W; bx += B) {
      let d = 0;
      if (prev) for (let y = by; y < by + B; y += 2) for (let x = bx; x < bx + B; x += 2) { const i = (y * W + x) * 4; d += Math.abs(a[i] - prev[i]) + Math.abs(a[i + 1] - prev[i + 1]) }
      const move = d > 160; if (move) moved.push([bx, by]);
      const c = ad && move ? Math.max(1, cell / 4) : cell;
      if (!ad || move) sent += (B / c) ** 2;
      for (let y = by; y < by + B; y += c) for (let x = bx; x < bx + B; x += c) {
        let r = 0, g = 0, b = 0; const n = c * c;
        for (let v = 0; v < c; v++) for (let u = 0; u < c; u++) { const i = ((y + v) * W + x + u) * 4; r += a[i]; g += a[i + 1]; b += a[i + 2] }
        r /= n; g /= n; b /= n;
        for (let v = 0; v < c; v++) for (let u = 0; u < c; u++) { const i = ((y + v) * W + x + u) * 4; o[i] = r; o[i + 1] = g; o[i + 2] = b; o[i + 3] = 255 }
      }
    }
    prev = a; out.putImageData(img, 0, 0);
    if (ad) { out.strokeStyle = '#ffe600'; moved.forEach(([x, y]) => out.strokeRect(x + .5, y + .5, B - 1, B - 1)) }
    const p = sent / (W * H) * 100;
    if (frame % 8 === 2) $('sent').textContent = (p < 10 ? p.toFixed(1) : Math.round(p)) + '%';
  }
  const loop = t => { if (!seen) return; if (t - last > 60) { last = t; encode() } requestAnimationFrame(loop) };
  scene(40); frame = 40; encode(); encode();
  new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting && !calm.matches; if (seen && !was) requestAnimationFrame(loop) }).observe(cv);

  const lo = on => {
    if (root.classList.contains('lo') === on) return;
    const at = $('q').getBoundingClientRect().top; hush(1500); root.classList.toggle('lo', on); $('fix').hidden = !on;
    scrollBy({ top: $('q').getBoundingClientRect().top - at, behavior: 'instant' });
  };
  const setQ = () => { q = +$('q').value; $('qo').value = q; lo(q === 0); if (!seen) encode() };
  $('q').oninput = setQ; $('ad').onchange = () => { if (!seen) encode() };
  $('fix').onclick = () => { $('q').value = 40; setQ() }; setQ();

  /* ---- Webcam: finds movement by comparing frames. No model, nothing leaves the page. ---- */
  const vid = $('vid'), ov = $('ov'), msg = $('camsg'), btn = $('cambtn'), octx = ov.getContext('2d');
  const tiny = Object.assign(document.createElement('canvas'), { width: 80, height: 60 }), tc = tiny.getContext('2d', { willReadFrequently: true });
  let stream = null, busy = false, was = null, box = null, cx = 0, ct = 0, wave = 0, best = 0;
  const say = t => { msg.textContent = t; msg.hidden = false };
  function stop() { stream?.getTracks().forEach(t => t.stop()); stream = null; vid.srcObject = null; vid.hidden = ov.hidden = true; btn.textContent = 'Turn on camera'; say(best ? `Your fastest wave was ${best.toFixed(1)} km/h.` : 'Camera is off.') }
  btn.onclick = async () => {
    if (busy) return; if (stream) return stop();
    busy = true; say('Waiting for permission…');
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false });
      vid.srcObject = stream; await vid.play(); vid.hidden = ov.hidden = false; msg.hidden = true; btn.textContent = 'Turn off camera'; was = box = null; best = wave = 0;
      stream.getVideoTracks()[0].onended = stop; see();
    } catch { stream?.getTracks().forEach(t => t.stop()); stream = null; say("The camera isn't available here, or permission was declined. Everything else still works.") }
    busy = false;
  };
  function see(t = performance.now()) {
    if (!stream) return; requestAnimationFrame(see);
    if (t - ct < 60) return;
    tc.setTransform(-1, 0, 0, 1, 80, 0); tc.drawImage(vid, 0, 0, 80, 60);
    const a = tc.getImageData(0, 0, 80, 60).data; let n = 0, sx = 0, sy = 0, xx = 0, yy = 0;
    if (was) for (let y = 0; y < 60; y++) for (let x = 0; x < 80; x++) { const i = (y * 80 + x) * 4; if (Math.abs(a[i] - was[i]) + Math.abs(a[i + 1] - was[i + 1]) + Math.abs(a[i + 2] - was[i + 2]) > 75) { n++; sx += x; sy += y; xx += x * x; yy += y * y } }
    was = a; octx.clearRect(0, 0, 320, 240);
    if (n > 25) {
      const mx = sx / n, my = sy / n, dx = Math.sqrt(xx / n - mx * mx) * 1.8 + 3, dy = Math.sqrt(yy / n - my * my) * 1.8 + 3, nb = [mx - dx, my - dy, mx + dx, my + dy];
      const v = box ? Math.abs(mx - cx) / 80 / ((t - ct) / 1000) * 3.6 : 0; wave += (v - wave) * .35; best = Math.max(best, wave); cx = mx;
      box = box ? box.map((b, i) => b + (nb[i] - b) * .5) : nb;
      const [x, y, X, Y] = box.map((b, i) => Math.max(3, Math.min(i % 2 ? 237 : 317, b * 4)));
      octx.lineWidth = 4; octx.strokeStyle = '#d3122f'; octx.strokeRect(x, y, X - x, Y - y);
      octx.font = '800 14px Overpass, Arial'; const l = `movement, ${wave.toFixed(1)} km/h`, w = octx.measureText(l).width + 12, lx = Math.min(x - 2, 320 - w), ly = Math.max(0, y - 22);
      octx.fillStyle = '#d3122f'; octx.fillRect(lx, ly, w, 22); octx.fillStyle = '#fff'; octx.fillText(l, lx + 6, ly + 16);
    } else { box = null; wave = 0 }
    ct = t;
  }
  addEventListener('pagehide', () => stream && stop());
}
