#!/usr/bin/env bash
# Scene: in a chat with a turn behind it, open the model picker from the
# composer's chip with the mouse, filter it by typing, pick a model with the keys.
#   tests/box/box scene <item> tests/box/scenes/model-picker.sh --run before
# A scene has four parts (Herdr's scripts/notes-clips, plus check): setup builds
# the state (not filmed), play is filmed, check reads the state after play and
# prints "FAIL <what the user sees>" and exits 1 when it's wrong, crop is the
# region (width:height:x:y in window px). It runs in the box; `app <verb>` is
# the live app's verbs (tests/box/README.md).
set -euo pipefail
app() { /opt/box/app.sh "$@"; }
until_() { for _ in $(seq 100); do eval "$1" && return 0; sleep 0.1; done; return 1; }
case ${1:?setup, play, check or crop} in
  setup)
    app chat tools picker >/dev/null
    until_ '[ "$(app dbg "d[\"connection\"][\"status\"]")" = connected ] && [ "$(app dbg "d[\"phase\"]")" = idle ]'
    # One turn first: the composer then sits at the bottom, where the chip is filmed.
    app do chat.focus >/dev/null; sleep 0.3
    app type "look around"; app key Return
    until_ '[ "$(app dbg "d[\"phase\"]")" = idle ] && [ "$(app dbg "len(d[\"items\"])")" -gt 3 ]'
    app move 900 400 900 400
    sleep 0.5
    ;;
  play)
    app sequence '[["move",900,400,480,700,30],["sleep",0.4],["click",480,700],["sleep",0.6]]'
    app type "son"
    sleep 0.6
    app key Return
    sleep 1
    ;;
  check) # the picker closed on the filtered model, and the chat runs on it
    until_ '[ "$(app dbg "d[\"picker\"]")" = null ]' || { echo "FAIL the model picker is still open: $(app dbg 'd["picker"]')"; exit 1; }
    m=$(app dbg 'd["model"]')
    [ "$m" = anthropic/claude-sonnet-5 ] || { echo "FAIL the chat's model is $m, not the picked anthropic/claude-sonnet-5"; exit 1; }
    echo "ok: picked $m"
    ;;
  crop) echo '900:420:330:380' ;;
esac
