# Inspect controller hierarchies

This station uses pause containers to expose the Kubernetes objects underneath each controller. The same object relationships apply when the containers run model-serving processes. Use the dedicated workshop kubeconfig throughout.

## LeaderWorkerSet and DisaggregatedSet

The serving bootstrap already installs the LWS controller and DisaggregatedSet CRD.

```sh
kubectl apply -f labs/60-hierarchies/00-namespace.yaml \
  -f labs/60-hierarchies/01-lws.yaml -f labs/60-hierarchies/02-disaggregatedset.yaml
kubectl -n hierarchy-lab wait --for=jsonpath='{.status.readyReplicas}'=2 \
  leaderworkerset/engine --timeout=90s
kubectl -n hierarchy-lab get disaggregatedset,lws,statefulset,service,pod -o wide
```

In ordinal mode, the leader StatefulSet owns the leader Pods. Each leader Pod owns its group's worker StatefulSet, which owns the worker Pods. The DisaggregatedSet generates separate child LeaderWorkerSets and revision-aware role Services for prefill and decode. Use the labels to follow a role across revisions.

```sh
kubectl -n hierarchy-lab get statefulsets,pods,services -o json \
  | jq -r '.items[] | [.kind, .metadata.name,
      ([.metadata.ownerReferences[]? | "\(.kind)/\(.name)"] | join(", "))] | @tsv'
```

## Grove with KAI

Install KAI using the [KAI Scheduler lab](../40-kai/README.md) first. Install Grove during preflight if you plan to show this station live.

```sh
helm upgrade --install grove oci://ghcr.io/ai-dynamo/grove/grove-charts \
  --version v0.2.2-beta1 --namespace grove-system --create-namespace \
  --set config.scheduler.defaultProfileName=kai-scheduler --wait --timeout 5m
kubectl apply -f labs/60-hierarchies/03-grove.yaml
kubectl -n hierarchy-lab get podcliquesets,podcliquescalinggroups,podcliques,podgangmaps,podgangs,pods
kubectl -n hierarchy-lab get podgroup.scheduling.run.ai grove-inference-0 -o yaml
```

The frontend clique belongs directly to the `PodCliqueSet`. The leader and worker cliques belong to its `PodCliqueScalingGroup`. Inspect the `PodGang.spec.podgroups` member references next to the KAI PodGroup's hierarchical `subGroups`. Inspect `service/inference-0` to see which replica its peer DNS selects.

```sh
kubectl -n hierarchy-lab get svc inference-0 -o jsonpath='{.spec.selector}'
kubectl delete -f labs/60-hierarchies/03-grove.yaml \
  -f labs/60-hierarchies/02-disaggregatedset.yaml -f labs/60-hierarchies/01-lws.yaml
```
