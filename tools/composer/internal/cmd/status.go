package cmd

import (
	"fmt"

	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/config"
	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/shell"
)

type Status struct{}

func (Status) Name() string      { return "status" }
func (Status) Summary() string   { return "Show pods/services/ingress and print HTTPS smoke curls" }
func (Status) Aliases() []string { return nil }

func (Status) Run(cfg config.Config) error {
	sh := shell.Runner{Dir: cfg.Root}
	if err := sh.Kubectl("-n", cfg.Namespace, "get", "pods,svc,ingress,certificate,job,sts"); err != nil {
		return err
	}
	fmt.Println()
	fmt.Println("HTTPS smoke:")
	fmt.Println("  curl -kI https://api.localhost:8443/health")
	fmt.Println("  curl -kI https://app.localhost:8443/api/health")
	fmt.Println("  curl -kI https://internal.localhost:8443/api/health")
	return nil
}
