#!/usr/bin/env bash
# Lancement de l'environnement de dev BaseLine (local-first).
#
# Usage : npm run dev:local            démarre Supabase + Next
#         npm run dev:local -- --reset remet la BD à neuf (migrations) puis seed
#         npm run dev:local -- --seed  rejoue les seeds sans toucher au schéma
#         npm run dev:local -- --no-open  ne pas ouvrir les onglets
#
# Cohabite avec les autres projets Supabase locaux. Blocs de ports dédiés :
#   Asteryx One  5432x (défauts du CLI) + Next 3000
#   Brunos       5442x                  + Next 3001
#   BaseLine     5443x                  + Next 3002
set -uo pipefail
cd "$(dirname "$0")/.."

PROJECT="Baseline"
NEXT_PORT=3002
API_PORT=54431
STUDIO_PORT=54433
MAIL_PORT=54434
APP_URL="http://baseline.localhost:${NEXT_PORT}"

RESET=0
SEED=0
OPEN=1
for arg in "$@"; do
  case "$arg" in
    --reset) RESET=1; SEED=1 ;;
    --seed) SEED=1 ;;
    --no-open) OPEN=0 ;;
    *) echo "⚠️  Option inconnue : $arg" ;;
  esac
done

# ── Garde-fou : ne jamais agir sur le projet Supabase d'un autre dossier ──
# Le CLI Supabase suit le répertoire courant. Sans cette vérification, un
# script mal placé pourrait réinitialiser la base de Brunos.
CONFIG_ID=$(awk -F'"' '/^project_id/ {print $2; exit}' supabase/config.toml 2>/dev/null)
if [ "$CONFIG_ID" != "$PROJECT" ]; then
  echo "✗ supabase/config.toml annonce « ${CONFIG_ID:-rien} », pas « $PROJECT »."
  echo "  Refus d'agir : ce script ne doit toucher qu'à BaseLine."
  exit 1
fi

# ── Docker / OrbStack ──
if ! docker info >/dev/null 2>&1; then
  echo "✗ Docker n'est pas joignable. Démarre OrbStack, puis relance."
  exit 1
fi

# Avis non bloquant si une mise à jour du CLI Supabase est disponible
( o=$(brew outdated supabase 2>/dev/null); [ -n "$o" ] && \
  echo "ℹ️  Mise à jour Supabase CLI dispo → brew upgrade supabase" ) &

# ── Ports ──
# Vérifier TOUS les ports de BaseLine, pas seulement celui de Next : un autre
# projet Supabase local qui démarre avec les ports par défaut réclamerait la
# même base de données, et l'app se connecterait au mauvais schéma.
DB_PORT=$(awk '/^\[db\]/{f=1} f && /^port = /{print $3; exit}' supabase/config.toml)

scan_ports() {
  BUSY=""
  for p in "$NEXT_PORT" "$API_PORT" "$DB_PORT" "$STUDIO_PORT" "$MAIL_PORT"; do
    # Un conteneur déjà à nous n'est pas un conflit. `docker ps` place le nom
    # avant les ports : on teste les deux séparément plutôt qu'en un seul motif.
    if lsof -nP -iTCP:"$p" -sTCP:LISTEN >/dev/null 2>&1; then
      if ! docker ps --format '{{.Names}} {{.Ports}}' 2>/dev/null |
        grep ":${p}->" | grep -q "_${PROJECT}\b"; then
        owner=$(lsof -nP -iTCP:"$p" -sTCP:LISTEN | awk 'NR==2 {print $1" (pid "$2")"}')
        BUSY="${BUSY}\n   port ${p} — ${owner}"
      fi
    fi
  done
}

# Un serveur de dev BaseLine oublié n'est pas un conflit : c'est le nôtre, dans
# notre propre dossier. On le remplace sans demander — refuser ne protégeait
# rien et obligeait à taper un `kill` à chaque relance. On le reconnaît à son
# répertoire de travail, jamais au seul numéro de port.
reclaim_next_port() {
  local ours="" pid cwd
  for pid in $(lsof -nP -iTCP:"$NEXT_PORT" -sTCP:LISTEN -t 2>/dev/null); do
    cwd=$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | grep '^n' | cut -c2-)
    [ "$cwd" = "$PWD" ] && ours="$ours $pid"
  done
  [ -z "$ours" ] && return 0

  echo "▶ Serveur BaseLine déjà sur le port ${NEXT_PORT} — je le remplace (pid${ours})."
  # shellcheck disable=SC2086
  kill $ours 2>/dev/null

  for _ in $(seq 1 20); do
    lsof -nP -iTCP:"$NEXT_PORT" -sTCP:LISTEN >/dev/null 2>&1 || return 0
    sleep 0.5
  done

  # S'il résiste, on insiste plutôt que d'échouer.
  # shellcheck disable=SC2086
  kill -9 $ours 2>/dev/null
  sleep 1
}

scan_ports
if [ -n "$BUSY" ]; then
  reclaim_next_port
  # Réexaminer plutôt que de vider `BUSY` : un conflit sur un port Supabase
  # doit survivre à la récupération du port de Next.
  scan_ports
fi

if [ -n "$BUSY" ]; then
  echo "✗ Des ports de BaseLine sont déjà pris :"
  printf '%b\n' "$BUSY"
  echo
  echo "  BaseLine utilise 5443x + ${NEXT_PORT}. Vérifie qu'un autre projet"
  echo "  (Asteryx One en 5432x/3000, Brunos en 5442x/3001) n'a pas glissé"
  echo "  sur ce bloc, puis relance."
  exit 1
fi

echo "▶ Démarrage de Supabase — ports dédiés BaseLine (5443x)…"
supabase start || true

# ── .env.local : créé au besoin depuis le stack local ──
if [ ! -f .env.local ]; then
  echo "▶ .env.local absent — génération depuis le stack local…"
  {
    echo "# Stack Supabase LOCAL. Clés de dev publiques et sans valeur."
    supabase status -o env 2>/dev/null | sed \
      -e 's/^API_URL=/NEXT_PUBLIC_SUPABASE_URL=/' \
      -e 's/^ANON_KEY=/NEXT_PUBLIC_SUPABASE_ANON_KEY=/' \
      -e 's/^SERVICE_ROLE_KEY=/SUPABASE_SERVICE_ROLE_KEY=/' \
      -e 's/"//g' | grep -E '^(NEXT_PUBLIC_SUPABASE_URL|NEXT_PUBLIC_SUPABASE_ANON_KEY|SUPABASE_SERVICE_ROLE_KEY)='
    echo "VOLTRA_BRIDGE_ENABLED=1"
  } > .env.local
  echo "  → .env.local écrit."
fi

if [ "$RESET" = "1" ]; then
  echo "▶ Reset de la BD locale (migrations rejouées)…"
  supabase db reset
fi

if [ "$SEED" = "1" ]; then
  echo "▶ Seed des données de référence…"
  npm run seed:reference
  if [ -f data/hockey.json ]; then
    echo "▶ Seed hockey…"
    npm run seed:hockey
  else
    echo "ℹ️  data/hockey.json absent — lance d'abord :"
    echo "   npm run parse:numbers \"<chemin>/Performances.numbers\" data/hockey.json"
  fi
fi

# ── Variables d'environnement fantômes ──
# Une variable exportée dans le shell a priorité sur .env.local, dans Next
# comme dans Node. Si elle pointe vers un autre projet, l'app lit la mauvaise
# base sans rien signaler.
for var in NEXT_PUBLIC_SUPABASE_URL SUPABASE_SERVICE_ROLE_KEY; do
  shell_value=$(env | grep "^${var}=" | cut -d= -f2-)
  file_value=$(grep "^${var}=" .env.local 2>/dev/null | cut -d= -f2-)
  if [ -n "$shell_value" ] && [ "$shell_value" != "$file_value" ]; then
    echo "✗ ${var} est exportée dans ton shell et masque .env.local :"
    echo "     shell      ${shell_value%%[[:space:]]*}"
    echo "     .env.local ${file_value%%[[:space:]]*}"
    echo "  L'app lirait la mauvaise base. Retire-la de ton profil, puis relance."
    exit 1
  fi
done

# ── L'API répond-elle vraiment ? ──
# Un stack « démarré » dont l'API ne répond pas donnerait des écrans vides,
# indiscernables d'une base sans données.
if ! curl -sfo /dev/null --max-time 10 "http://127.0.0.1:${API_PORT}/rest/v1/" \
  -H "apikey: $(grep '^NEXT_PUBLIC_SUPABASE_ANON_KEY=' .env.local | cut -d= -f2-)"; then
  echo "✗ L'API Supabase ne répond pas sur ${API_PORT}."
  echo "  Vérifie « supabase status », ou relance avec --reset."
  exit 1
fi
echo "  → API Supabase joignable sur ${API_PORT}."

echo "▶ Types TypeScript depuis le schéma local…"
npm run types >/dev/null 2>&1 && echo "  → src/lib/database.types.ts à jour."

# ── Ouverture des onglets quand Next répond vraiment ──
# Attendre une réponse plutôt qu'un délai fixe : la première compilation d'une
# route peut dépasser largement trois secondes.
if [ "$OPEN" = "1" ]; then
  (
    for _ in $(seq 1 60); do
      if curl -sfo /dev/null "http://127.0.0.1:${NEXT_PORT}/"; then
        open "http://127.0.0.1:${STUDIO_PORT}" "http://127.0.0.1:${MAIL_PORT}" "$APP_URL"
        exit 0
      fi
      sleep 1
    done
    echo "ℹ️  Next n'a pas répondu en 60 s — ouvre $APP_URL à la main."
  ) &
fi

echo
echo "  App     $APP_URL"
echo "  Studio  http://127.0.0.1:${STUDIO_PORT}"
echo "  API     http://127.0.0.1:${API_PORT}"
echo "  Courriel http://127.0.0.1:${MAIL_PORT}"
echo
echo "▶ Serveur Next.js (port ${NEXT_PORT})…"
NODE_ENV=development npm run dev -- --port "$NEXT_PORT"
