#!/usr/bin/env bash
set -euo pipefail

usage() {
  printf 'Usage: %s [--cluster-only]\n' "$0" >&2
  exit 2
}

[[ $# -le 1 ]] || usage
case ${1:-} in
  ''|--cluster-only) ;;
  *) usage ;;
esac

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$repo"
export WORKSHOP_CLUSTER_NAME=${WORKSHOP_CLUSTER_NAME:-kube-ai-workshop}
export KUBECONFIG=${WORKSHOP_KUBECONFIG:-$repo/.workshop-kubeconfig}
context="kind-$WORKSHOP_CLUSTER_NAME"
if [[ -s "$KUBECONFIG" ]]; then
  contexts=$(kubectl config get-contexts -o name)
  if [[ -n "$contexts" && "$(kubectl config current-context)" != "$context" ]]; then
    printf 'Choose a dedicated WORKSHOP_KUBECONFIG for %s.\n' "$context" >&2
    exit 1
  fi
fi

bash scripts/prefetch-model.sh

clusters=$(kind get clusters)
if printf '%s\n' "$clusters" | grep -Fxq "$WORKSHOP_CLUSTER_NAME"; then
  kind export kubeconfig --name "$WORKSHOP_CLUSTER_NAME" --kubeconfig "$KUBECONFIG"
else
  read -r _ kind_version _ <<< "$(kind version)"
  if [[ "$kind_version" =~ ^v0\.([0-9]+)\. ]] && (( BASH_REMATCH[1] < 32 )); then
    printf 'kind %s uses an older kubeadm format. Use kind v0.32.0 or newer for Kubernetes v1.37.\n' "$kind_version" >&2
    exit 1
  fi
  kind create cluster --name "$WORKSHOP_CLUSTER_NAME" --config kind.yaml --kubeconfig "$KUBECONFIG" --wait 120s
fi
kubectl wait --for=condition=Ready nodes --all --timeout=120s
workers=$(kubectl get nodes -l workshop.local/worker=true -o json)
if ! jq -e '(.items | length) == 2 and ([.items[] | select(.metadata.labels["workshop.local/blocked"] == "true")] | length) == 1' <<< "$workers" >/dev/null; then
  printf 'The placement labs need two labeled workers, with exactly one labeled workshop.local/blocked=true. See kind.yaml.\n' >&2
  exit 1
fi
if ! jq -e 'all(.items[]; (.status.declaredFeatures // []) | index("DRAOptionalNodeOperations"))' <<< "$workers" >/dev/null; then
  printf 'The static DRA variant requires DRAOptionalNodeOperations. Create a new cluster from kind.yaml to use it.\n' >&2
fi
# Serving Pods can use any worker. Placement labs use only the labeled workers.
worker_node_names=$(kubectl get nodes -l '!node-role.kubernetes.io/control-plane' -o jsonpath='{.items[*].metadata.name}')
read -r -a worker_nodes <<< "$worker_node_names"

if (( ${#worker_nodes[@]} < 3 )); then
  printf 'This cluster has %s workers. For the 1+3 layout, see README.md#recreate-an-existing-workshop-cluster.\n' \
    "${#worker_nodes[@]}" >&2
fi

# Existing kind workers cannot acquire new Docker bind mounts. Seed their local storage once.
model=qwen2.5-0.5b-instruct
host_model="$repo/.workshop-models/$model"
node_model="/opt/workshop/models/$model"
revision=$(cat "$host_model/.workshop-revision")
for worker in "${worker_nodes[@]}"; do
  node_revision=$(docker exec "$worker" cat "$node_model/.workshop-revision" 2>/dev/null || true)
  if [[ "$node_revision" == "$revision" ]] && docker exec "$worker" test -s "$node_model/model.safetensors"; then
    continue
  fi
  printf 'Copying the cached Qwen model to existing worker %s\n' "$worker"
  docker exec "$worker" mkdir -p "$node_model"
  COPYFILE_DISABLE=1 tar -C "$host_model" --no-xattrs --exclude .workshop-revision --exclude '._*' -cf - . \
    | docker exec -i "$worker" tar -C "$node_model" -xf -
  docker cp "$host_model/.workshop-revision" "$worker:$node_model/.workshop-revision"
done
kubectl get --raw /apis/scheduling.k8s.io/v1beta1 | jq -e 'any(.resources[]; .name == "podgroups")' >/dev/null
kubectl apply -f labs/00-namespace.yaml -f labs/60-hierarchies/00-namespace.yaml
kubectl get nodes -o wide -L workshop.local/worker,workshop.local/blocked

if [[ ${1:-} != --cluster-only ]]; then
  bash scripts/bootstrap-serving.sh
  helm upgrade --install kai-scheduler oci://ghcr.io/kai-scheduler/kai-scheduler/kai-scheduler \
    --version v0.19.2 --namespace kai-scheduler --create-namespace \
    --set global.gpuSharingMode=Disabled --wait --timeout 5m
  kubectl wait -n kai-scheduler --for=create --for=condition=Available \
    deployment/admission deployment/binder deployment/kai-scheduler-default \
    deployment/pod-grouper --timeout=120s
  kubectl wait --for=create queue.scheduling.run.ai/default-queue --timeout=120s
  kubectl get queue.scheduling.run.ai default-queue
  helm upgrade --install grove oci://ghcr.io/ai-dynamo/grove/grove-charts \
    --version v0.2.2-beta1 --namespace grove-system --create-namespace \
    --set config.scheduler.defaultProfileName=kai-scheduler --wait --timeout 5m
  bash scripts/bootstrap-dra-mock.sh

  # Pull directly into the workers' containerd stores so the first Pod starts from a warm image.
  image=$(yq -r '.spec.containers[0].image' labs/05-vllm/pod.yaml)
  for worker in "${worker_nodes[@]}"; do
    if ! docker exec "$worker" crictl inspecti "$image" >/dev/null 2>&1; then
      docker exec "$worker" crictl pull "$image"
    fi
  done
fi

printf 'In each lab terminal, run: export KUBECONFIG=%q\n' "$KUBECONFIG"
