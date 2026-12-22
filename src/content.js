// 제타 대화방에 선물상자 위젯을 띄우고, 대화한 시간을 모으고, 상자를 건네는 연출을 맡는다.
(() => {
  const IDLE_LIMIT_MS = 2 * 60 * 1000; // 2분 넘게 손을 안 대면 자리를 비운 것으로 본다
  const FLUSH_EVERY = 5; // 5초마다 저장

  let state = null;
  let pendingSec = 0;
  let lastActivity = Date.now();
  let root = null; // 위젯
  let panelOpen = false;
  let busy = false; // 상자 여는 연출 중
  let lastStagePrev = null; // 단계가 올라가는 순간을 알아채려고

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const fmt = (sec) => {
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  };
  const pct = (v) => `${Math.round(v * 100)}%`;

  // ---------- 시간 모으기 ----------
  for (const ev of ["keydown", "pointerdown", "wheel", "scroll", "touchstart"]) {
    window.addEventListener(ev, () => (lastActivity = Date.now()), { passive: true, capture: true });
  }

  // 채팅 프레임 안에서 타자를 치면 frame.js가 신호를 보내 준다(서비스 워커가 옮김).
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === "activity") lastActivity = Date.now();
  });

  // 포커스가 채팅 프레임 안에 있으면 이 페이지의 hasFocus()는 false라서 쓰지 않는다.
  // 대신 탭이 보이는지와 최근 2분 안에 손을 댔는지로 판단한다.
  function isPlaying() {
    return (
      ZetaDom.isChatRoom() &&
      document.visibilityState === "visible" &&
      Date.now() - lastActivity < IDLE_LIMIT_MS
    );
  }

  let tickCount = 0;
  setInterval(async () => {
    if (!state) return;
    if (isPlaying() && !busy) {
      pendingSec += 1;
      state.chargeSec += state.speed; // 화면은 바로 반영
    }
    if (++tickCount % FLUSH_EVERY === 0 && pendingSec > 0) {
      const sec = pendingSec;
      pendingSec = 0;
      state = await GiftStore.addCharge(sec);
    }
    render();
  }, 1000);

  // 다른 탭이나 패널에서 바뀐 값을 받아 온다.
  chrome.storage.onChanged.addListener((changes) => {
    if (changes[GiftStore.KEY]?.newValue) {
      state = { ...state, ...changes[GiftStore.KEY].newValue };
      render();
    }
  });

  // ---------- 위젯 ----------
  function build() {
    root = el("div", "zgb-root");
    root.innerHTML = `
      <div class="zgb-card" hidden>
        <div class="zgb-card-head">
          <strong class="zgb-title">선물상자</strong>
          <span class="zgb-time"></span>
        </div>
        <p class="zgb-hint"></p>
        <p class="zgb-pause" hidden>⏸ 잠시 멈춤. 대화를 이어 가면 다시 모여요.</p>
        <ul class="zgb-odds"></ul>
        <button type="button" class="zgb-give"></button>
        <button type="button" class="zgb-book">선물 도감 보기</button>
      </div>
      <button type="button" class="zgb-fab" aria-label="선물상자 열기">
        <svg class="zgb-ring" viewBox="0 0 44 44"><circle class="bg" cx="22" cy="22" r="19"/><circle class="fg" cx="22" cy="22" r="19"/></svg>
        <span class="zgb-box">🎁</span>
        <span class="zgb-badge" hidden>!</span>
      </button>`;
    const odds = root.querySelector(".zgb-odds");
    for (const g of Gacha.GRADES) {
      const li = el("li");
      li.dataset.grade = g.id;
      li.style.setProperty("--c", g.color);
      li.append(el("span", "name", g.name), el("span", "bar"), el("span", "val"));
      li.querySelector(".bar").append(el("i"));
      odds.append(li);
    }
    root.querySelector(".zgb-fab").addEventListener("click", () => {
      panelOpen = !panelOpen;
      render();
    });
    root.querySelector(".zgb-give").addEventListener("click", give);
    root.querySelector(".zgb-book").addEventListener("click", () => chrome.runtime.sendMessage({ type: "open-panel" }));
    document.body.append(root);
  }

  function render() {
    const show = state && ZetaDom.isChatRoom();
    if (!show) {
      if (root) root.hidden = true;
      return;
    }
    if (!root || !root.isConnected) build();
    root.hidden = false;

    const sec = state.chargeSec;
    const ready = sec >= Gacha.MIN_SEC;
    const top = Gacha.topGradeAt(sec);
    const name = ZetaDom.characterName();

    // 둥근 게이지: 다음 단계(5분, 15분, 30분, 60분)까지의 진행. 단계를 넘을 때 반짝인다.
    const stage = Gacha.stageAt(sec);
    const ratio = stage.ratio;
    if (lastStagePrev !== null && stage.prev > lastStagePrev) {
      root.classList.remove("zgb-levelup");
      void root.offsetWidth;
      root.classList.add("zgb-levelup");
    }
    lastStagePrev = stage.prev;
    const fg = root.querySelector(".fg");
    const len = 2 * Math.PI * 19;
    fg.style.strokeDasharray = `${len}`;
    fg.style.strokeDashoffset = `${len * (1 - ratio)}`;
    root.style.setProperty("--grade", ready ? top.color : "#6b6b78");
    root.classList.toggle("zgb-ready", ready);
    root.classList.toggle("zgb-legend", ready && top.id === "legendary");
    root.querySelector(".zgb-badge").hidden = !ready;

    const card = root.querySelector(".zgb-card");
    card.hidden = !panelOpen;
    if (!panelOpen) return;

    root.querySelector(".zgb-time").textContent = `${fmt(sec)} 모음`;
    let hint;
    if (!ready) hint = `대화를 ${fmt(Gacha.MIN_SEC - sec)} 더 하면 상자를 줄 수 있어요.`;
    else if (stage.maxed) hint = "최고 확률이에요. 더 모아도 오르지 않으니 지금 건네 보세요.";
    else hint = `${fmt(stage.next - sec)} 더 대화하면 확률이 한 단계 올라가요. 지금 줄까요, 더 기다릴까요?`;
    root.querySelector(".zgb-hint").textContent = hint;
    const paused = !isPlaying() && !busy;
    const pause = root.querySelector(".zgb-pause");
    pause.hidden = !paused || stage.maxed;

    const odds = Gacha.oddsAt(Math.max(sec, Gacha.MIN_SEC));
    root.querySelectorAll(".zgb-odds li").forEach((li, i) => {
      li.querySelector(".bar i").style.width = pct(odds[i]);
      li.querySelector(".val").textContent = pct(odds[i]);
      li.classList.toggle("zero", odds[i] < 0.005);
    });

    const btn = root.querySelector(".zgb-give");
    btn.disabled = !ready || busy;
    btn.textContent = name ? `${name}에게 상자 건네기` : "상자 건네기";
  }

  // ---------- 건네기 연출 ----------
  async function give() {
    if (busy) return;
    busy = true;
    // 아직 저장 안 한 시간을 먼저 저장해야 그만큼의 확률이 적용된다
    if (pendingSec > 0) {
      const sec = pendingSec;
      pendingSec = 0;
      state = await GiftStore.addCharge(sec);
    }
    const name = ZetaDom.characterName();
    const gift = await GiftStore.giveBox(name, ZetaDom.roomKey());
    if (!gift) {
      busy = false;
      return;
    }
    panelOpen = false;
    render();
    showOpening(gift, name);
  }

  function showOpening(gift, name) {
    const grade = Gacha.gradeById(gift.gradeId);
    const ov = el("div", "zgb-overlay");
    ov.style.setProperty("--c", grade.color);
    ov.classList.add(`zgb-g-${grade.id}`);
    ov.innerHTML = `
      <div class="zgb-stage">
        <div class="zgb-bigbox">🎁</div>
        <div class="zgb-reveal" hidden>
          <div class="zgb-grade"></div>
          <div class="zgb-item"></div>
          <p class="zgb-desc"></p>
          <div class="zgb-actions">
            <button type="button" class="zgb-insert">대화에 넣기</button>
            <button type="button" class="zgb-close">닫기</button>
          </div>
          <p class="zgb-note">입력칸에 문장이 들어가요. 보내면 ${name || "캐릭터"}의 반응을 볼 수 있어요.</p>
        </div>
      </div>`;
    document.body.append(ov);

    const box = ov.querySelector(".zgb-bigbox");
    box.classList.add("shake");
    // 등급이 높을수록 오래 흔들어 기대를 키운다
    const wait = { common: 1100, rare: 1500, epic: 2000, legendary: 2600 }[grade.id];
    setTimeout(() => {
      box.classList.remove("shake");
      box.classList.add("burst");
      ov.classList.add("revealed");
      const rv = ov.querySelector(".zgb-reveal");
      rv.hidden = false;
      rv.querySelector(".zgb-grade").textContent = `${grade.name} 등급`;
      rv.querySelector(".zgb-item").textContent = gift.item.name;
      rv.querySelector(".zgb-desc").textContent = gift.item.desc;
    }, wait);

    const close = () => {
      ov.remove();
      busy = false;
      render();
    };
    ov.querySelector(".zgb-close").addEventListener("click", close);
    ov.querySelector(".zgb-insert").addEventListener("click", async () => {
      const text = Gacha.giftLine(name, grade, gift.item);
      const res = await chrome.runtime.sendMessage({ type: "insert-request", text }).catch(() => null);
      if (res?.ok) return close();
      // 입력칸을 못 찾으면 복사해 두고 붙여 넣게 한다
      await navigator.clipboard.writeText(text).catch(() => {});
      ov.querySelector(".zgb-note").textContent = "입력칸을 찾지 못해 문장을 복사해 뒀어요. 입력칸에 붙여 넣어 보내 주세요.";
      ov.querySelector(".zgb-insert").textContent = "복사됨";
    });
  }

  GiftStore.load().then((s) => {
    state = s;
    render();
  });
})();
