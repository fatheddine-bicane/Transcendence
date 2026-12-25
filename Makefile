CLUSTER_NAME ?= nafs
K3D_CONFIG ?= infra/k8s/cluster/k3d-config.yaml
NAMESPACE ?= nafs-apps
OVERLAY ?= local
SKIP_IMAGES ?= 0

COMPOSER := bin/composer
COMPOSER_SRC := $(shell find tools/composer -type f \( -name '*.go' -o -name 'go.mod' \))

.PHONY: cluster-up tls-up images apps-up seed seed-admin status down down-wipe up kustomize-check composer compose-up compose-down compose-down-wipe

up: compose-up

compose-up:
	@[ -f .env ] || cp .env.example .env
	docker compose up --build

compose-down:
	docker compose down

compose-down-wipe:
	docker compose down -v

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

seed-admin: $(COMPOSER)
	$(COMPOSER) seed-admin -overlay $(OVERLAY) -namespace $(NAMESPACE)

status: $(COMPOSER)
	$(COMPOSER) status -namespace $(NAMESPACE)

down: $(COMPOSER)
	$(COMPOSER) down -overlay $(OVERLAY) -namespace $(NAMESPACE)

down-wipe: $(COMPOSER)
	$(COMPOSER) down -overlay $(OVERLAY) -namespace $(NAMESPACE) -cluster $(CLUSTER_NAME) -wipe

kustomize-check: $(COMPOSER)
	$(COMPOSER) kustomize-check
