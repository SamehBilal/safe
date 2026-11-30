/* Shared by every page: language (Arabic first, English second), the lock (questions -> loader -> intro),
   the header with its mega menus, the phone menu, the footer, and helpers the page modules use.

   Each page is a plain HTML file with <body data-page="story"> and one script tag for this file.
   This file loads assets/js/pages/<page>.js and calls its render() once the story is unlocked. */
import { unlock, readVault, open, toB64, fromB64 } from './core.js';
import { sky, dust } from './stardust.js';
import { nightScene } from './scene.js';
import { doodle, doodleDefs } from './doodles.js';
import { initPWA, pwaChrome } from './pwa.js';
import * as radio from './radio.js';
import { lightsHTML } from './lights.js';

const KEY = 'us.key';
const LANG = 'us.lang';
const SEEN_INTRO = 'us.intro';
export const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ small helpers */

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const store = {
	get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
	set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
	del: (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } }
};
export const sleep = (ms) => new Promise((r) => setTimeout(r, REDUCE ? Math.min(ms, 120) : ms));
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const rand = (a, b) => +(a + Math.random() * (b - a)).toFixed(2);
export const qs = (k) => new URLSearchParams(location.search).get(k);

export const App = {
	lang: store.get(LANG) === 'en' ? 'en' : 'ar',
	story: null,
	/** A text from the data: a plain string, or { ar, en }. */
	t(v) {
		if (v == null) return '';
		if (typeof v === 'string' || typeof v === 'number') return String(v);
		return v[App.lang] ?? v.ar ?? v.en ?? '';
	},
	/** UI text: L('عربي', 'English'). */
	L: (ar, en) => (App.lang === 'ar' ? ar : en),
	get arrow() { return App.lang === 'ar' ? '←' : '→'; }
};
export const t = (v) => App.t(v);
export const L = (ar, en) => App.L(ar, en);
/** Who is holding the phone — 'him' or 'her' — as picked on the questions screen or in Settings ('' until then). */
export const who = () => { const v = store.get('us.me'); return v === 'her' ? 'her' : v === 'him' ? 'him' : ''; };
/** UI text spoken to whoever is here, not to the two of us: Y('اكتب', 'اكتبي', 'Write') — to him, to her, English. */
export const Y = (him, her, en) => (App.lang === 'ar' ? (who() === 'her' ? her : him) : en);
export const T = (v) => esc(App.t(v));

/* Dates: stored as YYYY-MM-DD, shown day.month.year like the poster. */
export const parseDate = (iso) => { const [y, m, d] = String(iso).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
export const fmtDate = (iso) => { if (!iso) return ''; const [y, m, d] = String(iso).split('-'); return [d, m, y].filter(Boolean).join('.'); };
export function longDate(iso) {
	return parseDate(iso).toLocaleDateString(App.lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}
export function yearsBetween(a, b = new Date()) {
	let y = b.getFullYear() - a.getFullYear();
	if (b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate())) y--;
	return y;
}
export const daysBetween = (a, b = new Date()) => Math.floor((b - a) / 864e5);
export const num = (n) => new Intl.NumberFormat(App.lang === 'ar' ? 'ar-EG' : 'en').format(n);

/** "3 years" / "٣ سنين", "4 months" / "٤ شهور" — Egyptian Arabic plural rules kept simple. */
export function age(iso, now = new Date()) {
	const b = parseDate(iso);
	let months = (now.getFullYear() - b.getFullYear()) * 12 + now.getMonth() - b.getMonth();
	if (now.getDate() < b.getDate()) months--;
	if (months < 0) return L('لسه جاي', 'on the way');
	if (months < 1) { const d = daysBetween(b, now); return App.lang === 'ar' ? `${num(d)} ${d === 1 ? 'يوم' : d === 2 ? 'يومين' : d <= 10 ? 'أيام' : 'يوم'}` : `${d} day${d === 1 ? '' : 's'}`; }
	if (months < 24) return App.lang === 'ar' ? (months === 1 ? 'شهر' : months === 2 ? 'شهرين' : `${num(months)} ${months <= 10 ? 'شهور' : 'شهر'}`) : `${months} month${months === 1 ? '' : 's'}`;
	const y = Math.floor(months / 12);
	return App.lang === 'ar' ? (y === 2 ? 'سنتين' : `${num(y)} ${y <= 10 ? 'سنين' : 'سنة'}`) : `${y} years`;
}
export function yearsAgo(iso) {
	const y = yearsBetween(parseDate(iso));
	if (y <= 0) return '';
	return App.lang === 'ar' ? `من ${y === 1 ? 'سنة' : y === 2 ? 'سنتين' : num(y) + (y <= 10 ? ' سنين' : ' سنة')}` : `${y} year${y === 1 ? '' : 's'} ago`;
}
/** Days from today to the next time this month/day comes round (0 = today). */
export function daysUntil(iso, from = new Date()) {
	const d = parseDate(iso);
	const t0 = new Date(from.getFullYear(), from.getMonth(), from.getDate());
	let n = new Date(t0.getFullYear(), d.getMonth(), d.getDate());
	if (n < t0) n = new Date(t0.getFullYear() + 1, d.getMonth(), d.getDate());
	return Math.round((n - t0) / 864e5);
}

/** Our days that come round every year — each of our birthdays, our wedding anniversary, the day we met —
    nearest first, with how many days to go and which one it will be. */
export function occasions(s, from = new Date()) {
	const list = [];
	const turning = (iso) => yearsBetween(parseDate(iso), from) + (daysUntil(iso, from) === 0 ? 0 : 1);
	for (const m of s.family?.members || []) {
		if (!m.born) continue;
		const days = daysUntil(m.born, from);
		const n = turning(m.born);
		const name = t(m.name);
		list.push({ kind: 'birthday', id: m.id, member: m, emoji: 'cake', date: m.born, days, years: n,
			title: L(`عيد ميلاد ${name}`, `${name}'s birthday`),
			sub: (() => { const yrs = n === 1 ? 'سنة' : n === 2 ? 'سنتين' : `${num(n)} ${n <= 10 ? 'سنين' : 'سنة'}`; // Arabic follows whether it's him or her: هيكمل / هتكمل, بقى عنده / بقت عندها
			const she = !!m.female;
			return days === 0 ? L(`${name} ${she ? 'بقت عندها' : 'بقى عنده'} ${yrs} ♥`, `${name} turns ${n} today ♥`) : L(`${name} ${she ? 'هتكمل' : 'هيكمل'} ${yrs}`, `${name} turns ${n}`); })() });
	}
	if (s.married) {
		const n = turning(s.married);
		list.push({ kind: 'anniversary', emoji: 'ring', date: s.married, days: daysUntil(s.married, from), years: n,
			title: L('عيد جوازنا', 'Our anniversary'), sub: L(`${n === 1 ? 'سنة' : n === 2 ? 'سنتين' : `${num(n)} ${n <= 10 ? 'سنين' : 'سنة'}`} جواز ♥`, `${n} year${n === 1 ? '' : 's'} married ♥`) });
	}
	if (s.met) {
		const n = turning(s.met);
		list.push({ kind: 'met', emoji: 'chat', date: s.met, days: daysUntil(s.met, from), years: n,
			title: L('يوم أول سلام', 'The day we met'), sub: L(`${num(n)} سنة من أول رسالة`, `${n} years since the first message`) });
	}
	return list.sort((a, b) => a.days - b.days);
}

export function isToday(iso) {
	const d = parseDate(iso), n = new Date();
	return d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
}

/* ------------------------------------------------------------------ media (encrypted photos) */

const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg' };
const media = new Map();
let masterKey;
/** The unlocked master key (CryptoKey), for live.js. */
export const getKey = () => masterKey;
export const mimeOf = (ref) => MIME[(String(ref).match(/\.(\w+)$/) || [])[1]?.toLowerCase()] || 'application/octet-stream';
export const isVideo = (ref) => /^video\//.test(mimeOf(ref));

/* where a sealed file lives: photos and videos here (content/m), songs on our songs site (tools/songs.mjs) */
const SONGS_URL = 'https://samehbilal.github.io/safe-songs/';
export function binURL(ref) {
	const m = /^(media|song):([a-f0-9]+)\.\w+$/.exec(ref || '');
	if (!m) return '';
	return m[1] === 'song' ? `${App.story?.$songs || SONGS_URL}m/${m[2]}.bin` : `content/m/${m[2]}.bin`;
}

export function mediaURL(ref) {
	if (!ref) return Promise.reject(new Error('none'));
	if (/^https?:\/\//.test(ref)) return Promise.resolve(ref);
	const url = binURL(ref);
	if (!url) return Promise.reject(new Error('not built: ' + ref));
	if (!media.has(ref)) {
		media.set(ref, fetch(url)
			.then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
			.then((buf) => open(masterKey, buf))
			.then((bytes) => URL.createObjectURL(new Blob([bytes], { type: mimeOf(ref) }))));
	}
	return media.get(ref);
}

/* links out of the site (a full video kept in Google Drive, say): story.json "links": [{ href, ar, en }] */
export const linksOut = (o) => (o?.links || []).filter((l) => String(l.href || '').startsWith('https://')).map((l) => `<a class="btn btn--coral reveal" href="${esc(l.href)}" target="_blank" rel="noopener noreferrer" style="margin:8px 0 18px">▶ ${esc(L(l.ar, l.en))}</a>`).join(' ');

/** Markup for a photo/video, filled in by hydrate(). `box` marks the element to remove if it fails. */
export function img(ref, alt = '', cls = '') {
	if (!ref) return '';
	return isVideo(ref)
		? `<video class="${cls}" data-m="${esc(ref)}" playsinline muted loop controls preload="metadata"></video>`
		: `<img class="${cls}" data-m="${esc(ref)}" alt="${esc(alt)}" decoding="async">`;
}

/* When a page is first drawn (lazy = true), its photos are fetched and decrypted only as they come near the screen
   (a screen and a half ahead), so a page with hundreds of them opens as fast as one with three. A page asking for
   photos itself (a slide it's about to show, say) gets them straight away, and so do ones marked data-eager. */
const fill = (el) => {
	if (el.dataset.done) return;
	el.dataset.done = '1';
	mediaURL(el.dataset.m)
		.then((url) => { el.src = url; })
		.catch(() => { (el.closest('[data-media-box]') || el).remove(); });
};
const nearby = 'IntersectionObserver' in window
	? new IntersectionObserver((entries) => {
		for (const e of entries) if (e.isIntersecting) { nearby.unobserve(e.target); fill(e.target); }
	}, { rootMargin: '150% 100% 150% 100%' })
	: null;
export function hydrate(root = document, lazy = false) {
	for (const el of $$('[data-m]', root)) {
		if (el.dataset.done) continue;
		if (el.dataset.watch) { if (!lazy) { nearby.unobserve(el); fill(el); } continue; }
		if (!lazy || !nearby || 'eager' in el.dataset) fill(el);
		else { el.dataset.watch = '1'; nearby.observe(el); }
	}
}

/** Every photo the story refers to (for the "first photo of …" covers). */
/** one of a thing's photos, at random (its cover among them): for the widgets that change each time their menu opens */
export const anyPhoto = (o) => { const all = [...new Set([o?.cover, o?.photo, ...(o?.photos || []).map((p) => (typeof p === 'string' ? p : p?.photo))].filter(Boolean))]; return all.length ? all[Math.floor(Math.random() * all.length)] : ''; };
export const firstPhoto = (o) => o?.cover || o?.photo || (o?.photos || []).map((p) => (typeof p === 'string' ? p : p.photo))[0] || '';

/* ------------------------------------------------------------------ language */

function applyLang() {
	const html = document.documentElement;
	html.lang = App.lang;
	html.dir = App.lang === 'ar' ? 'rtl' : 'ltr';
}

function setLang(l) {
	App.lang = l;
	store.set(LANG, l);
	applyLang();
	if (App.story) {
		renderChrome();
		renderPage();
		radio.redraw();
	} else if (gateRedraw) {
		gateRedraw();
	}
}

/* ------------------------------------------------------------------ boot */

let page;
let vault;
let gate;
let gateRedraw;

async function boot() {
	applyLang();
	doodleDefs();
	floatHearts();
	initPWA();
	const id = document.body.dataset.page || 'home';
	const pageP = import(`./pages/${id}.js`).then((m) => m.default).catch(() => import('./pages/home.js').then((m) => m.default));
	try {
		[vault, gate, page] = await Promise.all([getJSON('content/vault.json'), getJSON('content/gate.json'), pageP]);
	} catch {
		return fatal(Y('مش قادر أحمّل الموقع — اتأكد من النت وجرّب تاني ♥', 'مش قادر أحمّل الموقع — اتأكدي من النت وجرّبي تاني ♥', 'Couldn’t load — check your connection and try again ♥'));
	}
	const saved = store.get(KEY);
	if (saved) {
		try {
			const res = await readVault(vault, fromB64(saved));
			return enter(res, { intro: qs('intro') !== null, loader: false });
		} catch {
			store.del(KEY); // rebuilt with a new key, or storage got mangled
		}
	}
	runGate();
}

async function getJSON(url) {
	const r = await fetch(url, { cache: 'no-cache' });
	if (!r.ok) throw new Error(url + ' ' + r.status);
	return r.json();
}

function stage(html, cls) {
	let el = $('#stage');
	if (!el) {
		el = document.createElement('section');
		el.id = 'stage';
		document.body.prepend(el);
	}
	el.className = 'stage ' + cls;
	el.innerHTML = html;
	el.hidden = false;
	document.body.classList.add('is-locked');
	return el;
}

async function leaveStage() {
	const el = $('#stage');
	if (!el) return;
	el.classList.add('is-leaving');
	await sleep(480);
	el.remove();
	document.body.classList.remove('is-locked');
}

function fatal(msg) {
	stage(`<div class="gate__card"><h1 class="gate__title">${L('أوبس', 'Oops')}</h1><p>${esc(msg)}</p><button class="btn" onclick="location.reload()">${Y('جرّب تاني', 'جرّبي تاني', 'Try again')}</button></div>`, 'gate');
}

const THEME = 'us.theme';
const isDark = () => document.documentElement.dataset.theme === 'dark';
const themeBtn = () => `<button class="icon-btn theme-toggle" type="button" aria-pressed="${isDark()}" aria-label="${L('الوضع الليلي', 'Dark mode')}" title="${L('ليلي / نهاري', 'Dark / light')}"><span aria-hidden="true">${doodle(isDark() ? 'sun' : 'moon', 20)}</span></button>`;
function toggleTheme() {
	const next = isDark() ? 'light' : 'dark';
	document.documentElement.dataset.theme = next;
	store.set(THEME, next);
	for (const b of $$('.theme-toggle')) { b.setAttribute('aria-pressed', String(next === 'dark')); b.firstElementChild.innerHTML = doodle(next === 'dark' ? 'sun' : 'moon', 20); }
}
const langBtn = () => `<button class="lang-toggle" type="button" lang="${App.lang === 'ar' ? 'en' : 'ar'}" aria-label="${App.lang === 'ar' ? 'English' : 'عربي'}"><span class="lang-long">${App.lang === 'ar' ? 'English' : 'عربي'}</span><span class="lang-short" aria-hidden="true">${App.lang === 'ar' ? 'EN' : 'ع'}</span></button>`;

/* ------------------------------------------------------------------ 1. the gate */

function runGate() {
	const qsList = gate.questions;
	const answers = qsList.map(() => '');
	let i = 0;
	let wrong = false;

	/* the gate's own lines, spoken to whoever picked themselves above the questions (to both until then) */
	const say = (both, him, her, en) => (who() ? Y(him, her, en) : L(both, en));
	const draw = (animate) => {
		const q = qsList[i];
		const last = i === qsList.length - 1;
		const me = who();
		const el = stage(`
			<div class="stage__lang">${themeBtn()}${langBtn()}</div>
			<form class="gate__card" id="gate-form" autocomplete="off" novalidate>
				<svg class="gate__lock" viewBox="0 0 64 72" aria-hidden="true">
					<path class="gate__shackle" d="M18 32V22a14 14 0 0 1 28 0v10" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
					<path class="gate__body" d="M32 70C14 58 4 48 4 38a12 12 0 0 1 22-7l6 6 6-6a12 12 0 0 1 22 7c0 10-10 20-28 32Z"/>
					<g fill="#fff"><circle cx="24" cy="44" r="2.6"/><circle cx="32" cy="44" r="2.6"/><circle cx="40" cy="44" r="2.6"/></g>
				</svg>
				<h1 class="gate__title">${say('أهلًا بيكم', 'أهلًا بيك', 'أهلًا بيكي', 'Welcome home')}</h1>
				<p class="gate__intro">${say('المكان ده بتاعنا إحنا بس. جاوبوا وادخلوا.', 'المكان ده بتاعنا إحنا بس. جاوب وادخل.', 'المكان ده بتاعنا إحنا بس. جاوبي وادخلي.', 'This place is only ours. Answer and come in.')}</p>
				<div class="gate__who" role="radiogroup" aria-label="${L('مين معانا؟', 'Who’s here?')}">
					<span class="gate__who-q">${L('مين معانا؟', 'Who’s here?')}</span>
					<button type="button" class="chip${me === 'him' ? ' is-on' : ''}" role="radio" data-me="him" aria-checked="${me === 'him'}">${doodle('groom', 26)}<span>${L('أنا العريس', 'I’m the groom')}</span></button>
					<button type="button" class="chip${me === 'her' ? ' is-on' : ''}" role="radio" data-me="her" aria-checked="${me === 'her'}">${doodle('princess', 26)}<span>${L('أنا العروسة', 'I’m the bride')}</span></button>
				</div>
				<ol class="gate__steps" aria-hidden="true">${qsList.map((_, n) => `<li class="${n < i ? 'is-done' : n === i ? 'is-now' : ''}"></li>`).join('')}</ol>
				<div class="gate__ask ${animate ? 'swap' : ''}">
					<label class="gate__q" for="gate-input">${T(q.q)}</label>
					<input class="gate__input" id="gate-input" type="text" dir="auto" autocapitalize="off" autocorrect="off" spellcheck="false"
						inputmode="${q.type === 'number' ? 'numeric' : 'text'}" enterkeyhint="${last ? 'go' : 'next'}" placeholder="${esc(t(q.placeholder))}" value="${esc(answers[i])}">
					${q.hint ? `<button type="button" class="link" id="gate-hint-btn">${say('محتاجين تلميح؟', 'محتاج تلميح؟', 'محتاجة تلميح؟', 'Need a hint?')}</button><p class="gate__hint" id="gate-hint" hidden>${T(q.hint)}</p>` : ''}
				</div>
				<p class="gate__msg" id="gate-msg" role="alert">${wrong ? say('في إجابة مش مظبوطة… جربوا تاني ♥', 'في إجابة مش مظبوطة… جرّب تاني ♥', 'في إجابة مش مظبوطة… جرّبي تاني ♥', 'Not quite — try again ♥') : ''}</p>
				<div class="gate__actions">
					${i > 0 ? `<button type="button" class="btn btn--ghost" id="gate-back">${L('رجوع', 'Back')}</button>` : ''}
					<button type="submit" class="btn" id="gate-next">${last ? say('افتحوا ♥', 'افتح ♥', 'افتحي ♥', 'Unlock ♥') : L('التالي', 'Next')}</button>
				</div>
			</form>`, 'gate');
		wire(el);
	};
	gateRedraw = () => { answers[i] = $('#gate-input')?.value ?? answers[i]; draw(false); };

	const shake = (el) => { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); navigator.vibrate?.(120); };

	function wire(el) {
		const form = $('#gate-form', el);
		const input = $('#gate-input', el);
		$('.lang-toggle', el).onclick = () => setLang(App.lang === 'ar' ? 'en' : 'ar');
		$('.theme-toggle', el).onclick = toggleTheme;
		// who's here: remembered as this phone's owner (the same as Settings → whose phone), and the gate re-speaks to them
		for (const b of $$('[data-me]', el)) b.onclick = () => { store.set('us.me', b.dataset.me); gateRedraw(); $('#gate-input')?.focus({ preventScroll: true }); };
		$('#gate-hint-btn', el)?.addEventListener('click', (e) => { $('#gate-hint', el).hidden = false; e.currentTarget.hidden = true; });
		$('#gate-back', el)?.addEventListener('click', () => { answers[i] = input.value; i--; wrong = false; draw(true); });
		input.oninput = () => { $('#gate-msg', el).textContent = ''; };
		input.focus({ preventScroll: true });

		form.onsubmit = async (e) => {
			e.preventDefault();
			const v = input.value.trim();
			if (!v) return shake(input);
			answers[i] = v;
			if (!who()) { $('#gate-msg', el).textContent = L('الأول: مين معانا؟ ♥', 'First — who’s here? ♥'); return shake($('.gate__who', el)); }
			if (i < qsList.length - 1) { i++; wrong = false; draw(true); return; }
			const next = $('#gate-next', el);
			next.disabled = true;
			next.textContent = L('ثانية واحدة…', 'Checking…');
			let raw = null;
			try { raw = await unlock(vault, answers); } catch { /* treated as wrong */ }
			if (!raw) { i = 0; wrong = true; draw(false); shake($('#gate-form')); return; }
			store.set(KEY, toB64(raw));
			gateRedraw = null;
			next.textContent = Y('أهلًا بيك في بيتنا ♥', 'أهلًا بيكي في بيتنا ♥', 'Welcome home ♥');
			$$('.gate__steps li', el).forEach((li) => (li.className = 'is-done'));
			el.classList.add('is-open');
			navigator.vibrate?.([60, 80, 60]);
			const res = await readVault(vault, raw);
			await sleep(2000);
			enter(res, { intro: true, loader: true });
		};
	}

	draw(false);
}

/* ------------------------------------------------------------------ 2. loader, 3. intro */

async function enter({ key, story }, { intro, loader }) {
	masterKey = key;
	App.story = story;

	if (loader) {
		const label = L('ثواني… وحكايتنا تبدأ', 'A few seconds… and our story begins');
		// our anchor, filling up from the bottom as the pictures arrive: one shape (ring, shank, stock, arms, flukes) used three
		// times — grown a little in blue for the outline, in blush underneath, and as the mask the coral wave rises inside
		const el = stage(`
			<svg class="loader__heart loader__anchor" viewBox="-10 -8 120 116" aria-hidden="true">
				<defs>
					<g id="anchor" transform="rotate(-10 50 52)" stroke-linecap="round" stroke-linejoin="round">
						<circle cx="50" cy="13" r="8.5" fill="none" stroke-width="7"/>
						<path d="M50 22V90" stroke-width="10"/>
						<path d="M28 34H72" stroke-width="7"/>
						<circle cx="26" cy="34" r="6.5"/><circle cx="74" cy="34" r="6.5"/>
						<path d="M17 62Q22 88 50 92Q78 88 83 62" fill="none" stroke-width="10"/>
						<path d="M7 68L15 47L28 64Z" stroke-width="3"/><path d="M93 68L85 47L72 64Z" stroke-width="3"/>
					</g>
					<mask id="anchor-mask" maskUnits="userSpaceOnUse" x="-10" y="-8" width="120" height="116"><use href="#anchor" fill="#fff" stroke="#fff"/></mask>
					<filter id="anchor-line" x="-10%" y="-10%" width="120%" height="120%"><feMorphology operator="dilate" radius="2.6"/></filter>
				</defs>
				<use href="#anchor" fill="#0E6990" stroke="#0E6990" filter="url(#anchor-line)"/>
				<use href="#anchor" fill="#fde3e0" stroke="#fde3e0"/>
				<g mask="url(#anchor-mask)"><g id="loader-fill"><path class="loader__wave" d="M-100 104 Q-75 98 -50 104 T0 104 T50 104 T100 104 T150 104 T200 104 V220 H-100Z" fill="#F2726F"/></g></g>
			</svg>
			<p class="loader__text">${App.lang === 'ar' ? esc(label) : [...label].map((c, n) => `<span style="--i:${n};--r:${(n % 2 ? 1 : -1) * 8}deg">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('')}</p>
			<p class="loader__pct" id="loader-pct">0%</p>`, 'loader');
		const fill = $('#loader-fill', el);
		const pct = $('#loader-pct', el);
		const set = (p) => { fill.style.transform = `translateY(${-p * 110}px)`; pct.textContent = Math.round(p * 100) + '%'; };
		set(0);
		const images = (story.$media || []).filter((r) => /^image\//.test(mimeOf(r)));
		let done = 0;
		const started = performance.now();
		const queue = [...images];
		await Promise.all(Array.from({ length: Math.min(4, queue.length) }, async () => {
			while (queue.length) {
				try { await mediaURL(queue.shift()); } catch { /* shown as missing later */ }
				set((++done / Math.max(images.length, 1)) * 0.95);
			}
		}));
		set(1);
		await sleep(Math.max(0, 1500 - (performance.now() - started)));
		await leaveStage();
	}

	const night = intro && story.intro?.length;
	if (night) await runIntro(story);
	store.set(SEEN_INTRO, '1');
	// straight after the intro (or the loader) the site lands instead of just appearing: see land()
	const dusk = (night || loader) && !REDUCE ? landDusk(night) : null;
	await leaveStage();
	if (night || loader) document.body.classList.add('just-in');
	renderChrome();
	await renderPage();
	if (dusk) land(dusk);
	if (qs('intro') !== null) history.replaceState(null, '', location.pathname + location.hash);
	wireLinks();
}
/* The landing. A layer the colour of what we're leaving (the intro's night sky, or the paper after the loader) waits
   under the fading stage; once the page is drawn beneath it, it opens in a widening circle from the middle while the
   home builds itself up (CSS under body.just-in: the title comes into focus, the ribbon unrolls, the names slide in to
   the heart, the occasion drops in, the header slides down), and the heart in the ribbon sends out a little burst. */
function landDusk(night) {
	const d = document.createElement('div');
	d.className = 'dusk' + (night ? '' : ' dusk--day');
	d.setAttribute('aria-hidden', 'true');
	document.body.append(d);
	return d;
}
function land(dusk) {
	requestAnimationFrame(() => dusk.classList.add('go'));
	dusk.addEventListener('animationend', () => dusk.remove(), { once: true });
	setTimeout(() => dusk.remove(), 2500);
	const heart = $('.hero .ribbon .heart');
	if (heart) setTimeout(() => {
		const b = heart.getBoundingClientRect();
		const burst = document.createElement('div');
		burst.className = 'burst';
		burst.setAttribute('aria-hidden', 'true');
		burst.style.cssText = `left:${b.left + b.width / 2}px;top:${b.top + b.height / 2}px`;
		burst.innerHTML = Array.from({ length: 14 }, (_, k) => {
			const a = (k / 14) * Math.PI * 2 + rand(-0.2, 0.2), r = rand(60, 130);
			return `<i style="--x:${(Math.cos(a) * r).toFixed(0)}px;--y:${(Math.sin(a) * r).toFixed(0)}px;--s:${rand(0.6, 1.3)};--d:${rand(0, 0.15)}s">${k % 3 ? '♥' : '✦'}</i>`;
		}).join('');
		document.body.append(burst);
		setTimeout(() => burst.remove(), 1600);
	}, 1650);
	// only this once: a language switch or the next page shouldn't play it again
	setTimeout(() => document.body.classList.remove('just-in'), 3600);
}

/* A heart made of stars, in the colour of the intro's star dust: dots along the outline and scattered inside,
   each twinkling on its own. Points inside satisfy (x² + y² − 1)³ − x²y³ ≤ 0, the classic heart curve. */
function starHeart() {
	const pts = [];
	for (let k = 0; k < 34; k++) {
		const a = (k / 34) * Math.PI * 2;
		pts.push([16 * Math.sin(a) ** 3, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]);
	}
	for (let tries = 0; pts.length < 90 && tries < 4000; tries++) {
		const x = Math.random() * 2.4 - 1.2, y = Math.random() * 2.6 - 1.4;
		if ((x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0) pts.push([x * 14, -y * 14 + 1]);
	}
	return `<svg viewBox="-19 -19 38 36" aria-hidden="true">${pts.map(([x, y], k) =>
		`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(k < 34 ? 0.95 : 0.4 + Math.random() * 0.7).toFixed(2)}" style="--d:${(Math.random() * 2.4).toFixed(2)}s"/>`).join('')}</svg>`;
}

async function runIntro(story) {
	let skipped = false;
	let onSkip;
	const skipP = new Promise((r) => (onSkip = r));
	const pause = (ms) => Promise.race([sleep(ms), skipP]);
	/* a starry night over a hill where the four of us sit; each sentence is spelt out in golden dust,
	   which then scatters and re-forms into the next (after codepen.io/CCG/pen/aZpVVv) */
	const P = (cx, cy, rx, ry, rot, seed) => `<path d="${pebble(cx, cy, rx, ry, rot, seed)}"/>`;
	const el = stage(`
		<canvas class="intro__sky" aria-hidden="true"></canvas>
		${nightScene(`<g transform="translate(800 249) scale(.6) translate(-323 -349)">${P(238, 296, 39, 53, -8, 3)}${P(255, 213, 22, 25, 12, 5)}${P(318, 298, 34, 49, 4, 11)}${P(301, 232, 21, 21, 0, 13)}${P(380, 310, 26, 31, 6, 17)}${P(357, 266, 15, 15, 0, 19)}${P(432, 322, 16, 21, 4, 23)}${P(429, 292, 11, 11, 0, 29)}</g>`)}
		<button class="intro__skip link" type="button">${L('تخطي ←', 'Skip →')}</button>
		<canvas class="intro__dust" aria-hidden="true"></canvas>
		<p class="intro__lines" aria-live="polite"></p>
		<div class="intro__end"></div>`, 'intro');
	$('.intro__skip', el).onclick = () => { skipped = true; onSkip(); };
	const lines = $('.intro__lines', el);
	sky($('.intro__sky', el));
	const sand = REDUCE ? null : dust($('.intro__dust', el), { font: getComputedStyle(document.documentElement).getPropertyValue('--f-script').trim() || 'serif' });
	if (sand) lines.classList.add('sr-only');

	for (const line of story.intro) {
		if (skipped) break;
		const text = t(line);
		lines.textContent = text;
		if (sand) await sand.show(text);
		await pause(Math.min(4600, 2200 + text.length * 45));
	}
	if (sand) { sand.scatter(); await pause(900); sand.stop(); }
	lines.textContent = '';

	// "Our Love Story" — unless today is one of our days, then that
	const today = occasions(story).find((o) => o.days === 0);
	const words = (today ? today.title : L('حكاية حبنا', 'Our Love Story')).split(' ');
	const [first, ...rest] = words;
	$('.intro__dust', el).remove();
	$('.intro__skip', el).remove();
	$('.intro__end', el).innerHTML = `
		<div class="intro__final">
			<div class="names"><span class="n1">${T(story.him)}</span><span class="heart heart--stars" aria-label="♥">${starHeart()}</span><span class="n2">${T(story.her)}</span></div>
			<h1 class="pop"><span>${esc(first)}</span>${rest.length ? `<span class="pop__word"><span>${esc(rest.join(' '))}</span></span>` : ''}</h1>
			<p class="sub">${today ? esc(today.sub) : T(story.closing)}</p>
		</div>`;
	// no button: once the names and the title have had their moment (their animations end near 3.4s), the site
	// opens by itself; a tap anywhere goes in sooner
	await new Promise((r) => {
		setTimeout(r, skipped ? 3500 : 5500);
		el.addEventListener('click', r, { once: true });
	});
}

/* ------------------------------------------------------------------ pages, menus */

/* Every page of the site, in the order of the phone menu and the footer. */
export const PAGES = [
	{ href: 'index.html', id: 'home', ic: 'home', ar: 'الرئيسية', en: 'Home' },
	{ href: 'story.html', id: 'story', ic: 'book', ar: 'حكايتنا', en: 'Our story', dar: 'كل تاريخ عملنا إحنا', den: 'Every date that made us', group: 'story' },
	{ href: 'chapters.html', id: 'chapters', ic: 'ring', ar: 'أيام فارقة', en: 'Big days', dar: 'الخطوبة، كتب الكتاب، الفرح', den: 'Engagement, wedding and more', group: 'story' },
	{ href: 'ourfirsts.html', id: 'ourfirsts', ic: 'heart', ar: 'أول مرة لينا', en: 'Our firsts', dar: 'أول مقابلة، أول «بحبك»، أول رحلة', den: 'First meeting, first “I love you”, first trip', group: 'story' },
	{ href: 'beforeus.html', id: 'beforeus', ic: 'route', ar: 'قبل ما نتقابل', en: 'Before us', dar: 'حياتنا الاتنين جنب بعض لحد ٢٠٠٩', den: 'Our two lives side by side until 2009', group: 'story' },
	{ href: 'journal.html', id: 'journal', ic: 'pen', ar: 'دفترنا', en: 'Our journal', dar: 'بنكتب حكايتنا سوا، يوم بيوم', den: 'We write our story together, day by day', group: 'story' },
	{ href: 'anniversaries.html', id: 'anniversaries', ic: 'ring', ar: 'عيد جوازنا', en: 'Our anniversaries', dar: 'رحلة كل سنة على الخريطة، وكل سنة جواز عملنا فيها إيه', den: 'A trip every year on the map, and how we marked each one', group: 'story' },
	{ href: 'atlas.html', id: 'atlas', ic: 'pin', ar: 'أطلسنا', en: 'Our atlas', dar: 'كل مدينة رحناها، وكل مكان فيها بصوره', den: 'Every city we’ve been to, and every place in it with its photos', group: 'story' },
	{ href: 'years.html', id: 'years', ic: 'calendar', ar: 'سنة بسنة', en: 'Year by year', dar: 'حكايتنا سنة ورا سنة: أرقامها وأماكنها وصورها', den: 'Our story one year at a time', group: 'story' },
	{ href: 'journeys.html', id: 'journeys', ic: 'map', ar: 'رحلاتنا', en: 'Our trips', dar: 'كل رحلة طريق على الخريطة، محطة ورا محطة', den: 'Every trip a road on the map, stop by stop', group: 'story' },
	{ href: 'minute.html', id: 'minute', ic: 'film', ar: 'الحكاية في دقيقة', en: 'Our story in a minute', dar: 'كل ذكرى بصورة، ورا بعض', den: 'Every memory, one photo after another', group: 'story' },
	{ href: 'gallery.html', id: 'gallery', ic: 'image', ar: 'ألبوم الصور', en: 'Photo album', dar: 'إحنا بالصور، سنة بسنة', den: 'Us in pictures, year by year', group: 'memories' },
	{ href: 'onthisday.html', id: 'onthisday', ic: 'calendar', ar: 'سنة من الذكريات', en: 'A year of memories', dar: 'كل يوم في السنة وحصل فيه إيه', den: 'Every date and what it held', group: 'memories' },
	{ href: 'notes.html', id: 'notes', ic: 'note', ar: 'رسايل حب', en: 'Love notes', dar: 'كلام كتبناه لبعض', den: 'Little things we wrote', group: 'memories' },
	{ href: 'letters.html', id: 'letters', ic: 'mail', ar: 'جوابات', en: 'Letters', dar: 'جوابات لبعض، مستنية تتفتح', den: 'Letters for you — open them', group: 'memories' },
	{ href: 'chats.html', id: 'chats', ic: 'chat', ar: 'محادثاتنا', en: 'Our chats', dar: 'أحلى رسايلنا باسكرينشوت', den: 'Our best messages, screenshotted', group: 'memories' },
	{ href: 'posts.html', id: 'posts', ic: 'phone', ar: 'بوستاتنا', en: 'Our posts', dar: 'اللي كتبناه لبعض على السوشيال ميديا', den: 'What we posted about each other', group: 'memories' },
	{ href: 'guestbook.html', id: 'guestbook', ic: 'mail', ar: 'دفتر المعازيم', en: 'Wedding guestbook', dar: 'اللي كتبه حبايبنا يوم فرحنا', den: 'What our loved ones wrote for our wedding', group: 'memories' },
	{ href: 'tickets.html', id: 'tickets', ic: 'film', ar: 'تذاكر وفواتير', en: 'Tickets & receipts', dar: 'كشكول كل تذكرة وفاتورة احتفظنا بيها', den: 'A scrapbook of every ticket we kept', group: 'memories' },
	{ href: 'remember.html', id: 'remember', ic: 'dice', ar: 'فاكر؟', en: 'Do you remember?', dar: 'لعبة من صورنا وحكايتنا: مين فاكر أكتر؟', den: 'A game made of our photos: who remembers more?', group: 'memories' },
	{ href: 'numbers.html', id: 'numbers', ic: 'chart', ar: 'إحنا بالأرقام', en: 'Us in numbers', dar: 'كل يوم وكل سنة، متعدّين واحد واحد', den: 'Every day and every year, counted', group: 'memories' },
	{ href: 'draw.html', id: 'draw', ic: 'dice', ar: 'قرعة الليلة', en: 'Tonight’s draw', dar: 'لبس، خروجة، دليفري، فيلم، لعبة، وأكتر', den: 'Outfit, dinner, delivery, a film, a game, and more', group: 'nights' },
	{ href: 'movies.html', id: 'movies', ic: 'film', ar: 'اتفرجنا على إيه', en: 'What we’ve watched', dar: 'أفلامنا ومسلسلاتنا بالأرقام', den: 'Our films and series, in numbers', group: 'nights' },
	{ href: 'music.html', id: 'music', ic: 'music', ar: 'أغانينا', en: 'Our songs', dar: 'الأغاني اللي بتفكرنا ببعض', den: 'The songs that remind us of each other', group: 'nights' },
	{ href: 'food.html', id: 'food', ic: 'food', ar: 'أكلنا', en: 'Our food', dar: 'مطاعمنا والمنيو بتاع كل واحد، واللي بنطبخه في البيت', den: 'Our restaurants and their menus, and what we cook at home', group: 'nights' },
	{ href: 'books.html', id: 'books', ic: 'book', ar: 'كتبنا', en: 'Our books', dar: 'اللي بنقراه، واللي خلصناه', den: 'What we’re reading, and what we’ve finished', group: 'nights' },
	{ href: 'games.html', id: 'games', ic: 'dice', ar: 'ألعابنا', en: 'Our games', dar: 'كوتشينة ودومينو… ومين بيكسب', den: 'Cards, dominoes… who’s winning', group: 'nights' },
	{ href: 'offline.html', id: 'offline', ic: 'moon', ar: 'سهرة من غير موبايل', en: 'Offline nights', dar: 'كروت أسئلة، والموبايلات في السلة', den: 'Question cards, phones in the basket', group: 'nights' },
	{ href: 'adventures.html', id: 'adventures', ic: 'star', ar: 'أحلامنا ومغامراتنا', en: 'Our bucket list', dar: 'حاجات نفسنا نعملها سوا، في مصر وبرّاها', den: 'Things we want to do together, in Egypt and beyond', group: 'nights' },
	{ href: 'wishes.html', id: 'wishes', ic: 'star', ar: 'برطمان الأمنيات', en: 'Wish jar', dar: 'أمنياتنا في أمان هنا', den: 'Our wishes, kept safe', group: 'nights' },
	{ href: 'secret.html', id: 'secret', ic: 'heart', ar: 'أوضتنا', en: 'Our room', dar: 'لينا إحنا الاتنين بس — بالرقم السري', den: 'Just for the two of us — behind a PIN', group: 'nights' },
	{ href: 'firsts.html', id: 'firsts', ic: 'steps', ar: 'أول مرة', en: 'Firsts', dar: 'أول خطوة، أول كلمة', den: 'First step, first word', group: 'kids' },
	{ href: 'growth.html', id: 'growth', ic: 'chart', ar: 'طول الولاد', en: 'Growth chart', dar: 'الطول والوزن', den: 'Height and weight', group: 'kids' },
	{ href: 'sayings.html', id: 'sayings', ic: 'chat', ar: 'كلام الولاد', en: 'What the boys said', dar: 'قاموس كلامهم', den: 'Their own dictionary', group: 'kids' },
	{ href: 'favorites.html', id: 'favorites', ic: 'star', ar: 'بيحب إيه دلوقتي', en: 'What they love now', dar: 'بيحبوا إيه في كل سن', den: 'What they love at each age', group: 'kids' },
	{ href: 'drawings.html', id: 'drawings', ic: 'image', ar: 'رسوماتنا', en: 'Our drawings', dar: 'كل رسمة رسمناها', den: 'Every drawing we made', group: 'kids' },
	{ href: 'school.html', id: 'school', ic: 'cap', ar: 'مدرستهم', en: 'Their school', dar: 'المدرسة والمدرسين والامتحانات والدرجات', den: 'School, teachers, exams and grades', group: 'kids' },
	{ href: 'clubs.html', id: 'clubs', ic: 'medal', ar: 'نشاطاتهم', en: 'Their activities', dar: 'التمرين والكورسات، والميداليات', den: 'Sports, courses, and the medals', group: 'kids' },
	{ href: 'health.html', id: 'health', ic: 'note', ar: 'دفتر صحتنا', en: 'Our health book', dar: 'تطعيمات ودكاترة وأدوية', den: 'Jabs, doctors and medicines', group: 'kids' },
	{ href: 'yearly.html', id: 'yearly', ic: 'image', ar: 'صورة كل سنة', en: 'A photo every year', dar: 'نفس الصورة، سنة ورا سنة', den: 'The same photo, year after year', group: 'kids' },
	{ href: 'capsule.html', id: 'capsule', ic: 'hourglass', ar: 'كبسولة زمنية للولاد', en: 'The boys’ time capsule', dar: 'جوابات بتستنى لحد ما يكبروا', den: 'Letters waiting for them to grow up', group: 'kids' },
	{ href: 'routine.html', id: 'routine', ic: 'hourglass', ar: 'روتيننا', en: 'Our routine', dar: 'يوم العيلة، وروتين كل واحد', den: 'The family’s day, and each one’s', group: 'home' },
	{ href: 'chores.html', id: 'chores', ic: 'chores', ar: 'مين بيعمل إيه', en: 'Who does what', dar: 'شغل البيت بالدور', den: 'House jobs in turns', group: 'home' },
	{ href: 'meals.html', id: 'meals', ic: 'food', ar: 'منيو الأسبوع', en: 'The week’s menu', dar: 'هناكل إيه كل يوم، ومين بيطبخ', den: 'What we eat each day, and who cooks', group: 'home' },
	{ href: 'shopping.html', id: 'shopping', ic: 'food', ar: 'طلبات البيت', en: 'Shopping list', dar: 'اللي ناقص في البيت', den: 'What the house needs', group: 'home' },
	{ href: 'expenses.html', id: 'expenses', ic: 'chart', ar: 'مصاريف الشهر', en: 'Monthly expenses', dar: 'الثابت والمتغير، دفعنا إيه وفاضل إيه', den: 'Fixed and variable — paid and left', group: 'home' },
	{ href: 'debts.html', id: 'debts', ic: 'coins', ar: 'ديوننا', en: 'Our debts', dar: 'اللي علينا واللي لينا، قسط بقسط', den: 'What we owe and are owed, payment by payment', group: 'home' },
	{ href: 'fixes.html', id: 'fixes', ic: 'gear', ar: 'تصليحات البيت', en: 'House fixes', dar: 'اللي محتاج يتصلح أو يتعمل', den: 'What needs fixing or doing', group: 'home' },
	{ href: 'warranty.html', id: 'warranty', ic: 'plug', ar: 'أجهزة البيت', en: 'Home appliances', dar: 'كل جهاز، وضمانه لحد إمتى', den: 'Every appliance, and its warranty', group: 'home' },
	{ href: 'papers.html', id: 'papers', ic: 'folder', ar: 'ورقنا المهم', en: 'Our papers', dar: 'الباسبور والرخص… وإمتى بتخلص', den: 'Passports, licences… and when they expire', group: 'home' },
	{ href: 'goals.html', id: 'goals', ic: 'flag', ar: 'أهدافنا', en: 'Our goals', dar: 'اللي نفسنا فيه، ونشطبه', den: 'What we want, crossed out', group: 'home' },
	{ href: 'family.html', id: 'family', ic: 'family', ar: 'عيلتنا', en: 'Our family', dar: 'جريدتنا وشجرة العيلة', den: 'Our paper and family tree', group: 'people' },
	{ href: 'people.html', id: 'people', ic: 'family', ar: 'ناسنا', en: 'Our people', dar: 'القرايب والصحاب والجيران، وكل يوم حد نسأل عليه', den: 'Relatives, friends, neighbours — one to reach each day', group: 'people' },
	{ href: 'calendar.html', id: 'calendar', ic: 'calendar', ar: 'تقويمنا', en: 'Our calendar', dar: 'كل مناسباتنا في سنة واحدة', den: 'All our occasions in one year', group: 'people' },
	{ href: 'birthday.html', id: 'birthday', ic: 'cake', ar: 'أعياد الميلاد', en: 'Birthdays', dar: 'عيد ميلاد كل واحد فينا', den: 'Every one of our birthdays', group: 'people' },
	{ href: 'ramadan.html', id: 'ramadan', ic: 'moon', ar: 'رمضان والعيد', en: 'Ramadan & Eid', dar: 'العد التنازلي، وعاداتنا، والعيدية', den: 'Countdowns, our traditions, and the Eid money', group: 'people' },
	{ href: 'gifts.html', id: 'gifts', ic: 'gift', ar: 'هدايانا', en: 'Our gifts', dar: 'كل هدية، ومين جابها — واللي نفسنا فيه', den: 'Every gift, who gave it — and what we’d love', group: 'people' },
	{ href: 'hosting.html', id: 'hosting', ic: 'home', ar: 'عزايمنا', en: 'Hosting & visits', dar: 'مين جالنا، ورحنا لمين', den: 'Who came over, and who we visited', group: 'people' },
	{ href: 'duties.html', id: 'duties', ic: 'hands', ar: 'واجباتنا', en: 'Our duties', dar: 'أفراح ومواليد وعزا وزيارات لازم نروحها', den: 'Weddings, newborns, condolences, visits', group: 'people' },
	{ href: 'nokta.html', id: 'nokta', ic: 'coins', ar: 'النقطة', en: 'The nokta', dar: 'مين نقّطنا وردّيناها', den: 'Who gave, and what we gave back', group: 'people' },
	{ href: 'distances.html', id: 'distances', ic: 'route', ar: 'المسافات', en: 'Miles apart', dar: 'إحنا الأربعة بعاد قد إيه', den: 'How far apart we are', group: 'people' },
	{ href: 'search.html', id: 'search', ic: 'search', ar: 'دوّر', en: 'Search', dar: 'دوّر في كل حاجة كتبناها', den: 'Look through everything we’ve written', group: 'app' },
	{ href: 'widgets.html', id: 'widgets', ic: 'star', ar: 'ويدجتس القوايم', en: 'Menu widgets', dar: 'اختار إيه اللي يظهر في كل قايمة، بأي مقاس، ومية فكرة لويدجتس جديدة', den: 'Choose what each menu shows, in any size, and a hundred new widget ideas', group: 'app' },
	{ href: 'settings.html', id: 'settings', ic: 'gear', ar: 'الإعدادات', en: 'Settings', dar: 'مين ماسك الموبايل، وإزاي الجديد يتبعت', den: 'Whose phone, and sharing what’s new', group: 'app' }
];

/* What a night can be drawn for (draw.html?k=…). */
export const DRAW_KINDS = [
	{ id: 'nightin', emoji: 'house', color: '#c2185b', ar: 'سهرة في البيت', en: 'A night in', dar: 'نعمل إيه سوا في البيت الليلة؟', den: 'What shall we do together at home tonight?', sketch: { ar: 'رسمة السهرة', en: 'Sketch the night' } },
	{ id: 'dining', emoji: 'dinner', color: '#e39b2d', ar: 'خروجة عشا', en: 'Dining out', dar: 'نتعشى برا فين؟', den: 'Where shall we eat out?', sketch: { ar: 'رسمة المكان', en: 'Sketch the place' } },
	{ id: 'delivery', emoji: 'scooter', color: '#5a9e6f', ar: 'دليفري', en: 'Delivery night', dar: 'نطلب إيه النهارده؟', den: 'What shall we order in?', sketch: { ar: 'رسمة الأكلة', en: 'Sketch the meal' } },
	{ id: 'movie', emoji: 'clapper', color: '#0e6990', ar: 'سهرة فيلم', en: 'Movie night', dar: 'هنتفرج على إيه؟', den: 'What are we watching?', sketch: { ar: 'رسمة بوستر الفيلم', en: 'Sketch the poster' } },
	{ id: 'game', emoji: 'dice', color: '#8e5bd1', ar: 'سهرة ألعاب', en: 'Game night', dar: 'هنلعب إيه الليلة؟', den: 'What are we playing tonight?', sketch: { ar: 'رسمة الماتش', en: 'Sketch the game' } },
	{ id: 'sweet', emoji: 'cake', color: '#f2726f', ar: 'حاجة حلوة', en: 'Something sweet', dar: 'نحلّي بإيه؟', den: 'What’s for dessert?', sketch: { ar: 'رسمة الحلو', en: 'Sketch the dessert' } },
	{ id: 'outing', emoji: 'walk', color: '#13789f', ar: 'خروجة يوم إجازة', en: 'A day out', dar: 'نروح فين يوم الإجازة؟', den: 'Where to on our day off?', sketch: { ar: 'رسمة المكان', en: 'Sketch the place' } },
	{ id: 'kids', emoji: 'family', color: '#5a9e6f', ar: 'نشاط مع الولاد', en: 'With the boys', dar: 'نعمل إيه مع فهد وعبد الرحمن؟', den: 'What shall we do with Fahd and Abdulrahman?', sketch: { ar: 'رسمة النشاط', en: 'Sketch it' } }
];
/* pages that are one page per item, and which menu they belong to */
const DETAIL_OF = { moment: 'story', chapter: 'chapters', member: 'family', trip: 'anniversaries', journey: 'journeys' };

const ICONS = {
	home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
	book: '<path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5z"/><path d="M12 6v13.5"/>',
	ring: '<circle cx="12" cy="14" r="6"/><path d="m9.5 8-2-3h9l-2 3"/>',
	coins: '<ellipse cx="12" cy="7" rx="7" ry="2.5"/><path d="M5 7v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V7M5 11v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-4M5 15v2.5C5 18.9 8.1 20 12 20s7-1.1 7-2.5V15"/>',
	pin: '<path d="M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.8" r="2.3"/>',
	image: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5"/>',
	note: '<path d="M5 4h14v12l-4 4H5z"/><path d="M15 20v-4h4M8 9h8M8 12.5h5"/>',
	mail: '<rect x="3.5" y="6" width="17" height="12" rx="1.5"/><path d="m4 7 8 6 8-6"/>',
	family: '<circle cx="8" cy="7" r="2.5"/><circle cx="16" cy="7" r="2.5"/><circle cx="12" cy="13" r="1.8"/><path d="M3.5 20v-3.5A4 4 0 0 1 7.5 12.5h1M20.5 20v-3.5a4 4 0 0 0-4-4h-1M9 20v-1.5a3 3 0 0 1 6 0V20"/>',
	cake: '<path d="M4 20h16v-7H4zM4 15.5c2 1.5 4 1.5 6 0s4-1.5 6 0 3 1 4 0"/><path d="M8 13V10M12 13V10M16 13V10"/><path d="M8 7.5c.6-.6.6-1.4 0-2.5-.6 1.1-.6 1.9 0 2.5ZM12 7.5c.6-.6.6-1.4 0-2.5-.6 1.1-.6 1.9 0 2.5ZM16 7.5c.6-.6.6-1.4 0-2.5-.6 1.1-.6 1.9 0 2.5Z"/>',
	chat: '<path d="M4 5h16v11h-9l-5 4v-4H4Z"/><path d="M10.3 9.2a1.8 1.8 0 1 1 2.5 1.7c-.5.2-.8.6-.8 1.1M12 13.8h.01"/>',
	chores: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9ZM8.5 11l1.5 1.5 3-3M8.5 16.5l1.5 1.5 3-3M15 11.5h1M15 17h1"/>',
	calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/><path d="M8 13.5h2M14 13.5h2M8 17h2"/>',
	moon: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z"/><path d="m17 4 .5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5Z"/>',
	gift: '<rect x="4" y="9.5" width="16" height="11" rx="1"/><path d="M3 9.5h18M12 9.5v11M12 9.5c-2-4.5-6.5-4.5-6.5-2S9.5 9.5 12 9.5Zm0 0c2-4.5 6.5-4.5 6.5-2S14.5 9.5 12 9.5Z"/>',
	hourglass: '<path d="M6.5 3.5h11M6.5 20.5h11M7.5 3.5c0 5 9 6 9 8.5s-9 3.5-9 8.5M16.5 3.5c0 5-9 6-9 8.5s9 3.5 9 8.5"/>',
	steps: '<path d="M8 4.5c1.6 0 2.5 1.8 2.5 4s-1 4-2.5 4-2.5-1.8-2.5-4 .9-4 2.5-4ZM16 9.5c1.6 0 2.5 1.8 2.5 4s-1 4-2.5 4-2.5-1.8-2.5-4 .9-4 2.5-4Z"/><path d="M7 15.5h2.5v2.5c0 .8-.6 1.5-1.3 1.5S7 18.8 7 18ZM15 20.5h2.5"/>',
	chart: '<path d="M4 20.5h16"/><path d="M6.5 20.5v-6h3v6M10.5 20.5V9h3v11.5M14.5 20.5v-8.5h3v8.5"/><path d="M5 9.5 9 6l3.5 2L19 3.5"/>',
	star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
	map: '<path d="M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5-5.5 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
	film: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M3.5 9h17M3.5 15h17M8 5v4M12 5v4M16 5v4M8 15v4M12 15v4M16 15v4"/>',
	pen: '<path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5z"/><path d="M13.5 7l3 3M4 20h6"/>',
	music: '<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/><path d="M9 9l11-2"/>',
	dice: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="8.5" cy="8.5" r="1.1" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.1" fill="currentColor"/><circle cx="12" cy="12" r="1.1" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1.1" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1.1" fill="currentColor"/>',
	gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
	heart: '<path d="M12 20C6 16 3.5 12.7 3.5 9.5A4.5 4.5 0 0 1 12 7.2a4.5 4.5 0 0 1 8.5 2.3C20.5 12.7 18 16 12 20Z"/>',
	city: '<path d="M3.5 20.5h17M5 20.5V10l4-2v12.5M9 20.5V5l6 2.5v13M15 20.5V11l4 1.5v8"/><path d="M11.5 10h1M11.5 13h1M11.5 16h1"/>',
	route: '<circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M8 17.2c4-1.5 2.5-5 6-6.5s3-2.2 3-3"/>',
	flag: '<path d="M5.5 21V4M5.5 4.5h11l-2.5 4 2.5 4h-11"/>',
	food: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10"/><path d="M17 21V3c-2 1.5-3 4-3 7 0 2 1 3 3 3"/>',
	phone: '<rect x="6.5" y="3" width="11" height="18" rx="2.5"/><path d="M10.5 18h3"/><path d="M12 13.2c-2-1.3-3-2.4-3-3.6a1.5 1.5 0 0 1 3-.4 1.5 1.5 0 0 1 3 .4c0 1.2-1 2.3-3 3.6Z"/>',
	search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5.5 5.5"/><path d="M8 9.2a2.6 2.6 0 0 1 2.4-1.6"/>',
	cap: '<path d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5v4.5c3 2.2 8 2.2 11 0v-4.5M21 9.5v5"/>',
	medal: '<path d="M8 3.5h3l1.5 5M16 3.5h-3l-1 3"/><circle cx="12" cy="14.5" r="5.5"/><path d="m12 12 .9 1.8 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z"/>',
	plug: '<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M5 9h14"/><circle cx="12" cy="14.5" r="3"/><path d="M8 6.2h1M11 6.2h1"/>',
	folder: '<path d="M3.5 7.5V18a1.5 1.5 0 0 0 1.5 1.5h14a1.5 1.5 0 0 0 1.5-1.5V9.5A1.5 1.5 0 0 0 19 8h-7l-2-2.5H5A1.5 1.5 0 0 0 3.5 7z"/><path d="M8 13h8M8 16h5"/>',
	hands: '<path d="M3 12.5 7 8.5l3 1 2.5-2 3 .5 4.5 4.5"/><path d="m8 15 2 2c.8.8 2 .8 2.8 0l3.7-3.7M3 12.5l4 4M20 12.5l-3.2 3.2"/><path d="m10.5 13.5 2 2"/>',
	baby: '<circle cx="12" cy="11" r="6.5"/><circle cx="9.8" cy="10.5" r=".8"/><circle cx="14.2" cy="10.5" r=".8"/><path d="M10 13.6c1.2 1 2.8 1 4 0M12 4.5c1-1 2.2-.8 2.6 0"/>'
};
export const icon = (k, size = 18) => `<span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[k] || ICONS.heart}</svg></span>`;

const currentFile = () => location.pathname.split('/').pop() || 'index.html';
const pageId = () => document.body.dataset.page || 'home';
const groupOf = (id) => PAGES.find((p) => p.id === (DETAIL_OF[id] || id))?.group || '';

/* The six chapters of the site, ten pages each: in the header, the phone menu, the footer and the eyebrows. */
export const GROUPS = [
	{ id: 'story', ar: 'حكايتنا', en: 'Our story', nav: ['حكايتنا', 'Story'], ic: 'book', tab: '#fcc5c9', c: '#d9534f', say: ['من أول رسالة لحد النهارده، يوم بيوم', 'From the first message to today, day by day'] },
	{ id: 'memories', ar: 'ذكرياتنا', en: 'Memories', nav: ['ذكرياتنا', 'Memories'], ic: 'image', tab: '#e3ec9c', c: '#6f8f1f', say: ['صورنا ورسايلنا وجواباتنا وكل حاجة احتفظنا بيها', 'Our photos, notes, letters and keepsakes'] },
	{ id: 'nights', ar: 'ليالينا', en: 'Our nights', nav: ['ليالينا', 'Nights'], ic: 'moon', tab: '#fde49a', c: '#c98a00', say: ['نسهر على إيه، نتفرج على إيه، ونسمع إيه', 'What to do, watch and play tonight'] },
	{ id: 'kids', ar: 'ولادنا', en: 'Our kids', nav: ['ولادنا', 'Kids'], ic: 'baby', tab: '#bfe0ef', c: '#0e6990', say: ['أول مرة، الطول، الكلام، المدرسة والتمرين', 'Firsts, growth, sayings, school and sports'] },
	{ id: 'home', ar: 'بيتنا', en: 'Our home', nav: ['بيتنا', 'Home'], ic: 'home', tab: '#cfe8d3', c: '#3f8a57', say: ['يوم البيت، الأكل، الطلبات، الفلوس والورق', 'The day, meals, shopping, money and papers'] },
	{ id: 'people', ar: 'عيلتنا وناسنا', en: 'Family & people', nav: ['عيلتنا', 'Family'], ic: 'family', tab: '#e2d3f5', c: '#7b4fc4', say: ['العيلة والقرايب والصحاب، ومناسباتنا كلها', 'Family, relatives, friends, and every occasion'] }
];


/* عيلتنا: the family wall — bunting in our colours across the top, the two of us as big polaroids with a heart between,
   the boys as small ones under us, each with his name on a paper tag, and how long we've been a family */
function familyFrame(s, here) {
	const all = s.family?.members || [], big = all.filter((m) => !m.kid).slice(0, 2), small = all.filter((m) => m.kid).slice(0, 3);
	const wed = s.married ? parseDate(s.married) : null;
	const pola = (m, k, cls) => `<span class="wg-fam__p ${cls}" style="--c:${esc(m.color || '#7b4fc4')};--k:${k}"><span class="wg-fam__ph"${m.photo ? ' data-media-box' : ''}>${m.photo ? img(m.photo, '', 'wg-fill') : doodle(m.emoji || 'heart', cls === 'is-big' ? 40 : 30)}</span><small>${T(m.name)}</small></span>`;
	const flags = (all.length ? all : [{ color: '#7b4fc4' }]).map((m) => m.color || '#7b4fc4');
	return `<a class="wg-fam" href="family.html"${here === 'family.html' ? ' aria-current="page"' : ''}>
		<span class="wg-fam__bunting" aria-hidden="true">${Array.from({ length: 9 }, (_, k) => `<i style="--c:${esc(flags[k % flags.length])};--k:${k}"></i>`).join('')}</span>
		<span class="wg-fam__wall">
			<span class="wg-fam__row">${big.map((m, k) => pola(m, k, 'is-big')).join(`<i class="wg-fam__heart" aria-hidden="true">${doodle('heart', 22)}</i>`)}</span>
			<span class="wg-fam__row is-kids">${small.map((m, k) => pola(m, k + 2, 'is-small')).join('')}</span>
		</span>
		<span class="wg-fam__foot">
			<b>${L('عيلتنا', 'Our family')}</b>
			<small>${wed ? L(`عيلة من ${num(yearsBetween(wed))} سنين · ${num(all.length)} أفراد`, `a family for ${yearsBetween(wed)} years · ${all.length} of us`) : L('شجرة العيلتين', 'The family tree')}</small>
			<span class="wg-fam__go">${Y('افتح الشجرة', 'افتحي الشجرة', 'Open the tree')} ${App.arrow}</span>
		</span>
	</a>`;
}

/* ---------- the menus' widgets: each chapter's side of the mega menu is a board of four by three cells, and every
   widget takes a size on it — small (1×1), wide (2×1), tall (1×2), big (2×2), a strip (4×1) or a board (4×2).
   Which widgets each menu shows, in what order, is chosen on widgets.html and kept on this phone; until then each
   menu shows the widgets it always had. `idea` is the number of the idea on widgets.html it came from. ---------- */
export const WG_SIZES = { s: [1, 1, 'صغيرة', 'Small'], w: [2, 1, 'عريضة', 'Wide'], t: [1, 2, 'طويلة', 'Tall'], b: [2, 2, 'كبيرة', 'Big'], strip: [4, 1, 'شريط', 'Strip'], board: [4, 2, 'لوحة', 'Board'] };
export const WG_CELLS = 12;
export const WG_DEFAULT = { story: ['days', 'band'], memories: ['album', 'note', 'numbers', 'guest', 'ourfirsts', 'film'], nights: ['kinds', 'sky'], kids: ['figs', 'tape'], home: ['house', 'needs'], people: ['cal', 'occyear', 'tags'] };
const WG_KEY = 'us.widgets';
const cells = (w) => WG_SIZES[w.size][0] * WG_SIZES[w.size][1];
export function wgLayout(g) {
	try {
		const v = JSON.parse(store.get(WG_KEY) || '{}')[g];
		if (Array.isArray(v)) return v.filter((id, i) => WIDGETS.some((w) => w.id === id && w.g === g) && v.indexOf(id) === i);
	} catch { /* the menu as it always was */ }
	return WG_DEFAULT[g].slice();
}
/** keep a menu's widgets (null: back to how it always was) */
export function setWgLayout(g, ids) {
	let all = {};
	try { all = JSON.parse(store.get(WG_KEY) || '{}') || {}; } catch { /* start over */ }
	if (ids) all[g] = ids; else delete all[g];
	store.set(WG_KEY, JSON.stringify(all));
}
export const wgCells = (ids) => ids.reduce((n, id) => n + cells(WIDGETS.find((w) => w.id === id) || { size: 's' }), 0);

/* the same widgets in the phone's menu: each chapter's card is a board two cells across and up to four down, a strip
   folding to a wide one and a board to a big one; chosen on widgets.html too, kept apart from the big menu's (us.widgets.m),
   and until then each chapter shows the first of its big menu's widgets that fit */
export const WG_MSIZE = { s: [1, 1], w: [2, 1], t: [1, 2], b: [2, 2], strip: [2, 1], board: [2, 2] };
export const WG_MCELLS = 8;
const WG_MKEY = 'us.widgets.m';
const mcells = (w) => WG_MSIZE[w.size][0] * WG_MSIZE[w.size][1];
export const wgCellsM = (ids) => ids.reduce((n, id) => n + mcells(WIDGETS.find((w) => w.id === id) || { size: 's' }), 0);
export function wgLayoutM(g) {
	try {
		const v = JSON.parse(store.get(WG_MKEY) || '{}')[g];
		if (Array.isArray(v)) return v.filter((id, i) => WIDGETS.some((w) => w.id === id && w.g === g) && v.indexOf(id) === i);
	} catch { /* the first ones that fit */ }
	const out = [];
	for (const id of wgLayout(g)) { const w = WIDGETS.find((x) => x.id === id); if (w && wgCellsM(out) + mcells(w) <= WG_MCELLS) out.push(id); }
	return out;
}
export function setWgLayoutM(g, ids) {
	let all = {};
	try { all = JSON.parse(store.get(WG_MKEY) || '{}') || {}; } catch { /* start over */ }
	if (ids) all[g] = ids; else delete all[g];
	store.set(WG_MKEY, JSON.stringify(all));
}
/** is this chapter's phone board still the one it gets on its own? */
export const wgIsDefaultM = (g) => { try { return !Array.isArray(JSON.parse(store.get(WG_MKEY) || '{}')[g]); } catch { return true; } };

const loc = () => (App.lang === 'ar' ? 'ar-EG' : 'en-GB');
const dateIn = (days) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + days); return d; };
const photosOf = (s) => (s.gallery || []).map(firstPhoto).filter((p) => p && !isVideo(p));
const someOf = (list, n) => { const out = [], pool = list.slice(); while (out.length < n && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]); return out; };
const wgGo = (href, here) => `href="${href}"${here === href ? ' aria-current="page"' : ''}`;

/* the next wedding anniversary: how far round the year we are, and how many days are left */
function nextWedding(s) {
	if (!s.married) return null;
	const w = parseDate(s.married), now = new Date(); now.setHours(12, 0, 0, 0);
	let next = new Date(now.getFullYear(), w.getMonth(), w.getDate(), 12);
	if (next < now) next = new Date(now.getFullYear() + 1, w.getMonth(), w.getDate(), 12);
	const last = new Date(next.getFullYear() - 1, w.getMonth(), w.getDate(), 12);
	const days = Math.round((next - now) / 864e5);
	return { days, p: Math.round(((now - last) / (next - last)) * 100), years: next.getFullYear() - w.getFullYear() };
}
/* how many days to the first of Ramadan by the Umm al-Qura calendar (or which day of it today is) */
export function ramadanIn(now = new Date()) {
	try {
		const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', day: 'numeric' });
		const d = new Date(now); d.setHours(12, 0, 0, 0);
		for (let i = 0; i < 400; i++) {
			const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
			if (+p.month === 9) return i === 0 ? { days: 0, day: +p.day } : { days: i, day: 0 };
			d.setDate(d.getDate() + 1);
		}
	} catch { /* no Hijri calendar here */ }
	return null;
}
/* the counter since the first hello, redrawn every second while it's on the page */
function sinceHTML(iso) {
	const ms = Math.max(0, Date.now() - parseDate(iso).getTime());
	const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, sec = Math.floor(ms / 1e3) % 60;
	const two = (n) => num(n).padStart(2, App.lang === 'ar' ? '٠' : '0');
	return `<span class="wg-since__d">${[...num(d)].map((c) => `<i>${c}</i>`).join('')}</span><small>${L('يوم', 'days')} · <b>${two(h)}</b>:<b>${two(m)}</b>:<b class="wg-sec">${two(sec)}</b></small>`;
}
let wgTimer = 0;
function wgTick() {
	if (wgTimer) return;
	wgTimer = setInterval(() => { for (const el of document.querySelectorAll('[data-since]')) el.innerHTML = sinceHTML(el.dataset.since); }, 1000);
}

/* ولادنا: a sticker card for each of the boys — his colour in crayon stripes, confetti, his face bobbing in a sunburst,
   his name on a ribbon, his age and how long to his birthday */
/* ولادنا: each of the boys on an ID badge hanging from a lanyard in his colour — the badge's header band, his photo
   beside his name and age, a bar filling up through the year toward his next birthday, and a barcode; it sways a
   little on its strap, and swings when you point at it */
function kidCard(m, here, i = 0) {
	let bday = '', fill = 0;
	if (m.born) {
		const b = parseDate(m.born), now = new Date(); now.setHours(12, 0, 0, 0);
		let n = new Date(now.getFullYear(), b.getMonth(), b.getDate(), 12); if (n < now) n = new Date(now.getFullYear() + 1, b.getMonth(), b.getDate(), 12);
		const d = Math.round((n - now) / 864e5);
		fill = Math.round(((365 - d) / 365) * 100);
		bday = d === 0 ? L('عيد ميلاده النهارده!', 'Birthday today!') : L(`عيد ميلاده بعد ${num(d)} يوم`, `Birthday in ${d} days`);
	}
	const href = `member.html?id=${esc(m.id)}`;
	const bars = Array.from({ length: 22 }, (_, k) => `<i style="width:${[1, 2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2][(k + i * 5) % 12]}px"></i>`).join('');
	return `<a class="wg-kidc" href="${href}" style="--c:${esc(m.color || '#0e6990')};--i:${i}"${here === 'member.html' && qs('id') === m.id ? ' aria-current="page"' : ''}>
		<span class="wg-kidc__strap" aria-hidden="true"></span>
		<span class="wg-kidc__badge">
			<span class="wg-kidc__clip" aria-hidden="true"></span>
			<span class="wg-kidc__band">${L('ولادنا', 'Our kids')}<i>${L('كارنيه', 'ID')} ${num(i + 1)}</i></span>
			<span class="wg-kidc__row">
				${m.photo ? `<span class="wg-kidc__pic" data-media-box>${img(m.photo, '', 'wg-fill')}</span>` : `<span class="wg-kidc__pic">${doodle(m.emoji || 'baby', 40)}</span>`}
				<span class="wg-kidc__id"><b class="wg-kidc__name">${T(m.name)}</b>${m.born ? `<small>${age(m.born)}</small>` : ''}</span>
			</span>
			${bday ? `<span class="wg-kidc__bday"><span>${doodle('cake', 14)} ${bday}</span><span class="wg-kidc__bar" style="--p:${fill}%"><i></i></span></span>` : ''}
			<span class="wg-kidc__code" aria-hidden="true">${bars}</span>
		</span>
	</a>`;
}

/* بيتنا: the house, drawn in the diary's pen — a tiled roof with a chimney puffing, five windows that are the home's
   pages, today's date on the door; a sun turning over it by day, the moon and stars and the windows lit by night */
function houseHTML(here) {
	const d = new Date(), h = d.getHours(), night = h < 6 || h >= 18;
	let hijri = '';
	try { hijri = new Intl.DateTimeFormat(`${loc()}-u-ca-islamic-umalqura`, { day: 'numeric', month: 'long' }).format(d); } catch { /* none */ }
	const win = (href, ic, ar, en, k) => `<a class="wg-win" ${wgGo(href, here)} style="--k:${k}"><span class="wg-win__g">${doodle(ic, 22)}</span><small>${L(ar, en)}</small></a>`;
	return `<div class="wg-house${night ? ' is-night' : ''}">
		<span class="wg-house__sky" aria-hidden="true">${night ? `<i class="wg-house__moon">${doodle('moon', 34)}</i>${Array.from({ length: 6 }, (_, k) => `<i class="wg-house__star" style="--x:${(k * 37) % 88 + 6}%;--y:${(k * 23) % 50 + 8}%;--k:${k}">${doodle('star', 12)}</i>`).join('')}` : `<i class="wg-house__sun">${doodle('sun', 40)}</i><svg class="wg-house__birds" viewBox="0 0 60 20" aria-hidden="true"><path d="M2 10q5-6 10 0q5-6 10 0M34 6q4-5 8 0q4-5 8 0"/></svg>`}</span>
		<div class="wg-house__h">
			<span class="wg-house__chim" aria-hidden="true"><b></b><b></b><b></b></span>
			<svg class="wg-house__roof" viewBox="0 0 300 70" preserveAspectRatio="none" aria-hidden="true"><path d="M8 68 L150 4 L292 68 Z" vector-effect="non-scaling-stroke"/><path d="M48 50 L252 50 M88 32 L212 32 M120 18 L180 18" class="t" vector-effect="non-scaling-stroke"/></svg>
			<span class="wg-house__name">${L('بيتنا', 'Our home')}</span>
			<div class="wg-house__body">
				${win('meals.html', 'dinner', 'المنيو', 'Menu', 0)}
				${win('shopping.html', 'scroll', 'الطلبات', 'Shopping', 1)}
				${win('chores.html', 'house', 'مين عليه الدور', 'Whose turn', 2)}
				${win('expenses.html', 'coins', 'الفلوس', 'Money', 3)}
				${win('fixes.html', 'wrench', 'التصليحات', 'Repairs', 4)}
				<a class="wg-door" ${wgGo('routine.html', here)}><span class="wg-door__plate"><small>${esc(new Intl.DateTimeFormat(loc(), { weekday: 'long' }).format(d))}</small><b>${num(d.getDate())}</b><small>${esc(new Intl.DateTimeFormat(loc(), { month: 'long' }).format(d))}</small></span>${hijri ? `<em>${esc(hijri)}</em>` : ''}<i class="wg-door__knob"></i></a>
			</div>
		</div>
		<span class="wg-house__grass" aria-hidden="true"></span>
	</div>`;
}

export const WIDGETS = [
	/* حكايتنا */
	{ id: 'days', g: 'story', size: 'board', ar: 'الأيام الفارقة', en: 'Our big days', dar: 'تلات صور من أيامنا الكبيرة، كل واحدة بتاريخها', den: 'Three of our big days, in photos',
		html: (s) => { const ch = (s.chapters || []).slice(0, 4); return ch.length ? `<div class="mg-cards">${ch.map((c) => `<a class="mg-card" href="chapter.html?id=${esc(c.id)}" data-media-box>${img(anyPhoto(c), '', 'mg-cover')}<span class="mg-card-t"><b>${T(c.title)}</b><small>${fmtDate(c.date)}</small></span></a>`).join('')}</div>` : ''; } },
	{ id: 'band', g: 'story', size: 'strip', ar: 'النهارده في حكايتنا', en: 'Today in our story', dar: 'لو النهارده فيه ذكرى بتظهر هنا بصورتها', den: 'Today’s moment, if there is one',
		html: (s) => {
			const todays = (s.timeline || []).filter((x) => !x.when && isToday(x.date)), today = todays.find((x) => firstPhoto(x)) || todays[0], ph = today && firstPhoto(today);
			return `<a class="mg-band${ph ? ' has-photo' : ''}" href="${today ? `moment.html?id=${esc(today.id)}` : 'story.html'}">${ph ? `<span class="mg-band-pic" data-media-box>${img(ph, '', 'mg-band-img')}</span>` : ''}<b>${today ? L('النهارده في حكايتنا', 'Today in our story') : L('من أول رسالة لحد النهارده', 'From the first message until today')}</b><small>${today ? `${T(today.title)} · ${yearsAgo(today.date)}` : `${fmtDate(s.met)} — ${L('ولسه مكملين', 'and still going')}`} ${App.arrow}</small></a>`;
		} },
	{ id: 'since', g: 'story', size: 'w', idea: 1, ar: 'عداد من أول سلام', en: 'Since hello', dar: 'أيام وساعات ودقايق وثواني بتعد قدامك', den: 'Days, hours, minutes and seconds, counting',
		html: (s, here) => { wgTick(); return `<a class="wg-since" ${wgGo('numbers.html', here)}><span class="wg-k">${L('من أول سلام', 'Since our first hello')}</span><span class="wg-since__n" data-since="${esc(s.met || '2009-06-10')}">${sinceHTML(s.met || '2009-06-10')}</span></a>`; } },
	{ id: 'wedring', g: 'story', size: 's', idea: 5, ar: 'العد لعيد الجواز', en: 'To our anniversary', dar: 'حلقة بتتملى على مدار السنة لحد العيد الجاي', den: 'A ring filling up through the year',
		html: (s, here) => { const n = nextWedding(s); if (!n) return ''; return `<a class="wg-ring" ${wgGo('anniversaries.html', here)} style="--p:${n.p}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" class="wg-ring__bg"/><circle cx="50" cy="50" r="42" class="wg-ring__fg" pathLength="100"/></svg><span class="wg-ring__tx"><b>${n.days ? num(n.days) : doodle('ring', 30)}</b><small>${n.days ? L('يوم لعيد جوازنا', 'days to go') : L('النهارده!', 'Today!')}</small></span></a>`; } },
	{ id: 'thread', g: 'story', size: 'strip', idea: 2, ar: 'خيط الحكاية', en: 'The thread', dar: 'خط واحد عليه أيامنا الكبيرة، ونقطة «إحنا هنا» على آخره', den: 'Our big days on one line, and «we are here»',
		html: (s, here) => {
			const ch = (s.chapters || []).filter((c) => c.date).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
			if (!ch.length) return '';
			const at = (i) => (i / ch.length) * 100; // evenly, so the years never sit on top of each other
			return `<a class="wg-thread" ${wgGo('chapters.html', here)}><span class="wg-k">${L('خيط الحكاية', 'The thread of our story')}</span><span class="wg-thread__line">${ch.map((c, i) => `<i style="--x:${at(i)}%;--i:${i}" title="${T(c.title)}"><small>${num(parseDate(c.date).getFullYear())}</small></i>`).join('')}<i class="is-now" style="--x:100%"><small>${L('إحنا هنا', 'we are here')}</small></i></span></a>`;
		} },
	{ id: 'ago', g: 'story', size: 'w', idea: 56, ar: 'من كام سنة؟', en: 'Years ago today', dar: 'اللي حصل النهارده من سنين، أو أقرب يوم فارق جاي', den: 'What happened today years ago, or the next big day',
		html: (s) => {
			const today = (s.timeline || []).find((x) => !x.when && isToday(x.date));
			if (today) return `<a class="wg-ago" href="moment.html?id=${esc(today.id)}"><b>${num(new Date().getFullYear() - parseDate(today.date).getFullYear())}</b><span><small>${L('سنين من النهارده', 'years ago today')}</small>${T(today.title)}</span></a>`;
			const now = new Date(), up = (s.chapters || []).filter((c) => c.date).map((c) => { const d = parseDate(c.date); let n = new Date(now.getFullYear(), d.getMonth(), d.getDate(), 12); if (n < now) n = new Date(now.getFullYear() + 1, d.getMonth(), d.getDate(), 12); return { c, n, y: n.getFullYear() - d.getFullYear(), days: Math.ceil((n - now) / 864e5) }; }).sort((a, b) => a.n - b.n)[0];
			if (!up) return '';
			return `<a class="wg-ago" href="chapter.html?id=${esc(up.c.id)}"><b>${num(up.y)}</b><span><small>${L(`سنين بعد ${num(up.days)} يوم على`, `years in ${up.days} days since`)}</small>${T(up.c.title)}</span></a>`;
		} },
	{ id: 'wedphoto', g: 'story', size: 't', idea: 59, ar: 'صورة الفرح', en: 'The wedding photo', dar: 'صورة الفرح في برواز دهبي، وكام سنة جواز', den: 'Our wedding in a gold frame',
		html: (s, here) => {
			const ch = s.chapters || [], c = ch.find((x) => x.date === s.married) || ch.find((x) => /فرح|wedding/i.test(T(x.title))) || ch[0];
			const ph = c && firstPhoto(c); if (!ph && !s.married) return '';
			return `<a class="wg-gold" ${wgGo('anniversaries.html', here)}><span class="wg-gold__frame" data-media-box>${ph ? img(ph, '', 'wg-fill') : doodle('bride', 50)}</span><b>${s.married ? L(`${num(yearsBetween(parseDate(s.married)))} سنين جواز`, `${yearsBetween(parseDate(s.married))} years married`) : T(c.title)}</b></a>`;
		} },

	/* ذكرياتنا */
	{ id: 'album', g: 'memories', size: 's', ar: 'ألبوم الصور', en: 'Photo album', dar: 'صورة من الألبوم في بولارويد صغيرة، غيرها كل ما تفتح', den: 'A photo from the album, a small polaroid',
		html: (s, here) => { const [p] = someOf(photosOf(s), 1); return `<a class="wg-mini wg-mini--pola" ${wgGo('gallery.html', here)}><span class="wg-mini__ph"${p ? ' data-media-box' : ''}>${p ? img(p, '', 'wg-fill') : doodle('camera', 34)}</span><b>${L('ألبوم الصور', 'Photo album')}</b></a>`; } },
	{ id: 'note', g: 'memories', size: 's', ar: 'رسالة حب', en: 'A love note', dar: 'رسالة من رسايلنا على ورقة مسطرة', den: 'One of our notes on lined paper',
		html: (s, here) => { const ns = (s.notes || []).filter((n) => t(n.text).length <= 110); const n = ns.length ? pick(ns) : null; return `<a class="wg-mini wg-mini--note" ${wgGo('notes.html', here)}><span class="wg-mini__k">${L('رسايل حب', 'Love notes')}</span><q>${n ? T(n.text) : T(s.closing)}</q>${n ? `<small>— ${T(n.by === 'him' ? s.him : s.her)}</small>` : ''}</a>`; } },
	{ id: 'guest', g: 'memories', size: 's', ar: 'كلمة من المعازيم', en: 'A guestbook wish', dar: 'تهنئة من دفتر المعازيم بإسم صاحبها', den: 'A wish from the guestbook, with who wrote it',
		html: (s, here) => { const es = (s.guestbook?.entries || []).filter((e) => e.text); const e = es.length ? pick(es) : null; if (!e) return ''; return `<a class="wg-mini wg-mini--guest" ${wgGo('guestbook.html', here)}><span class="wg-mini__k">${L('دفتر المعازيم', 'Guestbook')}</span><q>${T(e.text)}</q><small>— ${T(e.name)}</small></a>`; } },
	{ id: 'ourfirsts', g: 'memories', size: 's', ar: 'أول مرة لينا', en: 'A first of ours', dar: 'أول مرة من أول مراتنا، بتاريخها، غيرها كل ما تفتح', den: 'One of our firsts, with its date',
		html: (s, here) => `<a class="wg-mini wg-mini--first" ${wgGo('ourfirsts.html', here)}><span class="wg-mini__k">${doodle('heart', 12)} ${L('أول مرة لينا', 'Our firsts')}</span><b class="wg-mini__t">${L('أول مرة…', 'The first time…')}</b><small class="wg-mini__d"></small></a>`,
		fill: async (el, live) => { const xs = ((await live.load('ourfirsts')).items || []).filter((x) => x.what); if (!xs.length) return; const x = pick(xs); el.querySelector('.wg-mini__t').textContent = App.t(x.what); el.querySelector('.wg-mini__d').textContent = [x.date ? fmtDate(x.date) : '', App.t(x.where || '')].filter(Boolean).join(' · '); } },
	{ id: 'numbers', g: 'memories', size: 'b', ar: 'إحنا بالأرقام', en: 'Us in numbers', dar: 'عمود لكل سنة من حكايتنا، وكام يوم من أول سلام', den: 'A bar for every year, and the days since hello',
		html: (s, here) => {
			const met = parseDate(s.met || '2009-06-10'), n = Math.min(yearsBetween(met) + 1, 20);
			return `<a class="mg-data" ${wgGo('numbers.html', here)}>
				<span class="mg-new">${L('بالأرقام', 'In numbers')}</span>
				<span class="mg-bars" aria-hidden="true">${Array.from({ length: n }, (_, k) => `<i style="height:${18 + Math.round(82 * (k + 1) / n)}%;--k:${k * 45}"></i>`).join('')}</span>
				<b>${num(daysBetween(met))} ${L('يوم من أول سلام', 'days since hello')}</b>
				<small>${L('وكل سنة الحب بيزيد', 'and every year it grows')}</small>
				<span class="mg-go">${Y('شوف الأرقام', 'شوفي الأرقام', 'See the numbers')} ${App.arrow}</span>
			</a>`;
		} },
	{ id: 'film', g: 'memories', size: 'strip', ar: 'شريط الذكريات', en: 'The film strip', dar: 'خمس ذكريات بصورها على شريط فيلم', den: 'Five moments on a strip of film',
		html: (s) => `<div class="mg-film"><p class="mg-film-h">${L('ذكريات من حكايتنا', 'Moments from our story')}</p><div class="mg-film-strip" id="mg-film">${filmHTML(s)}</div></div>` },
	{ id: 'stack', g: 'memories', size: 'b', idea: 10, ar: 'كومة الصور', en: 'The photo pile', dar: 'تلات صور فوق بعض، تتفرد لما تعدي عليها', den: 'Three photos that fan out when you pass',
		html: (s, here) => { const ps = someOf(photosOf(s), 3); if (!ps.length) return ''; return `<a class="wg-stack" ${wgGo('gallery.html', here)}>${ps.map((p, i) => `<span class="wg-stack__p" style="--i:${i}" data-media-box>${img(p, '', 'wg-fill')}</span>`).join('')}<b>${L('ألبوم الصور', 'Photo album')}</b></a>`; } },
	{ id: 'letter', g: 'memories', size: 'w', idea: 11, ar: 'جواب مقفول', en: 'A sealed letter', dar: 'ظرف بختم شمع، وكام جواب مستني', den: 'An envelope with a wax seal',
		html: (s, here) => `<a class="wg-env" ${wgGo('letters.html', here)}><span class="wg-env__e" aria-hidden="true"><i class="wg-env__flap"></i><i class="wg-env__seal">${doodle('heart', 16)}</i></span><span><b>${L('جوابات', 'Letters')}</b><small>${L(`${num((s.letters || []).length)} جواب مستني يتفتح`, `${(s.letters || []).length} waiting to be opened`)}</small></span></a>` },
	{ id: 'stats', g: 'memories', size: 'w', idea: 16, ar: 'تلات أرقام', en: 'Three numbers', dar: 'كام صورة، كام رسالة، كام ذكرى، بأرقام بتعد لفوق', den: 'Photos, notes and moments, counting up',
		html: (s, here) => `<a class="wg-stats" ${wgGo('numbers.html', here)}>${[[photosOf(s).length, L('صورة', 'photos'), '#fcc5c9'], [(s.notes || []).length, L('رسالة', 'notes'), '#e3ec9c'], [(s.timeline || []).length, L('ذكرى', 'moments'), '#fde49a']].map(([n, l, c], i) => `<span style="--n:${n};--c:${c};--i:${i}"><b class="wg-count"></b><small>${l}</small></span>`).join('')}</a>` },
	{ id: 'year', g: 'memories', size: 'strip', idea: 17, ar: 'السنة في مربعات', en: 'The year in squares', dar: 'كل يوم في السنة مربع، بيغمق كل ما عندنا فيه ذكريات أكتر', den: 'Every day a square, darker with more memories',
		html: (s, here) => {
			const by = new Map(); for (const x of [...(s.timeline || []), ...(s.gallery || [])]) { if (!x.date) continue; const d = parseDate(x.date); const k = `${d.getMonth()}-${d.getDate()}`; by.set(k, (by.get(k) || 0) + 1); }
			const max = Math.max(1, ...by.values()), start = new Date(new Date().getFullYear(), 0, 1); start.setDate(start.getDate() - start.getDay());
			const cellsH = Array.from({ length: 53 * 7 }, (_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); const n = by.get(`${d.getMonth()}-${d.getDate()}`) || 0; return `<i style="--o:${n ? 0.25 + 0.75 * (n / max) : 0.08}"${isToday(`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`) ? ' class="is-today"' : ''}></i>`; }).join('');
			return `<a class="wg-year" ${wgGo('onthisday.html', here)}><span class="wg-k">${L('سنة من الذكريات', 'A year of memories')}</span><span class="wg-year__g">${cellsH}</span></a>`;
		} },
	{ id: 'pinned', g: 'memories', size: 't', idea: 62, ar: 'صورة على الحيطة', en: 'Pinned photo', dar: 'صورة بدبوس على لوحة فلين، تتبدل كل ما تفتح', den: 'A photo pinned to the corkboard',
		html: (s, here) => { const [p] = someOf(photosOf(s), 1); if (!p) return ''; return `<a class="wg-cork" ${wgGo('gallery.html', here)}><span class="wg-cork__p" data-media-box><i class="wg-cork__pin"></i>${img(p, '', 'wg-fill')}</span></a>`; } },
	{ id: 'collage', g: 'memories', size: 'b', idea: 65, ar: 'الكولاج', en: 'Collage', dar: 'أربع صور مربعة متلزقة جنب بعض بشريط', den: 'Four square photos taped together',
		html: (s, here) => { const ps = someOf(photosOf(s), 4); if (ps.length < 4) return ''; return `<a class="wg-collage" ${wgGo('gallery.html', here)}><i class="wg-tape"></i>${ps.map((p) => `<span data-media-box>${img(p, '', 'wg-fill')}</span>`).join('')}</a>`; } },

	/* ليالينا */
	{ id: 'kinds', g: 'nights', size: 'board', ar: 'قرعة الليلة', en: 'Tonight’s draws', dar: 'التمن قرعات، كل واحدة بلونها', den: 'The eight draws, each in its colour',
		html: (s, here) => { const kind = qs('k'); return `<div class="mg-kinds">${DRAW_KINDS.map((k) => `<a class="mg-kind" href="draw.html?k=${k.id}" style="--c:${k.color}"${here === 'draw.html' && kind === k.id ? ' aria-current="page"' : ''}><span class="mg-kind-e" aria-hidden="true">${doodle(k.emoji, 40)}</span><b>${esc(L(k.ar, k.en))}</b><small>${esc(L(k.dar, k.den))}</small></a>`).join('')}</div>`; } },
	{ id: 'sky', g: 'nights', size: 'strip', idea: 25, ar: 'سما الليلة', en: 'Tonight’s sky', dar: 'قمر الليلة الحقيقي، وفكرة سهرة تحته', den: 'The real moon tonight and an idea',
		html: () => `<a class="mg-sky" id="mg-sky" href="draw.html">${skyHTML()}</a>` },
	{ id: 'wheel', g: 'nights', size: 'b', idea: 18, ar: 'عجلة الليلة', en: 'The wheel', dar: 'عجلة بألوان القرعات بتلف، دوس عليها تختار', den: 'A wheel of the draws, turning',
		html: (s, here) => { const k = DRAW_KINDS, step = 360 / k.length; return `<a class="wg-wheel" ${wgGo('draw.html', here)}><span class="wg-wheel__w" style="background:conic-gradient(${k.map((x, i) => `${x.color} ${i * step}deg ${(i + 1) * step}deg`).join(',')})">${k.map((x, i) => `<i style="--a:${i * step + step / 2}deg">${doodle(x.emoji, 18)}</i>`).join('')}</span><span class="wg-wheel__hub">${L('لف', 'Spin')}</span><span class="wg-wheel__arrow" aria-hidden="true"></span></a>`; } },
	{ id: 'moon', g: 'nights', size: 's', ar: 'القمر', en: 'The moon', dar: 'قمر الليلة لوحده، باسمه', den: 'Just tonight’s moon',
		html: (s, here) => { const m = moonTonight(); return `<a class="wg-moon" ${wgGo('offline.html', here)}>${m.svg}<b>${esc(m.name)}</b></a>`; } },
	{ id: 'jar', g: 'nights', size: 't', idea: 24, ar: 'برطمان الأمنيات', en: 'The wishes jar', dar: 'برطمان فيه ورقة لكل أمنية، وأمنية منهم تحته', den: 'A paper for each wish',
		html: (s, here) => `<a class="wg-jar" ${wgGo('wishes.html', here)} data-fill="jar"><span class="wg-jar__lid"></span><span class="wg-jar__g">${Array.from({ length: 9 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</span><small class="wg-jar__tx">${L('برطمان الأمنيات', 'Wishes jar')}</small></a>`,
		fill: async (el, live) => { const w = ((await live.load('wishes')).items || []).filter((x) => x.text); if (!w.length) return; el.querySelector('.wg-jar__g').innerHTML = Array.from({ length: Math.min(18, w.length) }, (_, i) => `<i style="--i:${i}"></i>`).join(''); el.querySelector('.wg-jar__tx').innerHTML = `<b>${num(w.length)}</b> ${L('أمنية', 'wishes')}`; } },
	{ id: 'cassette', g: 'nights', size: 'w', idea: 20, ar: 'كاسيت النهارده', en: 'Today’s cassette', dar: 'أغنية من أغانينا على شريط كاسيت ببكر بتلف', den: 'One of our songs on a cassette',
		html: (s, here) => `<a class="wg-tape" ${wgGo('music.html', here)} data-fill="song"><span class="wg-tape__label">${L('أغانينا', 'Our songs')}</span><span class="wg-tape__reels"><i></i><i></i></span></a>`,
		fill: async (el, live) => { const songs = ((await live.load('music')).items || []).filter((x) => x.title); if (!songs.length) return; const x = pick(songs); el.querySelector('.wg-tape__label').innerHTML = `<b dir="auto">${esc(x.title)}</b>${x.artist ? `<small dir="auto">${esc(x.artist)}</small>` : ''}`; } },
	{ id: 'nextfilm', g: 'nights', size: 'w', idea: 19, ar: 'الفيلم الجاي', en: 'Next film', dar: 'أول فيلم في «هنتفرج عليه»، وكام واحد مستني', den: 'The first film on the to-watch list',
		html: (s, here) => `<a class="wg-film" ${wgGo('movies.html', here)} data-fill="film"><span class="wg-film__reel" aria-hidden="true">${doodle('clapper', 34)}</span><span class="wg-film__tx"><small>${L('الفيلم الجاي', 'Up next')}</small><b>${L('اتفرجنا على إيه', 'What we watched')}</b></span></a>`,
		fill: async (el, live) => { const d = await live.load('movies'), list = (d.towatch || []).filter((x) => x.title); if (!list.length) return; el.querySelector('.wg-film__tx').innerHTML = `<small>${L('الفيلم الجاي', 'Up next')}</small><b dir="auto">${esc(list[0].title)}</b><span class="wg-chip">${L(`في القايمة: ${num(list.length)}`, `${list.length} on the list`)}</span>`; } },

	/* ولادنا */
	{ id: 'figs', g: 'kids', size: 'board', ar: 'ولادنا', en: 'Our kids', dar: 'كل واحد في كارت ملزق بلونه: صورته، اسمه، عمره، وفاضل قد إيه على عيد ميلاده', den: 'A sticker card each: photo, name, age, and the next birthday',
		html: (s, here) => { const members = s.family?.members || [], kids = members.filter((m) => m.kid); return `<div class="wg-kids">${(kids.length ? kids : members).slice(0, 4).map((m, i) => kidCard(m, here, i)).join('')}</div>`; } },
	{ id: 'tape', g: 'kids', size: 'strip', idea: 27, ar: 'المازورة', en: 'The tape', dar: 'مازورة عليها كل واحد فينا بسنه', den: 'All of us on a tailor’s tape',
		html: (s) => tapeHTML(s.family?.members || []) },
	{ id: 'ages', g: 'kids', size: 'w', idea: 33, ar: 'الشمع', en: 'Candles', dar: 'شمعة لكل سنة، والعمر بالسنين والشهور والأيام', den: 'A candle for every year',
		html: (s, here) => { const kids = (s.family?.members || []).filter((m) => m.kid && m.born).slice(0, 2); if (!kids.length) return ''; return `<a class="wg-cake" ${wgGo('birthday.html', here)}>${kids.map((m) => { const y = Math.min(8, yearsBetween(parseDate(m.born))); return `<span class="wg-cake__k" style="--c:${esc(m.color || '#0e6990')}"><span class="wg-cake__c">${Array.from({ length: Math.max(1, y) }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</span><span class="wg-cake__b"></span><b>${T(m.name)}</b><small>${age(m.born)}</small></span>`; }).join('')}</a>`; } },
	...[0, 1].map((k) => ({ id: `kid${k + 1}`, g: 'kids', size: 't', ar: k ? 'الولد التاني' : 'الولد الأول', en: k ? 'Second child' : 'First child', dar: 'كارته الملزق لوحده، طويل', den: 'His sticker card on its own, tall',
		html: (s, here) => { const m = (s.family?.members || []).filter((x) => x.kid)[k]; return m ? `<div class="wg-kids">${kidCard(m, here, k)}</div>` : ''; } })),

	/* بيتنا */
	{ id: 'house', g: 'home', size: 'board', ar: 'بيتنا', en: 'Our house', dar: 'بيت مرسوم بالقلم: شبابيكه صفحات البيت، وعلى الباب ورقة النهارده، وبالليل الشبابيك بتنور', den: 'A drawn house: its windows are the home pages, today on the door, lit up at night',
		html: (s, here) => houseHTML(here) },
	{ id: 'needs', g: 'home', size: 'strip', ar: 'ناقص إيه؟', en: 'What’s missing?', dar: 'ورقة من بلوك النوت عليها الطلبات اللي لسه ماتجابتش، واللي اتجاب متشطب', den: 'A notepad page of what’s still to buy, the bought ones crossed out',
		html: (s, here) => `<a class="wg-needs" ${wgGo('shopping.html', here)}><span class="wg-needs__rings" aria-hidden="true"></span><span class="wg-needs__h">${doodle('scroll', 18)} ${L('ناقص إيه في البيت؟', 'What’s missing at home?')}</span><span class="wg-needs__list"><span class="wg-needs__empty">${L('بنشوف الليستة…', 'Checking the list…')}</span></span><span class="wg-needs__n"></span></a>`,
		fill: async (el, live) => {
			const items = ((await live.load('shopping')).items || []).filter((x) => x.name);
			const left = items.filter((x) => !x.done), got = items.filter((x) => x.done);
			const list = el.querySelector('.wg-needs__list');
			if (!left.length) { list.innerHTML = `<span class="wg-needs__empty">${L('مفيش حاجة ناقصة — الليستة فاضية ♥', 'Nothing missing — the list is empty ♥')}</span>`; return; }
			list.innerHTML = [...left.slice(0, 6), ...got.slice(0, Math.max(0, 7 - Math.min(6, left.length)))].map((x, k) => `<span class="wg-needs__it${x.done ? ' is-done' : ''}" style="--k:${k}"><i></i><span dir="auto">${esc(x.name)}</span></span>`).join('');
			el.querySelector('.wg-needs__n').innerHTML = `<b>${num(left.length)}</b> ${L('ناقصين', 'to get')}`;
		} },
	{ id: 'today', g: 'home', size: 'board', ar: 'ورقة النهارده', en: 'Today’s page', dar: 'ورقة النتيجة: اليوم والهجري، وروتين النهارده', den: 'Today from the wall calendar',
		html: (s, here) => {
			const d = new Date(); let hijri = '';
			try { hijri = new Intl.DateTimeFormat(`${loc()}-u-ca-islamic-umalqura`, { day: 'numeric', month: 'long' }).format(d); } catch { /* no Hijri here */ }
			return `<div class="mg-home"><a class="mg-today" ${wgGo('routine.html', here)}><span class="mg-today__m">${esc(new Intl.DateTimeFormat(loc(), { month: 'long' }).format(d))}</span><b>${num(d.getDate())}</b><span class="mg-today__w">${esc(new Intl.DateTimeFormat(loc(), { weekday: 'long' }).format(d))}</span>${hijri ? `<small>${esc(hijri)}</small>` : ''}<span class="mg-go">${L('روتين النهارده', 'Today’s routine')} ${App.arrow}</span></a></div>`;
		} },
	{ id: 'fridge', g: 'home', size: 'strip', ar: 'باب التلاجة', en: 'The fridge door', dar: 'تلات ورقات بمغناطيس: الطلبات والمنيو والمصاريف', den: 'Shopping, menu and money on the fridge',
		html: (s, here) => { const note = (href, ic, b, small, cls) => `<a class="mg-fnote ${cls}" ${wgGo(href, here)}><i class="mg-fnote__mag" aria-hidden="true"></i>${doodle(ic, 26)}<b>${b}</b><small>${small}</small></a>`; return `<div class="mg-fridge">${note('shopping.html', 'scroll', L('الطلبات', 'Shopping'), L('ناقص إيه في البيت؟', 'What’s missing at home?'), 'is-y')}${note('meals.html', 'dinner', L('منيو الأسبوع', 'This week’s menu'), L('هناكل إيه النهارده؟', 'What’s for dinner?'), 'is-p')}${note('expenses.html', 'coins', L('مصاريف الشهر', 'This month’s money'), L('دفعنا إيه وفاضل إيه', 'What’s paid, what’s left'), 'is-g')}</div>`; } },
	{ id: 'clock', g: 'home', size: 's', ar: 'ساعة المطبخ', en: 'Kitchen clock', dar: 'ساعة حيطة شغالة بالوقت الحقيقي', den: 'A wall clock, really ticking',
		html: (s, here) => { const d = new Date(), sec = d.getSeconds(), m = d.getMinutes() * 60 + sec, h = (d.getHours() % 12) * 3600 + m; return `<a class="wg-clock" ${wgGo('routine.html', here)} aria-label="${esc(new Intl.DateTimeFormat(loc(), { hour: 'numeric', minute: '2-digit' }).format(d))}"><span class="wg-clock__f">${Array.from({ length: 12 }, (_, i) => `<i style="--a:${i * 30}deg"></i>`).join('')}<b class="wg-clock__h" style="animation-delay:-${h}s"></b><b class="wg-clock__m" style="animation-delay:-${m}s"></b><b class="wg-clock__s" style="animation-delay:-${sec}s"></b></span></a>`; } },
	{ id: 'week', g: 'home', size: 'strip', idea: 92, ar: 'الأسبوع', en: 'The week', dar: 'أيام الأسبوع والنهارده منور، بالهجري تحت كل يوم', den: 'This week, today lit up',
		html: (s, here) => { const now = new Date(), start = new Date(now); start.setDate(now.getDate() - ((now.getDay() + 1) % 7)); let hf = null; try { hf = new Intl.DateTimeFormat(`${loc()}-u-ca-islamic-umalqura`, { day: 'numeric' }); } catch { /* none */ } return `<a class="wg-week" ${wgGo('routine.html', here)}>${Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); const on = d.toDateString() === now.toDateString(); return `<span class="${on ? 'is-on' : ''}" style="--i:${i}"><small>${esc(new Intl.DateTimeFormat(loc(), { weekday: 'short' }).format(d))}</small><b>${num(d.getDate())}</b>${hf ? `<em>${esc(hf.format(d))}</em>` : ''}</span>`; }).join('')}</a>`; } },
	{ id: 'month', g: 'home', size: 'w', ar: 'الشهر عدى منه قد إيه', en: 'The month so far', dar: 'شريط بيتملى مع أيام الشهر، وفاضل كام يوم', den: 'How much of the month has gone',
		html: (s, here) => { const d = new Date(), all = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), p = Math.round((d.getDate() / all) * 100); return `<a class="wg-month" ${wgGo('expenses.html', here)} style="--p:${p}%"><span class="wg-k">${esc(new Intl.DateTimeFormat(loc(), { month: 'long' }).format(d))}</span><span class="wg-month__bar"><i></i></span><small>${L(`عدى ${num(d.getDate())} يوم · فاضل ${num(all - d.getDate())}`, `${d.getDate()} days gone · ${all - d.getDate()} left`)}</small></a>`; } },

	/* عيلتنا وناسنا */
	{ id: 'frame', g: 'people', size: 'b', idea: 100, ar: 'برواز العيلة', en: 'The family frame', dar: 'إحنا الأربعة في برواز، وكام سنة عيلة', den: 'The four of us in a frame',
		html: (s, here) => familyFrame(s, here) },
	{ id: 'cal', g: 'people', size: 'b', idea: 43, ar: 'المناسبة الجاية', en: 'Next occasion', dar: 'نتيجة مقطوعة على المناسبة الجاية وفاضل قد إيه', den: 'A desk calendar torn to the next occasion',
		html: (s) => calendarHTML(s) },
	/* the year ahead as a dial: today at the top, the months round the ring clockwise, each family occasion a little badge
	   where it falls, a coral arc from today to the next one, and in the middle how many days are left and what it is */
	{ id: 'occyear', g: 'people', size: 'b', ar: 'سنة المناسبات', en: 'The year of occasions', dar: 'السنة الجاية دايرة، وكل مناسبة مكانها عليها', den: 'The year ahead as a dial, each occasion in its place',
		html: (s, here) => {
			const os = occasions(s).filter((o) => o.days < 366); if (!os.length) return '';
			const now = new Date(); now.setHours(12, 0, 0, 0);
			const loc = App.lang === 'ar' ? 'ar-EG' : 'en-GB', R = 78, C = 100;
			const at = (d, r = R) => { const t = (d / 365) * 2 * Math.PI; return [C + r * Math.sin(t), C - r * Math.cos(t)]; };
			const pct = ([x, y]) => `left:${(x / 2).toFixed(2)}%;top:${(y / 2).toFixed(2)}%`;
			// where each month starts, counted in days from today
			const months = Array.from({ length: 12 }, (_, k) => { const d = new Date(now.getFullYear(), now.getMonth() + k + 1, 1, 12); return { d, at: Math.round((d - now) / 864e5) }; }).filter((m) => m.at < 365);
			const next = os[0], [ex, ey] = at(Math.max(next.days, 1));
			const big = next.days > 182 ? 1 : 0;
			return `<a class="wg-dial" ${wgGo('calendar.html', here)}><span class="wg-dial__box" style="direction:ltr">
				<svg viewBox="0 0 200 200" aria-hidden="true">
					<circle cx="100" cy="100" r="${R}" class="wg-dial__ring"/>
					${months.map((m) => { const [x1, y1] = at(m.at, R - 9), [x2, y2] = at(m.at, R + 9); return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="wg-dial__tick"/>`; }).join('')}
					<path d="M100 ${100 - R} A${R} ${R} 0 ${big} 1 ${ex.toFixed(1)} ${ey.toFixed(1)}" class="wg-dial__arc" pathLength="1"/>
					<circle cx="100" cy="${100 - R}" r="5" class="wg-dial__now"/>
				</svg>
				${months.filter((m, k) => k % 3 === 0).map((m) => `<i class="wg-dial__m" style="${pct(at(Math.min(364, m.at + 15), R - 30))}">${esc(m.d.toLocaleDateString(loc, { month: 'short' }))}</i>`).join('')}
				${os.map((o, k) => `<span class="wg-dial__o${o === next ? ' is-next' : ''}" style="${pct(at(o.days))};--k:${k}" title="${esc(o.title)}">${doodle(o.emoji || 'heart', 13)}</span>`).join('')}
				<span class="wg-dial__mid"><b>${next.days ? num(next.days) : '♥'}</b><small>${next.days ? L('يوم على', next.days === 1 ? 'day to' : 'days to') : L('النهارده', 'today')}</small><em dir="auto">${esc(next.title)}</em></span>
			</span><span class="wg-dial__foot">${L(`${num(os.length)} مناسبة في السنة الجاية`, `${os.length} occasions in the year ahead`)}</span></a>`;
		} },
	{ id: 'tags', g: 'people', size: 'strip', ar: 'وبعدها', en: 'And after that', dar: 'المناسبتين اللي بعدها، جنب بعض', den: 'The two occasions after it',
		html: (s) => nextTagsHTML(s) },
	{ id: 'lantern', g: 'people', size: 't', idea: 44, ar: 'فانوس رمضان', en: 'The lantern', dar: 'فانوس منور بيعد الأيام لرمضان', den: 'A lantern counting down to Ramadan',
		html: (s, here) => { const r = ramadanIn(); if (!r) return ''; return `<a class="wg-lantern" ${wgGo('ramadan.html', here)}><svg viewBox="0 0 60 110" aria-hidden="true"><path d="M30 0v12" class="wg-l-s"/><path d="M18 14h24l-4 10H22z" class="wg-l-c"/><path d="M20 24h20l8 30-8 30H20l-8-30z" class="wg-l-g"/><path d="M30 24v60M12 54h36" class="wg-l-r"/><path d="M20 84h20l-4 10H24z" class="wg-l-c"/></svg><b>${r.days ? num(r.days) : num(r.day)}</b><small>${r.days ? L('يوم لرمضان', 'days to Ramadan') : L('يوم من رمضان', 'of Ramadan')}</small></a>`; } },
	{ id: 'balloons', g: 'people', size: 'w', idea: 97, ar: 'بلالين الشهر', en: 'Birthday balloons', dar: 'بلونة لكل حد عيد ميلاده قرب', den: 'A balloon for each birthday coming up',
		html: (s, here) => { const b = occasions(s).filter((o) => o.kind === 'birthday' && o.days <= 60).slice(0, 4); if (!b.length) return ''; const cs = ['#fcc5c9', '#bfe0ef', '#fde49a', '#cfe8d3']; return `<a class="wg-balloons" ${wgGo('birthday.html', here)}>${b.map((o, i) => `<span style="--c:${cs[i]};--i:${i}"><i></i><b>${esc(o.title)}</b><small>${o.days ? L(`بعد ${num(o.days)} يوم`, `in ${o.days} days`) : L('النهارده', 'today')}</small></span>`).join('')}</a>`; } },
	{ id: 'tree', g: 'people', size: 'b', idea: 50, ar: 'الشجرة الصغيرة', en: 'The little tree', dar: 'شجرة فروعها إحنا، كل واحد في دايرة بلونه', den: 'A tree with each of us on a branch',
		html: (s, here) => { const m = (s.family?.members || []).slice(0, 6); if (!m.length) return ''; const spots = [[50, 30], [150, 30], [64, 76], [136, 76], [100, 56], [100, 18]]; return `<a class="wg-tree" ${wgGo('familytree.html', here)}><svg viewBox="0 0 200 140" aria-hidden="true"><path d="M100 138V70M100 70L50 34M100 70l50-36M100 96L64 76M100 96l36-20M100 70V18" class="wg-tree__b"/>${m.map((x, i) => `<g style="--i:${i}"><circle cx="${spots[i][0]}" cy="${spots[i][1]}" r="15" fill="${esc(x.color || '#e2d3f5')}" class="wg-tree__f"/><text x="${spots[i][0]}" y="${spots[i][1] + 30}" text-anchor="middle">${T(x.name)}</text></g>`).join('')}</svg></a>`; } },
	{ id: 'nextocc', g: 'people', size: 's', ar: 'كام يوم؟', en: 'How many days?', dar: 'رقم واحد كبير: فاضل كام يوم على المناسبة الجاية', den: 'Days to the next occasion, big',
		html: (s, here) => { const [o] = occasions(s); if (!o) return ''; return `<a class="wg-big" ${wgGo('calendar.html', here)}><b>${o.days ? num(o.days) : doodle(o.emoji || 'cake', 34)}</b><small>${esc(o.title)}</small></a>`; } }
];

/* Every one of the hundred ideas (widgetideas.js) can sit in a menu too. The ones not built as live widgets yet are
   shown as their drawing, at their size, linking to their page: their chapter and size are here (so a board can be laid
   out without loading the drawings), the drawing itself is loaded only when one is on show. */
const IDEA_META = 'story:w,story:s,story:b,story:t,story:w,story:s,story:w,story:t,story:b,memories:s,memories:w,memories:t,memories:s,memories:w,memories:b,memories:w,memories:t,nights:s,nights:w,nights:s,nights:b,nights:t,nights:w,nights:s,nights:t,nights:w,kids:b,kids:s,kids:w,kids:t,kids:w,kids:s,kids:b,kids:w,home:t,home:s,home:w,home:w,home:s,home:b,home:t,home:w,people:s,people:w,people:t,people:b,people:s,people:w,people:t,people:s,story:w,story:b,story:w,story:t,story:s,story:w,story:s,story:b,story:t,memories:w,memories:s,memories:t,memories:w,memories:b,memories:s,memories:w,memories:t,nights:w,nights:s,nights:b,nights:w,nights:t,nights:s,nights:w,nights:w,nights:s,kids:b,kids:t,kids:w,kids:s,kids:w,kids:t,kids:b,kids:s,home:w,home:t,home:s,home:w,home:b,home:w,home:t,home:s,people:w,people:s,people:b,people:t,people:w,people:s,people:t,people:w';
const BUILT = new Set(WIDGETS.map((w) => w.idea).filter(Boolean));
let ideasP = null;
const ideas = () => (ideasP ||= import('./widgetideas.js').then((m) => m.IDEAS));
const sketchFit = typeof ResizeObserver === 'function' ? new ResizeObserver((es) => { for (const e of es) { const r = e.contentRect; e.target.style.setProperty('--k', Math.min(r.width / 270, r.height / 168, 1.4).toFixed(3)); } }) : null;
IDEA_META.split(',').forEach((x, i) => {
	const n = i + 1, [g, size] = x.split(':');
	if (BUILT.has(n)) return;
	WIDGETS.push({ id: `i${n}`, g, size, idea: n, sketch: true, ar: '', en: '',
		html: () => `<a class="wg-sketch" href="widgets.html#${g}"><span class="wg-sketch__d"></span><b></b></a>`,
		fill: async (el) => {
			const x = (await ideas())[n - 1], a = el.querySelector('.wg-sketch');
			if (!x || !a) return;
			const p = PAGES.find((q) => q.ar === x.page);
			if (p) a.href = p.href;
			a.title = x.d;
			a.querySelector('.wg-sketch__d').innerHTML = `<span class="wg-sketch__in">${x.html}</span>`;
			a.querySelector('b').textContent = x.ar;
			sketchFit?.observe(a.querySelector('.wg-sketch__d'));
		} });
});
/** the name of a widget, an idea's from its drawing (for the widgets page) */
export async function wgName(w) { return w.sketch ? ((await ideas())[w.idea - 1]?.ar || '') : L(w.ar, w.en); }

/** a menu's board: its widgets on the four by three grid, each in its own cell */
/** the widgets that show something picked at random, picked again each time their menu opens */
const RESHUFFLE = new Set(['days', 'album', 'note', 'guest', 'ourfirsts', 'collage', 'stack', 'pinned', 'cassette']);
export function boardHTML(g, s, here = currentFile(), ids = wgLayout(g), phone = false) {
	return `<div class="wg-board${phone ? ' wg-board--m' : ''}">${ids.map((id, i) => {
		const w = WIDGETS.find((x) => x.id === id && x.g === g);
		if (!w) return '';
		let h = '';
		try { h = w.html(s, here) || ''; } catch { h = ''; }
		const [c, r] = phone ? WG_MSIZE[w.size] : WG_SIZES[w.size];
		return `<div class="wg wg--${w.size} wgx-${w.id}" style="--c:${c};--r:${r};--i:${i}" data-wg="${w.id}">${h || `<a class="wg-empty" href="widgets.html#${g}">${esc(L(w.ar, w.en))}<small>${L('لسه مفيش حاجة هنا', 'Nothing here yet')}</small></a>`}</div>`;
	}).join('')}</div>`;
}
/** what some widgets add once the shared lists have loaded (the wishes jar, a song, the next film) */
export async function fillWidgets(root) {
	const els = [...root.querySelectorAll('[data-wg]')].map((el) => ({ el, w: WIDGETS.find((x) => x.id === el.dataset.wg) })).filter((x) => x.w?.fill);
	if (!els.length) return;
	let live;
	try { live = await import('./live.js'); } catch { return; }
	for (const { el, w } of els) w.fill(el, live).catch(() => {});
}

/* Everything we can add, by chapter, for the «+» beside the search: each opens its page with the form open (#add). */
const ADD = [
	['journal', 'اكتب صفحة في الدفتر', 'Write a journal page'], ['ourfirsts', 'أول مرة لينا', 'A first of ours'], ['beforeus', 'محطة قبل ما نتقابل', 'A stop before us'], ['anniversaries', 'عيد جواز', 'An anniversary'], ['atlas', 'مكان على أطلسنا', 'A spot in our atlas'], ['journeys', 'رحلة جاية', 'A trip to plan'],
	['tickets', 'تذكرة أو فاتورة', 'A ticket or receipt'], ['chats', 'اسكرينشوت محادثة', 'A chat screenshot'], ['posts', 'بوست', 'A post'],
	['movies', 'فيلم أو مسلسل', 'A film or series'], ['music', 'أغنية', 'A song'], ['books', 'كتاب', 'A book'], ['food', 'أكلة أو مطعم', 'A meal or restaurant'], ['games', 'لعبة', 'A game'], ['offline', 'سهرة من غير موبايل', 'An offline night'], ['adventures', 'حلم أو مغامرة', 'A dream or adventure'],
	['firsts', 'أول مرة للولاد', 'A first for the kids'], ['growth', 'قياس طول ووزن', 'A height and weight'], ['sayings', 'كلمة للقاموس', 'A word for the dictionary'], ['favorites', 'بيحب إيه دلوقتي', 'What they love now'], ['drawings', 'رسمة على التلاجة', 'A drawing for the fridge'], ['school', 'مادة أو درجة', 'A subject or grade'], ['clubs', 'نشاط', 'An activity'], ['health', 'حاجة في دفتر الصحة', 'A health entry'], ['yearly', 'صورة السنة', 'This year’s photo'], ['capsule', 'حاجة للكبسولة', 'Something for the capsule'],
	['routine', 'حاجة في الروتين', 'A routine step'], ['chores', 'شغلانة في البيت', 'A chore'], ['meals', 'أكلة في المنيو', 'A meal for the menu'], ['expenses', 'مصروف', 'An expense'], ['debts', 'دين', 'A debt'], ['fixes', 'تصليحة', 'A repair'], ['warranty', 'جهاز', 'An appliance'], ['papers', 'ورقة مهمة', 'An important paper'], ['goals', 'هدف', 'A goal'],
	['people', 'حد من ناسنا', 'One of our people'], ['calendar', 'مناسبة', 'An occasion'], ['ramadan', 'حاجة لرمضان والعيد', 'Something for Ramadan & Eid'], ['gifts', 'هدية', 'A gift'], ['hosting', 'عزومة', 'A visit'], ['duties', 'واجب', 'A duty'], ['nokta', 'نقطة', 'A nokta']
];
function addHTML() {
	const by = GROUPS.map((g) => ({ g, items: ADD.map(([id, ar, en]) => ({ p: PAGES.find((x) => x.id === id), ar, en })).filter((x) => x.p && x.p.group === g.id) })).filter((x) => x.items.length);
	return `<div class="add-menu" id="add-menu">
		<button class="icon-btn add-btn" type="button" aria-expanded="false" aria-controls="add-panel" aria-label="${Y('ضيف حاجة', 'ضيفي حاجة', 'Add something')}" title="${Y('ضيف حاجة', 'ضيفي حاجة', 'Add something')}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>
		<div class="add-panel" id="add-panel" hidden>
			<p class="add-panel__h"><b class="add-h__q"><span class="add-h__w">${Y('عايز تضيف إيه؟', 'عايزة تضيفي إيه؟', 'What would you like to add?')}</span><svg class="add-h__line" viewBox="0 0 300 14" preserveAspectRatio="none" aria-hidden="true"><path d="M3 9 C 40 2, 70 13, 110 7 S 180 2, 220 8 S 275 13, 297 5" pathLength="100"/></svg><span class="add-h__pen" aria-hidden="true">${doodle('pen', 26)}</span></b><span class="add-h__fx" aria-hidden="true">${['sparkle', 'heart', 'star', 'sparkle'].map((d, k) => `<i style="--k:${k}">${doodle(d, 14)}</i>`).join('')}</span><small>${L(`${num(ADD.length)} حاجة في ٦ فصول`, `${ADD.length} things in six chapters`)}</small></p>
			<div class="add-panel__groups">${by.map(({ g, items }) => `<section class="add-group" style="--tab:${g.tab};--gc:${g.c}"><p class="add-group__h"><i aria-hidden="true">${num(0)}${num(GROUPS.indexOf(g) + 1)}</i><b>${esc(L(g.ar, g.en))}</b></p>${items.map(({ p, ar, en }) => `<a class="add-item" href="${p.href}#add">${icon(p.ic, 18)}<span>${esc(L(ar, en))}</span></a>`).join('')}</section>`).join('')}</div>
		</div>
	</div>`;
}

/* The header: Home, the six chapters, and «اكتب النهارده». Each chapter opens a sheet: its number, name and what's in
   it, its ten pages as index cards (five to a row), and the chapter's card at the side. */
function megaHTML(s) {
	const here = currentFile();
	const up = DETAIL_OF[pageId()] ? `${DETAIL_OF[pageId()]}.html` : '';
	const cur = (href) => (href === here || href === up ? ' aria-current="page"' : '');
	const mine = groupOf(pageId());
	const top = (g) => `<button class="mnav-btn${mine === g.id ? ' is-here' : ''}" type="button" aria-expanded="false" aria-controls="mega-${g.id}" data-mega="${g.id}" style="--tab:${g.tab}">${esc(L(...g.nav))}<svg class="mnav-chev" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
	const panel = (g, n) => {
		const ps = PAGES.filter((p) => p.group === g.id);
		return `<div class="mega mega-${g.id}" id="mega-${g.id}" role="group" aria-label="${esc(L(g.ar, g.en))}" style="--tab:${g.tab};--gc:${g.c}"><div class="mega-in">
			<div class="mx-main">
				<p class="mx-head"><i aria-hidden="true">${n < 9 ? num(0) : ''}${num(n + 1)}</i><b>${esc(L(g.ar, g.en))}</b><small>${esc(L(...g.say))}</small><span class="mx-count">${num(ps.length)} ${L('صفحات', 'pages')}</span><a class="mx-edit" href="widgets.html#${g.id}" title="${L('اختار الويدجتس اللي هنا', 'Choose the widgets here')}">${doodle('pencil', 14)} ${L('غيّر الويدجتس', 'Change widgets')}</a></p>
				<div class="mx-grid">${ps.map((p, k) => `<a class="mx-item" href="${p.href}"${cur(p.href)} style="--i:${k}">${icon(p.ic, 20)}<b>${esc(L(p.ar, p.en))}</b><small>${esc(L(p.dar || '', p.den || ''))}</small></a>`).join('')}</div>
			</div>
			<div class="mx-side mx-side--${g.id}">${boardHTML(g.id, s, here)}</div>
		</div></div>`;
	};
	return `<nav class="mnav" aria-label="${L('القائمة الرئيسية', 'Main')}">
		<a class="mnav-link" href="index.html"${cur('index.html')}>${L('الرئيسية', 'Home')}</a>
		${GROUPS.map(top).join('')}
		${GROUPS.map(panel).join('')}
	</nav>`;
}

const pick = (list) => list[Math.floor(Math.random() * list.length)];

/* ليالينا: tonight's sky — the real moon over Egypt tonight, drawn and named, a few stars, and one of the four draws
   suggested for tonight (a different one each time it opens). */
export function moonTonight(now = new Date()) {
	const SYN = 29.530588853, NEW = Date.UTC(2000, 0, 6, 18, 14);
	const days = (((now - NEW) / 864e5) % SYN + SYN) % SYN;
	const f = days / SYN, lit = (1 - Math.cos(2 * Math.PI * f)) / 2;
	// named by how much of it is lit (not by rounding to the nearest of eight): a quarter only when it's about half lit
	const waxing = f < 0.5;
	const name = lit < 0.03 ? ['محاق', 'New moon'] : lit > 0.97 ? ['بدر', 'Full moon']
		: Math.abs(lit - 0.5) < 0.06 ? (waxing ? ['تربيع أول', 'First quarter'] : ['تربيع تاني', 'Last quarter'])
		: lit < 0.5 ? ['هلال', waxing ? 'Waxing crescent' : 'Waning crescent'] : ['أحدب', waxing ? 'Waxing gibbous' : 'Waning gibbous'];
	// in plain words: how much of it is lit, and whether it's growing or shrinking
	const pct = Math.round(lit * 100);
	const how = lit < 0.03 ? L('مش باين الليلة', 'Not visible tonight') : lit > 0.97 ? L('منوّر كله', 'Fully lit')
		: `${L(`منوّر ${num(pct)}٪`, `${pct}% lit`)} · ${waxing ? L('وبيكبر', 'growing') : L('وبيصغر', 'shrinking')}`;
	// the lit part: a half disc on the lit side (right while it grows, left while it wanes) closed by the terminator,
	// an ellipse whose width follows the phase
	const r = 18, k = Math.cos(2 * Math.PI * f), rx = Math.abs(k) * r;
	const half = waxing ? `M0 ${-r} A${r} ${r} 0 0 1 0 ${r}` : `M0 ${-r} A${r} ${r} 0 0 0 0 ${r}`;
	const term = `A${rx.toFixed(2)} ${r} 0 0 ${waxing ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0)} 0 ${-r}`;
	const svg = `<svg class="mg-moon" viewBox="-22 -22 44 44" aria-hidden="true"><circle r="${r}" class="mg-moon-dark"/>${lit > 0.01 ? `<path d="${half} ${term}Z" class="mg-moon-lit"/>` : ''}<circle r="${r}" class="mg-moon-rim"/></svg>`;
	return { svg, name: L(...name), how };
}
/* عيلتنا: a tailor's tape with the four of us standing on it at our ages — from the baby near nought to the two of
   us in our thirties — every year a tick, every five a number. Takes you to the growth chart. */
function tapeHTML(members) {
	const now = new Date();
	const ages = members.filter((m) => m.born && parseDate(m.born) <= now)
		.map((m) => ({ m, a: (now - parseDate(m.born)) / (365.2425 * 864e5) })).sort((x, y) => x.a - y.a);
	if (!ages.length) return '';
	const max = Math.max(10, Math.ceil((ages.at(-1).a + 1) / 5) * 5);
	const ticks = Array.from({ length: max + 1 }, (_, i) => `<i class="${i % 5 ? '' : 'is-5'}" style="--p:${(i / max) * 100}%">${i % 5 ? '' : `<b>${num(i)}</b>`}</i>`).join('');
	const pins = ages.map(({ m, a }, i) => `
		<span class="mg-tape-pin ${i % 2 ? 'is-up' : 'is-down'}${a / max > 0.6 ? ' is-end' : ''}" style="--p:${(a / max) * 100}%;--c:${esc(m.color || '#0e6990')}">
			<span class="mg-tape-dot">${doodle(m.emoji, 22)}</span><small><b>${T(m.name)}</b> ${m.kid ? age(m.born, now) : `${num(Math.floor(a))} ${L('سنة', 'yrs')}`}</small>
		</span>`).join('');
	return `<a class="mg-tape" href="growth.html" aria-label="${L('مين كبر قد إيه', 'How much each of us has grown')}">
		<span class="mg-tape-h">${L('مين كبر قد إيه', 'How tall we’ve grown')}</span>
		<span class="mg-tape-track" aria-hidden="true">${ticks}${pins}</span>
	</a>`;
}


function skyHTML(a) {
	const moon = moonTonight();
	const k = pick(DRAW_KINDS);
	if (a) a.href = `draw.html?k=${k.id}`;
	else queueMicrotask(() => { const el = document.getElementById('mg-sky'); if (el) el.href = `draw.html?k=${k.id}`; });
	const stars = Array.from({ length: 22 }, () => `<i style="--x:${rand(2, 98)}%;--y:${rand(6, 94)}%;--s:${rand(1.5, 3.2)}px;--d:${rand(1.8, 4.5)}s;--delay:-${rand(0, 4)}s"></i>`).join('');
	return `<span class="mg-sky-stars" aria-hidden="true">${stars}</span>
		${moon.svg}
		<span class="mg-sky-tx">
			<span class="mg-sky-h">${L('قمر الليلة', 'Tonight’s moon')}</span>
			<b>${esc(moon.name)}</b>
			<span class="mg-sky-how">${esc(moon.how)}</span>
			<small><span class="mg-sky-q">${L('ونسهر على إيه الليلة؟', 'What shall we do tonight?')}</span> <span class="mg-sky-k" style="--c:${k.color}">${doodle(k.emoji, 18)} ${esc(L(k.ar, k.en))}</span> ${App.arrow}</small>
		</span>`;
}


/* مناسباتنا: a desk calendar torn to the next occasion — the day in big numbers, the month, what it is and how long
   is left — with the two after it peeking out behind. */
function calendarHTML(s) {
	const next = occasions(s).slice(0, 3);
	if (!next.length) return '';
	const [o] = next;
	const when = new Date(); when.setHours(12, 0, 0, 0); when.setDate(when.getDate() + o.days);
	const loc = App.lang === 'ar' ? 'ar-EG' : 'en-GB';
	const month = new Intl.DateTimeFormat(loc, { month: 'long' }).format(when);
	const wday = new Intl.DateTimeFormat(loc, { weekday: 'long' }).format(when);
	const left = o.days === 0 ? L('النهارده ♥', 'Today ♥') : o.days === 1 ? L('بكرة', 'Tomorrow') : L(`بعد ${num(o.days)} يوم`, `in ${o.days} days`);
	return `<a class="mg-cal" href="calendar.html" aria-label="${esc(`${o.title} — ${left}`)}">
		${next.slice(1).map((x, i) => `<span class="mg-cal-back" style="--n:${i + 1}" aria-hidden="true"><small>${esc(x.title)}</small></span>`).join('')}
		<span class="mg-cal-page">
			<span class="mg-cal-rings" aria-hidden="true"><i></i><i></i></span>
			<span class="mg-cal-month">${esc(month)}</span>
			<span class="mg-cal-day">${num(when.getDate())}</span>
			<span class="mg-cal-wday">${esc(wday)}</span>
			<b>${esc(o.title)}</b>
			<small>${esc(o.sub)}</small>
			<span class="mg-cal-left${o.days === 0 ? ' is-today' : ''}">${left}</span>
		</span>
	</a>`;
}

/* مناسباتنا, under the calendar: «وبعدها», a page of the planner with the two occasions after the next one, side by side —
   each a torn-off calendar leaf (month and day), what it is, and how long is left */
function nextTagsHTML(s) {
	const after = occasions(s).slice(1, 3);
	if (!after.length) return '';
	const loc = App.lang === 'ar' ? 'ar-EG' : 'en-GB';
	const dateOf = (o) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + o.days); return d; };
	const month = (o) => new Intl.DateTimeFormat(loc, { month: 'short' }).format(dateOf(o));
	const href = (o) => (o.kind === 'birthday' ? `birthday.html?id=${esc(o.id)}` : 'calendar.html');
	return `<div class="mg-tags">
		<p class="mg-tags-h">${L('وبعدها', 'And after that')}</p>
		<div class="mg-tags-row">${after.map((o, i) => `<a class="mg-tag" href="${href(o)}" style="--i:${i}">
			<span class="mg-tag-leaf" aria-hidden="true"><i>${esc(month(o))}</i><b>${num(dateOf(o).getDate())}</b></span>
			<span class="mg-tag-tx"><b>${esc(o.title)}</b><small><span class="mg-tag-e" aria-hidden="true">${doodle(o.emoji, 14)}</span>${L(`بعد ${num(o.days)} يوم`, `in ${o.days} days`)}</small></span>
		</a>`).join('')}</div>
	</div>`;
}

/* the album polaroid in ذكرياتنا: any photo from the album, a different one each time */
function albumHTML(s) {
	const photos = (s.gallery || []).map(firstPhoto).filter((p) => p && !isVideo(p));
	const p = photos.length ? pick(photos) : s.poster;
	return `${p ? `<span class="mg-pic" data-media-box>${img(p, '', 'mg-cover')}</span>` : ''}
		<span class="mg-card-t"><b>${L('ألبوم الصور', 'Photo album')}</b><small>${L('إحنا بالصور', 'Us in pictures')}</small></span>`;
}

/* the film strip in ذكرياتنا: five moments from our story with photos (never today's — حكايتنا shows that one),
   five different ones each time it opens, laid out oldest first like a reel */
function filmHTML(s) {
	const all = (s.timeline || []).filter((x) => !x.when && firstPhoto(x) && !isVideo(firstPhoto(x)) && !isToday(x.date));
	const five = [];
	while (five.length < 5 && five.length < all.length) { const m = pick(all); if (!five.includes(m)) five.push(m); }
	return five.sort((a, b) => String(a.date).localeCompare(String(b.date))).map((m) => `
		<a class="mg-frame" href="moment.html?id=${esc(m.id)}" title="${T(m.title)}" data-media-box>${img(firstPhoto(m), App.t(m.title), 'mg-frame-img')}<small>${fmtDate(m.date)}</small></a>`).join('');
}

let lastNote = -1;
function noteHTML(s) {
	const notes = (s.notes || []).filter((n) => t(n.text).length <= 140);
	if (!notes.length) return `<q>${T(s.closing)}</q>`;
	let k = Math.floor(Math.random() * notes.length);
	if (k === lastNote && notes.length > 1) k = (k + 1) % notes.length;
	lastNote = k;
	const n = notes[k];
	return `<q>${T(n.text)}</q><small>— ${T(n.by === 'him' ? s.him : s.her)}</small>`;
}

/* open on hover (mouse), click/tap, Enter or ↓; close on leaving, Escape, a click outside or focus leaving */
function wireMega(header) {
	const nav = $('.mnav', header);
	const btns = $$('.mnav-btn', nav);
	const fine = matchMedia('(hover: hover) and (pointer: fine)');
	let openId = '';
	let timer = 0;
	let openedAt = 0;
	const set = (id) => {
		clearTimeout(timer);
		// a new album photo, love note and strip of moments each time ذكرياتنا opens; a new idea under tonight's moon for ليالينا
		if (id === 'memories' && openId !== id) {
			const tx = $('#mg-note', nav); if (tx) tx.innerHTML = noteHTML(App.story);
			const al = $('#mg-album', nav); if (al) al.innerHTML = albumHTML(App.story);
			const fm = $('#mg-film', nav); if (fm) fm.innerHTML = filmHTML(App.story);
		}
		if (id === 'nights' && openId !== id) { const sk = $('#mg-sky', nav); if (sk) sk.innerHTML = skyHTML(sk); }
		// the widgets that pick something at random (a photo, a note, a wish, one of our firsts…) pick again each time
		// their menu opens, like the strip of moments
		if (id && openId !== id) {
			const here = currentFile();
			for (const cell of $$(`#mega-${id} .wg[data-wg]`, nav)) {
				const w = WIDGETS.find((x) => x.id === cell.dataset.wg);
				if (!w || !RESHUFFLE.has(w.id)) continue;
				let h = '';
				try { h = w.html(App.story, here) || ''; } catch { h = ''; }
				if (!h) continue;
				cell.innerHTML = h;
				if (w.fill) import('./live.js').then((lv) => w.fill(cell, lv)).catch(() => {});
			}
		}
		if (id) hydrate(nav);
		openId = id;
		for (const b of btns) {
			const on = b.dataset.mega === id;
			b.setAttribute('aria-expanded', String(on));
			$('#mega-' + b.dataset.mega).classList.toggle('is-open', on);
		}
		header.classList.toggle('mega-open', !!id);
		if (id) openedAt = Date.now();
	};
	for (const b of btns) {
		const id = b.dataset.mega;
		b.onclick = () => (openId === id && Date.now() - openedAt > 450 ? set('') : set(id));
		b.onkeydown = (ev) => {
			if (ev.key !== 'ArrowDown') return;
			ev.preventDefault();
			set(id);
			$('#mega-' + id + ' a')?.focus();
		};
		b.onpointerenter = (ev) => {
			if (ev.pointerType !== 'mouse' || !fine.matches) return;
			clearTimeout(timer);
			timer = setTimeout(() => set(id), openId ? 0 : 110);
		};
		b.onpointerleave = () => { if (!openId) clearTimeout(timer); };
	}
	for (const a of $$('.mnav-link', nav)) a.onpointerenter = (ev) => { if (ev.pointerType === 'mouse' && openId) { clearTimeout(timer); timer = setTimeout(() => set(''), 140); } };
	header.onpointerleave = (ev) => { if (ev.pointerType === 'mouse' && openId) { clearTimeout(timer); timer = setTimeout(() => set(''), 260); } };
	header.onpointerenter = (ev) => { if (ev.pointerType === 'mouse' && openId) clearTimeout(timer); };
	nav.addEventListener('click', (ev) => { if (ev.target.closest('.mega a')) set(''); });
	nav.addEventListener('focusout', (ev) => { if (openId && ev.relatedTarget && !nav.contains(ev.relatedTarget)) set(''); });
	header._mega = { nav, set, open: () => openId };
	if (header.dataset.wired) return;
	header.dataset.wired = '1';
	document.addEventListener('keydown', (ev) => {
		if (ev.key !== 'Escape') return;
		const m = header._mega;
		if (m.open()) { const b = $(`[data-mega="${m.open()}"]`, m.nav); m.set(''); b?.focus(); }
		if (header.classList.contains('menu-open')) { header._menu(false); $('.menu-btn', header).focus(); }
	});
	document.addEventListener('click', (ev) => {
		if (!header.contains(ev.target)) { header._mega.set(''); header._menu?.(false); }
	});
	// «/» or Ctrl/⌘+K: search, from anywhere (not while typing in a box)
	document.addEventListener('keydown', (ev) => {
		const typing = ev.target.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]');
		const slash = ev.key === '/' && !typing && !ev.ctrlKey && !ev.metaKey && !ev.altKey;
		const k = (ev.ctrlKey || ev.metaKey) && !ev.altKey && ev.key.toLowerCase() === 'k';
		if (!slash && !k) return;
		ev.preventDefault();
		const box = $('#sr-q');
		if (box) { box.focus(); box.select(); return; }
		const a = $('.search-btn', header);
		if (a) a.click();
	});
	matchMedia('(max-width: 979px)').addEventListener('change', () => { header._mega.set(''); header._menu?.(false); });
}

/* The phone menu: the diary's contents page, as in the footer. Home on its own line at the top, then the six chapters
   under coloured divider tabs with their number and what's in them — tap a tab to open it (one at a time), the chapter
   of the page you're on already open — its ten pages two to a row, and at its foot the chapter's card, the same one
   the header's menu shows at its side; search and settings at the end. */
function pnavHTML(here, s) {
	const cur = (p) => (p.href === here ? ' aria-current="page"' : '');
	const mine = groupOf(pageId());
	const link = (p, k) => `<a href="${p.href}" style="--i:${k}"${cur(p)}>${icon(p.ic)}<span>${esc(L(p.ar, p.en))}</span></a>`;
	const home = PAGES[0];
	return `<a class="pn-home" href="${home.href}"${cur(home)}>${icon(home.ic)}<span>${esc(L(home.ar, home.en))}</span></a>
		${GROUPS.map((g, n) => {
			const ps = PAGES.filter((p) => p.group === g.id);
			return `<details class="pn-ch" name="pn" style="--n:${n};--tab:${g.tab};--gc:${g.c}"${g.id === mine ? ' open' : ''}>
				<summary><i aria-hidden="true">${num(n + 1)}</i><b>${esc(L(g.ar, g.en))}</b><small>${num(ps.length)} ${L('صفحات', 'pages')}</small></summary>
				<div class="pn-list">${ps.map(link).join('')}<div class="pn-card pn-wg mega-${g.id}" data-feature="${g.id}">${boardHTML(g.id, s, here, wgLayoutM(g.id), true)}</div></div>
			</details>`;
		}).join('')}
		<div class="pn-app">${PAGES.filter((p) => p.group === 'app').map(link).join('')}</div>`;
}

/* The morphing search, after Codrops' «Morphing Search»: the magnifier in the header grows into a whole page — the
   box flies from the button to fill the screen, its words grow big, and three columns rise under it: pages, moments
   from our story, and everything else (before typing: a few pages, the newest moments, and what was searched before).
   Enter opens the full search page with the words; Esc or the ✕ shrinks it back into the button. */
async function morphSearch(btn) {
	if ($('.ms')) return;
	const r = btn.getBoundingClientRect();
	const ms = document.createElement('div');
	ms.className = 'ms';
	ms.setAttribute('role', 'dialog');
	ms.setAttribute('aria-modal', 'true');
	ms.setAttribute('aria-label', L('دوّر', 'Search'));
	ms.style.cssText = `--x:${r.left}px;--y:${r.top}px;--w:${r.width}px;--h:${r.height}px`;
	ms.innerHTML = `<form class="ms-form" role="search" action="search.html">
			<p class="ms-tape">${L('دوّر في حكايتنا', 'Search our story')}</p>
			<input class="ms-input" name="q" type="search" autocomplete="off" spellcheck="false" dir="auto" enterkeyhint="search" placeholder="${esc(Y('بتدوّر على إيه؟', 'بتدوّري على إيه؟', 'Search…'))}" aria-label="${esc(L('دوّر', 'Search'))}">
			<button class="ms-go" type="submit" aria-label="${esc(L('دوّر', 'Search'))}">${icon('search', 34)}</button>
		</form>
		<div class="ms-sug" aria-label="${esc(L('اقتراحات', 'Suggestions'))}"><span class="ms-sug__h" data-sh></span><div class="ms-sug__row" data-sug></div></div>
		<button class="ms-close" type="button" aria-label="${esc(L('اقفل', 'Close'))}"></button>
		<div class="ms-cols" aria-live="polite">
			<section class="ms-col"><h2><i aria-hidden="true">${icon('book', 16)}</i><span>${L('صفحات', 'Pages')}</span><small data-n="1"></small></h2><div class="ms-list" data-c="1"></div></section>
			<section class="ms-col"><h2><i aria-hidden="true">${icon('heart', 16)}</i><span>${L('من حكايتنا', 'From our story')}</span><small data-n="2"></small></h2><div class="ms-list" data-c="2"></div></section>
			<section class="ms-col"><h2><i aria-hidden="true">${icon('star', 16)}</i><span data-h3>${L('في اليوم ده', 'On this day')}</span><small data-n="3"></small></h2><div class="ms-list" data-c="3"></div></section>
		</div>`;
	document.body.append(ms);
	document.body.classList.add('menu-lock');
	const input = $('.ms-input', ms);
	let find = {};
	const close = () => {
		ms.classList.remove('is-open');
		document.body.classList.remove('menu-lock');
		removeEventListener('keydown', onKey);
		setTimeout(() => { ms.remove(); btn.focus({ preventScroll: true }); }, REDUCE ? 0 : 520);
	};
	const onKey = (e) => { if (e.key === 'Escape') close(); };
	addEventListener('keydown', onKey);
	$('.ms-close', ms).onclick = close;
	void ms.offsetWidth; // the box starts on the button, then grows
	ms.classList.add('is-open');
	setTimeout(() => input.focus({ preventScroll: true }), REDUCE ? 0 : 450);
	ms.addEventListener('click', (e) => { if (e.target.closest('.ms-list a')) { find.rememberSearch?.(input.value); setTimeout(close, 60); } });
	$('.ms-form', ms).onsubmit = (e) => { e.preventDefault(); const q = input.value.trim(); if (!q) return; find.rememberSearch?.(q); location.href = `search.html?q=${encodeURIComponent(q)}`; };

	const card = (h) => `<a href="${esc(h.href)}">${icon(h.ic || 'heart', 20)}<span><b dir="auto">${esc(h.title)}</b>${h.date ? `<small>${fmtDate(h.date)}</small>` : h.sub ? `<small>${esc(h.sub)}</small>` : ''}</span></a>`;
	const fill = (n, list, empty) => {
		$(`[data-c="${n}"]`, ms).innerHTML = list.length ? list.map(card).join('') : `<p class="ms-none">${empty}</p>`;
		$(`[data-n="${n}"]`, ms).textContent = list.length ? num(list.length) : '';
	};
	// the chips under the box: before typing, what to try (what was searched before, ideas, today's date in other
	// years, a year); while typing, the titles that match, to finish the words with a tap
	const chips = (head, list) => {
		$('[data-sh]', ms).textContent = head;
		$('[data-sug]', ms).innerHTML = list.map((c) => `<button type="button" class="ms-chip${c.kind ? ` ms-chip--${c.kind}` : ''}" data-q="${esc(c.q)}">${c.kind === 'recent' ? icon('search', 14) : c.kind === 'date' ? icon('calendar', 14) : ''}<span dir="auto">${esc(c.label || c.q)}</span></button>`).join('');
	};
	$('[data-sug]', ms).addEventListener('click', (e) => {
		const c = e.target.closest('[data-q]');
		if (!c) return;
		input.value = c.dataset.q;
		input.focus({ preventScroll: true });
		draw();
	});
	find = await import('./pages/search.js');
	const s = App.story;
	await find.ensureIndex(s);
	const now = new Date(), md = `-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
	const moments = (s.timeline || []).filter((x) => x.date && !x.when);
	const start = () => {
		const ideas = [L('عيد ميلاد', 'birthday'), L('رحلة', 'trip'), L('أول مرة', 'first'), L('أغنية', 'song'), L('ستاربكس', 'Starbucks'), L('فهد', 'Fahd')];
		const years = [...new Set(moments.map((x) => x.date.slice(0, 4)))];
		chips(Y('جرّب', 'جرّبي', 'Try'), [
			...find.recentSearches().slice(0, 4).map((q) => ({ q, kind: 'recent' })),
			{ q: `${now.getDate()}-${now.getMonth() + 1}`, label: L('النهارده في السنين اللي فاتت', 'Today in past years'), kind: 'date' },
			...(years.length ? [{ q: years[Math.floor(Math.random() * years.length)], kind: 'date' }] : []),
			...ideas.map((q) => ({ q }))
		]);
		fill(1, ['story', 'gallery', 'atlas', 'remember', 'calendar'].map((id) => PAGES.find((p) => p.id === id)).filter(Boolean).map((p) => ({ title: L(p.ar, p.en), sub: L(p.dar || '', p.den || ''), href: p.href, ic: p.ic })), '');
		fill(2, moments.slice(-5).reverse().map((x) => ({ title: App.t(x.title), date: x.date, href: `moment.html?id=${encodeURIComponent(x.id)}`, ic: 'book' })), '');
		// on this day: the moments of today's date in other years, else the ones closest to it
		const today = moments.filter((x) => x.date.slice(4, 10) === md);
		const day = (d) => { const x = new Date(`2000${d.slice(4, 10)}T12:00:00`); const t = new Date(`2000${md}T12:00:00`); const k = Math.abs(x - t) / 864e5; return Math.min(k, 366 - k); };
		const near = today.length ? today : [...moments].sort((a, b) => day(a.date) - day(b.date)).slice(0, 4);
		$('[data-h3]', ms).textContent = today.length ? L('في اليوم ده', 'On this day') : L('قريب من النهارده', 'Close to today');
		fill(3, near.slice(0, 5).map((x) => ({ title: App.t(x.title), date: x.date, href: `moment.html?id=${encodeURIComponent(x.id)}`, ic: 'calendar' })), '');
	};
	let timer = 0;
	const draw = () => {
		const q = input.value;
		if (q.trim().length < 2) return start();
		const hits = find.quick(q, 60);
		// finish the words: the titles that match, each once, the shortest first
		const fq = q.trim().toLowerCase();
		const done = [...new Set(hits.map((h) => h.title.replace(/…$/, '')))].filter((t) => t.toLowerCase() !== fq).sort((a, b) => a.length - b.length).slice(0, 6);
		chips(done.length ? L('قصدك؟', 'Did you mean') : '', done.map((t) => ({ q: t })));
		$('[data-h3]', ms).textContent = L('وكمان', 'And more');
		const none = L('مفيش هنا', 'Nothing here');
		fill(1, hits.filter((h) => h.page === 'pages').slice(0, 6), none);
		fill(2, hits.filter((h) => h.page === 'story' || h.page === 'chapters').slice(0, 6), none);
		fill(3, hits.filter((h) => !['pages', 'story', 'chapters'].includes(h.page)).slice(0, 6).map((h) => ({ ...h, sub: h.group, date: '' })), none);
	};
	input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(draw, 120); });
	start();
}

function renderChrome() {
	const s = App.story;
	let header = $('#site-header');
	if (!header) { header = document.createElement('header'); header.id = 'site-header'; document.body.prepend(header); }
	header.className = 'site-header';
	const here = currentFile();
	header.innerHTML = `
		<a class="skip" href="#main">${Y('روح للمحتوى', 'روحي للمحتوى', 'Skip to content')}</a>
		<div class="hd-wrap">
			<button class="icon-btn menu-btn" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="${L('القائمة', 'Menu')}"><span class="stack" aria-hidden="true"><i></i><i></i><i></i></span></button>
			<a class="brand" href="index.html" aria-label="${esc(`${T(s.him)} ♥ ${T(s.her)}`)}"><span class="brand-names">${T(s.him)} <i>♥</i> ${T(s.her)}</span><span class="brand-short" aria-hidden="true">${[...T(s.him)][0] || ''} <i>♥</i> ${[...T(s.her)][0] || ''}</span><span class="brand-sub">${L('حكاية حب', 'A love story')} · ${(s.met || '2009').slice(0, 4)}</span></a>
			<nav class="pnav" id="site-nav" aria-label="${L('الفهرس', 'Contents')}" data-title="${L('الفهرس', 'Contents')}">${pnavHTML(here, s)}</nav>
			${megaHTML(s)}
			<div class="tools">${addHTML()}<a class="icon-btn search-btn" href="search.html"${here === 'search.html' ? ' aria-current="page"' : ''} aria-label="${L('دوّر', 'Search')}" title="${L('دوّر', 'Search')} (/)">${icon('search', 20)}</a>${themeBtn()}${langBtn()}</div>
		</div>`;
	// in the dark, a string of little warm lights hangs under the top bar (lights.js; hidden by CSS in the light, and on a page with its own)
	header.insertAdjacentHTML('beforeend', lightsHTML(innerWidth, { cls: 'lt--hd', sag: 14 }));
	/* the phone menu drops like an elastic curtain: its bottom edge is a curve whose middle leads as it falls, then
	   overshoots, springs back and settles; closing pulls it up with the middle trailing behind. Drawn as a path on the
	   panel's clip, so what's inside stays live; with «reduce motion» it simply fades as before. */
	const pn = $('.pnav', header);
	let elasticRaf = 0;
	const elastic = (open) => {
		cancelAnimationFrame(elasticRaf);
		if (REDUCE || !CSS.supports?.('clip-path', 'path("M0 0")')) { pn.classList.remove('is-elastic'); pn.style.clipPath = ''; return; }
		const W = pn.clientWidth || innerWidth, H = pn.clientHeight || innerHeight, dur = open ? 900 : 420, t0 = performance.now();
		pn.classList.add('is-elastic');
		const frame = (now) => {
			const t = Math.min(1, (now - t0) / dur);
			let y, b;
			if (open) {
				const p = Math.min(1, t / 0.45), fall = 1 - (1 - p) ** 3;
				y = H * fall;
				// the middle leads while it falls, then the edge wobbles like a pulled sheet and comes to rest
				b = p < 1 ? H * 0.22 * Math.sin(Math.PI * p) : -H * 0.07 * Math.exp(-6 * (t - 0.45)) * Math.sin(14 * (t - 0.45));
			} else {
				const e = t * t * (3 - 2 * t);
				y = H * (1 - e);
				b = H * 0.18 * Math.sin(Math.PI * t);
			}
			pn.style.clipPath = `path("M0 0 H${W} V${Math.max(0, y).toFixed(1)} Q${W / 2} ${(y + 2 * b).toFixed(1)} 0 ${Math.max(0, y).toFixed(1)} Z")`;
			if (t < 1) elasticRaf = requestAnimationFrame(frame);
			else {
				// straight to where it ends: shut, with no fade after the curtain is already up (that flashed the whole menu)
				pn.style.transition = 'none';
				pn.classList.remove('is-elastic');
				pn.style.clipPath = '';
				void pn.offsetWidth;
				pn.style.transition = '';
			}
		};
		frame(t0); // its first shape right away, so the whole menu never shows for a frame before the curve
	};
	const setMenu = (on) => {
		const was = header.classList.contains('menu-open');
		header.classList.toggle('menu-open', on);
		$('.menu-btn', header).setAttribute('aria-expanded', String(on));
		document.body.classList.toggle('menu-lock', on);
		if (on) { hydrate(pn); fillWidgets(pn); }
		if (was !== on && getComputedStyle(pn).display !== 'none') elastic(on);
	};
	header._menu = setMenu;
	fillWidgets($('.mnav', header));
	// the names beside the buttons: when they don't fit (a narrow phone, English's wider letters, the install button
	// joining the row), the brand turns into our initials «S ♥ E» instead of running under the buttons
	const brand = $('.brand', header), names = $('.brand-names', brand);
	const sub = $('.brand-sub', brand);
	// the text's own width (scrollWidth reports the clipped width for a right-to-left line ending in «…»)
	const wide = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };
	// (measured with the «…» off: the browser shortens the text it measures otherwise)
	const fitBrand = () => {
		brand.classList.remove('brand--short', 'brand--nosub');
		brand.classList.add('brand--measure');
		const room = brand.getBoundingClientRect().width + 0.1, n = wide(names), u = wide(sub); // to the fraction of a pixel: the «…» does
		brand.classList.remove('brand--measure');
		if (n > room) brand.classList.add('brand--short');
		else if (u > room) brand.classList.add('brand--nosub'); // the names fit, the line under them doesn't
	};
	fitBrand();
	const ro = new ResizeObserver(fitBrand);
	ro.observe($('.hd-wrap', header));
	ro.observe($('.tools', header)); // the install button joins the row later
	document.fonts?.ready.then(fitBrand);
	$('.menu-btn', header).onclick = () => setMenu(!header.classList.contains('menu-open'));
	$('.pnav', header).onclick = (ev) => { if (ev.target.closest('a')) setMenu(false); };
	// a chapter opened in the phone's menu: its widgets that pick at random pick again, and the live ones fill in
	$('.pnav', header).addEventListener('toggle', (ev) => {
		const d = ev.target;
		if (!d.open || !d.matches?.('.pn-ch')) return;
		const here = currentFile();
		for (const cell of $$('.pn-wg .wg[data-wg]', d)) {
			const w = WIDGETS.find((x) => x.id === cell.dataset.wg);
			if (!w || !RESHUFFLE.has(w.id)) continue;
			let h = '';
			try { h = w.html(App.story, here) || ''; } catch { h = ''; }
			if (h) cell.innerHTML = h;
		}
		hydrate(d);
		fillWidgets(d);
	}, true);
	{
		const btn = $('.add-btn', header), panel = $('#add-panel', header);
		const setAdd = (on) => { panel.hidden = !on; btn.setAttribute('aria-expanded', String(on)); header.classList.toggle('add-open', on); if (on) { header._mega?.set(''); panel.querySelector('a')?.focus({ preventScroll: true }); } };
		header._add = setAdd;
		btn.onclick = (e) => { e.stopPropagation(); setAdd(panel.hidden); };
		panel.addEventListener('click', (e) => { if (e.target.closest('a')) setAdd(false); });
		if (!document._addWired) {
			document._addWired = true;
			document.addEventListener('click', (e) => { const h = document.getElementById('site-header'); if (h?._add && !e.target.closest('#add-menu')) h._add(false); });
			document.addEventListener('keydown', (e) => { const h = document.getElementById('site-header'); if (e.key === 'Escape' && h?.classList.contains('add-open')) { h._add(false); h.querySelector('.add-btn')?.focus(); } });
		}
	}
	$('.lang-toggle', header).onclick = () => setLang(App.lang === 'ar' ? 'en' : 'ar');
	$('.theme-toggle', header).onclick = toggleTheme;
	// the magnifier opens the morphing search over the page (on the search page itself it just goes to the box)
	$('.search-btn', header).onclick = (e) => {
		if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
		e.preventDefault();
		const box = $('#gs-input') && $('#gs .gs-say');
		if (pageId() === 'search') { if (box) box.click(); else $('#sr-q')?.focus(); return; }
		morphSearch(e.currentTarget);
	};
	wireMega(header);

	let main = $('#main');
	if (!main) { main = document.createElement('main'); main.id = 'main'; header.after(main); }
	main.tabIndex = -1;

	let footer = $('#site-footer');
	if (!footer) { footer = document.createElement('footer'); footer.id = 'site-footer'; main.after(footer); }
	footer.className = 'site-footer';
	footer.innerHTML = footerHTML(s);
	$('#lock-btn', footer).onclick = () => {
		if (!confirm(Y('تقفل الموقع تاني؟ هتحتاج تجاوب على الأسئلة المرة الجاية.', 'تقفلي الموقع تاني؟ هتحتاجي تجاوبي على الأسئلة المرة الجاية.', 'Lock it again? You’ll need to answer the questions next time.'))) return;
		store.del(KEY);
		location.href = 'index.html';
	};
	pwaChrome();
	pet(footer);
}

/* The footer: the four of us as the river stones from the portrait Sameh made for Esraa, sitting together on a dune
   by the Nile at sunset — pyramids, palms, a felucca, the places our anniversaries take us. Each of us is a link to
   our own page. Then the links, the tools, and the maker's line with its owl. */

/* A smooth, slightly uneven stone: points around an ellipse, nudged by a seed, joined with curves. */
function pebble(cx, cy, rx, ry, rot = 0, seed = 1) {
	const n = 10;
	const rnd = (k) => { const x = Math.sin(seed * 97.13 + k * 12.9898) * 43758.5453; return x - Math.floor(x); };
	const a0 = (rot * Math.PI) / 180;
	const pts = Array.from({ length: n }, (_, k) => {
		const a = (k / n) * Math.PI * 2;
		const w = 1 + (rnd(k) - 0.5) * 0.12;
		const x = Math.cos(a) * rx * w, y = Math.sin(a) * ry * w;
		return [cx + x * Math.cos(a0) - y * Math.sin(a0), cy + x * Math.sin(a0) + y * Math.cos(a0)];
	});
	const r = (v) => v.toFixed(1);
	let d = 'M' + r(pts[0][0]) + ' ' + r(pts[0][1]);
	for (let k = 0; k < n; k++) {
		const p0 = pts[(k - 1 + n) % n], p1 = pts[k], p2 = pts[(k + 1) % n], p3 = pts[(k + 2) % n];
		const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
		const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
		d += 'C' + [...c1, ...c2, ...p2].map(r).join(' ');
	}
	return d + 'Z';
}

/* The footer scene, drawn by hand: pencil lines that wobble (two strokes each, never quite on top of each
   other), watercolour washes that miss the lines a little, hatching for shadows, and our names written in with
   arrows — the four pebbles from the portrait, sitting by the Nile. In dark mode it turns to chalk. */
function familyScene(s) {
	const members = s.family?.members || [];
	const grown = members.filter((m) => !m.kid);
	const kids = members.filter((m) => m.kid);
	const [dad, mum] = grown;
	let clipN = 0;
	const f = (v) => v.toFixed(1);

	// a pencil line: a firm stroke and a lighter one just beside it, each roughened differently
	const ink = (d, cls = 'sk-ink', w = 2.2) =>
		`<path d="${d}" class="${cls}" fill="none" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" filter="url(#skA)"/>` +
		`<path d="${d}" class="${cls} sk-ghost" fill="none" stroke-width="${f(w * 0.6)}" stroke-linecap="round" stroke-linejoin="round" transform="translate(1.6 -1.2)" filter="url(#skB)"/>`;
	// a watercolour wash, nudged off the lines with ragged edges
	const wash = (d, color, dx = 4, dy = 3) => `<path d="${d}" fill="${color}" class="sk-wash" transform="translate(${dx} ${dy})" filter="url(#skW)"/>`;
	// pencil hatching inside a shape
	const hatch = (clip, x0, y0, x1, y1, gap = 7, cls = 'sk-ink') => {
		const id = `skc${clipN++}`;
		const h = y1 - y0;
		let d = '';
		for (let x = x0 - h; x < x1; x += gap) d += `M${f(x)} ${f(y1)}L${f(x + h)} ${f(y0)}`;
		return `<clipPath id="${id}"><path d="${clip}"/></clipPath><path d="${d}" clip-path="url(#${id})" class="${cls} sk-hatch" fill="none" stroke-width="1.1" stroke-linecap="round" filter="url(#skA)"/>`;
	};
	const circle = (cx, cy, r) => `M${cx + r} ${cy}a${r} ${r} 0 1 0 ${-2 * r} 0a${r} ${r} 0 1 0 ${2 * r} 0`;

	/* a pebble: wash, outline, and one curved stroke on its shadow side for roundness */
	const DX = 288, DY = -24; // the portrait's layout, moved to the middle of the page
	const stone = (cx, cy, rx, ry, rot, seed, color) => {
		cx += DX; cy += DY;
		const d = pebble(cx, cy, rx, ry, rot, seed);
		const c = `M${f(cx + rx * 0.62)} ${f(cy - ry * 0.25)}Q${f(cx + rx * 0.82)} ${f(cy + ry * 0.55)} ${f(cx + rx * 0.05)} ${f(cy + ry * 0.82)}`;
		return wash(d, color, 3, 2) + ink(d) + ink(c, 'sk-ink', 1.2);
	};
	const who = (m, inner, k) => (m
		? `<a class="pb-person" href="member.html?id=${esc(m.id)}" style="--k:${k}"><title>${esc(t(m.name))}</title>${inner}</a>`
		: `<g class="pb-person" style="--k:${k}">${inner}</g>`);

	const people = [
		who(dad, stone(238, 296, 39, 53, -8, 3, '#e3b46a') + stone(255, 213, 22, 25, 12, 5, '#d99a44') + stone(264, 290, 15, 9, 38, 8, '#c98a3a'), 0),
		who(mum, stone(318, 298, 34, 49, 4, 11, '#c9cfa6') + stone(301, 232, 21, 21, 0, 13, '#9fa77f'), 1),
		kids[0] ? who(kids[0], stone(380, 310, 26, 31, 6, 17, '#e2cf9d') + stone(357, 266, 15, 15, 0, 19, '#e6a24c'), 2) : '',
		kids[1] ? who(kids[1], stone(432, 322, 16, 21, 4, 23, '#f1e3c0') + stone(429, 292, 11, 11, 0, 29, '#e6a24c'), 3) : '',
	].join('');
	const more = kids.slice(2).map((m, k) => who(m, stone(466 + k * 26, 326, 12, 16, 0, 41 + k, '#e2cf9d') + stone(464 + k * 26, 303, 8, 8, 0, 47 + k, '#e6a24c'), 4 + k)).join('');

	/* names written beside each of us, with a little arrow */
	const label = (m, x, y, d) => (m ? `<text class="sk-label" x="${x}" y="${y}" text-anchor="middle">${esc(t(m.name))}</text>${ink(d, 'sk-ink', 1.4)}` : '');
	const labels = label(dad, 430, 236, 'M450 244q22 4 34 20m0 0l-1-9m1 9l-9-2')
		+ label(mum, 520, 166, 'M548 172q24 4 32 26m0 0l1-9m-1 9l-8-4')
		+ label(kids[0], 690, 196, 'M682 204q-12 8-26 24m0 0l9-2m-9 2l1-9')
		+ label(kids[1], 800, 300, 'M770 304q-16 0-30 4m0 0l8 4m-8-4l7-6');

	/* pyramids: outline, sand wash, hatching on the shaded face */
	const pyramid = (x, w, h) => {
		const base = 244, apex = `${x + w / 2} ${base - h}`;
		const d = `M${x} ${base}L${apex}L${x + w} ${base}`;
		const face = `M${apex}L${x + w} ${base}L${x + w / 2 + w * 0.08} ${base}Z`;
		return wash(`${d}Z`, '#e8c48a', 5, 2) + hatch(face, x + w / 2, base - h, x + w, base, 6) + ink(d) + ink(`M${apex}L${x + w / 2 + w * 0.08} ${base}`, 'sk-ink', 1.3);
	};
	const palm = (x, h, lean = 1) => {
		const tx = x + 6 * lean, ty = 244 - h;
		const trunk = `M${x} 244q${-6 * lean} ${-h * 0.5} ${6 * lean} ${-h}`;
		const ticks = Array.from({ length: Math.floor(h / 12) }, (_, k) => `M${f(x - 3 + lean * k * 0.4)} ${244 - 10 - k * 12}l7 -3`).join('');
		const fronds = [[-46, 6], [-38, -14], [-14, -24], [16, -22], [40, -10], [48, 8]].map(([dx, dy]) => `M${tx} ${ty}q${f(dx * 0.5)} ${dy - 14} ${dx} ${dy}`).join('');
		return wash(`M${tx - 40} ${ty}c10-26 70-26 80 0c-20 10-60 10-80 0Z`, '#9cbb7a', 0, 4) + ink(trunk, 'sk-ink', 2.4) + ink(ticks, 'sk-ink', 1) + ink(fronds, 'sk-green', 2);
	};
	const waves = [[60, 262], [210, 280], [380, 268], [540, 288], [700, 264], [860, 282], [1010, 268], [1120, 286], [300, 292], [960, 296]]
		.map(([x, y]) => `M${x} ${y}q8-6 16 0t16 0t16 0`).join('');
	const rays = Array.from({ length: 12 }, (_, k) => {
		const a = (k / 12) * Math.PI * 2;
		return `M${f(880 + Math.cos(a) * 46)} ${f(118 + Math.sin(a) * 46)}L${f(880 + Math.cos(a) * 62)} ${f(118 + Math.sin(a) * 62)}`;
	}).join('');
	const cloud = (x, y, k = 1) => `M${x} ${y}c${10 * k}-${18 * k} ${34 * k}-${18 * k} ${40 * k}-${4 * k}c${12 * k}-${12 * k} ${34 * k}-${6 * k} ${32 * k} ${8 * k}c${12 * k} ${2 * k} ${12 * k} ${18 * k}-${4 * k} ${18 * k}H${x}c-${14 * k} 0-${16 * k}-${18 * k} 0-${22 * k}Z`;
	const heart = 'M612 160c-5-7-16-4-16 4 0 9 16 18 16 18s16-9 16-18c0-8-11-11-16-4Z';

	return `<svg class="fs fs--sketch" viewBox="0 0 1200 360" preserveAspectRatio="xMidYMax slice" role="img" aria-label="${esc(L('رسمة بالقلم الرصاص: إحنا الأربعة حجارة صغيرة قاعدين جنب النيل', 'A pencil sketch: the four of us as pebbles, sitting by the Nile'))}">
		<defs>
			<filter id="skA" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.5" xChannelSelector="R" yChannelSelector="G"/></filter>
			<filter id="skB" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="9" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>
			<filter id="skW" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="3" seed="5" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="10" xChannelSelector="R" yChannelSelector="G"/></filter>
		</defs>
		<g class="fs-cloud">${ink(cloud(0, 70), 'sk-ink', 1.4)}</g>
		<g class="fs-cloud c2">${ink(cloud(0, 104, 0.8), 'sk-ink', 1.2)}</g>
		<g class="fs-sun">${wash(circle(880, 118, 34), '#ffd36b', 5, 4)}${ink(circle(880, 118, 34), 'sk-sun', 2.2)}${ink(rays, 'sk-sun', 1.8)}</g>
		${[0, 1].map((k) => `<g class="fs-bird${k ? ' b2' : ''}"><g transform="translate(0 ${80 + k * 34}) scale(${k ? 0.8 : 1})">${ink('M0 0q8-9 16 0q8-9 16 0', 'sk-ink', 1.8)}</g></g>`).join('')}
		${pyramid(60, 80, 44)}${pyramid(120, 170, 94)}${pyramid(250, 120, 66)}
		${palm(400, 60)}${palm(1060, 74, -1)}${palm(1112, 56)}
		${ink('M0 246C200 238 420 244 620 240S1000 236 1200 244', 'sk-ink', 1.8)}
		${wash('M0 252C300 246 600 258 900 250S1150 254 1200 250L1200 294C900 302 600 290 300 298S50 292 0 296Z', '#9cc9de', 0, 0)}
		${ink(waves, 'sk-blue', 1.6)}
		<g class="fs-boat"><g class="fs-boat-bob">${wash('M37 212q26 30 24 62H37Z', '#fff4dc', 3, 2)}${ink('M2 276q34 16 70 0', 'sk-ink', 2.2)}${ink('M35 278V206M37 212q26 30 24 62H37Z', 'sk-ink', 1.8)}</g></g>
		${wash('M0 360V322C200 304 380 300 470 290C540 280 660 280 740 290S1000 306 1200 316V360Z', '#e9cf9c', 0, 0)}
		${ink('M0 322C200 304 380 300 470 290C540 280 660 280 740 290S1000 306 1200 316', 'sk-ink', 2)}
		${ink('M380 342q40-8 80 0M720 336q50-10 100 0M540 352q30-6 60 0M180 336q30-6 60 0M960 344q40-8 70 0', 'sk-ink', 1.1)}
		${hatch(`M${600 - 130} 330a130 13 0 1 0 260 0a130 13 0 1 0 -260 0`, 470, 316, 730, 344, 6)}
		<g class="fs-family" transform="translate(0 6)">${people}${more}</g>
		${labels}
		<g class="fs-heart">${wash(heart, '#f2726f', 2, 2)}${ink(heart, 'sk-red', 2.4)}</g>
	</svg>`;
}

function footerHTML(s) {
	/* the contents page of our diary: the six chapters under their coloured tabs, ten pages each, three to a row on a
	   wide screen; above it our names and what the site can do (install, save, lock); under it a line of the little
	   things — home, search, settings, the intro again — and who made it */
	const col = (g, n) => `<nav class="ft-links" style="--tab:${g.tab}" aria-label="${esc(L(g.ar, g.en))}"><h2><i aria-hidden="true">${num(n + 1)}</i>${esc(L(g.ar, g.en))}</h2><div class="ft-links__list">${PAGES.filter((p) => p.group === g.id).map((p) => `<a href="${p.href}">${esc(L(p.ar, p.en))}</a>`).join('')}</div></nav>`;
	return `
	<div class="ft-scene">${familyScene(s)}</div>
	<div class="ft-body"><div class="ft-wrap">
		<div class="ft-brand">
			<span class="ft-brand__id"><span class="ft-names">${T(s.him)} <i>♥</i> ${T(s.her)}</span>
			<span class="ft-dates" dir="ltr">${(s.met || '2009').slice(0, 4)} — ∞</span></span>
			<div class="ft-tools">
				<button class="btn btn--coral btn--sm" type="button" id="install-btn" hidden>${Y('حطها على الشاشة الرئيسية', 'حطيها على الشاشة الرئيسية', 'Add to home screen')}</button>
				<button class="btn btn--ghost btn--sm" type="button" id="save-btn" hidden>${Y('احفظها من غير نت', 'احفظيها من غير نت', 'Save for offline')}</button>
				<a class="btn btn--ghost btn--sm" href="index.html?intro" id="intro-btn">${doodle('heart', 16)} ${Y('شوف المقدمة تاني', 'شوفي المقدمة تاني', 'Replay intro')}</a>
				<button class="btn btn--ghost btn--sm" type="button" id="lock-btn">${doodle('lock', 16)} ${Y('اقفل', 'اقفلي', 'Lock')}</button>
			</div>
		</div>
		<div class="ft-book">
			<span class="ft-book__holes" aria-hidden="true"></span>
			<p class="ft-book__h">${L('الفهرس', 'Contents')} <small>${L(`${num(GROUPS.length)} فصول · ${num(PAGES.filter((p) => GROUPS.some((g) => g.id === p.group)).length)} صفحة`, `${GROUPS.length} chapters · ${PAGES.filter((p) => GROUPS.some((g) => g.id === p.group)).length} pages`)}</small></p>
			<div class="ft-book__ch">${GROUPS.map(col).join('')}</div>
		</div>
		<div class="ft-maker">
			<nav class="ft-quick" aria-label="${L('روابط سريعة', 'Quick links')}">
				<a href="index.html">${icon('home', 16)} ${L('الرئيسية', 'Home')}</a>
				${PAGES.filter((p) => p.group === 'app').map((p) => `<a href="${p.href}">${icon(p.ic, 16)} ${esc(L(p.ar, p.en))}</a>`).join('')}
			</nav>
			${App.lang === 'ar'
				? `<p class="ft-copy" dir="rtl">${petHTML()}<span class="ft-copy__c">حقوق النشر @${new Date().getFullYear()}، كل الحب محفوظ.</span> <span>صُنع بـ <span class="ft-heart">${doodle('heart', 16)}</span> سامح بلال</span></p>`
				: `<p class="ft-copy" dir="ltr">${petHTML()}<span class="ft-copy__c">Copyright @${new Date().getFullYear()}, All love reserved.</span> <span>Crafted with <span class="ft-heart">${doodle('heart', 16)}</span> Sameh Bilal</span></p>`}
		</div>
	</div>
	<p class="ft-end">${T(s.closing)} <span aria-hidden="true">♥</span></p></div>`;
}

/* the footer pet, as on Sameh's portfolio: on each visit the ASCII orca (3 in 4) or the owl (1 in 4).
   The orca (orca.js, from the portfolio) loads only when it's picked; when the footer is drawn again (moving between
   pages while a song plays) the same swimming orca is moved into the new footer; if orca.js fails, the owl stays. */
let PET = Math.random() < 0.75 ? 'orca' : 'owl';
let orcaEl = null;
const OWL_HTML = '<span class="ascii owl" aria-hidden="true">,___,\n[o,o]\n/)__)\n~"--"~</span>';
// the pet sits on a line of its own, in the middle, above the copyright line (its wrapper keeps it there when the orca
// gives way to the owl)
const petHTML = () => `<span class="ft-pet">${PET === 'orca' ? '<span class="ascii orca" data-len="34" aria-hidden="true"></span>' : OWL_HTML}</span>`;
function pet(footer) {
	if (PET === 'owl') return owl();
	const spot = $('.orca', footer);
	if (!spot) return;
	if (orcaEl) return spot.replaceWith(orcaEl);
	const toOwl = () => { PET = 'owl'; const el = $('.site-footer .orca'); if (el) el.outerHTML = OWL_HTML; owl(); };
	const mount = () => { const el = $('.site-footer .orca'); if (!el || !window.AsciiOrca) return toOwl(); orcaEl = el; window.AsciiOrca.mount([el]); };
	if (window.AsciiOrca) return mount();
	const sc = document.createElement('script');
	sc.src = new URL('orca.js', import.meta.url).href;
	sc.onload = mount;
	sc.onerror = toOwl;
	document.head.append(sc);
}

/* the footer owl (from Sameh's portfolio): blinks while idle, glances when the page scrolls */
let owlTimer;
function owl() {
	const F = { idle: [',___,\n[o,o]\n/)__)\n~"--"~', ',___,\n[o,-]\n/)__)\n~"--"~', ',___,\n[-,o]\n/)__)\n~"--"~'], scroll: [',___,\n[o,o]\n<(__)\n~"--"~', ',___,\n[o,o]\n/)__>\n~"--"~'] };
	if (REDUCE || owlTimer) return;
	let k = 0;
	let scrolled = 0;
	addEventListener('scroll', () => { scrolled = Date.now(); }, { passive: true });
	owlTimer = setInterval(() => {
		const el = $('.site-footer .owl');
		if (!el) return;
		const list = Date.now() - scrolled < 400 ? F.scroll : F.idle;
		k = (k + 1) % (list === F.idle ? 12 : 2);
		el.textContent = list === F.idle ? (k < 2 ? list[k + 1] : list[0]) : list[k % 2];
	}, 380);
}

/* ------------------------------------------------------------------ moving between pages without stopping the song

   Every page is the same shell with a different <body data-page>, so while a song is playing (radio.js) a link to
   another page of ours doesn't load it afresh: it swaps the page's module, redraws the header and footer and renders
   the new page into <main>, and the address and the back button work as usual. With nothing playing, links load
   pages the ordinary way. */
// every page of ours — written by tools/heads.mjs (which tools/build.mjs runs) from the pages themselves, so a new page
// joins by itself; a page left out of here would reload and stop the song
const PAGE_IDS = new Set(['adventures', 'anniversaries', 'atlas', 'beforeus', 'birthday', 'books', 'calendar', 'capsule', 'chapter', 'chapters', 'chats', 'chores', 'clubs', 'debts', 'distances', 'draw', 'drawings', 'duties', 'expenses', 'family', 'favorites', 'firsts', 'fixes', 'food', 'gallery', 'games', 'gifts', 'goals', 'growth', 'guestbook', 'health', 'hosting', 'home', 'journal', 'journey', 'journeys', 'letters', 'meals', 'member', 'minute', 'moment', 'movies', 'music', 'nokta', 'notes', 'numbers', 'offline', 'onthisday', 'ourfirsts', 'papers', 'people', 'people', 'posts', 'ramadan', 'remember', 'routine', 'sayings', 'school', 'search', 'secret', 'settings', 'shopping', 'story', 'tickets', 'trip', 'warranty', 'widgets', 'wishes', 'yearly', 'years']);
/* the stylesheet a page has besides the shared ones (its <head>, written by tools/heads.mjs), put in when it's reached this way */
const OWN_CSS = { adventures: 'more', anniversaries: 'more', beforeus: 'more', chats: 'more', clubs: 'more', debts: 'more', drawings: 'more', duties: 'more', expenses: 'more', family: 'more', favorites: 'more', fixes: 'more', food: 'more', gifts: 'more', growth: 'more', guestbook: 'more', health: 'more', hosting: 'more', home: 'home', letters: 'letters', meals: 'more', minute: 'more', moment: 'more', music: 'discshelf', nokta: 'more', offline: 'more', onthisday: 'more', ourfirsts: 'more', papers: 'more', people: 'more', people: 'more', remember: 'more', routine: 'more', sayings: 'more', school: 'more', secret: 'secret', shopping: 'more', tickets: 'more', warranty: 'more' };
function ownCSS(id) {
	const name = OWN_CSS[id];
	if (!name || $(`link[href$="css/${name}.css"]`)) return Promise.resolve();
	const l = document.createElement('link');
	l.rel = 'stylesheet';
	l.href = `assets/css/${name}.css`;
	const done = new Promise((r) => { l.onload = l.onerror = r; });
	document.head.append(l);
	return done;
}
const dirOf = (p) => p.slice(0, p.lastIndexOf('/') + 1);
function pageOf(url) {
	if (url.origin !== location.origin || dirOf(url.pathname) !== dirOf(location.pathname)) return '';
	const file = url.pathname.slice(dirOf(url.pathname).length) || 'index.html';
	const id = file === 'index.html' ? 'home' : file.replace(/\.html$/, '');
	return file.endsWith('.html') || file === 'index.html' ? (PAGE_IDS.has(id) ? id : '') : '';
}

let softCount = 0;
let going = 0;
async function go(url, { push = true } = {}) {
	const id = pageOf(url);
	if (!id) { location.href = url.href; return; }
	const ask = ++going;
	let mod;
	try { [mod] = await Promise.all([import(`./pages/${id}.js`).then((m) => m.default), ownCSS(id)]); } catch { location.href = url.href; return; }
	if (ask !== going) return;
	if (push) history.pushState({ soft: ++softCount }, '', url.href);
	document.body.dataset.page = id;
	document.body.classList.remove('menu-lock');
	$$('.lightbox').forEach((b) => b.remove());
	page = mod;
	renderChrome();
	await renderPage();
	if (ask !== going) return;
	if (!url.hash) scrollTo({ top: 0, behavior: 'instant' });
	$('#main')?.focus({ preventScroll: true });
}

function wireLinks() {
	if (wireLinks.done) return;
	wireLinks.done = true;
	history.replaceState({ ...(history.state || {}), soft: 0 }, '', location.href);
	document.addEventListener('click', (e) => {
		if (!radio.active() || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		const a = e.target.closest('a[href]');
		if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
		const url = new URL(a.href, location.href);
		if (!pageOf(url)) return;
		// the same page, only a different spot on it: let the browser scroll
		if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
		e.preventDefault();
		go(url);
	});
	addEventListener('popstate', (e) => {
		if (e.state && 'soft' in e.state) go(new URL(location.href), { push: false });
	});
}

/* ------------------------------------------------------------------ the page itself */

let shownPage = null;
async function renderPage() {
	const main = $('#main');
	const s = App.story;
	// the page on screen tidies up first (stops its own sounds, timers and listeners): a new page, or this one in the other language
	try { shownPage?.leave?.(); } catch { /* the old page's own trouble */ }
	shownPage = page;
	// <main> stays between pages, so handlers a page put on it go with it
	main.onclick = main.onkeydown = main.oninput = main.onchange = main.onsubmit = null;
	// a page may fetch what it shows first (e.g. the journal entries the timeline includes)
	if (page.load) { try { await page.load(s); } catch { /* render without it */ } }
	main.innerHTML = page.render(s) || '';
	document.title = `${t(page.title) || L('حكايتنا', 'Our story')} — ${t(s.him)} ♥ ${t(s.her)}`;
	hydrate(main, true);
	reveal(main);
	lightbox(main);
	composers(main);
	page.after?.(main, s);
	if (location.hash === '#add') {
		const t0 = Date.now();
		const tryOpen = () => {
			const d = main.querySelector('details.composer:not([hidden])');
			if (d) { d.open = true; history.replaceState(history.state, '', location.pathname + location.search); return; }
			if (Date.now() - t0 < 4000) setTimeout(tryOpen, 150);
		};
		setTimeout(tryOpen, 60);
	}
	// a page about one thing (a moment, a big day, one of us, a trip) is named after it in the tab
	const own = DETAIL_OF[pageId()] && $('h1', main)?.textContent.trim();
	if (own) document.title = `${own} — ${t(s.him)} ♥ ${t(s.her)}`;
	if (location.hash.startsWith('#find=')) findOnPage(main, decodeURIComponent(location.hash.slice(6)));
	// by id, not as a selector: a hash like #01-21 (a date on «سنة من الذكريات») isn't a valid one
	else if (location.hash) document.getElementById(location.hash.slice(1).replace(/[^\w-]/g, ''))?.scrollIntoView();
}

/* Coming from a search result (page.html#find=<its title>): scroll to the first card on the page that holds that
   text and give it a highlighter glow for a moment. Lists fill in after their data arrives, so it keeps looking
   for a few seconds. */
function findOnPage(main, text) {
	const fold = (x) => String(x || '').normalize('NFKC').toLowerCase().replace(/[ً-ٰٟـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
	const want = fold(text).slice(0, 40);
	if (!want) return;
	const box = 'article, figure, li, .card, [class*="card"], [class*="item"], details, section';
	const look = () => {
		const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
		for (let n = walker.nextNode(); n; n = walker.nextNode()) {
			const el = n.parentElement;
			if (!el || el.closest('.ph, .related, [hidden], .cmodal') || !fold(el.textContent).includes(want)) continue;
			const target = el.closest(box) || el;
			if (target === main || target.offsetParent === null) continue;
			target.scrollIntoView({ block: 'center', behavior: REDUCE ? 'auto' : 'smooth' });
			target.classList.add('is-found');
			setTimeout(() => target.classList.remove('is-found'), 2600);
			history.replaceState(history.state, '', location.pathname + location.search);
			return true;
		}
		return false;
	};
	if (look()) return;
	const mo = new MutationObserver(() => { if (look()) stop(); });
	const stop = () => { mo.disconnect(); clearTimeout(timer); };
	const timer = setTimeout(stop, 6000);
	mo.observe(main, { childList: true, subtree: true });
}

/* Every add-something form (a <details class="composer">) is a small button that opens it in a window. The <details>
   stays where it was, hidden (pages open and close it through .open, and look things up inside <main>); the form
   moves into a <dialog> right after it, and the two keep in step. The window closes with ✕, a tap outside, Esc, or
   once the form is cleared after saving. A page with its own opener marks its <details data-own-button>. */
export function composers(root) {
	for (const d of root.querySelectorAll('details.composer:not([data-modal])')) {
		const sum = d.querySelector(':scope > summary'), form = d.querySelector(':scope > form');
		if (!sum || !form) continue;
		d.dataset.modal = '1';
		const title = sum.innerHTML;
		const dlg = document.createElement('dialog');
		dlg.className = 'cmodal';
		dlg.setAttribute('aria-label', sum.textContent.trim());
		dlg.innerHTML = `<div class="cmodal__in"><header class="cmodal__hd"><h2>${title}</h2><button type="button" class="cmodal__x" aria-label="${Y('اقفل', 'اقفلي', 'Close')}">✕</button></header></div>`;
		dlg.firstElementChild.append(form);
		d.after(dlg);
		if (!d.hasAttribute('data-own-button')) {
			const btn = document.createElement('button');
			btn.type = 'button';
			btn.className = 'btn btn--sm composer-btn';
			btn.innerHTML = title;
			btn.hidden = d.hidden;
			btn.onclick = () => { d.open = true; };
			d.after(btn);
			new MutationObserver(() => { btn.hidden = d.hidden; }).observe(d, { attributes: true, attributeFilter: ['hidden'] });
		}
		const sync = () => {
			if (d.open && !dlg.open) {
				dlg.showModal();
				// straight to the first box on a computer; on a phone, wait for a tap (no keyboard jumping up)
				if (matchMedia('(hover: hover)').matches) dlg.querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), textarea, select')?.focus();
			} else if (!d.open && dlg.open) dlg.close();
		};
		d.addEventListener('toggle', sync);
		dlg.addEventListener('close', () => { if (d.open) d.open = false; });
		dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('.cmodal__x')) dlg.close(); });
		form.addEventListener('reset', () => setTimeout(() => { if (dlg.open) dlg.close(); }, 0));
		d.classList.add('is-modal');
		if (d.open) sync();
	}
}

/* The top of every inner page: polaroids tossed on the page (after &Toc's «Scattered Polaroids — CSS random()» on CodePen),
   each at its own tilt, nudge and shadow, placed so no two overlap by more than about a third; then a small label, the
   title and a line about the page. Our own photos mix in with drawn ones, each with a word in handwriting. The scatter is
   the same on every visit to a page, and is worked out twice: once for wide screens and once for phones. */
const BAND = {
	story: [['calendar', 'كل تاريخ', 'Every date'], ['book', 'حكايتنا', 'Our story'], ['heart', 'من أول يوم', 'Since day one'], ['star', 'لسه جاي', 'More to come']],
	chapters: [['ring', 'الخطوبة', 'Engaged'], ['bride', 'الفرح', 'The wedding'], ['groom', 'العريس', 'The groom'], ['baby', 'وجه فهد', 'Then Fahd']],
	moment: [['calendar', 'اليوم ده', 'This day'], ['heart', 'فاكرينه', 'We remember'], ['star', 'ذكرى', 'A memory']],
	chapter: [['ring', 'يوم فارق', 'A big day'], ['heart', 'إحنا', 'Us'], ['sparkle', 'للأبد', 'Forever']],
	places: [['pin', 'هنا', 'Here'], ['couple', 'إحنا الاتنين', 'The two of us'], ['sun', 'مشوار', 'A day out'], ['walk', 'سوا', 'Together']],
	anniversaries: [['plane', 'يلا بينا', 'Let’s go'], ['suitcase', 'الشنط', 'Packed'], ['pin', 'محافظة جديدة', 'A new place'], ['camera', 'صور', 'Snapshots']],
	trip: [['suitcase', 'رحلتنا', 'Our trip'], ['camera', 'صورنا', 'Our photos'], ['pin', 'هنا', 'Here']],
	journal: [['pen', 'بقلمنا', 'In our hand'], ['book', 'دفترنا', 'Our journal'], ['coffee', 'صباحية', 'Mornings'], ['heart', 'يوم بيوم', 'Day by day']],
	draw: [['dress', 'لبس', 'Outfit'], ['dinner', 'عشا', 'Dinner'], ['dice', 'نصيبنا', 'Luck'], ['scooter', 'دليفري', 'Delivery'], ['clapper', 'فيلم', 'A film']],
	movies: [['popcorn', 'فشار', 'Popcorn'], ['clapper', 'أكشن', 'Action'], ['eyes', 'مركزين', 'Glued'], ['love', 'حبيناه', 'Loved it']],
	music: [['music', 'أغنيتنا', 'Our song'], ['heart', 'بتفكرنا', 'Reminds us'], ['sparkle', 'ليلة حلوة', 'A good night']],
	gallery: [['camera', 'كليك', 'Click'], ['family', 'إحنا', 'Us'], ['heart', 'ذكرى', 'A memory'], ['sun', 'أحلى يوم', 'Best day']],
	notes: [['pen', 'كلمتين', 'A few words'], ['letter', 'ليكي', 'For you'], ['smitten', 'بحبك', 'Love you'], ['heart', '♥', '♥']],
	letters: [['letter', 'افتحيه', 'Open me'], ['scroll', 'جواب', 'A letter'], ['heart', 'من القلب', 'From the heart'], ['pen', 'بخط إيدي', 'By hand']],
	family: [['lion', 'فهد', 'Fahd'], ['family', 'إحنا الأربعة', 'The four of us'], ['chick', 'عبد الرحمن', 'Abdulrahman'], ['baby', 'بيتنا', 'Home']],
	member: [['family', 'عيلتنا', 'Family'], ['heart', 'حبيبنا', 'Our dear'], ['star', 'نجم', 'A star']],
	birthday: [['gift', 'هدية', 'A gift'], ['cake', 'تورتة', 'Cake'], ['party', 'هيييه', 'Hooray'], ['sparkle', 'سنة حلوة', 'Happy year']],
	wishes: [['star', 'أمنية', 'A wish'], ['bottle', 'البرطمان', 'The jar'], ['sparkle', 'هتتحقق', 'It’ll come true'], ['moon', 'بالليل', 'At night']],
	settings: [['phone', 'موبايلي', 'My phone'], ['gear', 'ظبط', 'Set up'], ['lock', 'في أمان', 'Safe']],
	search: [['eyes', 'فين؟', 'Where?'], ['book', 'في الحكاية', 'In our story'], ['music', 'أغنية', 'A song'], ['pen', 'في الدفتر', 'In the journal']]
};
const EYEBROW = {
	story: ['حكايتنا', 'Our story'], nights: ['سهراتنا', 'Our nights'], memories: ['ذكرياتنا', 'Our memories'],
	kids: ['ولادنا', 'Our kids'], home: ['بيتنا', 'Our home'], people: ['عيلتنا وناسنا', 'Family & people'], app: ['التطبيق', 'The app']
};
/* steady pseudo-random numbers, so a page's polaroids land the same way every visit */
const rnd = (i, salt) => { const x = Math.sin((i + 1) * 9301 + salt * 49297) * 233280; return x - Math.floor(x); };

/* Where n cards go on a band W×H (card w×h, all in % of the band's width): each tries spots until it overlaps the
   ones already down by at most 35% of a card (the pen's permissive anti-collision), else takes the least crowded spot. */
function scatter(n, W, H, w, h, salt) {
	const put = [];
	for (let i = 0; i < n; i++) {
		let best = null, bestHit = Infinity;
		for (let t = 0; t < 400; t++) {
			const x = w / 2 + 1 + rnd(i * 401 + t, salt) * (W - w - 2);
			const y = h / 2 + 1 + rnd(i * 401 + t, salt + 7) * (H - h - 2);
			const hit = Math.max(0, ...put.map((p) => Math.max(0, w - Math.abs(p.x - x)) * Math.max(0, h - Math.abs(p.y - y)) / (w * h)));
			if (hit < bestHit) { best = { x, y }; bestHit = hit; }
			if (hit <= 0.35 && t > 20) break; // a few tries in, take any spot that's allowed
		}
		put.push(best);
	}
	return put;
}

function polaroids(id, cards) {
	const salt = [...id].reduce((a, c) => a + c.charCodeAt(0), 0);
	const wide = scatter(cards.length, 100, 38, 12.5, 15, salt);
	const phone = scatter(Math.min(cards.length, 4), 100, 70, 27, 32.4, salt + 3);
	return `<div class="pb" aria-hidden="true">${cards.map((c, i) => {
		const r = (rnd(i, salt + 11) * 2 - 1) * 13, s = rnd(i, salt + 13);
		const p = phone[i] || { x: -50, y: 0 };
		const pic = c.photo
			? `<div class="pol__ph">${img(c.photo, '', 'pol__img')}</div>`
			: `<div class="pol__ph pol__ph--dd">${doodle(c.icon, 64)}</div>`;
		return `<figure class="pol${i >= 4 ? ' pol--wide' : ''}"${c.photo ? ' data-media-box' : ''} style="--x:${wide[i].x.toFixed(1)};--y:${wide[i].y.toFixed(1)};--px:${p.x.toFixed(1)};--py:${p.y.toFixed(1)};--r:${r.toFixed(1)}deg;--s:${s.toFixed(2)};--i:${i}">
			${pic}<figcaption>${esc(c.cap)}</figcaption></figure>`;
	}).join('')}</div>`;
}

/** Page heading used on every inner page. opts: icon names for the drawn polaroids (an array), or { icons, photos }. */
export function pageHead(title, sub, crumbs = [], opts = {}) {
	if (Array.isArray(opts)) opts = { icons: opts };
	const id = pageId(), trail = [{ href: 'index.html', ar: 'الرئيسية', en: 'Home' }, ...crumbs];
	const eb = EYEBROW[groupOf(id)];
	const drawn = opts.icons ? opts.icons.map((ic) => (Array.isArray(ic) ? ic : [ic, title, title])) : BAND[id] || [['heart', '♥', '♥'], ['star', 'إحنا', 'Us']];
	// our photos: the page's own, else a couple from the album
	const photos = (opts.photos?.length ? opts.photos : (App.story?.gallery || []).map(firstPhoto)).filter(Boolean)
		.map((ref, n) => ({ ref, n: rnd(n, id.length) })).sort((a, b) => a.n - b.n).slice(0, 2).map((p) => p.ref);
	const cards = drawn.map(([icon, ar, en]) => ({ icon, cap: L(ar, en) }));
	photos.forEach((photo, n) => cards.splice(1 + n * 2, 0, { photo, cap: L('إحنا', 'Us') }));
	return `<header class="ph">
		${opts.band ?? polaroids(id, cards.slice(0, 7))}
		<div class="ph__in">
			<nav class="crumbs" aria-label="${L('أنت هنا', 'You are here')}">${trail.map((c) => `<a href="${c.href}">${esc(c.ar ? L(c.ar, c.en) : t(c.label))}</a>`).join('<span aria-hidden="true">/</span>')}</nav>
			${eb ? `<p class="ph__eyebrow">${esc(L(...eb) === title ? L('حكاية حبنا', 'Our love story') : L(...eb))}</p>` : ''}
			<h1 class="ph__title">${esc(title)}</h1>
			${sub ? `<p class="ph__sub">${esc(sub)}</p>` : ''}
		</div>
	</header>`;
}

/** "More to see" links at the foot of a page. */
export function related(ids) {
	return `<aside class="related wrap" aria-label="${L('كمان', 'More')}"><h2 class="related__h">${Y('كمّل الحكاية', 'كمّلي الحكاية', 'Keep exploring')}</h2><div class="related__grid">
		${ids.map((id) => PAGES.find((p) => p.id === id)).filter(Boolean).map((p) => `<a class="related__card reveal" href="${p.href}">${icon(p.ic, 26)}<b>${esc(L(p.ar, p.en))}</b><small>${esc(L(p.dar || '', p.den || ''))}</small><span aria-hidden="true">${App.arrow}</span></a>`).join('')}
	</div></aside>`;
}

export function reveal(root) {
	const els = $$('.reveal:not(.is-in)', root);
	if (!('IntersectionObserver' in window) || REDUCE) return els.forEach((e) => e.classList.add('is-in'));
	const io = new IntersectionObserver((entries) => {
		for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
	}, { rootMargin: '0px 0px -10% 0px', threshold: 0.04 });
	els.forEach((e) => io.observe(e));
}

/* A tapped photo opens big, as a gallery of every photo shown with it (a moment's wall, an open pile in the album): the
   arrows (or ← →, or a swipe) go from one to the next in the reading direction, ▶ plays them as a slideshow with a line
   filling up to the next one, and ✕, Esc or a tap on the dark around them closes it. Photos not fetched yet are fetched
   as they come up, the next ones a step ahead. */
function lightbox(root) {
	if (root.dataset.lb) return;
	root.dataset.lb = '1';
	root.addEventListener('click', (e) => {
		const el = e.target.closest('img.zoom');
		if (!el || (!el.src && !el.dataset.m)) return;
		// the set: every zoomable photo on show beside it (hidden piles in the album don't count)
		const all = $$('img.zoom', root).filter((x) => x.dataset.m || x.src).filter((x) => x === el || x.offsetParent !== null);
		let i = Math.max(0, all.indexOf(el));
		const cap = (x) => x.closest('figure')?.querySelector('figcaption')?.textContent.trim() || x.alt || '';
		const src = (x) => (x.src ? Promise.resolve(x.src) : mediaURL(x.dataset.m));
		const many = all.length > 1;
		const rtl = document.documentElement.dir === 'rtl';
		const box = document.createElement('div');
		box.className = 'lightbox lb';
		box.setAttribute('role', 'dialog');
		box.setAttribute('aria-modal', 'true');
		box.setAttribute('aria-label', L('الصور', 'Photos'));
		box.innerHTML = `
			<button type="button" class="lb__x" aria-label="${Y('اقفل', 'اقفلي', 'Close')}">✕</button>
			<figure class="lb__fig"><span class="lb__frame"><img class="lb__img" alt=""></span><figcaption class="lb__cap" dir="auto"></figcaption></figure>
			${many ? `<button type="button" class="lb__go lb__go--prev" aria-label="${L('الصورة اللي قبل', 'Previous photo')}"><span aria-hidden="true">${rtl ? '→' : '←'}</span></button>
			<button type="button" class="lb__go lb__go--next" aria-label="${L('الصورة اللي بعد', 'Next photo')}"><span aria-hidden="true">${rtl ? '←' : '→'}</span></button>
			<div class="lb__bar">
				<button type="button" class="lb__play" aria-pressed="false"><span class="lb__play-ic" aria-hidden="true">▶</span><span class="lb__play-tx">${L('عرض الصور', 'Slideshow')}</span></button>
				<span class="lb__n" aria-live="polite"></span>
			</div>
			<span class="lb__time" aria-hidden="true"><i></i></span>` : ''}`;
		const im = $('.lb__img', box), capEl = $('.lb__cap', box), n = $('.lb__n', box), play = $('.lb__play', box), time = $('.lb__time i', box);
		let token = 0;
		const show = (k, dir = 0) => {
			i = (k + all.length) % all.length;
			const me = ++token, x = all[i];
			box.classList.remove('is-in', 'from-next', 'from-prev');
			if (dir) box.classList.add(dir > 0 ? 'from-next' : 'from-prev');
			box.classList.add('is-loading');
			src(x).then((u) => {
				if (me !== token) return;
				im.onload = () => { if (me !== token) return; box.classList.remove('is-loading'); void im.offsetWidth; box.classList.add('is-in'); };
				im.src = u;
				im.alt = x.alt || '';
			}).catch(() => { if (me === token) box.classList.remove('is-loading'); });
			const c = cap(x);
			capEl.textContent = c;
			capEl.hidden = !c;
			if (n) n.textContent = L(`${num(i + 1)} من ${num(all.length)}`, `${i + 1} of ${all.length}`);
			// the next two a step ahead
			for (const d of [1, 2, -1]) { const y = all[(i + d + all.length) % all.length]; if (y && !y.src && y.dataset.m) mediaURL(y.dataset.m).catch(() => {}); }
			if (playing) restartTimer();
		};
		/* the slideshow */
		const EVERY = 4000;
		let playing = false, timer = 0;
		const restartTimer = () => {
			clearTimeout(timer);
			if (!time) return;
			time.style.transition = 'none'; time.style.transform = 'scaleX(0)'; void time.offsetWidth;
			time.style.transition = `transform ${EVERY}ms linear`; time.style.transform = 'scaleX(1)';
			timer = setTimeout(() => show(i + 1, 1), EVERY);
		};
		const setPlay = (on) => {
			playing = on;
			box.classList.toggle('is-playing', on);
			if (!play) return;
			play.setAttribute('aria-pressed', String(on));
			$('.lb__play-ic', play).textContent = on ? '❚❚' : '▶';
			$('.lb__play-tx', play).textContent = on ? L('وقّف', 'Stop') : L('عرض الصور', 'Slideshow');
			if (on) restartTimer(); else { clearTimeout(timer); if (time) { time.style.transition = 'none'; time.style.transform = 'scaleX(0)'; } }
		};
		const step = (d) => show(i + d, d);
		const close = () => { clearTimeout(timer); box.remove(); document.removeEventListener('keydown', onKey); el.focus?.({ preventScroll: true }); };
		const onKey = (k) => {
			if (k.key === 'Escape') close();
			else if (many && (k.key === 'ArrowRight' || k.key === 'ArrowLeft')) { k.preventDefault(); step((k.key === 'ArrowRight') !== rtl ? 1 : -1); }
			else if (many && k.key === ' ' && k.target === document.body) { k.preventDefault(); setPlay(!playing); }
		};
		box.addEventListener('click', (k) => {
			if (k.target.closest('.lb__go--next')) step(1);
			else if (k.target.closest('.lb__go--prev')) step(-1);
			else if (k.target.closest('.lb__play')) setPlay(!playing);
			else if (k.target.closest('.lb__x') || !k.target.closest('.lb__frame, .lb__bar, .lb__cap')) close();
		});
		// a swipe across the photo goes on (or back)
		let sx = 0, sy = 0;
		box.addEventListener('touchstart', (t) => { sx = t.touches[0].clientX; sy = t.touches[0].clientY; }, { passive: true });
		box.addEventListener('touchend', (t) => {
			if (!many) return;
			const dx = t.changedTouches[0].clientX - sx, dy = t.changedTouches[0].clientY - sy;
			if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) step((dx < 0) !== rtl ? 1 : -1);
		}, { passive: true });
		document.addEventListener('keydown', onKey);
		document.body.append(box);
		show(i);
		$('.lb__x', box).focus();
	});
}

function floatHearts() {
	if (REDUCE) return;
	const box = document.createElement('div');
	box.className = 'hearts';
	box.setAttribute('aria-hidden', 'true');
	box.innerHTML = Array.from({ length: innerWidth < 600 ? 9 : 14 }, () =>
		`<span style="--x:${rand(0, 100)}%;--s:${rand(12, 28)}px;--d:${rand(12, 24)}s;--delay:-${rand(0, 24)}s;--o:${rand(0.12, 0.4)};--drift:${rand(-60, 60)}px;--r:${rand(-60, 60)}deg">♥</span>`).join('');
	document.body.prepend(box);
}

boot();
