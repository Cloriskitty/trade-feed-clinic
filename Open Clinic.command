#!/bin/zsh
cd "${0:A:h}" || exit 1
url=http://127.0.0.1:8766/
if ! curl -fsS "$url" | grep -q 'Trade Feed Clinic'; then
  python3 workbench.py &
  server=$!
  trap 'kill "$server" 2>/dev/null' EXIT
  for attempt in {1..35}; do
    curl -fs "$url" | grep -q 'Trade Feed Clinic' && break
    sleep 0.2
  done
  if ! curl -fs "$url" | grep -q 'Trade Feed Clinic'; then
    echo 'Unable to start the local viewer. Check port 8766 and Python 3.12.'
    exit 1
  fi
fi
open "$url"
if [[ -n "$server" ]]; then
  echo 'Keep this window open. Press Control-C to stop the viewer.'
  wait "$server"
fi
