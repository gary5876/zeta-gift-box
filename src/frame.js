// 제타 채팅 프레임(frame.pingpong.ai) 안에서 돈다.
// 1) 사용자가 대화 중이라는 신호를 바깥 제타 페이지에 보낸다(시간 모으기용).
// 2) 바깥에서 "이 문장을 입력칸에 넣어 줘"라고 하면 넣는다.
(() => {
  let lastSent = 0;
  const ping = () => {
    const now = Date.now();
    if (now - lastSent < 5000) return; // 5초에 한 번만
    lastSent = now;
    chrome.runtime.sendMessage({ type: "activity" }).catch(() => {});
  };
  for (const ev of ["keydown", "pointerdown", "pointermove", "wheel", "scroll", "touchstart"]) {
    window.addEventListener(ev, ping, { passive: true, capture: true });
  }
  // 캐릭터의 답이 써지는 동안은 읽는 중이므로 대화 중으로 본다
  new MutationObserver(ping).observe(document.documentElement, { childList: true, subtree: true, characterData: true });

  // 채팅 입력칸: 보이는 textarea 또는 글을 쓸 수 있는 영역 중 마지막 것
  function chatInput() {
    const list = [...document.querySelectorAll('textarea, [contenteditable="true"], [contenteditable=""]')].filter(
      (n) => n.offsetParent !== null
    );
    return list[list.length - 1] || null;
  }

  // React가 관리하는 입력칸이라 값만 바꾸면 반영되지 않는다.
  // textarea는 원래 setter로 값을 넣고 input 이벤트를 보내고, 편집 영역은 insertText로 넣는다.
  function insert(text) {
    const el = chatInput();
    if (!el) return false;
    el.focus();
    if (el instanceof HTMLTextAreaElement) {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
      const prev = el.value ? el.value.trimEnd() + "\n" : "";
      setter.call(el, prev + text);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.setSelectionRange(el.value.length, el.value.length);
    } else {
      const sel = window.getSelection();
      sel.selectAllChildren(el);
      sel.collapseToEnd();
      document.execCommand("insertText", false, (el.textContent.trim() ? "\n" : "") + text);
    }
    return true;
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === "insert") {
      const ok = insert(msg.text);
      if (ok) sendResponse({ ok: true }); // 입력칸이 없는 프레임은 답하지 않는다
    }
  });
})();
