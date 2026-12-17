# Inspect controller hierarchies

This station uses pause containers to expose the Kubernetes objects underneath each controller. The same object relationships apply when the containers run model-serving processes. Use the dedicated workshop kubeconfig throughout.

## LeaderWorkerSet

The [kind bootstrap](../../README.md#before-the-workshop) installs the LeaderWorkerSet controller. This is the live exercise in the main agenda.

```sh
kubectl apply -f labs/60-hierarchies/00-namespace.yaml -f labs/60-hierarchies/01-lws.yaml
kubectl -n hierarchy-lab wait --for=jsonpath='{.status.readyReplicas}'=2 \
  leaderworkerset/engine --timeout=90s
kubectl -n hierarchy-lab get lws,statefulset,service,pod -o wide
```

In ordinal mode, the leader StatefulSet owns the leader Pods. Each leader Pod owns its group's worker StatefulSet, which owns the worker Pods. Inspect those owners and the per-replica Service's selector.

```sh
kubectl -n hierarchy-lab get statefulsets,pods -o json \
  | jq -r '.items[] | [.kind, .metadata.name,
      ([.metadata.ownerReferences[]? | "\(.kind)/\(.name)"] | join(", "))] | @tsv'
kubectl -n hierarchy-lab get service -o yaml
kubectl delete -f labs/60-hierarchies/01-lws.yaml
```

## DisaggregatedSet

This exercise uses the DisaggregatedSet controller installed by the bootstrap. Apply the set and wait for one ready replica in each role.

```sh
kubectl apply -f labs/60-hierarchies/00-namespace.yaml -f labs/60-hierarchies/02-disaggregatedset.yaml
for role in prefill decode; do
  kubectl -n hierarchy-lab wait --for=create --for=jsonpath='{.status.readyReplicas}'=1 \
    leaderworkerset -l "disaggregatedset.x-k8s.io/name=inference,disaggregatedset.x-k8s.io/role=$role" \
    --timeout=120s
done
kubectl -n hierarchy-lab get disaggregatedset,lws,statefulset,service,pod -o wide
```

Trace the two roles to their child LeaderWorkerSets and role Services. Use the labels and selectors to follow each role across revisions.

```sh
kubectl -n hierarchy-lab get pods -l disaggregatedset.x-k8s.io/name=inference \
  -L disaggregatedset.x-k8s.io/role,disaggregatedset.x-k8s.io/revision,leaderworkerset.sigs.k8s.io/worker-index
kubectl -n hierarchy-lab get pods \
  -l 'disaggregatedset.x-k8s.io/name=inference,leaderworkerset.sigs.k8s.io/worker-index=0'
```

The second query shows the leader candidates a serving InferencePool could select. The [rollout and routing slides](https://sttts.github.io/kube-ai-workshop/slides.html#disaggset-section) use a separate serving example. This lab uses pause containers to expose the object and label structure.

```sh
kubectl delete -f labs/60-hierarchies/02-disaggregatedset.yaml
```

## Grove with KAI

The bootstrap installs Grove with the KAI scheduler profile. Apply the PodCliqueSet and wait for its group to become available.

```sh
kubectl apply -f labs/60-hierarchies/00-namespace.yaml -f labs/60-hierarchies/03-grove.yaml
kubectl -n hierarchy-lab wait --for=jsonpath='{.status.availableReplicas}'=1 \
  podcliqueset/inference --timeout=120s
kubectl -n hierarchy-lab get podcliquesets,podcliquescalinggroups,podcliques,podgangmaps,podgangs,pods
kubectl -n hierarchy-lab get podgroup.scheduling.run.ai grove-inference-0 -o yaml
```

The frontend clique belongs directly to the `PodCliqueSet`. The leader and worker cliques belong to its `PodCliqueScalingGroup`. Inspect the `PodGang.spec.podgroups` member references next to the KAI PodGroup's hierarchical `subGroups`. Inspect `service/inference-0` to see which replica its peer DNS selects.

```sh
kubectl -n hierarchy-lab get svc inference-0 -o jsonpath='{.spec.selector}'
kubectl delete -f labs/60-hierarchies/03-grove.yaml
```
