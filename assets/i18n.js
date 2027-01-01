/* Language switcher: English / 简体中文 / 繁體中文 / Bahasa Indonesia / Deutsch / Español
   First visit: a language picker appears; the choice is remembered (localStorage).
   Translations live in i18n-data.js. The English text in the HTML is the source. */
(() => {
    const DATA = window.I18N_DATA || { text: {}, keyed: {}, titles: {} };
    const LANGS = [
        { code: 'en', short: 'EN', label: 'English', html: 'en' },
        { code: 'es', short: 'ES', label: 'Español', html: 'es' },
        { code: 'zh-Hans', short: '简', label: '简体中文', html: 'zh-Hans' },
        { code: 'zh-Hant', short: '繁', label: '繁體中文', html: 'zh-Hant' },
        { code: 'de', short: 'DE', label: 'Deutsch', html: 'de' },
        { code: 'id', short: 'ID', label: 'Bahasa Indonesia', html: 'id' }
    ];
    const IDX = { 'zh-Hans': 0, 'zh-Hant': 1, 'id': 2, 'de': 3, 'es': 4 };
    const STORE = 'site-language';
    const norm = (s) => s.replace(/\s+/g, ' ').trim();

    /* The visitor's choice is remembered (localStorage) and used on every page. The picker opens
       each time someone arrives at the site (link, bookmark, typed address), but not on a refresh,
       back/forward, or when moving between pages of this site. */
    const read = () => { try { return localStorage.getItem(STORE); } catch { return null; } };
    const write = (v) => { try { localStorage.setItem(STORE, v); } catch { /* private mode */ } };
    const saved = read();
    const hasChoice = LANGS.some(l => l.code === saved);

    const detect = () => (hasChoice ? saved : 'en');

    /* Moving between pages is noted on click, because some browsers and privacy settings hide the referrer */
    const MOVE = 'site-internal-move';
    let movedWithinSite = false;
    try {
        movedWithinSite = Date.now() - Number(sessionStorage.getItem(MOVE) || 0) < 30000;
        sessionStorage.removeItem(MOVE);
    } catch { /* private mode */ }
    document.addEventListener('click', (e) => {
        const a = e.target.closest('a[href]');
        if (!a || a.target === '_blank' || a.hasAttribute('download') || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (a.origin !== location.origin || (a.pathname === location.pathname && a.hash)) return;
        try { sessionStorage.setItem(MOVE, String(Date.now())); } catch { /* private mode */ }
    });

    const isNewArrival = () => {
        if (movedWithinSite) return false;
        let type = 'navigate';
        try { const n = performance.getEntriesByType('navigation')[0]; if (n) type = n.type; } catch { /* old browser */ }
        if (type === 'reload' || type === 'back_forward') return false;
        try { if (document.referrer && new URL(document.referrer).origin === location.origin) return false; } catch { /* bad referrer */ }
        return true;
    };

    // Best match for the browser's language, used to highlight a suggestion in the picker
    const suggest = () => {
        const prefs = navigator.languages || [navigator.language || 'en'];
        for (const p of prefs) {
            const l = (p || '').toLowerCase();
            if (/^zh-(tw|hk|mo|hant)/.test(l)) return 'zh-Hant';
            if (/^zh/.test(l)) return 'zh-Hans';
            if (/^(id|ms)/.test(l)) return 'id';
            if (/^de/.test(l)) return 'de';
            if (/^es/.test(l)) return 'es';
            if (/^en/.test(l)) return 'en';
        }
        return 'en';
    };

    /* Files with a translated version (e.g. the resume): English path -> [Simplified, Traditional, Indonesian, German, Spanish] */
    const FILES = DATA.files || {};

    /* ---------- Collect translatable content once (English originals) ---------- */
    const textNodes = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode(n) {
            const p = n.parentElement;
            if (!p || p.closest('script, style, [data-i18n], .lang-switch')) return NodeFilter.FILTER_REJECT;
            return DATA.text[norm(n.nodeValue)] ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        }
    });
    for (let n; (n = walker.nextNode());) {
        const v = n.nodeValue;
        textNodes.push({ node: n, en: v, key: norm(v), lead: v.match(/^\s*/)[0], trail: v.match(/\s*$/)[0] });
    }
    const keyed = Array.from(document.querySelectorAll('[data-i18n]')).map(el => ({ el, en: el.innerHTML, key: el.dataset.i18n }));
    const titleEn = document.title;

    // Links, embeds and downloads that point at a file with translated versions
    const fileRefs = [];
    Object.keys(FILES).forEach(file => {
        document.querySelectorAll('a[href]').forEach(el => {
            const attr = 'href';
            const v = el.getAttribute(attr);
            if (v && v.indexOf(file) === 0) fileRefs.push({ el, attr, en: v, file });
        });
    });
    const swapFiles = (code) => {
        const i = IDX[code];
        fileRefs.forEach(r => {
            const next = code === 'en' ? r.en : r.en.replace(r.file, FILES[r.file][i]);
            if (r.el.getAttribute(r.attr) !== next) r.el.setAttribute(r.attr, next);
        });
    };

    let current = 'en';

    const t = (key, fallback) => {
        const row = DATA.text[key];
        return current === 'en' || !row ? (fallback !== undefined ? fallback : key) : row[IDX[current]];
    };

    const apply = (code, { save = false } = {}) => {
        if (!LANGS.some(l => l.code === code)) code = 'en';
        current = code;
        const i = IDX[code];
        textNodes.forEach(r => {
            r.node.nodeValue = code === 'en' ? r.en : r.lead + DATA.text[r.key][i] + r.trail;
        });
        keyed.forEach(r => {
            const row = DATA.keyed[r.key];
            r.el.innerHTML = code === 'en' || !row ? r.en : row[i];
        });
        swapFiles(code);
        const tRow = DATA.titles[titleEn];
        document.title = code === 'en' || !tRow ? titleEn : tRow[i];
        document.documentElement.lang = LANGS.find(l => l.code === code).html;
        updateSwitcher();
        if (save) write(code);
        document.dispatchEvent(new CustomEvent('langchange', { detail: { lang: code } }));
    };

    /* ---------- Switcher UI ---------- */
    const globe = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/></svg>';
    const check = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    let wrap, btn, menu;

    const buildSwitcher = () => {
        const host = document.querySelector('.gnav-inner');
        if (!host) return;
        wrap = document.createElement('div');
        wrap.className = 'lang-switch';
        wrap.innerHTML = `
            <button class="lang-btn" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Language · 语言 · 語言 · Bahasa · Sprache · Idioma">${globe}<span class="lang-cur">EN</span></button>
            <div class="lang-menu" role="menu">
                ${LANGS.map(l => `<button type="button" role="menuitemradio" aria-checked="false" data-lang="${l.code}" lang="${l.html}"><span>${l.label}</span>${check}</button>`).join('')}
            </div>`;
        host.appendChild(wrap);
        btn = wrap.querySelector('.lang-btn');
        menu = wrap.querySelector('.lang-menu');

        const setOpen = (open) => {
            wrap.classList.toggle('open', open);
            btn.setAttribute('aria-expanded', open);
        };
        btn.addEventListener('click', (e) => { e.stopPropagation(); setOpen(!wrap.classList.contains('open')); });
        menu.addEventListener('click', (e) => {
            const b = e.target.closest('[data-lang]');
            if (!b) return;
            setOpen(false);
            btn.focus();
            switchTo(b.dataset.lang);
        });
        document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) setOpen(false); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && wrap.classList.contains('open')) { setOpen(false); btn.focus(); } });
    };

    // Fade the page text out, swap the language, fade back in
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root = document.documentElement;
    const switchTo = (code, { saveChoice = true } = {}) => {
        if (code === current) { if (saveChoice) write(code); return; }
        if (reduce) { apply(code, { save: saveChoice }); return; }
        root.classList.add('lang-fading');
        setTimeout(() => {
            apply(code, { save: saveChoice });
            requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('lang-fading')));
        }, 160);
    };

    function updateSwitcher() {
        if (!wrap) return;
        const l = LANGS.find(x => x.code === current);
        wrap.querySelector('.lang-cur').textContent = l.short;
        wrap.querySelectorAll('[data-lang]').forEach(b => {
            const on = b.dataset.lang === current;
            b.classList.toggle('active', on);
            b.setAttribute('aria-checked', on);
        });
    }

    /* ---------- First-visit language picker ---------- */
    const PICK = {
        en: { hi: 'Welcome', sub: 'Choose your language. You can change it anytime from the menu.', tag: 'Suggested', close: 'Continue in English' },
        'zh-Hans': { hi: '欢迎', sub: '请选择语言，之后可随时在菜单中更改。', tag: '推荐' },
        'zh-Hant': { hi: '歡迎', sub: '請選擇語言，之後可隨時在選單中更改。', tag: '推薦' },
        id: { hi: 'Selamat datang', sub: 'Pilih bahasa Anda. Anda dapat mengubahnya kapan saja melalui menu.', tag: 'Disarankan' },
        de: { hi: 'Willkommen', sub: 'Wählen Sie Ihre Sprache. Sie können sie jederzeit im Menü ändern.', tag: 'Empfohlen' },
        es: { hi: 'Te damos la bienvenida', sub: 'Elige tu idioma. Puedes cambiarlo en cualquier momento desde el menú.', tag: 'Recomendado' }
    };
    const EN_NAMES = { en: 'English', 'zh-Hans': 'Simplified Chinese', 'zh-Hant': 'Traditional Chinese', id: 'Indonesian', de: 'German', es: 'Spanish' };

    const showPicker = () => {
        const sug = suggest();   // default is always the visitor's browser language
        const p = PICK[sug] || PICK.en;
        const el = document.createElement('div');
        el.className = 'lang-picker';
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
        el.setAttribute('aria-labelledby', 'langPickerTitle');
        const sub = sug === 'en' ? PICK.en.sub : `${p.sub}<br><span class="lp-sub-en">${PICK.en.sub}</span>`;
        const hello = sug === 'en' ? PICK.en.hi : `${p.hi} · ${PICK.en.hi}`;
        el.innerHTML = `
            <div class="lp-card">
                <button class="lp-close" type="button" aria-label="Close">&times;</button>
                <div class="lp-icon" aria-hidden="true">${globe}</div>
                <h2 class="lp-title" id="langPickerTitle" lang="${LANGS.find(l => l.code === sug).html}">${hello}</h2>
                <p class="lp-sub">${sub}</p>
                <div class="lp-options">
                    ${LANGS.map(l => `<button type="button" class="lp-option${l.code === sug ? ' suggested' : ''}" data-lang="${l.code}">
                        <span class="lp-native" lang="${l.html}">${l.label}</span>
                        <span class="lp-en">${l.code === 'en' ? '' : EN_NAMES[l.code]}</span>
                    </button>`).join('')}
                </div>
            </div>`;
        document.body.appendChild(el);
        root.classList.add('lang-picker-open');
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('open')));

        const focusables = () => Array.from(el.querySelectorAll('button'));
        const close = (code) => {
            write(code);
            if (code !== current) switchTo(code, { saveChoice: false });
            el.classList.remove('open');
            root.classList.remove('lang-picker-open');
            document.removeEventListener('keydown', onKey, true);
            setTimeout(() => el.remove(), 250);
            if (btn) btn.focus({ preventScroll: true });
        };
        const onKey = (e) => {
            if (e.key === 'Escape') { e.preventDefault(); close(sug); return; }
            if (e.key === 'Tab') {   // keep focus inside the dialog
                const f = focusables(); const i = f.indexOf(document.activeElement);
                if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
                else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
            }
        };
        document.addEventListener('keydown', onKey, true);
        el.addEventListener('click', (e) => {
            const o = e.target.closest('.lp-option');
            if (o) return close(o.dataset.lang);
            if (e.target.closest('.lp-close') || e.target === el) close(sug);  // dismissing picks the browser language
        });
        const first = el.querySelector('.lp-option.suggested') || el.querySelector('.lp-option');
        setTimeout(() => first.focus({ preventScroll: true }), 60);
    };

    buildSwitcher();
    const initial = detect();
    if (initial !== 'en') apply(initial); else { current = 'en'; updateSwitcher(); }
    if (isNewArrival()) showPicker();

    // Path of a file (e.g. the resume) in the current language
    const file = (path) => (current === 'en' || !FILES[path] ? path : FILES[path][IDX[current]]);

    window.I18N = { t, apply, file, get lang() { return current; } };
    document.documentElement.classList.remove('lang-loading');
})();
