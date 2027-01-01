/* Wrist flick to muscle signal to prosthetic hand. Mounts into every <div data-part="emg-hand"></div>.
   Follows the project video: one quick flick of the wrist closes the hand, the next one opens it.
   The signal is simulated, and the caption under it says so. Please keep that caption. */
(() => {
  const tr = s => (window.I18N ? window.I18N.t(s, s) : s);
  const N = 360, LIMIT = .34, REST = 24, UP = -30, LABEL = 'Flick the wrist';
  const clamp = v => Math.min(1, Math.max(0, v)), ease = x => x * x * (3 - 2 * x);
  // prosthetic hand from the side, palm to the left: three links per finger [length, degrees when open, degrees when closed]
  const LINKS = [[38, 5, 84], [29, 7, 92], [23, 6, 58]];
  // far side first, little finger to index finger: [x, y, size, spread in degrees, colour]
  const FINGERS = [[111, 98, .8, 15, '#6f727d'], [107, 97, .93, 8, '#5f626c'], [102, 99, 1, 1, '#4e5059'], [96, 104, .95, -7, '#3b3d45']];
  const mount = el => {
    el.innerHTML = `<button type="button"><svg viewBox="-4 -24 340 200" aria-hidden="true">
        <g class="eh-skin"><g class="eh-wrist eh-o"><path class="eh-far" d="M250 72C276 76 297 86 307 99C311 106 303 111 297 105C284 94 268 92 250 94Z"/>
        <path d="M212 66C224 59 240 55 253 59C270 63 290 66 306 72C320 77 332 83 331 90C329 97 319 94 310 91C298 87 285 85 273 86C267 95 258 102 246 105C234 107 222 104 212 97"/>
        <path d="M222 92C234 95 244 101 255 106C266 111 277 114 279 120C280 127 269 127 259 124C242 120 228 114 218 106"/><path class="eh-crease" d="M285 69Q288 75 286 82M308 76Q310 82 308 88M322 82Q329 84 328 89"/></g><path class="eh-limb"/></g>
        <path class="eh-muscle"/><path class="eh-lead"/>${[20, 86, 124].map(() => '<g class="eh-pad"><circle r="10.5"/><circle r="4"/></g>').join('')}
        <text x="2" y="170" data-t="Ground"></text><text x="128" y="170" text-anchor="middle" data-t="Electrodes"></text>
        <circle class="eh-pulse" cx="150" cy="84" r="13"/><circle class="eh-dot" cx="150" cy="84" r="6"/><path class="eh-point" d="M150 78V16"/></svg><span class="eh-tap" data-t="Tap the forearm"></span></button>
      <div class="eh-hand"><p data-t="Prosthetic hand"></p><svg viewBox="14 6 130 204" aria-hidden="true">
        ${FINGERS.map(([x, y, size, turn, colour]) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})" style="--eh:${colour}">${LINKS.map(([len], k) => `<g class="eh-j${k}"><rect class="eh-p" x="-9.5" y="${-len - (k === 2 ? 2 : 8)}" width="19" height="${len + (k === 2 ? 10 : 16)}" rx="9"/>${k ? `<rect class="eh-rubber" x="-10" y="${-len / 2 - 3}" width="20" height="5" rx="2"/>` : ''}<circle class="eh-pin" r="2.6"/>`).join('')}</g></g></g></g>`).join('')}
        <path class="eh-cuff" d="M78 180H116L120 210H74Z"/><path class="eh-p" d="M85 106Q88 92 102 91Q118 91 120 108Q122 138 117 184H78Q70 168 74 150Q81 132 85 106Z"/><circle class="eh-pin" cx="97" cy="105" r="3"/>
        <g class="eh-thumb" style="--eh:#565862"><rect class="eh-p" x="-10" y="-38" width="20" height="48" rx="10"/><g class="eh-tip"><rect class="eh-p" x="-9" y="-30" width="18" height="39" rx="9"/><circle class="eh-pin" r="2.6"/></g><circle class="eh-pin" r="3"/></g></svg></div>
      <div class="eh-raw"><p data-t="Muscle signal"></p><canvas aria-hidden="true"></canvas></div>
      <div class="eh-env"><p data-t="Filtered and amplified"></p><canvas aria-hidden="true"></canvas></div>`;
    const q = s => el.querySelector(s), [raw, env] = el.querySelectorAll('canvas'), btn = q('button');
    const limb = q('.eh-limb'), muscle = q('.eh-muscle'), pads = el.querySelectorAll('.eh-pad'), lead = q('.eh-lead'), wrist = q('.eh-wrist');
    const joints = LINKS.map((_, k) => [...el.querySelectorAll(`.eh-j${k}`)]), thumb = q('.eh-thumb'), tip = q('.eh-tip');
    const STEP = 1000 / 120, FLICK = 420; // ms
    const R = Array(N).fill(0), V = Array(N).fill(0);
    let effort = 0, level = 0, fold = 0, closed = false, armed = false, t0 = -1e9, used = false, seen = false, run = 0, last = 0, lag = 0;
    const tick = on => {
      effort += ((on ? 1 : .03) - effort) * .12;
      const s = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5 * effort * 1.3;
      level += (Math.min(1, Math.abs(s) * 2.8) - level) * .05;
      R.push(s); R.shift(); V.push(level); V.shift();
      if (armed && level > LIMIT) { armed = false; closed = !closed; } // one flick, one change
    };
    const plot = (c, data, mid, colour, limit) => {
      const k = Math.min(devicePixelRatio, 2), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k);
      if (!w) return;
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const g = c.getContext('2d'); g.clearRect(0, 0, w, h);
      if (limit) { g.strokeStyle = limit; g.lineWidth = k; g.setLineDash([6 * k, 6 * k]); g.beginPath(); g.moveTo(0, h * (1 - LIMIT * .9)); g.lineTo(w, h * (1 - LIMIT * .9)); g.stroke(); g.setLineDash([]); }
      g.strokeStyle = colour; g.lineWidth = (mid ? 1.2 : 2.2) * k; g.lineJoin = 'round'; g.beginPath();
      data.forEach((v, i) => { const x = i / (N - 1) * w, y = mid ? h / 2 - v * h * .47 : h - 2 * k - v * h * .9; i ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.stroke();
    };
    const arm = now => {
      const t = (now - t0) / 1000, up = t < .16 ? ease(clamp(t / .16)) : 1 - ease(clamp((t - .28) / .45)), f = clamp(effort);
      const a = 46 - f * 7, b = 128 + f * 6;
      wrist.setAttribute('transform', `rotate(${(REST + (UP - REST) * up).toFixed(1)} 214 82)`);
      // palm down, elbow bent: the inner side of the forearm faces down, so its two electrodes sit low
      limb.setAttribute('d', `M2 -40V${b - 30}Q2 ${b - 2} 30 ${b}C55 ${b + 4} 80 ${b + 4} 110 ${b}C150 ${b - 8} 180 106 214 104A22 22 0 0 0 214 60C180 60 150 ${a + 14} 110 ${a + 4}C85 ${a - 1} 54 ${a - 4} 52 ${a - 26}V-40Z`);
      const at = [[17, b - 17], [86, b - 13], [124, b - 16]];
      pads.forEach((n, i) => n.setAttribute('transform', `translate(${at[i][0]} ${at[i][1].toFixed(1)})`));
      muscle.setAttribute('d', `M114 ${a + 19}C132 ${a + 19} 142 ${a + 22} 182 74`); muscle.style.opacity = .15 + f * .6;
      lead.setAttribute('d', `M17 ${b - 6}V152M86 ${b - 2}L116 152M124 ${b - 5}L132 152`);
    };
    const hand = () => { // every joint really turns, each one carrying the links after it
      const e = ease(fold), mix = (a, b) => (a + (b - a) * e).toFixed(1);
      LINKS.forEach(([, open, shut], k) => joints[k].forEach(n => n.setAttribute('transform', `${k ? `translate(0 ${-LINKS[k - 1][0]}) ` : ''}rotate(${mix(-open, -shut)})`)));
      thumb.setAttribute('transform', `translate(90 156) rotate(${mix(-66, -26)})`); tip.setAttribute('transform', `translate(0 -31) rotate(${mix(20, -32)})`);
    };
    const paint = (now = performance.now()) => {
      const css = getComputedStyle(el), v = n => css.getPropertyValue(n).trim(); // read live, so palette and dark mode changes show
      plot(raw, R, true, v('--proj')); plot(env, V, false, v('--exp'), v('--text-2')); arm(now); hand();
    };
    const loop = now => {
      if (!run) return;
      const dt = now - last;
      if (dt > 15) {
        last = now; lag = Math.min(lag + dt, 1000);
        for (; lag >= STEP; lag -= STEP) tick(now - lag - t0 < FLICK); // same signal on slow and fast screens
        if (armed && now - t0 > FLICK + 150) { armed = false; closed = !closed; } // the signal is random, so a weak one still counts
        fold = clamp(fold + (closed ? 1 : -1) * Math.min(dt, 100) / 1500); paint(now);
      }
      run = requestAnimationFrame(loop);
    };
    const wake = () => { if (used && seen && !run) { last = performance.now(); run = requestAnimationFrame(loop); } };
    for (let i = 0; i < N; i++) tick(i > 150 && i < 200); // starts on one finished flick, standing still until used
    btn.addEventListener('click', () => { const now = performance.now(); if (now - t0 < 800) return; t0 = now; armed = true; used = true; el.classList.add('used'); wake(); });
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) { paint(); wake(); } else { cancelAnimationFrame(run); run = 0; } }).observe(el);
    new ResizeObserver(() => paint()).observe(raw);
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => paint());
    const text = () => { el.querySelectorAll('[data-t]').forEach(n => { n.textContent = tr(n.dataset.t); }); btn.setAttribute('aria-label', tr(LABEL)); };
    document.addEventListener('langchange', text); text();
  };
  const start = () => document.querySelectorAll('[data-part="emg-hand"]').forEach(mount);
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
