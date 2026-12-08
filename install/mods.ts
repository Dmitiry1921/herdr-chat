// The install-time copies of Herdr's shipped mods that chat-agents, chat-side and
// chat-menu extend (a mod may import only files in its own folder, and shipped
// mods are restored on every start, so they can't be edited: research
// subagent-chat.md §1.3), and herdr-app/mods/chat-rules.js, which chat-agents and
// chat-side share. Each copy is checked first: if the shipped mod no longer has
// what the extension relies on, that mod isn't installed (and the layout doesn't
// point at it), with the reason. A Herdr without the shipped mod at all (no
// sheet-side before 0.1.19) gets "absent: <why>".
//
//   node install/mods.ts bases <shipped mods dir> <stage dir>
//     writes <stage>/chat-agents/{agents-base,chat-rules}.js, <stage>/chat-side/{sheet-side-base/,chat-rules.js}
//     and <stage>/chat-menu/menu-base.js where they pass; prints {"chat-agents": "ok" | "<why not>", …}

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** The files to write into the mod's folder (relative path → text), or why the shipped mod doesn't fit. */
export type Base = { ok: true; files: Record<string, string> } | { ok: false; why: string };
/** The shipped mod's files, by path relative to its folder. */
type Shipped = Record<string, string>;

const HEADER = (from: string) => `// Herdr's shipped ${from}, copied by herdr-chat's install.sh. Don't edit: the next install replaces it.\n`;
const DEFAULT_VIEW = /^export default class \w+ extends View\b/m;
const RULES = join(dirname(fileURLToPath(import.meta.url)), "..", "herdr-app", "mods", "chat-rules.js");

// The body of method `name` (from its line to the next method at the same indent).
function methodBody(src: string, name: string): string | null {
  const m = new RegExp(`^(\\s+)${name}\\([^)]*\\)\\s*\\{`, "m").exec(src);
  if (!m) return null;
  const rest = src.slice(m.index + m[0].length);
  const next = new RegExp(`^${m[1]}(?:async\\s+)?[A-Za-z_]\\w*\\([^)]*\\)\\s*\\{`, "m").exec(rest);
  return next ? rest.slice(0, next.index) : rest;
}

// `list` comes from agents(), goes to this.track(list, …), and rows after that highlight from a.focused.
function handsListToTrack(body: string): "ok" | "track" | "focused" {
  const handed = /\b(?:let|const) list = agents\(\)[^]*?\n\s*this\.track\(list, /.exec(body);
  if (!handed) return "track";
  return /\.when\(a\.focused,/.test(body.slice(handed.index + handed[0].length)) ? "ok" : "focused";
}

/** The agents list: a sub-agent row's click must go through `peek(addr)`, and render() must hand agents() to
 *  `track(list, now)` before its rows read `a.focused`: the two methods chat-agents overrides. */
export function agentsBase(src: string): Base {
  if (!DEFAULT_VIEW.test(src)) return { ok: false, why: "mods/agents/main.js has no `export default class … extends View`" };
  const peek = methodBody(src, "peek");
  if (peek === null) return { ok: false, why: "mods/agents/main.js defines no peek(addr) method" };
  if (!/terminal\.peek/.test(peek)) return { ok: false, why: "mods/agents/main.js's peek() no longer runs terminal.peek" };
  const row = methodBody(src, "subRow");
  if (row === null) return { ok: false, why: "mods/agents/main.js has no subRow() (the sub-agent rows)" };
  // Herdr 0.1.14: a row in a pane focuses it, any other still peeks (a chat's sub-agent has no pane).
  if (!/on_click\([^)]*\)\s*=>[^\n]*this\.peek\(/.test(row)) return { ok: false, why: "a sub-agent row's click no longer calls this.peek(): the chat override would never run" };
  if (methodBody(src, "track") === null) return { ok: false, why: "mods/agents/main.js defines no track(list, now) method" };
  const render = methodBody(src, "render");
  if (render === null) return { ok: false, why: "mods/agents/main.js has no render()" };
  const handed = handsListToTrack(render);
  if (handed === "track") return { ok: false, why: "mods/agents/main.js's render() no longer hands agents() to this.track(list, …): a chat's agent couldn't show as focused" };
  if (handed === "focused") return { ok: false, why: "mods/agents/main.js's rows no longer highlight from a.focused: a chat's agent couldn't show as focused" };
  return { ok: true, files: { "agents-base.js": HEADER("mods/agents/main.js") + src } };
}

/** sheet-side (Herdr 0.1.19+): its agents part must be an AgentList built in init(), whose rows() hands agents()
 *  to `track(list, now)` before the rows read `a.focused`, and whose `subRow()` returns one row with a click that
 *  peeks: chat-side overrides track() and adds its own on_click to that row. The whole folder is copied. */
export function sideBase(files: Shipped): Base {
  const main = files["main.js"], agents = files["agents.js"];
  if (main === undefined || agents === undefined) return { ok: false, why: "mods/sheet-side has no main.js or agents.js" };
  if (!DEFAULT_VIEW.test(main)) return { ok: false, why: "mods/sheet-side/main.js has no `export default class … extends View`" };
  if (!/import \{[^}]*\bAgentList\b[^}]*\} from "\.\/agents\.js"/.test(main)) return { ok: false, why: "mods/sheet-side/main.js no longer imports AgentList from ./agents.js" };
  if (!/\bthis\.agents = new AgentList\(/.test(methodBody(main, "init") ?? "")) return { ok: false, why: "mods/sheet-side/main.js's init() no longer builds this.agents as an AgentList" };
  if (!/^export class AgentList\b/m.test(agents)) return { ok: false, why: "mods/sheet-side/agents.js no longer exports class AgentList" };
  if (methodBody(agents, "track") === null) return { ok: false, why: "mods/sheet-side/agents.js's AgentList defines no track(list, now)" };
  const rows = methodBody(agents, "rows");
  if (rows === null) return { ok: false, why: "mods/sheet-side/agents.js's AgentList has no rows()" };
  const handed = handsListToTrack(rows);
  if (handed === "track") return { ok: false, why: "sheet-side's rows() no longer hands agents() to this.track(list, …): a chat's agent couldn't show as focused" };
  if (handed === "focused") return { ok: false, why: "sheet-side's rows no longer highlight from a.focused: a chat's agent couldn't show as focused" };
  const sub = methodBody(agents, "subRow");
  if (sub === null) return { ok: false, why: "mods/sheet-side/agents.js's AgentList has no subRow() (the sub-agent rows)" };
  if (!/^\s*return h_flex\(\)/m.test(sub) || !/\.on_click\([^\n]*"terminal\.peek"/.test(sub)) return { ok: false, why: "sheet-side's subRow() no longer returns one row whose click peeks: a chat sub-agent couldn't open as the chat" };
  const out: Record<string, string> = {};
  for (const [f, src] of Object.entries(files)) out[`sheet-side-base/${f}`] = f.endsWith(".js") ? HEADER(`mods/sheet-side/${f}`) + src : src;
  return { ok: true, files: out };
}

/** The right-click menu: chat-menu draws its items above the base view's render(). */
export function menuBase(src: string): Base {
  if (!DEFAULT_VIEW.test(src)) return { ok: false, why: "mods/menu/main.js has no `export default class … extends View`" };
  if (methodBody(src, "render") === null) return { ok: false, why: "mods/menu/main.js has no render()" };
  return { ok: true, files: { "menu-base.js": HEADER("mods/menu/main.js") + src } };
}

const main = (check: (src: string) => Base) => (files: Shipped) => (files["main.js"] === undefined ? { ok: false as const, why: "no main.js" } : check(files["main.js"]));

export const BASES = [
  { mod: "chat-agents", shipped: "agents", rules: true, check: main(agentsBase) },
  { mod: "chat-side", shipped: "sheet-side", rules: true, check: sideBase, since: "0.1.19" },
  { mod: "chat-menu", shipped: "menu", rules: false, check: main(menuBase) },
] as const;

// The shipped mod's .js and mod.json files (what Herdr writes; no jsconfig or d.ts).
function readShipped(dir: string): Shipped {
  const out: Shipped = {};
  for (const f of readdirSync(dir)) if (f.endsWith(".js") || f === "mod.json") out[f] = readFileSync(join(dir, f), "utf8");
  return out;
}

/** Writes each base (and chat-rules.js where it's used) into its staged mod folder; returns "ok", "absent: <why>"
 *  (this Herdr ships no such mod) or why not, per mod. */
export function writeBases(shippedDir: string, stageDir: string, rules = RULES): Record<string, string> {
  const out: Record<string, string> = {};
  const started = BASES.some((b) => existsSync(join(shippedDir, b.shipped, "main.js")));
  for (const b of BASES) {
    const src = join(shippedDir, b.shipped);
    if (!existsSync(join(src, "main.js"))) {
      out[b.mod] = started && "since" in b ? `absent: this Herdr has no mods/${b.shipped} (Herdr ${b.since}+)` : `no ${join(src, "main.js")} (start the app once, so it writes its own mods)`;
      continue;
    }
    const r = b.check(readShipped(src));
    if (!r.ok) { out[b.mod] = r.why; continue; }
    const to = join(stageDir, b.mod);
    if (existsSync(to)) {
      const files = b.rules ? { ...r.files, "chat-rules.js": readFileSync(rules, "utf8") } : r.files;
      for (const [f, text] of Object.entries(files)) {
        mkdirSync(dirname(join(to, f)), { recursive: true });
        writeFileSync(join(to, f), text);
      }
    }
    out[b.mod] = "ok";
  }
  return out;
}

if (import.meta.main) {
  const [cmd, a, b] = process.argv.slice(2);
  if (cmd === "bases" && a && b) process.stdout.write(JSON.stringify(writeBases(a, b)) + "\n");
  else {
    process.stderr.write("usage: node install/mods.ts bases <shipped mods dir> <stage dir>\n");
    process.exit(2);
  }
}
