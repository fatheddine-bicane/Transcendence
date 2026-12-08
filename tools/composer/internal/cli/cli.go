package cli

import (
	"flag"
	"fmt"
	"io"
	"os"
	"slices"
	"strings"

	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/config"
)

// Command is one composer subcommand.
type Command interface {
	Name() string
	Summary() string
	Aliases() []string
	Run(cfg config.Config) error
}

// Run parses args, loads config, and dispatches to a registered command.
func Run(args []string, commands []Command) error {
	if len(args) == 0 {
		printUsage(os.Stderr, commands)
		return fmt.Errorf("missing command")
	}

	name := args[0]
	if name == "help" || name == "-h" || name == "--help" {
		printUsage(os.Stderr, commands)
		return nil
	}

	cmd, ok := lookup(commands, name)
	if !ok {
		printUsage(os.Stderr, commands)
		return fmt.Errorf("unknown command %q", name)
	}

	fs := flag.NewFlagSet(cmd.Name(), flag.ContinueOnError)
	fs.SetOutput(os.Stderr)

	var cfg config.Config
	cfg.BindFlags(fs)
	if err := fs.Parse(args[1:]); err != nil {
		return err
	}
	if err := cfg.Resolve(); err != nil {
		return err
	}
	return cmd.Run(cfg)
}

func lookup(commands []Command, name string) (Command, bool) {
	for _, c := range commands {
		if c.Name() == name {
			return c, true
		}
		if slices.Contains(c.Aliases(), name) {
			return c, true
		}
	}
	return nil, false
}

func printUsage(w io.Writer, commands []Command) {
	var b strings.Builder
	b.WriteString(`composer — local/staging k8s bootstrap CLI

Usage:
  bin/composer <command> [flags]
  make <target>

Commands:
`)
	for _, c := range commands {
		name := c.Name()
		if als := c.Aliases(); len(als) > 0 {
			name = name + "|" + strings.Join(als, "|")
		}
		fmt.Fprintf(&b, "  %-22s %s\n", name, c.Summary())
	}
	b.WriteString(`
Flags:
  -overlay -namespace -cluster -k3d-config
  -cert-manager-version -tls-secret -cert-dir
  -skip-images -wipe -seed-port

Examples:
  make apps-up SKIP_IMAGES=1
  make seed
  ./bin/composer tls-up
`)
	fmt.Fprint(w, b.String())
}
