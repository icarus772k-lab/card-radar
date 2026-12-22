// 공개되어도 되는 설정만 여기에 둡니다. (REST 키·공공데이터 키는 Vercel 환경변수에)
window.CR_CONFIG = {
  kakaoJsKey: 'f8996b2b1d867cdca87a361c2e009dd0',            // 카카오 디벨로퍼스 > 앱 > JavaScript 키 (비우면 간이 지도)
  apiBase: '',               // 웹은 비워 두고, 안드로이드 앱에서는 'https://내앱.vercel.app'
  radius: 1000,              // 주변 검색 반경(m)
  localName: '성남사랑상품권',
  feedbackUrl: 'https://forms.gle/tghmUw4Xx3BaEFyU6',           // 의견 보내기 구글폼 주소 (비우면 버튼 숨김)
  localShort: '성남사랑',
  localRegion: '4113'       // 지역화폐 사용처지역코드 앞자리 (성남시 = 4113)
};
