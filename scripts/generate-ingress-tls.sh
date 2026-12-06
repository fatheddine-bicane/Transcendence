#!/usr/bin/env bash
set -euo pipefail

# Install cert-manager (if needed) and issue Secret/nafs-ingress-tls via Certificate.
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NS="${K8S_NAMESPACE:-nafs-apps}"
SECRET_NAME="${INGRESS_TLS_SECRET:-nafs-ingress-tls}"
CERT_MANAGER_VERSION="${CERT_MANAGER_VERSION:-v1.21.3}"
CERT_DIR="${CERT_DIR:-${ROOT_DIR}/infra/k8s/certs}"
APPS_OVERLAY="${APPS_OVERLAY:-${ROOT_DIR}/infra/k8s/apps/overlays/local}"

echo "==> Ensuring cert-manager ${CERT_MANAGER_VERSION} is installed..."
if ! kubectl get crd certificates.cert-manager.io >/dev/null 2>&1; then
  kubectl apply -f "https://github.com/cert-manager/cert-manager/releases/download/${CERT_MANAGER_VERSION}/cert-manager.yaml"
fi
kubectl -n cert-manager wait --for=condition=Available deployment --all --timeout=180s

echo "==> Bootstrapping local CA (self-signed → CA Certificate → CA ClusterIssuer)..."
kubectl apply -f "${ROOT_DIR}/infra/k8s/cert-manager/selfsigned-clusterissuer.yaml"
kubectl apply -f "${ROOT_DIR}/infra/k8s/cert-manager/ca-certificate.yaml"
kubectl -n cert-manager wait --for=condition=Ready certificate/nafs-local-ca --timeout=120s
kubectl apply -f "${ROOT_DIR}/infra/k8s/cert-manager/ca-clusterissuer.yaml"

echo "==> Ensuring namespace ${NS} exists..."
kubectl apply -f "${ROOT_DIR}/infra/k8s/apps/base/namespace.yaml"

# Replace unmanaged TLS secret (e.g. previous openssl script) so cert-manager can own it.
if kubectl -n "${NS}" get secret "${SECRET_NAME}" >/dev/null 2>&1; then
  issuer="$(kubectl -n "${NS}" get secret "${SECRET_NAME}" -o jsonpath='{.metadata.annotations.cert-manager\.io/issuer-name}' 2>/dev/null || true)"
  if [[ -z "${issuer}" ]]; then
    echo "==> Removing unmanaged Secret/${SECRET_NAME} so cert-manager can issue it..."
    kubectl -n "${NS}" delete secret "${SECRET_NAME}"
  fi
fi

echo "==> Requesting Ingress certificate from ${APPS_OVERLAY}..."
# Apply only the Certificate from the overlay (not Postgres / migrate Job).
kubectl kustomize "${APPS_OVERLAY}" | python3 -c '
import sys, yaml
for doc in yaml.safe_load_all(sys.stdin):
    if doc and doc.get("kind") == "Certificate":
        yaml.safe_dump(doc, sys.stdout, sort_keys=False)
        break
' | kubectl apply -f -
kubectl -n "${NS}" wait --for=condition=Ready "certificate/${SECRET_NAME}" --timeout=120s

echo "==> Exporting CA to ${CERT_DIR}/ca.crt (optional browser trust)..."
mkdir -p "${CERT_DIR}"
kubectl -n cert-manager get secret nafs-local-ca \
  -o jsonpath='{.data.ca\.crt}' | base64 -d > "${CERT_DIR}/ca.crt"

echo "==> Done."
kubectl -n "${NS}" get certificate "${SECRET_NAME}"
kubectl -n "${NS}" get secret "${SECRET_NAME}"
