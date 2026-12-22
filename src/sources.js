import { brandOf } from './cards.js';
import { haversine } from './match.js';

const CFG = window.CR_CONFIG || {};
const API = (CFG.apiBase || '').replace(/\/$/, '');
export const DEFAULT_POS = { lat: 37.4200, lng: 127.1267 }; // 성남시청 부근

export function getPosition() {
  return new Promise(res => {
    if (!navigator.geolocation) return res({ ...DEFAULT_POS, demo: 1 });
    navigator.geolocation.getCurrentPosition(
      p => res({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => res({ ...DEFAULT_POS, demo: 1 }),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
  });
}

async function getJSON(url) {
  const r = await fetch(url, { headers: { accept: 'application/json' } });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}

// 실제 API → 실패하면 샘플 데이터
export async function loadNearby(pos, radius = 1000) {
  // 좌표를 약 100m 단위로 반올림 → 근처 사용자끼리 서버 캐시를 공유해 무료 호출 한도를 아낌
  const rd = v => Math.round(v * 1000) / 1000;
  const q = `lat=${rd(pos.lat)}&lng=${rd(pos.lng)}&r=${radius}`;
  try {
    const [pl, lc] = await Promise.all([getJSON(`${API}/api/places?${q}`), getJSON(`${API}/api/local?${q}`)]);
    const fix = x => ({ ...x, b: x.b || brandOf(x.n), d: Math.round(haversine(pos, x)) });
    return { places: pl.places.map(fix), merchants: lc.merchants.map(fix), demo: false };
  } catch (e) {
    const { demoData } = await import('./demo.js');
    return { ...demoData(pos), demo: true };
  }
}
