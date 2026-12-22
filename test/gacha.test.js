// 확률 규칙 시험: node test/gacha.test.js
const assert = require("node:assert");
const G = require("../src/gacha.js");

// 1) 어느 시간에서든 확률 합은 1
for (let s = 0; s <= 2 * 3600; s += 37) {
  const sum = G.oddsAt(s).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9, `합이 1이 아님: ${s}초 ${sum}`);
}
// 2) 시간이 길수록 영웅 이상 확률이 줄지 않는다
let prev = -1;
for (let s = G.MIN_SEC; s <= 3600; s += 10) {
  const o = G.oddsAt(s); const high = o[2] + o[3];
  assert.ok(high >= prev - 1e-12, `${s}초에서 영웅 이상 확률이 줄었음`);
  prev = high;
}
// 3) 표의 값 그대로
assert.deepStrictEqual(G.oddsAt(300).map(v => +v.toFixed(4)), [0.75, 0.22, 0.03, 0]);
assert.deepStrictEqual(G.oddsAt(3600).map(v => +v.toFixed(4)), [0, 0.3, 0.45, 0.25]);
assert.deepStrictEqual(G.oddsAt(7200).map(v => +v.toFixed(4)), [0, 0.3, 0.45, 0.25]);
// 4) 경계: rand가 0과 1에 가까울 때
assert.strictEqual(G.rollGrade(300, () => 0).id, "common");
assert.strictEqual(G.rollGrade(300, () => 0.999999).id, "epic"); // 5분엔 전설 0%
assert.strictEqual(G.rollGrade(3600, () => 0).id, "rare");       // 60분엔 일반 0%
// 5) 많이 뽑으면 표 확률에 가깝다
for (const sec of [300, 900, 1800, 3600]) {
  const n = 200000, cnt = {common:0,rare:0,epic:0,legendary:0};
  for (let i = 0; i < n; i++) cnt[G.rollGrade(sec).id]++;
  const exp = G.oddsAt(sec);
  G.GRADES.forEach((g, i) => assert.ok(Math.abs(cnt[g.id]/n - exp[i]) < 0.01, `${sec}초 ${g.name}`));
  console.log(`${sec/60}분`, G.GRADES.map((g) => `${g.name} ${(cnt[g.id]/n*100).toFixed(1)}%`).join(", "));
}
// 6) 모든 등급에 내용물이 있고 문장이 만들어진다
for (const g of G.GRADES) {
  assert.ok(G.ITEMS[g.id].length > 0);
  const line = G.giftLine("서이준", g, G.rollItem(g.id));
  assert.ok(line.includes("서이준에게") && line.includes(g.name));
}
console.log("모든 시험 통과");
// 7) 조사: 받침 있으면 "이", 없으면 "가"
assert.strictEqual(G.subjectJosa("회중시계"), "가");
assert.strictEqual(G.subjectJosa("열쇠"), "가");
assert.strictEqual(G.subjectJosa("붉은 실"), "이");
assert.strictEqual(G.subjectJosa("일기장"), "이");
for (const list of Object.values(G.ITEMS)) for (const it of list) {
  const j = G.subjectJosa(it.name); assert.ok(j === "이" || j === "가", it.name);
}
console.log("조사 시험 통과");
// 8) 상자 색: 5% 이상인 가장 높은 등급. 오래 모을수록 단계적으로 오른다
assert.strictEqual(G.topGradeAt(5 * 60).id, "rare");       // 5분: 영웅 3%라 아직 희귀 색
assert.strictEqual(G.topGradeAt(5 * 60 + 20).id, "rare");  // 예전엔 여기서 전설 색이었다
assert.strictEqual(G.topGradeAt(10 * 60).id, "epic");
assert.strictEqual(G.topGradeAt(15 * 60).id, "epic");      // 전설 3%
assert.strictEqual(G.topGradeAt(30 * 60).id, "legendary"); // 전설 10%
const order = ["common", "rare", "epic", "legendary"];
let prevIdx = 0;
for (let s = 300; s <= 4000; s += 15) {
  const idx = order.indexOf(G.topGradeAt(s).id);
  assert.ok(idx >= prevIdx, `${s}초에서 색 등급이 내려감`); prevIdx = idx;
}
// 9) 단계: 5분 전, 단계 사이, 60분 이후
assert.deepStrictEqual(G.stageAt(150), { next: 300, prev: 0, ratio: 0.5, maxed: false });
assert.strictEqual(G.stageAt(300).next, 900);
assert.strictEqual(G.stageAt(300).ratio, 0);
assert.strictEqual(G.stageAt(1800).next, 3600);
assert.strictEqual(G.stageAt(3600).maxed, true);
assert.strictEqual(G.stageAt(5400).ratio, 1);
console.log("색 단계 시험 통과");
