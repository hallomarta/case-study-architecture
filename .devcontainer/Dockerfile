FROM mcr.microsoft.com/devcontainers/typescript-node:22

WORKDIR /workspace

# Install PostgreSQL, gh CLI, and utilities
RUN apt-get update -qq \
    && apt-get install -y -qq postgresql postgresql-client lsof curl gh \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

# Install playwright system dependencies (for UI tests)
RUN npx playwright install-deps chromium 2>/dev/null || true
