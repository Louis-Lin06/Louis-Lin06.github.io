/* Freeze test slider. Mounts into every <div data-part="hygea-slider"></div>.
   The plot, its temperatures, ice ball sizes and times (0.25 to 25 min, one frame every 0.25 min)
   are the frames of Louis's own isotherm animation, cropped to the ice ball with its labels enlarged.
   Nothing here is computed or made up. */
(() => {
  const base = new URL('.', document.currentScript.src);
  const tr = s => (window.I18N ? window.I18N.t(s, s) : s);
  // colours of the plot's own temperature legend, so they stay the same in every palette
  const SCALE = ['#f4886b', '#fda274', '#fec88b', '#fee0a0', '#00002f', '#000a47', '#00145f', '#0029a8', '#2450c8', '#4580e6', '#6cb0ff', '#bfe3ff'];
  const LABEL = 'Drag to run the freeze test', CAP = 'Ice ball growth in gelatin, animated from test data with a program I wrote';
  let count = 0;
  const mount = el => {
    const id = `hs-${++count}`;
    el.innerHTML = `<div class="hs-plot" data-zoom><canvas width="1044" height="988" role="img"></canvas></div>
      <div class="hs-side"><p class="hs-time"><output for="${id}"></output> <span data-t="min"></span></p>
      <div class="hs-key" aria-hidden="true"><div>${SCALE.map(c => `<i style="background:${c}"></i>`).join('')}</div><span style="top:0">21 °C</span><span style="top:37.5%">0 °C</span><span style="top:100%">-100 °C</span></div></div>
      <input type="range" id="${id}" min="0" max="99" value="40">`;
    const plot = el.querySelector('canvas'), pen = plot.getContext('2d'), range = el.querySelector('input'), out = el.querySelector('output');
    // One picture per 0.25 min, drawn on a canvas. Plain pictures work in every browser and never wait for a video
    const frames = Array(100).fill(null);
    const draw = () => { // the wanted frame, or the nearest one that has arrived
      for (let d = 0, f = +range.value; d < 100; d++) { const i = frames[f - d] || frames[f + d]; if (i) { pen.drawImage(i, 0, 0); return; } }
    };
    const fetchFrame = k => new Promise(done => { if (frames[k]) return done(); const i = new Image(); i.onload = () => { frames[k] = i; draw(); done(); }; i.onerror = done; i.src = new URL(`frames/${k}.webp`, base); });
    const seek = () => {
      const min = ((+range.value + 1) / 4).toFixed(2);
      out.textContent = min; range.setAttribute('aria-valuetext', `${min} ${tr('min')}`); range.style.setProperty('--at', `${range.value / .99}%`);
      draw();
    };
    const text = () => { el.querySelectorAll('[data-t]').forEach(n => { n.textContent = tr(n.dataset.t); }); plot.setAttribute('aria-label', tr(CAP)); range.setAttribute('aria-label', tr(LABEL)); seek(); };
    range.addEventListener('input', seek);
    range.addEventListener('keydown', e => { if (e.key.startsWith('Arrow')) e.stopPropagation(); }); // the gallery also listens for arrow keys
    document.addEventListener('langchange', text); text();
    fetchFrame(+range.value);
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      // every 10th frame first, then the gaps, so dragging works across the whole test almost at once
      const queue = [...Array(100).keys()].sort((a, b) => (a % 10 > 0) - (b % 10 > 0) || (a % 5 > 0) - (b % 5 > 0) || a - b);
      const next = async () => { while (queue.length) await fetchFrame(queue.shift()); };
      for (let i = 0; i < 6; i++) next();
    }, { rootMargin: '900px' });
    io.observe(el);
  };
  const start = () => document.querySelectorAll('[data-part="hygea-slider"]').forEach(mount);
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
