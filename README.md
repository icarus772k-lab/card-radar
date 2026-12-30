# 카드레이더

주변 가게마다 **지역화폐(성남사랑상품권) 가맹점인지**, **내 카드 중 무엇이 가장 이득인지** 알려주는 웹앱입니다.
안드로이드 앱으로 감싸면 **카드 결제 알림을 자동으로 읽어** 카드별 실적을 계산합니다.

- 웹: 위치 → 주변 가게(카카오) + 지역화폐 가맹점(공공데이터) → 결제수단 추천
- 안드로이드: 위 기능 + 카드 승인 알림(카드사 앱 푸시, 카드 문자) 자동 수집
- 개인 데이터(보유 카드, 결제 기록)는 **기기 안에만** 저장되고 서버로 가지 않습니다.

키가 없어도 **샘플 데이터로 바로 실행**됩니다. (`npm run dev` 후 접속)

---

## 1. 키 발급 (무료)

| 키 | 받는 곳 | 넣는 곳 |
|---|---|---|
| 카카오 **REST API 키** | developers.kakao.com → 내 애플리케이션 → 앱 키 | Vercel 환경변수 `KAKAO_REST_KEY` |
| 카카오 **JavaScript 키** | 같은 화면 | `config.js` 의 `kakaoJsKey` |
| 공공데이터포털 **인증키** | data.go.kr → "전국지역화폐가맹점표준데이터" 활용신청 | 가맹점 파일 만들 때만 사용 |

카카오 앱 설정 → **플랫폼 → Web**에 배포 주소(예: `https://card-radar.vercel.app`)와 `http://localhost:3000`을 등록해야 지도가 뜹니다.
또 **카카오맵 사용 설정**을 켜 주세요(콘솔 안내에 따름).

## 2. 성남 가맹점 데이터 만들기

둘 중 편한 방법으로 `data/merchants.json` 을 만듭니다.

```bash
# (가) 공공데이터포털에서 받은 CSV/JSON 파일로
node scripts/build-merchants.mjs 받은파일.csv

# (나) API로 바로 (Swagger에 나온 요청 주소를 그대로)
DATA_GO_KR_KEY=발급받은키 node scripts/build-merchants.mjs --url "https://apis.data.go.kr/....."
```

- 기본 필터는 **사용처지역코드 4113으로 시작(성남시)**, 지역코드가 없으면 **주소에 '성남시'** 입니다.
  다른 지역은 `--region 41110 --addr 수원시` 처럼 바꾸면 됩니다.
- 열 이름을 못 찾으면 첫 행의 열 이름을 출력합니다. 그때 `scripts/build-merchants.mjs` 의 `COLS` 에 열 이름을 추가하세요.
- 확인할 것: 받은 데이터에 **성남사랑상품권(제공기관 코나아이) 가맹점이 실제로 들어 있는지**. 이 데이터셋 설명 페이지만으로는 확인되지 않았습니다.

가맹점은 자주 바뀌니 한 달에 한 번 정도 다시 만들어 배포하세요.

## 3. Vercel 배포

1. 이 폴더를 GitHub 저장소로 올립니다.
2. vercel.com → Add New Project → 저장소 선택 → Framework는 **Other** 그대로 Deploy
3. Project Settings → Environment Variables 에 `KAKAO_REST_KEY` 추가 후 Redeploy
4. 받은 주소를 카카오 앱의 Web 플랫폼에 등록

폰에서 열고 **홈 화면에 추가**하면 앱처럼 쓸 수 있습니다.

## 4. 안드로이드 앱 (결제 알림 자동 수집)

필요한 것: Android Studio, Node.js

```bash
npm install
# config.js 의 apiBase 를 'https://내주소.vercel.app' 로 바꾼 뒤
npm run build:www
npx cap add android
```

그다음 `android-src/` 의 파일을 넣습니다.

| 파일 | 위치 |
|---|---|
| `CardNotiListener.kt`, `NotiStore.kt`, `CardNotiPlugin.kt`, `MainActivity.kt` | `android/app/src/main/java/com/joon/cardradar/` (MainActivity는 덮어쓰기) |
| `AndroidManifest-snippet.xml` 내용 | `android/app/src/main/AndroidManifest.xml` 의 안내된 위치 |

```bash
npm run android:sync
npm run android:open   # Android Studio에서 ▶ 실행
```

앱을 연 뒤 **내 지갑 → 결제 알림 → 설정 열기**에서 이 앱의 **알림 접근**을 허용하면 수집이 시작됩니다.

### 동작 방식
- 휴대폰에 오는 모든 알림 중 **금액(○○원) + 승인/결제/취소 + 카드 관련 단어**가 함께 있는 것만 골라 저장합니다.
  카드사 앱 푸시는 물론, **카드 문자를 받는 메시지 앱 알림**도 잡힙니다. 그래서 카드마다 푸시를 따로 신청하지 않았어도, 문자 알림만 받고 있으면 됩니다.
- 해석(금액, 가맹점, 누적금액, 카드 끝 4자리)은 웹앱의 `src/parser.js` 가 합니다.
- 처음 보는 카드(예: `신한(1234)`)는 **한 번만** 어떤 카드인지 골라 주면 됩니다. 그 카드사에 내 카드가 한 장뿐이면 자동으로 연결됩니다.
- **지난달 기록이 있으면 전월실적 구간을 자동 판정**하고, 이번 달 진행률(다음 구간까지 남은 금액)을 보여줍니다.
  카드사 알림에 '누적' 금액이 있으면 그 값을 우선 씁니다.

### 한계
- 알림을 끈 카드, 문자도 푸시도 안 받는 카드는 잡히지 않습니다. 그런 카드는 전월실적을 직접 고르면 됩니다.
- 아이폰은 다른 앱 알림을 읽을 수 없어 자동 수집이 불가합니다(웹 기능과 붙여넣기는 가능).
- 카드사 알림 문구는 제각각입니다. **`tests/parser.test.mjs` 의 예시는 흔한 형태를 본뜬 것**이라, 실제 알림 몇 개로 테스트를 추가하고 파서를 다듬어야 합니다.
- 알림 접근 권한을 쓰는 앱은 Play 스토어 심사가 까다롭습니다. 개인용 설치(APK)는 문제없습니다.

## 커피 행사 (오늘의 커피 딜)

`data/deals.json` 만 고치면 카페 목록 배지와 `/coffee` 페이지에 함께 반영됩니다.

- `ok: true` 인 행사만 보입니다. 자동 수집 초안은 `ok: false` 로 넣고 확인 후 바꾸세요.
- `end`(마감일)가 지나면 한국 시간 기준으로 자동으로 숨겨집니다. 마감일이 없는 행사는 보이지 않습니다.
- 매월 같은 날 행사는 `start`/`end` 대신 `monthlyDay` 를 씁니다.
- `brand` 는 `src/cards.js` 의 `BRANDS` 오른쪽 이름과 같아야 합니다.

## 5. 구조

```
index.html, styles.css, config.js   화면
src/app.js        화면 동작
src/cards.js      카드 혜택 DB (여기에 카드 추가)
src/match.js      결제수단 순위, 카카오 장소 ↔ 가맹점 매칭
src/parser.js     카드 승인 알림 해석
src/spend.js      월 실적, 구간 자동 판정
src/sources.js    API 호출 (실패 시 src/demo.js 샘플)
src/bridge.js     안드로이드 알림 플러그인 연결
api/places.js     카카오 로컬 검색 프록시 (Vercel)
api/local.js      반경 내 지역화폐 가맹점 (Vercel)
scripts/          가맹점 데이터 생성, 앱용 www 복사
android-src/      안드로이드 알림 수집 코드 (Kotlin)
tests/            npm test
```
