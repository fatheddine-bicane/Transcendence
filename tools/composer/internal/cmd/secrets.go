package cmd

import (
	"bufio"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/config"
	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/shell"
)

type appSecrets struct {
	PostgresHost       string
	PostgresUser       string
	PostgresPassword   string
	PostgresDB         string
	DatabaseURL        string
	JWTSecretKey       string
	CORSOrigins        string
	MaxPoolConnections string
	MinPoolConnections string
}

func resolveSecrets(cfg config.Config) (appSecrets, error) {
	if err := ensureBackendEnv(cfg.Root); err != nil {
		return appSecrets{}, err
	}
	env, err := loadDotEnv(filepath.Join(cfg.Root, "backend", ".env"))
	if err != nil {
		return appSecrets{}, err
	}

	s := appSecrets{
		PostgresHost:       "postgres", // in-cluster Service (local overlay only)
		PostgresUser:       pick(env["POSTGRES_USER"], "user_name", "nafs"),
		PostgresPassword:   pick(env["POSTGRES_PASSWORD"], "user_password", "nafs"),
		PostgresDB:         pick(env["POSTGRES_DB"], "database_name", "nafs"),
		JWTSecretKey:       pick(env["JWT_SECRET_KEY"], "JWT secret key", "dev-only-change-me"),
		MaxPoolConnections: pick(env["MAX_POOL_CONNECTIONS"], "number of concurrent connections", "10"),
		MinPoolConnections: pick(env["MIN_POOL_CONNECTIONS"], "number of idle connections", "2"),
		CORSOrigins:        env["CORS_ORIGINS"],
	}
	s.DatabaseURL = fmt.Sprintf(
		"postgresql://%s:%s@%s.%s.svc.cluster.local:5432/%s",
		s.PostgresUser, s.PostgresPassword, s.PostgresHost, cfg.Namespace, s.PostgresDB,
	)
	if cfg.IsLocal() {
		s.CORSOrigins = pick(s.CORSOrigins, "http://localhost:3001,http://localhost:3002",
			"https://app.localhost:8443,https://internal.localhost:8443")
	}
	if s.CORSOrigins == "" {
		s.CORSOrigins = "https://app.localhost:8443,https://internal.localhost:8443"
	}
	return s, nil
}

func applyDBSecret(sh shell.Runner, cfg config.Config, s appSecrets) error {
	sh.Step(fmt.Sprintf("Creating/updating Secret/%s/nafs-apps-db...", cfg.Namespace))

	nsYAML, err := sh.KubectlOutput("create", "namespace", cfg.Namespace, "--dry-run=client", "-o", "yaml")
	if err != nil {
		return err
	}
	if err := sh.ApplyYAML(nsYAML); err != nil {
		return err
	}

	secretYAML, err := sh.KubectlOutput(
		"-n", cfg.Namespace, "create", "secret", "generic", "nafs-apps-db",
		"--from-literal=POSTGRES_HOST="+s.PostgresHost,
		"--from-literal=POSTGRES_USER="+s.PostgresUser,
		"--from-literal=POSTGRES_PASSWORD="+s.PostgresPassword,
		"--from-literal=POSTGRES_DB="+s.PostgresDB,
		"--from-literal=DATABASE_URL="+s.DatabaseURL,
		"--from-literal=JWT_SECRET_KEY="+s.JWTSecretKey,
		"--from-literal=CORS_ORIGINS="+s.CORSOrigins,
		"--from-literal=MAX_POOL_CONNECTIONS="+s.MaxPoolConnections,
		"--from-literal=MIN_POOL_CONNECTIONS="+s.MinPoolConnections,
		"--dry-run=client", "-o", "yaml",
	)
	if err != nil {
		return err
	}
	return sh.ApplyYAML(secretYAML)
}

func ensureBackendEnv(root string) error {
	envPath := filepath.Join(root, "backend", ".env")
	example := filepath.Join(root, "backend", ".env.example")
	if _, err := os.Stat(envPath); err == nil {
		return nil
	}
	in, err := os.ReadFile(example)
	if err != nil {
		return fmt.Errorf("read %s: %w", example, err)
	}
	if err := os.WriteFile(envPath, in, 0o600); err != nil {
		return err
	}
	fmt.Println("Copied backend/.env.example -> backend/.env")
	return nil
}

func loadDotEnv(path string) (map[string]string, error) {
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()

	out := map[string]string{}
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		line := strings.TrimSpace(sc.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		key, val, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		key = strings.TrimSpace(key)
		val = strings.TrimSpace(val)
		if len(val) >= 2 {
			if (val[0] == '"' && val[len(val)-1] == '"') || (val[0] == '\'' && val[len(val)-1] == '\'') {
				val = val[1 : len(val)-1]
			}
		}
		out[key] = val
	}
	return out, sc.Err()
}

func pick(value, placeholder, fallback string) string {
	if value == "" || value == placeholder {
		return fallback
	}
	return value
}
