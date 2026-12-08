// chat-agents: Herdr's agents list (the `agents` mod, the sidebar before Herdr 0.1.19)
// with chat-rules.js's two changes. chat-side makes them in sheet-side's list.
//
// agents-base.js is the shipped mods/agents/main.js and chat-rules.js is
// herdr-app/mods/chat-rules.js, both copied at install time (a mod may import only
// files in its own folder): install/mods.ts checks that the base still defines
// peek() and that a sub-agent row's click goes through it, and that render() hands
// agents() to track() before its rows read a.focused, else it installs nothing.
// The layout's agents slot points here (install.sh).

import Agents from "./agents-base.js";
import { markFocusedChat, openChatPeek } from "./chat-rules.js";
import { nextCommand, openOverlay, props } from "herdr";

export default class ChatAgents extends Agents {
  init(p, cx) {
    super.init(p, cx);
    if (props()?.sortMenu) return;
    // `chat-agents.peek:<address>`: what a sub-agent row's click runs (this.peek), for E2E and keys.
    // `chat-agents.menu:<address>`: the right-click menu (chat-menu) for that terminal, as a right-click opens it.
    cx.spawn(async () => {
      for (;;) {
        const c = await nextCommand();
        if (c.startsWith("peek:")) this.peek(c.slice(5));
        else if (c.startsWith("menu:")) openOverlay({ mod: "chat-menu", kind: "popup", width: 240, props: { tab: "pane", target: { terminal: c.slice(5) } } });
      }
    });
  }

  peek(addr) {
    if (!openChatPeek(addr)) super.peek(addr);
  }

  track(list, now) {
    markFocusedChat(list);
    super.track(list, now);
  }
}
