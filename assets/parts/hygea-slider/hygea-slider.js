/* Freeze test slider. Mounts into every <div data-part="hygea-slider"></div>.
   The plot, its temperatures, ice ball sizes and times (0.25 to 25 min, one frame every 0.25 min)
   are the frames of Louis's own isotherm animation. Nothing here is computed or made up. */
(() => {
  const base = new URL('.', document.currentScript.src);
  const tr = s => (window.I18N ? window.I18N.t(s, s) : s);
  // colours of the plot's own temperature legend, so they stay the same in every palette
  const SCALE = ['#f4886b', '#fda274', '#fec88b', '#fee0a0', '#00002f', '#000a47', '#00145f', '#0029a8', '#2450c8', '#4580e6', '#6cb0ff', '#bfe3ff'];
  const LABEL = 'Drag to run the freeze test', CAP = 'Ice ball growth in gelatin, animated from test data with a program I wrote';
  let count = 0;
  const mount = el => {
    const id = `hs-${++count}`;
    el.innerHTML = `<div class="hs-plot"><canvas width="560" height="550" role="img"></canvas></div>
      <div class="hs-side"><p class="hs-time"><output for="${id}"></output> <span data-t="min"></span></p>
      <div class="hs-key" aria-hidden="true"><div>${SCALE.map(c => `<i style="background:${c}"></i>`).join('')}</div><span style="top:0">21 °C</span><span style="top:37.5%">0 °C</span><span style="top:100%">-100 °C</span></div></div>
      <input type="range" id="${id}" min="0" max="99" value="40">`;
    const plot = el.querySelector('canvas'), pen = plot.getContext('2d'), range = el.querySelector('input'), out = el.querySelector('output');
    // 100 frames in five pictures of 5 x 4. Plain pictures instead of a video, so dragging works in every browser
    const sheets = []; let first = null;
    const draw = () => {
      const f = +range.value, want = Math.floor(f / 20);
      if (sheets[want]) pen.drawImage(sheets[want], f % 5 * 560, Math.floor(f % 20 / 5) * 550, 560, 550, 0, 0, 560, 550);
      else if (first) pen.drawImage(first, 0, 0, 560, 550);
    };
    const picture = (name, done) => { const i = new Image(); i.onload = () => { done(i); draw(); }; i.src = new URL(name, base); };
    const seek = () => {
      const min = ((+range.value + 1) / 4).toFixed(2);
      out.textContent = min; range.setAttribute('aria-valuetext', `${min} ${tr('min')}`); range.style.setProperty('--at', `${range.value / .99}%`);
      draw();
    };
    const text = () => { el.querySelectorAll('[data-t]').forEach(n => { n.textContent = tr(n.dataset.t); }); plot.setAttribute('aria-label', tr(CAP)); range.setAttribute('aria-label', tr(LABEL)); seek(); };
    range.addEventListener('input', seek);
    range.addEventListener('keydown', e => e.stopPropagation()); // the gallery also listens for arrow keys
    document.addEventListener('langchange', text); text();
    picture('freeze-start.webp', i => { first = i; });
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      [2, 3, 1, 4, 0].forEach(k => picture(`freeze-${k + 1}.webp`, i => { sheets[k] = i; }));
    }, { rootMargin: '900px' });
    io.observe(el);
  };
  const start = () => document.querySelectorAll('[data-part="hygea-slider"]').forEach(mount);
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
