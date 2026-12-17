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
