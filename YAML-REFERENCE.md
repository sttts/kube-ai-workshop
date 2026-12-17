# Kubernetes object YAML reference

Field excerpts for the [interactive deck](slides.html). Apply the [complete lab manifests](README.md#labs) for the terminal exercises. Generated object names vary.

## KServe inputs and generated workloads

<a name="yaml-isvc"></a>

### LLMInferenceService

```yaml
apiVersion: serving.kserve.io/v1alpha2
kind: LLMInferenceService
metadata: {name: qwen, namespace: workshop}
spec:
  baseRefs: [{name: workshop-cpu}]
  model:
    uri: file:///mnt/models
    name: Qwen/Qwen2.5-0.5B-Instruct
  storageInitializer: {enabled: false}
  replicas: 2
```

<a name="yaml-runtime-preset"></a>

### LLMInferenceServiceConfig

```yaml
apiVersion: serving.kserve.io/v1alpha2
kind: LLMInferenceServiceConfig
metadata: {name: workshop-cpu, namespace: workshop}
spec:
  template:
    containers:
      - name: main
        image: docker.io/vllm/vllm-openai-cpu:v0.31.0
```

<a name="yaml-deployment"></a>

### Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: qwen-kserve
  ownerReferences:
    - {apiVersion: serving.kserve.io/v1alpha2, kind: LLMInferenceService, name: qwen}
spec:
  replicas: 2
  template: {metadata: {labels: {kserve.io/component: workload}}}
```

<a name="yaml-replicaset"></a>

### ReplicaSet

```yaml
apiVersion: apps/v1
kind: ReplicaSet
metadata:
  ownerReferences:
    - {apiVersion: apps/v1, kind: Deployment, name: qwen-kserve}
spec:
  template:
    metadata:
      labels: {app.kubernetes.io/name: qwen}
```

## Pod, Service, EndpointSlice and TLS Secret

<a name="yaml-model-pod"></a>

### Model Pod

```yaml
apiVersion: v1
kind: Pod
metadata:
  labels:
    app.kubernetes.io/name: qwen
    app.kubernetes.io/part-of: llminferenceservice
    kserve.io/component: workload
spec:
  volumes:
    - name: workshop-model
      hostPath:
        path: /opt/workshop/models/qwen2.5-0.5b-instruct
        type: Directory
  containers:
    - name: main
      volumeMounts:
        - {name: workshop-model, mountPath: /mnt/models, readOnly: true}
      ports: [{containerPort: 8000}]
```

<a name="yaml-workload-service"></a>

### Model Service

```yaml
apiVersion: v1
kind: Service
metadata: {name: qwen-kserve-workload-svc}
spec:
  selector:
    app.kubernetes.io/name: qwen
    app.kubernetes.io/part-of: llminferenceservice
    kserve.io/component: workload
  ports: [{port: 8000, targetPort: 8000}]
```

<a name="yaml-endpoint-slice"></a>

### EndpointSlice

```yaml
apiVersion: discovery.k8s.io/v1
kind: EndpointSlice
metadata:
  labels:
    kubernetes.io/service-name: qwen-kserve-workload-svc
endpoints:
  - conditions: {ready: true}
    targetRef: {kind: Pod, name: qwen-kserve-b99c948b9-ck2w2}
```

<a name="yaml-serving-secret"></a>

### TLS Secret

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: qwen-kserve-self-signed-certs
type: kubernetes.io/tls
# Key material omitted.
```

## Gateway infrastructure objects

<a name="yaml-gatewayclass"></a>

### GatewayClass

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: GatewayClass
metadata: {name: envoy}
spec:
  controllerName: gateway.envoyproxy.io/gatewayclass-controller
```

<a name="yaml-gateway"></a>

### Gateway

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata: {name: kserve-ingress-gateway, namespace: kserve}
spec:
  gatewayClassName: envoy
  infrastructure:
    parametersRef:
      group: gateway.envoyproxy.io
      kind: EnvoyProxy
      name: workshop-gateway
```

<a name="yaml-envoyproxy"></a>

### EnvoyProxy

```yaml
apiVersion: gateway.envoyproxy.io/v1alpha1
kind: EnvoyProxy
metadata: {name: workshop-gateway, namespace: kserve}
spec:
  provider:
    type: Kubernetes
    kubernetes:
      envoyService: {type: ClusterIP}
```

<a name="yaml-envoy-deployment"></a>

### Envoy Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  namespace: envoy-gateway-system
  labels:
    gateway.envoyproxy.io/owning-gateway-name: kserve-ingress-gateway
    gateway.envoyproxy.io/owning-gateway-namespace: kserve
```

## HTTPRoute, InferencePool and EPP Service

<a name="yaml-httproute"></a>

### HTTPRoute

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: {name: qwen-kserve-route, namespace: workshop}
spec:
  parentRefs:
    - {name: kserve-ingress-gateway, namespace: kserve}
  rules:
    - backendRefs:
        - group: inference.networking.k8s.io
          kind: InferencePool
          name: qwen-inference-pool
          port: 8000
```

<a name="yaml-pool"></a>

### InferencePool

```yaml
apiVersion: inference.networking.k8s.io/v1
kind: InferencePool
metadata: {name: qwen-inference-pool}
spec:
  selector:
    matchLabels:
      app.kubernetes.io/name: qwen
      app.kubernetes.io/part-of: llminferenceservice
      kserve.io/component: workload
  targetPorts: [{number: 8000}]
  endpointPickerRef:
    name: qwen-epp-service
    port: {number: 9002}
```

<a name="yaml-epp-service"></a>

### Endpoint Picker Service

```yaml
apiVersion: v1
kind: Service
metadata: {name: qwen-epp-service}
spec:
  selector:
    app.kubernetes.io/name: qwen
    app.kubernetes.io/component: llminferenceservice-router-scheduler
  ports: [{port: 9002}]
```

<a name="yaml-envoy-service"></a>

### Envoy listener Service

```yaml
apiVersion: v1
kind: Service
metadata:
  namespace: envoy-gateway-system
  labels:
    gateway.envoyproxy.io/owning-gateway-name: kserve-ingress-gateway
spec:
  type: ClusterIP
  ports: [{port: 80}]
```

## Picker and tokenizer workload objects

<a name="yaml-epp-deployment"></a>

### EPP Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata: {name: qwen-kserve-router-scheduler}
spec:
  template:
    spec:
      serviceAccountName: qwen-epp-sa
      containers:
        - name: main
          image: ghcr.io/llm-d/llm-d-router-endpoint-picker:v0.10.0
```

<a name="yaml-epp-serviceaccount"></a>

### ServiceAccount

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: qwen-epp-sa
  namespace: workshop
```

<a name="yaml-tokenizer-deployment"></a>

### Tokenizer Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata: {name: qwen-tokenizer}
spec:
  template:
    spec:
      containers:
        - name: main
          command: [/bin/bash, -c, 'exec vllm launch render /mnt/models/base --port=8000']
          volumeMounts:
            - {name: workshop-model, mountPath: /mnt/models/base, readOnly: true}
```

<a name="yaml-tokenizer-service"></a>

### Tokenizer Service

```yaml
apiVersion: v1
kind: Service
metadata: {name: qwen-tokenizer}
spec:
  selector:
    app.kubernetes.io/component: tokenizer
    app.kubernetes.io/name: qwen
  ports: [{port: 8000}]
```

## Job, Workload, PodGroup and member Pod

<a name="yaml-native-job"></a>

### Job

```yaml
apiVersion: batch/v1
kind: Job
metadata: {name: train}
spec:
  completionMode: Indexed
  parallelism: 2
  completions: 2
  scheduling:
    schedulingPolicy:
      gang:
        minCount: 2
  # Requires the WorkloadWithJob feature gate.
```

<a name="yaml-workload"></a>

### Workload with inline PodGroupTemplate

```yaml
apiVersion: scheduling.k8s.io/v1beta1
kind: Workload
metadata: {name: train-scheduling}
spec:
  controllerRef: {apiGroup: batch, kind: Job, name: train}
  podGroupTemplates:
    - name: workers
      schedulingPolicy: {gang: {minCount: 2}}
```

<a name="yaml-native-group"></a>

### PodGroup applied in Lab 30

```yaml
apiVersion: scheduling.k8s.io/v1beta1
kind: PodGroup
metadata: {name: worker-gang, namespace: workshop}
spec:
  schedulingPolicy: {gang: {minCount: 2}}
```

<a name="yaml-member-pod"></a>

### Member Pod

```yaml
apiVersion: v1
kind: Pod
metadata: {name: gang-a}
spec:
  schedulingGroup:
    podGroupName: worker-gang
  # nodeName is set when the scheduler binds.
```

## KAI Job, Queue, PodGroup and BindRequest

<a name="yaml-kai-job"></a>

### Job routing pods to KAI

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  annotations: {kai.scheduler/batch-min-member: '2'}
spec:
  template:
    metadata:
      labels: {kai.scheduler/queue: default-queue}
    spec: {schedulerName: kai-scheduler}
```

<a name="yaml-kai-queue"></a>

### KAI Queue

```yaml
apiVersion: scheduling.run.ai/v2
kind: Queue
metadata: {name: default-queue}
spec:
  parentQueue: default-parent-queue
```

<a name="yaml-kai-group"></a>

### KAI PodGroup

```yaml
apiVersion: scheduling.run.ai/v2alpha2
kind: PodGroup
metadata:
  name: pg-kai-gang-example
  ownerReferences:
    - {apiVersion: batch/v1, kind: Job, name: kai-gang}
spec:
  queue: default-queue
  minMember: 2
```

<a name="yaml-kai-bind"></a>

### KAI BindRequest

```yaml
apiVersion: scheduling.run.ai/v1alpha2
kind: BindRequest
spec:
  podName: kai-gang-hz275
  selectedNode: kube-ai-workshop-worker2
```

## KAI controller Deployments

<a name="yaml-kai-grouper-deployment"></a>

### Pod grouper Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata: {name: pod-grouper, namespace: kai-scheduler}
spec:
  template:
    spec: {serviceAccountName: pod-grouper}
```

<a name="yaml-kai-scheduler-deployment"></a>

### KAI scheduler Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata: {name: kai-scheduler-default, namespace: kai-scheduler}
spec:
  template:
    spec: {serviceAccountName: scheduler}
```

<a name="yaml-kai-binder-deployment"></a>

### Binder Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata: {name: binder, namespace: kai-scheduler}
spec:
  template:
    spec: {serviceAccountName: binder}
```

## LWS, StatefulSets and leader/worker pods

<a name="yaml-lws"></a>

### LeaderWorkerSet

```yaml
apiVersion: leaderworkerset.x-k8s.io/v1
kind: LeaderWorkerSet
metadata: {name: engine}
spec:
  replicas: 2
  networkConfig: {subdomainPolicy: UniquePerReplica}
  leaderWorkerTemplate: {size: 2}
```

<a name="yaml-leader-sts"></a>

### Leader StatefulSet

```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: engine
  ownerReferences:
    - {apiVersion: leaderworkerset.x-k8s.io/v1, kind: LeaderWorkerSet, name: engine}
spec: {replicas: 2}
```

<a name="yaml-worker-sts"></a>

### Worker StatefulSet

```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: engine-0
  ownerReferences:
    - {apiVersion: v1, kind: Pod, name: engine-0}
spec:
  replicas: 1
  ordinals: {start: 1}
```

<a name="yaml-headless-service"></a>

### Headless Service for replica 0

```yaml
apiVersion: v1
kind: Service
metadata:
  name: engine-0
  ownerReferences:
    - {apiVersion: v1, kind: Pod, name: engine-0}
spec:
  clusterIP: None
  publishNotReadyAddresses: true
  selector:
    leaderworkerset.sigs.k8s.io/name: engine
    leaderworkerset.sigs.k8s.io/group-index: '0'
```

## Pod identity, role ownership and role routing

<a name="yaml-leader-pod"></a>

### Leader Pod

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: engine-0
  labels:
    leaderworkerset.sigs.k8s.io/name: engine
    leaderworkerset.sigs.k8s.io/group-index: '0'
  ownerReferences:
    - {apiVersion: apps/v1, kind: StatefulSet, name: engine}
```

<a name="yaml-worker-pod"></a>

### Worker Pod

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: engine-0-1
  labels:
    leaderworkerset.sigs.k8s.io/name: engine
    leaderworkerset.sigs.k8s.io/group-index: '0'
  ownerReferences:
    - {apiVersion: apps/v1, kind: StatefulSet, name: engine-0}
```

<a name="yaml-role-lws"></a>

### Child LeaderWorkerSet

```yaml
apiVersion: leaderworkerset.x-k8s.io/v1
kind: LeaderWorkerSet
metadata:
  name: inference-0-9726aca6-prefill
  ownerReferences:
    - {apiVersion: disaggregatedset.x-k8s.io/v1, kind: DisaggregatedSet, name: inference}
```

<a name="yaml-role-service"></a>

### Revision-aware role Service

```yaml
apiVersion: v1
kind: Service
metadata:
  name: inference-0-9726aca6-prefill-prv
  ownerReferences:
    - {apiVersion: disaggregatedset.x-k8s.io/v1, kind: DisaggregatedSet, name: inference}
spec:
  clusterIP: None
  selector:
    disaggregatedset.x-k8s.io/name: inference
    disaggregatedset.x-k8s.io/role: prefill
    disaggregatedset.x-k8s.io/slice: '0'
    disaggregatedset.x-k8s.io/revision: 9726aca6
```

## DisaggregatedSet, RoleScaler and scale target

<a name="yaml-disagg"></a>

### DisaggregatedSet

```yaml
apiVersion: disaggregatedset.x-k8s.io/v1
kind: DisaggregatedSet
metadata: {name: inference}
spec:
  slices: 1
  roles:
    - name: prefill
      spec: {replicas: 1}
    - name: decode
      spec: {replicas: 1}
```

<a name="yaml-role-scaler"></a>

### Generated RoleScaler

```yaml
apiVersion: disaggregatedset.x-k8s.io/v1
kind: DisaggregatedSetRoleScaler
metadata: {name: inference-prefill}
spec:
  replicas: 2
```

<a name="yaml-scaledobject"></a>

### KEDA ScaledObject target

```yaml
apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata: {name: prefill-queue, namespace: hierarchy-lab}
spec:
  minReplicaCount: 1
  maxReplicaCount: 4
  scaleTargetRef:
    apiVersion: disaggregatedset.x-k8s.io/v1
    kind: DisaggregatedSetRoleScaler
    name: inference-prefill
  triggers:
    - type: prometheus
      metadata:
        serverAddress: http://prometheus.monitoring.svc:9090
        query: sum(prefill_queue_depth)
        threshold: '8'
        # Example assumes this metric is exported.
```

## Grove workload objects

<a name="yaml-pcs"></a>

### PodCliqueSet

```yaml
apiVersion: grove.io/v1beta1
kind: PodCliqueSet
metadata:
  name: inference
  labels: {kai.scheduler/queue: default-queue}
spec:
  replicas: 1
  template:
    podCliqueScalingGroups:
      - {name: worker-pair, cliqueNames: [leader, worker]}
```

<a name="yaml-pcsg"></a>

### PodCliqueScalingGroup

```yaml
apiVersion: grove.io/v1beta1
kind: PodCliqueScalingGroup
spec:
  replicas: 1
  minAvailable: 1
```

<a name="yaml-clique"></a>

### PodClique

```yaml
apiVersion: grove.io/v1beta1
kind: PodClique
spec:
  roleName: frontend
  replicas: 1
  podSpec:
    containers:
      - {name: frontend, image: 'registry.k8s.io/pause:3.10.1'}
```

<a name="yaml-grove-pod"></a>

### Grove-managed Pod

```yaml
apiVersion: v1
kind: Pod
metadata:
  labels:
    app.kubernetes.io/managed-by: grove-operator
    app.kubernetes.io/part-of: inference
    grove.io/podcliqueset-replica-index: '0'
  ownerReferences:
    - {apiVersion: grove.io/v1beta1, kind: PodClique, name: inference-0-frontend}
spec:
  schedulerName: kai-scheduler
```

## Grove scheduling and discovery objects

<a name="yaml-gangmap"></a>

### PodGangMap

```yaml
apiVersion: grove.io/v1beta1
kind: PodGangMap
metadata:
  ownerReferences:
    - {apiVersion: grove.io/v1beta1, kind: PodCliqueSet, name: inference}
```

<a name="yaml-podgang"></a>

### PodGang

```yaml
apiVersion: scheduler.grove.io/v1alpha1
kind: PodGang
metadata:
  ownerReferences:
    - {apiVersion: grove.io/v1beta1, kind: PodCliqueSet, name: inference}
spec:
  podgroups:
    - name: inference-0-frontend
      minReplicas: 1
      podReferences: [{name: inference-0-frontend-bssj6, namespace: hierarchy-lab}]
```

<a name="yaml-grove-service"></a>

### Grove headless Service

```yaml
apiVersion: v1
kind: Service
metadata:
  ownerReferences:
    - {apiVersion: grove.io/v1beta1, kind: PodCliqueSet, name: inference}
spec:
  clusterIP: None
  publishNotReadyAddresses: true
  selector:
    app.kubernetes.io/managed-by: grove-operator
    app.kubernetes.io/part-of: inference
    grove.io/podcliqueset-replica-index: '0'
```

<a name="yaml-grove-kai-group"></a>

### Grove-generated KAI PodGroup

```yaml
apiVersion: scheduling.run.ai/v2alpha2
kind: PodGroup
metadata: {name: grove-inference-0}
spec:
  queue: default-queue
  subGroups:
    - {name: podgang-1797510447658624677, minSubGroup: 3}
    - name: inference-0-frontend-1797510447658624677
      parent: podgang-1797510447658624677
      minMember: 1
```

## DRA driver, inventory and class

<a name="yaml-dra-driver"></a>

### DRA driver DaemonSet

```yaml
apiVersion: apps/v1
kind: DaemonSet
metadata: {name: dra-example-driver-kubeletplugin}
spec:
  template:
    spec:
      containers:
        - name: plugin
          image: registry.k8s.io/dra-example-driver/dra-example-driver:v0.5.0
```

<a name="yaml-resource-slice"></a>

### ResourceSlice

```yaml
apiVersion: resource.k8s.io/v1
kind: ResourceSlice
spec:
  driver: gpu.example.com
  nodeName: kube-ai-workshop-worker
  pool: {name: kube-ai-workshop-worker, generation: 1, resourceSliceCount: 1}
  devices:
    - name: gpu-0
      capacity:
        memory: {value: 80Gi}
```

<a name="yaml-device-class"></a>

### DeviceClass

```yaml
apiVersion: resource.k8s.io/v1
kind: DeviceClass
metadata: {name: gpu.example.com}
spec:
  selectors:
    - cel:
        expression: device.driver == 'gpu.example.com'
```

<a name="yaml-node"></a>

### Node

```yaml
apiVersion: v1
kind: Node
metadata:
  name: kube-ai-workshop-worker
  labels:
    workshop.local/worker: 'true'
```

## DRA claim request and allocation

<a name="yaml-claim-template"></a>

### ResourceClaimTemplate

```yaml
apiVersion: resource.k8s.io/v1
kind: ResourceClaimTemplate
metadata: {name: demo-device}
spec:
  spec:
    devices:
      requests:
        - name: gpu
          exactly:
            deviceClassName: gpu.example.com
            count: 1
            selectors:
              - cel:
                  expression: >-
                    device.capacity['gpu.example.com'].memory.compareTo(quantity('10Gi')) >= 0
```

<a name="yaml-resource-claim"></a>

### Allocated ResourceClaim

```yaml
apiVersion: resource.k8s.io/v1
kind: ResourceClaim
status:
  allocation:
    devices:
      results:
        - {request: gpu, driver: gpu.example.com,
           pool: kube-ai-workshop-worker, device: gpu-0}
  reservedFor:
    - {resource: pods, name: dra-client, uid: '<pod-uid>'}
```

## DRA claims in Pods and PodGroups

<a name="yaml-dra-pod"></a>

### Pod and container references

```yaml
apiVersion: v1
kind: Pod
metadata: {name: dra-client}
spec:
  resourceClaims:
    - name: model-device
      resourceClaimTemplateName: demo-device
  containers:
    - name: client
      resources: {claims: [{name: model-device}]}
```

<a name="yaml-dra-podgroup"></a>

### Shared PodGroup claim with its feature gate

```yaml
apiVersion: scheduling.k8s.io/v1beta1
kind: PodGroup
spec:
  resourceClaims:
    - name: model-device
      resourceClaimTemplateName: demo-device
# Members consuming it use an identical claim entry.
```

## Dynamo graph resources

<a name="yaml-dynamo-graph"></a>

### DynamoGraphDeployment

```yaml
apiVersion: nvidia.com/v1beta1
kind: DynamoGraphDeployment
metadata: {name: text-generation}
spec:
  backendFramework: vllm
  # Illustrative excerpt from the Dynamo v1.7.1 API.
  components:
    - {name: frontend, type: frontend}
    - {name: prefill, type: prefill}
    - {name: decode, type: decode}
```

<a name="yaml-dynamo-component"></a>

### Generated DynamoComponentDeployment

```yaml
apiVersion: nvidia.com/v1beta1
kind: DynamoComponentDeployment
metadata:
  ownerReferences:
    - {apiVersion: nvidia.com/v1beta1, kind: DynamoGraphDeployment, name: text-generation}
spec:
  type: prefill
  replicas: 1
```

## Generated objects on the graph paths

<a name="yaml-envoy-rs"></a>

### Envoy ReplicaSet

```yaml
apiVersion: apps/v1
kind: ReplicaSet
metadata:
  name: envoy-kserve-kserve-ingress-gateway-deaaa49b-64f57554d7
  namespace: envoy-gateway-system
  ownerReferences:
    - {apiVersion: apps/v1, kind: Deployment, name: envoy-kserve-kserve-ingress-gateway-deaaa49b}
```

<a name="yaml-envoy-pod"></a>

### Envoy Pod

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: envoy-kserve-kserve-ingress-gateway-deaaa49b-64f57554d7-xhpsr
  namespace: envoy-gateway-system
  ownerReferences:
    - {apiVersion: apps/v1, kind: ReplicaSet, name: envoy-kserve-kserve-ingress-gateway-deaaa49b-64f57554d7}
```

<a name="yaml-epp-rs"></a>

### Endpoint Picker ReplicaSet

```yaml
apiVersion: apps/v1
kind: ReplicaSet
metadata:
  name: qwen-kserve-router-scheduler-56c8f876db
  namespace: workshop
  ownerReferences:
    - {apiVersion: apps/v1, kind: Deployment, name: qwen-kserve-router-scheduler}
```

<a name="yaml-epp-pod"></a>

### Endpoint Picker Pod

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: qwen-kserve-router-scheduler-56c8f876db-fhgs7
  namespace: workshop
  ownerReferences:
    - {apiVersion: apps/v1, kind: ReplicaSet, name: qwen-kserve-router-scheduler-56c8f876db}
```

<a name="yaml-tokenizer-rs"></a>

### Tokenizer ReplicaSet

```yaml
apiVersion: apps/v1
kind: ReplicaSet
metadata:
  name: qwen-tokenizer-7848c47f88
  namespace: workshop
  ownerReferences:
    - {apiVersion: apps/v1, kind: Deployment, name: qwen-tokenizer}
```

<a name="yaml-tokenizer-pod"></a>

### Tokenizer Pod

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: qwen-tokenizer-7848c47f88-cxz9q
  namespace: workshop
  ownerReferences:
    - {apiVersion: apps/v1, kind: ReplicaSet, name: qwen-tokenizer-7848c47f88}
```

<a name="yaml-job-group"></a>

### Job-generated native PodGroup

```yaml
apiVersion: scheduling.k8s.io/v1beta1
kind: PodGroup
metadata:
  name: train-workers
  ownerReferences:
    - {apiVersion: batch/v1, kind: Job, name: train}
spec:
  schedulingPolicy: {gang: {minCount: 2}}
  workloadRef:
    workloadName: train-scheduling
    templateName: workers
```

<a name="yaml-job-member"></a>

### Job-generated Pod

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: train-0
  ownerReferences:
    - {apiVersion: batch/v1, kind: Job, name: train}
spec:
  schedulingGroup:
    podGroupName: train-workers
```

<a name="yaml-kai-member"></a>

### KAI Job Pod after grouping

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: kai-gang-hz275
  ownerReferences:
    - {apiVersion: batch/v1, kind: Job, name: kai-gang}
  annotations:
    pod-group-name: pg-kai-gang-example
spec:
  schedulerName: kai-scheduler
```

<a name="yaml-leader-pod-1"></a>

### Second leader Pod

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: engine-1
  namespace: hierarchy-lab
  labels:
    leaderworkerset.sigs.k8s.io/name: engine
    leaderworkerset.sigs.k8s.io/group-index: '1'
  ownerReferences:
    - {apiVersion: apps/v1, kind: StatefulSet, name: engine}
```

<a name="yaml-worker-sts-1"></a>

### Second worker StatefulSet

```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: engine-1
  namespace: hierarchy-lab
  ownerReferences:
    - {apiVersion: v1, kind: Pod, name: engine-1}
```

<a name="yaml-worker-pod-1"></a>

### Second worker Pod

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: engine-1-1
  namespace: hierarchy-lab
  labels:
    leaderworkerset.sigs.k8s.io/name: engine
    leaderworkerset.sigs.k8s.io/group-index: '1'
  ownerReferences:
    - {apiVersion: apps/v1, kind: StatefulSet, name: engine-1}
```

<a name="yaml-headless-service-1"></a>

### Headless Service for replica 1

```yaml
apiVersion: v1
kind: Service
metadata:
  name: engine-1
  ownerReferences:
    - {apiVersion: v1, kind: Pod, name: engine-1}
spec:
  clusterIP: None
  publishNotReadyAddresses: true
  selector:
    leaderworkerset.sigs.k8s.io/name: engine
    leaderworkerset.sigs.k8s.io/group-index: '1'
```

<a name="yaml-prefill-leader-sts"></a>

### Prefill leader StatefulSet

```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: inference-0-9726aca6-prefill
  namespace: hierarchy-lab
  ownerReferences:
    - {apiVersion: leaderworkerset.x-k8s.io/v1, kind: LeaderWorkerSet, name: inference-0-9726aca6-prefill}
```

<a name="yaml-prefill-leader-pod"></a>

### Prefill leader Pod

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: inference-0-9726aca6-prefill-0
  namespace: hierarchy-lab
  labels:
    disaggregatedset.x-k8s.io/name: inference
    disaggregatedset.x-k8s.io/role: prefill
    disaggregatedset.x-k8s.io/slice: '0'
    disaggregatedset.x-k8s.io/revision: 9726aca6
  ownerReferences:
    - {apiVersion: apps/v1, kind: StatefulSet, name: inference-0-9726aca6-prefill}
```

<a name="yaml-prefill-worker-sts"></a>

### Prefill worker StatefulSet

```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: inference-0-9726aca6-prefill-0
  namespace: hierarchy-lab
  ownerReferences:
    - {apiVersion: v1, kind: Pod, name: inference-0-9726aca6-prefill-0}
```

<a name="yaml-prefill-worker-pod"></a>

### Prefill worker Pod

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: inference-0-9726aca6-prefill-0-1
  namespace: hierarchy-lab
  labels:
    disaggregatedset.x-k8s.io/name: inference
    disaggregatedset.x-k8s.io/role: prefill
    disaggregatedset.x-k8s.io/slice: '0'
    disaggregatedset.x-k8s.io/revision: 9726aca6
  ownerReferences:
    - {apiVersion: apps/v1, kind: StatefulSet, name: inference-0-9726aca6-prefill-0}
```

<a name="yaml-decode-leader-sts"></a>

### Decode leader StatefulSet

```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: inference-0-9726aca6-decode
  namespace: hierarchy-lab
  ownerReferences:
    - {apiVersion: leaderworkerset.x-k8s.io/v1, kind: LeaderWorkerSet, name: inference-0-9726aca6-decode}
```

<a name="yaml-decode-leader-pod"></a>

### Decode leader Pod

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: inference-0-9726aca6-decode-0
  namespace: hierarchy-lab
  labels:
    disaggregatedset.x-k8s.io/name: inference
    disaggregatedset.x-k8s.io/role: decode
    disaggregatedset.x-k8s.io/slice: '0'
    disaggregatedset.x-k8s.io/revision: 9726aca6
  ownerReferences:
    - {apiVersion: apps/v1, kind: StatefulSet, name: inference-0-9726aca6-decode}
```

<a name="yaml-decode-worker-sts"></a>

### Decode worker StatefulSet

```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: inference-0-9726aca6-decode-0
  namespace: hierarchy-lab
  ownerReferences:
    - {apiVersion: v1, kind: Pod, name: inference-0-9726aca6-decode-0}
```

<a name="yaml-decode-worker-pod"></a>

### Decode worker Pod

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: inference-0-9726aca6-decode-0-1
  namespace: hierarchy-lab
  labels:
    disaggregatedset.x-k8s.io/name: inference
    disaggregatedset.x-k8s.io/role: decode
    disaggregatedset.x-k8s.io/slice: '0'
    disaggregatedset.x-k8s.io/revision: 9726aca6
  ownerReferences:
    - {apiVersion: apps/v1, kind: StatefulSet, name: inference-0-9726aca6-decode-0}
```

<a name="yaml-decode-lws"></a>

### Decode LeaderWorkerSet

```yaml
apiVersion: leaderworkerset.x-k8s.io/v1
kind: LeaderWorkerSet
metadata:
  name: inference-0-9726aca6-decode
  namespace: hierarchy-lab
  ownerReferences:
    - {apiVersion: disaggregatedset.x-k8s.io/v1, kind: DisaggregatedSet, name: inference}
```

<a name="yaml-decode-role-service"></a>

### Decode revision-aware role Service

```yaml
apiVersion: v1
kind: Service
metadata:
  name: inference-0-9726aca6-decode-prv
  ownerReferences:
    - {apiVersion: disaggregatedset.x-k8s.io/v1, kind: DisaggregatedSet, name: inference}
spec:
  clusterIP: None
  selector:
    disaggregatedset.x-k8s.io/name: inference
    disaggregatedset.x-k8s.io/role: decode
    disaggregatedset.x-k8s.io/slice: '0'
    disaggregatedset.x-k8s.io/revision: 9726aca6
```

<a name="yaml-grove-leader-clique"></a>

### Grove leader clique

```yaml
apiVersion: grove.io/v1beta1
kind: PodClique
metadata:
  name: inference-0-worker-pair-0-leader
  namespace: hierarchy-lab
  ownerReferences:
    - {apiVersion: grove.io/v1beta1, kind: PodCliqueScalingGroup, name: inference-0-worker-pair}
```

<a name="yaml-grove-leader-pod"></a>

### Grove leader Pod

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: inference-0-worker-pair-0-leader-8bmnf
  namespace: hierarchy-lab
  labels:
    app.kubernetes.io/managed-by: grove-operator
    app.kubernetes.io/part-of: inference
    grove.io/podcliqueset-replica-index: '0'
  ownerReferences:
    - {apiVersion: grove.io/v1beta1, kind: PodClique, name: inference-0-worker-pair-0-leader}
```

<a name="yaml-grove-worker-clique"></a>

### Grove worker clique

```yaml
apiVersion: grove.io/v1beta1
kind: PodClique
metadata:
  name: inference-0-worker-pair-0-worker
  namespace: hierarchy-lab
  ownerReferences:
    - {apiVersion: grove.io/v1beta1, kind: PodCliqueScalingGroup, name: inference-0-worker-pair}
```

<a name="yaml-grove-worker-pod"></a>

### Grove worker Pod

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: inference-0-worker-pair-0-worker-9js97
  namespace: hierarchy-lab
  labels:
    app.kubernetes.io/managed-by: grove-operator
    app.kubernetes.io/part-of: inference
    grove.io/podcliqueset-replica-index: '0'
  ownerReferences:
    - {apiVersion: grove.io/v1beta1, kind: PodClique, name: inference-0-worker-pair-0-worker}
```

<a name="yaml-dynamo-pcs"></a>

### Dynamo Grove provider · graph-wide PodCliqueSet

```yaml
apiVersion: grove.io/v1beta1
kind: PodCliqueSet
metadata: {name: text-generation}
spec:
  template:
    cliques:
      - name: frontend
      - name: prefill
      - name: decode
  # Illustrative provider excerpt. Additional fields omitted.
```

<a name="yaml-dynamo-clique"></a>

### Dynamo Grove provider · frontend clique

```yaml
apiVersion: grove.io/v1beta1
kind: PodClique
metadata: {name: text-generation-0-frontend}
spec:
  roleName: frontend
```

<a name="yaml-dynamo-disagg"></a>

### Dynamo DisaggregatedSet provider · role layout

```yaml
apiVersion: disaggregatedset.x-k8s.io/v1
kind: DisaggregatedSet
metadata: {name: text-generation}
spec:
  slices: 1
  roles:
    - name: prefill
    - name: decode
  # Illustrative excerpt. Role templates omitted.
```
