// What herdr-chat's agents lists (chat-agents, chat-side) change in the Herdr list
// each one extends. A mod may import only files in its own folder, so this file is
// the one source and install/mods.ts copies it into each of them.

import { closeOverlay, focused, openOverlay, panes, run, terminals } from "herdr";

let shown = null; // the chat dialog this list opened last

// Labeled by the chat (connection.js) or bin/herdr-chat-subagent.
export const isChatHost = (t) => Boolean(t?.labels?.["herdr-chat.chat"]);

// A sub-agent that is a chat host opens as the chat, in a dialog where and as large as
// the peek opens (0.8 × 0.8, dimmed, a click beside it closes it). False: not a chat.
export function openChatPeek(addr) {
  const t = terminals().find((x) => x.address === addr);
  if (!isChatHost(t)) return false;
  run("overlay.close", { id: "terminal-peek" }); // a Rust peek open meanwhile
  if (shown) closeOverlay(shown);
  const provider = t.labels["herdr-chat.provider"];
  shown = openOverlay({ mod: "chat", kind: "dialog", width: 0.8, height: 0.8, props: { chat: t.labels["herdr-chat.chat"], peek: addr, ...(provider ? { provider } : {}) } });
  return true;
}

// Herdr marks an agent focused only while its own pane is, and a chat's host pane is
// hidden: the person types in the chat's pane. So while a chat pane has the keyboard,
// the chat host of its tab is marked focused in `list` (this render's agents()), which
// the rows then draw as any focused agent. Two chats in one tab: neither, since
// panes() doesn't say which chat a pane is.
export function markFocusedChat(list) {
  const f = focused();
  if (!f?.pane || panes().find((p) => p.pane === f.pane)?.mod !== "chat") return;
  const hosts = new Set(terminals().filter(isChatHost).map((t) => t.address));
  const mine = list.filter((a) => a.tab === f.tab && hosts.has(a.address));
  if (mine.length === 1) mine[0].focused = true;
}
