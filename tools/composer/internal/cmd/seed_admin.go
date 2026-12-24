package cmd

import (
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"strings"

	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/config"
	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/shell"
)

type SeedAdmin struct{}

func (SeedAdmin) Name() string { return "seed-admin" }
func (SeedAdmin) Summary() string {
	return "Seed an admin user in-cluster using ADMIN_EMAIL/ADMIN_PASSWORD env vars"
}
func (SeedAdmin) Aliases() []string { return nil }

func (SeedAdmin) Run(cfg config.Config) error {
	email := strings.TrimSpace(os.Getenv("ADMIN_EMAIL"))
	password := os.Getenv("ADMIN_PASSWORD")
	if email == "" || password == "" {
		return fmt.Errorf("ADMIN_EMAIL and ADMIN_PASSWORD env vars are required")
	}
	firstName := strings.TrimSpace(os.Getenv("ADMIN_FIRST_NAME"))
	if firstName == "" {
		firstName = "Admin"
	}
	lastName := strings.TrimSpace(os.Getenv("ADMIN_LAST_NAME"))
	if lastName == "" {
		lastName = "User"
	}

	sh := shell.Runner{Dir: cfg.Root}
	sh.Step(fmt.Sprintf("Seeding admin user %s in namespace %s (%s)...", email, cfg.Namespace, cfg.Overlay))

	env := []map[string]any{
		{"name": "ADMIN_EMAIL", "value": email},
		{"name": "ADMIN_PASSWORD", "value": password},
		{"name": "ADMIN_FIRST_NAME", "value": firstName},
		{"name": "ADMIN_LAST_NAME", "value": lastName},
	}

	return runMigratePod(cfg, "seed-admin", []string{"npx", "tsx", "prisma/seed-admin.ts"}, env)
}

func runMigratePod(cfg config.Config, podName string, command []string, env []map[string]any) error {
	image := migrateImageForOverlay(cfg.Overlay)
	container := map[string]any{
		"name":    podName,
		"image":   image,
		"command": command,
		"envFrom": []map[string]any{
			{"secretRef": map[string]any{"name": "nafs-apps-db"}},
		},
	}
	if len(env) > 0 {
		container["env"] = env
	}
	if cfg.IsLocal() {
		container["imagePullPolicy"] = "Never"
	}

	overridesBytes, err := json.Marshal(map[string]any{
		"spec": map[string]any{
			"containers": []any{container},
		},
	})
	if err != nil {
		return fmt.Errorf("marshal overrides: %w", err)
	}

	// Run directly instead of sh.Kubectl so secrets in --overrides are not echoed to stdout.
	c := exec.Command("kubectl", "-n", cfg.Namespace, "run", podName,
		"--rm", "-i", "--restart=Never",
		"--image="+image,
		"--overrides="+string(overridesBytes),
	)
	c.Dir = cfg.Root
	c.Stdout = os.Stdout
	c.Stderr = os.Stderr
	c.Env = os.Environ()
	return c.Run()
}

func migrateImageForOverlay(overlay string) string {
	switch overlay {
	case "staging", "prod":
		return "ghcr.io/fatheddine-bicane/nafs-backend-migrate:" + overlay
	default:
		return "nafs-backend-migrate:local"
	}
}
