package cmd

import (
	"fmt"
	"strings"

	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/config"
	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/shell"
)

type ClusterUp struct{}

func (ClusterUp) Name() string      { return "cluster-up" }
func (ClusterUp) Summary() string   { return "Create the k3d cluster if missing" }
func (ClusterUp) Aliases() []string { return nil }

func (ClusterUp) Run(cfg config.Config) error {
	sh := shell.Runner{Dir: cfg.Root}
	sh.Step(fmt.Sprintf("Ensuring k3d cluster %q...", cfg.Cluster))
	return ensureCluster(sh, cfg)
}

func ensureCluster(sh shell.Runner, cfg config.Config) error {
	out, err := sh.Output("k3d", "cluster", "list")
	if err == nil {
		for _, line := range strings.Split(out, "\n") {
			fields := strings.Fields(line)
			if len(fields) > 0 && fields[0] == cfg.Cluster {
				fmt.Println("Cluster already exists")
				return nil
			}
		}
	}
	return sh.Run("k3d", "cluster", "create", "--config", cfg.K3dConfig)
}
