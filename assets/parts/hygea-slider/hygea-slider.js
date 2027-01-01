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
    el.innerHTML = `<div class="hs-plot"><video poster="${new URL('hygea-freeze-poster.webp', base)}" width="732" height="720" muted playsinline preload="none"></video></div>
      <div class="hs-side"><p class="hs-time"><output for="${id}"></output> <span data-t="min"></span></p>
      <div class="hs-key" aria-hidden="true"><div>${SCALE.map(c => `<i style="background:${c}"></i>`).join('')}</div><span style="top:0">21 °C</span><span style="top:37.5%">0 °C</span><span style="top:100%">-100 °C</span></div></div>
      <input type="range" id="${id}" min="0" max="99" value="40">`;
    const video = el.querySelector('video'), range = el.querySelector('input'), out = el.querySelector('output');
    const time = () => range.value / 8 + .06;
    const seek = () => {
      const min = ((+range.value + 1) / 4).toFixed(2);
      out.textContent = min; range.setAttribute('aria-valuetext', `${min} ${tr('min')}`); range.style.setProperty('--at', `${range.value / .99}%`);
      if (video.readyState && !video.seeking) video.currentTime = time();
    };
    const text = () => { el.querySelectorAll('[data-t]').forEach(n => { n.textContent = tr(n.dataset.t); }); video.setAttribute('aria-label', tr(CAP)); range.setAttribute('aria-label', tr(LABEL)); seek(); };
    video.addEventListener('seeked', () => { if (Math.abs(video.currentTime - time()) > .05) seek(); });
    video.addEventListener('loadeddata', seek);
    range.addEventListener('input', seek);
    range.addEventListener('keydown', e => e.stopPropagation()); // the gallery also listens for arrow keys
    document.addEventListener('langchange', text); text();
    const io = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      const src = new URL('hygea-freeze-scrub.mp4', base).href;
      try { const r = await fetch(src); if (!r.ok) throw 0; video.src = URL.createObjectURL(await r.blob()); } catch { video.src = src; } // whole file first, so dragging never waits
      video.preload = 'auto'; video.load();
    }, { rootMargin: '600px' });
    io.observe(el);
  };
  const start = () => document.querySelectorAll('[data-part="hygea-slider"]').forEach(mount);
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
