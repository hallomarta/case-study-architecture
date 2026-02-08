FROM mcr.microsoft.com/devcontainers/typescript-node:22

WORKDIR /workspace

# Install PostgreSQL (needed as local fallback when Docker-in-Docker is unavailable)
RUN apt-get update -qq \
    && apt-get install -y -qq postgresql postgresql-client lsof curl \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

# Install playwright system dependencies (for UI tests)
RUN npx playwright install-deps chromium 2>/dev/null || true
