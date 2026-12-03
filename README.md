# 토실 다이어리 — tosil-dailystory_muse

토실토실 아기토실이 · 아직 태어나기 전 이야기 (배 속 토실이 일기)를
인스타·엑스처럼 피드로 모아보는 사이트.

- 라이브: https://gangdo98.github.io/tosil-dailystory_muse/ (Pages 켠 뒤)
- 제목: 토실토실 아기토실이 / 부제목: 아직 태어나기 전 이야기 D-130일
- 출산 예정일: 2027-04-12 (이 날짜 기준으로 D-day 자동 계산)
- Firebase: `tosil_story/dailystory_muse/` (좋아요 수만 저장, 실패 시 이 기기에만 저장)

## 디자인

기존 가족 사이트와 같은 시스템: 크림 `#FBF6EC` / 종이 `#FFFDF8` / 잉크
`#2C2A24`, 민트 `#2F7F68`, 본문 Pretendard Variable, 제목 Gowun Batang.
최대 너비 640px, 모바일 피드형.

- 토실이만 크레용 컬러, 엄마·아빠·소품은 검정 크레용 선만.
- 아빠 = 토실이 큰 버전 (부리 조금 더 길고, 머리털 4개, 민트색 더 진하게).
- 형식 2가지: **만화 컷**(컷 나눈 만화 페이지), **한 장 그림 요약**(경계 없이 흐르는 한 장).

## 파일

- `index.html` — 프로필 + 탭(그리드/피드/소개) + 게시물 상세 모달 + SNS 공유 버튼
- `styles.css` — 인스타 스타일 3단 그리드, 모달, 피드 카드, 캐러셀(좌우 넘기기), 좋아요 버튼
- `app.js` — 에피소드 데이터, D-day 계산, 좋아요(Firebase REST + localStorage), 그리드/모달, SNS 공유
- `assets/` — 에피소드 이미지 (PNG)
  - `cover.png` — 표지 (토실토실 아기토실이)
  - `ep1-manga.png` — 1화 만화 컷 (아빠 목소리)
  - `ep1-summary.png` — 1화 한 장 그림 요약

## 에피소드 추가하는 법

`app.js`의 `EPISODES` 배열에 한 덩어리를 추가하면 돼.

```js
{
  id: "ep3",
  no: "3화",
  title: "초음파 사진",
  date: "2027-01-20",
  caption: "사진 속에서 손 흔드는 토실이.",
  images: [
    { src: "assets/ep3-manga.png", alt: "3화 만화 컷", tag: "만화 컷" }
  ],
  status: "open"   // "open"이면 피드에 보이고, "soon"이면 예고만 보여요
}
```

이미지는 `assets/`에 넣고, 파일명은 `epN-...png`로 맞추면 돼.

## 목표 파이프라인 (2026-12-03 정함)

1. 사용자가 Muse에게 만화 스토리·장면을 말하면 Muse가 만화를 그린다
2. 그린 만화를 이 사이트(`tosil-dailystory_muse`)에 올린다 — `app.js`의 `EPISODES`에 추가
3. 사이트에서 사진을 누르면 크게 보고, 𝕏·인스타·틱톡 공유 버튼으로 바로 SNS에 올린다

## SNS 공유 — 되는 것과 안 되는 것

- **인스타**: 사이트 공유 버튼은 휴대폰 공유창으로 사진 파일을 넘겨줘요 (안 되면 사진 저장). 인스타 계정을 Meta Accounts Center로 연결하면 Muse가 직접 피드에 올려줄 수도 있어요 (매번 승인 필요).
- **𝕏**: 직접 올리는 연결이 없어요. 공유 버튼이 X 작성창을 열고 글+해시태그+링크를 채워줘요. 사진은 X가 링크로 안 붙여줘서 직접 첨부해야 해요.
- **틱톡**: 직접 올리는 연결이 없어요. 공유 버튼이 사진을 저장하고 문구를 복사해줘요. 틱톡 앱에서 올려요.

1. GitHub에서 빈 공개 저장소 `tosil-dailystory_muse` 만들기
2. 텍스트 파일(index.html, styles.css, app.js, README.md) 올리기
3. 이미지 4장은 브라우저로 올리기 (GitHub 연결은 텍스트만 가능해서)
4. Settings → Pages → main / root 켜기
5. https://gangdo98.github.io/tosil-dailystory_muse/ 확인

메인 포털 링크는 건드리지 않음.
