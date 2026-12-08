package cmd

import (
	"encoding/base64"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/config"
	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/shell"
)

type TLSUp struct{}

func (TLSUp) Name() string            { return "tls-up" }
func (TLSUp) Summary() string         { return "Install cert-manager + local CA and issue Ingress TLS cert" }
func (TLSUp) Aliases() []string       { return []string{"ingress-tls"} }

func (TLSUp) Run(cfg config.Config) error {
	return bootstrapTLS(shell.Runner{Dir: cfg.Root}, cfg)
}

func bootstrapTLS(sh shell.Runner, cfg config.Config) error {
	cmURL := fmt.Sprintf(
		"https://github.com/cert-manager/cert-manager/releases/download/%s/cert-manager.yaml",
		cfg.CertManagerVersion,
	)

	sh.Step(fmt.Sprintf("Ensuring cert-manager %s is installed...", cfg.CertManagerVersion))
	if err := sh.Quiet("kubectl", "get", "crd", "certificates.cert-manager.io"); err != nil {
		if err := sh.Kubectl("apply", "-f", cmURL); err != nil {
			return err
		}
	}
	if err := sh.Kubectl("-n", "cert-manager", "wait", "--for=condition=Available", "deployment", "--all", "--timeout=180s"); err != nil {
		return err
	}

	sh.Step("Bootstrapping local CA (self-signed → CA Certificate → CA ClusterIssuer)...")
	cmDir := filepath.Join(cfg.Root, "infra", "k8s", "cert-manager")
	for _, name := range []string{"selfsigned-clusterissuer.yaml", "ca-certificate.yaml"} {
		if err := sh.Kubectl("apply", "-f", filepath.Join(cmDir, name)); err != nil {
			return err
		}
	}
	if err := sh.Kubectl("-n", "cert-manager", "wait", "--for=condition=Ready", "certificate/nafs-local-ca", "--timeout=120s"); err != nil {
		return err
	}
	if err := sh.Kubectl("apply", "-f", filepath.Join(cmDir, "ca-clusterissuer.yaml")); err != nil {
		return err
	}

	sh.Step(fmt.Sprintf("Ensuring namespace %s exists...", cfg.Namespace))
	if err := sh.Kubectl("apply", "-f", filepath.Join(cfg.Root, "infra", "k8s", "apps", "base", "namespace.yaml")); err != nil {
		return err
	}

	if err := removeUnmanagedTLSSecret(sh, cfg); err != nil {
		return err
	}

	overlay := cfg.AppsOverlay()
	sh.Step("Requesting Ingress certificate from " + overlay)
	kustomized, err := sh.KubectlOutput("kustomize", overlay)
	if err != nil {
		return fmt.Errorf("kustomize %s: %w", overlay, err)
	}
	certYAML, err := extractYAMLKind(kustomized, "Certificate")
	if err != nil {
		return err
	}
	if err := sh.ApplyYAML(certYAML); err != nil {
		return err
	}
	if err := sh.Kubectl("-n", cfg.Namespace, "wait", "--for=condition=Ready",
		"certificate/"+cfg.TLSSecret, "--timeout=120s"); err != nil {
		return err
	}

	sh.Step(fmt.Sprintf("Exporting CA to %s/ca.crt (optional browser trust)...", cfg.CertDir))
	if err := os.MkdirAll(cfg.CertDir, 0o755); err != nil {
		return err
	}
	b64, err := sh.KubectlOutput("-n", "cert-manager", "get", "secret", "nafs-local-ca",
		"-o", "jsonpath={.data.ca\\.crt}")
	if err != nil {
		return err
	}
	raw, err := base64.StdEncoding.DecodeString(strings.TrimSpace(b64))
	if err != nil {
		return fmt.Errorf("decode ca.crt: %w", err)
	}
	if err := os.WriteFile(filepath.Join(cfg.CertDir, "ca.crt"), raw, 0o644); err != nil {
		return err
	}

	sh.Step("Done.")
	_ = sh.Kubectl("-n", cfg.Namespace, "get", "certificate", cfg.TLSSecret)
	_ = sh.Kubectl("-n", cfg.Namespace, "get", "secret", cfg.TLSSecret)
	return nil
}

func removeUnmanagedTLSSecret(sh shell.Runner, cfg config.Config) error {
	if err := sh.Quiet("kubectl", "-n", cfg.Namespace, "get", "secret", cfg.TLSSecret); err != nil {
		return nil
	}
	issuer, _ := sh.KubectlOutput("-n", cfg.Namespace, "get", "secret", cfg.TLSSecret,
		"-o", "jsonpath={.metadata.annotations.cert-manager\\.io/issuer-name}")
	if strings.TrimSpace(issuer) != "" {
		return nil
	}
	sh.Step(fmt.Sprintf("Removing unmanaged Secret/%s so cert-manager can issue it...", cfg.TLSSecret))
	return sh.Kubectl("-n", cfg.Namespace, "delete", "secret", cfg.TLSSecret)
}
