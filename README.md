# Building Distributed AI Workloads on Kubernetes

A 105-minute, terminal-first workshop for Kubernetes users. Start a small Qwen model in a vLLM Pod on CPU, deploy the same model with KServe, add inference-aware request routing, compare gang schedulers, and allocate a mock device with DRA. The local cluster uses kind and has two workers.

Open the [presentation](https://sttts.github.io/kube-ai-workshop/slides.html) online or [`slides.html`](slides.html) from your local checkout. Use the arrow keys to change slides and **Full screen** to present. On the object graphs, step through a trace or play it and select any resource to open its YAML. The token timeline, gang placement board and DRA claim outcomes are browser demos.

The [PDF deck](slides.pdf) shows the explanations and the short excerpts from the labs. The full [object YAML reference](YAML-REFERENCE.md) lives in the repository. Regenerate it with `node scripts/export-yaml-reference.js` after editing `object-yaml.js`.

## Table of contents

1. [Agenda and learning outcomes](WORKSHOP.md#agenda)
2. [Lab sequence and checkpoints](WORKSHOP.md#lab-sequence)
3. [Slide outline](WORKSHOP.md#slide-outline)
4. [Optional extensions](WORKSHOP.md#optional-extensions)
5. [Workshop verification](WORKSHOP.md#workshop-verification)
6. [Object YAML reference](YAML-REFERENCE.md)

## Before the workshop

Use Docker, kind v0.33.0, kubectl v1.37, Helm 3, yq 4, curl and jq. The full serving exercise is sized for a Docker VM with 8 CPU cores and 16 GiB RAM. Run the following from the repository directory. The dedicated kubeconfig keeps workshop commands scoped to this cluster.

```sh
export KUBECONFIG="$PWD/.workshop-kubeconfig"
kind create cluster --config kind.yaml --kubeconfig "$KUBECONFIG" --wait 120s
kubectl get nodes
kubectl api-resources --api-group=scheduling.k8s.io
```

Expect three Ready nodes and `podgroups` in `scheduling.k8s.io/v1beta1`. Open another terminal with the same `KUBECONFIG` for port forwarding or watches.

Cache the vLLM image on both workers and complete the serving bootstrap for the later KServe lab. Have the instructor run the first lab once from start through completion. Prepare the KAI installation and the DRA driver inventory before the clock starts. For a live fallback, bring up the two-replica routing stage on the instructor cluster and verify a gateway request. Participants' Pods download weights on first start, including when they switch to KServe.

- [Image cache and KServe bootstrap](labs/10-serve/README.md#prepare-before-the-session)
- [KAI installation and default queue](labs/40-kai/README.md)
- [DRA driver readiness and worker inventory](labs/50-dra/README.md#driver-inventory)

## Labs

- [Start a standalone vLLM Pod](labs/05-vllm/README.md) applies `pod.yaml` and sends a real chat completion request straight to the Pod.
- [Serve Qwen on CPU with KServe](labs/10-serve/README.md) applies a model and confirms a real completion by calling the runtime directly.
- [Route across replicas with llm-d](labs/20-route/README.md) applies a route and observes which of two model replicas serves a request.
- [Kubernetes gang scheduling](labs/30-gang/README.md) shows the placement difference with one slot available and two candidate pods.
- [KAI Scheduler](labs/40-kai/README.md) repeats the exercise with a queue and a minimum gang size.
- [Dynamic Resource Allocation](labs/50-dra/README.md) follows device inventory, matching, allocation and container injection, then contrasts an unsatisfiable request.
- [Inspect controller hierarchies](labs/60-hierarchies/README.md) walks down the live LWS, DisaggregatedSet and Grove object trees to Pods.

The 105-minute path follows one LeaderWorkerSet hierarchy live and ends with a diagnosis exercise. The remaining hierarchies, [GPU node checks](labs/50-dra/README.md#gpu-node-follow-up), Dynamo and KEDA are optional follow-ups.

To remove the workshop cluster after the labs, run `kind delete cluster --name kube-ai-workshop` with the workshop kubeconfig still selected.
