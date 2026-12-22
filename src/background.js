// 툴바 아이콘을 누르면 선물 도감(옆 패널)을 연다.
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((err) => console.error("[zeta-gift] sidePanel 설정 실패", err));

// 제타 페이지와 그 안의 채팅 프레임은 서로 다른 출처라 바로 말을 못 한다.
// 그래서 이 서비스 워커가 둘 사이 메시지를 옮긴다.
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const tabId = sender.tab?.id;
  if (tabId === undefined) return;

  if (msg?.type === "open-panel") {
    chrome.sidePanel.open({ windowId: sender.tab.windowId }).catch(() => {});
    return;
  }

  // 채팅 프레임에서 온 "대화 중" 신호를 바깥 제타 페이지(frameId 0)로
  if (msg?.type === "activity") {
    chrome.tabs.sendMessage(tabId, { type: "activity" }, { frameId: 0 }).catch(() => {});
    return;
  }

  // 바깥 제타 페이지의 "입력칸에 넣어 줘"를 탭 안 모든 프레임으로. 입력칸이 있는 프레임만 답한다.
  if (msg?.type === "insert-request") {
    chrome.tabs
      .sendMessage(tabId, { type: "insert", text: msg.text })
      .then((res) => sendResponse(res || { ok: false }))
      .catch(() => sendResponse({ ok: false }));
    return true; // 비동기로 답한다
  }
});
