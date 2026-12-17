# Dynamic Resource Allocation

This workshop section uses the Kubernetes example DRA driver. The devices and their advertised GPU memory are simulated. The Kubernetes device discovery, scheduling, claim allocation and container preparation are real.

## Driver inventory

Prepare the driver in the named kind cluster before the workshop. The overlay uses the upstream tutorial resources at a fixed revision and a multi-architecture driver image.

```sh
kubectl apply --server-side -k labs/50-dra/driver
kubectl rollout status -n dra-tutorial daemonset/dra-example-driver-kubeletplugin --timeout=150s
kubectl get resourceslices --field-selector spec.driver=gpu.example.com -w
```

Wait for both worker pools, then stop the watch with Ctrl-C. Inspect the advertised attributes and the `DeviceClass` selector.

```sh
kubectl get resourceslices --field-selector spec.driver=gpu.example.com -o yaml
kubectl get deviceclass gpu.example.com -o yaml
```

## Request an eligible device

```sh
kubectl apply -f labs/00-namespace.yaml -f labs/50-dra/01-claim.yaml
kubectl wait -n workshop --for=condition=Ready pod/dra-client --timeout=120s
CLAIM=$(kubectl -n workshop get pod dra-client \
  -o jsonpath='{.status.resourceClaimStatuses[0].resourceClaimName}')
kubectl -n workshop get resourceclaim "$CLAIM" -o yaml
kubectl -n workshop exec dra-client -- env | grep -E '^(DRA_RESOURCE_DRIVER_NAME|GPU_DEVICE_0)='
```

Trace the Pod's claim name to the generated ResourceClaim. Compare the allocated driver, pool and device under `status.allocation` with the selected node and the environment injected into the container.

## Request a device that cannot match

```sh
kubectl apply -f labs/50-dra/02-no-match.yaml
kubectl -n workshop get pods dra-client dra-no-match -o wide
kubectl -n workshop describe pod dra-no-match
```

The second template requires at least 1 TiB of device memory. The pod waits with no node assignment and the scheduler event reports that it cannot allocate all claims. Compare what changed in the CEL selector with the inventory you saw earlier.

## Cleanup

```sh
kubectl delete -f labs/50-dra/02-no-match.yaml -f labs/50-dra/01-claim.yaml
kubectl delete -k labs/50-dra/driver
```

[Kubernetes DRA tutorial](https://kubernetes.io/docs/tutorials/cluster-management/install-use-dra/) · [DRA placement and allocation](https://kubernetes.io/docs/concepts/scheduling-eviction/dynamic-resource-allocation/)
