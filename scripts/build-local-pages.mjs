// 지역별 안내 페이지(검색 유입용) 생성: node scripts/build-local-pages.mjs
// 결과: local/<slug>.html, local/index.html, sitemap.xml, robots.txt
import { writeFileSync, mkdirSync } from 'node:fs';
const SITE = 'https://card-radar-nu.vercel.app';
// [slug, 도시, 시도, 위도, 경도, 지역화폐 이름(확실한 것만, 없으면 null)]
const CITIES = [
  ['seongnam', '성남시', '경기', 37.4200, 127.1265, '성남사랑상품권'],
  ['seoul', '서울', '서울', 37.5665, 126.9780, '서울사랑상품권'],
  ['busan', '부산', '부산', 35.1798, 129.0750, '동백전'],
  ['daegu', '대구', '대구', 35.8714, 128.6014, '대구로페이'],
  ['incheon', '인천', '인천', 37.4563, 126.7052, '인천e음'],
  ['gwangju', '광주', '광주', 35.1601, 126.8514, '광주상생카드'],
  ['daejeon', '대전', '대전', 36.3504, 127.3845, '대전사랑카드'],
  ['ulsan', '울산', '울산', 35.5396, 129.3115, '울산페이'],
  ['sejong', '세종', '세종', 36.4800, 127.2890, '여민전'],
  ['suwon', '수원시', '경기', 37.2636, 127.0286, '수원페이'],
  ['goyang', '고양시', '경기', 37.6584, 126.8320, '고양페이'],
  ['yongin', '용인시', '경기', 37.2411, 127.1776, '용인와이페이'],
  ['bucheon', '부천시', '경기', 37.5035, 126.7660, '부천페이'],
  ['ansan', '안산시', '경기', 37.3219, 126.8309, '다온'],
  ['anyang', '안양시', '경기', 37.3943, 126.9568, null],
  ['namyangju', '남양주시', '경기', 37.6360, 127.2165, null],
  ['hwaseong', '화성시', '경기', 37.1995, 126.8312, '행복화성지역화폐'],
  ['pyeongtaek', '평택시', '경기', 36.9921, 127.1129, null],
  ['uijeongbu', '의정부시', '경기', 37.7381, 127.0337, null],
  ['siheung', '시흥시', '경기', 37.3800, 126.8030, '시루'],
  ['paju', '파주시', '경기', 37.7600, 126.7800, '파주페이'],
  ['gimpo', '김포시', '경기', 37.6153, 126.7156, '김포페이'],
  ['gwangmyeong', '광명시', '경기', 37.4786, 126.8646, null],
  ['hanam', '하남시', '경기', 37.5393, 127.2148, null],
  ['cheongju', '청주시', '충북', 36.6424, 127.4890, '청주페이'],
  ['cheonan', '천안시', '충남', 36.8151, 127.1139, '천안사랑카드'],
  ['jeonju', '전주시', '전북', 35.8242, 127.1480, '전주사랑상품권'],
  ['pohang', '포항시', '경북', 36.0190, 129.3435, '포항사랑상품권'],
  ['changwon', '창원시', '경남', 35.2280, 128.6811, '누비전'],
  ['gimhae', '김해시', '경남', 35.2285, 128.8894, '김해사랑상품권'],
  ['jeju', '제주', '제주', 33.4996, 126.5312, '탐나는전'],
];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const css = `:root{color-scheme:light dark;--bg:light-dark(#fff,#111418);--ink:light-dark(#191f28,#eef1f4);--mute:light-dark(#6b7684,#9aa4b0);--line:light-dark(#e5e8eb,#2a3038);--blue:#3182f6;--soft:light-dark(#f2f6ff,#18202c)}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);word-break:keep-all;font:16px/1.65 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif}
main{max-width:720px;margin:0 auto;padding:28px max(5vw,16px) 56px}a{color:var(--blue)}
h1{font-size:30px;line-height:1.25;margin:8px 0 12px}h2{font-size:20px;margin:36px 0 10px}p{margin:0 0 12px}.mute{color:var(--mute);font-size:14px}
.cta{display:flex;align-items:center;justify-content:center;min-height:56px;margin:22px 0;background:var(--blue);color:#fff;border-radius:14px;font-weight:700;font-size:18px;text-decoration:none}
ol{padding-left:20px}li{margin:6px 0}.faq dt{font-weight:700;margin-top:14px}.faq dd{margin:4px 0 0}
.box{background:var(--soft);border-radius:14px;padding:16px;margin:18px 0}.cities{display:flex;flex-wrap:wrap;gap:8px;padding:0;list-style:none}.cities a{display:inline-block;padding:6px 12px;border:1px solid var(--line);border-radius:999px;text-decoration:none;color:var(--ink);font-size:14px}
header a{font-weight:700;text-decoration:none;color:var(--ink)}`;
const shell = (title, desc, url, body, ld) => `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:url" content="${url}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${SITE}/og.png">
<link rel="icon" href="/icons/icon-192.png"><style>${css}</style>${ld ? `<script type="application/ld+json">${JSON.stringify(ld)}</script>` : ''}
<script defer src="/_vercel/insights/script.js"></script></head>
<body><main><header><a href="/">📍 카드레이더</a></header>${body}
<p class="mute" style="margin-top:40px">가맹점 정보는 공공데이터포털의 한국조폐공사 지역사랑상품권 가맹점 정보를 바탕으로 하며, 해지된 가맹점은 뺐어요. 지역화폐 이름과 사용처는 지자체 사정에 따라 바뀔 수 있으니 결제 전에 가게에서 한 번 더 확인하세요.</p></main></body></html>
`;
const others = me => `<h2>다른 지역</h2><ul class="cities">${CITIES.filter(c => c[0] !== me).map(c => `<li><a href="/local/${c[0]}">${esc(c[1])}</a></li>`).join('')}</ul>`;
mkdirSync('local', { recursive: true });
for (const [slug, city, sido, lat, lng, brand] of CITIES) {
  const cur = brand ? `${brand}(${city} 지역화폐)` : `${city} 지역화폐(지역사랑상품권)`;
  const short = brand || `${city} 지역화폐`;
  const title = `${short} 가맹점 지도 · ${city} 사용처 찾기 | 카드레이더`;
  const desc = `${cur} 쓸 수 있는 ${city} 가게를 지도에서 바로 찾아보세요. 내 주변 가맹점을 음식점·카페·마트 등 업종별로 보고, 카드·모바일·지류 결제 방법까지 확인할 수 있어요. 무료, 가입 없음.`;
  const go = `/?at=${lat},${lng}&place=${encodeURIComponent(city)}`;
  const faq = [
    [`${short} 가맹점은 어떻게 찾나요?`, `아래 버튼으로 지도를 열면 ${city} 중심으로 가맹점이 표시돼요. 지도의 위치 버튼(⊙)을 누르면 지금 있는 곳 주변 1km 안의 가맹점을 보여줘요.`],
    ['가맹점 정보는 어디서 가져오나요?', '공공데이터포털에 공개된 한국조폐공사 지역사랑상품권 가맹점 정보를 사용하고, 해지된 가맹점은 제외해요.'],
    ['카드형·모바일·지류 상품권을 구분할 수 있나요?', '네. 가맹점마다 등록된 결제 방법(카드, 모바일, 지류)을 표시하고, 내가 쓰는 결제 방법으로 걸러 볼 수 있어요.'],
    ['돈이 드나요? 가입해야 하나요?', '무료이고 가입도 필요 없어요. 위치는 주변 가게를 찾을 때만 쓰고 저장하지 않아요.'],
  ];
  if (slug === 'seongnam') faq.splice(1, 0, ['성남 아동수당도 쓸 수 있는 곳을 볼 수 있나요?', "아동수당은 성남사랑상품권 카드로 지급돼요. 지도에서 결제 방법을 '카드'로 고르면 카드 결제가 등록된 가맹점만 볼 수 있어요. 실제 사용 가능 여부는 가게에서 한 번 더 확인하세요."]);
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<p class="mute">${esc(sido)} · 지역화폐 가맹점 지도</p>
<h1>${esc(short)} 가맹점 지도<br>${esc(city)} 사용처 바로 찾기</h1>
<p>${esc(cur)}를 받을 수 있는 가게, 일일이 검색하지 말고 지도에서 한눈에 보세요. 지금 있는 곳 주변의 가맹점이 핀으로 표시되고, 음식점·카페·마트·병원 같은 업종으로 골라 볼 수 있어요.</p>
<a class="cta" href="${go}">지도에서 ${esc(city)} 가맹점 보기</a>
<div class="box"><b>이런 분께 좋아요</b><ol><li>${esc(short)} 쓸 곳을 찾느라 가게마다 물어보던 분</li><li>지금 있는 곳 근처에서 바로 쓸 수 있는 가게가 궁금한 분</li><li>지역화폐와 내 신용·체크카드 중 어디가 더 이득인지 알고 싶은 분</li></ol></div>
<h2>사용 방법</h2><ol><li>위 버튼을 눌러 지도를 열어요. 처음엔 ${esc(city)} 중심으로 보여요.</li><li>지도 오른쪽 아래 위치 버튼(⊙)을 누르면 지금 있는 곳 주변 가맹점으로 바뀌어요.</li><li>위쪽 '지역화폐 가맹점' 버튼과 업종 버튼으로 골라 봐요.</li><li>앱처럼 쓰고 싶으면 '홈 화면에 추가'를 눌러 설치하세요.</li></ol>
<h2>자주 묻는 질문</h2><dl class="faq">${faq.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl>
${others(slug)}`;
  writeFileSync(`local/${slug}.html`, shell(title, desc, `${SITE}/local/${slug}`, body, ld));
}
const idxBody = `<h1>지역별 지역화폐 가맹점 지도</h1><p>내가 사는 지역을 고르면 그 지역 지역화폐(지역사랑상품권) 가맹점을 지도에서 바로 볼 수 있어요.</p>
<ul class="cities">${CITIES.map(c => `<li><a href="/local/${c[0]}">${esc(c[5] ? `${c[1]} · ${c[5]}` : c[1])}</a></li>`).join('')}</ul>
<a class="cta" href="/">내 위치 주변 가맹점 보기</a>`;
writeFileSync('local/index.html', shell('지역별 지역화폐 가맹점 지도 | 카드레이더', '서울, 부산, 인천, 수원, 성남 등 지역별 지역화폐(지역사랑상품권) 가맹점을 지도에서 찾아보세요. 무료, 가입 없음.', `${SITE}/local/`, idxBody));
const today = new Date().toISOString().slice(0, 10);
const urls = ['/', '/coffee', '/local/', ...CITIES.map(c => `/local/${c[0]}`)];
writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`);
writeFileSync('robots.txt', `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${SITE}/sitemap.xml\n`);
console.log('pages', CITIES.length + 1);
