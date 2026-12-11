package cmd

import (
	"fmt"

	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/config"
	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/shell"
)

type Images struct{}

func (Images) Name() string      { return "images" }
func (Images) Summary() string   { return "Build local app images and import them into k3d" }
func (Images) Aliases() []string { return nil }

func (Images) Run(cfg config.Config) error {
	return buildAndImportImages(shell.Runner{Dir: cfg.Root}, cfg)
}

func buildAndImportImages(sh shell.Runner, cfg config.Config) error {
	sh.Step("Building local images...")
	apiURL := fmt.Sprintf("http://backend.%s.svc.cluster.local:3000", cfg.Namespace)
	builds := [][]string{
		{"build", "-f", "backend/Dockerfile", "-t", "nafs-backend:local", "backend/"},
		{"build", "-f", "backend/Dockerfile.migrate", "-t", "nafs-backend-migrate:local", "backend/"},
		{"build", "-f", "frontend/Dockerfile", "--build-arg", "APP_NAME=web", "--build-arg", "API_URL=" + apiURL, "-t", "nafs-web:local", "frontend/"},
		{"build", "-f", "frontend/Dockerfile", "--build-arg", "APP_NAME=internal", "--build-arg", "API_URL=" + apiURL, "-t", "nafs-internal:local", "frontend/"},
	}
	for _, args := range builds {
		if err := sh.Run("docker", args...); err != nil {
			return err
		}
	}

	sh.Step("Importing images into k3d...")
	return sh.Run("k3d", "image", "import",
		"nafs-backend:local",
		"nafs-backend-migrate:local",
		"nafs-web:local",
		"nafs-internal:local",
		"-c", cfg.Cluster,
	)
}
