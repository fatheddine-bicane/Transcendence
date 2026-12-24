package cmd

import (
	"fmt"
	"os"

	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/config"
	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/shell"
)

type AppsUp struct{}

func (AppsUp) Name() string      { return "apps-up" }
func (AppsUp) Summary() string   { return "Cluster + secret/TLS/images (local) + apply overlay + wait" }
func (AppsUp) Aliases() []string { return []string{"up"} }

func (AppsUp) Run(cfg config.Config) error {
	overlay := cfg.AppsOverlay()
	if st, err := os.Stat(overlay); err != nil || !st.IsDir() {
		return fmt.Errorf("unknown OVERLAY=%q (missing %s)", cfg.Overlay, overlay)
	}

	sh := shell.Runner{Dir: cfg.Root}

	sh.Step("Ensuring backend/.env exists...")
	secrets, err := resolveSecrets(cfg)
	if err != nil {
		return err
	}
	appCfg, err := resolveAppConfig(cfg)
	if err != nil {
		return err
	}

	sh.Step(fmt.Sprintf("Ensuring k3d cluster %q...", cfg.Cluster))
	if err := ensureCluster(sh, cfg); err != nil {
		return err
	}

	if cfg.IsLocal() {
		if err := applyDBSecret(sh, cfg, secrets); err != nil {
			return err
		}
		sh.Step("Bootstrapping Ingress TLS (cert-manager)...")
		if err := bootstrapTLS(sh, cfg); err != nil {
			return err
		}
		if cfg.SkipImages {
			sh.Step("skip-images — not building/importing images")
		} else if err := buildAndImportImages(sh, cfg); err != nil {
			return err
		}
	} else {
		sh.Step(fmt.Sprintf("OVERLAY=%s: skipping local secret/TLS/image bootstrap", cfg.Overlay))
		fmt.Println("    Ensure Secret/nafs-apps-db (incl. AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY) and registry pull access exist for this env.")
		fmt.Println("    ConfigMap/nafs-apps-config comes from the overlay (CORS/pool/port/S3/SMTP).")
	}

	sh.Step("Deleting previous migrate Job (if any) so it can re-run...")
	_ = sh.Kubectl("-n", cfg.Namespace, "delete", "job", "backend-migrate", "--ignore-not-found")

	sh.Step("Applying apps overlay: " + overlay)
	if err := sh.Kubectl("apply", "-k", overlay); err != nil {
		return err
	}

	// After overlay so .env-driven values win over base ConfigMap defaults (local).
	if cfg.IsLocal() {
		if err := applyAppConfig(sh, cfg, appCfg); err != nil {
			return err
		}
	}

	sh.Step("Waiting for workloads...")
	waits := [][]string{
		{"rollout", "status", "statefulset/postgres", "--timeout=180s"},
		{"wait", "--for=condition=complete", "job/backend-migrate", "--timeout=180s"},
		{"rollout", "status", "deployment/backend", "--timeout=180s"},
		{"rollout", "status", "deployment/web", "--timeout=180s"},
		{"rollout", "status", "deployment/internal", "--timeout=180s"},
	}
	for _, args := range waits {
		full := append([]string{"-n", cfg.Namespace}, args...)
		if err := sh.Kubectl(full...); err != nil {
			return err
		}
	}

	sh.Step("Done. Status:")
	_ = sh.Kubectl("-n", cfg.Namespace, "get", "pods,ingress,certificate,job")
	if cfg.IsLocal() {
		fmt.Println()
		fmt.Println("HTTPS smoke (run manually):")
		fmt.Println("  curl -kI https://api.localhost:8443/health")
		fmt.Println("  curl -kI https://app.localhost:8443/api/health")
		fmt.Println("  curl -kI https://internal.localhost:8443/api/health")
	}
	return nil
}
