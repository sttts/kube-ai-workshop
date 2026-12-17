#!/usr/bin/env bash
set -euo pipefail

context="kind-${WORKSHOP_CLUSTER_NAME:-kube-ai-workshop}"
if [[ "$(kubectl config current-context)" != "$context" ]]; then
  printf 'Select the dedicated %s context first.\n' "$context" >&2
  exit 1
fi

bootstrap_dir=$(mktemp -d)
trap 'rm -rf -- "$bootstrap_dir"' EXIT
export HELM_CONFIG_HOME="$bootstrap_dir/helm/config"
export HELM_CACHE_HOME="$bootstrap_dir/helm/cache"
export HELM_DATA_HOME="$bootstrap_dir/helm/data"

kserve_version=v0.21.0
release="https://github.com/kserve/kserve/releases/download/$kserve_version"
for asset in llmisvc-dependency-install.sh \
  "helm-chart-kserve-llmisvc-crd-$kserve_version.tgz" \
  "helm-chart-kserve-llmisvc-resources-$kserve_version.tgz" \
  "helm-chart-kserve-runtime-configs-$kserve_version.tgz"; do
  curl --fail --silent --show-error --location "$release/$asset" --output "$bootstrap_dir/$asset"
done

# The workshop accesses the gateway with kubectl port-forward on every host.
PLATFORM=kubernetes bash "$bootstrap_dir/llmisvc-dependency-install.sh"
kubectl apply -f labs/20-route/gateway.yaml
kubectl wait -n kserve --for=condition=Programmed gateway/kserve-ingress-gateway --timeout=120s

helm template workshop-crds "$bootstrap_dir/helm-chart-kserve-llmisvc-crd-$kserve_version.tgz" \
  -n kserve | kubectl apply --server-side -f -
# A newly created CRD can have null status.conditions before the API establishes it.
crds=(crd/llminferenceservices.serving.kserve.io crd/llminferenceserviceconfigs.serving.kserve.io)
deadline=$((SECONDS + 120))
until kubectl get "${crds[@]}" --request-timeout=5s -o json |
  jq -e 'all(.items[]; any(.status.conditions[]?; .type == "Established" and .status == "True"))' >/dev/null; do
  if (( SECONDS >= deadline )); then
    printf 'KServe CRDs did not become established within 120 seconds.\n' >&2
    exit 1
  fi
  sleep 1
done

helm template workshop-controller "$bootstrap_dir/helm-chart-kserve-llmisvc-resources-$kserve_version.tgz" \
  -n kserve --set kserve.llmisvc.createGIECRDs=false | kubectl apply --server-side -f -
kubectl wait -n kserve --for=condition=Ready certificate/llmisvc-serving-cert --timeout=120s
kubectl rollout status -n kserve deployment/llmisvc-controller-manager --timeout=240s

# Install only the vLLM and llm-d presets used by these labs.
helm template workshop-presets "$bootstrap_dir/helm-chart-kserve-runtime-configs-$kserve_version.tgz" \
  -n kserve --set kserve.llmisvcConfigs.enabled=true \
  --show-only templates/llmisvcconfigs/resources.yaml \
  | yq 'select(.kind == "LLMInferenceServiceConfig" and (.metadata.name | test("^kserve-config-llm-")))' \
  | kubectl apply --server-side --force-conflicts -f -
