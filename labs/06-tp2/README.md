# Tensor parallelism on CPU

Run this extension after the [single-Pod lab](../05-vllm/README.md) and before starting KServe. Release the single-rank Pod first to keep memory available. The standalone [pod-tp2.yaml](pod-tp2.yaml) uses the same Qwen2.5-0.5B-Instruct model and vLLM CPU image. It adds `--tensor-parallel-size=2` and multiprocessing, with one OpenMP thread per rank, a larger shared memory volume and a 512-token per-step budget. Give Docker enough available RAM for the Pod’s 7 GiB container limit.

## Start two ranks and generate a completion

```sh
kubectl apply -f labs/00-namespace.yaml -f labs/06-tp2/pod-tp2.yaml
kubectl -n workshop wait --for=condition=Ready pod/qwen-direct-tp2 --timeout=10m
kubectl -n workshop get pod qwen-direct-tp2 -o wide
kubectl -n workshop logs qwen-direct-tp2 | grep -E 'world_size=2.*backend=gloo|TP rank [01]'
kubectl -n workshop port-forward pod/qwen-direct-tp2 18002:8000
```

Look for `world_size=2` and both `rank=0` and `rank=1` in the Gloo logs from the same Pod on one kind worker. The two processes run real model shards and exchange partial results. The extra kind workers are used by the placement labs. From the repository root in another terminal:

```sh
curl -fsS http://127.0.0.1:18002/v1/chat/completions \
  -H 'Content-Type: application/json' --data-binary @labs/chat.json \
  | jq -r '.choices[0].message.content'
```

Qwen2.5-0.5B-Instruct has 14 query heads and 2 KV heads. With TP=2, each rank gets 7 query heads and 1 KV head. TP=3 fails vLLM's attention-head divisibility check because 14 is not divisible by 3. Use the same prompt with TP=1 and TP=2 to compare the rank logs. The lab demonstrates sharding and communication on shared CPU hardware.

Stop the port-forward and release the Pod before continuing to [PP=2](../07-pp2/README.md) or [KServe](../10-serve/README.md).

```sh
kubectl delete -f labs/06-tp2/pod-tp2.yaml
```

Regenerate the standalone Pod after editing the Kustomize sources.

```sh
kubectl kustomize labs/06-tp2 > labs/06-tp2/pod-tp2.yaml
```

[Qwen2.5-0.5B-Instruct model card](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct) · [vLLM v0.31.0 CPU backend](https://docs.vllm.ai/en/v0.31.0/getting_started/installation/cpu/) · [vLLM attention-head validation](https://docs.vllm.ai/en/v0.31.0/api/vllm/config/model/#vllm.config.model.ModelConfig.verify_with_parallel_config)
