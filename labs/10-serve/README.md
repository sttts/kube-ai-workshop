# Serve Qwen on CPU with KServe

## Prepare before the session

Run the [workshop bootstrap](../../README.md#before-the-workshop) once. It installs the pinned Gateway and KServe dependencies and caches the multi-architecture vLLM CPU image on all three workers. If you started a cluster with `--cluster-only`, run `bash scripts/bootstrap-serving.sh` with the workshop kubeconfig selected to install the serving dependencies. Run these and all following commands from the repository root.

## Apply the service

```sh
kubectl apply -k labs/10-serve
kubectl -n workshop wait --for=create deployment/qwen-kserve --timeout=2m
kubectl get -n workshop llmisvc,deploy,pod,svc
kubectl rollout status -n workshop deployment/qwen-kserve --timeout=10m
kubectl wait -n workshop --for=condition=Ready llmisvc/qwen --timeout=2m
```

The CPU preset mounts the local Qwen snapshot read-only at `/mnt/models`. The service sets `storageInitializer.enabled: false` and uses `file:///mnt/models`. Watch vLLM load the prewarmed model with `kubectl logs -n workshop deployment/qwen-kserve -c main -f`. If a Pod reports a missing hostPath directory, rerun the workshop bootstrap with the same cluster selected.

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

Expect a short generated answer. Stop the port-forward once the request completes. Leave the service deployed for the [routing lab](../20-route/README.md).

## Inspect the objects this creates

`LLMInferenceService/qwen` owns the `qwen-kserve` Deployment, its workload Service and the TLS Secret. The Deployment’s ReplicaSet owns one model Pod. The EndpointSlice belongs to the Service and references that Pod. The Pod uses the namespace’s default ServiceAccount and CA bundle.

```sh
kubectl -n workshop get llmisvc,deploy,rs,pod,svc,endpointslice,secret
kubectl -n workshop get pods -l 'app.kubernetes.io/name=qwen,kserve.io/component=workload' -o yaml
```

[Walk through the object graph](https://sttts.github.io/kube-ai-workshop/slides.html#kserve-objects) or read the [complete observed Pod spec](observed-pod.yaml). The Pod snapshot was captured on kind with KServe v0.21.0. Its namespace is normalized to `workshop` and generated names vary by run. Apply the inputs with `kubectl apply -k labs/10-serve` to recreate the workload.

## Trace the launch command

Start with the one-replica service you just deployed. Kustomize renders the input before KServe reads its built-in presets or `baseRefs`. In Lab 20, the `routing.yaml` overlay adds the route and Endpoint Picker and increases the replica count.

```sh
kubectl kustomize labs/10-serve | yq 'select(.kind == "LLMInferenceService") | .spec'
```

KServe v0.21.0 merges built-in presets, `baseRefs` in order, and the service spec using strategic merge. Container and env entries merge by name. An env override replaces that entry's complete value. The [CPU override](cpu.yaml) changes `main.image` and supplies `VLLM_ADDITIONAL_ARGS`. It inherits the start script from the built-in preset. Setting a `command` list for `main` in a later layer replaces the whole list.

### Locate the template and its inputs

The bootstrap's KServe runtime-configs Helm chart installs `LLMInferenceServiceConfig` resources in `kserve`. The controller selects `kserve-config-llm-template` for the single-node workload. Read `status.appliedConfigs` to see which namespace supplied each config, then read the unrendered script at `spec.template.containers[name=main].command[2]`.

```sh
kubectl -n workshop get llmisvc qwen -o json \
  | jq -r '.status.appliedConfigs[] | [.source, .namespace, .name] | @tsv'

kubectl -n kserve get llminferenceserviceconfig kserve-config-llm-template -o json \
  | jq -r '.spec.template.containers[] | select(.name == "main") | .command[2]'
```

KServe looks up each config by name in the service namespace first and falls back to `kserve`. The controller runs Go `text/template` after the merge. The root of the template has three sources used by this launch script.

| Expression | Source | Workshop effect |
| --- | --- | --- |
| `{{ .Spec.Model.Name }}` | Merged `spec.model.name` from [`qwen.yaml`](qwen.yaml). | vLLM serves `Qwen/Qwen2.5-0.5B-Instruct`. |
| `{{ .ObjectMeta.Namespace }}` | `metadata.namespace` of the `LLMInferenceService`. | `workshop` appears in the second served model name, `publishers/workshop/models/Qwen/Qwen2.5-0.5B-Instruct`. |
| `{{ .Spec.Parallelism.Tensor }}` | Merged `spec.parallelism.tensor`. | When set, it renders the `--tensor-parallel-size` flag. |
| `{{ .GlobalConfig.EnableTLS }}` | Controller reads `kserve/inferenceservice-config`, then `data.ingress` JSON and its `enableLLMInferenceServiceTLS` key. | When enabled, the template includes the TLS flags. |

The controller writes the rendered script into the Deployment. Shell variables such as `${VLLM_ADDITIONAL_ARGS}` are still visible there. Bash expands them inside the Pod, then `exec` starts vLLM.

```sh
kubectl -n workshop get deployment qwen-kserve -o json \
  | jq '.spec.template.spec.containers[] | select(.name == "main")
    | {image, launcher: .command[0:2],
       vllmLines: [.command[2] | split("\n")[] | select(test("exec vllm|--served-model-name|VLLM_ADDITIONAL_ARGS"))],
       args: (.args // []),
       extraArgs: (.env[] | select(.name == "VLLM_ADDITIONAL_ARGS") | .value)}'
```

The generated Pod mounts the worker’s prefilled `hostPath` at `/mnt/models`. Read the running vLLM process’s final argument vector, one argument per line.

```sh
MODEL_POD=$(kubectl -n workshop get pods \
  -l 'app.kubernetes.io/name=qwen,kserve.io/component=workload' \
  -o jsonpath='{.items[0].metadata.name}')
kubectl -n workshop exec "$MODEL_POD" -c main -- sh -c 'tr "\000" "\n" < /proc/1/cmdline'
```

In the multi-node [data-parallel preset](https://github.com/kserve/kserve/blob/v0.21.0/config/llmisvcconfig/config-llm-worker-data-parallel.yaml), the controller renders `spec.parallelism.dataLocal` into the launch script. The worker's Bash script then multiplies it by the `LWS_WORKER_INDEX` env value to set `--data-parallel-start-rank`.

### Inspect Server-Side Apply ownership

Server-Side Apply is a separate API operation. The dry run previews an `Apply` managed-fields entry for `workshop-preview` on the CPU preset. The Deployment's managed fields show how KServe persists the generated workload through create or update.

```sh
kubectl -n workshop apply --server-side --dry-run=server \
  --field-manager=workshop-preview -f labs/10-serve/cpu.yaml \
  --show-managed-fields -o json \
  | jq -r '.metadata.managedFields[] | [.manager, .operation] | @tsv'

kubectl -n workshop get deployment qwen-kserve --show-managed-fields -o json \
  | jq -r '.metadata.managedFields[] | [.manager, .operation] | @tsv'
```

[Installed preset source](https://github.com/kserve/kserve/blob/v0.21.0/config/llmisvcconfig/config-llm-template.yaml) · [KServe v0.21.0 controller config loader](https://github.com/kserve/kserve/blob/v0.21.0/pkg/controller/v1alpha2/llmisvc/config_loader.go) · [KServe v0.21.0 config merge and rendering](https://github.com/kserve/kserve/blob/v0.21.0/pkg/controller/v1alpha2/llmisvc/config_merge.go) · [KServe v0.21.0 resource reconciliation](https://github.com/kserve/kserve/blob/v0.21.0/pkg/controller/v1alpha2/llmisvc/lifecycle_crud.go) · [Kubernetes Server-Side Apply](https://kubernetes.io/docs/reference/using-api/server-side-apply/)
