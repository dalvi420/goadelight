/* GoAdelight Events Manager: public side. Shows published events from Supabase in real time.
   Inactive (and invisible) until assets/supabase-config.js holds real Supabase values. */
import { supabaseConfig as C } from './supabase-config.js';
import { CLUBS } from './clubs.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
const TYPES = { dj: 'DJ Nights', celebrity: 'Celebrity Appearances', party: 'Club Nights', other: 'Other events' };
const fmtD = d => new Date(d + 'T12:00:00+05:30').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const fmtT = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return (h % 12 || 12) + (m ? ':' + String(m).padStart(2, '0') : '') + (h < 12 ? ' AM' : ' PM'); };
const when = e => fmtD(e.date) + (e.time ? ' · ' + fmtT(e.time) : '');
/* An event stays live until 6 AM the morning after its date (Goa time), then drops off by itself. */
const live = e => Date.now() < Date.parse(e.date + 'T23:59:59+05:30') + 6 * 36e5;
const BASE_TITLE = document.title;
let loaded = false, EV = [], F = { type: 'all', q: '', from: '' };

const card = e => `<a class="evp-card" href="#event-${esc(e.id)}"><div class="evp-img"><img loading="lazy" src="${esc(e.posterUrl)}" alt="${esc(e.title)} poster"></div><h3>${esc(e.title)}</h3><p>${esc(e.clubName || '')}${e.clubName ? ' · ' : ''}${esc(when(e))}</p></a>`;

function paintHome() {
  const s = $('#liveEvents'); if (!s) return;
  s.hidden = !EV.length;
  $('#liveEventsGrid').innerHTML = EV.slice(0, 4).map(card).join('');
}
function paintList() {
  const box = $('#evpList'); if (!box) return;
  const q = F.q.toLowerCase();
  const list = EV.filter(e => (F.type === 'all' || e.type === F.type) && (!F.from || e.date >= F.from)
    && (!q || [e.title, e.artist, e.clubName, e.description].join(' ').toLowerCase().includes(q)));
  box.innerHTML = list.length ? `<div class="evp-grid">${list.map(card).join('')}</div>` : '<p class="evp-empty">No events match. Try another date or category.</p>';
}
function shell(inner) {
  return `<div class="crumbs"><a href="#home">← Home</a> &nbsp;/&nbsp; <a href="#upcoming-events">Upcoming events</a></div>${inner}`;
}
function renderList() {
  document.title = 'Upcoming Events, DJ Nights & Celebrity Appearances in Goa | Goa Delight';
  $('#eventsMain').innerHTML = shell(`<section class="m-section"><div class="kicker">Live events</div><h1 style="font-size:clamp(34px,5vw,56px)">Upcoming events</h1><p style="color:var(--muted);max-width:620px">Celebrity appearances, DJ nights and club parties across Goa.</p>
  <div class="filters" role="group" aria-label="Event category" style="margin-top:14px"><button class="mfilter" data-t="all">All</button>${Object.keys(TYPES).map(k => `<button class="mfilter" data-t="${k}">${TYPES[k]}</button>`).join('')}</div>
  <div class="evp-tools"><input type="search" id="evpQ" placeholder="Search artist, club or event" aria-label="Search events"><input type="date" id="evpD" aria-label="Show events from this date"></div>
  <div id="evpList"></div></section>`);
  const main = $('#eventsMain'), sync = () => $$('[data-t]', main).forEach(b => b.classList.toggle('active', b.dataset.t === F.type));
  $$('[data-t]', main).forEach(b => b.onclick = () => { F.type = b.dataset.t; sync(); paintList(); });
  $('#evpQ').value = F.q; $('#evpD').value = F.from;
  $('#evpQ').oninput = ev => { F.q = ev.target.value.trim(); paintList(); };
  $('#evpD').onchange = ev => { F.from = ev.target.value; paintList(); };
  sync(); paintList();
}
function renderDetail(id) {
  const e = EV.find(x => x.id === id), main = $('#eventsMain');
  if (!e && !loaded) { main.innerHTML = shell('<p class="evp-empty">Loading event…</p>'); return; }
  if (!e) { document.title = BASE_TITLE; main.innerHTML = shell('<section class="m-section"><h1 style="font-size:clamp(30px,4vw,44px)">Event not available</h1><p class="evp-empty">This event may have ended or been taken down.</p><a class="btn" href="#upcoming-events">See upcoming events</a></section>'); return; }
  document.title = `${e.title}${e.clubName ? ' at ' + e.clubName : ''} | Goa Delight`;
  const url = encodeURIComponent(location.href.split('#')[0] + '#event-' + e.id), msg = encodeURIComponent(`${e.title}, ${when(e)}${e.clubName ? ' at ' + e.clubName : ''}`);
  const book = safeUrl(e.bookingUrl), club = e.clubId && CLUBS[e.clubId];
  main.innerHTML = shell(`<section class="evp-detail"><div class="evp-img"><img src="${esc(e.posterUrl)}" alt="${esc(e.title)} poster"></div><div>
    <span class="chip" style="background:var(--green);color:#fff">${esc(TYPES[e.type] || 'Event')}</span><h1>${esc(e.title)}</h1>
    <div class="evp-facts">${e.artist ? `<div><b>Artist:</b> ${esc(e.artist)}</div>` : ''}${e.clubName ? `<div><b>Venue:</b> ${club ? `<a href="#${esc(e.clubId)}" style="text-decoration:underline">${esc(e.clubName)}</a>` : esc(e.clubName)}</div>` : ''}<div><b>When:</b> ${esc(when(e))}</div></div>
    ${e.description ? `<p class="evp-desc">${esc(e.description)}</p>` : ''}
    <div class="evp-share">${book ? `<a class="btn coral" href="${esc(book)}" target="_blank" rel="noopener nofollow">Book / reserve ↗</a>` : ''}
    <a class="btn light" href="https://wa.me/?text=${msg}%20${url}" target="_blank" rel="noopener">WhatsApp</a>
    <a class="btn light" href="https://www.facebook.com/sharer/sharer.php?u=${url}" target="_blank" rel="noopener">Facebook</a>
    <a class="btn light" href="https://twitter.com/intent/tweet?text=${msg}&url=${url}" target="_blank" rel="noopener">X</a>
    <button class="btn light" type="button" id="evpCopy">Copy link</button></div></div></section>`);
  $('#evpCopy').onclick = async ev => { try { await navigator.clipboard.writeText(decodeURIComponent(url)); ev.target.textContent = 'Link copied'; } catch { prompt('Copy this link', decodeURIComponent(url)); } };
  let ld = $('#evLD'); if (ld) ld.remove(); ld = document.createElement('script'); ld.type = 'application/ld+json'; ld.id = 'evLD';
  ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Event', name: e.title, startDate: e.date + (e.time ? 'T' + e.time + ':00+05:30' : ''), eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', eventStatus: 'https://schema.org/EventScheduled', location: { '@type': 'Place', name: e.clubName || 'Goa', address: 'Goa, India' }, image: [e.posterUrl], description: e.description || e.title });
  document.head.appendChild(ld);
}
function paintView() {
  const h = location.hash;
  if (h === '#upcoming-events') { if ($('#evpList')) paintList(); else renderList(); }
  else if (h.startsWith('#event-')) renderDetail(h.slice(7));
  else { const ld = $('#evLD'); if (ld) ld.remove(); }
}
/* "Coming up at this club" block on club pages */
function paintClub() {
  const id = location.hash.slice(1), old = $('#clubEvents'); if (old) old.remove();
  const host = id === 'masaya' ? $('#masayaView main') : CLUBS[id] ? $('#venueMain') : null;
  const list = EV.filter(e => e.clubId === id); if (!host || !list.length) return;
  host.insertAdjacentHTML('beforeend', `<section class="m-section" id="clubEvents"><div class="kicker">Live events</div><h2 style="font-family:Georgia,serif;font-weight:500;font-size:clamp(28px,4vw,40px);letter-spacing:-.03em;margin:8px 0 0">Coming up here</h2><div class="evp-grid">${list.map(card).join('')}</div></section>`);
}
window.renderEvents = () => { document.title = BASE_TITLE; if ($('#eventsMain')) { $('#eventsMain').innerHTML = ''; } paintView(); };
addEventListener('hashchange', () => setTimeout(() => { paintClub(); if (!location.hash.startsWith('#event') && location.hash !== '#upcoming-events') { const ld = $('#evLD'); if (ld) ld.remove(); } }, 0));
const y = $('#yearE'); if (y) y.textContent = new Date().getFullYear();

if (C && C.url && !/^YOUR_/.test(C.url)) {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
  const sb = createClient(C.url, C.anonKey);
  const pull = async () => {
    const { data, error } = await sb.from('events').select('*').eq('status', 'published');
    if (!error) EV = data.map(r => ({ id: r.id, title: r.title, artist: r.artist, clubId: r.club_id, clubName: r.club_name, type: r.type, date: r.event_date, time: (r.event_time || '').slice(0, 5), description: r.description, bookingUrl: r.booking_url, posterUrl: r.poster_url }))
      .filter(e => e.posterUrl && live(e)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    loaded = true; paintHome(); paintClub(); paintView();
  };
  paintView(); await pull();
  sb.channel('events-live').on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, pull).subscribe();
  setInterval(pull, 60000);
} else { loaded = true; paintView(); }
