# 수능 영단어

수능 기출 빈출 단어를 쇼츠처럼 넘기면서 외우는 웹앱이에요. 레벨 테스트로 단어장을 짜고, Day마다 공부한 뒤 시험을 봐요.

- 앱 주소: https://minjoon-star.github.io/CSAT-voca/
- 아이폰 설치: Safari로 앱 주소 열기 → 공유 → 홈 화면에 추가

## 파일

- `data/words.json` 단어
- `data/examples.json` 예문
- `data/passages.json` 지문
- `data/ui.ko.json` 화면 문구
- `tools/` 데이터를 만들고 검사하는 스크립트

파일을 바꾼 뒤에는 `python3 tools/stamp_sw.py`로 `sw.js` 버전을 새로 찍어야 이미 설치된 앱이 새 파일을 받아요.
