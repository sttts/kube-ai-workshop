# Building Distributed AI Workloads on Kubernetes

A terminal-first workshop for Kubernetes users. Start a small Qwen model in a vLLM Pod on CPU, deploy the same model with KServe, add inference-aware request routing, compare gang schedulers, and allocate a mock device with DRA. The local kind cluster has three workers. Two form the placement lab pool.

## Preload the model before using workshop Wi-Fi

**Download Qwen (~1 GB) before the session.** Run this once from the repository root on each workshop machine with a good connection.

```sh
bash scripts/prefetch-model.sh
```

The script verifies the pinned snapshot and saves it in `.workshop-models/`. You can distribute that complete directory to other workshop machines. Bootstrap automatically reuses the downloaded files.

## Workshop material

Open the [presentation](https://sttts.github.io/kube-ai-workshop/slides.html) online or [`slides.html`](slides.html) from your local checkout. Use the arrow keys to change slides and **Full screen** to present. On the object graphs, step through a trace or play it and select any resource to open its YAML. The token timeline, gang placement board and DRA claim outcomes are browser demos.

The [PDF deck](slides.pdf) shows the explanations and the short excerpts from the labs. The full [object YAML reference](YAML-REFERENCE.md) lives in the repository. Regenerate it with `node scripts/export-yaml-reference.js` after editing `object-yaml.js`.

## Table of contents

1. [Agenda and learning outcomes](WORKSHOP.md#agenda)
2. [Lab sequence and checkpoints](WORKSHOP.md#lab-sequence)
3. [Slide outline](WORKSHOP.md#slide-outline)
4. [Architecture walkthroughs](WORKSHOP.md#architecture-walkthroughs)
5. [Workshop verification](WORKSHOP.md#workshop-verification)
6. [Object YAML reference](YAML-REFERENCE.md)

## Before the workshop

Use Docker, [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), kubectl v1.37, Helm 3, yq 4, curl and jq. Set aside 8 CPU cores and 16 GiB RAM for Docker. Run this from the repository directory to create the four-node cluster and prepare every numbered lab.

```sh
bash scripts/bootstrap-kind.sh
export KUBECONFIG="$PWD/.workshop-kubeconfig"
kubectl get nodes -L workshop.local/worker,workshop.local/blocked
kubectl api-resources --api-group=scheduling.k8s.io
```

Expect one control-plane node, three workers and a `PodGroup` API in `scheduling.k8s.io/v1beta1`. Two workers carry `workshop.local/worker=true` for the placement labs. One of those also carries `workshop.local/blocked=true`. The third worker can run serving Pods. Keeping the placement pool at two workers gives the gang exercise one available slot while the blocker is running.

The bootstrap installs the pinned Gateway, KServe, LWS/DisaggregatedSet, KAI and Grove dependencies. It puts the mock DRA driver on the two placement workers and caches the vLLM CPU image on all three workers. Open each lab terminal with the dedicated kubeconfig.

All three kind workers bind-mount this same host directory read-only through `extraMounts`. The standalone, TP, PP and KServe model Pods mount the snapshot under `/mnt/models`. The separate llm-d tokenizer mounts it under `/mnt/models/base`. All serving Pods read local files. For an existing cluster without the bind mount, bootstrap copies the snapshot from the host into each worker once. Run bootstrap before reapplying any model manifests. The model weights stay on the workstation when you delete the cluster. Container images and controller packages are separate first-time downloads.

Use `bash scripts/bootstrap-kind.sh --cluster-only` for a quicker setup of the standalone vLLM and native scheduling labs. The same cluster also supports the [static DRA inventory lab](labs/50-dra/README.md#static-inventory-without-a-node-plugin). A newly created workshop cluster includes the Kubernetes 1.37 `DRAOptionalNodeOperations` gate for that variant. Existing clusters keep their original feature gates. `WORKSHOP_CLUSTER_NAME` and `WORKSHOP_KUBECONFIG` select a separate named workshop cluster and kubeconfig file when needed.

### Recreate an existing workshop cluster

The bootstrap reuses an existing cluster with the selected name and preserves its topology. To move the default workshop cluster from one control-plane node and two workers to one control-plane node and three workers, recreate it with the current `kind.yaml`. Deleting the cluster removes its workloads and cluster-local data. The Qwen snapshot in `.workshop-models/` stays on the host.

```sh
export WORKSHOP_CLUSTER_NAME=kube-ai-workshop
export WORKSHOP_KUBECONFIG="$PWD/.workshop-kubeconfig"
kind delete cluster --name "$WORKSHOP_CLUSTER_NAME" --kubeconfig "$WORKSHOP_KUBECONFIG"
bash scripts/bootstrap-kind.sh
export KUBECONFIG="$WORKSHOP_KUBECONFIG"
kubectl get nodes -L workshop.local/worker,workshop.local/blocked
```

For a named workshop cluster, use its name and dedicated kubeconfig in the two exports.

## Labs

- [Start a standalone vLLM Pod](labs/05-vllm/README.md) applies `pod.yaml` and sends a real chat completion request straight to the Pod.
- [Shard each Qwen layer across two CPU ranks](labs/06-tp2/README.md) applies [pod-tp2.yaml](labs/06-tp2/pod-tp2.yaml) and checks both ranks and a real completion.
- [Run TP=2 across two Pods](labs/06-tp2/README.md#run-one-tp-replica-across-two-pods) uses a headless Service to discover rank 0 and runs the two ranks on separate placement workers.
- [Split the Qwen layer stack between two CPU ranks](labs/07-pp2/README.md) applies [pod-pp2.yaml](labs/07-pp2/pod-pp2.yaml) and checks both pipeline stages and a real completion.
- [Serve Qwen on CPU with KServe](labs/10-serve/README.md) applies a model and confirms a real completion by calling the runtime directly.
- [Route across replicas with llm-d](labs/20-route/README.md) applies a route and observes which of two model replicas serves a request.
- [Kubernetes gang scheduling](labs/30-gang/README.md) shows the placement difference with one slot available and two candidate pods.
- [KAI Scheduler](labs/40-kai/README.md) repeats the exercise with a queue and a minimum gang size.
- [Dynamic Resource Allocation](labs/50-dra/README.md) follows device inventory, matching, allocation and container injection, then contrasts an unsatisfiable request. The static inventory variant shows allocation with both node calls skipped.
- [Inspect controller hierarchies](labs/60-hierarchies/README.md) walks down the live LWS, DisaggregatedSet and Grove object trees to Pods.

The live labs use the same kind cluster. The deck also covers GPU node architecture, Dynamo orchestration and role autoscaling with KEDA.

To remove the workshop cluster after the labs, run `kind delete cluster --name kube-ai-workshop` with the workshop kubeconfig still selected.
