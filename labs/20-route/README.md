# Route across replicas with llm-d

Keep the Qwen service from the preceding lab. The routing overlay reapplies the same model with two replicas, a managed route and an Endpoint Picker with a CPU tokenizer. The model Pods and the tokenizer read the same preloaded snapshot from their worker’s read-only model mount.

```sh
kubectl apply -k labs/20-route
kubectl wait -n workshop --for=jsonpath='{.status.readyReplicas}'=2 \
  deployment/qwen-kserve --timeout=10m
kubectl wait -n workshop --for=condition=Ready llmisvc/qwen --timeout=5m
kubectl get -n workshop httproute,inferencepool,pods -o wide
```

The `HTTPRoute` attaches to the Envoy gateway and references the `InferencePool`. Inspect the pool's endpoint selector and picker service reference.

```sh
kubectl get -n workshop inferencepool -o yaml
kubectl get -n workshop httproute -o yaml
```

## Inspect the Endpoint Picker configuration

KServe passes an `EndpointPickerConfig` document as the value of `--config-text` in the EPP container. Read this argument on the generated Deployment to see the policy KServe sends to its Pods.

```sh
kubectl -n workshop get deployment qwen-kserve-router-scheduler -o json \
  | jq -r '.spec.template.spec.containers[] | select(.name == "main")
    | .args | index("--config-text") as $i | select($i != null) | .[$i + 1]'
```

The [effective workshop config](epp-default.yaml) is the `--config-text` payload for the pinned KServe v0.21.0 and llm-d router v0.10.0. KServe generates this profile when the lab leaves `spec.router.scheduler.config` unset. The shipped EPP policy presets are version-gated and require a scheduler preset declaring llm-d router v0.11.0 or later.

Read `plugins` for the plugin instances and `schedulingProfiles` for the instances used by each profile. `single-profile-handler` selects the `default` profile, which has four weighted scorers. They favor shorter queues, lower KV cache utilization, estimated prefix overlap and, on cold requests, Pods less recently used for cold traffic. `max-score-picker` selects a highest-scoring endpoint. vLLM checks the actual cache on that Pod. Profiles with a render-backed `token-producer` can use the separate tokenizer Deployment and Service. The workshop profile uses the approximate prefix scorer.

A custom policy can live under `spec.router.scheduler.config.inline` as the config object, or `spec.router.scheduler.config.ref` as a reference to a ConfigMap key in the service namespace. Use one of those fields. The `EndpointPickerConfig` file is EPP input. Apply the Kubernetes resource that carries the policy when overriding it.

[KServe v0.21.0 config selection](https://github.com/kserve/kserve/blob/v0.21.0/pkg/controller/v1alpha2/llmisvc/config_merge.go) · [llm-d router v0.10.0 configuration](https://github.com/llm-d/llm-d-router/blob/v0.10.0/docs/architecture.md#configuration)

## Send two requests with a shared prefix

```sh
GATEWAY_SERVICE=$(kubectl -n envoy-gateway-system get svc \
  -l gateway.envoyproxy.io/owning-gateway-name=kserve-ingress-gateway,gateway.envoyproxy.io/owning-gateway-namespace=kserve \
  -o jsonpath='{.items[0].metadata.name}')
kubectl -n envoy-gateway-system port-forward "svc/$GATEWAY_SERVICE" 18080:80
```

From a second terminal in the repository directory, compare the two payloads. They contain the same system message and different questions. Qwen's chat template also contributes tokens to the shared prefix. First define a helper that reads the local vLLM counters from each model pod.

```sh
prefix_counters() {
  for model_pod in $(kubectl -n workshop get pods \
    -l 'app.kubernetes.io/name=qwen,kserve.io/component=workload' \
    -o jsonpath='{.items[*].metadata.name}'); do
    printf '\n%s\n' "$model_pod"
    kubectl get --raw "/api/v1/namespaces/workshop/pods/$model_pod:8000/proxy/metrics" \
      | awk '/^vllm:prefix_cache_(hits|queries)(_total)?[{ ]/'
  done
}
```

Run the requests in order. Check the serving pod and take a counter snapshot after each request. Keep other traffic off the workshop service during the measurement.

```sh
CHAT_URL=http://127.0.0.1:18080/workshop/qwen/v1/chat/completions
prefix_counters

curl --fail-with-body --silent --show-error --no-buffer "$CHAT_URL" \
  -H 'Content-Type: application/json' --data-binary @labs/20-route/prefix-pod.json
kubectl -n workshop logs deployment/qwen-kserve --all-pods=true --prefix -c main --since=30s
prefix_counters

curl --fail-with-body --silent --show-error --no-buffer "$CHAT_URL" \
  -H 'Content-Type: application/json' --data-binary @labs/20-route/prefix-podgroup.json
kubectl -n workshop logs deployment/qwen-kserve --all-pods=true --prefix -c main --since=30s
prefix_counters
```

The `data:` events show streamed deltas. One event can contain multiple tokens. The access log's pod prefix shows where the request ran. A rise in that pod's `vllm:prefix_cache_hits_total` during the second request counts cached tokens reused locally. The gateway may choose a different pod, and an earlier run may already have warmed its cache.

If you want to isolate reuse from the routing policy, send the same pair directly to one pod. Run the following in a separate terminal and repeat the two `curl` calls with `CHAT_URL=http://127.0.0.1:18081/v1/chat/completions`. Compare that pod's counters before and after each request.

```sh
MODEL_POD=$(kubectl -n workshop get pods \
  -l 'app.kubernetes.io/name=qwen,kserve.io/component=workload' \
  -o jsonpath='{.items[0].metadata.name}')
kubectl -n workshop port-forward "pod/$MODEL_POD" 18081:8000
```

[vLLM production metrics](https://docs.vllm.ai/en/v0.31.0/usage/metrics/#general-metrics)

## Reset or release capacity

Stop the port-forward. To return to the direct, single-replica service:

```sh
kubectl apply -k labs/10-serve
kubectl -n workshop wait --for=jsonpath='{.status.readyReplicas}'=1 \
  deployment/qwen-kserve --timeout=5m
```

To release serving capacity before the placement labs, delete the serving resources:

```sh
kubectl delete -k labs/20-route
```
