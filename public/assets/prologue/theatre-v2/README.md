# 극장 v2 에셋

사용자가 제공한 `theatre-reference-20261201.zip`, `marionette-rig-20261201.zip`의 원화를 `scripts/build-theatre-art.py`로 변환한 WebP다. 분할·알파 자르기·균일 축소만 적용했다.

```sh
python3 scripts/build-theatre-art.py <theatre-reference-20261201 폴더> <marionette-rig-20261201 폴더>
```

- 직접 생성: `house-curtain.webp`(닫힌 막, 원화에 없음). 프레임의 술 장식을 뗀 자리는 주변 커튼 색으로 채웠다.
- 좌표(분할 상자, 손끝, 인형 사각형·회전축, 대화창 칸 위치)는 `src/prologue/theatreArt.json`에 함께 기록된다. 에셋을 바꾸면 스크립트를 다시 실행한다.
- 원본 ZIP은 저장소에 넣지 않았다.
