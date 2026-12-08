package cmd

import (
	"encoding/json"
	"fmt"

	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/config"
	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/shell"
)

type ClusterUp struct{}

func (ClusterUp) Name() string      { return "cluster-up" }
func (ClusterUp) Summary() string   { return "Create the k3d cluster if missing, or start it if stopped" }
func (ClusterUp) Aliases() []string { return nil }

func (ClusterUp) Run(cfg config.Config) error {
	sh := shell.Runner{Dir: cfg.Root}
	sh.Step(fmt.Sprintf("Ensuring k3d cluster %q...", cfg.Cluster))
	return ensureCluster(sh, cfg)
}

type k3dCluster struct {
	Name           string `json:"name"`
	ServersRunning int    `json:"serversRunning"`
	ServersCount   int    `json:"serversCount"`
}

func ensureCluster(sh shell.Runner, cfg config.Config) error {
	out, err := sh.Output("k3d", "cluster", "list", "-o", "json")
	if err != nil {
		// No clusters / docker down → try create
		return createCluster(sh, cfg)
	}

	var clusters []k3dCluster
	if err := json.Unmarshal([]byte(out), &clusters); err != nil {
		return fmt.Errorf("parse k3d cluster list: %w", err)
	}

	for _, c := range clusters {
		if c.Name != cfg.Cluster {
			continue
		}
		if c.ServersRunning > 0 {
			fmt.Println("Cluster already running")
			return nil
		}
		sh.Step(fmt.Sprintf("Starting stopped cluster %q...", cfg.Cluster))
		return sh.Run("k3d", "cluster", "start", cfg.Cluster)
	}

	return createCluster(sh, cfg)
}

// createCluster disables k3d's resolv.conf rewrite so the node keeps Docker's
// embedded DNS (127.0.0.11). Without that, Hub pulls (pause, initContainer
// images, cert-manager, …) often fail with lookup registry-1.docker.io.
func createCluster(sh shell.Runner, cfg config.Config) error {
	return sh.RunEnv([]string{"K3D_FIX_DNS=0"}, "k3d", "cluster", "create", "--config", cfg.K3dConfig)
}
