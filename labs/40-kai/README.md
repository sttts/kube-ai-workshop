# KAI Scheduler

Use the workshop kubeconfig. The [kind bootstrap](../../README.md#before-the-workshop) installs KAI, its default scheduling shard and `default-queue`.

```sh
kubectl get queues.scheduling.run.ai
```

## Repeat the one-slot experiment

```sh
kubectl apply -f labs/00-namespace.yaml -f labs/30-gang/01-blocker.yaml
kubectl wait -n workshop --for=condition=PodScheduled pod/slot-blocker --timeout=60s
kubectl apply -f labs/40-kai/01-job.yaml
kubectl wait -n workshop --for=jsonpath='{.status.active}'=2 job/kai-gang --timeout=90s
kubectl wait -n workshop --for=create podgroup.scheduling.run.ai -l job-name=kai-gang --timeout=90s
kubectl get pods -n workshop -l job-name=kai-gang -o wide
kubectl get podgroups.scheduling.run.ai -n workshop -l job-name=kai-gang \
  -o 'custom-columns=GROUP:.metadata.name,QUEUE:.spec.queue,MIN:.spec.minMember'
```

The Job's annotation results in a KAI `PodGroup` with `minMember: 2` in `default-queue`. Once both Job pods exist, neither should have a node assignment while the blocker is present. Use `kubectl describe podgroups.scheduling.run.ai -n workshop -l job-name=kai-gang` to see the capacity decision before releasing the slot.

```sh
kubectl delete -f labs/30-gang/01-blocker.yaml
kubectl wait -n workshop --for=condition=PodScheduled pod -l job-name=kai-gang --timeout=75s
kubectl get pods -n workshop -l job-name=kai-gang -o wide
kubectl delete -f labs/40-kai/01-job.yaml
```
