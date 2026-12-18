#!/bin/bash
# Runs the MUNJIZ prototype in real iOS Safari on each simulator and screenshots every step.
set -u
export SHOTS="$PWD/shots"; mkdir -p "$SHOTS"
xcrun simctl list runtimes | tee "$SHOTS/runtimes.txt"
python3 ci/server.py & SRV=$!; sleep 2
pick(){ xcrun simctl list devices available -j | python3 -c "
import json,sys,re; want=sys.argv[1]
devs=[d for r,ds in json.load(sys.stdin)['devices'].items() if 'iOS' in r for d in ds]
m=[d for d in devs if re.fullmatch(want,d['name'])]
print(m[-1]['udid'] if m else '')" "$1"; }
for SPEC in "iPhone 1[5-7]|base" "iPhone SE.*|se"; do
  RE="${SPEC%|*}"; TAG="${SPEC#*|}"; UDID=$(pick "$RE")
  [ -z "$UDID" ] && { echo "no device for $RE" | tee -a "$SHOTS/report.txt"; continue; }
  NAME=$(xcrun simctl list devices | grep "$UDID" | sed 's/ (.*//;s/^ *//')
  echo "== $NAME ($UDID)" | tee -a "$SHOTS/report.txt"
  xcrun simctl boot "$UDID"; xcrun simctl bootstatus "$UDID" -b >/dev/null
  xcrun simctl ui "$UDID" appearance dark
  # warm-up: Safari shows a one-time welcome tip on first launch
  xcrun simctl openurl "$UDID" "http://localhost:8000/site-warmup"; sleep 8; xcrun simctl terminate "$UDID" com.apple.mobilesafari || true; sleep 2
  for MODE in "" "&novideo=1"; do
    RUN="$TAG${MODE:+-novideo}"
    xcrun simctl openurl "$UDID" "http://localhost:8000/prototype/?run=$RUN$MODE"
    for i in $(seq 1 120); do [ -f "$SHOTS/$RUN.done" ] && break; sleep 2; done
    [ -f "$SHOTS/$RUN.done" ] || { echo "[$RUN] TIMEOUT"; xcrun simctl io "$UDID" screenshot "$SHOTS/$RUN-timeout.png"; } | tee -a "$SHOTS/report.txt"
    xcrun simctl terminate "$UDID" com.apple.mobilesafari || true
  done
  xcrun simctl shutdown "$UDID"
done
kill $SRV
cat "$SHOTS/report.txt"
! grep -q '"ok": false\|TIMEOUT' "$SHOTS/report.txt"
