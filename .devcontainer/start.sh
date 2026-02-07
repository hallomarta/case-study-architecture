#!/bin/bash
set -e

echo "==> Building TypeScript..."
npm run build

echo "==> Starting server..."
npm start &

echo ""
echo "============================================"
echo "  API is running on port 9002"
echo "  Swagger UI: http://localhost:9002/api/docs"
echo "  Health:     http://localhost:9002/api/health-check"
echo "============================================"
echo ""
