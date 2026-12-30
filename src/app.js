import { CAT, CARDS, LOCAL, ISSUERS } from './cards.js';
import { rank, mergeLocal, haversine } from './match.js';
import { parseNoti, sourceKey } from './parser.js';
import { autoTier, progress } from './spend.js';
import { load, save as persist } from './store.js';
import { getPosition, loadNearby } from './sources.js';
import { loadDeals, activeDeals, untilText } from './deals.js';
import { isApp, notiEnabled, openNotiSettings, startNoti } from './bridge.js';

const CFG = window.CR_CONFIG || {};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const won = n => Math.round(n).toLocaleString('ko-KR') + '원';
const man = n => (n / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 1 }) + '만원';
const fmtD = d => d < 1000 ? d + 'm' : (d / 1000).toFixed(1) + 'km';

let S = load();
const save = () => persist(S);
let deals = [];
const dealOf = p => p.c === 'cafe' && p.b ? activeDeals(deals).filter(d => d.brand === p.b) : [];
let labelsOn = false, pos = null, all = [], demo = false, cat = 'all', lcOnly = false, sel = null, iss = '신한', kmap = null, overlays = [], meOv = null;

// 기본 카드 + 사용자가 직접 추가한 카드
const cards = () => CARDS.concat(S.custom || []);
const R = p => rank(p, S, tierOf, new Date(), cards());
const KNOWN_LOCAL = { '성남시': '성남사랑상품권' };
const localName = area => KNOWN_LOCAL[area] || `${area} 지역화폐`;

// 실적 구간: 지난달 결제 알림이 있으면 자동, 없으면 수동 선택값
const tierInfo = c => autoTier(c, S.tx);
const tierOf = c => tierInfo(c)?.tier ?? (S.tier[c.id] ?? (c.custom ? 0 : Math.min(1, c.tiers.length - 1)));
const bg = c => S.photo[c.id] ? `background-image:url(${S.photo[c.id]})` : `background-image:linear-gradient(135deg,${c.g[0]},${c.g[1]})`;

/* ---------- 주변 ---------- */
const ONLINE = [{ n: '택시 탈 때', c: 'taxi' }, { n: '배달앱 주문', c: 'delivery' }, { n: 'OTT 결제', c: 'ott' }, { n: '고속도로 하이패스', c: 'highpass' }];

function visible() {
  let ps = all.slice().sort((a, b) => a.d - b.d);
  if (cat !== 'all') ps = ps.filter(p => p.c === cat);
  // 전체: 카카오에 있는 가게만(가맹점이면 초록 핀) / 지역화폐 칩: 카카오에 없는 동네 가맹점까지 모두
  ps = lcOnly ? ps.filter(p => p.lc) : ps.filter(p => !p.onlyLocal);
  return ps;
}
function renderCats() {
  const has = k => all.some(p => p.c === k) || ONLINE.some(o => o.c === k);
  const opts = [['all', '전체'], ...Object.entries(CAT).filter(([k]) => has(k))];
  $('cats').innerHTML = `<button class="chip lc" id="lcChip" aria-pressed="${lcOnly}">지역화폐 가맹점</button>` +
    opts.map(([k, v]) => `<button class="chip" data-c="${k}" aria-pressed="${cat === k}">${v}</button>`).join('');
}
function renderList() {
  const ps = visible();
  const its = lcOnly ? ps : ps.concat(ONLINE.filter(o => cat === 'all' || o.c === cat).map(o => ({ ...o, online: 1 })));
  const lcs = all.filter(p => p.lc && (cat === 'all' || p.c === cat)), mine = lcs.filter(p => p.own).length;
  $('sum').innerHTML = lcOnly
    ? `지역화폐 가맹점 <b>${ps.length}곳</b>${mine ? ` (내 지역화폐 ${mine}곳)` : ''}${ps.length > MAXPIN ? ` · 지도에는 가까운 ${MAXPIN}곳` : ''}${ps.length > MAXLIST ? `, 목록에는 ${MAXLIST}곳` : ''}`
    : `근처 가게 <b>${ps.length}곳</b>${ps.length > MAXPIN ? ` (지도에는 가까운 ${MAXPIN}곳)` : ''} · <button class="lnk" id="sumLc">지역화폐 가맹점 ${lcs.length}곳 모두 보기</button>`;
  if (demo) $('sum').insertAdjacentHTML('beforeend', ' · <span class="demo">샘플 데이터</span>');
  renderIntro();
  $('list').innerHTML = its.slice(0, MAXLIST).map(p => {
    const r = R(p), top = r[0];
    const badges = p.online ? '<div class="badges"><span class="bd">온라인·상황별</span></div>'
      : `<div class="badges">${p.lc ? `<span class="bd ${p.own ? 'ok' : 'lo'}">${lcLabel(p)}</span>${p.pay?.length ? `<span class="bd">${p.pay.join('·')}</span>` : ''}` : '<span class="bd">지역화폐 사용 불가</span>'}${dealOf(p).map(d => `<span class="bd deal">행사 · ${esc(d.title)} · ${untilText(d)}</span>`).join('')}</div>`;
    const best = top && top.v > 0
      ? `<div class="best${top.lc ? ' lc' : ''}"><div class="mini" style="${bg(top.c)}">${top.lc ? '₩' : ''}</div><div class="t"><b>${esc(top.c.name)}</b><small>${esc(top.b.t)}${top.b.n ? ' · ' + esc(top.b.n) : ''}</small></div><span class="v">${top.lc ? top.v + '% 이득' : '추천'}</span></div>`
      : `<div class="none">${r.length ? '실적 조건 미충족이라 지금은 받을 혜택이 없어요' : (hasWallet() ? '가진 카드 중 해당 혜택이 없어요' : '내 지갑에 카드를 등록하면 추천해 드려요')}</div>`;
    const alt = r.slice(1).filter(x => x.v > 0).map(x => esc(x.c.name)).join(', ');
    const q = encodeURIComponent(p.n);
    const links = p.online ? '' : `<div class="links"><a href="https://map.kakao.com/link/search/${q}" target="_blank" rel="noopener">카카오맵</a><a href="https://map.naver.com/p/search/${q}" target="_blank" rel="noopener">네이버지도</a></div>`;
    return `<div class="item${sel === p.n ? ' on' : ''}" role="button" tabindex="0" data-p="${esc(p.n)}"><div class="ih"><b>${esc(p.n)}</b><span>${CAT[p.c] || ''}${p.online ? '' : ' · ' + fmtD(p.d)}</span></div>${badges}${best}${alt ? `<div class="alt">차선: ${alt}</div>` : ''}${links}</div>`;
  }).join('') || '<div class="empty">조건에 맞는 가게가 근처에 없어요.</div>';
}
// 지도에는 가까운 순으로 최대 150개만 (목록에는 전부)
const MAXPIN = 150, MAXLIST = 200;
const pinned = () => { const v = visible(); const top = v.slice(0, MAXPIN); const s = sel && v.find(p => p.n === sel); if (s && !top.includes(s)) top.push(s); return top; };
const pinColor = p => { if (p.lc && !p.own) return 'o'; const t = R(p)[0]; return t && t.v > 0 ? (t.lc ? 'g' : 'b') : 'n'; };

function renderSvgMap() {
  const svg = $('svgmap'); svg.hidden = false;
  const R = d => Math.sqrt(d / 2500) * 100;
  const k = 111320, cos = Math.cos(pos.lat * Math.PI / 180);
  let g = ''; for (let i = -400; i <= 400; i += 20) g += `<path d="M${i} -400V400M-400 ${i}H400" stroke="var(--grid)"/>`;
  const rings = [500, 1000, 2000].map(d => `<circle r="${R(d)}" fill="none" stroke="var(--ring)" stroke-dasharray="2 3"/><text x="${(R(d) * .72 + 2).toFixed(1)}" y="${(R(d) * .72 + 6).toFixed(1)}" font-size="6" fill="var(--mute)">${fmtD(d)}</text>`).join('');
  const col = { g: 'var(--green)', b: 'var(--card)', n: '#8b95a1', o: '#20a4a4' };
  const pins = pinned().map(p => {
    const dx = (p.lng - pos.lng) * k * cos, dy = -(p.lat - pos.lat) * k, d = Math.hypot(dx, dy) || 1, s = R(d) / d;
    const x = dx * s, y = dy * s, on = sel === p.n;
    const lab = on ? `<g transform="translate(0 -20)"><rect x="${-p.n.length * 3.4 - 5}" y="-7" width="${p.n.length * 6.8 + 10}" height="11" rx="5.5" fill="var(--sf)" stroke="var(--line)"/><text y="1.5" text-anchor="middle" font-size="6.5" font-weight="700" fill="var(--ink)">${esc(p.n)}</text></g>` : '';
    return `<g data-p="${esc(p.n)}" style="cursor:pointer" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${on ? 1.35 : 1})"><ellipse cy=".5" rx="3" ry="1.2" fill="#0003"/><path d="M0 0C-3-4-6-7-6-10.5a6 6 0 0 1 12 0C6-7 3-4 0 0z" fill="${col[pinColor(p)]}" stroke="#fff"/>${p.lc ? '<text y="-8.4" text-anchor="middle" font-size="6" font-weight="800" fill="#fff">₩</text>' : '<circle cy="-10.5" r="2" fill="#fff"/>'}${lab}</g>`;
  }).join('');
  svg.innerHTML = `<rect x="-400" y="-400" width="800" height="800" fill="var(--map)"/>${g}${rings}<circle class="ping" r="5" fill="none" stroke="var(--blue)" stroke-width="1.5"/><circle r="4.5" fill="var(--blue)" stroke="#fff" stroke-width="1.6"/>${pins}`;
}

function renderKakaoMap() {
  const K = window.kakao.maps;
  if (!kmap) {
    kmap = new K.Map($('kmap'), { center: new K.LatLng(pos.lat, pos.lng), level: 4 });
    meOv = new K.CustomOverlay({ map: kmap, position: new K.LatLng(pos.lat, pos.lng), content: '<div class="me"></div>', zIndex: 5 });
    // 확대하면 모든 핀에 가게 이름 표시 (바탕 지도의 다른 가게와 헷갈리지 않게)
    K.event.addListener(kmap, 'zoom_changed', () => { const on = kmap.getLevel() <= 3; if (on !== labelsOn) { labelsOn = on; renderKakaoMap(); } });
  }
  overlays.forEach(o => o.setMap(null)); overlays = [];
  for (const p of pinned()) {
    const el = document.createElement('div');
    el.className = `kpin ${pinColor(p)}${sel === p.n ? ' on' : ''}`;
    el.dataset.p = p.n;
    el.innerHTML = `<span>${p.lc ? '₩' : ''}</span>${sel === p.n ? `<em>${esc(p.n)}</em>` : labelsOn ? `<em class="sm">${esc(p.n)}</em>` : ''}`;
    el.onclick = () => select(p.n, true);
    overlays.push(new K.CustomOverlay({ map: kmap, position: new K.LatLng(p.lat, p.lng), content: el, yAnchor: 1, zIndex: sel === p.n ? 3 : 2 }));
  }
}
const renderMap = () => { if (!pos) return; window.kakao?.maps?.Map && !$('kmap').hidden ? renderKakaoMap() : renderSvgMap(); };
const near = () => { renderCats(); renderList(); renderMap(); };

function select(n, fromMap) {
  sel = sel === n ? null : n;
  renderList(); renderMap();
  if (fromMap) document.querySelector('.item.on')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  if (sel && kmap) { const p = all.find(x => x.n === sel); p && kmap.panTo(new window.kakao.maps.LatLng(p.lat, p.lng)); }
}

/* ---------- 결제 알림 ---------- */
function ingest(item) {
  const text = item.text ?? item;
  const ts = item.ts || Date.now();
  // 같은 승인 문구 = 같은 결제 (카톡·문자 알림이 갱신돼 다시 와도 한 번만)
  let h = 0; for (const ch of String(text).replace(/\s+/g, '')) h = (h * 31 + ch.charCodeAt(0)) | 0;
  const id = 'n' + h;
  if (S.tx.some(t => t.id === id)) return null;
  const p = parseNoti(text, ts);
  if (!p) return null;
  const key = sourceKey(p);
  // 카드사에 내 카드가 한 장뿐이면 자동 연결
  if (!(key in S.map)) {
    const same = cards().filter(c => S.own[c.id] && p.issuer && c.iss === p.issuer && (!p.check || c.kind === '체크'));
    S.map[key] = same.length === 1 ? same[0].id : null;
  }
  const tx = { id, ...p, key, cardId: S.map[key], pkg: item.pkg || null };
  S.tx.unshift(tx); S.tx = S.tx.slice(0, 1000);
  save();
  return tx;
}

function renderNoti(msg) {
  const app = isApp();
  notiEnabled().then(en => {
    $('notiStatus').innerHTML = app
      ? (en ? '<span class="bd ok">알림 수집 중</span> 카드 승인 알림과 문자가 오면 자동으로 기록돼요.'
        : '<span class="bd">꺼짐</span> 설정에서 이 앱의 <b>알림 접근</b>을 허용해 주세요. <button class="btn" id="notiOpen">설정 열기</button>')
      : '자동 수집은 <b>안드로이드 앱</b>에서 동작해요. 웹에서는 받은 알림 문구를 붙여넣어 기록할 수 있어요.';
    const b = $('notiOpen'); if (b) b.onclick = openNotiSettings;
  });
  const keys = Object.keys(S.map).filter(k => !S.map[k]);
  $('notiMap').innerHTML = keys.map(k => `<div class="row"><label for="m-${esc(k)}">새 카드 <b>${esc(k)}</b> 은 어떤 카드인가요?</label><select id="m-${esc(k)}" data-map="${esc(k)}"><option value="">선택</option>${cards().map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}<option value="-">내 카드 아님</option></select></div>`).join('');
  const name = id => cards().find(c => c.id === id)?.name || (id === '-' ? '제외' : '카드 미지정');
  $('notiList').innerHTML = S.tx.slice(0, 8).map(t => `<li><span><b>${esc(t.merchant || '가맹점 미상')}</b><small>${new Date(t.ts).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })} · ${esc(t.key)} → ${esc(name(t.cardId))}</small></span><span class="${t.amount < 0 ? 'neg' : ''}">${won(t.amount)}</span><button class="x" data-del="${esc(t.id)}" aria-label="삭제">×</button></li>`).join('') || '<li class="hint">아직 기록된 결제가 없어요.</li>';
  $('notiMsg').textContent = msg || '';
}

/* ---------- 지갑 ---------- */
function renderWallet() {
  renderLocals();
  $('issuers').innerHTML = ISSUERS.concat(['기타']).map(i => { const n = cards().filter(c => c.iss === i && S.own[c.id]).length; return `<button class="iss" data-i="${i}" aria-pressed="${iss === i}">${i}${n ? `<span>${n}장</span>` : ''}</button>`; }).join('');
  const cs = cards().filter(c => c.iss === iss);
  $('cards').innerHTML = cs.length ? cs.map(c => {
    const ti = tierOf(c), auto = tierInfo(c), pg = progress(c, S.tx);
    const pct = pg.next ? Math.min(100, pg.total / pg.next * 100) : 100;
    const prog = c.th ? `<div class="prog"><div class="pl"><span>이번 달 ${man(pg.total)}</span><span>${pg.next ? `다음 구간까지 ${man(pg.next - pg.total)}` : '최고 구간'}</span></div><div class="bar"><i style="width:${pct}%"></i></div></div>` : '';
    return `<div class="cc"><div class="face${S.photo[c.id] ? ' photo' : ''}" style="${bg(c)}"><div class="chp"></div><div><div class="nm">${esc(c.name)}</div><div class="is">${c.iss}카드 · ${c.kind}</div></div></div>
    <label class="own"><input type="checkbox" data-own="${c.id}" ${S.own[c.id] ? 'checked' : ''}> 보유 중 ${c.disc ? `<span class="pill">${c.disc}</span>` : ''}${c.chk ? `<span class="pill">${c.chk}</span>` : ''}</label>
    ${c.custom ? '' : `<div class="row"><label for="t-${c.id}">전월실적</label>${auto
      ? `<b>${c.tiers[ti]}</b><span class="pill ok">결제 알림 기준 자동 · 지난달 ${man(auto.total)}</span>`
      : `<select id="t-${c.id}" data-tier="${c.id}">${c.tiers.map((t, i) => `<option value="${i}" ${i === ti ? 'selected' : ''}>${t}</option>`).join('')}</select>`}<span class="hint">${esc(c.limit[ti] || '')}</span></div>`}
    ${prog}
    <ul class="ben">${c.ben.map(b => `<li class="${(b.v[ti] || 0) === 0 ? 'off' : ''}">${esc(b.t)}</li>`).join('')}</ul>
    <div class="row"><label class="up"><input type="file" accept="image/*" data-photo="${c.id}">내 카드 사진 등록</label>${S.photo[c.id] ? `<button class="btn" data-rm="${c.id}">사진 지우기</button>` : ''}${c.custom ? `<button class="btn" data-delcard="${c.id}">카드 삭제</button>` : ''}</div></div>`;
  }).join('') : `<p class="hint">${iss === '기타' ? '' : iss + '카드는 '}아직 등록된 카드가 없어요. 아래 <b>내 카드 직접 추가</b>로 넣어 주세요.</p>`;
  renderNoti();
}

/* ---------- 화면 전환과 이벤트 ---------- */
function view(w) {
  $('vNear').hidden = w; $('vWallet').hidden = !w; $('cats').hidden = w;
  $('ttl').firstChild.textContent = w ? '내 지갑' : '내 주변';
  $('sub').textContent = w ? '가진 카드와 지역화폐, 결제 알림을 관리해요' : subText;
  $('tNear').setAttribute('aria-pressed', !w); $('tWallet').setAttribute('aria-pressed', w);
  if (w) renderWallet(); else { near(); kmap && kmap.relayout(); }
  scrollTo(0, 0);
}
let subText = '위치 확인 중…';

$('tNear').onclick = () => view(false);
$('tWallet').onclick = () => view(true);
$('cats').onclick = e => {
  if (e.target.closest('#lcChip')) { lcOnly = !lcOnly; sel = null; near(); return; }
  const b = e.target.closest('[data-c]'); if (!b) return; cat = b.dataset.c; sel = null; near();
};
$('sum').onclick = e => { if (e.target.closest('#sumLc')) { lcOnly = true; sel = null; near(); } };
$('list').onclick = e => { if (e.target.closest('a')) return; const b = e.target.closest('[data-p]'); b && select(b.dataset.p); };
$('list').onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-p]')) { e.preventDefault(); select(e.target.dataset.p); } };
$('svgmap').onclick = e => { const b = e.target.closest('[data-p]'); b && select(b.dataset.p, true); };
$('locals').onchange = e => {
  const a = e.target.dataset.area; if (!a || !S.locals[a]) return;
  if (e.target.matches('input[type=checkbox]')) S.locals[a].on = e.target.checked ? 1 : 0;
  if (e.target.matches('select')) { if (e.target.dataset.k === 'pay') S.locals[a].pay = e.target.value; else S.locals[a].rate = +e.target.value; }
  save(); refreshOwn();
};
$('locals').onclick = e => { const b = e.target.closest('[data-dellocal]'); if (!b) return; delete S.locals[b.dataset.dellocal]; save(); refreshOwn(); renderLocals(); };
$('localSug').onclick = e => { const b = e.target.closest('[data-addlocal]'); if (!b) return; const a = b.dataset.addlocal; S.locals[a] = { name: localName(a), rate: 7, on: 1 }; save(); refreshOwn(); renderLocals(); };
$('cards').addEventListener('click', e => { const b = e.target.closest('[data-delcard]'); if (!b) return; S.custom = S.custom.filter(c => c.id !== b.dataset.delcard); delete S.own[b.dataset.delcard]; save(); renderWallet(); });
$('issuers').onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; iss = b.dataset.i; renderWallet(); };
$('cards').onchange = e => {
  const t = e.target;
  if (t.dataset.own) { S.own[t.dataset.own] = t.checked ? 1 : 0; save(); renderWallet(); }
  if (t.dataset.tier) { S.tier[t.dataset.tier] = +t.value; save(); renderWallet(); }
  if (t.dataset.photo && t.files[0]) {
    const id = t.dataset.photo, img = new Image(), fr = new FileReader();
    fr.onload = () => { img.onload = () => { const cv = document.createElement('canvas'); cv.width = 480; cv.height = 303; const x = cv.getContext('2d'), s = Math.max(480 / img.width, 303 / img.height); x.drawImage(img, (480 - img.width * s) / 2, (303 - img.height * s) / 2, img.width * s, img.height * s); S.photo[id] = cv.toDataURL('image/jpeg', .8); save(); renderWallet(); }; img.src = fr.result; };
    fr.readAsDataURL(t.files[0]);
  }
};
$('cards').onclick = e => { const b = e.target.closest('[data-rm]'); if (!b) return; delete S.photo[b.dataset.rm]; save(); renderWallet(); };
$('notiForm').onsubmit = e => {
  e.preventDefault();
  const tx = ingest({ text: $('notiText').value, ts: Date.now() });
  if (tx) { $('notiText').value = ''; renderWallet(); renderNoti(`${tx.merchant || '가맹점 미상'} ${won(tx.amount)} 기록했어요.`); }
  else renderNoti('카드 승인 알림으로 읽지 못했어요. 문구 전체를 붙여넣어 주세요.');
};
$('notiMap').onchange = e => { const k = e.target.dataset.map; if (!k) return; S.map[k] = e.target.value || null; S.tx.forEach(t => { if (t.key === k) t.cardId = S.map[k]; }); save(); renderWallet(); };
$('notiList').onclick = e => { const b = e.target.closest('[data-del]'); if (!b) return; S.tx = S.tx.filter(t => t.id !== b.dataset.del); save(); renderWallet(); };

// 이 가맹점의 지역화폐(가게 주소의 시·군·구)를 내가 지갑에 등록했는지
// 내가 쓰는 결제 방법(카드·모바일·지류)이 되는 가맹점만 '내 지역화폐'로 (예: 성남 아동수당 = 성남사랑 카드)
const payOk = (L, p) => !L.pay || L.pay === 'all' || !p.pay?.length || p.pay.includes(L.pay);
const markOwn = p => (p.lc ? { ...p, own: !!S.locals[p.area] && payOk(S.locals[p.area], p) } : p);
const refreshOwn = () => { all = all.map(markOwn); };
const lcLabel = p => {
  const L = S.locals[p.area];
  if (p.own) return `${esc(L.name)} 가맹점`;
  if (L) return `${esc(L.name)} 가맹점 · ${esc(L.pay)} 결제 안 됨`;
  return `${esc(p.area ? localName(p.area) : '지역화폐')} 가맹점`;
};
const hasWallet = () => Object.values(S.own).some(Boolean) || Object.keys(S.locals).length > 0;

// 처음 온 사람에게: 지갑이 비어 있으면 안내, 이 동네 지역화폐가 있으면 바로 추가 제안
function nearbyAreas() {
  const cnt = {};
  all.forEach(p => { if (p.lc && p.area && !S.locals[p.area]) cnt[p.area] = (cnt[p.area] || 0) + 1; });
  return Object.entries(cnt).sort((a, b) => b[1] - a[1]);
}
function renderIntro() {
  const sug = nearbyAreas()[0];
  let h = '';
  if (sug) h += `<div class="intro"><div><b>이 동네 지역화폐: ${esc(localName(sug[0]))}</b><span>근처 가맹점 ${sug[1]}곳. 가지고 계시면 등록해 두세요.</span></div><button class="btn pri" data-addlocal="${esc(sug[0])}">내 지갑에 추가</button></div>`;
  if (!Object.values(S.own).some(Boolean)) h += `<div class="intro"><div><b>가진 카드를 등록해 보세요</b><span>가게마다 어떤 카드가 가장 이득인지 알려드려요. 카드 정보는 이 기기에만 저장돼요.</span></div><button class="btn pri" id="goWallet">내 지갑으로</button></div>`;
  $('intro').innerHTML = h;
}
$('intro').onclick = e => {
  if (e.target.closest('#goWallet')) return view(true);
  const b = e.target.closest('[data-addlocal]'); if (!b) return;
  const a = b.dataset.addlocal; S.locals[a] = { name: localName(a), rate: 7, on: 1 }; save(); refreshOwn(); near();
};

function renderLocals() {
  const ks = Object.keys(S.locals);
  $('locals').innerHTML = ks.map(a => { const L = S.locals[a]; return `<div class="lrow"><div class="lface">₩</div><div class="lmid"><b>${esc(L.name)}</b><span class="hint">${esc(a)} 가맹점에서 사용</span><div class="row"><label for="lr-${esc(a)}">충전 할인율</label><select id="lr-${esc(a)}" data-area="${esc(a)}">${[3, 5, 6, 7, 8, 10, 15].map(r => `<option value="${r}" ${r === L.rate ? 'selected' : ''}>${r}%</option>`).join('')}</select></div><div class="row"><label for="lp-${esc(a)}">결제 방법</label><select id="lp-${esc(a)}" data-area="${esc(a)}" data-k="pay">${[['all', '전체'], ['카드', '카드'], ['모바일', '모바일'], ['지류', '지류(종이)']].map(([v, t]) => `<option value="${v}" ${(L.pay || 'all') === v ? 'selected' : ''}>${t}</option>`).join('')}</select><button class="btn" data-dellocal="${esc(a)}">삭제</button></div>${a === '성남시' ? '<p class="hint">성남시 아동수당은 성남사랑 체크카드로 지급돼요. 결제 방법을 <b>카드</b>로 두면 카드로 결제되는 가맹점만 표시해요.</p>' : ''}</div><label class="sw" aria-label="${esc(L.name)} 사용"><input type="checkbox" data-area="${esc(a)}" ${L.on ? 'checked' : ''}></label></div>`; }).join('') || '<p class="hint">등록한 지역화폐가 없어요.</p>';
  const sug = nearbyAreas();
  $('localSug').innerHTML = sug.length ? `<p class="hint">지금 위치 근처 지역화폐</p><div class="row">${sug.slice(0, 4).map(([a, n]) => `<button class="btn" data-addlocal="${esc(a)}">+ ${esc(localName(a))} (${n}곳)</button>`).join('')}</div>` : '';
}

/* 카드 직접 추가 */
const kindOpts = ['신용', '체크'];
function benRow() { return `<div class="row brow"><select aria-label="업종"><option value="*">모든 가맹점</option>${Object.entries(CAT).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select><input type="number" min="0" max="100" step="0.1" inputmode="decimal" aria-label="할인·적립률(%)" placeholder="%"><select aria-label="방식"><option>할인</option><option>적립</option></select></div>`; }
$('addCardBtn').onclick = () => { $('addCard').hidden = !$('addCard').hidden; if (!$('benRows').children.length) $('benRows').innerHTML = benRow(); $('acIss').innerHTML = ISSUERS.concat(['기타']).map(i => `<option ${i === iss ? 'selected' : ''}>${i}</option>`).join(''); $('acKind').innerHTML = kindOpts.map(k => `<option>${k}</option>`).join(''); };
$('addBen').onclick = () => $('benRows').insertAdjacentHTML('beforeend', benRow());
$('addCard').onsubmit = e => {
  e.preventDefault();
  const name = $('acName').value.trim(); if (!name) return $('acName').focus();
  const ben = [...$('benRows').children].map(r => { const [cat, pct, how] = r.querySelectorAll('select,input'); const v = +pct.value; return v > 0 ? { cats: [cat.value], v: [v], t: `${cat.value === '*' ? '모든 가맹점' : CAT[cat.value]} ${v}% ${how.value}` } : null; }).filter(Boolean);
  if (!ben.length) return $('benRows').querySelector('input')?.focus();
  const id = 'u' + Date.now().toString(36);
  const hue = [...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 360;
  S.custom = (S.custom || []).concat([{ id, custom: 1, iss: $('acIss').value, name, kind: $('acKind').value, g: [`hsl(${hue} 55% 35%)`, `hsl(${(hue + 40) % 360} 60% 60%)`], tiers: ['기본'], th: null, limit: [''], ben }]);
  S.own[id] = 1; iss = $('acIss').value; save();
  $('addCard').reset(); $('benRows').innerHTML = ''; $('addCard').hidden = true; renderWallet();
};

/* 내 위치로: 다시 위치를 잡고, 많이 움직였으면 주변 가게도 새로 불러옴 */
async function refresh(p) {
  pos = p;
  const r = await loadNearby(pos, CFG.radius || 1000);
  demo = r.demo;
  all = mergeLocal(r.places, r.merchants).map(markOwn);
  subText = `${p.place ? p.place + ' 중심' : p.demo ? '기본 위치(성남시청)' : '현재 위치'} · 반경 ${fmtD(CFG.radius || 1000)}`;
  if ($('vWallet').hidden) $('sub').textContent = subText;
}
$('locBtn').onclick = async () => {
  const b = $('locBtn'); if (b.classList.contains('busy')) return;
  b.classList.add('busy');
  const p = await getPosition();
  const moved = !pos || haversine(pos, p) > 150;
  if (moved) { sel = null; await refresh(p); } else pos = p;
  if (kmap) { const ll = new window.kakao.maps.LatLng(pos.lat, pos.lng); meOv?.setPosition(ll); kmap.setLevel(4); kmap.panTo(ll); }
  near();
  b.classList.remove('busy');
};

/* ---------- 홈 화면 설치(PWA)와 의견 보내기 ---------- */
let deferredInstall = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; if (!standalone()) $('instBtn').hidden = false; });
if (!standalone() && isIOS) $('instBtn').hidden = false;
$('instBtn').onclick = async () => {
  if (deferredInstall) { deferredInstall.prompt(); const r = await deferredInstall.userChoice; if (r.outcome === 'accepted') $('instBtn').hidden = true; deferredInstall = null; return; }
  $('instHow').innerHTML = isIOS
    ? '사파리 아래쪽 <b>공유 버튼(네모에 화살표)</b>을 누르고 <b>홈 화면에 추가</b>를 고르세요.'
    : '브라우저 메뉴(⋮)에서 <b>홈 화면에 추가</b> 또는 <b>앱 설치</b>를 고르세요.';
  $('instSheet').hidden = false;
};
$('instClose').onclick = () => { $('instSheet').hidden = true; };
window.addEventListener('appinstalled', () => { $('instBtn').hidden = true; });
if (CFG.feedbackUrl) { $('fbLink').href = CFG.feedbackUrl; $('fbLink').hidden = false; }
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});

/* ---------- 시작 ---------- */
function loadKakaoSdk() {
  return new Promise(res => {
    if (!CFG.kakaoJsKey) return res(false);
    const s = document.createElement('script');
    s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(CFG.kakaoJsKey)}&autoload=false`;
    s.onload = () => window.kakao.maps.load(() => res(true));
    s.onerror = () => res(false);
    document.head.appendChild(s);
  });
}

// 지역 안내 페이지에서 온 경우: ?at=위도,경도&place=수원시 → 그 지역을 중심으로 시작
function startAt() {
  try {
    const q = new URLSearchParams(location.search), at = (q.get('at') || '').split(',').map(Number);
    if (at.length !== 2 || !at.every(Number.isFinite) || Math.abs(at[0] - 36) > 4 || Math.abs(at[1] - 128) > 4) return null;
    return { lat: at[0], lng: at[1], place: (q.get('place') || '').slice(0, 20) };
  } catch (e) { return null; }
}
(async () => {
  near();
  startNoti(item => { if (ingest(item) && !$('vWallet').hidden) renderWallet(); });
  loadDeals().then(r => { deals = r.deals; renderList(); });
  if (new URLSearchParams(location.search).get('cat') === 'cafe') cat = 'cafe';
  const fixed = startAt();
  const [p, sdk] = await Promise.all([fixed || getPosition(), loadKakaoSdk()]);
  pos = p;
  if (sdk) { $('kmap').hidden = false; $('svgmap').hidden = true; }
  await refresh(p);
  near();
})();
