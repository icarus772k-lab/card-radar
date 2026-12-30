import { loadDeals, activeDeals, monthlyDeals, untilText, kstDate } from './deals.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const card = (d, when) => `<li class="deal"><div class="dh"><b>${esc(d.brand)}</b><span class="when">${esc(when)}</span></div><p class="dt">${esc(d.title)}</p><p class="mute">${esc(d.cond || '')}</p><a href="${esc(d.src)}" target="_blank" rel="noopener">출처: ${esc(d.srcName || '링크')}</a></li>`;

const { deals, updated, error } = await loadDeals();
const today = kstDate(), now = activeDeals(deals, today), monthly = monthlyDeals(deals, today);
document.getElementById('now').innerHTML = now.map(d => card(d, untilText(d, today))).join('')
  || `<li class="deal">${error ? '행사 정보를 불러오지 못했어요. 잠시 후 다시 열어 주세요.' : '지금 확인된 행사가 없어요. 새 행사를 찾으면 올려 둘게요.'}</li>`;
document.getElementById('monthly').innerHTML = monthly.map(d => card(d, `매월 ${d.monthlyDay}일`)).join('');
document.getElementById('monthlyBox').hidden = !monthly.length;
if (updated) document.getElementById('upd').textContent = `${updated.replaceAll('-', '.')} 확인`;
