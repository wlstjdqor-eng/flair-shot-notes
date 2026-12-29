# 플레어 샷 노트

플레어 58 수동 에스프레소 머신과 부쿠(BOOKOO) 미니 저울, 에스프레소 모니터를 위한 추출 기록 웹앱입니다.
압력, 유량, 무게를 실시간으로 보고, 맛을 기록하면 다음 샷에서 바꿀 한 가지를 제안합니다.

## 아이패드에서 쓰기

Safari와 Chrome은 아이패드에서 웹 블루투스를 지원하지 않습니다. [Bluefy](https://apps.apple.com/kr/app/bluefy/id1492822055)에서 이 앱의 주소를 여세요.
기록은 서버로 보내지 않고 브라우저 안에만 저장합니다. 기기 화면의 백업 기능으로 가끔 복사해 두세요.

## 개발

빌드 과정이 없습니다. 폴더를 정적 웹 서버로 열면 됩니다.

    npm test                              # 통신 규격, 분석, 저장 데이터 테스트
    node test/ui.cjs <캡처 폴더> flow     # 화면 테스트 (flow, layout, device), Playwright 필요

블루투스 규격: https://github.com/BooKooCode/OpenSource
