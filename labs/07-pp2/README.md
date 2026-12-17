# Pipeline parallelism on CPU

Run this extension after the [single-Pod lab](../05-vllm/README.md) or [TP=2](../06-tp2/README.md). Release the previous vLLM Pod first to make memory available. Give Docker enough available RAM for the Pod's 7 GiB container limit.

The standalone [pod-pp2.yaml](pod-pp2.yaml) uses the same Qwen2.5-0.5B-Instruct model. `--pipeline-parallel-size=2` divides its 24 transformer layers into two stages of 12. Rank 0 passes activations to rank 1, which runs the remaining layers and feeds the sampler. Both worker processes run inside the same Pod on one kind worker.

In vLLM 0.31.0, the PP Pod uses `--compilation-config={"mode":2,"backend":"eager"}` in place of `--enforce-eager`. This enables the [CPU warmup](https://github.com/vllm-project/vllm/blob/v0.31.0/vllm/v1/worker/cpu_worker.py#L190-L206) that initializes the second stage's receive buffers.

## Start two stages

```sh
kubectl apply -f labs/00-namespace.yaml -f labs/07-pp2/pod-pp2.yaml
kubectl -n workshop wait --for=condition=Ready pod/qwen-direct-pp2 --timeout=10m
kubectl -n workshop get pod qwen-direct-pp2 -o wide
kubectl -n workshop logs qwen-direct-pp2 | grep -E 'world_size=2.*backend=gloo|Worker_PP[01]'
kubectl -n workshop port-forward pod/qwen-direct-pp2 18003:8000
```

Find `rank=0` and `rank=1` in the Gloo logs, then look for `Worker_PP0` and `Worker_PP1` loading their stages. The Pod exposes a single HTTP endpoint. From another terminal at the repository root, send the same request as in Lab 1.

```sh
curl -fsS http://127.0.0.1:18003/v1/chat/completions \
  -H 'Content-Type: application/json' --data-binary @labs/chat.json \
  | jq -r '.choices[0].message.content'
```

Compare the two PP stages here with the two per-layer shards in TP=2. Stop the port-forward and delete the Pod before starting [KServe](../10-serve/README.md).

```sh
kubectl delete -f labs/07-pp2/pod-pp2.yaml
```

Regenerate the standalone Pod after editing the Kustomize sources.

```sh
kubectl kustomize labs/07-pp2 > labs/07-pp2/pod-pp2.yaml
```
