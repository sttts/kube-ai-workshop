# Tensor parallelism on CPU

Run this lab after the [single-Pod lab](../05-vllm/README.md) and before starting KServe. Release the single-rank Pod first to keep memory available. The standalone [pod-tp2.yaml](pod-tp2.yaml) uses the same Qwen2.5-0.5B-Instruct model and vLLM CPU image. It adds `--tensor-parallel-size=2` and multiprocessing, with one OpenMP thread per rank, a larger shared memory volume and a 512-token per-step budget. Give Docker enough available RAM for the Pod’s 7 GiB container limit.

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

## Run one TP replica across two Pods

[The two-Pod manifest](two-pods.yaml) uses the same local Qwen snapshot and vLLM CPU image. It sets `--nnodes=2` and `--tensor-parallel-size=2` in both Pods. Rank 0 runs the HTTP API and one model shard. Rank 1 starts with `--headless` and runs the other shard. Pod anti-affinity puts the ranks on separate kind workers.

Both commands use `--master-addr=tp2-rendezvous --master-port=29501`. The headless Service selects only rank 0. With `publishNotReadyAddresses: true`, DNS publishes its Pod IP while vLLM is still starting. Once Gloo’s TCPStore rendezvous succeeds on port 29501, the ranks exchange tensors over the Pod network. Each Pod mounts the same model snapshot at `/mnt/models` and advertises the same `--served-model-name`.

Run the [workshop bootstrap](../../README.md#before-the-workshop) first. Both kind workers need the local model snapshot and the CPU image. Stop the preceding port-forward and delete the previous vLLM Pod before starting the pair. Run the commands from the repository root with the workshop kubeconfig selected in both terminals.

### Start both Pods

```sh
kubectl apply -f labs/00-namespace.yaml -f labs/06-tp2/two-pods.yaml
kubectl -n workshop get pods -l app.kubernetes.io/name=qwen-tp2 -o wide
kubectl -n workshop get endpointslices -l kubernetes.io/service-name=tp2-rendezvous -o yaml
kubectl -n workshop wait --for=condition=Ready pod/qwen-tp2-leader --timeout=10m
kubectl -n workshop logs qwen-tp2-leader | grep -E 'world_size=2 rank=0 .*backend=gloo'
kubectl -n workshop logs qwen-tp2-follower | grep -E 'world_size=2 rank=1 .*backend=gloo'
```

In `kubectl get pods`, check that the ranks are on different workers. The EndpointSlice should contain the leader's Pod IP. Wait for the leader's HTTP readiness probe, which checks the full replica. The headless follower has no HTTP readiness probe. The leader took about four minutes to become ready on the ARM64 CPU test cluster.

### Generate a completion

Leave the port-forward running in the first terminal.

```sh
kubectl -n workshop port-forward pod/qwen-tp2-leader 18002:8000
```

Send the [workshop prompt](../chat.json) from the second terminal.

```sh
curl -fsS --max-time 120 http://127.0.0.1:18002/v1/chat/completions \
  -H 'Content-Type: application/json' --data-binary @labs/chat.json \
  | jq -er 'select(.usage.completion_tokens > 0) | .choices[0].message.content'
```

Expect a short answer about Pod placement. The end-to-end test returned HTTP 200 and generated 26 tokens with one TP rank per placement worker.

Stop the port-forward and remove both ranks together. Apply the same manifest again to restart the group.

```sh
kubectl delete -f labs/06-tp2/two-pods.yaml
```

[Multi-node multiprocessing in vLLM v0.31.0](https://docs.vllm.ai/en/v0.31.0/serving/parallelism_scaling/#running-vllm-with-multiprocessing)

Regenerate the standalone Pod after editing the Kustomize sources.

```sh
kubectl kustomize labs/06-tp2 > labs/06-tp2/pod-tp2.yaml
```

[Qwen2.5-0.5B-Instruct model card](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct) · [vLLM v0.31.0 CPU backend](https://docs.vllm.ai/en/v0.31.0/getting_started/installation/cpu/) · [vLLM attention-head validation](https://docs.vllm.ai/en/v0.31.0/api/vllm/config/model/#vllm.config.model.ModelConfig.verify_with_parallel_config)
