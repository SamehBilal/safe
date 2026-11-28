import { num, L, REDUCE } from './shell.js';

/* One big countdown digit, after Stijn Van Minnebruggen's «Kinetic countdown (CSS only)» (codepen.io/donotfold):
   the digit is cut into horizontal strips, and when it changes each strip lets the old number go and slides the new
   one up into place a beat after the strip above it, trailing echoes as it comes — so one number smears into the
   next. In the site's own letters and colours, Arabic numerals in Arabic; with «reduce motion» it just changes.
   kinetic(host) puts a digit in host and returns set(n): the next number (or any short text, like ♥).
   eve(target, opt) counts the last ten seconds to `target` (a Date) across the whole screen, if the page is open
   then: opt.title over it, opt.done the words at zero, then opt.after() (say, reload the page for the day). */

const S = 7;   // strips

export function kinetic(host, first = '') {
	const el = document.createElement('span');
	el.className = 'kn';
	el.setAttribute('aria-hidden', 'true');
	el.innerHTML = `<span class="kn-size"></span>${Array.from({ length: S }, (_, i) => `<span class="kn-s" style="--t:${(i * 100) / S}%;--b:${((S - i - 1) * 100) / S}%"><span class="kn-d"></span></span>`).join('')}`;
	host.append(el);
	const size = el.querySelector('.kn-size'), ds = [...el.querySelectorAll('.kn-d')];
	let now = null;
	const txt = (n) => (typeof n === 'number' ? num(n) : String(n));
	const set = (n) => {
		const t = txt(n);
		if (t === now) return;
		const was = now;
		now = t;
		size.textContent = t;
		ds.forEach((d, i) => {
			if (REDUCE) { d.textContent = t; return; }
			const wait = i * 34;
			// the old number lets go, strip by strip from the top…
			const out = was ? d.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-38%) scaleY(.7)', opacity: 0 }], { duration: 150, delay: wait, easing: 'ease-in', fill: 'forwards' }) : null;
			// …and the new one comes up from below with its echoes behind it
			const come = () => {
				d.textContent = t;
				d.animate([
					{ transform: 'translateY(60%) scaleY(1.5)', opacity: 0, textShadow: '0 .2em 0 var(--kn-echo), 0 .4em 0 var(--kn-echo2)' },
					{ transform: 'translateY(-6%) scaleY(.95)', opacity: 1, textShadow: '0 .12em 0 var(--kn-echo), 0 .24em 0 var(--kn-echo2)', offset: .7 },
					{ transform: 'none', opacity: 1, textShadow: '.05em .05em 0 var(--kn-shade)' }
				], { duration: 340, delay: out ? 0 : wait, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
			};
			if (out) out.finished.then(() => { out.cancel(); come(); }); else come();
		});
	};
	if (first !== '') set(first);
	return set;
}

export function eve(target, opt = {}) {
	const t = +target;
	const startIn = t - Date.now() - 10000;
	if (t <= Date.now() || startIn > 864e5) return () => {};
	let tick = 0, box = null;
	const timer = setTimeout(() => {
		box = document.createElement('div');
		box.className = 'kn-eve';
		box.setAttribute('role', 'timer');
		box.innerHTML = `<button class="kn-eve__x" type="button" aria-label="${L('اقفل', 'Close')}">✕</button><p class="kn-eve__t">${opt.title || ''}</p><span class="kn-eve__n"></span><p class="kn-eve__done" hidden>${opt.done || ''}</p>`;
		document.body.append(box);
		const set = kinetic(box.querySelector('.kn-eve__n'));
		box.querySelector('.kn-eve__x').onclick = () => { clearInterval(tick); box.remove(); };
		const step = () => {
			const left = Math.ceil((t - Date.now()) / 1000);
			if (left > 0) { set(Math.min(left, 10)); return; }
			clearInterval(tick);
			set('♥');
			box.classList.add('is-zero');
			box.querySelector('.kn-eve__done').hidden = false;
			setTimeout(() => opt.after?.(), 2600);
		};
		step();
		tick = setInterval(step, 200);
	}, Math.max(0, startIn));
	return () => { clearTimeout(timer); clearInterval(tick); box?.remove(); };
}
