#!/usr/bin/env bash
# Scene: a chat's agent shows as focused in the agents list (chat-agents) while
# its chat has the keyboard. Herdr marks an agent focused only while its own pane
# is, and a chat's host pane is hidden: before the fix no row is highlighted.
#   tests/box/box scene <item> tests/box/scenes/chat-agent-focus.sh --run after
# The check reads the frame: the chat's row must have the selected background.
set -euo pipefail
app() { /opt/box/app.sh "$@"; }
until_() { for _ in $(seq 100); do eval "$1" && return 0; sleep 0.1; done; return 1; }
. /home/box/live/env
case ${1:?setup, play, check or crop} in
  setup)
    # The layout's agents slot shows chat-agents, as install.sh sets it.
    node "$REPO/install/layout.ts" install "$HERDR_APP_HOME" --app "$APP" >/dev/null
    until_ '[ "$(app status | python3 -c "import json,sys; print(json.load(sys.stdin)[\"layout\"])")" = main-copy ]'
    app chat tools chatA >/dev/null
    until_ '[ "$(app dbg "d[\"connection\"][\"status\"]")" = connected ] && [ "$(app dbg "d[\"phase\"]")" = idle ] && [ "$(app dbg "d[\"hostHidden\"]")" = true ]'
    # The shell's tab in front: the chat isn't focused yet.
    app do pane.focus --terminal "$SHELL_T" >/dev/null
    app move 900 600 900 600
    sleep 1
    ;;
  play) # the person goes to the chat's tab and types in it
    app sequence '[["move",900,600,387,20,20],["sleep",0.3],["click",387,20],["sleep",0.6],["move",387,20,700,399,20],["click",700,399],["sleep",0.3],["move",700,399,900,600,10]]'
    app type "hello"
    sleep 1
    ;;
  check)
    f=$(app dbg 'd["focusedPane"]'); me=$(app dbg 'd["place"]["pane"]')
    [ -n "$me" ] && [ "$f" = "$me" ] && [ "$(app dbg 'd["composer"]["text"]')" = hello ] || { echo "FAIL the chat doesn't have the keyboard (focused pane $f, the chat's $me): the scene didn't reach the case"; exit 1; }
    app shot /home/box/out/after-play.png >/dev/null
    # The agents list's rows (left sidebar, below "Agents"): a highlighted row is 30 px of one
    # colour other than the sidebar's, across its empty middle (x 170-195).
    python3 - "$REPO/tests/e2e" /home/box/out/after-play.png <<'EOF' || exit 1
import sys
sys.path.insert(0, sys.argv[1])
import png
b, w, h, rb = png.rgba(sys.argv[2])
px = lambda x, y: tuple(b[y * rb + x * 4:y * rb + x * 4 + 3])
bg = px(150, h - 120)
run = best = 0
for y in range(430, h - 80):
    row = {px(x, y) for x in range(170, 196)}
    run = run + 1 if len(row) == 1 and bg not in row else 0
    best = max(best, run)
if best < 20:
    print(f"FAIL the chat has the keyboard, but no row of the agents list is highlighted (sidebar {bg})")
    sys.exit(1)
print(f"ok: the chat's agent row is highlighted ({best} px tall)")
EOF
    ;;
  crop) echo '1280:820:0:0' ;;
esac
