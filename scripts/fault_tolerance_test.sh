set -euo pipefail

API_BASE="${API_BASE:-http://localhost:8090}"
PASSWORD="${PASSWORD:-Passw0rd!}"
REG_COUNT=${REG_COUNT:-50}
UPLOAD_COUNT=${UPLOAD_COUNT:-50}
DECISION_RUNS=${DECISION_RUNS:-20}
HEALTH_ENDPOINTS=("auth" "profiles" "policies" "documents" "decision" "audit")
TIMEOUT=${TIMEOUT:-10}

log() { printf '[%s] %s\n' "$(date +%H:%M:%S)" "$*"; }

require() {
  command -v "$1" >/dev/null 2>&1 || { echo "Missing dependency: $1" >&2; exit 1; }
}

require curl

curl_json() {
  local method="$1" url="$2" body="${3:-}"
  local token_header=()
  if [[ -n "${ACCESS_TOKEN:-}" ]]; then
    token_header=(-H "Authorization: Bearer $ACCESS_TOKEN")
  fi
  curl -sS -X "$method" "$url" \
    --max-time "$TIMEOUT" \
    -H "Content-Type: application/json" \
    "${token_header[@]}" \
    -d "$body"
}

extract_field() {
  local json="$1" key="$2"
  echo "$json" | sed -n "s/.*\"$key\":\"\([^\"]*\)\".*/\1/p"
}

json_escape() {
  local raw="$1"
  if command -v python >/dev/null 2>&1; then
    python - <<'PY' "$raw"
import json,sys
print(json.dumps(sys.argv[1]))
PY
  else
    printf '%s' "$raw" | sed ':a;N;$!ba;s/\\/\\\\/g;s/"/\\"/g;s/\n/\\n/g' | awk '{print "\"" $0 "\""}'
  fi
}

results=()
TOKENS=()
USERS=()

register_many() {
  for i in $(seq 1 "$REG_COUNT"); do
    local email="ft-$i-$(date +%s)-$RANDOM@example.com"
    log "Register [$i/$REG_COUNT] $email"
    local resp; resp=$(curl_json POST "$API_BASE/auth/register" "{\"email\":\"$email\",\"password\":\"$PASSWORD\"}") || true
    local token user
    token=$(extract_field "$resp" "access_token")
    user=$(extract_field "$resp" "user_id")
    TOKENS+=("$token")
    USERS+=("$user")
    results+=("{\"step\":\"register\",\"idx\":$i,\"resp\":$(json_escape "$resp"),\"token_len\":${#token}}")
  done
}

upload_many() {
  for i in $(seq 1 "$UPLOAD_COUNT"); do
    local tcount=${#TOKENS[@]}
    local idx=$(( tcount > 0 ? (i-1) % tcount : 0 ))
    ACCESS_TOKEN="${TOKENS[$idx]:-}"
    local user="${USERS[$idx]:-demo-user}"
    local name="file-$i.pdf"
    log "Upload [$i/$UPLOAD_COUNT] by user=$user"
    local resp; resp=$(curl_json POST "$API_BASE/documents" "{\"name\":\"$name\",\"type\":\"pdf\",\"size\":1234,\"user_id\":\"$user\",\"user_country\":\"EU\",\"target_zone\":\"eu\"}") || true
    results+=("{\"step\":\"upload\",\"idx\":$i,\"resp\":$(json_escape "$resp")}")
    sleep 0.2
  done
}

decision_hits() {
  for iter in $(seq 1 "$DECISION_RUNS"); do
    local country target
    case $((iter % 3)) in
      0) country="EU"; target="eu" ;;
      1) country="EU"; target="us" ;;
      2) country="RU"; target="us" ;;
    esac
    log "Decision [$iter/$DECISION_RUNS] country=$country target=$target"
    local resp; resp=$(curl_json POST "$API_BASE/decision" "{\"user_country\":\"$country\",\"target_zone\":\"$target\",\"doc_type\":\"pdf\",\"sensitivity\":\"high\"}") || true
    results+=("{\"step\":\"decision\",\"iter\":$iter,\"country\":\"$country\",\"target\":\"$target\",\"resp\":$(json_escape "$resp")}")
    sleep 0.2
  done
}

health_checks() {
  for path in "${HEALTH_ENDPOINTS[@]}"; do
    log "Health check /$path"
    local resp; resp=$(curl_json GET "$API_BASE/$path/health" "") || true
    results+=("{\"step\":\"health\",\"path\":\"$path\",\"resp\":$(json_escape "$resp")}")
  done
}

main() {
  log "=== Fault-tolerance load: registrations=$REG_COUNT uploads=$UPLOAD_COUNT decisions=$DECISION_RUNS ==="
  register_many
  upload_many
  decision_hits
  health_checks
  local total=${#results[@]}
  log "=== Tests completed. Total actions recorded: $total ==="
  printf '[\n%s\n]\n' "$(IFS=,; echo "  ${results[*]}")"
  log "Test suite finished successfully."
}

main
