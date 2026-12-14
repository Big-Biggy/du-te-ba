#!/usr/bin/env bash
# DU-TE BĂ! v2 – pornire pe Linux/macOS
cd "$(dirname "$0")"
unset NODE_OPTIONS
command -v node >/dev/null 2>&1 || { echo "Node.js nu este instalat (https://nodejs.org)."; exit 1; }
DTB_OPEN=${DTB_OPEN:-1} exec node server.js
