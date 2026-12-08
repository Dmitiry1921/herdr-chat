#!/usr/bin/env bash
# Scene, Herdr 0.1.19+ (its main layout's sidebar is sheet-side): in the agents list
# (chat-side), a chat's agent shows as focused while its chat has the keyboard, and a
# chat sub-agent's row opens the chat, not its TUI peek. Two chats, so the highlight
# must be the right one; chatA has the sub-agent.
#   tests/box/box up <item> <worktree> --image herdr-chat-box:app0.1.20-core0.1.23
#   tests/box/box scene <item> tests/box/scenes/chat-agent-focus-side.sh --run after
# play takes the frame while the chat has the keyboard (focused.png), then clicks the
# sub-agent's row; check reads that frame and the app's overlays.
set -euo pipefail
app() { /opt/box/app.sh "$@"; }
until_() { for _ in $(seq 100); do eval "$1" && return 0; sleep 0.1; done; return 1; }
. /home/box/live/env
OUT=/home/box/out
# The agents list's rows in a frame, top to bottom: "agent" or "sub" (an indented sub-agent
# row), its middle y, and whether it has the selected background.
rows() {
  python3 - "$REPO/tests/e2e" "$1" <<'EOF'
import sys
sys.path.insert(0, sys.argv[1])
import png
b, w, h, rb = png.rgba(sys.argv[2])
px = lambda x, y: tuple(b[y * rb + x * 4:y * rb + x * 4 + 3])
bg = px(150, h - 120)
lit = lambda x0, x1, y: any(sum(px(x, y)) > 450 for x in range(x0, x1))
# Each icon is a run of bright lines, at x 16-30 (an agent) or 48-62 (an indented sub-agent; an
# agent's title reaches that far too, so a sub-agent's line has no agent icon within 8 px).
kind = lambda y: "agent" if lit(16, 30, y) else "sub" if lit(48, 62, y) and not any(lit(16, 30, z) for z in range(y - 8, y + 9)) else None
out, prev, y0 = [], None, 0
for y in range(480, h - 40):
    k = kind(y)
    if k != prev:
        if prev:
            mid = (y0 + y) // 2
            out.append(f"{prev} {mid} {'on' if px(160, mid) != bg else 'off'}")
        prev, y0 = k, y
print("\n".join(out))
EOF
}
case ${1:?setup, play, check or crop} in
  setup)
    # What install.sh does to the layout: the sheet-side agents block shows chat-side.
    node "$REPO/install/layout.ts" install "$HERDR_APP_HOME" --app "$APP" >/dev/null
    until_ '[ "$(app status | python3 -c "import json,sys; print(json.load(sys.stdin)[\"layout\"])")" = main-copy ]'
    app chat tools chatA >/dev/null
    until_ '[ "$(app dbg "d[\"hostHidden\"]")" = true ] && [ "$(app dbg "d[\"phase\"]")" = idle ]'
    host=$(app dbg 'd["host"]["address"]')
    app chat tools chatB >/dev/null
    until_ '[ "$(app dbg "d[\"hostHidden\"]")" = true ] && [ "$(app dbg "d[\"phase\"]")" = idle ]'
    # chatA's agent starts a chat sub-agent, as install.sh's pi-chat template does.
    mkdir -p "$XDG_CONFIG_HOME/herdr-core/templates"
    printf -- '---\ndescription: a chat sub-agent\ncommand: env FAKE_PI_SCENARIO=%s %s --provider pi\n---\nYou are a sub-agent.\n' \
      "$REPO/tests/fake-pi/scenarios/abort.json" "$REPO/bin/herdr-chat-subagent" >"$XDG_CONFIG_HOME/herdr-core/templates/pi-chat.md"
    hc run --bg --json --parent "$host" --name review --cwd "$PROJ" pi-chat "quick: review" >/dev/null
    until_ 'hc ls --json | python3 -c "import json,sys; sys.exit(0 if any(t.get(\"parent\") == \"$host\" and t.get(\"status\") in (\"idle\", \"done\") for t in json.load(sys.stdin)[\"terminals\"]) else 1)"'
    app do pane.focus --terminal "$SHELL_T" >/dev/null
    sleep 1
    # The Idle group starts folded: open it, so both chats' rows show.
    app click 130 469
    sleep 0.6
    app move 900 650 900 650
    app shot /tmp/setup.png >/dev/null
    [ "$(rows /tmp/setup.png | grep -c '^agent')" = 2 ] && rows /tmp/setup.png | grep -q '^sub' || { echo "setup: no rows for both chats and the sub-agent: $(rows /tmp/setup.png | tr '\n' ';')" >&2; exit 1; }
    ;;
  play) # the person goes to chatA and types in it, then clicks the sub-agent's row
    app sequence '[["move",900,650,508,27,20],["sleep",0.3],["click",508,27],["sleep",0.6],["move",508,27,700,412,20],["click",700,412],["sleep",0.3]]'
    app type "hello"
    sleep 1
    app shot "$OUT/focused.png" >/dev/null
    sub=$(rows "$OUT/focused.png" | awk '$1 == "sub" { print $2; exit }')
    app sequence "[[\"move\",700,412,90,${sub:-555},20],[\"sleep\",0.3],[\"click\",90,${sub:-555}],[\"sleep\",1.2]]"
    ;;
  check)
    fails=0
    me=$(app dbg 'd["place"]["pane"]' 2>/dev/null || true)
    r=$(rows "$OUT/focused.png"); echo "rows while chatA has the keyboard: $(echo "$r" | tr '\n' ';')"
    # The highlighted row must be chatA's: the agent row right above the sub-agent's.
    above=$(echo "$r" | awk '$1 == "sub" { print prev; exit } $1 == "agent" { prev = $3 }')
    lit=$(echo "$r" | awk '$1 == "agent" && $3 == "on"' | wc -l | tr -d ' ')
    if [ "$above" = on ] && [ "$lit" = 1 ]; then echo "ok: chatA's row is the one highlighted row"
    else echo "FAIL chatA has the keyboard, but its agents-list row isn't the one highlighted row ($lit highlighted)"; fails=1; fi
    ov=$(app status | python3 -c 'import json,sys; print(" ".join(json.load(sys.stdin)["overlays"]))')
    if [ "$ov" = chat ]; then echo "ok: the sub-agent's row opened only the chat dialog"
    else echo "FAIL the sub-agent's row opened [$ov], not only the chat dialog"; fails=1; fi
    exit $fails
    ;;
  crop) echo '1280:820:0:0' ;;
esac
