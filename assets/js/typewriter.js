import { App } from './shell.js';

/* A typewriter to write letters on, after Rob's «Typewriter Typebars» (codepen.io/Sensiblemnd): an old portable
   machine seen from the front — the carriage with its paper and roller on top, the basket of typebars fanned out
   under the type guide, and the round keys below. Every letter typed swings its bar up to strike the paper, the
   carriage steps along with each one and slides back on a new line; hit two neighbouring bars too fast and they
   tangle and stay up, jammed, till they're tapped free. Drawn in ink like the rest of the site; the keys are the
   Arabic layout in Arabic and QWERTY in English, and the carriage moves the way that language is written.
   The paper is the letter's own <textarea> (see-through over a copy of the text typed on the paper), so the phone's
   keyboard, pasting and editing all work as usual; tapping a key types it too. On a phone only the paper and the
   bars show. With «reduce motion» the bars and the carriage keep still.
   typewriter(textarea) builds the machine around the textarea and returns { pull, reset }: pull() rolls the page out
   of the machine (for when the letter is sent), reset() clears the paper. */

const REDUCE = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const ROWS = {
	ar: ['ضصثقفغعهخحجد', 'شسيبلاتنمكط', 'ئءؤرىةوزظذ'],
	en: ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function typewriter(ta) {
	const ar = App.lang === 'ar';
	const rows = ROWS[ar ? 'ar' : 'en'];
	const keys = rows.join('');
	const N = keys.length;
	// a key's bar: its place among the keys; anything else (numbers, marks, the other language) gets one by its code
	const barOf = (ch) => { const i = keys.indexOf(ch.toLowerCase()); return i >= 0 ? i : (ch.codePointAt(0) * 7) % N; };

	// a <label> around the machine would send every click to its first key, so it becomes a plain box (the label's
	// words name the paper instead)
	const lab = ta.closest('label');
	if (lab) {
		if (!ta.getAttribute('aria-label')) ta.setAttribute('aria-label', lab.querySelector('span')?.textContent || '');
		const box = document.createElement('div');
		box.className = lab.className;
		box.append(...lab.childNodes);
		lab.replaceWith(box);
	}
	const tw = document.createElement('div');
	tw.className = `twr${REDUCE ? ' is-still' : ''}`;
	tw.dir = ar ? 'rtl' : 'ltr';
	tw.innerHTML = `
		<div class="twr-carriage"><div class="twr-shift">
			<i class="twr-knob" aria-hidden="true"></i>
			<div class="twr-paper"><div class="twr-type" aria-hidden="true"></div></div>
			<i class="twr-roll" aria-hidden="true"></i>
			<i class="twr-knob" aria-hidden="true"></i>
		</div></div>
		<div class="twr-body">
			<div class="twr-basket" aria-hidden="true">
				<i class="twr-guide"></i>
				${Array.from({ length: N }, (_, i) => `<i class="twr-bar" style="--a:${(-78 + (156 * i) / (N - 1)).toFixed(1)}deg"></i>`).join('')}
				<b class="twr-jam" hidden>${ar ? 'اتشبكوا — دوس عليهم' : 'Jammed — tap to free'}</b>
			</div>
			<div class="twr-keys" aria-hidden="true">
				${rows.map((r) => `<div class="twr-row">${[...r].map((c) => `<button type="button" tabindex="-1" class="twr-key" data-k="${esc(c)}">${esc(c)}</button>`).join('')}</div>`).join('')}
				<div class="twr-row"><button type="button" tabindex="-1" class="twr-key twr-key--wide" data-k="\n">${ar ? 'سطر' : 'return'}</button><button type="button" tabindex="-1" class="twr-key twr-key--space" data-k=" "></button><button type="button" tabindex="-1" class="twr-key twr-key--wide" data-k="back">${ar ? 'رجوع' : 'back'}</button></div>
			</div>
		</div>`;
	ta.before(tw);
	ta.classList.add('twr-ta');
	$('.twr-paper', tw).append(ta);
	function $(s, el) { return el.querySelector(s); }

	const bars = [...tw.querySelectorAll('.twr-bar')];
	const type = $('.twr-type', tw), shift = $('.twr-shift', tw), jamNote = $('.twr-jam', tw);
	let last = { i: -9, t: 0 }, jammed = [];

	const strike = (ch) => {
		if (REDUCE || jammed.length) return;
		const i = barOf(ch), now = performance.now();
		// two neighbouring bars hit too close together tangle at the guide
		if (Math.abs(i - last.i) <= 1 && i !== last.i && now - last.t < 70) {
			jammed = [bars[i], bars[last.i]];
			for (const b of jammed) { b.classList.remove('is-hit'); b.classList.add('is-jam'); }
			jamNote.hidden = false;
			return;
		}
		last = { i, t: now };
		const b = bars[i];
		b.classList.remove('is-hit'); void b.offsetWidth; b.classList.add('is-hit');
	};
	$('.twr-basket', tw).addEventListener('click', () => {
		for (const b of jammed) b.classList.remove('is-jam');
		jammed = []; jamNote.hidden = true;
	});

	// the paper: the text typed so far, the last letter just struck, and the carriage stepped along its line
	let prev = ta.value, retT = 0;
	const paint = () => {
		const v = ta.value;
		// what was just typed: at the end it's inked fresh on the paper; anywhere, its bar strikes
		const fresh = v.length > prev.length && v.startsWith(prev) ? v.slice(prev.length) : '';
		const at = ta.selectionStart || 0;
		const typed = v.length === prev.length + 1 ? v[at - 1] || '' : '';
		const head = fresh ? v.slice(0, -fresh.length) : v;
		type.innerHTML = `${esc(head)}${fresh ? `<span class="twr-new">${esc(fresh)}</span>` : ''}<i class="twr-caret"></i>​`;
		const line = v.slice(v.lastIndexOf('\n') + 1).length;
		const w = tw.clientWidth || 600;
		// how far the carriage may travel: well past the paper on a wide screen, only the room beside it on a phone
		const room = w < 560 ? Math.max(0, (w - $('.twr-paper', tw).offsetWidth) / 2 - 4) : w * 0.35;
		const step = Math.min(room, line * 9);
		shift.style.setProperty('--x', `${(ar ? step : -step).toFixed(0)}px`);
		const paper = $('.twr-paper', tw);
		paper.scrollTop = paper.scrollHeight;
		// a new line slides the carriage back slowly; any other letter strikes its bar
		if (typed === '\n') { tw.classList.add('is-ret'); clearTimeout(retT); retT = setTimeout(() => tw.classList.remove('is-ret'), 500); }
		else if (typed && typed !== ' ') strike(typed);
		prev = v;
	};
	ta.addEventListener('input', paint);

	// tapping a key types it where the cursor is
	$('.twr-keys', tw).addEventListener('pointerdown', (e) => e.preventDefault());
	$('.twr-keys', tw).addEventListener('click', (e) => {
		const k = e.target.closest('.twr-key');
		if (!k) return;
		const a = ta.selectionStart ?? ta.value.length, z = ta.selectionEnd ?? a;
		if (k.dataset.k === 'back') {
			const from = a === z ? Math.max(0, a - 1) : a;
			ta.setRangeText('', from, z, 'end');
		} else ta.setRangeText(k.dataset.k, a, z, 'end');
		k.classList.remove('is-down'); void k.offsetWidth; k.classList.add('is-down');
		ta.dispatchEvent(new Event('input', { bubbles: true }));
	});
	paint();

	return {
		/* the page rolls up out of the machine */
		pull: () => new Promise((res) => {
			if (REDUCE) return res();
			tw.classList.add('is-out');
			setTimeout(() => { tw.classList.remove('is-out'); res(); }, 900);
		}),
		reset: () => { prev = ''; paint(); }
	};
}
