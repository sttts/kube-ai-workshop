# Kubernetes gang scheduling

Each worker can fit one pod requesting host port `18080`. The blocker occupies that port on the second worker. Those placement constraints make the experiment independent of laptop CPU capacity.

## Schedule two independent pods

```sh
kubectl apply -f labs/00-namespace.yaml -f labs/30-gang/01-blocker.yaml
kubectl wait -n workshop --for=condition=PodScheduled pod/slot-blocker --timeout=60s
kubectl apply -f labs/30-gang/02-independent.yaml
kubectl get pods -n workshop -l app.kubernetes.io/name=independent -o wide -w
```

Expect exactly one node assignment. Leave the blocker in place, stop the watch with Ctrl-C, and remove both independent pods.

```sh
kubectl delete -f labs/30-gang/02-independent.yaml
```

## Schedule the same pair as a group

```sh
kubectl apply -f labs/30-gang/03-native.yaml
kubectl get pods -n workshop -l app.kubernetes.io/name=gang -o wide
kubectl describe podgroup.scheduling.k8s.io -n workshop worker-gang
```

Both pods should be pending with an empty `NODE` column. Which field makes the first feasible pod wait?

```sh
kubectl delete -f labs/30-gang/01-blocker.yaml
kubectl wait -n workshop --for=condition=PodScheduled pod/gang-a pod/gang-b --timeout=60s
kubectl get pods -n workshop -l app.kubernetes.io/name=gang -o wide
```

Both now have node assignments, one on each worker. Compare the `PodScheduled` condition with `Ready` to see the difference between binding and successful container startup.

```sh
kubectl delete -f labs/30-gang/03-native.yaml
```
