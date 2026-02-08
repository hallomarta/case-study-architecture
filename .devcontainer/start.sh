#!/bin/bash
set -e

echo "==========================================="
echo "  Starting Case Study Architecture..."
echo "==========================================="

# ── 1. Ensure PostgreSQL is available ──

# The devcontainer docker-compose defines a Postgres service, but in Codespaces
# Docker-in-Docker may not work. We always try to set up local PG as fallback.

setup_local_pg() {
  echo "==> Setting up local PostgreSQL..."

  # Install if needed
  if ! command -v pg_isready &>/dev/null; then
    echo "==> Installing PostgreSQL..."
    sudo apt-get update -qq && sudo apt-get install -y -qq postgresql postgresql-client >/dev/null 2>&1
  fi

  # Detect PG version/cluster
  local PG_VERSION
  PG_VERSION=$(pg_lsclusters -h 2>/dev/null | head -1 | awk '{print $1}')
  PG_VERSION=${PG_VERSION:-17}

  # Start cluster
  sudo pg_ctlcluster "$PG_VERSION" main start 2>/dev/null || true

  # ALWAYS set trust auth — after a Codespace rebuild pg_hba.conf resets
  local HBA="/etc/postgresql/${PG_VERSION}/main/pg_hba.conf"
  if [ -f "$HBA" ]; then
    sudo sed -i 's/peer$/trust/g; s/scram-sha-256$/trust/g; s/md5$/trust/g' "$HBA"
    sudo pg_ctlcluster "$PG_VERSION" main reload 2>/dev/null || true
    echo "==> pg_hba.conf set to trust"
  fi

  # Wait for PG to accept connections
  for i in $(seq 1 10); do
    pg_isready -h 127.0.0.1 -p 5432 -q 2>/dev/null && break
    sleep 1
  done

  # Create database if it doesn't exist
  psql -U postgres -h 127.0.0.1 -tc "SELECT 1 FROM pg_database WHERE datname='case_study_db'" | grep -q 1 \
    || psql -U postgres -h 127.0.0.1 -c "CREATE DATABASE case_study_db;"
  psql -U postgres -h 127.0.0.1 -c "ALTER USER postgres PASSWORD 'postgres';" 2>/dev/null || true

  echo "==> Local PostgreSQL is ready"
}

# Check if Docker Compose Postgres is reachable (devcontainer sets DATABASE_HOST=postgres)
if [ "${DATABASE_HOST}" = "postgres" ] && pg_isready -h postgres -p 5432 -q 2>/dev/null; then
  echo "==> Docker Compose PostgreSQL is reachable"

  # Write .env that matches the docker-compose environment
  cat > /workspace/.env <<'EOF'
PORT=9002
NODE_ENV=development
DATABASE_HOST=postgres
DATABASE_PORT=5432
DATABASE_NAME=case_study_db
DATABASE_USER=postgres
DATABASE_PASSWORD=postgres
JWT_SECRET=codespaces_dev_secret_key
JWT_EXPIRES_IN=24h
EOF
else
  # Fallback to local PG
  setup_local_pg

  # Write .env for local PG (overwrite to ensure correct settings)
  cat > /workspace/.env <<'EOF'
PORT=9002
NODE_ENV=development
DATABASE_HOST=127.0.0.1
DATABASE_PORT=5432
DATABASE_NAME=case_study_db
DATABASE_USER=postgres
DATABASE_PASSWORD=postgres
JWT_SECRET=codespaces_dev_secret_key
JWT_EXPIRES_IN=24h
EOF

  # CRITICAL: docker-compose sets DATABASE_HOST=postgres as env var, and
  # dotenv does NOT override existing env vars. We must export the correct
  # values so the Node.js app uses local PG, not the unreachable Docker service.
  export DATABASE_HOST=127.0.0.1
  export DATABASE_PORT=5432
  export JWT_SECRET=codespaces_dev_secret_key

  echo "==> .env configured for local PostgreSQL"
fi

# ── 2. Kill any old server on port 9002 ──
kill $(lsof -t -i :9002) 2>/dev/null || true
sleep 1

# ── 3. Build TypeScript ──
echo "==> Building TypeScript..."
cd /workspace
npm run build

# ── 4. Start server ──
echo "==> Starting server..."
npm start &

# Wait for server to be ready
for i in $(seq 1 15); do
  if curl -sf http://localhost:9002/test-ui/ >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

# ── 5. Ensure port 9002 is public in Codespaces ──
if [ -n "$CODESPACE_NAME" ] && command -v gh &>/dev/null; then
  echo "==> Setting port 9002 to public..."
  gh codespace ports visibility 9002:public -c "$CODESPACE_NAME" 2>/dev/null || true
fi

echo ""
echo "==========================================="
echo "  ✅ API is running on port 9002"
echo "  Swagger:  http://localhost:9002/api/docs"
echo "  Test UI:  http://localhost:9002/test-ui"
echo "==========================================="
echo ""
