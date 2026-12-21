// 안드로이드 앱(Capacitor)에서만 동작하는 결제 알림 수집 브리지
const plugin = () => window.Capacitor?.Plugins?.CardNoti || null;
export const isApp = () => !!plugin();

export async function notiEnabled() {
  const p = plugin(); if (!p) return null;
  try { return (await p.isEnabled()).enabled; } catch { return false; }
}
export async function openNotiSettings() { const p = plugin(); if (p) await p.openSettings(); }

// 앱이 꺼져 있던 동안 쌓인 알림 + 실시간 알림
export async function startNoti(onItem) {
  const p = plugin(); if (!p) return;
  try { const { items } = await p.drain(); (items || []).forEach(onItem); } catch {}
  p.addListener('notification', onItem);
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible') return;
    try { const { items } = await p.drain(); (items || []).forEach(onItem); } catch {}
  });
}
