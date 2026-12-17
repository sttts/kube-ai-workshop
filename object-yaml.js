const yamlReference = [
  ['serving', 'KServe inputs and generated workloads', [
    ['lab10-service', 'Lab 10 LLMInferenceService', `apiVersion: serving.kserve.io/v1alpha2
kind: LLMInferenceService
metadata: {name: qwen, namespace: workshop}
spec:
  baseRefs: [{name: workshop-cpu}]
  model:
    uri: file:///mnt/models
    name: Qwen/Qwen2.5-0.5B-Instruct
  storageInitializer: {enabled: false}
  replicas: 1
status:
  appliedConfigs:
    - {name: kserve-config-llm-template, namespace: kserve, source: Preset}
    - {name: workshop-cpu, namespace: workshop, source: UserRef}
  workloads:
    primary: {apiGroup: apps, kind: Deployment, name: qwen-kserve, readyReplicas: 1}
    service: {kind: Service, name: qwen-kserve-workload-svc}`],
    ['lab10-template', 'Built-in KServe single-node workload preset', `apiVersion: serving.kserve.io/v1alpha2
kind: LLMInferenceServiceConfig
metadata:
  name: kserve-config-llm-template
  namespace: kserve
spec:
  template:
    containers:
      - name: main
        command: [/bin/bash, -c, "... KServe Go template ...", --]
        readinessProbe:
          httpGet: {path: /health, port: 8000}`],
    ['isvc', 'Lab 20 LLMInferenceService (routing enabled)', `apiVersion: serving.kserve.io/v1alpha2
kind: LLMInferenceService
metadata: {name: qwen, namespace: workshop}
spec:
  baseRefs: [{name: workshop-cpu}]
  model:
    uri: file:///mnt/models
    name: Qwen/Qwen2.5-0.5B-Instruct
  storageInitializer: {enabled: false}
  replicas: 2
  router:
    route: {}
    scheduler:
      tokenizer: {template: {}}
    # Lab 20 adds the tokenizer Pod template.`],
    ['runtime-preset', 'LLMInferenceServiceConfig', `apiVersion: serving.kserve.io/v1alpha2
kind: LLMInferenceServiceConfig
metadata: {name: workshop-cpu, namespace: workshop}
spec:
  template:
    containers:
      - name: main
        image: docker.io/vllm/vllm-openai-cpu:v0.31.0
        volumeMounts:
          - {name: workshop-model, mountPath: /mnt/models, readOnly: true}
    volumes:
      - name: workshop-model
        hostPath:
          path: /opt/workshop/models/qwen2.5-0.5b-instruct
          type: Directory`],
    ['deployment', 'Deployment', `apiVersion: apps/v1
kind: Deployment
metadata:
  name: qwen-kserve
  ownerReferences:
    - {apiVersion: serving.kserve.io/v1alpha2, kind: LLMInferenceService, name: qwen}
spec:
  replicas: 1
  selector:
    matchLabels: {app.kubernetes.io/name: qwen, kserve.io/component: workload}
  template:
    metadata:
      labels: {app.kubernetes.io/name: qwen, kserve.io/component: workload}
    spec:
      containers:
        - {name: main, image: docker.io/vllm/vllm-openai-cpu:v0.31.0}
  # Selector and Pod template excerpt.`],
    ['replicaset', 'ReplicaSet', `apiVersion: apps/v1
kind: ReplicaSet
metadata:
  name: qwen-kserve-845b7b8f54
  namespace: workshop
  ownerReferences:
    - {apiVersion: apps/v1, kind: Deployment, name: qwen-kserve}
spec:
  replicas: 1
  selector:
    matchLabels: {app.kubernetes.io/name: qwen, pod-template-hash: 845b7b8f54}
  template:
    metadata:
      labels: {app.kubernetes.io/name: qwen, pod-template-hash: 845b7b8f54}
  # Selector and Pod template excerpt.`],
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
metadata:
  name: qwen-kserve-workload-svc
  namespace: workshop
  ownerReferences:
    - {apiVersion: serving.kserve.io/v1alpha2, kind: LLMInferenceService, name: qwen}
spec:
  type: ClusterIP
  selector:
    app.kubernetes.io/name: qwen
    app.kubernetes.io/part-of: llminferenceservice
    kserve.io/component: workload
  ports: [{name: http, appProtocol: http, port: 8000, targetPort: 8000}]`],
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
  namespace: workshop
  ownerReferences:
    - {apiVersion: serving.kserve.io/v1alpha2, kind: LLMInferenceService, name: qwen}
type: kubernetes.io/tls
# Key material omitted.`],
    ['lab10-sa', 'Namespace ServiceAccount', `apiVersion: v1
kind: ServiceAccount
metadata: {name: default, namespace: workshop}`],
    ['lab10-root-ca', 'Namespace CA ConfigMap', `apiVersion: v1
kind: ConfigMap
metadata: {name: kube-root-ca.crt, namespace: workshop}
data:
  ca.crt: "... cluster CA certificate ..."`],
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
    - name: v1-chat-completions-path
      matches:
        - path: {type: PathPrefix, value: /workshop/qwen/v1/chat/completions}
      filters:
        - type: URLRewrite
          urlRewrite:
            path: {type: ReplacePrefixMatch, replacePrefixMatch: /v1/chat/completions}
      backendRefs:
        - group: inference.networking.k8s.io
          kind: InferencePool
          name: qwen-inference-pool
          port: 8000
    - name: v1-catch-all-path
      matches:
        - path: {type: PathPrefix, value: /workshop/qwen}
      filters:
        - type: URLRewrite
          urlRewrite:
            path: {type: ReplacePrefixMatch, replacePrefixMatch: /}
      backendRefs:
        - {kind: Service, name: qwen-kserve-workload-svc, port: 8000}`],
    ['pool', 'InferencePool', `apiVersion: inference.networking.k8s.io/v1
kind: InferencePool
metadata: {name: qwen-inference-pool, namespace: workshop}
spec:
  selector:
    matchLabels:
      app.kubernetes.io/name: qwen
      app.kubernetes.io/part-of: llminferenceservice
      kserve.io/component: workload
  targetPorts: [{number: 8000}]
  appProtocol: http
  endpointPickerRef:
    group: ""
    kind: Service
    name: qwen-epp-service
    port: {number: 9002}
    failureMode: FailOpen`],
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
  template:
    spec:
      # containers and restartPolicy omitted
  # Requires the WorkloadWithJob feature gate.`],
    ['workload', 'Workload with inline PodGroupTemplate', `apiVersion: scheduling.k8s.io/v1beta1
kind: Workload
# Schematic name with a controller-generated suffix.
metadata: {name: train-GENERATED}
spec:
  controllerRef: {apiGroup: batch, kind: Job, name: train}
  podGroupTemplates:
    - name: train-pgt-0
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
  ['ds-updates', 'DisaggregatedSet leaders, rollout budgets and revision screening', [
    ['ds-leader-template', 'Serving leader and private worker Pod templates', `apiVersion: disaggregatedset.x-k8s.io/v1
kind: DisaggregatedSet
metadata: {name: qwen-pd}
spec:
  slices: 1
  roles:
    - name: prefill
      spec:
        replicas: 2
        leaderWorkerTemplate:
          size: 2
          leaderTemplate:
            metadata:
              labels: {llm-d.ai/role: prefill}
            # spec: HTTP-serving leader container and rank 0
          workerTemplate:
            # spec: worker container and distributed rendezvous
        rolloutStrategy:
          rollingUpdateConfiguration:
            maxSurge: 1
            maxUnavailable: 0
    # Decode uses its own role label, replicas: 4 and maxSurge: 2.`],
    ['ds-serving-pool', 'InferencePool selects only group leaders', `apiVersion: inference.networking.k8s.io/v1
kind: InferencePool
metadata: {name: qwen-pd}
spec:
  selector:
    matchLabels:
      disaggregatedset.x-k8s.io/name: qwen-pd
      leaderworkerset.sigs.k8s.io/worker-index: '0'
  targetPorts: [{number: 8000}]
  endpointPickerRef:
    name: qwen-pd-epp
    port: {number: 9002}`],
    ['ds-rollout-screener', 'llm-d v0.10.0 top-level rollout screener', `apiVersion: llm-d.ai/v1alpha1
kind: EndpointPickerConfig
plugins:
  - type: disaggregatedset-rollout-screener
    name: rollout-screener
    parameters:
      scope:
        labelSelector: >-
          disaggregatedset.x-k8s.io/name=qwen-pd,
          leaderworkerset.sigs.k8s.io/worker-index=0
      revisionGating:
        mode: max-role
        requireRoles:
          values: [prefill, decode]
# Keep the existing P/D profiles and role filters.`],
  ]],
  ['role-scale', 'DisaggregatedSet role autoscaling with KEDA', [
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
    ['keda-disagg', 'DisaggregatedSet with an externally scaled prefill role', `apiVersion: disaggregatedset.x-k8s.io/v1
kind: DisaggregatedSet
metadata: {name: inference, namespace: hierarchy-lab}
spec:
  slices: 1
  roles:
    - name: prefill
      scaling: {mode: External}
      spec:
        leaderWorkerTemplate:
          size: 2 # leader + worker
          # Pod templates omitted
    - name: decode
      spec:
        replicas: 1 # Static
        # leaderWorkerTemplate omitted`],
    ['role-scaler', 'Generated RoleScaler · reads and writes through /scale', `apiVersion: disaggregatedset.x-k8s.io/v1
kind: DisaggregatedSetRoleScaler
metadata:
  name: inference-prefill
  namespace: hierarchy-lab
  ownerReferences:
    - {apiVersion: disaggregatedset.x-k8s.io/v1, kind: DisaggregatedSet, name: inference}
spec:
  replicas: 3 # desired LWS groups
status:
  replicas: 1 # observed LWS groups, independent of readiness
  # The controller also reports the leader-only selector here.`],
    ['scaledobject', 'KEDA ScaledObject · Prometheus queue per prefill group', `apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata: {name: prefill-queue, namespace: hierarchy-lab}
spec:
  scaleTargetRef:
    apiVersion: disaggregatedset.x-k8s.io/v1
    kind: DisaggregatedSetRoleScaler
    name: inference-prefill
  minReplicaCount: 1
  maxReplicaCount: 4
  triggers:
    - type: prometheus
      metricType: AverageValue
      metadata:
        serverAddress: http://prometheus.monitoring.svc:9090
        query: >-
          sum(vllm:num_requests_waiting{
            job="prefill-leaders"
          })
        threshold: '8'
        ignoreNullValues: 'false'`],
    ['keda-hpa', 'Generated HPA · external metric target', `apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: keda-hpa-prefill-queue
  namespace: hierarchy-lab
  ownerReferences:
    - {apiVersion: keda.sh/v1alpha1, kind: ScaledObject, name: prefill-queue}
spec:
  scaleTargetRef:
    apiVersion: disaggregatedset.x-k8s.io/v1
    kind: DisaggregatedSetRoleScaler
    name: inference-prefill
  minReplicas: 1
  maxReplicas: 4
  metrics:
    - type: External
      external:
        metric:
          name: s0-prometheus # example generated name
          selector:
            matchLabels: {scaledobject.keda.sh/name: prefill-queue}
        target:
          type: AverageValue
          averageValue: '8'`],
    ['keda-metrics-api', 'KEDA aggregated metrics API registration', `apiVersion: apiregistration.k8s.io/v1
kind: APIService
metadata: {name: v1beta1.external.metrics.k8s.io}
spec:
  group: external.metrics.k8s.io
  version: v1beta1
  service:
    name: keda-metrics-apiserver
    namespace: keda`],
    ['keda-operator', 'KEDA operator Deployment · metrics gRPC server', `apiVersion: apps/v1
kind: Deployment
metadata: {name: keda-operator, namespace: keda}
spec:
  template:
    spec:
      containers:
        - name: keda-operator
          image: ghcr.io/kedacore/keda:2.19.0
          # The operator serves scaler metrics over gRPC.`],
    ['keda-prometheus-service', 'Example Prometheus Service used by the trigger', `apiVersion: v1
kind: Service
metadata: {name: prometheus, namespace: monitoring}
spec:
  selector: {app: prometheus}
  ports:
    - {name: http, port: 9090, targetPort: 9090}
  # A separate Prometheus scrape job discovers the prefill leaders.`],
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
metadata:
  name: text-generation
  annotations:
    nvidia.com/enable-grove: 'false'
    nvidia.com/enable-disaggregatedset: 'true'
spec:
  backendFramework: vllm
  components:
    - {name: frontend, type: frontend}
    - {name: prefill, type: prefill, multinode: {nodeCount: 2}}
    - {name: decode, type: decode, multinode: {nodeCount: 2}}
  # DisaggregatedSet opt-in example. Component Pod templates omitted.`],
    ['dynamo-component', 'Generated DynamoComponentDeployment', `apiVersion: nvidia.com/v1beta1
kind: DynamoComponentDeployment
metadata:
  ownerReferences:
    - {apiVersion: nvidia.com/v1beta1, kind: DynamoGraphDeployment, name: text-generation}
spec:
  name: frontend
  type: frontend
  replicas: 1
  # Aux frontend for the DisaggregatedSet provider. Pod template omitted.`],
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
    ['dynamo-pcs', 'Dynamo Grove provider · graph-wide PodCliqueSet', `apiVersion: grove.io/v1alpha1
kind: PodCliqueSet
metadata: {name: text-generation}
spec:
  template:
    cliques:
      - name: frontend
      - name: prefill
      - name: decode
  # Illustrative provider excerpt. Additional fields omitted.`],
    ['dynamo-clique', 'Dynamo Grove provider · frontend clique', `apiVersion: grove.io/v1alpha1
kind: PodClique
metadata: {name: text-generation-0-frontend}
spec:
  roleName: frontend`],
    ['dynamo-frontend-deploy', 'Dynamo frontend Deployment · excerpt', `apiVersion: apps/v1
kind: Deployment
metadata:
  ownerReferences:
    - {apiVersion: nvidia.com/v1beta1, kind: DynamoComponentDeployment, name: text-generation-frontend}
spec:
  template:
    spec:
      containers:
        - name: main # frontend image and args omitted`],
    ['dynamo-frontend-rs', 'Dynamo frontend ReplicaSet · excerpt', `apiVersion: apps/v1
kind: ReplicaSet
metadata:
  ownerReferences:
    - {apiVersion: apps/v1, kind: Deployment, name: text-generation-frontend}`],
    ['dynamo-frontend-pod', 'Dynamo frontend Pod · excerpt', `apiVersion: v1
kind: Pod
metadata:
  ownerReferences:
    - {apiVersion: apps/v1, kind: ReplicaSet, name: text-generation-frontend-REVISION}
  # REVISION represents the Deployment's pod template hash.`],
    ['dynamo-clique-pod', 'Dynamo Grove frontend Pod · excerpt', `apiVersion: v1
kind: Pod
metadata:
  ownerReferences:
    - {apiVersion: grove.io/v1alpha1, kind: PodClique, name: text-generation-0-frontend}`],
    ['dynamo-role-lws', 'Generated prefill LeaderWorkerSet · excerpt', `apiVersion: leaderworkerset.x-k8s.io/v1
kind: LeaderWorkerSet
metadata:
  ownerReferences:
    - {apiVersion: disaggregatedset.x-k8s.io/v1, kind: DisaggregatedSet, name: text-generation}
  labels:
    disaggregatedset.x-k8s.io/name: text-generation
    disaggregatedset.x-k8s.io/role: prefill`],
    ['dynamo-role-sts', 'Prefill leader StatefulSet · excerpt', `apiVersion: apps/v1
kind: StatefulSet
metadata:
  ownerReferences:
    - {apiVersion: leaderworkerset.x-k8s.io/v1, kind: LeaderWorkerSet, name: text-generation-0-REVISION-prefill}
  # The worker StatefulSet is owned by a leader Pod.`],
    ['dynamo-role-pod', 'Prefill leader Pod · excerpt', `apiVersion: v1
kind: Pod
metadata:
  ownerReferences:
    - {apiVersion: apps/v1, kind: StatefulSet, name: text-generation-0-REVISION-prefill}`],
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
  ['two-pod-tp2', 'Bare vLLM · one TP replica across two Pods', [
    ['tp2-service', 'Headless Service · rank-0 discovery', `apiVersion: v1
kind: Service
metadata: {name: tp2-rendezvous, namespace: workshop}
spec:
  clusterIP: None
  publishNotReadyAddresses: true
  selector:
    app.kubernetes.io/name: qwen-tp2
    workshop.local/rank: "0"
  ports:
    - {name: rendezvous, port: 29501, targetPort: rendezvous}`],
    ['tp2-slice', 'Generated EndpointSlice · rank-0 address', `apiVersion: discovery.k8s.io/v1
kind: EndpointSlice
metadata:
  namespace: workshop
  labels:
    kubernetes.io/service-name: tp2-rendezvous
  ownerReferences:
    - {apiVersion: v1, kind: Service, name: tp2-rendezvous}
addressType: IPv4
ports:
  - {name: rendezvous, port: 29501, protocol: TCP}
endpoints:
  - addresses: [10.244.1.20]  # Illustrative Pod IP
    targetRef: {kind: Pod, name: qwen-tp2-leader, namespace: workshop}`],
    ['tp2-leader', 'TP=2 · leader Pod args', `apiVersion: v1
kind: Pod
metadata:
  name: qwen-tp2-leader
  namespace: workshop
  labels: {app.kubernetes.io/name: qwen-tp2, workshop.local/rank: "0"}
spec:
  containers:
    - name: vllm
      command: [vllm, serve]
      args:
        - /mnt/models
        - --distributed-executor-backend=mp
        - --tensor-parallel-size=2
        - --nnodes=2
        - --node-rank=0
        - --master-addr=tp2-rendezvous
        - --master-port=29501`],
    ['tp2-follower', 'TP=2 · follower Pod args', `apiVersion: v1
kind: Pod
metadata:
  name: qwen-tp2-follower
  namespace: workshop
  labels: {app.kubernetes.io/name: qwen-tp2, workshop.local/rank: "1"}
spec:
  containers:
    - name: vllm
      command: [vllm, serve]
      args:
        - /mnt/models
        - --distributed-executor-backend=mp
        - --tensor-parallel-size=2
        - --nnodes=2
        - --node-rank=1
        - --master-addr=tp2-rendezvous
        - --master-port=29501
        - --headless`],
  ]],
  ['lab10-observed', 'Lab 10 observed workload', [
    ['lab10-pod', 'Lab 10 generated Pod · complete spec', `# Observed after applying labs/10-serve with KServe v0.21.0 on kind.
# Namespace normalized to workshop. API bookkeeping and status omitted.
apiVersion: v1
kind: Pod
metadata:
  name: qwen-kserve-845b7b8f54-7gpnc
  generateName: qwen-kserve-845b7b8f54-
  namespace: workshop
  labels:
    app.kubernetes.io/component: llminferenceservice-workload
    app.kubernetes.io/name: qwen
    app.kubernetes.io/part-of: llminferenceservice
    kserve.io/component: workload
    llm-d.ai/role: both
    pod-template-hash: 845b7b8f54
  ownerReferences:
    - apiVersion: apps/v1
      blockOwnerDeletion: true
      controller: true
      kind: ReplicaSet
      name: qwen-kserve-845b7b8f54
      uid: 55191468-8a04-4f8c-b37f-80ac7c00859d
spec:
  containers:
    - command:
        - /bin/bash
        - -c
        - |-
          if [ "$KSERVE_INFER_ROCE" = "true" ]; then
            echo "Trying to infer RoCE configs ... "
            grep -H . /sys/class/infiniband/*/ports/*/gids/* 2>/dev/null
            grep -H . /sys/class/infiniband/*/ports/*/gid_attrs/types/* 2>/dev/null

            cat /proc/driver/nvidia/params

            KSERVE_INFER_IB_GID_INDEX_GREP=\${KSERVE_INFER_IB_GID_INDEX_GREP:-"RoCE v2"}

            echo "[Infer RoCE] Discovering active HCAs ..."
            active_hcas=()
            # Loop through all mlx5 devices found in sysfs
            for hca_dir in /sys/class/infiniband/mlx5_*; do
                # Ensure it's a directory before proceeding
                if [ -d "$hca_dir" ]; then
                    hca_name=$(basename "$hca_dir")
                    port_state_file="$hca_dir/ports/1/state" # Assume port 1
                    type_file="$hca_dir/ports/1/gid_attrs/types/*"

                    echo "[Infer RoCE] Check if the port state file \${port_state_file} exists and contains 'ACTIVE'"
                    if [ -f "$port_state_file" ] && grep -q "ACTIVE" "$port_state_file" && grep -q "\${KSERVE_INFER_IB_GID_INDEX_GREP}" \${type_file} 2>/dev/null; then
                        echo "[Infer RoCE] Found active HCA: $hca_name"
                        active_hcas+=("$hca_name")
                    else
                        echo "[Infer RoCE] Skipping inactive or down HCA: $hca_name"
                    fi
                fi
            done

            # Check if we found any active HCAs
            if [ \${#active_hcas[@]} -gt 0 ]; then
                # Join the array elements with a comma
                hca_port_pairs=()
                for hca in "\${active_hcas[@]}"; do
                  hca_port_pairs+=("\${hca}:1")
                done

                active_hca_list=$(IFS=,; echo "\${active_hcas[*]}")
                hca_port_pairs_list=$(IFS=,; echo "\${hca_port_pairs[*]}")
                echo "[Infer RoCE] Setting active HCAs: \${active_hca_list}"
                export NCCL_IB_HCA=\${NCCL_IB_HCA:-\${active_hca_list}}
                export NVSHMEM_HCA_LIST=\${NVSHMEM_HCA_LIST:-\${hca_port_pairs_list}}
                export UCX_NET_DEVICES=\${UCX_NET_DEVICES:-\${hca_port_pairs_list}}

                echo "[Infer RoCE] NCCL_IB_HCA=\${NCCL_IB_HCA}"
                echo "[Infer RoCE] NVSHMEM_HCA_LIST=\${NVSHMEM_HCA_LIST}"
                echo "[Infer RoCE] UCX_NET_DEVICES=\${UCX_NET_DEVICES}"
            else
                echo "[Infer RoCE] WARNING: No active RoCE HCAs found. NCCL_IB_HCA will not be set."
            fi

            if [ \${#active_hcas[@]} -gt 0 ]; then
                echo "[Infer RoCE] Finding GID_INDEX for each active HCA (SR-IOV compatible)..."

                # For SR-IOV environments, find the most common IPv4 RoCE v2 GID index across all HCAs
                declare -A gid_index_count
                declare -A hca_gid_index

                for hca_name in "\${active_hcas[@]}"; do
                    echo "[Infer RoCE] Processing HCA: \${hca_name}"

                    # Find all RoCE v2 IPv4 GIDs for this HCA and count by index
                    for tpath in /sys/class/infiniband/\${hca_name}/ports/1/gid_attrs/types/*; do
                        if grep -q "\${KSERVE_INFER_IB_GID_INDEX_GREP}" "$tpath" 2>/dev/null; then
                            idx=$(basename "$tpath")
                            gid_file="/sys/class/infiniband/\${hca_name}/ports/1/gids/\${idx}"
                            # Check for IPv4 GID (contains ffff:)
                            if [ -f "$gid_file" ] && grep -q "ffff:" "$gid_file"; then
                                gid_value=$(cat "$gid_file" 2>/dev/null || echo "")
                                echo "[Infer RoCE] Found IPv4 RoCE v2 GID for \${hca_name}: index=\${idx}, gid=\${gid_value}"
                                hca_gid_index["\${hca_name}"]="\${idx}"
                                gid_index_count["\${idx}"]=$((\${gid_index_count["\${idx}"]} + 1))
                                break  # Use first found IPv4 GID per HCA
                            fi
                        fi
                    done
                done

                # Find the most common GID index (most likely to be consistent across nodes)
                best_gid_index=""
                max_count=0
                for idx in "\${!gid_index_count[@]}"; do
                    count=\${gid_index_count["\${idx}"]}
                    echo "[Infer RoCE] GID_INDEX \${idx} found on \${count} HCAs"
                    if [ $count -gt $max_count ]; then
                        max_count=$count
                        best_gid_index="$idx"
                    fi
                done

                # Use deterministic fallback if tied - prefer index 3 (SR-IOV standard)
                if [ \${#gid_index_count[@]} -gt 1 ]; then
                    echo "[Infer RoCE] Multiple GID indices found, selecting most common: \${best_gid_index}"
                    # If there's a tie, prefer index 3 as it's most common in SR-IOV setups
                    if [ -n "\${gid_index_count['3']}" ] && [ "\${gid_index_count['3']}" -eq "$max_count" ]; then
                        best_gid_index="3"
                        echo "[Infer RoCE] Using deterministic fallback: GID_INDEX=3 (SR-IOV standard)"
                    fi
                fi

                # Check if GID_INDEX is already set via environment variables
                if [ -n "\${NCCL_IB_GID_INDEX}" ]; then
                    echo "[Infer RoCE] Using pre-configured NCCL_IB_GID_INDEX=\${NCCL_IB_GID_INDEX} from environment"
                    export NVSHMEM_IB_GID_INDEX=\${NVSHMEM_IB_GID_INDEX:-$NCCL_IB_GID_INDEX}
                    export UCX_IB_GID_INDEX=\${UCX_IB_GID_INDEX:-$NCCL_IB_GID_INDEX}
                    echo "[Infer RoCE] Using pre-configured GID_INDEX=\${NCCL_IB_GID_INDEX} for NCCL, NVSHMEM, and UCX"
                elif [ -n "$best_gid_index" ]; then
                    echo "[Infer RoCE] Selected GID_INDEX: \${best_gid_index} (found on \${max_count} HCAs)"

                    export NCCL_IB_GID_INDEX=\${NCCL_IB_GID_INDEX:-$best_gid_index}
                    export NVSHMEM_IB_GID_INDEX=\${NVSHMEM_IB_GID_INDEX:-$best_gid_index}
                    export UCX_IB_GID_INDEX=\${UCX_IB_GID_INDEX:-$best_gid_index}

                    echo "[Infer RoCE] Exported GID_INDEX=\${best_gid_index} for NCCL, NVSHMEM, and UCX"
                else
                    echo "[Infer RoCE] ERROR: No valid IPv4 \${KSERVE_INFER_IB_GID_INDEX_GREP} GID_INDEX found on any HCA."
                fi
            else
                echo "[Infer RoCE] No active HCAs found, skipping GID_INDEX inference."
            fi
          fi

          # --disable-access-log-for-endpoints landed in vLLM 0.16.0 (vllm-project/vllm#30011).
          # Older versions still need the blanket --disable-uvicorn-access-log.
          ACCESS_LOG_ARGS="--disable-uvicorn-access-log"
          VLLM_VERSION=$(vllm --version 2>/dev/null | tail -1 | awk '{print $NF}')
          echo "[access-log-detect] vllm version='\${VLLM_VERSION}'"
          if [[ "$VLLM_VERSION" =~ ^[0-9]+\\.[0-9]+ ]] && [ "$(printf '%s\\n%s\\n' "0.16.0" "\${VLLM_VERSION}" | sort -V | head -1)" = "0.16.0" ]; then
            ACCESS_LOG_ARGS="--disable-access-log-for-endpoints /health,/metrics,/ping"
          fi
          echo "[access-log-detect] selected ACCESS_LOG_ARGS='\${ACCESS_LOG_ARGS}'"

          # --shutdown-timeout landed in vLLM 0.18.0 (vllm-project/vllm#36666).
          SHUTDOWN_TIMEOUT_ARGS=""
          if [[ "$VLLM_VERSION" =~ ^[0-9]+\\.[0-9]+ ]] && [ "$(printf '%s\\n%s\\n' "0.18.0" "\${VLLM_VERSION}" | sort -V | head -1)" = "0.18.0" ]; then
            SHUTDOWN_TIMEOUT_ARGS="--shutdown-timeout 40"
          fi

          # --kv-transfer-config with OffloadingConnector requires vLLM 0.22.0+ (vllm-project/vllm#40020).
          KV_TRANSFER_ARGS=""
          if [[ "$VLLM_VERSION" =~ ^[0-9]+\\.[0-9]+ ]] && [ "$(printf '%s\\n%s\\n' "0.22.0" "\${VLLM_VERSION}" | sort -V | head -1)" = "0.22.0" ]; then
            if [[ "\${VLLM_ADDITIONAL_ARGS:-}" != *"--kv-transfer-config"* ]] && [[ "\${VLLM_ADDITIONAL_ARGS:-}" != *"--kv_transfer_config"* ]] && [[ "$*" != *"--kv-transfer-config"* ]] && [[ "$*" != *"--kv_transfer_config"* ]]; then
              KV_TRANSFER_ARGS=""
            fi
          fi

          eval "exec vllm serve /mnt/models \\
            --served-model-name "Qwen/Qwen2.5-0.5B-Instruct" "publishers/workshop/models/Qwen/Qwen2.5-0.5B-Instruct" \\
            --port 8000 \\
            \${ACCESS_LOG_ARGS} \\
            \${SHUTDOWN_TIMEOUT_ARGS} \\
            \${KV_TRANSFER_ARGS} \\
           \\
             \\
             \\
             \\
            \${VLLM_ADDITIONAL_ARGS} \\
            $@"
        - --
      env:
        - name: USER
          value: nonroot
        - name: HF_HUB_OFFLINE
          value: "1"
        - name: TORCHINDUCTOR_CACHE_DIR
          value: /tmp/torchinductor-cache
        - name: VLLM_ADDITIONAL_ARGS
          value: --enforce-eager --dtype float16 --max-model-len 1024 --max-num-seqs 4 --enable-prefix-caching --kv-cache-memory-bytes 268435456
        - name: VLLM_CPU_OMP_THREADS_BIND
          value: nobind
        - name: OMP_NUM_THREADS
          value: "2"
        - name: HOME
          value: /home
        - name: VLLM_LOGGING_LEVEL
          value: INFO
        - name: HF_HUB_CACHE
          value: /models
      image: docker.io/vllm/vllm-openai-cpu:v0.31.0
      imagePullPolicy: IfNotPresent
      lifecycle:
        preStop:
          exec:
            command:
              - /bin/sleep
              - "15"
      livenessProbe:
        failureThreshold: 10
        httpGet:
          path: /health
          port: 8000
          scheme: HTTP
        periodSeconds: 10
        successThreshold: 1
        timeoutSeconds: 1
      name: main
      ports:
        - containerPort: 8000
          protocol: TCP
      readinessProbe:
        failureThreshold: 2
        httpGet:
          path: /health
          port: 8000
          scheme: HTTP
        periodSeconds: 1
        successThreshold: 1
        timeoutSeconds: 1
      resources:
        limits:
          cpu: "2"
          memory: 5Gi
        requests:
          cpu: "1"
          memory: 2Gi
      securityContext:
        allowPrivilegeEscalation: false
        capabilities:
          drop:
            - ALL
        readOnlyRootFilesystem: false
        runAsNonRoot: true
        runAsUser: 1000
        seccompProfile:
          type: RuntimeDefault
      startupProbe:
        failureThreshold: 60
        httpGet:
          path: /health
          port: 8000
          scheme: HTTP
        periodSeconds: 10
        successThreshold: 1
        timeoutSeconds: 1
      terminationMessagePath: /dev/termination-log
      terminationMessagePolicy: FallbackToLogsOnError
      volumeMounts:
        - mountPath: /mnt/models
          name: workshop-model
          readOnly: true
        - mountPath: /home
          name: home
        - mountPath: /tmp
          name: tmp-dir
        - mountPath: /dev/shm
          name: dshm
        - mountPath: /models
          name: model-cache
        - mountPath: /var/run/kserve/tls
          name: tls-certs
          readOnly: true
        - mountPath: /var/run/secrets/kubernetes.io/serviceaccount
          name: kube-api-access-stmxt
          readOnly: true
  dnsPolicy: ClusterFirst
  enableServiceLinks: true
  nodeName: kube-ai-workshop-worker
  preemptionPolicy: PreemptLowerPriority
  priority: 0
  restartPolicy: Always
  schedulerName: default-scheduler
  securityContext:
    fsGroup: 1000
  serviceAccount: default
  serviceAccountName: default
  terminationGracePeriodSeconds: 60
  tolerations:
    - effect: NoExecute
      key: node.kubernetes.io/not-ready
      operator: Exists
      tolerationSeconds: 300
    - effect: NoExecute
      key: node.kubernetes.io/unreachable
      operator: Exists
      tolerationSeconds: 300
  volumes:
    - hostPath:
        path: /opt/workshop/models/qwen2.5-0.5b-instruct
        type: Directory
      name: workshop-model
    - emptyDir: {}
      name: home
    - emptyDir:
        medium: Memory
        sizeLimit: 1Gi
      name: dshm
    - emptyDir: {}
      name: model-cache
    - emptyDir: {}
      name: tmp-dir
    - name: tls-certs
      secret:
        defaultMode: 420
        secretName: qwen-kserve-self-signed-certs
    - name: kube-api-access-stmxt
      projected:
        defaultMode: 420
        sources:
          - serviceAccountToken:
              expirationSeconds: 3607
              path: token
          - configMap:
              items:
                - key: ca.crt
                  path: ca.crt
              name: kube-root-ca.crt
          - downwardAPI:
              items:
                - fieldRef:
                    apiVersion: v1
                    fieldPath: metadata.namespace
                  path: namespace`],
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

  for (const node of document.querySelectorAll('a[data-yaml]')) {
    const snippet = snippets.get(node.dataset.yaml);
    if (!snippet) throw new Error(`Unknown YAML reference: ${node.dataset.yaml}`);
    node.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      node.closest('section').dispatchEvent(new Event('slidepause'));
      title.textContent = snippet.label;
      code.textContent = snippet.yaml;
      code.parentElement.scrollTop = 0;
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
