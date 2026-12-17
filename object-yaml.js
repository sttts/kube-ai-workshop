const yamlReference = [
  ['serving', 'KServe inputs and generated workloads', [
    ['isvc', 'LLMInferenceService', `apiVersion: serving.kserve.io/v1alpha2
kind: LLMInferenceService
metadata: {name: qwen, namespace: workshop}
spec:
  baseRefs: [{name: workshop-cpu}]
  model:
    uri: file:///mnt/models
    name: Qwen/Qwen2.5-0.5B-Instruct
  storageInitializer: {enabled: false}
  replicas: 2`],
    ['runtime-preset', 'LLMInferenceServiceConfig', `apiVersion: serving.kserve.io/v1alpha2
kind: LLMInferenceServiceConfig
metadata: {name: workshop-cpu, namespace: workshop}
spec:
  template:
    containers:
      - name: main
        image: docker.io/vllm/vllm-openai-cpu:v0.31.0`],
    ['deployment', 'Deployment', `apiVersion: apps/v1
kind: Deployment
metadata:
  name: qwen-kserve
  ownerReferences:
    - {apiVersion: serving.kserve.io/v1alpha2, kind: LLMInferenceService, name: qwen}
spec:
  replicas: 2
  template: {metadata: {labels: {kserve.io/component: workload}}}`],
    ['replicaset', 'ReplicaSet', `apiVersion: apps/v1
kind: ReplicaSet
metadata:
  ownerReferences:
    - {apiVersion: apps/v1, kind: Deployment, name: qwen-kserve}
spec:
  template:
    metadata:
      labels: {app.kubernetes.io/name: qwen}`],
  ]],
  ['endpoints', 'Pod, Service, EndpointSlice and TLS Secret', [
    ['model-pod', 'Model Pod', `apiVersion: v1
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
      ports: [{containerPort: 8000}]`],
    ['workload-service', 'Model Service', `apiVersion: v1
kind: Service
metadata: {name: qwen-kserve-workload-svc}
spec:
  selector:
    app.kubernetes.io/name: qwen
    app.kubernetes.io/part-of: llminferenceservice
    kserve.io/component: workload
  ports: [{port: 8000, targetPort: 8000}]`],
    ['endpoint-slice', 'EndpointSlice', `apiVersion: discovery.k8s.io/v1
kind: EndpointSlice
metadata:
  labels:
    kubernetes.io/service-name: qwen-kserve-workload-svc
endpoints:
  - conditions: {ready: true}
    targetRef: {kind: Pod, name: qwen-kserve-b99c948b9-ck2w2}`],
    ['serving-secret', 'TLS Secret', `apiVersion: v1
kind: Secret
metadata:
  name: qwen-kserve-self-signed-certs
type: kubernetes.io/tls
# Key material omitted.`],
  ]],
  ['gateway', 'Gateway infrastructure objects', [
    ['gatewayclass', 'GatewayClass', `apiVersion: gateway.networking.k8s.io/v1
kind: GatewayClass
metadata: {name: envoy}
spec:
  controllerName: gateway.envoyproxy.io/gatewayclass-controller`],
    ['gateway', 'Gateway', `apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata: {name: kserve-ingress-gateway, namespace: kserve}
spec:
  gatewayClassName: envoy
  infrastructure:
    parametersRef:
      group: gateway.envoyproxy.io
      kind: EnvoyProxy
      name: workshop-gateway`],
    ['envoyproxy', 'EnvoyProxy', `apiVersion: gateway.envoyproxy.io/v1alpha1
kind: EnvoyProxy
metadata: {name: workshop-gateway, namespace: kserve}
spec:
  provider:
    type: Kubernetes
    kubernetes:
      envoyService: {type: ClusterIP}`],
    ['envoy-deployment', 'Envoy Deployment', `apiVersion: apps/v1
kind: Deployment
metadata:
  namespace: envoy-gateway-system
  labels:
    gateway.envoyproxy.io/owning-gateway-name: kserve-ingress-gateway
    gateway.envoyproxy.io/owning-gateway-namespace: kserve`],
  ]],
  ['routing', 'HTTPRoute, InferencePool and EPP Service', [
    ['httproute', 'HTTPRoute', `apiVersion: gateway.networking.k8s.io/v1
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
          port: 8000`],
    ['pool', 'InferencePool', `apiVersion: inference.networking.k8s.io/v1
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
    port: {number: 9002}`],
    ['epp-service', 'Endpoint Picker Service', `apiVersion: v1
kind: Service
metadata: {name: qwen-epp-service}
spec:
  selector:
    app.kubernetes.io/name: qwen
    app.kubernetes.io/component: llminferenceservice-router-scheduler
  ports: [{port: 9002}]`],
    ['envoy-service', 'Envoy listener Service', `apiVersion: v1
kind: Service
metadata:
  namespace: envoy-gateway-system
  labels:
    gateway.envoyproxy.io/owning-gateway-name: kserve-ingress-gateway
spec:
  type: ClusterIP
  ports: [{port: 80}]`],
  ]],
  ['picker', 'Picker and tokenizer workload objects', [
    ['epp-deployment', 'EPP Deployment', `apiVersion: apps/v1
kind: Deployment
metadata: {name: qwen-kserve-router-scheduler}
spec:
  template:
    spec:
      serviceAccountName: qwen-epp-sa
      containers:
        - name: main
          image: ghcr.io/llm-d/llm-d-router-endpoint-picker:v0.10.0`],
    ['epp-serviceaccount', 'ServiceAccount', `apiVersion: v1
kind: ServiceAccount
metadata:
  name: qwen-epp-sa
  namespace: workshop`],
    ['tokenizer-deployment', 'Tokenizer Deployment', `apiVersion: apps/v1
kind: Deployment
metadata: {name: qwen-tokenizer}
spec:
  template:
    spec:
      containers:
        - name: main
          command: [/bin/bash, -c, 'exec vllm launch render /mnt/models/base --port=8000']
          volumeMounts:
            - {name: workshop-model, mountPath: /mnt/models/base, readOnly: true}`],
    ['tokenizer-service', 'Tokenizer Service', `apiVersion: v1
kind: Service
metadata: {name: qwen-tokenizer}
spec:
  selector:
    app.kubernetes.io/component: tokenizer
    app.kubernetes.io/name: qwen
  ports: [{port: 8000}]`],
  ]],
  ['native', 'Job, Workload, PodGroup and member Pod', [
    ['native-job', 'Job', `apiVersion: batch/v1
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
  # Requires the WorkloadWithJob feature gate.`],
    ['workload', 'Workload with inline PodGroupTemplate', `apiVersion: scheduling.k8s.io/v1beta1
kind: Workload
metadata: {name: train-scheduling}
spec:
  controllerRef: {apiGroup: batch, kind: Job, name: train}
  podGroupTemplates:
    - name: workers
      schedulingPolicy: {gang: {minCount: 2}}`],
    ['native-group', 'PodGroup applied in Lab 30', `apiVersion: scheduling.k8s.io/v1beta1
kind: PodGroup
metadata: {name: worker-gang, namespace: workshop}
spec:
  schedulingPolicy: {gang: {minCount: 2}}`],
    ['member-pod', 'Member Pod', `apiVersion: v1
kind: Pod
metadata: {name: gang-a}
spec:
  schedulingGroup:
    podGroupName: worker-gang
  # nodeName is set when the scheduler binds.`],
  ]],
  ['kai', 'KAI Job, Queue, PodGroup and BindRequest', [
    ['kai-job', 'Job routing pods to KAI', `apiVersion: batch/v1
kind: Job
metadata:
  annotations: {kai.scheduler/batch-min-member: '2'}
spec:
  template:
    metadata:
      labels: {kai.scheduler/queue: default-queue}
    spec: {schedulerName: kai-scheduler}`],
    ['kai-queue', 'KAI Queue', `apiVersion: scheduling.run.ai/v2
kind: Queue
metadata: {name: default-queue}
spec:
  parentQueue: default-parent-queue`],
    ['kai-group', 'KAI PodGroup', `apiVersion: scheduling.run.ai/v2alpha2
kind: PodGroup
metadata:
  name: pg-kai-gang-example
  ownerReferences:
    - {apiVersion: batch/v1, kind: Job, name: kai-gang}
spec:
  queue: default-queue
  minMember: 2`],
    ['kai-bind', 'KAI BindRequest', `apiVersion: scheduling.run.ai/v1alpha2
kind: BindRequest
spec:
  podName: kai-gang-hz275
  selectedNode: kube-ai-workshop-worker2`],
  ]],
  ['kai-controllers', 'KAI controller Deployments', [
    ['kai-grouper-deployment', 'Pod grouper Deployment', `apiVersion: apps/v1
kind: Deployment
metadata: {name: pod-grouper, namespace: kai-scheduler}
spec:
  template:
    spec: {serviceAccountName: pod-grouper}`],
    ['kai-scheduler-deployment', 'KAI scheduler Deployment', `apiVersion: apps/v1
kind: Deployment
metadata: {name: kai-scheduler-default, namespace: kai-scheduler}
spec:
  template:
    spec: {serviceAccountName: scheduler}`],
    ['kai-binder-deployment', 'Binder Deployment', `apiVersion: apps/v1
kind: Deployment
metadata: {name: binder, namespace: kai-scheduler}
spec:
  template:
    spec: {serviceAccountName: binder}`],
  ]],
  ['lws', 'LWS, StatefulSets and leader/worker pods', [
    ['lws', 'LeaderWorkerSet', `apiVersion: leaderworkerset.x-k8s.io/v1
kind: LeaderWorkerSet
metadata: {name: engine}
spec:
  replicas: 2
  networkConfig: {subdomainPolicy: UniquePerReplica}
  leaderWorkerTemplate: {size: 2}`],
    ['leader-sts', 'Leader StatefulSet', `apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: engine
  ownerReferences:
    - {apiVersion: leaderworkerset.x-k8s.io/v1, kind: LeaderWorkerSet, name: engine}
spec: {replicas: 2}`],
    ['worker-sts', 'Worker StatefulSet', `apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: engine-0
  ownerReferences:
    - {apiVersion: v1, kind: Pod, name: engine-0}
spec:
  replicas: 1
  ordinals: {start: 1}`],
    ['headless-service', 'Headless Service for replica 0', `apiVersion: v1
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
    leaderworkerset.sigs.k8s.io/group-index: '0'`],
  ]],
  ['role-objects', 'Pod identity, role ownership and role routing', [
    ['leader-pod', 'Leader Pod', `apiVersion: v1
kind: Pod
metadata:
  name: engine-0
  labels:
    leaderworkerset.sigs.k8s.io/name: engine
    leaderworkerset.sigs.k8s.io/group-index: '0'
  ownerReferences:
    - {apiVersion: apps/v1, kind: StatefulSet, name: engine}`],
    ['worker-pod', 'Worker Pod', `apiVersion: v1
kind: Pod
metadata:
  name: engine-0-1
  labels:
    leaderworkerset.sigs.k8s.io/name: engine
    leaderworkerset.sigs.k8s.io/group-index: '0'
  ownerReferences:
    - {apiVersion: apps/v1, kind: StatefulSet, name: engine-0}`],
    ['role-lws', 'Child LeaderWorkerSet', `apiVersion: leaderworkerset.x-k8s.io/v1
kind: LeaderWorkerSet
metadata:
  name: inference-0-9726aca6-prefill
  ownerReferences:
    - {apiVersion: disaggregatedset.x-k8s.io/v1, kind: DisaggregatedSet, name: inference}`],
    ['role-service', 'Revision-aware role Service', `apiVersion: v1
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
    disaggregatedset.x-k8s.io/revision: 9726aca6`],
  ]],
  ['role-scale', 'DisaggregatedSet, RoleScaler and scale target', [
    ['disagg', 'DisaggregatedSet', `apiVersion: disaggregatedset.x-k8s.io/v1
kind: DisaggregatedSet
metadata: {name: inference}
spec:
  slices: 1
  roles:
    - name: prefill
      spec: {replicas: 1}
    - name: decode
      spec: {replicas: 1}`],
    ['role-scaler', 'Generated RoleScaler', `apiVersion: disaggregatedset.x-k8s.io/v1
kind: DisaggregatedSetRoleScaler
metadata: {name: inference-prefill}
spec:
  replicas: 2`],
    ['scaledobject', 'KEDA ScaledObject target', `apiVersion: keda.sh/v1alpha1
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
        # Example assumes this metric is exported.`],
  ]],
  ['grove-owner', 'Grove workload objects', [
    ['pcs', 'PodCliqueSet', `apiVersion: grove.io/v1beta1
kind: PodCliqueSet
metadata:
  name: inference
  labels: {kai.scheduler/queue: default-queue}
spec:
  replicas: 1
  template:
    podCliqueScalingGroups:
      - {name: worker-pair, cliqueNames: [leader, worker]}`],
    ['pcsg', 'PodCliqueScalingGroup', `apiVersion: grove.io/v1beta1
kind: PodCliqueScalingGroup
spec:
  replicas: 1
  minAvailable: 1`],
    ['clique', 'PodClique', `apiVersion: grove.io/v1beta1
kind: PodClique
spec:
  roleName: frontend
  replicas: 1
  podSpec:
    containers:
      - {name: frontend, image: 'registry.k8s.io/pause:3.10.1'}`],
    ['grove-pod', 'Grove-managed Pod', `apiVersion: v1
kind: Pod
metadata:
  labels:
    app.kubernetes.io/managed-by: grove-operator
    app.kubernetes.io/part-of: inference
    grove.io/podcliqueset-replica-index: '0'
  ownerReferences:
    - {apiVersion: grove.io/v1beta1, kind: PodClique, name: inference-0-frontend}
spec:
  schedulerName: kai-scheduler`],
  ]],
  ['grove-gang', 'Grove scheduling and discovery objects', [
    ['gangmap', 'PodGangMap', `apiVersion: grove.io/v1beta1
kind: PodGangMap
metadata:
  ownerReferences:
    - {apiVersion: grove.io/v1beta1, kind: PodCliqueSet, name: inference}`],
    ['podgang', 'PodGang', `apiVersion: scheduler.grove.io/v1alpha1
kind: PodGang
metadata:
  ownerReferences:
    - {apiVersion: grove.io/v1beta1, kind: PodCliqueSet, name: inference}
spec:
  podgroups:
    - name: inference-0-frontend
      minReplicas: 1
      podReferences: [{name: inference-0-frontend-bssj6, namespace: hierarchy-lab}]`],
    ['grove-service', 'Grove headless Service', `apiVersion: v1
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
    grove.io/podcliqueset-replica-index: '0'`],
    ['grove-kai-group', 'Grove-generated KAI PodGroup', `apiVersion: scheduling.run.ai/v2alpha2
kind: PodGroup
metadata: {name: grove-inference-0}
spec:
  queue: default-queue
  subGroups:
    - {name: podgang-1797510447658624677, minSubGroup: 3}
    - name: inference-0-frontend-1797510447658624677
      parent: podgang-1797510447658624677
      minMember: 1`],
  ]],
  ['dra-inventory', 'DRA driver, inventory and class', [
    ['dra-driver', 'DRA driver DaemonSet', `apiVersion: apps/v1
kind: DaemonSet
metadata: {name: dra-example-driver-kubeletplugin}
spec:
  template:
    spec:
      containers:
        - name: plugin
          image: registry.k8s.io/dra-example-driver/dra-example-driver:v0.5.0`],
    ['resource-slice', 'ResourceSlice', `apiVersion: resource.k8s.io/v1
kind: ResourceSlice
spec:
  driver: gpu.example.com
  nodeName: kube-ai-workshop-worker
  pool: {name: kube-ai-workshop-worker, generation: 1, resourceSliceCount: 1}
  devices:
    - name: gpu-0
      capacity:
        memory: {value: 80Gi}`],
    ['device-class', 'DeviceClass', `apiVersion: resource.k8s.io/v1
kind: DeviceClass
metadata: {name: gpu.example.com}
spec:
  selectors:
    - cel:
        expression: device.driver == 'gpu.example.com'`],
    ['node', 'Node', `apiVersion: v1
kind: Node
metadata:
  name: kube-ai-workshop-worker
  labels:
    workshop.local/worker: 'true'`],
  ]],
  ['dra-claims', 'DRA claim request and allocation', [
    ['claim-template', 'ResourceClaimTemplate', `apiVersion: resource.k8s.io/v1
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
                    device.capacity['gpu.example.com'].memory.compareTo(quantity('10Gi')) >= 0`],
    ['resource-claim', 'Allocated ResourceClaim', `apiVersion: resource.k8s.io/v1
kind: ResourceClaim
status:
  allocation:
    devices:
      results:
        - {request: gpu, driver: gpu.example.com,
           pool: kube-ai-workshop-worker, device: gpu-0}
  reservedFor:
    - {resource: pods, name: dra-client, uid: '<pod-uid>'}`],
  ]],
  ['dra-consumption', 'DRA claims in Pods and PodGroups', [
    ['dra-pod', 'Pod and container references', `apiVersion: v1
kind: Pod
metadata: {name: dra-client}
spec:
  resourceClaims:
    - name: model-device
      resourceClaimTemplateName: demo-device
  containers:
    - name: client
      resources: {claims: [{name: model-device}]}`],
    ['dra-podgroup', 'Shared PodGroup claim with its feature gate', `apiVersion: scheduling.k8s.io/v1beta1
kind: PodGroup
spec:
  resourceClaims:
    - name: model-device
      resourceClaimTemplateName: demo-device
# Members consuming it use an identical claim entry.`],
  ]],
  ['dynamo', 'Dynamo graph resources', [
    ['dynamo-graph', 'DynamoGraphDeployment', `apiVersion: nvidia.com/v1beta1
kind: DynamoGraphDeployment
metadata: {name: text-generation}
spec:
  backendFramework: vllm
  # Illustrative excerpt from the Dynamo v1.7.1 API.
  components:
    - {name: frontend, type: frontend}
    - {name: prefill, type: prefill}
    - {name: decode, type: decode}`],
    ['dynamo-component', 'Generated DynamoComponentDeployment', `apiVersion: nvidia.com/v1beta1
kind: DynamoComponentDeployment
metadata:
  ownerReferences:
    - {apiVersion: nvidia.com/v1beta1, kind: DynamoGraphDeployment, name: text-generation}
spec:
  type: prefill
  replicas: 1`],
  ]],
  ['generated-owners', 'Generated objects on the graph paths', [
    ['envoy-rs', 'Envoy ReplicaSet', `apiVersion: apps/v1
kind: ReplicaSet
metadata:
  name: envoy-kserve-kserve-ingress-gateway-deaaa49b-64f57554d7
  namespace: envoy-gateway-system
  ownerReferences:
    - {apiVersion: apps/v1, kind: Deployment, name: envoy-kserve-kserve-ingress-gateway-deaaa49b}`],
    ['envoy-pod', 'Envoy Pod', `apiVersion: v1
kind: Pod
metadata:
  name: envoy-kserve-kserve-ingress-gateway-deaaa49b-64f57554d7-xhpsr
  namespace: envoy-gateway-system
  ownerReferences:
    - {apiVersion: apps/v1, kind: ReplicaSet, name: envoy-kserve-kserve-ingress-gateway-deaaa49b-64f57554d7}`],
    ['epp-rs', 'Endpoint Picker ReplicaSet', `apiVersion: apps/v1
kind: ReplicaSet
metadata:
  name: qwen-kserve-router-scheduler-56c8f876db
  namespace: workshop
  ownerReferences:
    - {apiVersion: apps/v1, kind: Deployment, name: qwen-kserve-router-scheduler}`],
    ['epp-pod', 'Endpoint Picker Pod', `apiVersion: v1
kind: Pod
metadata:
  name: qwen-kserve-router-scheduler-56c8f876db-fhgs7
  namespace: workshop
  ownerReferences:
    - {apiVersion: apps/v1, kind: ReplicaSet, name: qwen-kserve-router-scheduler-56c8f876db}`],
    ['tokenizer-rs', 'Tokenizer ReplicaSet', `apiVersion: apps/v1
kind: ReplicaSet
metadata:
  name: qwen-tokenizer-7848c47f88
  namespace: workshop
  ownerReferences:
    - {apiVersion: apps/v1, kind: Deployment, name: qwen-tokenizer}`],
    ['tokenizer-pod', 'Tokenizer Pod', `apiVersion: v1
kind: Pod
metadata:
  name: qwen-tokenizer-7848c47f88-cxz9q
  namespace: workshop
  ownerReferences:
    - {apiVersion: apps/v1, kind: ReplicaSet, name: qwen-tokenizer-7848c47f88}`],
    ['job-group', 'Job-generated native PodGroup', `apiVersion: scheduling.k8s.io/v1beta1
kind: PodGroup
metadata:
  name: train-workers
  ownerReferences:
    - {apiVersion: batch/v1, kind: Job, name: train}
spec:
  schedulingPolicy: {gang: {minCount: 2}}
  workloadRef:
    workloadName: train-scheduling
    templateName: workers`],
    ['job-member', 'Job-generated Pod', `apiVersion: v1
kind: Pod
metadata:
  name: train-0
  ownerReferences:
    - {apiVersion: batch/v1, kind: Job, name: train}
spec:
  schedulingGroup:
    podGroupName: train-workers`],
    ['kai-member', 'KAI Job Pod after grouping', `apiVersion: v1
kind: Pod
metadata:
  name: kai-gang-hz275
  ownerReferences:
    - {apiVersion: batch/v1, kind: Job, name: kai-gang}
  annotations:
    pod-group-name: pg-kai-gang-example
spec:
  schedulerName: kai-scheduler`],
    ['leader-pod-1', 'Second leader Pod', `apiVersion: v1
kind: Pod
metadata:
  name: engine-1
  namespace: hierarchy-lab
  labels:
    leaderworkerset.sigs.k8s.io/name: engine
    leaderworkerset.sigs.k8s.io/group-index: '1'
  ownerReferences:
    - {apiVersion: apps/v1, kind: StatefulSet, name: engine}`],
    ['worker-sts-1', 'Second worker StatefulSet', `apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: engine-1
  namespace: hierarchy-lab
  ownerReferences:
    - {apiVersion: v1, kind: Pod, name: engine-1}`],
    ['worker-pod-1', 'Second worker Pod', `apiVersion: v1
kind: Pod
metadata:
  name: engine-1-1
  namespace: hierarchy-lab
  labels:
    leaderworkerset.sigs.k8s.io/name: engine
    leaderworkerset.sigs.k8s.io/group-index: '1'
  ownerReferences:
    - {apiVersion: apps/v1, kind: StatefulSet, name: engine-1}`],
    ['headless-service-1', 'Headless Service for replica 1', `apiVersion: v1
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
    leaderworkerset.sigs.k8s.io/group-index: '1'`],
    ['prefill-leader-sts', 'Prefill leader StatefulSet', `apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: inference-0-9726aca6-prefill
  namespace: hierarchy-lab
  ownerReferences:
    - {apiVersion: leaderworkerset.x-k8s.io/v1, kind: LeaderWorkerSet, name: inference-0-9726aca6-prefill}`],
    ['prefill-leader-pod', 'Prefill leader Pod', `apiVersion: v1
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
    - {apiVersion: apps/v1, kind: StatefulSet, name: inference-0-9726aca6-prefill}`],
    ['prefill-worker-sts', 'Prefill worker StatefulSet', `apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: inference-0-9726aca6-prefill-0
  namespace: hierarchy-lab
  ownerReferences:
    - {apiVersion: v1, kind: Pod, name: inference-0-9726aca6-prefill-0}`],
    ['prefill-worker-pod', 'Prefill worker Pod', `apiVersion: v1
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
    - {apiVersion: apps/v1, kind: StatefulSet, name: inference-0-9726aca6-prefill-0}`],
    ['decode-leader-sts', 'Decode leader StatefulSet', `apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: inference-0-9726aca6-decode
  namespace: hierarchy-lab
  ownerReferences:
    - {apiVersion: leaderworkerset.x-k8s.io/v1, kind: LeaderWorkerSet, name: inference-0-9726aca6-decode}`],
    ['decode-leader-pod', 'Decode leader Pod', `apiVersion: v1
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
    - {apiVersion: apps/v1, kind: StatefulSet, name: inference-0-9726aca6-decode}`],
    ['decode-worker-sts', 'Decode worker StatefulSet', `apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: inference-0-9726aca6-decode-0
  namespace: hierarchy-lab
  ownerReferences:
    - {apiVersion: v1, kind: Pod, name: inference-0-9726aca6-decode-0}`],
    ['decode-worker-pod', 'Decode worker Pod', `apiVersion: v1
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
    - {apiVersion: apps/v1, kind: StatefulSet, name: inference-0-9726aca6-decode-0}`],
    ['decode-lws', 'Decode LeaderWorkerSet', `apiVersion: leaderworkerset.x-k8s.io/v1
kind: LeaderWorkerSet
metadata:
  name: inference-0-9726aca6-decode
  namespace: hierarchy-lab
  ownerReferences:
    - {apiVersion: disaggregatedset.x-k8s.io/v1, kind: DisaggregatedSet, name: inference}`],
    ['decode-role-service', 'Decode revision-aware role Service', `apiVersion: v1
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
    disaggregatedset.x-k8s.io/revision: 9726aca6`],
    ['grove-leader-clique', 'Grove leader clique', `apiVersion: grove.io/v1beta1
kind: PodClique
metadata:
  name: inference-0-worker-pair-0-leader
  namespace: hierarchy-lab
  ownerReferences:
    - {apiVersion: grove.io/v1beta1, kind: PodCliqueScalingGroup, name: inference-0-worker-pair}`],
    ['grove-leader-pod', 'Grove leader Pod', `apiVersion: v1
kind: Pod
metadata:
  name: inference-0-worker-pair-0-leader-8bmnf
  namespace: hierarchy-lab
  labels:
    app.kubernetes.io/managed-by: grove-operator
    app.kubernetes.io/part-of: inference
    grove.io/podcliqueset-replica-index: '0'
  ownerReferences:
    - {apiVersion: grove.io/v1beta1, kind: PodClique, name: inference-0-worker-pair-0-leader}`],
    ['grove-worker-clique', 'Grove worker clique', `apiVersion: grove.io/v1beta1
kind: PodClique
metadata:
  name: inference-0-worker-pair-0-worker
  namespace: hierarchy-lab
  ownerReferences:
    - {apiVersion: grove.io/v1beta1, kind: PodCliqueScalingGroup, name: inference-0-worker-pair}`],
    ['grove-worker-pod', 'Grove worker Pod', `apiVersion: v1
kind: Pod
metadata:
  name: inference-0-worker-pair-0-worker-9js97
  namespace: hierarchy-lab
  labels:
    app.kubernetes.io/managed-by: grove-operator
    app.kubernetes.io/part-of: inference
    grove.io/podcliqueset-replica-index: '0'
  ownerReferences:
    - {apiVersion: grove.io/v1beta1, kind: PodClique, name: inference-0-worker-pair-0-worker}`],
    ['dynamo-pcs', 'Dynamo Grove provider · graph-wide PodCliqueSet', `apiVersion: grove.io/v1beta1
kind: PodCliqueSet
metadata: {name: text-generation}
spec:
  template:
    cliques:
      - name: frontend
      - name: prefill
      - name: decode
  # Illustrative provider excerpt. Additional fields omitted.`],
    ['dynamo-clique', 'Dynamo Grove provider · frontend clique', `apiVersion: grove.io/v1beta1
kind: PodClique
metadata: {name: text-generation-0-frontend}
spec:
  roleName: frontend`],
    ['dynamo-disagg', 'Dynamo DisaggregatedSet provider · role layout', `apiVersion: disaggregatedset.x-k8s.io/v1
kind: DisaggregatedSet
metadata: {name: text-generation}
spec:
  slices: 1
  roles:
    - name: prefill
    - name: decode
  # Illustrative excerpt. Role templates omitted.`],
  ]],
];

const yamlReferenceUrl = 'https://github.com/sttts/kube-ai-workshop/blob/main/YAML-REFERENCE.md';

function mountYamlInspector() {
  const snippets = new Map(yamlReference.flatMap(([, , examples]) =>
    examples.map(([key, label, yaml]) => [key, { label, yaml }])));
  const dialog = document.querySelector('.yaml-inspector');
  const title = dialog.querySelector('h2');
  const code = dialog.querySelector('code');
  const status = dialog.querySelector('.copy-status');
  const referenceLink = dialog.querySelector('[data-yaml-reference]');

  for (const node of document.querySelectorAll('.graph-node[data-yaml]')) {
    const snippet = snippets.get(node.dataset.yaml);
    if (!snippet) throw new Error(`Unknown YAML reference: ${node.dataset.yaml}`);
    node.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      node.closest('section').dispatchEvent(new Event('slidepause'));
      title.textContent = snippet.label;
      code.textContent = snippet.yaml;
      status.textContent = '';
      referenceLink.href = node.href;
      dialog.showModal();
    });
  }
  dialog.querySelector('[data-action="copy-yaml"]').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      status.textContent = 'YAML copied.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      status.textContent = 'YAML selected. Copy it with your keyboard.';
    }
  });
}

if (typeof module !== 'undefined') module.exports = yamlReference;
