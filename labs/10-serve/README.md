# Serve Qwen on CPU with KServe

## Prepare before the session

Use the workshop kubeconfig and run these commands from the repository root. The bootstrap installs the pinned Gateway API dependencies, KServe LLMInferenceService controller, and vLLM presets. Follow the output while controllers and CRDs become available. On a cold cluster, allow several minutes for downloads.

```sh
bash scripts/bootstrap-serving.sh
kubectl apply -f labs/00-namespace.yaml
```

The vLLM image tag includes Linux `arm64` and `amd64`. Cache it on the workshop workers before the session.

```sh
VLLM_IMAGE=$(kubectl kustomize labs/10-serve \
  | yq -r 'select(.kind == "LLMInferenceServiceConfig") | .spec.template.containers[0].image')
docker pull "$VLLM_IMAGE"
kind load docker-image "$VLLM_IMAGE" --name kube-ai-workshop \
  --nodes kube-ai-workshop-worker,kube-ai-workshop-worker2
```

## Apply the service

```sh
kubectl apply -k labs/10-serve
kubectl get -n workshop llmisvc,deploy,pod,svc
kubectl rollout status -n workshop deployment/qwen-kserve --timeout=10m
kubectl wait -n workshop --for=condition=Ready llmisvc/qwen --timeout=2m
```

If the workload is still initializing, watch the model download with `kubectl logs -n workshop deployment/qwen-kserve -c storage-initializer -f`. Once the initializer finishes, check the vLLM startup with `kubectl logs -n workshop deployment/qwen-kserve -c main`. The preset controls both the initializer's download budget and the model server's CPU and cache budget.

## Trace the launch command

Start at the API boundary. Lab 20 overlays the base resources from this lab with `routing.yaml`. The local Kustomize result contains the desired `LLMInferenceService` before KServe reads the built-in presets or `baseRefs`.

```sh
kubectl kustomize labs/20-route | yq 'select(.kind == "LLMInferenceService") | .spec'
```

In KServe v0.21.0 the controller merges built-in presets, `baseRefs` in order, and the service spec using strategic merge. Container and env entries merge by name. An env override replaces that entry's complete value. Inspect the configs used by the running service and the resulting launch fields in its Deployment.

```sh
kubectl -n workshop get llmisvc qwen -o json \
  | jq -r '.status.appliedConfigs[] | [.source, .namespace, .name] | @tsv'

kubectl -n workshop get deployment qwen-kserve -o json \
  | jq '.spec.template.spec.containers[] | select(.name == "main")
    | {image, launcher: .command[0:2],
       vllmLines: [.command[2] | split("\n")[] | select(test("exec vllm|--served-model-name|VLLM_ADDITIONAL_ARGS"))],
       args: (.args // []),
       extraArgs: (.env[] | select(.name == "VLLM_ADDITIONAL_ARGS") | .value)}'
```

The storage initializer stages the model at `/mnt/models`. Inside the chosen Pod, read the final argument vector after Bash expands the environment and replaces itself with the vLLM process. The output shows one argument per line.

```sh
MODEL_POD=$(kubectl -n workshop get pods \
  -l 'app.kubernetes.io/name=qwen,kserve.io/component=workload' \
  -o jsonpath='{.items[0].metadata.name}')
kubectl -n workshop exec "$MODEL_POD" -c main -- sh -c 'tr "\000" "\n" < /proc/1/cmdline'
```

Server-Side Apply is a separate API operation. The dry run previews an `Apply` managed-fields entry for `workshop-preview` on the CPU preset. The Deployment's managed fields show how KServe persists the generated workload through create or update.

```sh
kubectl -n workshop apply --server-side --dry-run=server \
  --field-manager=workshop-preview -f labs/10-serve/cpu.yaml \
  --show-managed-fields -o json \
  | jq -r '.metadata.managedFields[] | [.manager, .operation] | @tsv'

kubectl -n workshop get deployment qwen-kserve --show-managed-fields -o json \
  | jq -r '.metadata.managedFields[] | [.manager, .operation] | @tsv'
```

[KServe v0.21.0 config merge](https://github.com/kserve/kserve/blob/v0.21.0/pkg/controller/v1alpha2/llmisvc/config_merge.go) · [KServe v0.21.0 resource reconciliation](https://github.com/kserve/kserve/blob/v0.21.0/pkg/controller/v1alpha2/llmisvc/lifecycle_crud.go) · [Kubernetes Server-Side Apply](https://kubernetes.io/docs/reference/using-api/server-side-apply/)

## Send a request directly to the model

```sh
kubectl -n workshop port-forward svc/qwen-kserve-workload-svc 18000:8000
```

From a second terminal in the repository directory:

```sh
curl --fail-with-body --silent --show-error \
  http://127.0.0.1:18000/v1/chat/completions \
  -H 'Content-Type: application/json' --data-binary @labs/chat.json \
  | jq -r '.choices[0].message.content'
```

Expect a short generated answer. Leave the service deployed for the [routing lab](../20-route/README.md).
