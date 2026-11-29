/* The figure on «لبس الليلة» in our room (secret.js): the inverted-triangle woman from the body-shapes drawing we chose
   (cut out of it, her swimsuit turned into a plain beige one, her skin tinted — sealed with the room's photos as
   `figure-base`), and whatever's chosen for tonight drawn on her. Each outfit piece in secret.json names its `look`;
   LOOKS draws it in the picture's own pixels (266×880), so it sits where her shoulders, bust, waist, wrists and ankles
   are. A set covers the beige swimsuit first; her arms are drawn again over what she wears, so her hands stay on top.
   A look we don't know is simply not drawn (the label still shows it). */

const INK = '#5b3a2e', SKIN = '#fae2d2', GOLD = '#d4a017';
const [W, H] = [266, 880];
const K = 584 / H, X0 = 300 - (W * K) / 2, Y0 = 8;
/** where a point of her picture lands in the 600×600 drawing (for the labels' lines) */
export const at = (u, v) => [Math.round(X0 + u * K), Math.round(Y0 + v * K)];

/* her, in the picture's pixels */
const SUIT = 'M118 170 C108 190 90 210 86 238 C84 260 92 276 98 286 C100 296 100 306 100 314 C96 334 88 352 85 370 C110 398 136 424 155 444 C176 424 200 396 212 364 C206 344 198 326 198 312 C198 300 200 290 202 282 C210 270 216 256 212 240 C208 214 188 190 172 170 C168 200 162 236 157 264 C150 234 132 198 118 170 Z';
const ARM_L = 'M42 178 L64 176 L86 228 L80 300 L76 350 L84 378 L102 392 L106 452 L84 458 L66 418 L56 392 L40 340 L30 300 L34 240 Z';
const ARM_R = 'M222 176 L242 178 L254 240 L262 300 L254 350 L238 384 L218 400 L214 452 L188 450 L190 406 L206 384 L222 350 L228 300 L214 240 Z';
const BRA = 'M86 236 C88 266 112 290 146 280 L156 268 L166 280 C190 292 212 270 214 244 C206 226 190 220 178 226 C168 232 162 248 156 262 C150 248 142 230 130 224 C116 218 96 222 86 236 Z';
const STRAPS = 'M100 228 L118 172 M204 230 L172 172';
const BRIEF = 'M88 370 C110 380 140 384 156 384 C172 384 196 378 212 364 C206 398 182 426 158 444 L152 444 C124 426 100 400 88 370 Z';
const cover = `<path d="${SUIT}" fill="${SKIN}"/><path d="M96 286 C112 292 132 288 146 280 M168 280 C180 290 196 290 204 282" fill="none" stroke="${INK}" stroke-width="1.6" opacity=".55"/>`;

const chain = (d, w = 3) => `<path d="${d}" fill="none" stroke="${GOLD}" stroke-width="${w}" stroke-dasharray="3 2" stroke-linecap="round"/>`;
const butterfly = (x, y, s = 1, c = GOLD) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0 C-6 -8 -10 -4 -8 0 C-10 4 -6 7 0 1 C6 7 10 4 8 0 C10 -4 6 -8 0 0 Z" fill="${c}" stroke="${INK}" stroke-width=".7"/></g>`;
const coins = (pts, r = 3.4) => pts.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${GOLD}" stroke="${INK}" stroke-width=".7"/>`).join('');
const along = (x0, x1, y0, y1, n, sag = 0) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag]; });
/* a ruffled hem from x0 to x1 at y, as little scallops */
const ruffle = (x0, x1, y, n = 10, d = 10) => { const w = (x1 - x0) / n; let s = ''; for (let i = 0; i < n; i++) s += ` Q${(x0 + w * (i + 0.5)).toFixed(1)} ${y + d} ${(x0 + w * (i + 1)).toFixed(1)} ${y}`; return s; };

/* each look: whether it covers the swimsuit, what goes behind her, what she wears (under her arms), what goes over
   everything (jewellery on her arms, hands and ankles), all in the picture's pixels */
const LOOKS = {
	'ruffle-dress': { cover: 1, wear: () => {
		const red = '#c62828', dark = '#8e1b1b';
		return `<path d="M98 238 L118 172 M206 240 L172 172" stroke="${red}" stroke-width="4"/>
		<path d="M86 236 C110 226 140 240 156 262 C170 240 196 226 214 240 C216 262 208 278 202 290 C198 300 196 310 198 318 C214 370 230 440 240 506${ruffle(240, 70, 506, 11, 12)} C80 440 92 370 100 318 C100 310 98 300 96 290 C88 278 82 262 86 236 Z" fill="${red}" stroke="${dark}" stroke-width="2"/>
		<path d="M100 318 C130 328 170 328 198 318" fill="none" stroke="${dark}" stroke-width="1.6"/>
		<path d="M84 440 C120 456 190 456 228 440" fill="none" stroke="${dark}" stroke-width="1.4" opacity=".6"/>
		<path d="M76 482${ruffle(76, 234, 482, 10, 9)}" fill="none" stroke="${dark}" stroke-width="1.4" opacity=".7"/>`; } },
	'lace-body': { cover: 1, wear: () => `<rect x="0" y="168" width="${W}" height="640" fill="url(#sx-lace)" mask="url(#sx-her)"/>
		<path d="M122 170 C134 196 176 196 182 170" fill="none" stroke="#111" stroke-width="3"/>
		<path d="${BRA}" fill="none" stroke="#111" stroke-width="2" opacity=".6"/>`, arms: () => `<rect x="0" y="168" width="${W}" height="300" fill="url(#sx-lace)" mask="url(#sx-her)" clip-path="url(#sx-arms)"/>` },
	dance: { cover: 1, wear: () => {
		const tq = '#1aa6a6', dk = '#0b6b6b';
		return `<path d="M90 372 C70 480 60 620 64 792 L150 792 C150 620 154 500 156 446 C158 500 166 620 170 792 L242 792 C246 620 236 480 212 366 Z" fill="${tq}" opacity=".42" stroke="${dk}" stroke-width="1.2"/>
		<path d="${STRAPS}" stroke="${tq}" stroke-width="4"/>
		<path d="${BRA}" fill="${tq}" stroke="${dk}" stroke-width="2"/>${coins(along(90, 146, 262, 286, 6, 6))}${coins(along(168, 210, 286, 258, 5, 6))}
		<path d="M86 358 C110 372 140 376 156 376 C172 376 196 370 214 354 L216 374 C196 390 172 394 156 394 C140 394 110 390 84 376 Z" fill="${tq}" stroke="${dk}" stroke-width="2"/>
		<path d="M128 394 C140 430 172 430 184 394 Z" fill="${tq}" stroke="${dk}" stroke-width="1.6"/>
		${coins(along(86, 214, 382, 380, 15, 12), 4)}`; } },
	bride: { cover: 1, back: () => `<path d="M118 30 C60 100 26 300 30 470 C70 478 100 468 112 452 C108 330 112 180 150 26 C188 180 194 330 192 452 C204 468 234 478 270 470 C274 300 240 100 186 30 Z" fill="#ffffff" opacity=".82" stroke="#ece7df" stroke-width="1.6"/>`,
		wear: () => `<path d="${STRAPS}" stroke="#fff" stroke-width="3.4" fill="none"/><path d="${BRA}" fill="#fffdf8" stroke="#bfb6aa" stroke-width="2"/>
		<path d="M92 244 C110 262 134 262 148 254 M164 254 C178 262 198 262 210 248" fill="none" stroke="#d8cfc2" stroke-dasharray="2 3"/>
		<path d="${BRIEF}" fill="#fffdf8" stroke="#bfb6aa" stroke-width="2"/>
		<path d="M98 388 L100 516 M206 380 L204 512" stroke="#e8e2d8" stroke-width="2"/>
		<path d="M86 518 C104 528 130 528 146 520 M158 520 C176 528 200 528 218 514" fill="none" stroke="#fffdf8" stroke-width="10" stroke-linecap="round"/>
		<path d="M86 518 C104 528 130 528 146 520 M158 520 C176 528 200 528 218 514" fill="none" stroke="#bfb6aa" stroke-width="1.2" stroke-dasharray="2 2"/>`,
		head: () => `<path d="M112 54 C126 26 176 26 194 56" fill="none" stroke="#f4f0ea" stroke-width="7" stroke-linecap="round"/>${coins(along(116, 190, 48, 50, 7, -18), 2.8)}` },
	harness: { cover: 1, wear: () => {
		const k = '#1b1b1f';
		return `<path d="${STRAPS}" stroke="${k}" stroke-width="3.4" fill="none"/><path d="${BRA}" fill="${k}"/><path d="${BRIEF}" fill="${k}"/>
		<path d="M132 156 C144 166 160 166 172 154" fill="none" stroke="${k}" stroke-width="8" stroke-linecap="round"/>
		<path d="M154 164 L156 350 M96 290 C130 302 176 302 204 288 M100 320 C130 330 170 330 198 320 M98 290 L100 320 M202 288 L198 320 M140 164 L96 240 M168 164 L210 240" fill="none" stroke="${k}" stroke-width="4"/>
		<circle cx="155" cy="298" r="6" fill="none" stroke="#c0c0c8" stroke-width="2.4"/><circle cx="153" cy="164" r="5" fill="none" stroke="#c0c0c8" stroke-width="2.4"/>
		<path d="M90 384 C104 372 118 400 102 440 M210 376 C196 366 184 396 200 436" fill="none" stroke="${k}" stroke-width="4"/>`; },
		head: () => '<path d="M124 80 C132 70 150 72 156 82 C162 74 184 74 190 86 C190 98 176 102 166 98 C160 96 158 92 156 90 C152 94 148 98 138 98 C126 96 120 90 124 80 Z" fill="#1b1b1f"/><path d="M126 82 L104 76 M188 86 L212 82" stroke="#1b1b1f" stroke-width="3"/>' },
	'gold-chains': { over: () => `${chain('M126 172 C136 220 172 220 180 172')}${chain('M118 176 C128 264 180 266 188 176')}${chain('M156 268 L156 334', 2.4)}
		${chain('M100 314 C130 332 172 332 198 314')}${chain('M88 370 C120 400 186 400 212 362')}${coins([[155, 214], [155, 262], [156, 338], [152, 394]], 4)}` },
	/* round her left thigh, with little chains and butterflies hanging from it */
	'thigh-chain': { over: () => `${chain('M86 516 C104 530 132 532 150 520', 3)}${chain('M88 530 C106 542 130 544 148 534', 2.2)}${[[95, 527, 16], [108, 532, 24], [121, 533, 18], [134, 531, 24], [145, 526, 14]].map(([x, y, l]) => chain(`M${x} ${y} L${x} ${y + l}`, 1.6) + butterfly(x, y + l + 4, 0.75)).join('')}` },
	'arm-chain': { over: () => `${chain('M44 222 C54 236 74 238 84 226', 3)}${chain('M42 238 C54 250 72 250 82 240', 2.2)}${butterfly(62, 240, 1.1)}` },
	cuffs: { over: () => {
		const k = '#1b1b1f';
		return `<path d="M58 374 L84 378 L82 394 L56 390 Z M208 378 L236 372 L238 388 L210 394 Z" fill="${k}"/>
		<circle cx="70" cy="386" r="4" fill="none" stroke="#c0c0c8" stroke-width="2"/><circle cx="223" cy="385" r="4" fill="none" stroke="#c0c0c8" stroke-width="2"/>`; },
		wear: () => '<path d="M100 302 C130 314 170 314 198 302 L198 320 C170 332 130 332 100 320 Z" fill="#1b1b1f"/><circle cx="150" cy="322" r="5" fill="none" stroke="#c0c0c8" stroke-width="2.2"/>' },
	cymbals: { over: () => coins([[90, 446], [100, 440], [194, 446], [204, 440]], 4.6) },
	'pearl-thong': { wear: () => {
		const pts = [...along(88, 212, 366, 360, 15, 14), ...Array.from({ length: 7 }, (_, i) => [154 + (i % 2 ? 1 : -1), 384 + i * 9])];
		return pts.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.8" fill="#fffaf0" stroke="#b9ab95" stroke-width="1"/>`).join(''); } },
	'butterfly-anklet': { over: () => `${chain('M78 766 C86 780 100 780 108 766', 2.6)}${butterfly(92, 778, 0.8)}${butterfly(101, 774, 0.6)}` },
	'coin-anklet': { over: () => `${chain('M162 776 C170 790 180 790 188 776', 2.6)}${coins(along(164, 186, 784, 784, 5, 3), 2.8)}` },
	/* a black bodystocking of big oval holes from the bust to the ankles, on two thin straps; her arms stay bare */
	'fishnet-body': { cover: 1, wear: () => `<defs><pattern id="sx-fishnet" width="22" height="28" patternUnits="userSpaceOnUse"><rect width="22" height="28" fill="#111"/><ellipse cx="11" cy="14" rx="8.4" ry="11.6" fill="${SKIN}"/></pattern></defs>
		<rect x="0" y="232" width="${W}" height="560" fill="url(#sx-fishnet)" mask="url(#sx-her)"/>
		<path d="${BRA}" fill="url(#sx-fishnet)" stroke="#111" stroke-width="3"/>
		<path d="${STRAPS}" stroke="#111" stroke-width="2.4" fill="none"/>` },
	/* the nurse: a white halter mini-dress trimmed in red with a red-cross apron, open at the waist, white stockings on
	   garters, a red choker and the cap with its cross */
	nurse: { cover: 1, wear: () => {
		const red = '#c62828', line = '#c9c2b8';
		return `<path d="M118 170 L100 236 M172 170 L206 240" stroke="#fff" stroke-width="5"/>
		<rect x="0" y="536" width="${W}" height="262" fill="#ffffff" opacity=".72" mask="url(#sx-her)"/>
		<rect x="0" y="532" width="${W}" height="14" fill="#ffffff" mask="url(#sx-her)"/>
		<path d="M104 468 L106 538 M126 470 L126 538 M184 470 L184 538 M206 466 L204 538" stroke="#fff" stroke-width="2.4"/>
		<path d="M86 236 C110 226 140 240 156 262 C170 240 196 226 214 240 C216 262 208 278 202 290 C198 300 196 310 198 318 C210 360 220 420 226 468 L84 468 C90 420 100 360 100 318 C100 310 98 300 96 290 C88 278 82 262 86 236 Z" fill="#ffffff" stroke="${line}" stroke-width="1.6"/>
		<ellipse cx="104" cy="326" rx="9" ry="20" fill="${SKIN}"/><ellipse cx="198" cy="326" rx="9" ry="20" fill="${SKIN}"/>
		<path d="M86 238 C110 228 140 242 156 264 C170 242 196 228 214 242" fill="none" stroke="${red}" stroke-width="4"/>
		<path d="M226 468${ruffle(226, 84, 468, 10, 9)}" fill="none" stroke="${red}" stroke-width="3"/>
		<path d="M118 396 L194 396 L198 452 C176 462 136 462 114 452 Z" fill="#fff" stroke="${red}" stroke-width="3"/>
		<path d="M150 410 L162 410 L162 418 L170 418 L170 430 L162 430 L162 438 L150 438 L150 430 L142 430 L142 418 L150 418 Z" fill="${red}"/>
		<path d="M132 156 C144 166 160 166 172 154" fill="none" stroke="${red}" stroke-width="6" stroke-linecap="round"/>`; },
		head: () => '<path d="M122 46 L190 46 L182 20 L130 20 Z" fill="#fff" stroke="#c9c2b8" stroke-width="1.6"/><path d="M152 25 L160 25 L160 30 L165 30 L165 37 L160 37 L160 42 L152 42 L152 37 L147 37 L147 30 L152 30 Z" fill="#c62828"/>' },
	/* the French maid: a black satin body with white lace cups, a frilled white apron and its bow, a frilly headband */
	maid: { cover: 1, wear: () => {
		const k = '#1b1b1f', lace = '#f4efe8';
		return `<path d="${SUIT}" fill="${k}"/>
		<path d="${BRA}" fill="${lace}" stroke="#bdb3a6" stroke-width="1.6"/>
		<path d="M90 248 C110 266 134 266 148 256 M164 256 C178 266 198 266 210 250" fill="none" stroke="#bdb3a6" stroke-dasharray="2 3"/>
		<path d="${STRAPS}" stroke="${k}" stroke-width="4" fill="none"/>
		<path d="M100 318 C130 330 170 330 198 318 L199 332 C170 344 130 344 100 332 Z" fill="${lace}"/>
		<path d="M110 334 L196 334 L208 450${ruffle(208, 98, 450, 9, 9)} Z" fill="#ffffff" stroke="#bdb3a6" stroke-width="1.4"/>
		<path d="M150 334 L132 318 L132 350 Z M150 334 L168 318 L168 350 Z" fill="${lace}" stroke="#bdb3a6" stroke-width="1"/>`; },
		head: () => `<path d="M114 52 C128 28 178 28 192 54" fill="none" stroke="#f4efe8" stroke-width="8" stroke-linecap="round"/><path d="M118 44${ruffle(118, 188, 44, 7, -8)}" fill="none" stroke="#bdb3a6" stroke-width="1.2"/>` },
	/* the pirate: a sheer black off-shoulder top with puffed three-quarter sleeves over a black bandeau, a red corset
	   belt laced in black down the front, a red ruffled mini skirt, black sheer thigh-highs to her heels, and the black
	   bandana with its skull and crossbones and an eye patch */
	pirate: { cover: 1, wear: () => {
		const red = '#c62828', dark = '#8e1b1b', k = '#151518';
		const lace = Array.from({ length: 6 }, (_, i) => { const y = 300 + i * 9.5; return `M146 ${y} L164 ${y + 6} M164 ${y} L146 ${y + 6}`; }).join(' ');
		return `<rect x="0" y="548" width="${W}" height="${H - 548}" fill="${k}" opacity=".72" mask="url(#sx-her)"/>
		<rect x="0" y="542" width="${W}" height="16" fill="${k}" mask="url(#sx-her)"/>
		<rect x="0" y="168" width="${W}" height="124" fill="${k}" opacity=".5" mask="url(#sx-her)"/>
		<path d="M64 182 C110 172 196 172 244 182" fill="none" stroke="${k}" stroke-width="5" stroke-linecap="round"/>
		<path d="${BRA}" fill="${k}"/>
		<path d="M96 288 C128 300 176 300 204 286 L199 318 C201 330 205 342 209 352 C176 364 132 364 91 354 C95 342 99 330 100 318 Z" fill="${red}" stroke="${dark}" stroke-width="2"/>
		<path d="M96 292 C128 304 176 304 203 290 M92 350 C132 360 176 360 208 348" fill="none" stroke="${k}" stroke-width="2.4"/>
		<path d="${lace}" stroke="${k}" stroke-width="1.6"/>
		<path d="M155 356 C150 380 146 400 150 424 M155 356 C160 382 166 402 162 428" fill="none" stroke="${k}" stroke-width="1.6"/>
		<path d="M90 358 C120 372 186 372 212 360 L230 446${ruffle(230, 76, 446, 11, 12)} Z" fill="${red}" stroke="${dark}" stroke-width="2"/>
		<path d="M110 372 L102 440 M134 376 L130 446 M158 378 L158 448 M182 376 L186 446 M204 370 L214 440" stroke="${dark}" stroke-width="1.2" opacity=".55"/>`; },
		arms: () => `<rect x="0" y="168" width="${W}" height="170" fill="#151518" opacity=".8" mask="url(#sx-her)" clip-path="url(#sx-arms)"/>
		<path d="M34 322 C44 340 66 340 80 330 M212 330 C226 342 248 340 260 322" fill="none" stroke="#151518" stroke-width="4" stroke-linecap="round"/>`,
		head: () => `<path d="M106 66 C104 18 196 8 202 64 C176 52 134 52 106 66 Z" fill="#151518"/>
		<path d="M196 54 L218 72 L208 78 Z M196 56 L212 84 L202 86 Z" fill="#151518"/>
		<circle cx="154" cy="32" r="5" fill="#f4f0ea"/><path d="M146 40 L162 46 M162 40 L146 46" stroke="#f4f0ea" stroke-width="1.8" stroke-linecap="round"/>
		<path d="M112 74 L196 66" stroke="#151518" stroke-width="2"/><ellipse cx="140" cy="86" rx="11" ry="9" fill="#151518"/>` },
	/* the red babydoll: a sheer red babydoll on thin straps with lace cups, flaring to a scalloped hem, long red gloves
	   past the elbow, and red thigh-highs with deep lace tops */
	'red-babydoll': { cover: 1, wear: () => {
		const red = '#d81b3c', dark = '#8e1028';
		return `<rect x="0" y="552" width="${W}" height="${H - 552}" fill="${red}" opacity=".7" mask="url(#sx-her)"/>
		<rect x="0" y="536" width="${W}" height="22" fill="${red}" mask="url(#sx-her)"/>
		<g mask="url(#sx-her)"><path d="M40 557${ruffle(40, 260, 557, 22, 5)}" fill="none" stroke="${dark}" stroke-width="1.2"/></g>
		<path d="${STRAPS}" stroke="${red}" stroke-width="2.6" fill="none"/>
		<path d="M96 284 C128 300 176 300 206 282 C214 330 234 400 244 452${ruffle(244, 66, 452, 12, 9)} C78 400 92 330 96 284 Z" fill="${red}" opacity=".78" stroke="${dark}" stroke-width="1.6"/>
		<path d="${BRA}" fill="${red}" stroke="${dark}" stroke-width="2"/>
		<path d="M92 248 C110 266 134 266 148 256 M164 256 C178 266 198 266 210 250" fill="none" stroke="${dark}" stroke-dasharray="2 3"/>
		<path d="M150 286 L144 300 L156 296 L168 300 L162 286 Z" fill="${dark}"/>`; },
		arms: () => '<rect x="0" y="296" width="266" height="170" fill="#d81b3c" opacity=".88" mask="url(#sx-her)" clip-path="url(#sx-arms)"/><path d="M36 300 C48 310 70 310 82 300 M212 302 C226 312 248 310 258 300" fill="none" stroke="#8e1028" stroke-width="2.4"/>' },
	/* the leopard: a leopard-print string bikini tied at the hips, a choker, and cat ears on a headband */
	leopard: { cover: 1, wear: () => `<defs><pattern id="sx-leo" width="18" height="18" patternUnits="userSpaceOnUse"><rect width="18" height="18" fill="#c9995a"/><path d="M3 4 C5 1 9 2 8 5 C7 8 3 8 3 4 Z M12 11 C14 8 18 10 16 13 C14 16 11 14 12 11 Z M2 14 C3 12 6 13 5 15 Z" fill="none" stroke="#3a2414" stroke-width="1.6"/><circle cx="5.5" cy="4.8" r="1.2" fill="#7a4b22"/><circle cx="14" cy="12" r="1.2" fill="#7a4b22"/></pattern></defs>
		<path d="M128 172 L104 232 M178 172 L202 234 M96 268 C120 280 186 282 212 266" fill="none" stroke="#3a2414" stroke-width="1.6"/>
		<path d="${BRA}" fill="url(#sx-leo)" stroke="#3a2414" stroke-width="1.6"/>
		<path d="M102 372 C124 382 186 382 204 366 C198 398 176 424 156 438 C134 422 110 400 102 372 Z" fill="url(#sx-leo)" stroke="#3a2414" stroke-width="1.6"/>
		<path d="M90 362 L104 372 M210 358 L204 366 M92 362 C88 380 86 396 90 410 M210 358 C214 376 216 392 212 404" fill="none" stroke="#3a2414" stroke-width="1.6"/>
		<path d="M132 156 C144 166 160 166 172 154" fill="none" stroke="#3a2414" stroke-width="5" stroke-linecap="round"/><circle cx="152" cy="166" r="3" fill="#d4a017"/>`,
		head: () => '<path d="M112 54 C126 26 178 26 194 54" fill="none" stroke="#3a2414" stroke-width="3"/><path d="M118 40 L124 12 L142 32 Z M164 30 L182 12 L188 40 Z" fill="#c9995a" stroke="#3a2414" stroke-width="2" stroke-linejoin="round"/><path d="M124 34 L126 20 L135 31 Z M171 31 L180 20 L182 34 Z" fill="#f2b8b0"/>' },
	/* the Christmas set: a white bra trimmed in red with a red bow, a white high-waisted brief, garters down to red
	   stockings with white fur tops, fur cuffs at the wrists, a sheer red robe behind, and a big red bow in her hair */
	santa: { cover: 1, back: () => '<path d="M92 176 C24 230 4 420 6 640 L70 640 C62 520 58 400 70 300 Z M214 176 C272 230 290 420 286 640 L232 640 C240 520 244 400 234 300 Z" fill="#c62828" opacity=".45" stroke="#8e1b1b" stroke-width="1.2"/>',
		wear: () => {
		const red = '#c62828';
		return `<rect x="0" y="560" width="${W}" height="${H - 560}" fill="${red}" opacity=".78" mask="url(#sx-her)"/>
		<g mask="url(#sx-her)"><path d="M40 558 C100 570 128 570 154 560 C182 570 220 568 262 554" fill="none" stroke="#fffaf4" stroke-width="16"/></g>
		<path d="M104 398 L106 552 M126 404 L128 554 M184 404 L182 554 M204 394 L202 552" stroke="#fffaf4" stroke-width="2.4"/>
		<path d="${STRAPS}" stroke="#fffaf4" stroke-width="3" fill="none"/>
		<path d="${BRA}" fill="#fffaf4" stroke="${red}" stroke-width="3"/>
		<path d="M156 262 L140 252 L142 272 Z M156 262 L172 252 L170 272 Z M156 262 L150 284 M156 262 L162 284" fill="${red}" stroke="${red}" stroke-width="2"/>
		<path d="M92 346 C120 358 186 358 212 342 C210 378 196 412 170 438 C160 446 150 446 140 438 C114 414 98 382 92 346 Z" fill="#fffaf4" stroke="${red}" stroke-width="3"/>`; },
		over: () => '<ellipse cx="70" cy="384" rx="16" ry="9" fill="#fffaf4" stroke="#e0d6c8" stroke-width="1.4"/><ellipse cx="223" cy="383" rx="16" ry="9" fill="#fffaf4" stroke="#e0d6c8" stroke-width="1.4"/>',
		head: () => '<path d="M112 54 C126 26 178 26 194 54" fill="none" stroke="#c62828" stroke-width="5" stroke-linecap="round"/><path d="M152 30 L126 16 L128 44 Z M152 30 L178 16 L176 44 Z" fill="#c62828" stroke="#8e1b1b" stroke-width="1.6"/><circle cx="152" cy="30" r="5" fill="#8e1b1b"/>' },
	/* the black lace teddy: a halter at the neck, a lace panel down the middle from the neck that narrows at the waist
	   and flares over the hips, cut high, the bust open at the sides and edged by thin straps from the halter */
	'lace-teddy': { cover: 1, wear: () => {
		const k = '#151518';
		const body = 'M146 168 C138 200 130 230 128 262 C132 290 138 312 142 340 C128 352 112 362 100 370 C118 398 136 420 154 440 L158 440 C176 420 194 398 210 366 C198 360 184 352 170 340 C174 312 180 290 184 262 C182 230 174 200 166 168 Z';
		const plunge = 'M154 186 C153 230 154 270 156 300 C158 270 159 230 158 186 Z';
		return `<path d="${body} ${plunge}" fill-rule="evenodd" fill="${k}" opacity=".55"/>
		<path d="${body} ${plunge}" fill-rule="evenodd" fill="url(#sx-lace)" stroke="${k}" stroke-width="2.2"/>
		<path d="M132 156 C144 166 160 166 172 154" fill="none" stroke="${k}" stroke-width="5" stroke-linecap="round"/>
		<path d="M146 166 L96 236 C100 262 114 282 130 290 M166 166 L212 238 C206 262 192 282 182 290 M150 168 L128 250 M162 168 L184 250" fill="none" stroke="${k}" stroke-width="1.8"/>
		<circle cx="129" cy="262" r="2.6" fill="none" stroke="#c0c0c8" stroke-width="1.4"/><circle cx="183" cy="262" r="2.6" fill="none" stroke="#c0c0c8" stroke-width="1.4"/>`; } }
};

/* every piece that can be drawn, by the part it goes on: a wish names one of these as its `look` to be drawn on the figure */
export const DRAWN = {
	her: { body: [['gold-chains', 'طقم السلاسل', 'Gold chains'], ['dance', 'بدلة رقص', 'Belly-dance set'], ['ruffle-dress', 'فستان أحمر بكشكشة', 'Red ruffle dress'], ['bride', 'طقم عروسة أبيض', 'White bride set'], ['lace-body', 'بودي دانتيل', 'Lace body'], ['harness', 'طقم جلد', 'Leather harness'], ['fishnet-body', 'بودي ستوكينج شبك', 'Fishnet bodystocking'], ['nurse', 'بدلة ممرضة', 'Nurse costume'], ['maid', 'بدلة خدامة', 'French maid'], ['pirate', 'بدلة قرصانة', 'Pirate costume'], ['red-babydoll', 'بيبي دول أحمر', 'Red babydoll'], ['leopard', 'طقم نمر', 'Leopard set'], ['santa', 'طقم الكريسماس', 'Christmas set'], ['lace-teddy', 'تيدي دانتيل أسود', 'Black lace teddy']],
		leg: [['thigh-chain', 'سلسلة فخد', 'Thigh chain']], ankle: [['butterfly-anklet', 'خلخال فراشات', 'Butterfly anklet'], ['coin-anklet', 'خلخال عملات', 'Coin anklet']],
		wrist: [['cuffs', 'قيود', 'Cuffs']], hand: [['cymbals', 'صاجات', 'Finger cymbals']], under: [['pearl-thong', 'بانتي لولي', 'Pearl thong']] },
	him: { body: [['silk-pajama', 'بيجامة ساتان', 'Satin pyjamas'], ['silk-robe', 'روب حرير', 'Silk robe'], ['white-shirt', 'قميص أبيض', 'White shirt']], under: [['red-boxers', 'بوكسر أحمر', 'Red boxers']], neck: [['bow-tie', 'بابيون', 'Bow tie']], wrist: [['watch', 'ساعة', 'Watch']] }
};

/* ---- him: the trapezoid man from the men's body-types chart (cut out, the red trapezoid painted out, his black briefs
   kept as his base — sealed as `figure-him`), in his picture's own pixels (170×530) */
const [HW, HH] = [170, 530];
const HK = 584 / HH, HX0 = 300 - (HW * HK) / 2;
const atHim = (u, v) => [Math.round(HX0 + u * HK), Math.round(Y0 + v * HK)];
/* where each part's label points, on each of us */
const ANCHORS = {
	her: { head: [155, 60], neck: [152, 165], arm: [62, 232], body: [156, 300], wrist: [70, 386], hand: [200, 425], under: [156, 410], leg: [116, 530], ankle: [92, 772], feet: [160, 825] },
	him: { head: [81, 45], neck: [81, 100], arm: [20, 190], body: [81, 180], wrist: [14, 268], hand: [146, 295], under: [81, 260], leg: [62, 360], ankle: [68, 470], feet: [120, 505] }
};
export const anchor = (part, who = 'her') => { const [u, v] = ANCHORS[who][part] || ANCHORS[who].body; return who === 'him' ? atHim(u, v) : at(u, v); };
const NAVY = '#1f3a5f', NAVY_D = '#13243b';
/* his pieces, fitted to him (measured from the picture, row by row: shoulders 34–127 at 100 and 8–153 at 140, then
   the arms 8–32 and 129–152 apart from the torso 38–125 down to the wrists at 270, briefs 232–290, legs from 34–131 at
   the hips to 59–77 and 109–130 at the ankles). A top is a yoke over the shoulders, two sleeves and a torso, so the gap
   between his arms and his body stays open; where it's worn open his own chest shows through (`open`). */
const poly = (pts) => `M${pts.map((p) => p.join(' ')).join(' L')} Z`;
const YOKE = 'M66 89 C56 92 42 95 32 98 C22 102 14 106 10 113 C6 121 4 131 4 142 L5 156 L158 156 L157 142 C157 131 155 121 151 113 C147 106 140 102 130 98 C120 95 106 92 96 89 Z';
const SLEEVE_L = (end = 272) => poly([[4, 150], [36, 150], [35, 195], [33, 225], [29, end < 250 ? end : 240], ...(end < 250 ? [] : [[26, 255]]), [23, end], [4, end]]);
const SLEEVE_R = (end = 272) => poly([[126, 150], [158, 150], [158, 200], [157, 240], [155, end], [138, end], ...(end < 250 ? [] : [[136, 252]]), [133, 236], [130, 212], [127, 175]]);
const TORSO = (bottom = 272) => poly([[37, 150], [127, 150], [127, 175], [126, 205], [125, 235], [126, bottom], [32, bottom], [33, 250], [39, 234], [40, 205], [38, 172]]);
/* a garment made of several shapes: outlined once underneath, then filled over, so no seams show where they overlap */
const piece = (d, fill, line) => { const parts = d.trim().split(/\s(?=M)/); return parts.map((q) => `<path d="${q}" fill="${line}" stroke="${line}" stroke-width="2.2" stroke-linejoin="round"/>`).join('') + parts.map((q) => `<path d="${q}" fill="${fill}"/>`).join(''); };
const top = (end = 272, bottom = 272) => `${YOKE} ${SLEEVE_L(end)} ${SLEEVE_R(end)} ${TORSO(bottom)}`;
const HIS = {
	'silk-pajama': { wear: () => `<path d="M32 266 L130 266 L134 300 L135 372 L133 476 L106 478 L102 400 L91 330 L82 302 L80 302 L79 330 L78 400 L80 478 L56 478 L46 400 L42 340 L31 300 Z" fill="${NAVY}" stroke="${NAVY_D}" stroke-width="1.1"/>
		${piece(top(), NAVY, NAVY_D)}
		<path d="M72 92 L81 136 L90 92 M81 136 L81 272 M4 262 L23 263 M138 263 L156 262 M72 92 L62 110 L71 118 M90 92 L100 110 L91 118" fill="none" stroke="#c9d6e6" stroke-width="1.1"/>
		${[158, 184, 210, 236, 260].map((y) => `<circle cx="84" cy="${y}" r="1.7" fill="#c9d6e6"/>`).join('')}` },
	'silk-robe': { open: 'M74 90 L88 90 L81 222 Z', wear: () => `${piece(`${YOKE} ${SLEEVE_L(240)} ${SLEEVE_R(240)} ${poly([[37, 150], [127, 150], [127, 175], [126, 205], [125, 235], [131, 270], [135, 330], [136, 404], [42, 404], [32, 330], [31, 270], [39, 234], [40, 205], [38, 172]])}`, '#7b1f2e', '#4e1019')}
		<path d="M74 90 L81 222 L88 90" fill="none" stroke="#c9a14a" stroke-width="2"/>
		<path d="M38 220 L127 220 L127 230 L38 230 Z" fill="#5e1622"/><path d="M80 230 L74 260 M83 230 L90 258" stroke="#5e1622" stroke-width="3.2" stroke-linecap="round"/>` },
	'white-shirt': { open: 'M75 90 L87 90 L86 226 L76 226 Z', wear: () => `${piece(top(), '#fbfbf8', '#bdbab2')}
		<path d="M75 90 L76 226 M87 90 L86 226 M76 226 L81 272 L86 226" fill="none" stroke="#bdbab2" stroke-width="1.1"/>
		<path d="M75 92 L64 110 L73 118 M87 92 L98 110 L89 118" fill="none" stroke="#bdbab2" stroke-width="1.1"/>
		${[236, 254].map((y) => `<circle cx="81" cy="${y}" r="1.6" fill="#cfcac0"/>`).join('')}` },
	'red-boxers': { z: -1, wear: () => `<path d="M37 230 C60 235 104 235 126 230 L130 296 L132 318 C118 322 100 322 89 318 L83 286 L79 318 C67 322 49 322 36 318 L35 296 Z" fill="#c62828" stroke="#8e1b1b" stroke-width="1.2"/>
		<path d="M37 233 C60 238 104 238 126 233" fill="none" stroke="#fff" stroke-width="2.2" opacity=".8"/>
		${[[50, 256], [70, 248], [98, 250], [116, 266], [56, 292], [110, 296], [84, 242]].map(([x, y]) => `<path transform="translate(${x} ${y}) scale(.42)" d="M0 4 C-8 -4 -10 -12 -4 -12 C-1 -12 0 -9 0 -8 C0 -9 1 -12 4 -12 C10 -12 8 -4 0 4 Z" fill="#fff"/>`).join('')}` },
	'bow-tie': { over: () => '<path d="M81 100 L70 94 L70 106 Z M81 100 L92 94 L92 106 Z" fill="#111" stroke="#000" stroke-width=".8"/><circle cx="81" cy="100" r="2.6" fill="#222"/>' },
	watch: { over: () => '<path d="M7 264 L21 265 L21 273 L7 272 Z" fill="#3a2a1e"/><circle cx="14" cy="268.5" r="4.4" fill="#e9d6a6" stroke="#8a6d2e" stroke-width="1.2"/><path d="M14 268.5 L14 265.6 M14 268.5 L16 269.2" stroke="#333" stroke-width=".8"/>' }
};

/** The drawing: her or him (the picture, from `src`), and the given looks on them (unknown ones are skipped). */
export function figureSVG(looks = [], src = '', who = 'her') {
	if (who === 'him') {
		// what goes underneath first, then what goes over it
		const on = looks.map((l) => HIS[l]).filter(Boolean).sort((a, b) => (a.z || 0) - (b.z || 0));
		const layer = (k) => on.map((l) => l[k]?.() || '').join('');
		return `<svg class="sx-fig__svg" viewBox="0 0 600 600" aria-hidden="true"><g transform="translate(${HX0.toFixed(2)} ${Y0}) scale(${HK.toFixed(5)})">
			${src ? `<image href="${src}" width="${HW}" height="${HH}"/>` : ''}${layer('wear')}
			${src ? on.filter((l) => l.open).map((l, k) => `<clipPath id="sx-open-${k}"><path d="${l.open}"/></clipPath><image href="${src}" width="${HW}" height="${HH}" clip-path="url(#sx-open-${k})"/>`).join('') : ''}${layer('over')}</g></svg>`;
	}
	const on = looks.map((l) => LOOKS[l]).filter(Boolean);
	const layer = (k) => on.map((l) => l[k]?.() || '').join('');
	const her = src ? `<image href="${src}" width="${W}" height="${H}"/>` : '';
	return `<svg class="sx-fig__svg" viewBox="0 0 600 600" aria-hidden="true">
		<defs>
			<clipPath id="sx-arms"><path d="${ARM_L}"/><path d="${ARM_R}"/></clipPath>
			<mask id="sx-her" style="mask-type:alpha" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">${her}</mask>
			<pattern id="sx-lace" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#151518" opacity=".3"/><path d="M7 1 L13 7 L7 13 L1 7 Z" fill="none" stroke="#111" stroke-width="1.2" opacity=".85"/><circle cx="7" cy="7" r="1.5" fill="#111" opacity=".8"/></pattern>
		</defs>
		<g transform="translate(${X0.toFixed(2)} ${Y0}) scale(${K.toFixed(5)})">
			${layer('back')}
			${her}
			${on.some((l) => l.cover) ? cover : ''}
			${layer('wear')}
			${on.some((l) => l.wear) && her ? `<g clip-path="url(#sx-arms)">${her}</g>` : ''}
			${layer('arms')}
			${layer('over')}
			${layer('head')}
		</g>
	</svg>`;
}
