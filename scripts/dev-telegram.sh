#!/usr/bin/env bash
# One-shot local stack + Cloudflare tunnels for Telegram Mini App.
# Usage: pnpm dev:telegram
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOG_DIR="$ROOT/.data/dev-logs"
# Real local DB lives here (never use .data/mongo27018 — that was an empty trap)
MONGO_DBPATH="${MONGO_DBPATH:-$HOME/mongo27018/data}"
MONGO_LOGDIR="${MONGO_LOGDIR:-$HOME/mongo27018/log}"
mkdir -p "$LOG_DIR" "$MONGO_LOGDIR"

need() { command -v "$1" >/dev/null 2>&1 || { echo "Missing: $1"; exit 1; }; }
need pnpm
need curl
need cloudflared

port_up() { lsof -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1; }

echo "==> Mongo :27018 (dbpath=$MONGO_DBPATH)"
if [[ ! -d "$MONGO_DBPATH" ]]; then
  echo "Mongo data dir missing: $MONGO_DBPATH"
  exit 1
fi
if ! port_up 27018; then
  if ! command -v mongod >/dev/null 2>&1; then
    echo "mongod not found. Start Mongo on 27018 yourself."
    exit 1
  fi
  mongod --port 27018 \
    --dbpath "$MONGO_DBPATH" \
    --bind_ip 127.0.0.1 \
    --logpath "$MONGO_LOGDIR/mongod.log" \
    --fork >/dev/null
fi

echo "==> Apps (no mobile)"
# Stop previous tunnel/app helpers we own (safe; ignores missing)
pkill -f 'cloudflared tunnel --url http://' 2>/dev/null || true
# Only one Telegram bot may poll getUpdates
pkill -f '/apps/telegram-bot/' 2>/dev/null || true
pkill -f 'filter telegram-bot' 2>/dev/null || true
sleep 1

start_filter() {
  local name="$1"
  local log="$LOG_DIR/$name.log"
  # If already listening on known ports, skip
  case "$name" in
    api-main) port_up 8080 && echo "  $name already on :8080" && return ;;
    webapp) port_up 5173 && echo "  $name already on :5173" && return ;;
    clinic-web) port_up 3000 && echo "  $name already on :3000" && return ;;
    console-web) port_up 4000 && echo "  $name already on :4000" && return ;;
  esac
  nohup pnpm --filter "$name" dev >"$log" 2>&1 &
  echo "  started $name (log: $log)"
}

start_filter api-main
start_filter webapp
start_filter clinic-web
start_filter console-web
start_filter telegram-bot
start_filter notification_bot

echo "==> Waiting for api + webapp"
for i in $(seq 1 40); do
  api_ok=0; web_ok=0
  curl -sf -o /dev/null http://localhost:8080/ && api_ok=1 || true
  curl -sf -o /dev/null http://localhost:5173/ && web_ok=1 || true
  if [[ "$api_ok" == 1 && "$web_ok" == 1 ]]; then break; fi
  sleep 0.5
done
if ! curl -sf -o /dev/null http://localhost:8080/; then
  echo "api-main not responding on :8080 — check $LOG_DIR/api-main.log"
  exit 1
fi
if ! curl -sf -o /dev/null http://localhost:5173/; then
  echo "webapp not responding on :5173 — check $LOG_DIR/webapp.log"
  exit 1
fi

start_tunnel() {
  local port="$1"
  local out="$LOG_DIR/tunnel-$port.log"
  : >"$out"
  # Use 127.0.0.1 so cloudflared does not dial [::1] when origin is IPv4-only
  nohup cloudflared tunnel --url "http://127.0.0.1:$port" --no-autoupdate >"$out" 2>&1 &
  local url=""
  for i in $(seq 1 40); do
    # Ignore api.trycloudflare.com (control plane), only accept assigned tunnel host
    url="$(grep -Eo 'https://[a-z0-9-]+\.trycloudflare\.com' "$out" | grep -v 'https://api\.trycloudflare\.com' | head -1 || true)"
    if [[ -n "$url" ]]; then
      echo "$url"
      return 0
    fi
    sleep 0.4
  done
  echo "Failed to get tunnel URL for :$port — see $out" >&2
  return 1
}

echo "==> Cloudflare tunnels"
WEBAPP_URL="$(start_tunnel 5173)"
API_URL="$(start_tunnel 8080)"

# Wire envs (Telegram + Mini App API)
perl -i -pe "s|^WEBAPP_URL=.*|WEBAPP_URL=$WEBAPP_URL|" "$ROOT/apps/telegram-bot/.env"
perl -i -pe "s|^VITE_API_URL=.*|VITE_API_URL=$API_URL|" "$ROOT/apps/webapp/.env"

# Vite only reads VITE_* at boot — bounce webapp so Mini App hits the new API tunnel
if port_up 5173; then
  lsof -iTCP:5173 -sTCP:LISTEN 2>/dev/null | awk 'NR>1{print $2}' | sort -u | xargs kill 2>/dev/null || true
  sleep 1
fi
nohup pnpm --filter webapp dev >"$LOG_DIR/webapp.log" 2>&1 &

# Bounce telegram-bot so it picks WEBAPP_URL for menu button
pkill -f 'apps/telegram-bot.*tsx|telegram-bot/.*tsx watch' 2>/dev/null || true
sleep 1
nohup pnpm --filter telegram-bot dev >"$LOG_DIR/telegram-bot.log" 2>&1 &

# Wait webapp back
for i in $(seq 1 40); do
  curl -sf -o /dev/null http://localhost:5173/ && break
  sleep 0.4
done

echo ""
echo "Ready for Telegram:"
echo "  Mini App  $WEBAPP_URL"
echo "  API       $API_URL"
echo ""
echo "Open your bot → 📱 Ilova / /start"
echo "Local: webapp :5173 · api :8080 · clinic :3000 · console :4000"
