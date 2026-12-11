package cmd

import (
	"fmt"
	"os"

	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/config"
	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/shell"
)

type Down struct{}

func (Down) Name() string      { return "down" }
func (Down) Summary() string   { return "Delete overlay resources (and PVCs for local); -wipe deletes cluster" }
func (Down) Aliases() []string { return nil }

func (Down) Run(cfg config.Config) error {
	sh := shell.Runner{Dir: cfg.Root}
	overlay := cfg.AppsOverlay()

	if st, err := os.Stat(overlay); err == nil && st.IsDir() {
		sh.Step("Deleting apps overlay: " + overlay)
		_ = sh.Kubectl("delete", "-k", overlay, "--ignore-not-found")
	}

	if cfg.IsLocal() {
		sh.Step(fmt.Sprintf("Deleting leftover PVCs in %s (if any)...", cfg.Namespace))
		_ = sh.Kubectl("-n", cfg.Namespace, "delete", "pvc", "--all", "--ignore-not-found")
	}

	if cfg.Wipe {
		sh.Step(fmt.Sprintf("Deleting k3d cluster %q...", cfg.Cluster))
		_ = sh.Run("k3d", "cluster", "delete", cfg.Cluster)
	}

	sh.Step("Down complete.")
	return nil
}
