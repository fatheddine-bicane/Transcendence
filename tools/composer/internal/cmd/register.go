package cmd

import "github.com/fatheddine-bicane/Transcendence/tools/composer/internal/cli"

// All returns the ordered command list. Add new commands here.
func All() []cli.Command {
	return []cli.Command{
		ClusterUp{},
		TLSUp{},
		Images{},
		AppsUp{},
		Down{},
		Seed{},
		SeedAdmin{},
		Status{},
		KustomizeCheck{},
	}
}
