# Building Distributed AI Workloads on Kubernetes

A 90-minute, terminal-first workshop for Kubernetes users. Deploy a small Qwen model on CPU, add inference-aware request routing, and observe how gang scheduling changes pod placement. The local cluster uses kind and has two workers.

Open [`slides.html`](slides.html) in a browser from your local checkout. Use the arrow keys to advance and the browser print dialog to export the complete deck as a PDF.

## Table of contents

1. [Agenda and learning outcomes](WORKSHOP.md#agenda)
2. [Lab sequence and checkpoints](WORKSHOP.md#lab-sequence)
3. [Slide outline](WORKSHOP.md#slide-outline)
4. [Optional extensions](WORKSHOP.md#optional-extensions)
5. [Workshop verification](WORKSHOP.md#workshop-verification)

## Start the workshop cluster

Use Docker, kind v0.33.0, kubectl v1.37, curl and jq. Run the following from the repository directory. The dedicated kubeconfig keeps workshop commands scoped to this cluster.

```sh
export KUBECONFIG="$PWD/.workshop-kubeconfig"
kind create cluster --config kind.yaml --kubeconfig "$KUBECONFIG" --wait 120s
kubectl get nodes
kubectl api-resources --api-group=scheduling.k8s.io
```

Expect three Ready nodes and `podgroups` in `scheduling.k8s.io/v1beta1`. Open another terminal with the same `KUBECONFIG` for port forwarding or watches.

## Scheduling labs

- [Kubernetes gang scheduling](labs/30-gang/README.md) shows the placement difference with one slot available and two candidate pods.
- [KAI Scheduler](labs/40-kai/README.md) repeats the exercise with a queue and a minimum gang size.

To remove the workshop cluster after the labs, run `kind delete cluster --name kube-ai-workshop` with the workshop kubeconfig still selected.
