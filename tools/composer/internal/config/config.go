package config

import (
	"flag"
	"fmt"
	"os"
	"path/filepath"
)

// Config holds shared CLI options for every composer command.
type Config struct {
	Root string

	Overlay    string
	Namespace  string
	Cluster    string
	K3dConfig  string
	SeedPort   string
	SkipImages bool
	Wipe       bool

	CertManagerVersion string
	TLSSecret          string
	CertDir            string
}

func (c *Config) AppsOverlay() string {
	return filepath.Join(c.Root, "infra", "k8s", "apps", "overlays", c.Overlay)
}

func (c *Config) IsLocal() bool {
	return c.Overlay == "local"
}

// BindFlags registers shared flags. Call Resolve after Parse.
func (c *Config) BindFlags(fs *flag.FlagSet) {
	fs.StringVar(&c.Overlay, "overlay", envOr("OVERLAY", "local"), "kustomize overlay (local|staging|prod)")
	fs.StringVar(&c.Namespace, "namespace", envOr("K8S_NAMESPACE", "nafs-apps"), "kubernetes namespace")
	fs.StringVar(&c.Cluster, "cluster", envOr("K3D_CLUSTER_NAME", "nafs"), "k3d cluster name")
	fs.StringVar(&c.K3dConfig, "k3d-config", envOr("K3D_CONFIG", "infra/k8s/cluster/k3d-config.yaml"), "path to k3d config")
	fs.StringVar(&c.CertManagerVersion, "cert-manager-version", envOr("CERT_MANAGER_VERSION", "v1.21.3"), "cert-manager release tag")
	fs.StringVar(&c.TLSSecret, "tls-secret", envOr("INGRESS_TLS_SECRET", "nafs-ingress-tls"), "ingress TLS secret / Certificate name")
	fs.StringVar(&c.CertDir, "cert-dir", envOr("CERT_DIR", ""), "directory to export ca.crt (default infra/k8s/certs)")
	fs.StringVar(&c.SeedPort, "seed-port", envOr("SEED_LOCAL_PORT", "15432"), "local port for postgres port-forward")
	fs.BoolVar(&c.SkipImages, "skip-images", envOr("SKIP_IMAGES", "0") == "1", "skip docker build/import on apps-up")
	fs.BoolVar(&c.Wipe, "wipe", envOr("WIPE_CLUSTER", "0") == "1", "also delete the k3d cluster (down only)")
}

// Resolve finds the repo root and absolutizes paths.
func (c *Config) Resolve() error {
	root, err := findRepoRoot()
	if err != nil {
		return err
	}
	c.Root = root

	if !filepath.IsAbs(c.K3dConfig) {
		c.K3dConfig = filepath.Join(root, c.K3dConfig)
	}
	if c.CertDir == "" {
		c.CertDir = filepath.Join(root, "infra", "k8s", "certs")
	} else if !filepath.IsAbs(c.CertDir) {
		c.CertDir = filepath.Join(root, c.CertDir)
	}
	return nil
}

func findRepoRoot() (string, error) {
	wd, err := os.Getwd()
	if err != nil {
		return "", err
	}
	dir := wd
	for {
		marker := filepath.Join(dir, "infra", "k8s", "cluster", "k3d-config.yaml")
		if st, err := os.Stat(marker); err == nil && !st.IsDir() {
			return dir, nil
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return "", fmt.Errorf("repo root not found from %s (expected infra/k8s/cluster/k3d-config.yaml)", wd)
		}
		dir = parent
	}
}

func envOr(key, fallback string) string {
	if v, ok := os.LookupEnv(key); ok && v != "" {
		return v
	}
	return fallback
}
