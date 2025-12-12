set -euo pipefail

API_BASE="${API_BASE:-http://localhost:8090}"
EMAIL="tester-$(date +%s)@example.com"
PASSWORD="Passw0rd!"

log() { printf '[%s] %s\n' "$1" "$2"; }

need_cmd() {
  command -v "$1" >/dev/null 2>&1 || { echo "Missing dependency: $1" >&2; exit 1; }
}

need_cmd curl

json_get() {
  local json="$1" key="$2"
  if command -v python >/dev/null 2>&1; then
    python - "$key" <<'PY' "$json"
import json,sys
key=sys.argv[1]
data=json.loads(sys.stdin.read())
print(data.get(key,""))
PY
  elif command -v jq >/dev/null 2>&1; then
    echo "$json" | jq -r --arg k "$key" '.[$k]'
  else
    echo "$json" | sed -n "s/.*\"$key\":\"\([^\"]*\)\".*/\1/p"
  fi
}

curl_json() {
  local method="$1" url="$2" body="${3:-}"
  local auth_header=()
  if [[ -n "${ACCESS_TOKEN:-}" ]]; then
    auth_header=(-H "Authorization: Bearer $ACCESS_TOKEN")
  fi
  local resp status
  resp=$(curl -sS -w "\n%{http_code}" -X "$method" "$url" \
    -H "Content-Type: application/json" \
    "${auth_header[@]}" \
    -d "$body")
  status=$(printf '%s\n' "$resp" | tail -n1)
  body=$(printf '%s\n' "$resp" | sed '$d')
  if [[ "$status" -lt 200 || "$status" -ge 300 ]]; then
    echo "Request failed $method $url status=$status body=$body" >&2
    exit 1
  fi
  echo "$body"
}

log INFO "Registering user $EMAIL against $API_BASE"
AUTH_RESP=$(curl_json POST "$API_BASE/auth/register" "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")
ACCESS_TOKEN=$(json_get "$AUTH_RESP" "access_token")
USER_ID=$(json_get "$AUTH_RESP" "user_id")
if [[ -z "$ACCESS_TOKEN" || -z "$USER_ID" ]]; then
  echo "Failed to obtain token/user_id" >&2
  echo "$AUTH_RESP"
  exit 1
fi
log INFO "Got token for user $USER_ID"

run_case() {
  local name expected_decision expected_zone country target
  name="$1"; expected_decision="$2"; expected_zone="$3"; country="$4"; target="$5"
  log INFO "Scenario $name (country=$country, target=$target)"
  RESP=$(curl_json POST "$API_BASE/decision" "{\"user_country\":\"$country\",\"target_zone\":\"$target\",\"doc_type\":\"pdf\",\"sensitivity\":\"high\"}")
  decision=$(json_get "$RESP" "decision")
  zone=$(json_get "$RESP" "target_zone")
  if [[ "$decision" != "$expected_decision" ]]; then
    echo "Scenario $name FAILED: expected decision=$expected_decision got $decision" >&2
    echo "$RESP"
    exit 1
  fi
  if [[ "$expected_zone" != "-" && "$zone" != "$expected_zone" ]]; then
    echo "Scenario $name FAILED: expected zone=$expected_zone got $zone" >&2
    echo "$RESP"
    exit 1
  fi
  log INFO "Scenario $name OK (decision=$decision, zone=${zone:-none})"
  eval "RESULT_$name=$(printf '%s' "$RESP" | sed 's/\"/\\\"/g')"
}

run_case ALLOW allow eu EU eu
run_case DENY deny - EU us
run_case REDIRECT redirect ru RU xx

cat <<EOF
{
  "api_base": "$API_BASE",
  "user_id": "$USER_ID",
  "scenarios": {
    "allow": "$(printf '%s' "$RESULT_ALLOW")",
    "deny": "$(printf '%s' "$RESULT_DENY")",
    "redirect": "$(printf '%s' "$RESULT_REDIRECT")"
  }
}
EOF
log INFO "All scenarios passed."
