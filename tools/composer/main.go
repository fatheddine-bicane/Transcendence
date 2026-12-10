package main

import (
	"fmt"
	"os"

	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/cli"
	"github.com/fatheddine-bicane/Transcendence/tools/composer/internal/cmd"
)

func main() {
	if err := cli.Run(os.Args[1:], cmd.All()); err != nil {
		fmt.Fprintf(os.Stderr, "error: %v\n", err)
		os.Exit(1)
	}
}
