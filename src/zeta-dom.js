// 바깥 제타 페이지의 화면 구조에 기대는 코드는 이 파일에만 둔다. 제타 화면이 바뀌면 여기만 고친다.
// (채팅 입력칸은 안쪽 채팅 프레임에 있어서 frame.js가 맡는다)
const ZetaDom = (() => {
  // 대화방 주소: /ko/rooms/<대화방 id>
  function roomKey() {
    const m = location.pathname.match(/\/rooms\/([^/?#]+)/);
    return m ? m[1] : null;
  }

  function isChatRoom() {
    return roomKey() !== null;
  }

  // 대화방 위쪽 머리에 보이는 캐릭터 이름 (2026-12 기준 span.title16)
  function characterName() {
    const n = document.querySelector("span.title16");
    return n ? n.textContent.trim() : "";
  }

  return { roomKey, isChatRoom, characterName };
})();
