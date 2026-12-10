BACKEND_DIR		:= backend
CLIENT_DIR		:= portal_client
INTERNAL_DIR	:= portal_internal

PRISMA_CONFIG	:= prisma7.config.ts

export npm_config_cache := /tmp/npm-cache-$(shell id -u)

.PHONY: all setup install install-backend install-client install-internal \
	up down restart wait-db prisma-generate migrate dev \
	build lint test test-e2e clean fclean re help

all: setup

setup: install up wait-db migrate

install: install-backend install-client install-internal

install-backend:
	cd $(BACKEND_DIR) && npm ci && npx prisma generate --config $(PRISMA_CONFIG)

install-client:
	cd $(CLIENT_DIR) && npm ci

install-internal:
	cd $(INTERNAL_DIR) && npm ci

up:
	@if [ ! -f $(BACKEND_DIR)/.env ]; then \
		echo "Error: $(BACKEND_DIR)/.env not found. Copy $(BACKEND_DIR)/.env.example to $(BACKEND_DIR)/.env and configure it first."; \
		exit 1; \
	fi
	cd $(BACKEND_DIR) && docker compose up -d

down:
	cd $(BACKEND_DIR) && docker compose down

restart: down up

wait-db:
	@echo "Waiting for PostgreSQL to be ready..."
	@i=0; until cd $(BACKEND_DIR) && docker compose exec -T db pg_isready >/dev/null 2>&1; do \
		i=$$((i + 1)); \
		if [ $$i -ge 30 ]; then \
			echo "Error: PostgreSQL did not become ready in time."; \
			exit 1; \
		fi; \
		sleep 1; \
	done
	@echo "PostgreSQL is ready."

prisma-generate:
	cd $(BACKEND_DIR) && npx prisma generate --config $(PRISMA_CONFIG)

migrate:
	cd $(BACKEND_DIR) && npx prisma migrate dev --config $(PRISMA_CONFIG)

dev:
	cd $(BACKEND_DIR) && npm run start:dev

build:
	cd $(BACKEND_DIR) && npm run build
	cd $(CLIENT_DIR) && npm run build
	cd $(INTERNAL_DIR) && npm run build

lint:
	cd $(BACKEND_DIR) && npm run lint
	cd $(CLIENT_DIR) && npm run lint
	cd $(INTERNAL_DIR) && npm run lint

test:
	cd $(BACKEND_DIR) && npm test

test-e2e:
	cd $(BACKEND_DIR) && npm run test:e2e

clean:
	rm -rf $(BACKEND_DIR)/dist $(BACKEND_DIR)/tsconfig.build.tsbuildinfo
	rm -rf $(CLIENT_DIR)/.next $(INTERNAL_DIR)/.next

fclean: clean
	cd $(BACKEND_DIR) && docker compose down -v
	rm -rf $(BACKEND_DIR)/node_modules $(BACKEND_DIR)/src/generated/prisma
	rm -rf $(CLIENT_DIR)/node_modules $(INTERNAL_DIR)/node_modules

re: fclean all

help:
	@echo "Available targets:"
	@echo "  make                 Install all dependencies, start containers, and run migrations"
	@echo "  make install         Install npm dependencies (backend, portal_client, portal_internal) & generate Prisma client"
	@echo "  make up              Start PostgreSQL & Adminer Docker containers"
	@echo "  make down            Stop Docker containers"
	@echo "  make restart         Restart Docker containers"
	@echo "  make migrate         Apply Prisma migrations"
	@echo "  make prisma-generate Regenerate Prisma client"
	@echo "  make dev             Start backend in watch mode"
	@echo "  make build           Build backend, portal_client, and portal_internal"
	@echo "  make lint            Lint backend, portal_client, and portal_internal"
	@echo "  make test            Run backend unit tests"
	@echo "  make test-e2e        Run backend e2e tests"
	@echo "  make clean           Remove build artifacts"
	@echo "  make fclean          Stop containers with volumes and remove node_modules/build artifacts"
	@echo "  make re              Full clean and setup"
