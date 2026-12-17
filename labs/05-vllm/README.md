# Lab 1 · Serve Qwen directly from a vLLM Pod

Run this from the repository root with the workshop kubeconfig selected. The [bootstrap](../../README.md#before-the-workshop) prepares a local Qwen2.5-0.5B-Instruct snapshot. The Pod mounts that one snapshot read-only at `/mnt/models` and passes the path as the first argument to `vllm serve`. The Hugging Face ID in `--served-model-name` is the name clients put in the API request. A standalone vLLM command can instead pass the Hugging Face ID as its first argument to load the model through the Hub cache. Run the bootstrap before applying the Pod.

## Start the Pod

```sh
kubectl apply -f labs/00-namespace.yaml -f labs/05-vllm/pod.yaml
kubectl -n workshop wait --for=condition=Ready pod/qwen-direct --timeout=10m
```

The readiness probe checks vLLM's `/health` endpoint. If the Pod is still starting, use `kubectl -n workshop describe pod qwen-direct` to check scheduling and image pulls and `kubectl -n workshop logs -f qwen-direct` to watch vLLM load the weights from disk.

## Send a chat completion request

Keep this running in the first terminal. It forwards localhost port `18000` directly to port `8000` in the Pod.

```sh
kubectl -n workshop port-forward pod/qwen-direct 18000:8000
```

In a second terminal at the repository root, send [the request body](../chat.json) as an HTTP `POST`. `model` selects the served model, `messages` contains the conversation, and `max_tokens` caps the length of the reply.

```sh
curl -fsS http://127.0.0.1:18000/v1/chat/completions \
  -H 'Content-Type: application/json' --data-binary @labs/chat.json \
  | jq -r '.choices[0].message.content'
```

Expect a short generated answer about the Kubernetes scheduler. To see the complete response, run the command without the `jq` pipe.

## Precision and KV cache

`--dtype=float16` uses FP16 for the model weights and activations. `--dtype` accepts `auto`, FP16, BF16 and FP32. vLLM 0.31.0 exposes FP8 weights through [quantization settings](https://github.com/vllm-project/vllm/blob/v0.31.0/vllm/model_executor/layers/quantization/fp8.py#L95-L112). This CPU lab loads the original [BF16 Qwen checkpoint](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct/blob/main/config.json) as FP16.

`--kv-cache-memory-bytes=268435456` budgets 256 MiB for attention's key and value tensors. `--kv-cache-dtype=fp8` controls their storage precision separately. The [pinned vLLM CPU attention backend](https://github.com/vllm-project/vllm/blob/v0.31.0/vllm/v1/attention/backends/cpu_attn.py#L524-L551) requires x86 with AVX-512 or AMX for FP8 KV storage. The ARM64 kind setup uses the default `auto` setting and stores FP16.

## Release the Pod

Stop the port-forward with `Ctrl-C`, then delete the Pod before trying [TP=2](../06-tp2/README.md), [PP=2](../07-pp2/README.md), or moving on to [KServe](../10-serve/README.md).

```sh
kubectl delete -f labs/05-vllm/pod.yaml
```
