// ============================================
// KROOL WORLD - MINIMAL JS
// Clean, purposeful interactions only
// ============================================

// Mark JS as loaded for progressive enhancement
document.body.classList.add('js-loaded');

// Theme Toggle (dark mode default)
const themeToggle = document.getElementById('themeToggle');
const storedTheme = localStorage.getItem('theme');

// Apply stored theme or default to dark
if (storedTheme === 'light') {
    document.body.classList.add('light-mode');
}

if (themeToggle) {
    themeToggle.addEventListener('click', () => {
        document.body.classList.toggle('light-mode');
        const isLight = document.body.classList.contains('light-mode');
        localStorage.setItem('theme', isLight ? 'light' : 'dark');
    });
}

// Mobile Navigation Toggle
const navToggle = document.querySelector('.nav-toggle');
const navLinks = document.querySelector('.nav-links');

function closeMobileMenu() {
    navToggle.classList.remove('active');
    navLinks.classList.remove('active');
    navToggle.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('menu-open');
}

if (navToggle && navLinks) {
    navToggle.addEventListener('click', () => {
        const isOpen = navLinks.classList.toggle('active');
        navToggle.classList.toggle('active');
        navToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        document.body.classList.toggle('menu-open', isOpen);
    });

    // Close mobile menu when clicking a link
    navLinks.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => closeMobileMenu());
    });

    // Close mobile menu with Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && navLinks.classList.contains('active')) {
            closeMobileMenu();
            navToggle.focus();
        }
    });
}

// Navbar scroll effect
const navbar = document.querySelector('.navbar');

if (navbar) {
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });
}

// Scroll animations using Intersection Observer
const observerOptions = {
    root: null,
    rootMargin: '0px',
    threshold: 0.1
};

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
        }
    });
}, observerOptions);

// Observe all animated elements
document.querySelectorAll('.tank, .section-title, .project-card').forEach(el => {
    observer.observe(el);
});

// Active nav link tracking
const sections = document.querySelectorAll('.section[id]');
const navAnchors = document.querySelectorAll('.nav-links a[href^="#"]');

const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            navAnchors.forEach(a => a.classList.remove('active'));
            const active = document.querySelector(`.nav-links a[href="#${entry.target.id}"]`);
            if (active) active.classList.add('active');
        }
    });
}, { rootMargin: '-30% 0px -70% 0px' });

sections.forEach(s => sectionObserver.observe(s));

// CSS scroll-behavior: smooth handles anchor scrolling natively

// Video cards — autoplay when visible, pause when off-screen.
// Respect prefers-reduced-motion: skip autoplay entirely so the static .webp
// poster (set via .project-image background-image) stays put for motion-sensitive users.
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
document.querySelectorAll('.has-video').forEach(card => {
    const video = card.querySelector('.project-video');
    if (!video) return;
    if (prefersReducedMotion) return;

    const TRIM_END = 1;

    video.addEventListener('timeupdate', () => {
        if (video.duration && video.currentTime >= video.duration - TRIM_END) {
            video.currentTime = 0;
        }
    });

    // Only fade the video in over the poster once it's ACTUALLY playing. On mobile
    // (esp. iOS) autoplay is frequently blocked or stalls; setting opacity:1 up front
    // would cover the poster with a black, frame-less video box (the blank-tile bug).
    // Gating on 'playing' keeps the static poster visible whenever the video can't run.
    video.addEventListener('playing', () => card.classList.add('touch-play'));

    const videoObs = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) {
            if (video.preload === 'none') video.preload = 'auto';
            video.play().catch(() => {});
        } else {
            card.classList.remove('touch-play');
            video.pause();
        }
    }, { threshold: 0.4 });

    videoObs.observe(card);
});

// ============================================
// View Toggle - Category / Timeline
// ============================================
(function() {
    const toggle = document.getElementById('view-toggle');
    const timelineSection = document.getElementById('timeline-section');
    const timelineGrid = document.getElementById('timeline-grid');
    if (!toggle || !timelineGrid || !timelineSection) return;

    // ---- Finder: search + kind filter ----
    const $ = id => document.getElementById(id);
    const finder = $('finder'), input = $('finder-input');
    const resultsSection = $('results-section'), resultsGrid = $('results-grid');
    const kindBtns = [...document.querySelectorAll('[data-kind].view-toggle-btn')];
    let query = '', kind = '', shownKey = '';

    // Words, lowercased; "co-op" also yields "coop", "next.js" also "nextjs".
    const words = s => {
        const out = [];
        s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').split(/\s+/).forEach(w => {
            const parts = w.split(/[^a-z0-9#+]+/).filter(Boolean);
            out.push(...parts);
            if (parts.length > 1) out.push(parts.join(''));
        });
        return out;
    };
    // Searched in this order; an earlier field outranks every later one.
    const index = new Map();
    document.querySelectorAll('.project-card').forEach(card => {
        const text = sel => [...card.querySelectorAll(sel)].map(e => e.textContent).join(' ');
        index.set(card, [
            [1000, words(text('h3'))],
            [100, words(text('.project-tags span') + ' ' + card.closest('.section').querySelector('.section-title').textContent)],
            [100, words(card.dataset.keywords || '')],
            [1, words(text('.project-content > p') + ' ' + text('.project-links a, .project-links .btn'))]
        ]);
    });
    // Every word typed must start some word on the card. 0 = no match.
    function score(card) {
        let total = 0;
        for (const q of words(query)) {
            const hit = index.get(card).find(([, ws]) => ws.some(w => w.startsWith(q)));
            if (!hit) return 0;
            total += hit[0];
        }
        return total || 1;
    }
    const isShown = card => (!kind || card.dataset.kind === kind) && score(card) > 0;

    // Snapshot each project card's original parent + order so we can restore.
    const originalHomes = [];
    document.querySelectorAll('.project-card').forEach(card => {
        originalHomes.push({ card, parent: card.parentElement });
    });

    const MONTH_NAMES = ['January','February','March','April','May','June',
                        'July','August','September','October','November','December'];

    // URL wins over localStorage, so a shared link opens on the view it shows:
    // ?view=timeline&order=asc
    const initialParams = new URLSearchParams(window.location.search);
    const urlView = initialParams.get('view');
    const urlOrder = initialParams.get('order');

    let timelineDir = urlOrder === 'asc' || urlOrder === 'desc'
        ? urlOrder
        : (localStorage.getItem('timelineDir') === 'asc' ? 'asc' : 'desc');
    const timelineBtn = toggle.querySelector('[data-view="timeline"]');
    const timelineBtnBaseLabel = timelineBtn.textContent.trim();

    function updateTimelineBtnLabel() {
        const isActive = timelineBtn.classList.contains('active');
        if (!isActive) {
            timelineBtn.textContent = timelineBtnBaseLabel;
            timelineBtn.removeAttribute('title');
            return;
        }
        const arrow = timelineDir === 'desc' ? '↓' : '↑';
        timelineBtn.textContent = `${timelineBtnBaseLabel} ${arrow}`;
        timelineBtn.setAttribute('title',
            timelineDir === 'desc' ? 'Newest first — click again to flip' : 'Oldest first — click again to flip');
    }

    const timelineRuler = document.getElementById('timeline-ruler');
    let rulerObserver = null;

    // Proportional release ruler: the full span of years mapped onto one rail,
    // one tick per release. Dense stretches bunch up; empty stretches stay bare.
    function buildRuler(dated) {
        if (!timelineRuler) return;
        if (rulerObserver) { rulerObserver.disconnect(); rulerObserver = null; }
        timelineRuler.innerHTML = '';

        const times = dated.map(card => new Date(card.dataset.date + 'T00:00:00').getTime());
        const PAD = 1000 * 60 * 60 * 24 * 120; // 4 months of air at each end
        const minT = Math.min(...times) - PAD;
        const maxT = Math.max(...times) + PAD;
        const span = maxT - minT;
        const pos = t => timelineDir === 'desc' ? (maxT - t) / span : (t - minT) / span;

        const firstYear = new Date(minT).getFullYear() + 1;
        const lastYear = new Date(maxT).getFullYear();
        for (let y = firstYear; y <= lastYear; y++) {
            const t = new Date(y, 0, 1).getTime();
            if (t < minT || t > maxT) continue;
            const label = document.createElement('span');
            label.className = 'tl-year' + (y % 2 ? ' tl-year-odd' : '');
            label.style.setProperty('--pos', pos(t).toFixed(4));
            label.textContent = y;
            timelineRuler.appendChild(label);
        }

        const tickFor = new Map();
        dated.forEach((card, i) => {
            const tick = document.createElement('button');
            tick.type = 'button';
            tick.className = 'tl-tick';
            tick.style.setProperty('--pos', pos(times[i]).toFixed(4));
            const [y, m] = card.dataset.date.split('-');
            const name = card.querySelector('h3')?.textContent.trim() || 'Release';
            tick.title = `${name} — ${MONTH_NAMES[parseInt(m, 10) - 1]} ${y}`;
            tick.setAttribute('aria-label', tick.title);
            tick.addEventListener('click', () => {
                card.scrollIntoView({ behavior: 'smooth', block: 'center' });
                card.classList.remove('tl-flash');
                void card.offsetWidth;
                card.classList.add('tl-flash');
            });
            timelineRuler.appendChild(tick);
            tickFor.set(card, tick);
        });

        // Light up ticks for the releases currently in view.
        rulerObserver = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                tickFor.get(entry.target)?.classList.toggle('active', entry.isIntersecting);
            });
        }, { rootMargin: '-15% 0px -15% 0px' });
        dated.forEach(card => rulerObserver.observe(card));
    }

    function buildTimeline() {
        timelineGrid.innerHTML = '';
        const dated = originalHomes
            .filter(({ card }) => card.dataset.date && isShown(card))
            .map(({ card }) => card)
            .sort((a, b) => timelineDir === 'desc'
                ? b.dataset.date.localeCompare(a.dataset.date)
                : a.dataset.date.localeCompare(b.dataset.date));

        let currentYM = '';
        dated.forEach(card => {
            const ym = card.dataset.date.slice(0, 7);
            if (ym !== currentYM) {
                currentYM = ym;
                const [y, m] = ym.split('-');
                const header = document.createElement('h3');
                header.className = 'timeline-divider';
                header.textContent = `${MONTH_NAMES[parseInt(m, 10) - 1]} ${y}`;
                timelineGrid.appendChild(header);
            }
            timelineGrid.appendChild(card);
        });

        if (dated.length) buildRuler(dated);
        else if (timelineRuler) timelineRuler.innerHTML = '';
    }

    function render() {
        const isTimeline = document.body.classList.contains('view-timeline');
        const cards = originalHomes.map(h => h.card).filter(isShown);
        const flat = !isTimeline && !!query;
        if (flat) cards.sort((a, b) => score(b) - score(a)); // stable: ties keep page order
        const key = [isTimeline, flat, timelineDir, ...cards.map(c => originalHomes.findIndex(h => h.card === c))].join();
        if (key !== shownKey) { // leave playing videos alone when nothing changed
            shownKey = key;
            if (isTimeline) buildTimeline();
            else restoreCategory();
            if (flat) cards.forEach(c => resultsGrid.appendChild(c));
            originalHomes.forEach(({ card, parent }) => {
                card.hidden = !cards.includes(card);
                if (!flat && !isTimeline) parent.closest('.section').hidden = !cards.some(c => c.parentElement === parent);
            });
        }
        document.body.classList.toggle('view-results', flat || !cards.length);
        resultsSection.hidden = !(flat || !cards.length);
        $('finder-empty').hidden = cards.length > 0;
        const filtering = !!(query || kind);
        finder.classList.toggle('has-query', !!input.value);
        $('finder-count').textContent = query ? cards.length : '';
        $('finder-status').textContent = filtering ? `${cards.length} project${cards.length === 1 ? '' : 's'}` : '';
        kindBtns.forEach(b => {
            b.classList.toggle('active', b.dataset.kind === kind);
            b.setAttribute('aria-pressed', String(b.dataset.kind === kind));
        });
    }

    // replaceState: typing must not fill the back button with half-words.
    function setFilter(next) {
        if ('query' in next) query = next.query.trim();
        if ('kind' in next) kind = next.kind;
        render();
        const url = new URL(window.location.href);
        query ? url.searchParams.set('q', query) : url.searchParams.delete('q');
        kind ? url.searchParams.set('type', kind) : url.searchParams.delete('type');
        history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    }
    const clearAll = () => { input.value = ''; finder.classList.remove('open'); setFilter({ query: '', kind: '' }); };

    input.addEventListener('input', () => setFilter({ query: input.value }));
    input.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        if (input.value) { input.value = ''; setFilter({ query: '' }); }
        else { finder.classList.remove('open'); input.blur(); }
    });
    input.addEventListener('blur', () => { if (!input.value) finder.classList.remove('open'); });
    finder.addEventListener('submit', e => { e.preventDefault(); input.blur(); }); // drops the phone keyboard
    $('finder-open').addEventListener('click', () => { finder.classList.add('open'); input.focus(); });
    $('finder-clear').addEventListener('mousedown', e => e.preventDefault());
    $('finder-clear').addEventListener('click', () => { input.value = ''; setFilter({ query: '' }); finder.classList.remove('open'); });
    $('finder-reset').addEventListener('click', clearAll);
    kindBtns.forEach(b => b.addEventListener('click', () => setFilter({ kind: kind === b.dataset.kind ? '' : b.dataset.kind })));

    function restoreCategory() {
        originalHomes.forEach(({ card, parent }) => parent.appendChild(card));
        timelineGrid.innerHTML = '';
        if (rulerObserver) { rulerObserver.disconnect(); rulerObserver = null; }
        if (timelineRuler) timelineRuler.innerHTML = '';
    }

    // Keep the address bar in step with the view so it can be copied, bookmarked
    // and stepped through with back/forward.
    function syncUrl(view, { replace = false } = {}) {
        const url = new URL(window.location.href);
        if (view === 'timeline') {
            url.searchParams.set('view', 'timeline');
            url.searchParams.set('order', timelineDir);
        } else {
            url.searchParams.delete('view');
            url.searchParams.delete('order');
        }
        const next = url.pathname + url.search + url.hash;
        if (next === window.location.pathname + window.location.search + window.location.hash) return;
        history[replace ? 'replaceState' : 'pushState']({ view, order: timelineDir }, '', next);
    }

    function setView(view, { url = true, replace = false } = {}) {
        const isTimeline = view === 'timeline';
        if (isTimeline) {
            timelineSection.removeAttribute('hidden');
            document.body.classList.add('view-timeline');
        } else {
            timelineSection.setAttribute('hidden', '');
            document.body.classList.remove('view-timeline');
        }
        toggle.querySelectorAll('.view-toggle-btn').forEach(btn => {
            const active = btn.dataset.view === view;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        render();
        updateTimelineBtnLabel();
        localStorage.setItem('projectView', view);
        if (url) syncUrl(view, { replace });
    }

    toggle.addEventListener('click', (e) => {
        const btn = e.target.closest('.view-toggle-btn');
        if (!btn) return;
        const view = btn.dataset.view;
        const alreadyActive = btn.classList.contains('active');
        if (view === 'timeline' && alreadyActive) {
            timelineDir = timelineDir === 'desc' ? 'asc' : 'desc';
            localStorage.setItem('timelineDir', timelineDir);
            updateTimelineBtnLabel();
            render();
            syncUrl('timeline');
            return;
        }
        setView(view);
    });

    // When in timeline mode, clicking a category nav link should flip the
    // view back to category first, otherwise the anchor jumps to a hidden section.
    const categoryAnchors = ['#phone-games', '#web-games', '#desktop', '#web-tools', '#mods'];
    document.querySelectorAll('.nav-links a[href^="#"], .footer-links a[href^="#"]').forEach(a => {
        a.addEventListener('click', () => {
            if (query || kind) clearAll(); // the target section may be filtered out
            if (document.body.classList.contains('view-timeline') &&
                categoryAnchors.includes(a.getAttribute('href'))) {
                // Replace, not push: the hash navigation that follows adds its own entry.
                setView('category', { replace: true });
            }
        });
    });

    // Back/forward between views.
    window.addEventListener('popstate', () => {
        const params = new URLSearchParams(window.location.search);
        const order = params.get('order');
        const nextDir = order === 'asc' || order === 'desc' ? order : timelineDir;
        const view = params.get('view') === 'timeline' ? 'timeline' : 'category';
        const current = document.body.classList.contains('view-timeline') ? 'timeline' : 'category';
        // Hash-only steps fire popstate too; don't rebuild the DOM for those
        // unless the view or its order actually changed.
        if (view === current && nextDir === timelineDir) return;
        timelineDir = nextDir;
        localStorage.setItem('timelineDir', timelineDir);
        setView(view, { url: false });
    });

    input.value = initialParams.get('q') || '';
    query = input.value.trim();
    if (['game', 'software'].includes(initialParams.get('type'))) kind = initialParams.get('type');
    if (query) finder.classList.add('open');

    const saved = localStorage.getItem('projectView');
    const startView = urlView === 'timeline' ? 'timeline'
        : urlView === 'category' ? 'category'
        : (saved === 'timeline' ? 'timeline' : 'category');
    if (startView === 'timeline') {
        setView('timeline', { replace: true });
    } else if (urlView || urlOrder) {
        // Clean stray/partial params off the address bar without adding history.
        setView('category', { replace: true });
    } else {
        render();
    }
})();

// ============================================
// ASCII Reef - smart download button
// ============================================
(function() {
    const primary = document.getElementById('ascii-reef-primary-download');
    if (!primary) return;

    // Keep primary CTA stable; users choose explicit macOS builds below.
    // Only reset the href - the label (with its inline icon) is authored in the HTML.
    if (primary.dataset.win) {
        primary.href = primary.dataset.win;
    }
})();

// ============================================
// ASCII FISH TANK (with color)
// ============================================
(function() {
    const el = document.getElementById('fishTank');
    if (!el) return;

    // Measure character width to compute columns
    function getWidth() {
        const span = document.createElement('span');
        span.style.cssText = 'font:inherit;visibility:hidden;position:absolute;white-space:pre;';
        span.textContent = 'MMMMMMMMMM';
        el.appendChild(span);
        const cw = span.getBoundingClientRect().width / 10;
        span.remove();
        // Use container width minus the container's horizontal padding
        const style = getComputedStyle(el.parentElement);
        const pad = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
        const pw = el.parentElement.clientWidth - pad;
        return Math.floor(pw / cw) - 1;
    }

    let W, H;
    const SP = ' ';
    const title = ' krool.world ';

    // Color tags for spans
    const C = {
        border: 't-border',
        title:  't-title',
        fish1:  't-fish1',
        fish2:  't-fish2',
        fish3:  't-fish3',
        shark:  't-shark',
        crab:   't-crab',
        jelly:  't-jelly',
        eel:    't-eel',
        weed:   't-weed',
        sand:   't-sand',
        star:   't-star',
        chest:  't-chest',
        bubble: 't-bubble'
    };

    const FISH_COLORS = [C.fish1, C.fish2, C.fish3];

    // Fish shapes
    const FISH_R = ['><>', '><))°>', '>°>', '=>>'];
    const FISH_L = ['<><', '<°((><', '<°<', '<<='];
    const JELLY_A = [' oo', '/||\\'];
    const JELLY_B = [' oo', '\\||/'];
    const SHARK_R = '|\\><))))))>';
    const SHARK_L = '<((((((><|/';

    const creatures = [];
    const bubbles = [];
    const weeds = [];
    const stars = [];
    const chest = { x: 0 };

    function init() {
        creatures.length = 0;
        bubbles.length = 0;
        weeds.length = 0;
        stars.length = 0;

        W = Math.max(30, Math.min(getWidth(), 120));
        H = W < 40 ? 11 : 14;

        const numWeeds = Math.max(3, Math.floor(W / 14));
        for (let i = 0; i < numWeeds; i++) {
            weeds.push({
                x: 3 + Math.floor(Math.random() * (W - 6)),
                height: 2 + Math.floor(Math.random() * 3),
                phase: Math.random() * Math.PI * 2
            });
        }

        const numStars = Math.max(1, Math.floor(W / 25));
        for (let i = 0; i < numStars; i++) {
            stars.push({ x: 5 + Math.floor(Math.random() * (W - 10)) });
        }

        chest.x = Math.floor(W * 0.65);

        const numFish = Math.max(2, Math.floor(W / 18));
        for (let i = 0; i < numFish; i++) spawnFish(true);

        spawnCrab();
        spawnJelly(true);
        if (W >= 50) spawnShark(true);
        if (W >= 35) spawnEel(true);
    }

    function randRow(top, bot) {
        return top + Math.floor(Math.random() * Math.max(1, bot - top));
    }

    function spawnFish(scatter) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        const shapes = dir === 1 ? FISH_R : FISH_L;
        const shape = shapes[Math.floor(Math.random() * shapes.length)];
        creatures.push({
            type: 'fish', shape, dir,
            color: FISH_COLORS[Math.floor(Math.random() * FISH_COLORS.length)],
            x: scatter ? Math.floor(Math.random() * W) : (dir === 1 ? -shape.length : W),
            y: randRow(1, H - 4),
            speed: 0.03 + Math.random() * 0.05
        });
    }

    function spawnCrab() {
        creatures.push({
            type: 'crab',
            x: Math.floor(W * 0.3),
            y: H - 3, dir: 1, speed: 0.02
        });
    }

    function spawnJelly(scatter) {
        creatures.push({
            type: 'jelly',
            x: scatter ? 5 + Math.floor(Math.random() * (W - 10)) : 5 + Math.floor(Math.random() * (W - 10)),
            y: randRow(2, Math.max(3, H - 6)),
            phase: Math.random() * Math.PI * 2,
            drift: (Math.random() - 0.5) * 0.01
        });
    }

    function spawnShark(scatter) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        const shape = dir === 1 ? SHARK_R : SHARK_L;
        creatures.push({
            type: 'shark', shape, dir,
            x: scatter ? Math.floor(Math.random() * (W - shape.length)) : (dir === 1 ? -shape.length : W),
            y: randRow(1, Math.min(3, H - 4)),
            speed: 0.04 + Math.random() * 0.02
        });
    }

    function spawnEel(scatter) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        creatures.push({
            type: 'eel', dir,
            x: scatter ? Math.floor(Math.random() * W) : (dir === 1 ? -12 : W),
            y: randRow(Math.max(1, H - 5), H - 3),
            speed: 0.02 + Math.random() * 0.02,
            phase: Math.random() * Math.PI * 2
        });
    }

    let tick = 0;

    // Grid stores {ch, cls} per cell
    function makeGrid() {
        const grid = [];
        for (let r = 0; r < H; r++) {
            grid[r] = [];
            for (let c = 0; c < W; c++) {
                grid[r][c] = { ch: SP, cls: '' };
            }
        }
        return grid;
    }

    function stamp(grid, row, col, str, cls) {
        for (let i = 0; i < str.length; i++) {
            const c = col + i;
            if (c >= 1 && c < W - 1 && row >= 1 && row < H - 1) {
                grid[row][c] = { ch: str[i], cls: cls };
            }
        }
    }

    function setCell(grid, row, col, ch, cls) {
        if (col >= 1 && col < W - 1 && row >= 1 && row < H - 1) {
            grid[row][col] = { ch, cls };
        }
    }

    // HTML-escape for safety
    const esc = (s) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

    function render() {
        const grid = makeGrid();
        const t = tick * 0.015;

        // Sand
        for (let c = 1; c < W - 1; c++) {
            grid[H - 2][c] = { ch: ['.',',',' ','.',',','_','.'][c % 7], cls: C.sand };
        }

        // Seaweed
        weeds.forEach(w => {
            const sway = Math.sin(t * 2 + w.phase);
            for (let i = 0; i < w.height; i++) {
                const row = H - 3 - i;
                const offset = i > 0 ? Math.round(sway * (i * 0.4)) : 0;
                const col = w.x + offset;
                setCell(grid, row, col, i % 2 === 0 ? ')' : '(', C.weed);
            }
        });

        // Starfish
        stars.forEach(s => {
            setCell(grid, H - 3, s.x, '*', C.star);
        });

        // Treasure chest
        if (chest.x + 4 < W - 1 && chest.x >= 1) {
            stamp(grid, H - 4, chest.x, '____', C.chest);
            stamp(grid, H - 3, chest.x, '|$$|', C.chest);
        }

        // Bubbles
        bubbles.forEach(b => {
            setCell(grid, Math.round(b.y), Math.round(b.x), b.big ? 'O' : 'o', C.bubble);
        });

        // Creatures
        creatures.forEach(c => {
            const cx = Math.round(c.x);

            if (c.type === 'fish') {
                stamp(grid, c.y, cx, c.shape, c.color);
            }

            if (c.type === 'shark') {
                stamp(grid, c.y, cx, c.shape, C.shark);
            }

            if (c.type === 'crab') {
                const frame = Math.floor(tick * 0.03) % 2;
                stamp(grid, c.y, cx, frame === 0 ? 'V(..)V' : 'v(..)v', C.crab);
            }

            if (c.type === 'jelly') {
                const frame = Math.floor(tick * 0.02) % 2;
                const lines = frame === 0 ? JELLY_A : JELLY_B;
                lines.forEach((ln, i) => stamp(grid, Math.round(c.y) + i, cx, ln, C.jelly));
            }

            if (c.type === 'eel') {
                const len = W < 40 ? 6 : 10;
                for (let i = 0; i < len; i++) {
                    const wobble = Math.round(Math.sin(t * 3 + i * 0.8 + c.phase) * 0.6);
                    const col = cx + (c.dir === 1 ? i : -i);
                    const row = c.y + wobble;
                    setCell(grid, row, col, '~', C.eel);
                }
                const headX = c.dir === 1 ? cx + len : cx - len;
                stamp(grid, c.y, headX, c.dir === 1 ? ':>' : '<:', C.eel);
            }
        });

        // Border - top
        for (let c = 0; c < W; c++) {
            grid[0][c] = { ch: c === 0 || c === W - 1 ? '+' : '~', cls: C.border };
        }
        // Title
        const ts = Math.floor((W - title.length) / 2);
        for (let i = 0; i < title.length; i++) {
            if (ts + i >= 0 && ts + i < W) {
                grid[0][ts + i] = { ch: title[i], cls: C.title };
            }
        }
        // Border - bottom
        for (let c = 0; c < W; c++) {
            grid[H - 1][c] = { ch: c === 0 || c === W - 1 ? '+' : '~', cls: C.border };
        }
        // Sides
        for (let r = 1; r < H - 1; r++) {
            grid[r][0] = { ch: '|', cls: C.border };
            grid[r][W - 1] = { ch: '|', cls: C.border };
        }

        // Build HTML — group consecutive same-class cells into spans
        const lines = [];
        for (let r = 0; r < H; r++) {
            let line = '';
            let runCls = null;
            let runChars = '';
            for (let c = 0; c < W; c++) {
                const cell = grid[r][c];
                if (cell.cls === runCls) {
                    runChars += cell.ch;
                } else {
                    if (runChars) {
                        line += runCls ? `<span class="${runCls}">${esc(runChars)}</span>` : esc(runChars);
                    }
                    runCls = cell.cls;
                    runChars = cell.ch;
                }
            }
            if (runChars) {
                line += runCls ? `<span class="${runCls}">${esc(runChars)}</span>` : esc(runChars);
            }
            lines.push(line);
        }

        el.innerHTML = lines.join('\n');
    }

    function step() {
        tick++;

        creatures.forEach(c => {
            if (c.type === 'fish' || c.type === 'shark') {
                c.x += c.speed * c.dir;
            }
            if (c.type === 'crab') {
                c.x += c.speed * c.dir;
                if (c.x <= 2 || c.x >= W - 8) c.dir *= -1;
            }
            if (c.type === 'jelly') {
                c.y += Math.sin(tick * 0.008 + c.phase) * 0.02;
                c.x += c.drift;
                if (c.x <= 2 || c.x >= W - 6) c.drift *= -1;
                if (c.y < 1) c.y = 1;
                if (c.y > H - 5) c.y = H - 5;
            }
            if (c.type === 'eel') {
                c.x += c.speed * c.dir;
            }
        });

        creatures.forEach(c => {
            if ((c.type === 'fish' || c.type === 'shark') && Math.random() < 0.004) {
                const bx = c.dir === 1 ? Math.round(c.x) : Math.round(c.x + (c.shape ? c.shape.length : 3));
                bubbles.push({ x: bx, y: c.y - 1, big: Math.random() > 0.6, drift: (Math.random() - 0.5) * 0.2 });
            }
        });

        if (Math.random() < 0.008) {
            bubbles.push({ x: chest.x + 2, y: H - 5, big: false, drift: (Math.random() - 0.5) * 0.1 });
        }

        for (let i = bubbles.length - 1; i >= 0; i--) {
            const b = bubbles[i];
            b.y -= 0.03 + Math.random() * 0.02;
            b.x += b.drift * 0.05;
            if (b.y < 1) bubbles.splice(i, 1);
        }

        for (let i = creatures.length - 1; i >= 0; i--) {
            const c = creatures[i];
            if (c.type === 'fish') {
                if ((c.dir === 1 && c.x > W + 5) || (c.dir === -1 && c.x < -(c.shape.length + 5))) {
                    creatures.splice(i, 1); spawnFish(false);
                }
            }
            if (c.type === 'shark') {
                if ((c.dir === 1 && c.x > W + 5) || (c.dir === -1 && c.x < -(c.shape.length + 5))) {
                    creatures.splice(i, 1); spawnShark(false);
                }
            }
            if (c.type === 'eel') {
                if ((c.dir === 1 && c.x > W + 15) || (c.dir === -1 && c.x < -15)) {
                    creatures.splice(i, 1); spawnEel(false);
                }
            }
        }
    }

    let visible = true;
    let lastW = 0;

    // Pause rendering when tank scrolls out of view
    const tankVis = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
    }, { threshold: 0 });
    tankVis.observe(el);

    function loop() {
        requestAnimationFrame(loop);
        if (!visible) return;
        step();
        render();
    }

    init();
    lastW = W;

    // Only reinit if width actually changed (ignore mobile address bar resize)
    window.addEventListener('resize', () => {
        const newW = Math.max(30, Math.min(getWidth(), 120));
        if (Math.abs(newW - lastW) > 2) {
            lastW = newW;
            init();
            render();
        }
    });

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        render();
    } else {
        render();
        requestAnimationFrame(loop);
    }
})();

// ============================================
// Project link click tracking (GA4)
// The hub is the funnel — this captures which project a visitor opens,
// INCLUDING native/desktop targets (App Store, Google Play, downloads)
// that can't run their own web analytics. Mark "project_click" as a Key
// event in GA4 Admin to turn these into conversions.
// ============================================
(function() {
    if (typeof window.gtag !== 'function') return;
    document.addEventListener('click', function(e) {
        const a = e.target.closest('.project-card a[href]');
        if (!a) return;
        const card = a.closest('.project-card');
        const heading = card && card.querySelector('h3');
        const name = heading ? heading.textContent.trim() : 'Unknown';
        const label = (a.textContent || '').trim();
        let host = '';
        try { host = new URL(a.href, location.href).hostname; } catch (_) { /* opaque href */ }
        window.gtag('event', 'project_click', {
            project_name: name,
            link_label: label,
            link_url: a.href,
            link_domain: host,
            outbound: host !== '' && host !== location.hostname
        });
    }, { capture: true });
})();
