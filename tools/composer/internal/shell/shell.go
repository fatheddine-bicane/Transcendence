package shell

import (
	"fmt"
	"os"
	"os/exec"
	"strings"
)

// Runner executes host tools with a fixed working directory (usually the repo root).
type Runner struct {
	Dir string
}

func (r Runner) Step(msg string) {
	fmt.Printf("==> %s\n", msg)
}

func (r Runner) Run(name string, args ...string) error {
	return r.RunEnv(nil, name, args...)
}

// RunEnv runs a command with extra KEY=VALUE entries merged into the process env.
func (r Runner) RunEnv(extraEnv []string, name string, args ...string) error {
	cmd := exec.Command(name, args...)
	cmd.Dir = r.Dir
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	cmd.Env = append(os.Environ(), extraEnv...)
	fmt.Printf("→ %s %s\n", name, strings.Join(args, " "))
	return cmd.Run()
}

func (r Runner) Quiet(name string, args ...string) error {
	cmd := exec.Command(name, args...)
	cmd.Dir = r.Dir
	cmd.Env = os.Environ()
	return cmd.Run()
}

func (r Runner) Output(name string, args ...string) (string, error) {
	cmd := exec.Command(name, args...)
	cmd.Dir = r.Dir
	cmd.Env = os.Environ()
	out, err := cmd.Output()
	return string(out), err
}

func (r Runner) ApplyYAML(yaml string) error {
	cmd := exec.Command("kubectl", "apply", "-f", "-")
	cmd.Dir = r.Dir
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	cmd.Env = os.Environ()
	cmd.Stdin = strings.NewReader(yaml)
	fmt.Println("→ kubectl apply -f -")
	return cmd.Run()
}

func (r Runner) Kubectl(args ...string) error {
	return r.Run("kubectl", args...)
}

func (r Runner) KubectlOutput(args ...string) (string, error) {
	return r.Output("kubectl", args...)
}
