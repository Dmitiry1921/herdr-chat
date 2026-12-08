// chat-side: the agents part of Herdr's sheet-side sidebar (`props.part: "agents"`, the
// sidebar of Herdr 0.1.19+'s main layout) with chat-rules.js's two changes. Only the
// agents block shows this mod: the sidebar's other parts stay sheet-side.
//
// sheet-side-base/ is the shipped mods/sheet-side/ and chat-rules.js is
// herdr-app/mods/chat-rules.js, both copied at install time (a mod may import only
// files in its own folder): install/mods.ts checks that init() builds the list as an
// AgentList, that its rows() hands agents() to track() before the rows read
// a.focused, and that a sub-agent row's click peeks, else it installs nothing.
// The layout's sheet-side agents block points here (install.sh).

import SheetSide from "./sheet-side-base/main.js";
import { AgentList } from "./sheet-side-base/agents.js";
import { isChatHost, markFocusedChat, openChatPeek } from "./chat-rules.js";

class ChatAgentList extends AgentList {
  track(list, now) {
    markFocusedChat(list);
    super.track(list, now);
  }

  // The row's own click peeks a paneless sub-agent; a second on_click replaces it.
  subRow(t, parent, kid, shown, listed, byPriority) {
    const row = super.subRow(t, parent, kid, shown, listed, byPriority);
    const k = kid.terminal;
    return isChatHost(k) && !listed.has(k.address) ? row.on_click(() => openChatPeek(k.address)) : row;
  }
}

export default class ChatSide extends SheetSide {
  init(p, cx) {
    super.init(p, cx);
    if (this.agents) Object.setPrototypeOf(this.agents, ChatAgentList.prototype);
  }
}
