CLUSTER_NAME ?= nafs
K3D_CONFIG ?= infra/k8s/cluster/k3d-config.yaml
NAMESPACE ?= nafs-apps
OVERLAY ?= local
SKIP_IMAGES ?= 0

COMPOSER := bin/composer
COMPOSER_SRC := $(shell find tools/composer -type f \( -name '*.go' -o -name 'go.mod' \))

BACKEND_DIR := backend
FRONTEND_DIR := frontend
PRISMA_CONFIG := prisma7.config.ts

export npm_config_cache := /tmp/npm-cache-$(shell id -u)

.PHONY: cluster-up tls-up images apps-up seed status down down-wipe up kustomize-check composer \
	dev-setup dev-install dev-install-backend dev-install-frontend dev-up dev-down dev-restart \
	dev-wait-db dev-generate dev-migrate dev-backend dev-build dev-lint dev-test dev-test-e2e \
	dev-clean dev-fclean help

up: apps-up

cluster-up: $(COMPOSER)
	$(COMPOSER) cluster-up -cluster $(CLUSTER_NAME) -k3d-config $(K3D_CONFIG)

tls-up: $(COMPOSER)
	$(COMPOSER) tls-up -overlay $(OVERLAY) -namespace $(NAMESPACE)

images: $(COMPOSER)
	$(COMPOSER) images -namespace $(NAMESPACE) -cluster $(CLUSTER_NAME)

$(COMPOSER): $(COMPOSER_SRC)
	mkdir -p bin
	go build -C tools/composer -o $(CURDIR)/$(COMPOSER) .

composer: $(COMPOSER)

apps-up: $(COMPOSER)
	$(COMPOSER) apps-up \
		-overlay $(OVERLAY) \
		-namespace $(NAMESPACE) \
		-cluster $(CLUSTER_NAME) \
		-k3d-config $(K3D_CONFIG) \
		$(if $(filter 1,$(SKIP_IMAGES)),-skip-images,)

seed: $(COMPOSER)
	$(COMPOSER) seed -namespace $(NAMESPACE)

status: $(COMPOSER)
	$(COMPOSER) status -namespace $(NAMESPACE)

down: $(COMPOSER)
	$(COMPOSER) down -overlay $(OVERLAY) -namespace $(NAMESPACE)

down-wipe: $(COMPOSER)
	$(COMPOSER) down -overlay $(OVERLAY) -namespace $(NAMESPACE) -cluster $(CLUSTER_NAME) -wipe

kustomize-check: $(COMPOSER)
	$(COMPOSER) kustomize-check

dev-setup: dev-install dev-up dev-wait-db dev-migrate

dev-install: dev-install-backend dev-install-frontend

dev-install-backend:
	cd $(BACKEND_DIR) && npm ci && npx prisma generate --config $(PRISMA_CONFIG)

dev-install-frontend:
	cd $(FRONTEND_DIR) && npm ci

dev-up:
	@if [ ! -f $(BACKEND_DIR)/.env ]; then \
		echo "Error: $(BACKEND_DIR)/.env not found. Copy $(BACKEND_DIR)/.env.example to $(BACKEND_DIR)/.env and configure it first."; \
		exit 1; \
	fi
	cd $(BACKEND_DIR) && docker compose up -d

dev-down:
	cd $(BACKEND_DIR) && docker compose down

dev-restart: dev-down dev-up

dev-wait-db:
	@echo "Waiting for PostgreSQL to be ready..."
	@cd $(BACKEND_DIR) || exit 1; \
	i=0; until docker compose exec -T db pg_isready >/dev/null 2>&1; do \
		i=$$((i + 1)); \
		if [ $$i -ge 30 ]; then \
			echo "Error: PostgreSQL did not become ready in time."; \
			exit 1; \
		fi; \
		sleep 1; \
	done
	@echo "PostgreSQL is ready."

dev-generate:
	cd $(BACKEND_DIR) && npx prisma generate --config $(PRISMA_CONFIG)

dev-migrate:
	cd $(BACKEND_DIR) && npx prisma migrate dev --config $(PRISMA_CONFIG)

dev-backend:
	cd $(BACKEND_DIR) && npm run start:dev

dev-build:
	cd $(BACKEND_DIR) && npm run build
	cd $(FRONTEND_DIR) && npm run build

dev-lint:
	cd $(BACKEND_DIR) && npm run lint
	cd $(FRONTEND_DIR) && npm run lint

dev-test:
	cd $(BACKEND_DIR) && npm test

dev-test-e2e:
	cd $(BACKEND_DIR) && npm run test:e2e

dev-clean:
	rm -rf $(BACKEND_DIR)/dist $(BACKEND_DIR)/tsconfig.build.tsbuildinfo
	rm -rf $(FRONTEND_DIR)/.turbo $(FRONTEND_DIR)/apps/web/.next $(FRONTEND_DIR)/apps/internal/.next

dev-fclean: dev-clean
	cd $(BACKEND_DIR) && docker compose down -v
	rm -rf $(BACKEND_DIR)/node_modules $(BACKEND_DIR)/src/generated/prisma
	rm -rf $(FRONTEND_DIR)/node_modules

help:
	@echo "Local Docker / npm development targets:"
	@echo "  make dev-setup       Install deps, start Postgres/Adminer containers, and run migrations"
	@echo "  make dev-install     Install backend & frontend npm dependencies and generate Prisma client"
	@echo "  make dev-up          Start PostgreSQL & Adminer Docker containers"
	@echo "  make dev-down        Stop Docker containers"
	@echo "  make dev-migrate     Apply Prisma migrations"
	@echo "  make dev-backend     Start backend in watch mode"
	@echo "  make dev-build       Build backend and frontend"
	@echo "  make dev-lint        Lint backend and frontend"
	@echo "  make dev-test        Run backend unit tests"
	@echo "  make dev-test-e2e    Run backend e2e tests"
	@echo "  make dev-fclean      Stop containers with volumes and remove node_modules/build artifacts"
	@echo ""
	@echo "k3d / Kubernetes targets:"
	@echo "  make cluster-up / tls-up / images / up / seed / status / down / down-wipe / kustomize-check"
