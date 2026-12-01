# herdr-chat

A native chat for coding agents (Pi, Claude Code, Codex, Antigravity) in the [Herdr](https://herdr.dev) desktop
app, in place of their terminal UIs. Each agent is the CLI the person already uses, with their login, settings and
sessions; the chat only draws it.

It has one side, the Herdr app: the chat is a set of app mods.

## Where things are

- `host/`: the host, one process per chat (TypeScript, Node). It drives the agent and keeps the timeline.
  `host/providers/<agent>/` is one adapter per agent, behind the seam in `host/providers/types.ts`.
- `herdr-app/mods/`: the Herdr mods (JS, GPUI): `chat` (the chat view), `chat-agents`, `chat-menu`, `new-chat`.
- `bin/`, `install/`, `install.sh`, `extension/`: entry points, the installer, the Pi extension.
- `tests/host/`: `npm test`, the real host against fake agents (`tests/fake-*`) and recorded sessions.
- `tests/box/`: the test box (Docker, Linux, offline): the real Herdr app with this checkout's mods.
  `tests/e2e/`: the same flows on a Mac.
- `docs/dev/`: [architecture.md](docs/dev/architecture.md) (start here), protocol.md, providers.md, debugging.md.

## What belongs here

- A chat view for agents: what the person reads and does in a chat.
- One UI for every agent. What an agent does differently goes in its adapter, behind the seam; nothing
  agent-specific outside `host/providers/`. A control shows only where the agent supports it.
- A feature that only shows data the host (Herdr) already has, like a status bar, is its own Herdr mod, not part
  of this one.

## How to work here

- [CONTRIBUTING.md](CONTRIBUTING.md) has the setup, the tests and the release.
- The host runs as TypeScript through Node's type stripping: no enums, no parameter properties, `.ts` in imports.
- A change to the wire protocol changes the host and the mod together, and
  [docs/dev/protocol.md](docs/dev/protocol.md) with them.
- Platform code (macOS, Linux, Windows) goes behind `host/process.ts` and `host/platform.ts`: callers never ask
  which OS it is.
- Conventional Commits for commits and PR titles: release-please makes the changelog and the version from them.

## How to verify a change

```sh
npm run typecheck
npm test
tests/box/box scene <item> <scene.sh> --run after   # what the user sees, in the real Herdr
```

- What the user sees: write a scene and run it with `box scene` ([tests/box/README.md](tests/box/README.md)).
  It starts a fresh copy of the real Herdr with this checkout, films it and checks it. It must fail on `main` and
  pass on your branch.
- Code you didn't write (someone else's PR, a fork) runs only in the box: `box test`, `box typecheck`,
  `box scene`. The box has no network and mounts the worktree read-only.
- New tests check what a user sees, end to end. A bug fix gets a regression test only where the scene and the
  existing tests leave a gap.
- Without Docker: `tests/e2e/run.sh` runs the same flows on a Mac, in a private, hidden app (trusted code only).

## Pull requests

Follow the [pull-request skill](.agents/skills/pull-request/SKILL.md) every time you open a PR or write its text:
the sections, and the before/after proof from `box scene`.
