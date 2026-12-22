// 등급, 시간별 확률, 내용물, 뽑기 규칙. 화면과 저장에 기대지 않는 순수한 부분이다.
const Gacha = (() => {
  const GRADES = [
    { id: "common", name: "일반", color: "#b8bcc8" },
    { id: "rare", name: "희귀", color: "#4da3ff" },
    { id: "epic", name: "영웅", color: "#b06bff" },
    { id: "legendary", name: "전설", color: "#ffb340" },
  ];

  const MIN_SEC = 5 * 60; // 이만큼 모아야 상자를 줄 수 있다

  // 모은 시간(초)별 확률. 사이 시간은 선형으로 잇고, 마지막 이후는 그대로 둔다.
  // 순서: 일반, 희귀, 영웅, 전설
  const KEYFRAMES = [
    { sec: 5 * 60, odds: [0.75, 0.22, 0.03, 0.0] },
    { sec: 15 * 60, odds: [0.45, 0.38, 0.14, 0.03] },
    { sec: 30 * 60, odds: [0.2, 0.4, 0.3, 0.1] },
    { sec: 60 * 60, odds: [0.0, 0.3, 0.45, 0.25] },
  ];

  // 어떤 장르의 대화에도 어울리도록 물건과 사건을 섞었다.
  const ITEMS = {
    common: [
      { name: "따뜻한 캔커피", desc: "손에 쥐면 온기가 오래 남는다." },
      { name: "네잎클로버 책갈피", desc: "누군가 정성껏 말려 둔 것 같다." },
      { name: "막대사탕 한 묶음", desc: "맛이 전부 다르다. 하나는 정체불명이다." },
      { name: "구겨진 영화표 두 장", desc: "날짜가 오늘이다." },
      { name: "작은 화분", desc: "아직 무엇이 필지 모르는 새싹이 있다." },
      { name: "손으로 접은 종이학", desc: "날개 안쪽에 작게 무언가 적혀 있다." },
      { name: "고양이 스티커", desc: "표정이 받는 사람을 묘하게 닮았다." },
      { name: "따끈한 붕어빵", desc: "팥인지 슈크림인지는 먹어 봐야 안다." },
    ],
    rare: [
      { name: "향기 나는 손편지", desc: "보낸 사람의 이름이 지워져 있다." },
      { name: "오르골", desc: "태엽을 감으면 처음 듣는데 익숙한 노래가 나온다." },
      { name: "필름 카메라", desc: "한 장이 이미 찍혀 있다." },
      { name: "은빛 머리핀", desc: "달빛을 받으면 은은하게 빛난다." },
      { name: "낡은 지도 조각", desc: "가 본 적 없는 장소에 X 표시가 있다." },
      { name: "커플 팔찌 한쪽", desc: "나머지 한쪽은 어디 있을까." },
    ],
    epic: [
      { name: "주인을 기억하는 열쇠", desc: "어느 문을 여는지는 열쇠만 안다." },
      { name: "시간이 멈춘 회중시계", desc: "바늘이 둘이 처음 만난 시각에 멈춰 있다." },
      { name: "별을 담은 유리병", desc: "흔들면 작은 별들이 소리 없이 부딪힌다." },
      { name: "비밀이 적힌 일기장", desc: "마지막 장만 찢겨 나가 있다." },
    ],
    legendary: [
      { name: "소원을 하나 들어주는 쪽지", desc: "받는 사람이 무엇을 빌지는 아무도 모른다." },
      { name: "운명의 붉은 실", desc: "실 끝이 누군가와 이어져 있다." },
      { name: "잃어버린 기억 한 조각", desc: "받는 사람이 오래 잊고 있던 장면이 떠오른다." },
    ],
  };

  function gradeById(id) {
    return GRADES.find((g) => g.id === id);
  }

  // 모은 시간에 따른 등급별 확률 [일반, 희귀, 영웅, 전설]
  function oddsAt(sec) {
    const k = KEYFRAMES;
    if (sec <= k[0].sec) return [...k[0].odds];
    if (sec >= k[k.length - 1].sec) return [...k[k.length - 1].odds];
    for (let i = 0; i < k.length - 1; i++) {
      const a = k[i], b = k[i + 1];
      if (sec <= b.sec) {
        const t = (sec - a.sec) / (b.sec - a.sec);
        return a.odds.map((v, j) => v + (b.odds[j] - v) * t);
      }
    }
  }

  // 상자 색에 쓰는 등급: 확률이 5% 이상인 가장 높은 등급.
  // (0.1%만 넘어도 전설 색을 쓰면 5분 직후부터 내내 전설처럼 보여 기다리는 재미가 없다)
  const SHOW_THRESHOLD = 0.05;
  function topGradeAt(sec) {
    const odds = oddsAt(sec);
    for (let i = odds.length - 1; i >= 0; i--) if (odds[i] >= SHOW_THRESHOLD) return GRADES[i];
    return GRADES[0];
  }

  // 지금이 몇 번째 단계인지와 다음 단계까지의 진행. 둥근 게이지에 쓴다.
  // 단계: 5분(건넬 수 있음), 15분, 30분, 60분(최고)
  function stageAt(sec) {
    const marks = KEYFRAMES.map((k) => k.sec);
    if (sec < marks[0]) return { next: marks[0], prev: 0, ratio: sec / marks[0], maxed: false };
    for (let i = 0; i < marks.length - 1; i++) {
      if (sec < marks[i + 1]) {
        return { next: marks[i + 1], prev: marks[i], ratio: (sec - marks[i]) / (marks[i + 1] - marks[i]), maxed: false };
      }
    }
    return { next: null, prev: marks[marks.length - 1], ratio: 1, maxed: true };
  }

  // rand: 0 이상 1 미만의 수를 주는 함수. 시험할 때 바꿔 끼운다.
  function rollGrade(sec, rand = Math.random) {
    const odds = oddsAt(sec);
    let r = rand();
    for (let i = 0; i < odds.length; i++) {
      if ((r -= odds[i]) < 0) return GRADES[i];
    }
    return GRADES[odds.findLastIndex((v) => v > 0)];
  }

  function rollItem(gradeId, rand = Math.random) {
    const list = ITEMS[gradeId];
    return list[Math.floor(rand() * list.length)];
  }

  // 마지막 글자에 받침이 있으면 "이", 없으면 "가"
  function subjectJosa(word) {
    const code = word.charCodeAt(word.length - 1) - 0xac00;
    if (code < 0 || code > 11171) return "이(가)"; // 한글이 아니면 둘 다
    return code % 28 === 0 ? "가" : "이";
  }

  // 채팅 입력칸에 넣을 문장. 캐릭터가 이 문장을 읽고 반응한다.
  function giftLine(characterName, grade, item) {
    const who = characterName ? `${characterName}에게 ` : "";
    return `*(${who}[${grade.name}] 선물상자를 건넸다. 상자를 열자 '${item.name}'${subjectJosa(item.name)} 나왔다. ${item.desc})*`;
  }

  return { GRADES, ITEMS, KEYFRAMES, MIN_SEC, gradeById, oddsAt, topGradeAt, stageAt, rollGrade, rollItem, giftLine, subjectJosa };
})();

if (typeof module !== "undefined") module.exports = Gacha; // node 시험용
