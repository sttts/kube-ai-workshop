# KAI Scheduler

Use the workshop kubeconfig with Helm 3. The pinned KAI chart creates `default-queue`, its parent queue and the default scheduling shard.

```sh
helm upgrade --install kai-scheduler oci://ghcr.io/kai-scheduler/kai-scheduler/kai-scheduler \
  --version v0.19.2 --namespace kai-scheduler --create-namespace \
  --set global.gpuSharingMode=Disabled --wait --timeout 5m
kubectl wait -n kai-scheduler --for=condition=Available \
  deployment/admission deployment/binder deployment/kai-scheduler-default \
  deployment/pod-grouper --timeout=120s
kubectl get queues.scheduling.run.ai
```

## Repeat the one-slot experiment

```sh
kubectl apply -f labs/00-namespace.yaml -f labs/30-gang/01-blocker.yaml
kubectl wait -n workshop --for=condition=PodScheduled pod/slot-blocker --timeout=60s
kubectl apply -f labs/40-kai/01-job.yaml
kubectl get pods -n workshop -l job-name=kai-gang -o wide
kubectl get podgroups.scheduling.run.ai -n workshop \
  -o 'custom-columns=GROUP:.metadata.name,QUEUE:.spec.queue,MIN:.spec.minMember'
```

The Job's annotation results in a KAI `PodGroup` with `minMember: 2` in `default-queue`. Once both Job pods exist, neither should have a node assignment while the blocker is present. Use `kubectl describe podgroups.scheduling.run.ai -n workshop` to see the capacity decision before releasing the slot.

```sh
kubectl delete -f labs/30-gang/01-blocker.yaml
kubectl wait -n workshop --for=condition=PodScheduled pod -l job-name=kai-gang --timeout=75s
kubectl get pods -n workshop -l job-name=kai-gang -o wide
kubectl delete -f labs/40-kai/01-job.yaml
```
