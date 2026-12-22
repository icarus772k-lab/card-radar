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
  const q = `lat=${pos.lat}&lng=${pos.lng}&r=${radius}&region=${encodeURIComponent(CFG.localRegion || '')}`;
  try {
    const [pl, lc] = await Promise.all([getJSON(`${API}/api/places?${q}`), getJSON(`${API}/api/local?${q}`)]);
    const fix = x => ({ ...x, b: x.b || brandOf(x.n), d: Math.round(haversine(pos, x)) });
    return { places: pl.places.map(fix), merchants: lc.merchants.map(fix), demo: false };
  } catch (e) {
    const { demoData } = await import('./demo.js');
    return { ...demoData(pos), demo: true };
  }
}
