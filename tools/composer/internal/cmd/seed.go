package cmd

import (
	"encoding/base64"
	"fmt"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"time"

	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/config"
	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/shell"
)

type Seed struct{}

func (Seed) Name() string { return "seed" }
func (Seed) Summary() string {
	return "Run prisma db seed (port-forward locally, or in-cluster pod on staging)"
}
func (Seed) Aliases() []string { return nil }

func (Seed) Run(cfg config.Config) error {
	if cfg.Overlay == "prod" {
		return fmt.Errorf("refusing to run demo seed against prod overlay")
	}

	sh := shell.Runner{Dir: cfg.Root}

	if !cfg.IsLocal() {
		sh.Step(fmt.Sprintf("Running prisma db seed in-cluster in namespace %s (%s)...", cfg.Namespace, cfg.Overlay))
		if err := runMigratePod(cfg, "seed", []string{"npx", "prisma", "db", "seed", "--config", "prisma7.config.ts"}, nil); err != nil {
			return err
		}
		sh.Step("Seed complete.")
		fmt.Println("Login users use password: Password123! (see backend/prisma/seed.ts)")
		return nil
	}

	sh.Step("Reading DB credentials from Secret/nafs-apps-db...")
	user, err := secretKey(sh, cfg.Namespace, "POSTGRES_USER")
	if err != nil {
		return err
	}
	pass, err := secretKey(sh, cfg.Namespace, "POSTGRES_PASSWORD")
	if err != nil {
		return err
	}
	db, err := secretKey(sh, cfg.Namespace, "POSTGRES_DB")
	if err != nil {
		return err
	}

	sh.Step(fmt.Sprintf("Port-forward svc/postgres -> 127.0.0.1:%s...", cfg.SeedPort))
	pf := exec.Command("kubectl", "-n", cfg.Namespace, "port-forward", "svc/postgres", cfg.SeedPort+":5432")
	pf.Dir = cfg.Root
	if err := pf.Start(); err != nil {
		return fmt.Errorf("port-forward: %w", err)
	}
	defer func() {
		_ = pf.Process.Kill()
		_, _ = pf.Process.Wait()
	}()

	if err := waitTCP("127.0.0.1", cfg.SeedPort, 15*time.Second); err != nil {
		return err
	}

	modules := filepath.Join(cfg.Root, "backend", "node_modules")
	if st, err := os.Stat(modules); err != nil || !st.IsDir() {
		return fmt.Errorf("backend/node_modules missing — run: (cd backend && npm ci)")
	}

	databaseURL := fmt.Sprintf("postgresql://%s:%s@127.0.0.1:%s/%s", user, pass, cfg.SeedPort, db)
	sh.Step("Running prisma db seed (host)...")
	backend := shell.Runner{Dir: filepath.Join(cfg.Root, "backend")}
	if err := backend.RunEnv([]string{"DATABASE_URL=" + databaseURL},
		"npx", "prisma", "db", "seed", "--config", "prisma7.config.ts"); err != nil {
		return err
	}

	sh.Step("Seed complete.")
	fmt.Println("Login users use password: Password123! (see backend/prisma/seed.ts)")
	return nil
}

func secretKey(sh shell.Runner, ns, key string) (string, error) {
	out, err := sh.KubectlOutput("-n", ns, "get", "secret", "nafs-apps-db",
		"-o", "jsonpath={.data."+key+"}")
	if err != nil {
		return "", fmt.Errorf("get secret key %s: %w", key, err)
	}
	raw, err := base64.StdEncoding.DecodeString(out)
	if err != nil {
		return "", fmt.Errorf("decode secret key %s: %w", key, err)
	}
	return string(raw), nil
}

func waitTCP(host, port string, timeout time.Duration) error {
	addr := net.JoinHostPort(host, port)
	deadline := time.Now().Add(timeout)
	for time.Now().Before(deadline) {
		conn, err := net.DialTimeout("tcp", addr, 300*time.Millisecond)
		if err == nil {
			_ = conn.Close()
			return nil
		}
		time.Sleep(300*time.Millisecond)
	}
	return fmt.Errorf("timed out waiting for %s", addr)
}
