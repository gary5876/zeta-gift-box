// 선물 도감: 등장인물마다 받은 선물, 지금 상자 상태, 확률표, 시연 설정.
const $ = (id) => document.getElementById(id);
const fmt = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
const pct = (v) => `${Math.round(v * 100)}%`;

function buildOddsTable() {
  const head = document.querySelector("#odds-table thead tr");
  for (const g of Gacha.GRADES) {
    const th = document.createElement("th");
    th.textContent = g.name;
    th.style.color = g.color;
    head.append(th);
  }
  const body = document.querySelector("#odds-table tbody");
  for (const min of [5, 10, 15, 30, 45, 60]) {
    const tr = document.createElement("tr");
    const td0 = document.createElement("td");
    td0.textContent = `${min}분`;
    tr.append(td0);
    for (const v of Gacha.oddsAt(min * 60)) {
      const td = document.createElement("td");
      td.textContent = pct(v);
      tr.append(td);
    }
    body.append(tr);
  }
}

async function render() {
  const s = await GiftStore.load();

  $("now-time").textContent = fmt(s.chargeSec);
  const ready = s.chargeSec >= Gacha.MIN_SEC;
  const top = Gacha.topGradeAt(s.chargeSec);
  $("now-top").textContent = !ready ? "익는 중" : Gacha.stageAt(s.chargeSec).maxed ? "최고 확률" : `${top.name} 기대 중`;
  $("now-top").style.color = ready ? top.color : "";
  $("speed").value = String(s.speed);

  const legend = s.gifts.filter((g) => g.gradeId === "legendary").length;
  $("summary").textContent = s.gifts.length ? `건넨 상자 ${s.gifts.length}개, 전설 ${legend}개` : "";

  // 등장인물별로 묶는다
  const byChar = new Map();
  for (const g of s.gifts) {
    const k = g.character || "이름 모를 등장인물";
    if (!byChar.has(k)) byChar.set(k, []);
    byChar.get(k).push(g);
  }
  $("empty").hidden = byChar.size > 0;
  const wrap = $("chars");
  wrap.replaceChildren();
  const tpl = $("char-tpl");
  for (const [name, gifts] of byChar) {
    const d = tpl.content.firstElementChild.cloneNode(true);
    d.querySelector(".cname").textContent = name;
    d.querySelector(".ccount").textContent = `${gifts.length}개`;
    const ul = d.querySelector(".gifts");
    for (const g of gifts) {
      const grade = Gacha.gradeById(g.gradeId);
      const li = document.createElement("li");
      li.style.setProperty("--c", grade.color);
      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = grade.name;
      const item = document.createElement("span");
      item.className = "item";
      item.textContent = g.item.name;
      const meta = document.createElement("span");
      meta.className = "meta";
      meta.textContent = `${fmt(g.chargeSec)} 모아서, ${new Date(g.at).toLocaleDateString("ko-KR")}`;
      li.append(tag, item, meta);
      ul.append(li);
    }
    wrap.append(d);
  }
}

$("speed").addEventListener("change", (e) => GiftStore.setSpeed(Number(e.target.value)));
$("reset").addEventListener("click", async (e) => {
  // 한 번 더 눌러야 지운다(실수 방지)
  if (e.target.dataset.armed !== "1") {
    e.target.dataset.armed = "1";
    e.target.textContent = "한 번 더 누르면 지워져요";
    setTimeout(() => {
      e.target.dataset.armed = "";
      e.target.textContent = "기록 모두 지우기";
    }, 3000);
    return;
  }
  await GiftStore.reset();
});

chrome.storage.onChanged.addListener((c) => {
  if (c[GiftStore.KEY]) render();
});
buildOddsTable();
render();
