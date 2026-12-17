#!/usr/bin/env bash
set -euo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
context="kind-${WORKSHOP_CLUSTER_NAME:-kube-ai-workshop}"
if [[ "$(kubectl config current-context)" != "$context" ]]; then
  printf 'Select the dedicated %s context first.\n' "$context" >&2
  exit 1
fi

workers=$(kubectl get nodes -l workshop.local/worker=true -o json | jq -ec '[.items[].metadata.name] | sort | select(length > 0)')
kubectl apply --server-side -k "$repo/labs/50-dra/driver"
kubectl rollout status -n dra-tutorial daemonset/dra-example-driver-kubeletplugin --timeout=180s

# The kubelet plugin can be running before every pool has published its inventory.
deadline=$((SECONDS + 90))
while true; do
  if kubectl get resourceslices --field-selector spec.driver=gpu.example.com -o json \
    | jq -e --argjson workers "$workers" \
      '([.items[] | select(.spec.devices | length > 0) | .spec.nodeName] | unique) == $workers' >/dev/null; then
    break
  fi
  if (( SECONDS >= deadline )); then
    printf 'Mock DRA driver did not publish devices for every workshop worker.\n' >&2
    kubectl get resourceslices --field-selector spec.driver=gpu.example.com
    exit 1
  fi
  sleep 2
done
kubectl get resourceslices --field-selector spec.driver=gpu.example.com
