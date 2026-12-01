// An Antigravity TUI's conversation: the SQLite file it has open,
// <home>/.gemini/antigravity-cli/conversations/<id>.db (or one of SQLite's
// files beside it: -wal, -shm, -journal). agy writes the file at its first
// turn, so a TUI with no message yet has none.
//
// No fallback to "the newest conversation", as Codex has: the folder a
// conversation belongs to is inside agy's own database, so a guess could take
// another TUI's conversation over, and agy has no "active writer" error to
// catch that. Where open files can't be read (Windows), the menu doesn't offer it.
import { realpathSync } from "node:fs";
import { basename, dirname } from "node:path";
import { openFiles, processTree } from "../../process.ts";
import { agySessionPath } from "./adapter.ts";
import type { TuiQuery, TuiSession } from "../tui.ts";

/** The conversation id of an open file, when it is one of agy's conversations (its .db or a SQLite file beside it). */
function conversationOf(file: string, folder: string): string | null {
  const id = /^(.+)\.db(?:-wal|-shm|-journal)?$/.exec(basename(file))?.[1];
  return id && dirname(file) === folder ? id : null;
}

/** agy's conversations folder (adapter.ts), as lsof names it: through any symlink in the home's path. */
function conversationsFolder(): string {
  const dir = dirname(agySessionPath("x"));
  try {
    return realpathSync(dir);
  } catch {
    return dir;
  }
}

export function agyTuiSession(q: TuiQuery): TuiSession {
  const files = openFiles(processTree(q.pid));
  if (!files) throw new Error("this computer can't tell which conversation Antigravity has open: use /resume in a new Antigravity chat");
  const folder = conversationsFolder();
  const ids = new Set(files.map((f) => conversationOf(f, folder)).filter((id): id is string => id !== null));
  if (ids.size > 1) throw new Error(`this Antigravity has ${ids.size} conversations open (${[...ids].join(", ")}): use /resume in a new Antigravity chat`);
  const [id] = ids;
  if (!id) throw new Error("this Antigravity has no conversation open: send it a message first");
  return { session: agySessionPath(id) };
}
