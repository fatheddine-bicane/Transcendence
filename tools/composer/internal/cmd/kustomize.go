package cmd

import (
	"fmt"
	"path/filepath"

	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/config"
	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/shell"
)

var defaultOverlays = []string{"local", "staging", "prod"}

type KustomizeCheck struct{}

func (KustomizeCheck) Name() string      { return "kustomize-check" }
func (KustomizeCheck) Summary() string   { return "Render local/staging/prod overlays (no apply)" }
func (KustomizeCheck) Aliases() []string { return nil }

func (KustomizeCheck) Run(cfg config.Config) error {
	sh := shell.Runner{Dir: cfg.Root}
	for _, overlay := range defaultOverlays {
		path := filepath.Join(cfg.Root, "infra", "k8s", "apps", "overlays", overlay)
		fmt.Printf("== %s ==\n", overlay)
		if _, err := sh.KubectlOutput("kustomize", path); err != nil {
			return fmt.Errorf("overlay %s: %w", overlay, err)
		}
		fmt.Println("OK")
	}
	return nil
}
