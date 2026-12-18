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

// Sensitive credentials live in Secret/nafs-apps-db.
type appSecrets struct {
	PostgresHost       string
	PostgresUser       string
	PostgresPassword   string
	PostgresDB         string
	DatabaseURL        string
	JWTSecretKey       string
	AWSAccessKeyID     string
	AWSSecretAccessKey string
}

// Non-secret runtime settings live in ConfigMap/nafs-apps-config.
type appConfig struct {
	CORSOrigins         string
	MaxPoolConnections  string
	MinPoolConnections  string
	PostgresPort        string
	AWSBucketName       string
	AWSS3Region         string
	AWSS3Endpoint       string
	AWSS3PublicEndpoint string
	SMTPHost            string
	SMTPPort            string
	MailFrom            string
	InternalAppURL      string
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
		AWSAccessKeyID:     pick(env["AWS_ACCESS_KEY_ID"], "", "transcendence-local"),
		AWSSecretAccessKey: pick(env["AWS_SECRET_ACCESS_KEY"], "", "transcendence-local-secret"),
	}
	s.DatabaseURL = fmt.Sprintf(
		"postgresql://%s:%s@%s.%s.svc.cluster.local:5432/%s",
		s.PostgresUser, s.PostgresPassword, s.PostgresHost, cfg.Namespace, s.PostgresDB,
	)
	return s, nil
}

func resolveAppConfig(cfg config.Config) (appConfig, error) {
	if err := ensureBackendEnv(cfg.Root); err != nil {
		return appConfig{}, err
	}
	env, err := loadDotEnv(filepath.Join(cfg.Root, "backend", ".env"))
	if err != nil {
		return appConfig{}, err
	}

	c := appConfig{
		MaxPoolConnections:  pick(env["MAX_POOL_CONNECTIONS"], "number of concurrent connections", "10"),
		MinPoolConnections:  pick(env["MIN_POOL_CONNECTIONS"], "number of idle connections", "2"),
		PostgresPort:        pick(env["POSTGRES_PORT"], "", "5432"),
		CORSOrigins:         env["CORS_ORIGINS"],
		AWSBucketName:       pick(env["AWS_BUCKET_NAME"], "", "transcendence-documents"),
		AWSS3Region:         pick(env["AWS_S3_REGION"], "", "us-east-1"),
		AWSS3Endpoint:       env["AWS_S3_ENDPOINT"],
		AWSS3PublicEndpoint: env["AWS_S3_PUBLIC_ENDPOINT"],
		SMTPHost:            pick(env["SMTP_HOST"], "", "mailpit"),
		SMTPPort:            pick(env["SMTP_PORT"], "", "1025"),
		MailFrom:            pick(env["MAIL_FROM"], "", "noreply@nafscare.casa"),
		InternalAppURL:      pick(env["INTERNAL_APP_URL"], "", "https://internal.localhost:8443"),
	}
	if cfg.IsLocal() {
		c.CORSOrigins = pick(c.CORSOrigins, "http://localhost:3001,http://localhost:3002",
			"https://app.localhost:8443,https://internal.localhost:8443")
		if c.AWSS3Endpoint == "" {
			c.AWSS3Endpoint = "http://s3:8333"
		}
		if c.AWSS3PublicEndpoint == "" {
			c.AWSS3PublicEndpoint = "http://localhost:8333"
		}
	}
	if c.CORSOrigins == "" {
		c.CORSOrigins = "https://app.localhost:8443,https://internal.localhost:8443"
	}
	return c, nil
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
		"--from-literal=AWS_ACCESS_KEY_ID="+s.AWSAccessKeyID,
		"--from-literal=AWS_SECRET_ACCESS_KEY="+s.AWSSecretAccessKey,
		"--dry-run=client", "-o", "yaml",
	)
	if err != nil {
		return err
	}
	return sh.ApplyYAML(secretYAML)
}

func applyAppConfig(sh shell.Runner, cfg config.Config, c appConfig) error {
	sh.Step(fmt.Sprintf("Creating/updating ConfigMap/%s/nafs-apps-config...", cfg.Namespace))

	cmYAML, err := sh.KubectlOutput(
		"-n", cfg.Namespace, "create", "configmap", "nafs-apps-config",
		"--from-literal=CORS_ORIGINS="+c.CORSOrigins,
		"--from-literal=MAX_POOL_CONNECTIONS="+c.MaxPoolConnections,
		"--from-literal=MIN_POOL_CONNECTIONS="+c.MinPoolConnections,
		"--from-literal=POSTGRES_PORT="+c.PostgresPort,
		"--from-literal=AWS_BUCKET_NAME="+c.AWSBucketName,
		"--from-literal=AWS_S3_REGION="+c.AWSS3Region,
		"--from-literal=AWS_S3_ENDPOINT="+c.AWSS3Endpoint,
		"--from-literal=AWS_S3_PUBLIC_ENDPOINT="+c.AWSS3PublicEndpoint,
		"--from-literal=SMTP_HOST="+c.SMTPHost,
		"--from-literal=SMTP_PORT="+c.SMTPPort,
		"--from-literal=MAIL_FROM="+c.MailFrom,
		"--from-literal=INTERNAL_APP_URL="+c.InternalAppURL,
		"--dry-run=client", "-o", "yaml",
	)
	if err != nil {
		return err
	}
	return sh.ApplyYAML(cmYAML)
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
