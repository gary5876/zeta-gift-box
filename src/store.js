// 저장: 모은 시간, 선물 기록, 시연 속도. chrome.storage.local 하나의 키에 둔다.
const GiftStore = (() => {
  const KEY = "giftState";
  const DEFAULT = {
    chargeSec: 0, // 상자가 익어 온 시간(초)
    speed: 1, // 시연용 배속. 1이면 실제 시간
    gifts: [], // { id, character, roomKey, gradeId, item, chargeSec, at }
  };

  async function load() {
    const res = await chrome.storage.local.get(KEY);
    return { ...DEFAULT, ...(res[KEY] || {}) };
  }

  async function save(state) {
    await chrome.storage.local.set({ [KEY]: state });
  }

  async function addCharge(realSec) {
    const s = await load();
    s.chargeSec += realSec * s.speed;
    await save(s);
    return s;
  }

  // 상자를 건넨다. 그 순간의 확률로 등급과 내용물이 정해지고 시간은 0으로 돌아간다.
  async function giveBox(character, roomKey) {
    const s = await load();
    if (s.chargeSec < Gacha.MIN_SEC) return null;
    const grade = Gacha.rollGrade(s.chargeSec);
    const item = Gacha.rollItem(grade.id);
    const gift = {
      id: crypto.randomUUID(),
      character,
      roomKey,
      gradeId: grade.id,
      item,
      chargeSec: Math.round(s.chargeSec),
      at: Date.now(),
    };
    s.gifts.unshift(gift);
    s.chargeSec = 0;
    await save(s);
    return gift;
  }

  async function setSpeed(speed) {
    const s = await load();
    s.speed = speed;
    await save(s);
  }

  async function reset() {
    await save({ ...DEFAULT });
  }

  return { KEY, load, addCharge, giveBox, setSpeed, reset };
})();
