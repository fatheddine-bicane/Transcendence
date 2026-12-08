package cmd

import (
	"fmt"
	"strings"
)

func extractYAMLKind(multiDoc, kind string) (string, error) {
	want := "kind: " + kind
	for _, doc := range splitYAMLDocuments(multiDoc) {
		for _, line := range strings.Split(doc, "\n") {
			if strings.TrimSpace(line) == want {
				return strings.TrimSpace(doc) + "\n", nil
			}
		}
	}
	return "", fmt.Errorf("no %s manifest found in kustomize output", kind)
}

func splitYAMLDocuments(multi string) []string {
	parts := strings.Split(multi, "\n---")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		p = strings.TrimSpace(p)
		if p == "" || p == "---" {
			continue
		}
		out = append(out, p)
	}
	return out
}
