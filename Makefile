.PHONY: init dev start stop clean test build logs

# Initialize the project: install all dependencies, set up .env, start DB
init:
	@echo "🚀 Initializing project..."
	@if [ ! -f .env ]; then \
		cp env.example .env; \
		echo "✅ Created .env from env.example"; \
	else \
		echo "ℹ️  .env already exists, skipping"; \
	fi
	@echo "📦 Installing Node.js dependencies..."
	npm install
	@echo "📦 Installing Playwright browsers..."
	npx playwright install --with-deps chromium
	@echo "🐳 Starting PostgreSQL via Docker Compose..."
	docker compose up -d postgres
	@echo "⏳ Waiting for PostgreSQL to be ready..."
	@sleep 3
	@echo "🔨 Building TypeScript..."
	npm run build
	@echo ""
	@echo "✅ Project initialized successfully!"
	@echo "   Run 'make dev' to start the development server"
	@echo "   Run 'make test' to run smoke tests"

# Start development server (with hot reload)
dev:
	docker compose up -d postgres
	npm run dev

# Start all services via Docker Compose
start:
	docker compose up --build -d

# Stop all services
stop:
	docker compose down

# Clean up: remove containers, volumes, dist, node_modules
clean:
	docker compose down -v
	rm -rf dist node_modules

# Run Playwright smoke tests
test:
	npm run test

# Build TypeScript
build:
	npm run build

# View logs
logs:
	docker compose logs -f

# Start only the database
db:
	docker compose up -d postgres
