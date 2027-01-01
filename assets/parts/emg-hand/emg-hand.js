/* Wrist flick to muscle signal to prosthetic hand. Mounts into every <div data-part="emg-hand"></div>.
   Follows the project video: one quick flick of the wrist closes the hand, the next one opens it.
   The signal is simulated, and the caption under it says so. Please keep that caption. */
(() => {
  const tr = s => (window.I18N ? window.I18N.t(s, s) : s);
  const N = 360, LIMIT = .34, REST = 24, UP = -30, LABEL = 'Flick the wrist';
  const clamp = v => Math.min(1, Math.max(0, v)), ease = x => x * x * (3 - 2 * x);
  // prosthetic hand: front part of the palm, then three links per finger. [length, how far it folds in degrees]
  const LINKS = [[30, 34], [31, 74], [23, 74], [21, 52]];
  const mount = el => {
    const fx = [33, 53, 73, 93];
    el.innerHTML = `<button type="button"><svg viewBox="-4 -24 340 200" aria-hidden="true">
        <g class="eh-skin"><g class="eh-wrist"><rect class="eh-o" x="222" y="88" width="52" height="19" rx="9.5" transform="rotate(20 228 97)"/>
        <rect class="eh-o" x="256" y="62" width="76" height="22" rx="11" transform="rotate(5 262 73)"/><rect x="196" y="58" width="76" height="48" rx="18"/></g><path class="eh-limb"/></g>
        <path class="eh-muscle"/><path class="eh-lead"/>${[20, 86, 124].map(() => '<g class="eh-pad"><circle r="10.5"/><circle r="4"/></g>').join('')}
        <text x="2" y="170" data-t="Ground"></text><text x="128" y="170" text-anchor="middle" data-t="Electrodes"></text>
        <circle class="eh-pulse" cx="150" cy="84" r="13"/><circle class="eh-dot" cx="150" cy="84" r="6"/><path class="eh-point" d="M150 78V16"/></svg><span class="eh-tap" data-t="Tap the forearm"></span></button>
      <div class="eh-hand"><p data-t="Prosthetic hand"></p><svg viewBox="14 14 136 184" aria-hidden="true">
        <path class="eh-p" d="M32 130H112L116 142V172Q116 190 98 190H50Q32 190 32 172Z"/><path class="eh-groove" d="M46 138V178M64 138V178M82 138V158L74 170M100 138V150L92 162"/>
        <rect class="eh-p eh-top" x="31" width="82"/>
        ${[1, 2, 3].map(k => fx.map(x => `<g class="eh-l${k}"><rect class="eh-p" x="${x}" width="18"/>${k > 1 ? `<rect class="eh-rubber" x="${x - .6}" width="19.2" height="5" rx="2"/>` : ''}</g>`).join('')).join('')}
        <g class="eh-thumb"><rect class="eh-p" x="98" y="140" width="19" height="34" rx="7"/><g class="eh-tip"><rect class="eh-p" x="98.5" y="112" width="18" height="33" rx="8"/></g></g></svg></div>
      <div class="eh-raw"><p data-t="Muscle signal"></p><canvas aria-hidden="true"></canvas></div>
      <div class="eh-env"><p data-t="Filtered and amplified"></p><canvas aria-hidden="true"></canvas></div>`;
    const q = s => el.querySelector(s), [raw, env] = el.querySelectorAll('canvas'), btn = q('button');
    const limb = q('.eh-limb'), muscle = q('.eh-muscle'), pads = el.querySelectorAll('.eh-pad'), lead = q('.eh-lead'), wrist = q('.eh-wrist');
    const links = [[q('.eh-top')], ...[1, 2, 3].map(k => [...el.querySelectorAll(`.eh-l${k}`)])], thumb = q('.eh-thumb'), tip = q('.eh-tip');
    const R = Array(N).fill(0), V = Array(N).fill(0);
    let effort = 0, level = 0, fold = 0, closed = false, armed = false, t0 = -1e9, used = false, seen = false, run = 0, last = 0;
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
    const hand = () => { // each link folds towards you; a folded link looks shorter, then points back down over the palm
      const e = ease(fold); let y = 128, turn = 16;
      LINKS.forEach(([len, bend], k) => {
        turn += bend * e;
        const to = y - len * Math.cos(turn * Math.PI / 180), top = Math.min(y, to) - (k ? 1 : 0), h = Math.max(Math.abs(y - to), 9) + (k ? 2 : 0);
        links[k].forEach(n => {
          const r = k ? n.firstElementChild : n; r.setAttribute('y', top.toFixed(1)); r.setAttribute('height', h.toFixed(1)); r.setAttribute('rx', k ? 5 : 4);
          if (k > 1) n.lastElementChild.setAttribute('y', (top + h / 2 - 2.5).toFixed(1));
        });
        y = to;
      });
      thumb.setAttribute('transform', `rotate(${(62 - 98 * e).toFixed(1)} 107 170)`); tip.setAttribute('transform', `rotate(${(-12 - 30 * e).toFixed(1)} 107 143)`);
    };
    const paint = (now = performance.now()) => {
      const css = getComputedStyle(el), v = n => css.getPropertyValue(n).trim(); // read live, so palette and dark mode changes show
      plot(raw, R, true, v('--proj')); plot(env, V, false, v('--exp'), v('--text-2')); arm(now); hand();
    };
    const loop = now => {
      if (!run) return;
      const dt = now - last;
      if (dt > 15) { last = now; const on = now - t0 < 420; tick(on); tick(on); fold = clamp(fold + (closed ? 1 : -1) * Math.min(dt, 50) / 1500); paint(now); }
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
