FROM mcr.microsoft.com/devcontainers/typescript-node:22

WORKDIR /workspace

# Install playwright system dependencies (for UI tests)
RUN npx playwright install-deps chromium 2>/dev/null || true
