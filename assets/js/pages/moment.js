import { L, Y, T, esc, img, fmtDate, longDate, yearsAgo, related, qs, App, linksOut, $, $$, REDUCE, parseDate, daysBetween, num, age, icon, hydrate } from '../shell.js';
import { where, fit } from '../tilemap.js';
import { doodle, doodleName } from '../doodles.js';
import { farthestMap, drawFarthest } from './distances.js';
import * as live from '../live.js';
import { loadPicks, pickPhotos, markFavs } from '../picks.js';

/* One date on «حكايتنا».
   It opens like Codrops' «Polaroid Stack to Grid» (tympanus.net/codrops/?p=26096): the title on its own screen and the
   day's first six photos fanned out behind the moment's badge at the bottom, as if pulled from a pocket. Scroll, or tap
   the arrow, and the title flies off, the badge drops away and the six photos fall into their places on the wall while
   the rest of the day's photos pop in around them. The wall itself is small polaroids scattered at their own angles
   (after Olivier's «Scattered Polaroids»), 5–6 to a row, all in the journal's hand. */

/* a moment named in story.json "farthest.moments" shows the farthest-we've-been map under its photos */
const isFar = (s, x) => (s.farthest?.moments || []).includes(x?.id);

/* steady pseudo-random numbers, so a moment's photos fall the same way every visit */
const rnd = (i, salt) => { const v = Math.sin((i + 1) * 9301 + salt * 49297) * 233280; return v - Math.floor(v); };
/* a polaroid without its own caption gets the moment's date, like ink on the white strip */
const capOf = (x, n) => (n === 0 ? App.t(x.title) : x.when ? App.t(x.when) : String(x.date || '').split('-').reverse().join('.'));
/* where the first six sit in the fan: offsets in the photo's width, scale, rotation (the demo's own values) */
const FAN = [{ tx: -0.6, ty: -0.3, s: 0.95, r: -20 }, { tx: 0.2, ty: -0.7, s: 1.1, r: 1 }, { tx: 0.5, ty: -0.5, s: 1.05, r: 15 }, { tx: -0.2, ty: -0.4, s: 1.1, r: -17 }, { tx: -0.15, ty: -0.4, s: 1, r: -5 }, { tx: 0.7, ty: -0.2, s: 0.95, r: 15 }];
const EASE_OUT = 'cubic-bezier(0.2, 1, 0.3, 1)';

/* ---- «من دفترنا يومها»: the journal pages written the day of the moment (or naming it in "moment"), each as the
   journal's own sheet of lined paper — the date, the mood sticker, the title, the words with their Arabic, the photo
   of the page itself — and a link to it in the journal. Filled in once the shared journal has loaded. */
const SPLIT = /\n\n— بالعربي:\s*/;
const MOOD_NAME = { love: ['حب', 'Love'], smitten: ['مغرمين', 'Smitten'], laugh: ['ضحك', 'Laughing'], teary: ['دموع', 'Teary'], calm: ['هدوء', 'Calm'], party: ['فرحة', 'Celebrating'], sleepy: ['نعسانين', 'Sleepy'], sick: ['تعبانين', 'Unwell'], angry: ['زعلانين', 'Upset'], rain: ['مطر', 'Rainy'] };
async function journalOf(main, s, x) {
	const box = $('#mo-journal', main);
	if (!box || !x) return;
	let items = [];
	try { items = ((await live.load('journal')).items || []).filter((j) => j.moment === x.id || (fullDate(x.date) && j.date === x.date)); } catch { return; }
	if (!items.length) return;
	const name = (who) => T(who === 'him' ? s.him : s.her);
	box.innerHTML = `<h2 class="sec__title mo-journal__h">${doodle('pen', 26)} ${L(items.length === 1 ? 'من دفترنا يومها' : `${num(items.length)} صفحات من دفترنا يومها`, items.length === 1 ? 'From our journal that day' : `${items.length} pages from our journal that day`)}</h2>
		${items.map((j) => {
			const [own, tr] = String(j.text || '').split(SPLIT);
			return `<article class="jp-page jp-page--${j.by === 'him' ? 'him' : 'her'}${j.sketch ? ' has-snap' : ''}">
				<div class="jp-paper">
					<span class="jp-mood" title="${esc(L(...(MOOD_NAME[doodleName(j.mood)] || ['', ''])))}">${doodle(j.mood, 30)}</span>
					<time class="jp-date" datetime="${esc(j.date || '')}">${longDate(j.date)}</time>
					<h3 dir="auto">${esc(j.title || longDate(j.date))}</h3>
					<div class="jp-text" dir="auto">${esc(own)}</div>
					${tr ? `<div class="jp-tr" dir="rtl"><small>${L('بالعربي', 'In Arabic')}</small>${esc(tr)}</div>` : ''}
					<footer class="jp-foot"><span>— ${name(j.by)}</span><a href="journal.html#${esc(j.id)}">${doodle('pen', 14)} ${L('في دفترنا', 'In our journal')}</a></footer>
				</div>
				${j.sketch ? `<figure class="jp-snap"><img class="zoom" data-sketch="${esc(j.sketch)}" alt="${esc(L('الصفحة نفسها', 'The page itself'))}"></figure>` : ''}
			</article>`;
		}).join('')}`;
	box.hidden = false;
	live.hydrateSketches(box);
}

/* ---- «تذكرتنا يومها»: the tickets and receipts we kept from the day of the moment (or naming it in "moment"), each
   the scrapbook's own stub — kind, what, where, the photo of it, the story, the date and its number — with a link to
   it in the scrapbook. Filled in once the shared list has loaded. */
async function ticketsOf(main, s, x) {
	const box = $('#mo-tickets', main);
	if (!box || !x) return;
	let items = [];
	try { items = ((await live.load('tickets')).items || []).filter((t) => t.moment === x.id || (fullDate(x.date) && t.date === x.date)); } catch { return; }
	if (!items.length) return;
	const { stub, posters } = await import('./tickets.js');
	box.innerHTML = `<h2 class="sec__title mo-tickets__h">${doodle('ticket', 26)} ${L(items.length === 1 ? 'تذكرتنا يومها' : `${num(items.length)} تذاكر من يومها`, items.length === 1 ? 'Our ticket from that day' : `${items.length} tickets from that day`)}</h2>
		<div class="mo-tickets__list">${items.map((t) => stub(t,
			t.photo ? `<img class="zoom" data-sketch="${esc(t.photo)}" alt="${esc(L('التذكرة نفسها', 'The ticket itself'))}" loading="lazy">` : '',
			`<a class="mo-tickets__go" href="tickets.html#tk-${esc(t.id)}">${doodle('ticket', 14)} ${L('في كشكول التذاكر', 'In our scrapbook')}</a>`)).join('')}</div>`;
	box.hidden = false;
	live.hydrateSketches(box);
	posters(box);
}

/* ---- «هدايا يومها»: the gifts given that day (or naming the moment in "moment"), hanging from a ribbon tied in a bow
   across the page — each the gifts page's own tag on its string, swaying a little — with a link to it there. */
async function giftsOf(main, s, x) {
	const box = $('#mo-gifts', main);
	if (!box || !x) return;
	let items = [];
	try { items = ((await live.load('gifts')).items || []).filter((g) => g.moment === x.id || (fullDate(x.date) && g.date === x.date)); } catch { return; }
	if (!items.length) return;
	const { giftTag } = await import('./gifts.js');
	const bow = `<svg class="mo-gifts__bow" viewBox="0 0 120 64" aria-hidden="true"><path d="M60 30C44 8 14 2 10 18s22 28 50 14Z" /><path d="M60 30C76 8 106 2 110 18S88 46 60 32Z" /><path d="M56 34 40 62h12l8-14 8 14h12L64 34Z" /><rect x="52" y="22" width="16" height="16" rx="5" /></svg>`;
	box.innerHTML = `<h2 class="sec__title mo-gifts__h">${doodle('gift', 26)} ${L(items.length === 1 ? 'هدية يومها' : `${num(items.length)} هدايا يومها`, items.length === 1 ? 'The gift that day' : `${items.length} gifts that day`)}</h2>
		<div class="mo-gifts__ribbon">${bow}</div>
		<div class="mo-gifts__list">${items.map((g, i) => `<div class="mo-gifts__hang" style="--i:${i}">${giftTag(g, i,
			`<a class="mo-gifts__go" href="gifts.html#find=${encodeURIComponent(String(g.what || '').slice(0, 60))}">${doodle('gift', 14)} ${L('في هدايانا', 'In our gifts')}</a>`)}</div>`).join('')}</div>`;
	box.hidden = false;
	live.hydrateSketches(box);
}

/* ---- «أكلنا فين يومها»: the restaurants of the day from «أكلنا» — our first time there that day, the moment named in
   its "moment", or the moment's photos coming from its place's folder — each as the closed cover of its menu in its own
   colour: the logo, the name, the line we wrote, what kind and where, how many dishes and the ones we love, and the
   button that opens the menu itself on the food page. */
const foodHits = (x) => {
	const photos = [x.photo, ...(x.photos || [])].filter(Boolean).map((p) => (typeof p === 'string' ? p : p.photo));
	return (r) => [].concat(r.moment || []).includes(x.id) || (fullDate(x.date) && r.date === x.date) || photos.some((p) => String(p).includes('/' + r.id + '/'));
};
async function foodOf(main, s, x) {
	const box = $('#mo-food', main);
	if (!box || !x) return;
	let items = [];
	try { items = ((await live.load('food')).items || []).filter(foodHits(x)); } catch { return; }
	if (!items.length) return;
	const who = { him: App.t(s.him), her: App.t(s.her), both: L('إحنا الاتنين', 'both of us') };
	box.innerHTML = `<h2 class="sec__title mo-food__h">${doodle('dinner', 26)} ${L(items.length === 1 ? 'أكلنا فين يومها' : `${num(items.length)} أماكن أكلنا فيها يومها`, items.length === 1 ? 'Where we ate that day' : `${items.length} places we ate that day`)}</h2>
		<div class="mo-food__list">${items.map((r, i) => {
			const dishes = (r.sections || []).flatMap((sec) => sec.dishes || []);
			const favs = dishes.filter((d) => d.fav).slice(0, 4);
			return `<article class="mo-food__menu" style="--fm:${esc(r.color || '#c2185b')};--i:${i}">
				<div class="mo-food__logo${r.img ? ' has-pic' : ''}" aria-hidden="true">${r.img ? `<img data-sketch="${esc(r.img)}" alt="">` : doodle(r.icon || 'dinner', 40)}</div>
				<h3 dir="auto">${esc(App.t(r.name))}</h3>
				${r.tagline ? `<p class="mo-food__tag" dir="auto">${esc(App.t(r.tagline))}</p>` : ''}
				<p class="mo-food__info">${[App.t(r.cuisine), App.t(r.area)].filter(Boolean).map(esc).join(' · ')}</p>
				${dishes.length ? `<p class="mo-food__n">${L(`${num(dishes.length)} أكلة في المنيو`, `${dishes.length} dishes on the menu`)}${r.date && r.date !== x.date ? ` · ${L('أول مرة', 'first time')} ${esc(fmtDate(r.date))}` : ''}</p>` : ''}
				${favs.length ? `<ul class="mo-food__favs">${favs.map((d) => `<li><b dir="auto">${esc(App.t(d.name))}</b><small>♥ ${esc(who[d.fav] || '')}</small></li>`).join('')}</ul>` : ''}
				<a class="btn btn--sm mo-food__open" href="food.html#${encodeURIComponent(r.id)}">${doodle('dinner', 16)} ${Y('افتح المنيو', 'افتحي المنيو', 'Open the menu')}</a>
			</article>`;
		}).join('')}</div>`;
	box.hidden = false;
	live.hydrateSketches(box);
}

/* ---- Everything else from the day, each kind in its own look (the rest, if any, stays in «ويومها كمان»):
   «أول مرة لينا» a rosette medal for each of our firsts · the boys' firsts as a page of their baby book · the posts as
   the post itself (a Facebook card, or a WhatsApp bubble) · the notes we wrote that day as sticky notes on tape · a
   favourite toy as a toy-box label · captioned album photos as polaroids · an album with a photo from that day as
   the album itself, cloth-bound, its cover photo in a window with photo corners and two more peeking out · a chapter of that day as a book on its
   cover · a place from that day as a postcard with its stamp and postmark · a trip on the map as a boarding pass. */
const KIND_PAGES = new Set(['ourfirsts', 'firsts', 'posts', 'favorites', 'notes', 'chapters']);
const findHref = (page, title) => `${page}.html#find=${encodeURIComponent(String(title || '').slice(0, 60))}`;
const sameDayOr = (x) => (it) => [].concat(it.moment || []).includes(x.id) || (fullDate(x.date) && String(it.date || '').slice(0, 10) === x.date);
const kidName = (s, id) => App.t((s.family?.members || []).find((m) => m.id === id)?.name) || id || '';
/* the photo albums that have a photo from that day: each with its photos and videos counted and three to show */
const VIDEO = /\.(mp4|webm|mov|m4v)$/i;
const albumsOn = (s, on) => {
	const by = new Map();
	for (const g of s.gallery || []) { const n = App.t(g.album); if (n) { if (!by.has(n)) by.set(n, { name: n, items: [], hit: false }); const a = by.get(n); a.items.push(g); if (on(g)) a.hit = true; } }
	return [...by.values()].filter((a) => a.hit).map((a) => {
		const vids = a.items.filter((g) => VIDEO.test(g.photo)).length;
		return { name: a.name, photos: a.items.length - vids, videos: vids, pics: a.items.filter((g) => !VIDEO.test(g.photo)).slice(0, 3).map((g) => g.photo) };
	});
};
const block = (cls, ic, ar, en, inner) => `<section class="mo-x mo-x--${cls}"><h2 class="sec__title mo-x__h">${doodle(ic, 26)} ${L(ar, en)}</h2>${inner}</section>`;
async function extrasOf(main, s, x) {
	const box = $('#mo-extras', main);
	if (!box || !x) return;
	const on = sameDayOr(x);
	const list = async (k) => { try { return ((await live.load(k)).items || []).filter(on); } catch { return []; } };
	const [ours, kids, posts, favs] = await Promise.all([list('ourfirsts'), list('firsts'), list('posts'), list('favorites')]);
	const own = new Set(photosOf(x).map((p) => p.photo));
	const notes = (s.notes || []).filter(on);
	const polaroids = (s.gallery || []).filter((g) => on(g) && g.caption && !own.has(g.photo));
	const albums = albumsOn(s, on);
	const chapters = (s.chapters || []).filter((c) => c.id !== x.chapter && on(c));
	const shownPlaces = new Set(placesOf(s, x).map((q) => q.id));
	const places = (s.places || []).filter((q) => on(q) && !shownPlaces.has(q.id));
	const linked = (s.journeys || []).find((t) => t.moment === x.id || t.stops.some((st) => (st.photos || []).includes(x.photo)));
	const trips = (s.journeys || []).filter((t) => t !== linked && (t.moment === x.id || t.date === x.date));
	const out = [];
	if (ours.length) out.push(block('first', 'star', ours.length === 1 ? 'أول مرة لينا' : `${num(ours.length)} مرات أول مرة لينا`, ours.length === 1 ? 'A first of ours' : `${ours.length} firsts of ours`,
		`<div class="mo-x__row">${ours.map((f, i) => `<a class="mo-first" style="--i:${i}" href="${esc(findHref('ourfirsts', f.what))}">
			<span class="mo-first__medal" aria-hidden="true"><span class="mo-first__rose"><b>${L('أول', '1st')}</b><small>${L('مرة', 'time')}</small></span><i></i><i></i></span>
			<b class="mo-first__what" dir="auto">${esc(f.what)}</b>
			${f.where ? `<span class="mo-first__where" dir="auto">${doodle('pin', 14)} ${esc(f.where)}</span>` : ''}
			${f.photo ? `<img class="mo-first__pic" data-sketch="${esc(f.photo)}" alt="">` : ''}
			${f.note ? `<span class="mo-first__note" dir="auto">${esc(f.note)}</span>` : ''}
		</a>`).join('')}</div>`));
	if (kids.length) out.push(block('kid', 'star', 'من كتاب الولاد', 'From the boys’ baby book',
		`<div class="mo-x__row">${kids.map((f, i) => `<a class="mo-kid" style="--i:${i}" href="${esc(findHref('firsts', f.what))}">
			<span class="mo-kid__stamp">${esc(kidName(s, f.kid))}</span>
			${f.photo ? `<span class="mo-kid__frame"><img data-sketch="${esc(f.photo)}" alt=""></span>` : ''}
			<b dir="auto">${esc(f.what)}</b>
			<time>${esc(longDate(f.date))}</time>
			${f.note ? `<span class="mo-kid__note" dir="auto">${esc(f.note)}</span>` : ''}
		</a>`).join('')}</div>`));
	if (posts.length) out.push(block('post', 'chat', 'كتبنا يومها', 'What we posted that day',
		`<div class="mo-x__row">${posts.map((p, i) => {
			const name = App.t(p.by === 'her' ? s.her : s.him);
			return p.net === 'whatsapp'
				? `<a class="mo-wa" style="--i:${i}" href="${esc(findHref('posts', p.text))}"><span class="mo-wa__bar">${esc(name)} <small>WhatsApp</small></span>
					<span class="mo-wa__bubble mo-wa__bubble--${p.by === 'her' ? 'her' : 'him'}">${p.img ? `<img data-sketch="${esc(p.img)}" alt="">` : ''}<span dir="auto">${esc(p.text)}</span><small>${esc(fmtDate(p.date))} ✓✓</small></span></a>`
				: `<a class="mo-fb" style="--i:${i}" href="${esc(findHref('posts', p.text))}"><span class="mo-fb__head"><span class="mo-fb__av">${doodle(p.by === 'her' ? 'bride' : 'groom', 26)}</span><span><b>${esc(name)}</b><small>${esc(longDate(p.date))} · Facebook</small></span></span>
					<span class="mo-fb__text" dir="auto">${esc(p.text)}</span>${p.img ? `<img class="mo-fb__img" data-sketch="${esc(p.img)}" alt="">` : ''}
					<span class="mo-fb__bar"><span>${doodle('heart', 16)} ${L('أعجبني', 'Like')}</span><span>${doodle('chat', 16)} ${L('تعليق', 'Comment')}</span></span></a>`;
		}).join('')}</div>`));
	if (notes.length) out.push(block('note', 'pen', 'كتبنا لبعض يومها', 'Notes we wrote that day',
		`<div class="mo-x__row mo-x__row--notes">${notes.map((n, i) => `<a class="mo-sticky mo-sticky--${n.by === 'her' ? 'her' : 'him'}" style="--i:${i}" href="notes.html"><span class="mo-sticky__tape" aria-hidden="true"></span>
			<span class="mo-sticky__text" dir="auto">${esc(App.t(n.text))}</span><small>— ${esc(App.t(n.by === 'her' ? s.her : s.him))}</small></a>`).join('')}</div>`));
	if (favs.length) out.push(block('toy', 'star', 'لعبته المفضلة', 'The favourite toy',
		`<div class="mo-x__row">${favs.map((f, i) => `<a class="mo-toy" style="--i:${i}" href="${esc(findHref('favorites', f.toy))}">
			<span class="mo-toy__pics">${f.toyPic ? `<img data-sketch="${esc(f.toyPic)}" alt="">` : ''}${f.photo ? `<img data-sketch="${esc(f.photo)}" alt="">` : ''}</span>
			<span class="mo-toy__label"><small>${L('لعبة', 'The toy of')} ${esc(kidName(s, f.kid))} ${L('المفضلة', '')}</small><b dir="auto">${esc(f.toy)}</b>${f.note ? `<span dir="auto">${esc(f.note)}</span>` : ''}</span>
		</a>`).join('')}</div>`));
	if (polaroids.length) out.push(block('pola', 'heart', 'من ألبومنا يومها', 'From our album that day',
		`<div class="mo-x__row">${polaroids.map((g, i) => `<a class="mo-pola" style="--i:${i}" href="gallery.html">${img(g.photo, App.t(g.caption))}<span dir="auto">${esc(App.t(g.caption))}</span></a>`).join('')}</div>`));
	if (albums.length) out.push(block('alb', 'camera', albums.length === 1 ? 'ألبوم يومها' : `${num(albums.length)} ألبومات يومها`, albums.length === 1 ? 'The album from that day' : `${albums.length} albums from that day`,
		`<div class="mo-x__row">${albums.map((al, i) => { const [p1, p2, p3] = al.pics; return `<a class="mo-alb" style="--i:${i}" href="${esc(findHref('gallery', al.name))}">
			<span class="mo-alb__peek" aria-hidden="true">${[p2, p3].filter(Boolean).map((p) => img(p, '')).join('')}</span>
			<span class="mo-alb__cover">
				${p1 ? `<span class="mo-alb__window">${img(p1, al.name)}<i></i><i></i><i></i><i></i></span>` : `<span class="mo-alb__window mo-alb__window--none">${doodle('camera', 44)}</span>`}
				<small>${L('ألبوم صور', 'Photo album')}</small>
				<b dir="auto">${esc(al.name)}</b>
				<span class="mo-alb__n">${[al.photos && L(al.photos === 1 ? 'صورة واحدة' : `${num(al.photos)} صورة`, `${al.photos} photo${al.photos === 1 ? '' : 's'}`), al.videos && L(al.videos === 1 ? 'فيديو واحد' : `${num(al.videos)} فيديو`, `${al.videos} video${al.videos === 1 ? '' : 's'}`)].filter(Boolean).join(' · ')}</span>
				<em>${Y('افتح الألبوم', 'افتحي الألبوم', 'Open the album')} ${App.arrow}</em>
			</span>
		</a>`; }).join('')}</div>`));
	if (chapters.length) out.push(block('book', 'book', 'فصل من حكايتنا', 'A chapter of our story',
		`<div class="mo-x__row">${chapters.map((c, i) => { const cover = (c.photos || [])[0]; return `<a class="mo-book" style="--i:${i}" href="chapter.html?id=${encodeURIComponent(c.id)}">
			<span class="mo-book__spine" aria-hidden="true"></span>
			<span class="mo-book__cover">${cover ? img(typeof cover === 'string' ? cover : cover.photo, App.t(c.title)) : ''}<b dir="auto">${esc(App.t(c.title))}</b>${c.sub ? `<small dir="auto">${esc(App.t(c.sub))}</small>` : ''}<em>${L('اقرا الفصل', 'Read the chapter')} ${App.arrow}</em></span>
		</a>`; }).join('')}</div>`));
	if (places.length) out.push(block('card', 'mailbox', 'من أماكننا يومها', 'Places of ours that day',
		`<div class="mo-x__row">${places.map((q, i) => `<a class="mo-post" style="--i:${i}" href="atlas.html#places">
			${q.photo ? img(q.photo, App.t(q.title), 'mo-post__pic') : ''}
			<span class="mo-post__side"><span class="mo-post__stamp" aria-hidden="true"><span>${doodle('pin', 28)}</span></span><span class="mo-post__mark" aria-hidden="true">${esc(fmtDate(q.date))}</span>
				<b dir="auto">${esc(App.t(q.title))}</b>${q.where ? `<small dir="auto">${esc(App.t(q.where))}</small>` : ''}${q.place ? `<span dir="auto">${esc(App.t(q.place))}</span>` : ''}</span>
		</a>`).join('')}</div>`));
	if (trips.length) out.push(block('pass', 'plane', 'رحلة بدأت يومها', 'A trip that began that day',
		`<div class="mo-x__row">${trips.map((t, i) => `<a class="mo-pass" style="--i:${i}" href="journey.html?id=${encodeURIComponent(t.id)}">
			<span class="mo-pass__main"><small>${L('كارت الصعود', 'Boarding pass')}</small><b dir="auto">${esc(App.t(t.title))}</b>
				<span class="mo-pass__route">${[(t.stops || [])[0], (t.stops || [])[Math.floor((t.stops || []).length / 2)]].filter(Boolean).map((st) => `<span dir="auto">${esc(App.t((s.places || []).find((q) => q.id === st.place)?.title) || App.t(st.head) || "")}</span>`).join(`<i>${doodle("plane", 18)}</i>`)}</span></span>
			<span class="mo-pass__stub"><small>${L('التاريخ', 'Date')}</small><b>${esc(fmtDate(t.date || x.date))}</b><small>${L('محطات', 'Stops')}</small><b>${num((t.stops || []).length)}</b></span>
		</a>`).join('')}</div>`));
	if (!out.length) return;
	box.innerHTML = out.join('');
	box.hidden = false;
	live.hydrateSketches(box);
	hydrate(box);
}

/* ---- «ويومها كمان»: everything else on our site from the same day — a first of ours or the kids', a gift, a ticket,
   a post, a note, a trip on the map, a place, a chapter — each a card that opens it where it lives. What the page
   already shows (the place card, the chapter, the trip, the journal) isn't repeated. */
async function moreOf(main, s, x) {
	const box = $('#mo-more', main);
	if (!box || !x || !fullDate(x.date)) return;
	let hits = [];
	try { hits = await (await import('./search.js')).sameDay(s, x.date); } catch { /* the index isn't there: nothing to add */ }
	const shown = new Set(placesOf(s, x).map((q) => App.t(q.title)));
	const chapter = x.chapter && (s.chapters || []).find((c) => c.id === x.chapter);
	if (chapter) shown.add(App.t(chapter.title));
	try { for (const r of ((await live.load('food')).items || []).filter(foodHits(x))) [App.t(r.name), r.name?.ar, r.name?.en].forEach((n) => n && shown.add(n)); } catch { /* no food list: nothing to leave out */ }
	// what has its own section above: the day's places and captioned album photos, and whole lists drawn there
	const on = sameDayOr(x);
	for (const q of (s.places || []).filter(on)) shown.add(App.t(q.title));
	for (const g of (s.gallery || []).filter(on)) if (g.caption) shown.add(App.t(g.caption));
	for (const al of albumsOn(s, on)) shown.add(al.name);
	const all = hits.filter((h) => !['journal', 'tickets', 'gifts'].includes(h.page) && !KIND_PAGES.has(h.page) && !shown.has(h.title));
	if (!all.length) return;
	box.innerHTML = '<h2 class="sec__title mo-more__h">' + doodle('sparkle', 26) + ' ' + L('ويومها كمان', 'Also from that day') + '</h2>'
		+ '<div class="mo-more__grid">' + all.map((h, i) => '<a class="mo-more__a" style="--i:' + i + '" href="' + esc(h.href) + '">'
			+ '<span class="mo-more__ic">' + icon(h.ic, 22) + '</span><span><small>' + esc(h.group) + '</small><b dir="auto">' + esc(h.title) + '</b></span>'
			+ '<span class="mo-more__go" aria-hidden="true">' + App.arrow + '</span></a>').join('') + '</div>';
	box.hidden = false;
}

const photosOf = (x) => [...new Map([x.photo, ...(x.photos || [])].filter(Boolean).map((p) => (typeof p === 'string' ? { photo: p } : p)).map((p) => [p.photo, p])).values()];

/* The band above the moment: the whole story as a strip of film along a ruler — a tick for every moment, the years
   marked under it, this one pinned with a heart and its date — and the moments either side of it to step to. Every
   tick is a link; the strip reads oldest to newest, left to right, in both languages. */
function stripHTML(tl, x, prev, next) {
	const dated = tl.filter((m) => /^\d{4}-\d{2}/.test(String(m.date || '')));
	if (dated.length < 2) return '';
	const ms = (d) => Date.parse(String(d).slice(0, 10).length === 7 ? `${d}-15` : String(d).slice(0, 10));
	const y0 = +dated[0].date.slice(0, 4), y1 = +dated.at(-1).date.slice(0, 4) + 1;
	const a = Date.UTC(y0, 0, 1), b = Date.UTC(y1, 0, 1);
	const at = (d) => (((ms(d) - a) / (b - a)) * 100).toFixed(2);
	const years = Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i);
	const step = (m, dir) => (m ? `<a class="mo-strip__step mo-strip__step--${dir}" href="moment.html?id=${encodeURIComponent(m.id)}"><small>${dir === 'prev' ? L('اللي قبلها', 'Before') : L('اللي بعدها', 'After')}</small><b dir="auto">${T(m.title)}</b></a>` : '<span></span>');
	return `<nav class="mo-strip" aria-label="${L('مكانها في حكايتنا', 'Where it sits in our story')}">
		<div class="mo-strip__rail" dir="ltr">
			<div class="mo-strip__film" aria-hidden="true"></div>
			${years.map((y, i) => `<span class="mo-strip__y${i % 2 ? ' is-odd' : ''}" style="left:${(((Date.UTC(y, 0, 1) - a) / (b - a)) * 100).toFixed(2)}%">${y}</span>`).join('')}
			${dated.map((m) => `<a class="mo-strip__t${m.id === x.id ? ' is-here' : ''}" style="left:${at(m.date)}%;--k:${at(m.date)}" href="moment.html?id=${encodeURIComponent(m.id)}" title="${esc(`${App.t(m.title)} · ${fmtDate(m.date)}`)}" aria-label="${esc(App.t(m.title))}"></a>`).join('')}
			${/^\d{4}-\d{2}/.test(String(x.date || '')) ? `<span class="mo-strip__pin" style="left:${at(x.date)}%" aria-hidden="true"><i>♥</i><small>${fmtDate(x.date)}</small></span>` : ''}
		</div>
		<div class="mo-strip__steps">${step(prev, 'prev')}${step(next, 'next')}</div>
	</nav>`;
}

/* ---- «يومها»: the top of every moment ----
   A tear-off calendar page for the day (the weekday, the day, the month and year, the Hijri date), beside it what
   that day was for us — how long we'd known each other or been married, how old each of us there was, how long ago
   it is, the season — and the other years' moments on the same day. When the moment happened somewhere on
   «أماكننا» (story.json "place": its id, or a photo it shares with a place) a street map of the spot sits beside
   them with a pin, the place's name, and buttons to open it in Google Maps and on our map. */
const fullDate = (d) => /^\d{4}-\d{2}-\d{2}/.test(String(d || ''));
const SEASON = [['شتا', 'Winter'], ['شتا', 'Winter'], ['ربيع', 'Spring'], ['ربيع', 'Spring'], ['ربيع', 'Spring'], ['صيف', 'Summer'], ['صيف', 'Summer'], ['صيف', 'Summer'], ['خريف', 'Autumn'], ['خريف', 'Autumn'], ['خريف', 'Autumn'], ['شتا', 'Winter']];
const SEASON_IC = ['rain', 'rain', 'sparkle', 'sparkle', 'sparkle', 'sun', 'sun', 'sun', 'wave', 'wave', 'wave', 'rain'];
const photoIds = (o) => [o?.photo, ...(o?.photos || []).map((p) => (typeof p === 'string' ? p : p?.photo))].filter(Boolean);

/** The place on «أماكننا» a moment happened at: its "place" id, else a place sharing one of its photos. */
export function placeOf(s, x) {
	const P = (s.places || []).filter((p) => where(p));
	if (x.place) { const p = P.find((q) => q.id === x.place); if (p) return p; }
	const mine = new Set(photoIds(x));
	return mine.size ? P.find((p) => photoIds(p).some((q) => mine.has(q))) || null : null;
}

/** Every place a moment's day went to, in order: its "places" ids (a day out with several stops), else the one placeOf finds. */
export function placesOf(s, x) {
	if (Array.isArray(x.places) && x.places.length) {
		const P = (s.places || []).filter((p) => where(p));
		const list = x.places.map((id) => P.find((q) => q.id === id)).filter(Boolean);
		if (list.length) return list;
	}
	const p = placeOf(s, x);
	return p ? [p] : [];
}

function dayHTML(s, x) {
	if (!/^\d{4}-\d{2}/.test(String(x.date || ''))) return '';
	const full = fullDate(x.date), d = parseDate(x.date), m = d.getMonth();
	const lang = App.lang === 'ar' ? 'ar-EG' : 'en-GB';
	let hijri = '';
	try { if (full) hijri = new Intl.DateTimeFormat(`${lang}-u-ca-islamic-umalqura`, { day: 'numeric', month: 'long', year: 'numeric' }).format(d); } catch { /* no Hijri calendar here */ }
	const cal = `<div class="mo-cal" aria-hidden="true">
			<span class="mo-cal__rings"><i></i><i></i></span>
			<b class="mo-cal__wd">${full ? esc(d.toLocaleDateString(lang, { weekday: 'long' })) : esc(L(...SEASON[m]))}</b>
			<strong class="mo-cal__d">${full ? num(d.getDate()) : doodle(SEASON_IC[m], 54)}</strong>
			<span class="mo-cal__my">${esc(d.toLocaleDateString(lang, { month: 'long', year: 'numeric' }))}</span>
			${hijri ? `<small class="mo-cal__h">${esc(hijri)}</small>` : ''}
		</div>`;

	const facts = [];
	const fact = (ic, small, big) => facts.push(`<li>${doodle(ic, 26)}<span><small>${small}</small><b>${big}</b></span></li>`);
	// us: before we met, how long we'd known each other, how long married
	const met = s.met && parseDate(s.met), wed = s.married && parseDate(s.married);
	const same = (a) => a && a.getTime() === d.getTime();
	if (same(met)) fact('heart', L('يومها', 'That day'), L('أول يوم نعرف فيه بعض', 'The day we met'));
	else if (met && d < met) fact('clock', L('قبل ما نتقابل', 'Before we met'), esc(L(`بـ ${age(x.date, met)}`, `by ${age(x.date, met)}`)));
	else if (same(wed)) fact('ring', L('يومها', 'That day'), L('يوم فرحنا', 'Our wedding day'));
	else if (wed && d > wed) fact('ring', L('كنا متجوزين بقالنا', 'We had been married'), esc(age(s.married, d)));
	else if (met) fact('heart', L('كنا عارفين بعض بقالنا', 'We had known each other'), esc(age(s.met, d)) + (wed ? `<em>${esc(L(`وفاضل على فرحنا ${age(x.date, wed)}`, `and ${age(x.date, wed)} to our wedding`))}</em>` : ''));
	// how old each of us there was
	const people = (s.family?.members || []).filter((p) => p.born && (x.who || []).includes(p.id) && parseDate(p.born) <= d);
	if (people.length) facts.push(`<li class="mo-ages">${doodle('family', 26)}<span><small>${L('كان عندنا', 'How old we were')}</small><span class="mo-ages__row">${people.map((p) => `<a class="mo-age" href="member.html?id=${encodeURIComponent(p.id)}"><b>${T(p.name)}</b> ${same(parseDate(p.born)) ? esc(L('اتولد النهارده', 'born that day')) : esc(age(p.born, d))}</a>`).join('')}</span></span></li>`);
	// how long ago, and the season
	const days = daysBetween(d);
	if (days > 0) fact('calendar', L('من ساعتها', 'Since then'), esc(L(`${num(days)} يوم`, `${num(days)} days`) + (yearsAgo(x.date) ? ` · ${yearsAgo(x.date)}` : '')));
	if (full) fact(SEASON_IC[m], L('الفصل', 'The season'), esc(L(...SEASON[m])));

	// the same day in other years
	const md = String(x.date).slice(5, 10);
	const also = full ? (s.timeline || []).filter((o) => o.id !== x.id && fullDate(o.date) && o.date.slice(5, 10) === md) : [];

	const ps = placesOf(s, x);
	const p = ps.length === 1 ? ps[0] : null;
	const here = p ? (s.timeline || []).filter((o) => o.id !== x.id && placesOf(s, o).some((q) => q.id === p.id)) : [];
	const gmapsOf = (q) => { const w = where(q); return String(q.maps || '').startsWith('https://') ? q.maps : `https://www.google.com/maps/search/?api=1&query=${w.lat},${w.lng}`; };
	const gmaps = p ? gmapsOf(p) : '';
	const pinSvg = '<svg viewBox="0 0 32 44" aria-hidden="true"><path d="M16 43C13 34 2 27 2 16a14 14 0 0 1 28 0c0 11-11 18-14 27Z"/><circle cx="16" cy="16" r="5.5"/></svg>';
	const mapBox = (list, label) => `<div class="mo-place__map" id="mo-place-map" data-at="${list.map((q) => { const w = where(q); return `${w.lat},${w.lng}`; }).join(';')}" role="img" aria-label="${esc(label)}"><div class="mo-place__tiles"></div>${list.map((q, i) => `<span class="mo-place__pin" hidden>${pinSvg}${list.length > 1 ? `<b>${num(i + 1)}</b>` : ''}</span>`).join('')}<small class="mo-place__osm">© OpenStreetMap</small></div>`;
	const routeCard = ps.length > 1 ? `<div class="mo-place mo-place--route">
			${mapBox(ps, L(`أماكن اليوم على الخريطة: ${ps.map((q) => App.t(q.title)).join('، ')}`, `The day's places on the map: ${ps.map((q) => App.t(q.title)).join(', ')}`))}
			<div class="mo-place__txt">
				<small>${L(`رحنا ${num(ps.length)} أماكن يومها`, `${ps.length} places that day`)}</small>
				<ol class="mo-stops">${ps.map((q, i) => `<li><i aria-hidden="true">${num(i + 1)}</i><span><b dir="auto">${T(q.title)}</b>${q.where ? `<span dir="auto">${T(q.where)}</span>` : ''}</span><a class="btn btn--sm btn--ghost" href="${esc(gmapsOf(q))}" target="_blank" rel="noopener noreferrer" aria-label="${esc(L(`افتح ${App.t(q.title)} في خرايط جوجل`, `Open ${App.t(q.title)} in Google Maps`))}">${doodle('pin', 16)} ${L('خرايط جوجل', 'Google Maps')}</a></li>`).join('')}</ol>
				<span class="mo-place__btns"><a class="btn btn--sm" href="atlas.html#places">${L('على أطلسنا', 'In our atlas')}</a></span>
			</div>
		</div>` : '';
	const placeCard = p ? `<div class="mo-place">
			${mapBox([p], L(`${App.t(p.title)} على الخريطة`, `${App.t(p.title)} on the map`))}
			<div class="mo-place__txt">
				<small>${L('المكان', 'The place')}</small>
				<b dir="auto">${T(p.title)}</b>
				${p.where ? `<span dir="auto">${T(p.where)}</span>` : ''}
				${here.length ? `<em>${esc(L(`رحناه ${here.length + 1 === 2 ? 'مرتين' : `${num(here.length + 1)} مرات`}`, `We've been ${here.length + 1} times`))}: ${here.slice(0, 3).map((o) => `<a href="moment.html?id=${encodeURIComponent(o.id)}">${T(o.title)}</a>`).join(L('، ', ', '))}</em>` : ''}
				<span class="mo-place__btns"><a class="btn btn--sm" href="${esc(gmaps)}" target="_blank" rel="noopener noreferrer">${doodle('pin', 18)} ${L('افتحه في خرايط جوجل', 'Open in Google Maps')}</a><a class="btn btn--sm btn--ghost" href="atlas.html#places">${L('على أطلسنا', 'In our atlas')}</a></span>
			</div>
		</div>` : routeCard;

	return `<section class="mo-day wrap" id="mo-day" aria-label="${L('يومها', 'That day')}">
		<h2 class="mo-day__h">${L('يومها', 'That day')}</h2>
		<div class="mo-day__grid${ps.length ? ' has-place' : ''}">
			${cal}
			<ul class="mo-facts">${facts.join('')}</ul>
			${placeCard}
		</div>
		${also.length ? `<p class="mo-also"><small>${L('في نفس اليوم في سنين تانية', 'The same day, other years')}</small>${also.map((o) => `<a class="chip" href="moment.html?id=${encodeURIComponent(o.id)}">${doodle(o.icon, 16)} ${T(o.title)} <small>${num(+o.date.slice(0, 4)).replace(/[٬,]/g, '')}</small></a>`).join('')}</p>` : ''}
	</section>`;
}

/* the street map of the place, fitted around its pin once the box has a size */
function drawPlace(main) {
	const box = $('#mo-place-map', main);
	if (!box) return;
	const spots = box.dataset.at.split(';').map((a) => { const [lat, lng] = a.split(',').map(Number); return { lat, lng }; });
	const pins = $$('.mo-place__pin', box);
	const draw = () => {
		const tiles = $('.mo-place__tiles', box);
		if (!tiles.clientWidth) return;
		const v = fit(tiles, spots, spots.length > 1 ? { pad: 36, padTop: 54, zoom: 15, maxZ: 16, minZ: 9 } : { zoom: 15, maxZ: 16, minZ: 12 });
		spots.forEach((spot, i) => { const pt = v.at(spot), pin = pins[i]; if (!pin) return; pin.style.left = `${pt.x}px`; pin.style.top = `${pt.y}px`; pin.hidden = false; });
	};
	draw();
	let t;
	new ResizeObserver(() => { clearTimeout(t); t = setTimeout(draw, 80); }).observe(box);
}

export default {
	title: { ar: 'ذكرى', en: 'A moment' },
	render(s) {
		const tl = s.timeline || [];
		const k = Math.max(0, tl.findIndex((x) => x.id === qs('id')));
		const x = tl[k];
		if (!x) return `<header class="ph"><div class="ph__in"><h1 class="ph__title">${L('مش لاقي الذكرى دي', 'Moment not found')}</h1></div></header>`;
		this.title = x.title;
		const prev = tl[k - 1];
		const next = tl[k + 1];
		const chapter = x.chapter && (s.chapters || []).find((c) => c.id === x.chapter);
		const photos = photosOf(x);
		const story = App.t(x.story || '');
		const stack = photos.length > 0 && !REDUCE;
		return `
		<header class="mo-intro${stack ? ' is-stack' : ''}" id="mo-intro">
			${stripHTML(tl, x, prev, next)}
			<div class="mo-intro__titles" id="mo-titles">
				<nav class="crumbs" aria-label="${L('أنت هنا', 'You are here')}"><a href="index.html">${L('الرئيسية', 'Home')}</a><span aria-hidden="true">/</span><a href="story.html">${L('حكايتنا', 'Our story')}</a><span aria-hidden="true">/</span><a href="#">${T(x.title)}</a></nav>
				<p class="ph__eyebrow">${L('حكايتنا', 'Our story')}</p>
				<h1 class="ph__title">${T(x.title)}</h1>
				<p class="mo-intro__date">${x.when ? T(x.when) : esc([longDate(x.date), yearsAgo(x.date)].filter(Boolean).join(' · '))}</p>
				${x.text ? `<p class="mo-intro__lede">${T(x.text)}</p>` : ''}
			</div>
			<div class="mo-badge" id="mo-badge"><span class="moment-hero__ic">${doodle(x.icon, 56)}</span>${x.when ? `<time>${T(x.when)}</time>` : `<time datetime="${esc(x.date)}">${fmtDate(x.date)}</time>`}</div>
			${stack ? `<button class="mo-down" type="button" id="mo-down" aria-label="${Y('شوف الصور', 'شوفي الصور', 'See the photos')}"><span>${Y('شوف الصور', 'شوفي الصور', 'See the photos')}</span><i aria-hidden="true">↓</i></button>` : ''}
		</header>
		<article class="sec mo-body">
			${dayHTML(s, x)}
			${photos.length ? `<section class="scatter-wrap wrap" aria-label="${L('الصور', 'Photos')}">
				<h2 class="sec__title scatter__h" id="mo-wall-h">${L(`${photos.length} صورة من اليوم ده`, `${photos.length} photo${photos.length === 1 ? '' : 's'} from that day`)}</h2>
				<div class="scatter${photos.length < 4 ? ' scatter--few' : ''}" id="mo-wall">${photos.map((p, n) => {
					const r = rnd(n, 1) * 14 - 7, dx = rnd(n, 2) * 14 - 7, dy = rnd(n, 3) * 14 - 7;
					return `<figure class="snap" data-media-box style="--r:${r.toFixed(1)}deg;--dx:${dx.toFixed(1)}px;--dy:${dy.toFixed(1)}px;--i:${n % 18}">${img(p.photo, App.t(p.caption), 'zoom')}<figcaption>${p.caption ? T(p.caption) : esc(capOf(x, n))}</figcaption></figure>`;
				}).join('')}</div>
				${photos.length > 1 && live.canWrite() ? `<p class="pk-sort"><button class="btn btn--sm btn--ghost" type="button" id="mo-pick">${doodle('heart', 18)} ${Y('نقّي صور اليوم ده', 'نقّي صور اليوم ده', 'Pick this day’s photos')}</button></p>` : ''}
			</section>` : ''}
			<div class="wrap narrow">
				${linksOut(x)}
				${story ? story.split(/\n{2,}/).map((p) => `<p class="prose reveal">${esc(p)}</p>`).join('') : ''}
				${x.code?.text ? `<figure class="mo-code reveal">${x.code.caption ? `<figcaption>${T(x.code.caption)}</figcaption>` : ''}<pre dir="ltr" tabindex="0"><code>${esc(x.code.text)}</code></pre>${x.code.run ? `<button class="btn mo-code__run" type="button" id="mo-run">▶ ${Y('شغّل البرنامج', 'شغّلي البرنامج', 'Run the program')}</button><div id="mo-console"></div>` : ''}</figure>` : ''}
				<section class="mo-journal" id="mo-journal" hidden></section>
				<section class="mo-food" id="mo-food" hidden></section>
				<section class="mo-gifts" id="mo-gifts" hidden></section>
				<section class="mo-tickets" id="mo-tickets" hidden></section>
				<div class="mo-extras" id="mo-extras" hidden></div>
				<section class="mo-more" id="mo-more" hidden></section>
				${isFar(s, x) ? `<div class="moment-far">${farthestMap(s)}</div>` : ''}
				${(() => {
					// a trip on «رحلاتنا» this day is part of: its road on the map
					const j = (s.journeys || []).find((t) => t.moment === x.id || t.stops.some((st) => (st.photos || []).includes(x.photo)));
					return j ? `<a class="otd reveal" href="journey.html?id=${esc(j.id)}"><span class="otd__ic">${doodle('plane', 28)}</span><span><small>${L('الرحلة على الخريطة', 'The trip on the map')}</small><b>${T(j.title)}</b></span><span aria-hidden="true">${App.arrow}</span></a>` : '';
				})()}
				${chapter ? `<a class="otd reveal" href="chapter.html?id=${esc(chapter.id)}"><span class="otd__ic">${doodle(chapter.icon, 28)}</span><span><small>${L('الحكاية كاملة', 'The full chapter')}</small><b>${T(chapter.title)}</b></span><span aria-hidden="true">${App.arrow}</span></a>` : ''}
				<nav class="pager" aria-label="${L('ذكريات تانية', 'Other moments')}">
					${prev ? `<a class="pager__prev" href="moment.html?id=${esc(prev.id)}"><small>${L('اللي قبلها', 'Before')}</small><b>${doodle(prev.icon, 18)} ${T(prev.title)}</b></a>` : '<span></span>'}
					${next ? `<a class="pager__next" href="moment.html?id=${esc(next.id)}"><small>${L('اللي بعدها', 'After')}</small><b>${T(next.title)} ${doodle(next.icon, 18)}</b></a>` : '<span></span>'}
				</nav>
			</div>
		</article>
		${related(['story', 'chapters', 'gallery'])}`;
	},

	after(main, s) {
		const x = (s.timeline || []).find((m) => m.id === qs('id'));
		if (isFar(s, x)) drawFarthest(main, s);
		drawPlace(main);
		journalOf(main, s, x);
		foodOf(main, s, x);
		giftsOf(main, s, x);
		ticketsOf(main, s, x);
		extrasOf(main, s, x);
		moreOf(main, s, x);
		/* our favourites of the day wear a heart; «نقّي صور اليوم ده» opens them in the photo sorter */
		const wall = $('#mo-wall', main);
		if (wall) {
			loadPicks().then((m) => markFavs(wall, m, '.snap'));
			$('#mo-pick', main)?.addEventListener('click', () => pickPhotos(App.t(x.title), photosOf(x).map((p) => ({ photo: p.photo, caption: p.caption ? App.t(p.caption) : '' })), (m) => markFavs(wall, m, '.snap')));
		}
		/* a program that can run: the button opens a console under the code and runs it there */
		$('#mo-run', main)?.addEventListener('click', async (e) => {
			e.currentTarget.hidden = true;
			const { runCpp } = await import('../cppconsole.js');
			runCpp($('#mo-console', main), x.code.text, {
				title: x.code.title || 'C:\\Users\\sameh\\OneDrive\\Documents\\Untitled1.exe',
				hint: Y('اكتب ردّك واضغط Enter — زي ما جاوبت ساعتها', 'اكتبي ردّك واضغطي Enter — زي ما جاوب ساعتها', 'Type your answer and press Enter — as I did that night'),
				again: L('شغّله تاني', 'Run it again'),
			});
		});
		const intro = $('#mo-intro', main);
		if (!intro?.classList.contains('is-stack')) return;
		stackToGrid(main, intro);
	}
};

/* ---- the stack, then the wall ---- */
function stackToGrid(main, intro) {
	const items = $$('#mo-wall .snap', main);
	const fan = items.slice(0, FAN.length), rest = items.slice(FAN.length);
	const wallH = $('#mo-wall-h', main);
	let state = 'stack';

	// where the fan sits: the middle of the intro's bottom edge, just above the badge
	const place = (animate) => {
		const box = intro.getBoundingClientRect();
		const cx = box.left + box.width / 2, by = box.bottom - Math.min(190, box.height * 0.24);
		fan.forEach((el, n) => {
			el.getAnimations().forEach((a) => a.cancel());
			el.style.transform = '';
			const r = el.getBoundingClientRect(), w = el.offsetWidth, f = FAN[n];
			const tx = cx - (r.left + r.width / 2), ty = by - (r.top + r.height / 2);
			const to = `translate(${tx + f.tx * w}px, ${ty + f.ty * w}px) scale(${f.s}) rotate(${f.r}deg)`;
			el.style.transform = to;
			if (animate) el.animate([{ transform: `translate(${tx}px, ${ty}px) scale(0.5)`, opacity: 0 }, { transform: to, opacity: 1 }], { duration: 1000, delay: n * 80, easing: EASE_OUT, fill: 'backwards' });
		});
	};

	main.classList.add('mo-stacked');
	place(true);
	$('#mo-badge', main).animate([{ transform: 'translateY(25vh)' }, { transform: 'none' }], { duration: 1000, easing: EASE_OUT });

	/* One move, once: the opening folds away at once (the title stays put, the badge and the arrow go), and then each
	   of the six glides from where it sat in the fan — measured on the screen before the fold — to its place on the
	   wall, measured after it, so nothing jumps and nothing plays twice. The rest of the photos pop in around them. */
	const toGrid = () => {
		if (state !== 'stack') return;
		state = 'grid';
		removeEventListener('scroll', onScroll);
		removeEventListener('resize', onResize);
		const from = fan.map((el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, t: el.style.transform }; });
		const titles = $('#mo-titles', main), titleTop = titles.getBoundingClientRect().top;
		fan.forEach((el) => { el.getAnimations().forEach((a) => a.cancel()); el.style.transform = ''; });
		$('#mo-down', main)?.remove();
		$('#mo-badge', main)?.getAnimations().forEach((a) => a.cancel());
		intro.classList.add('is-done');
		intro.classList.remove('is-stack');
		main.classList.remove('mo-stacked');
		main.classList.add('mo-grid');
		titles.animate([{ transform: `translateY(${titleTop - titles.getBoundingClientRect().top}px)` }, { transform: 'none' }], { duration: 500, easing: EASE_OUT });
		fan.forEach((el, n) => {
			const r = el.getBoundingClientRect();
			const dx = from[n].x - (r.left + r.width / 2), dy = from[n].y - (r.top + r.height / 2);
			const f = FAN[n];
			el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${f.s}) rotate(${f.r}deg)` }, { transform: 'none' }], { duration: 700, delay: n * 40, easing: 'cubic-bezier(0.3, 0.9, 0.3, 1.05)', fill: 'backwards' });
		});
		rest.forEach((el, n) => el.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, delay: 250 + n * 35, easing: EASE_OUT, fill: 'backwards' }));
		wallH?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 150, easing: 'ease-out', fill: 'backwards' });
		$('#mo-day', main)?.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: 100, easing: EASE_OUT, fill: 'backwards' });
	};
	const onScroll = () => { if (scrollY > 8) toGrid(); };
	let t;
	const onResize = () => { clearTimeout(t); t = setTimeout(() => place(false), 60); };
	$('#mo-down', main).onclick = toGrid;
	addEventListener('scroll', onScroll, { passive: true });
	addEventListener('resize', onResize);
	// arriving already scrolled (back button), or leaving for another page while stacked
	if (scrollY > 8) toGrid();
}
