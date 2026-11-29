/* Words that swell as you come near them, after Pavel Laptev's «Proximity Type · Reactive CSS» (codepen.io/Maseone):
   every piece of the text measures how close the pointer (or a finger dragging across) is, and the closer it is the
   bigger, warmer and brighter it gets, with a glow, settling back as you move on.
   Arabic letters are joined, so Arabic swells a word at a time; Latin text a letter at a time. Each piece keeps the
   page's own lettering; the swell is its size, colour and glow. With «reduce motion» the words stay as they are.
   prox(el, opt) splits el's text into pieces and returns stop(); opt: { zone: where the pointer is listened for
   (default el's parent), r: how near starts to count, in px, hot: the colour it warms to }. */

const REDUCE = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const ARABIC = /[؀-ۿ]/;

function split(el) {
	const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
	const texts = [];
	while (walk.nextNode()) if (walk.currentNode.nodeValue.trim()) texts.push(walk.currentNode);
	for (const t of texts) {
		const v = t.nodeValue;
		const parts = ARABIC.test(v) ? v.split(/(\s+)/) : [...v];
		const frag = document.createDocumentFragment();
		for (const p of parts) {
			if (!p) continue;
			if (/^\s+$/.test(p) || p === '·') { frag.append(p); continue; }   // spaces and the dots between words stay put
			const s = document.createElement('span');
			s.className = 'px';
			s.textContent = p;
			frag.append(s);
		}
		t.replaceWith(frag);
	}
	return [...el.querySelectorAll('.px')];
}

export function prox(el, opt = {}) {
	if (!el || REDUCE) return () => {};
	el.classList.add('px-on');
	if (opt.hot) el.style.setProperty('--px-hot', opt.hot);
	const pieces = split(el);
	const zone = opt.zone || el.parentElement;
	let x = -1e4, y = -1e4, raf = 0;
	const paint = () => {
		raf = 0;
		const R = opt.r || Math.max(90, parseFloat(getComputedStyle(el).fontSize) * 2.2);
		for (const p of pieces) {
			const b = p.getBoundingClientRect();
			const d = Math.hypot(b.left + b.width / 2 - x, b.top + b.height / 2 - y);
			const c = Math.max(0, 1 - d / R);
			p.style.setProperty('--c', (c * c * (3 - 2 * c)).toFixed(3));   // eased: gentle at the edge, full up close
		}
	};
	const at = (cx, cy) => { x = cx; y = cy; if (!raf) raf = requestAnimationFrame(paint); };
	const move = (e) => at(e.clientX, e.clientY);
	const touch = (e) => { const t = e.touches[0]; if (t) at(t.clientX, t.clientY); };
	const away = () => at(-1e4, -1e4);
	zone.addEventListener('pointermove', move);
	zone.addEventListener('pointerleave', away);
	zone.addEventListener('touchmove', touch, { passive: true });
	zone.addEventListener('touchstart', touch, { passive: true });
	zone.addEventListener('touchend', away);
	return () => {
		zone.removeEventListener('pointermove', move);
		zone.removeEventListener('pointerleave', away);
		zone.removeEventListener('touchmove', touch);
		zone.removeEventListener('touchstart', touch);
		zone.removeEventListener('touchend', away);
		cancelAnimationFrame(raf);
	};
}
