# Route across replicas with llm-d

Keep the Qwen service from the preceding lab. The routing overlay reapplies the same model with two replicas, a managed route and an Endpoint Picker with a CPU tokenizer.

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

## Send the same request through the gateway

```sh
GATEWAY_SERVICE=$(kubectl -n envoy-gateway-system get svc \
  -l gateway.envoyproxy.io/owning-gateway-name=kserve-ingress-gateway,gateway.envoyproxy.io/owning-gateway-namespace=kserve \
  -o jsonpath='{.items[0].metadata.name}')
kubectl -n envoy-gateway-system port-forward "svc/$GATEWAY_SERVICE" 18080:80
```

From a second terminal in the repository directory:

```sh
curl --fail-with-body --silent --show-error \
  http://127.0.0.1:18080/workshop/qwen/v1/chat/completions \
  -H 'Content-Type: application/json' --data-binary @labs/chat.json \
  | jq -r '.choices[0].message.content'

kubectl -n workshop logs deployment/qwen-kserve --all-pods=true --prefix -c main --since=1m
```

Find the successful `POST /v1/chat/completions` line under a specific model pod. An optional second pass can send two requests with a long shared prefix and different questions. Inspect which pod answers each and discuss how a warm prefix and the live queue can affect the decision.

## Reset or release capacity

Reapply `labs/10-serve` to return to the direct, single-replica service. To release the model workers for another lab, stop the port forwards and delete the serving resources.

```sh
kubectl delete -k labs/20-route
```
