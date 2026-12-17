const objectGraphs = {
  serving: {
    nodes: {
      preset: [154, 38, 'LLMInferenceServiceConfig', 'kserve-config-llm-template · kserve', 'lab10-template', 239],
      isvc: [550, 38, 'LLMInferenceService', 'qwen · replicas: 1', 'lab10-service', 213],
      cpu: [947, 38, 'LLMInferenceServiceConfig', 'workshop-cpu · workshop', 'runtime-preset', 222],
      deployment: [154, 152, 'Deployment', 'qwen-kserve · 1 replica', 'deployment', 204],
      service: [550, 152, 'Service', 'qwen-kserve-workload-svc', 'workload-service', 222],
      secret: [947, 152, 'Secret', 'qwen-kserve-self-signed-certs', 'serving-secret', 222],
      rs: [154, 268, 'ReplicaSet', 'current Deployment revision', 'replicaset', 204],
      slice: [550, 275, 'EndpointSlice', 'one ready address · TCP 8000', 'endpoint-slice', 222],
      sa: [947, 261, 'ServiceAccount', 'default · namespace-provided', 'lab10-sa', 222],
      ca: [947, 359, 'ConfigMap', 'kube-root-ca.crt · namespace', 'lab10-root-ca', 222],
      pod: [154, 399, 'Pod', '1 container · full generated YAML', 'lab10-pod', 204],
    },
    edges: [
      ['isvc:w', 'preset:e', 'ref', 'selected preset'],
      ['isvc:e', 'cpu:w', 'ref', 'spec.baseRefs'],
      ['isvc:s', 'deployment:n', 'own', 'owns', [[550, 95], [154, 95]], [342, 95]],
      ['isvc:s', 'service:n', 'own', 'owns', [], [550, 99]],
      ['isvc:s', 'secret:n', 'own', 'owns', [[550, 95], [947, 95]], [745, 95]],
      ['deployment:s', 'rs:n', 'own', 'owns'],
      ['rs:s', 'pod:n', 'own', 'owns'],
      ['service:s', 'slice:n', 'own', 'owns slice'],
      ['service:w', 'pod:e', 'ref', 'spec.selector', [[365, 152], [365, 369], [288, 369]], [365, 237]],
      ['slice:s', 'pod:e', 'ref', 'endpoints[].targetRef', [[550, 399]], [439, 399]],
      ['pod:e', 'sa:w', 'ref', 'spec.serviceAccountName', [[285, 420], [739, 420], [739, 261]], [610, 420]],
      ['pod:e', 'ca:w', 'ref', 'projected CA bundle', [[285, 441], [795, 441], [795, 359]], [679, 441]],
      ['pod:s', 'secret:e', 'ref', 'volumes[].secret.secretName', [[154, 463], [1094, 463], [1094, 152]], [595, 463]],
    ],
  },
  gateway: {
    nodes: {
      class: [100, 34, 'GatewayClass', 'envoy', 'gatewayclass'],
      gateway: [352, 34, 'Gateway', 'kserve-ingress-gateway', 'gateway'],
      route: [630, 34, 'HTTPRoute', 'qwen-kserve-route', 'httproute'],
      pool: [944, 34, 'InferencePool', 'qwen-inference-pool', 'pool'],
      proxy: [116, 164, 'EnvoyProxy', 'ClusterIP configuration', 'envoyproxy'],
      envoy: [352, 164, 'Envoy Deployment', 'gateway data plane', 'envoy-deployment'],
      svc: [630, 164, 'Service', 'direct workload path', 'workload-service'],
      eppsvc: [944, 164, 'Service', 'qwen-epp-service · 9002', 'epp-service'],
      envoyrs: [115, 270, 'Envoy ReplicaSet', '', 'envoy-rs'],
      envoypod: [351, 311, 'Envoy Pods', 'request proxy', 'envoy-pod'],
      envoysvc: [116, 355, 'Envoy Service', 'ClusterIP · HTTP port 80', 'envoy-service'],
      client: [116, 444, 'curl client', '127.0.0.1:18080'],
      pod: [625, 425, 'vLLM Pods', 'selected backend · 8000', 'model-pod'],
      epppod: [943, 311, 'EPP Pod', 'llm-d chooses endpoint', 'epp-pod'],
    },
    edges: [
      ['gateway:w', 'class:e', 'ref', 'gatewayClassName'],
      ['route:w', 'gateway:e', 'ref', 'parentRefs'],
      ['route:e', 'pool:w', 'ref', 'backendRef for inference'],
      ['gateway:s', 'envoy:n', 'act', 'Envoy controller reconciles'],
      ['gateway:w', 'proxy:n', 'ref', 'parametersRef', [[238, 34], [238, 93], [116, 93]]],
      ['route:s', 'svc:n', 'ref', 'catch-all (e.g. /health)'],
      ['pool:s', 'eppsvc:n', 'ref', 'endpointPickerRef'],
      ['pool:e', 'pod:e', 'ref', 'selector.matchLabels', [[1090, 34], [1090, 425]]],
      ['envoy:s', 'envoyrs:n', 'own', 'owns', [[352, 240], [115, 240]]],
      ['envoyrs:e', 'envoypod:w', 'own', 'owns'],
      ['envoysvc:e', 'envoypod:s', 'ref', 'selector', [[270, 355], [310, 371]], [274, 356]],
      ['client:n', 'envoysvc:s', 'data', 'POST via port-forward', [], [208, 399]],
      ['eppsvc:s', 'epppod:n', 'ref', 'selector'],
      ['envoypod:e', 'epppod:w', 'data', 'gRPC pick via EPP Service'],
      ['envoypod:s', 'pod:w', 'data', 'forwards HTTP to chosen endpoint', [[351, 425]], [490, 425]],
    ],
  },
  picker: {
    nodes: {
      isvc: [545, 42, 'LLMInferenceService', 'qwen', 'isvc'],
      epp: [175, 172, 'EPP Deployment', 'qwen-kserve-router-scheduler', 'epp-deployment', 240],
      sa: [550, 172, 'ServiceAccount', 'qwen-epp-sa', 'epp-serviceaccount'],
      tk: [930, 172, 'Tokenizer Deployment', 'qwen-tokenizer', 'tokenizer-deployment', 222],
      eppsvc: [150, 302, 'EPP Service', 'qwen-epp-service', 'epp-service'],
      epprs: [390, 302, 'ReplicaSet', 'EPP revision', 'epp-rs'],
      tkrs: [730, 302, 'ReplicaSet', 'tokenizer revision', 'tokenizer-rs'],
      tksvc: [968, 302, 'Tokenizer Service', 'qwen-tokenizer', 'tokenizer-service'],
      epppod: [390, 433, 'EPP Pod', 'endpoint selection', 'epp-pod'],
      tkpod: [730, 433, 'Tokenizer Pod', 'vLLM render endpoint', 'tokenizer-pod'],
    },
    edges: [
      ['isvc:w', 'epp:n', 'own', 'owns', [[175, 42]]],
      ['isvc:s', 'sa:n', 'own', 'owns'],
      ['isvc:e', 'tk:n', 'own', 'owns', [[930, 42]]],
      ['isvc:w', 'eppsvc:w', 'own', 'owns Service', [[24, 42], [24, 302]], [90, 112]],
      ['isvc:e', 'tksvc:e', 'own', 'owns Service', [[1097, 42], [1097, 302]], [1030, 112]],
      ['epp:s', 'epprs:n', 'own', 'owns', [[175, 237], [390, 237]]],
      ['tk:s', 'tkrs:n', 'own', 'owns', [[930, 237], [730, 237]]],
      ['epprs:s', 'epppod:n', 'own', 'owns'],
      ['tkrs:s', 'tkpod:n', 'own', 'owns'],
      ['eppsvc:s', 'epppod:w', 'ref', 'selector', [[150, 433]]],
      ['tksvc:s', 'tkpod:e', 'ref', 'selector', [[968, 433]]],
      ['epppod:e', 'tkpod:w', 'data', 'optional render via Service'],
      ['epp:e', 'sa:w', 'ref', 'pod serviceAccountName'],
    ],
  },
  native: {
    nodes: {
      job: [530, 38, 'Job', 'WorkloadWithJob · optional', 'native-job', 222],
      workload: [165, 173, 'Workload', 'scheduling.k8s.io/v1beta1', 'workload'],
      group: [530, 173, 'PodGroup', 'runtime scheduling policy', 'job-group'],
      pod: [900, 173, 'Pod A and Pod B', 'same scheduling group', 'job-member', 222],
      template: [165, 324, 'PodGroupTemplate', 'inline in Workload.spec', 'workload'],
      scheduler: [530, 324, 'kube-scheduler', 'group feasibility and bind'],
      node: [900, 324, 'Node', 'one assignment per pod', 'node'],
    },
    edges: [
      ['job:w', 'workload:n', 'own', 'owns', [[165, 38]]],
      ['job:s', 'group:n', 'own', 'owns'],
      ['job:e', 'pod:n', 'own', 'owns', [[900, 38]]],
      ['workload:s', 'template:n', 'ref', 'spec.podGroupTemplates'],
      ['group:w', 'template:e', 'ref', 'workloadRef', [[352, 173], [352, 324]], [352, 260]],
      ['pod:w', 'group:e', 'ref', 'schedulingGroup.podGroupName'],
      ['group:s', 'scheduler:n', 'act', 'reads gang policy'],
      ['scheduler:e', 'node:w', 'act', 'selects node'],
      ['scheduler:s', 'pod:s', 'act', 'binds each eligible pod', [[530, 431], [1069, 431], [1069, 237], [900, 237]], [803, 431]],
    ],
  },
  kai: {
    nodes: {
      job: [112, 52, 'Job', 'gang size annotation', 'kai-job', 198],
      pod: [372, 52, 'Pod', 'schedulerName: kai-scheduler', 'kai-member', 200],
      grouper: [666, 52, 'KAI pod grouper', 'watches Jobs and Pods', 'kai-grouper-deployment'],
      group: [986, 52, 'KAI PodGroup', 'minMember: 2', 'kai-group'],
      queue: [986, 217, 'Queue', 'default-queue', 'kai-queue'],
      scheduler: [666, 217, 'KAI scheduler', 'queue and node feasibility', 'kai-scheduler-deployment'],
      bind: [372, 326, 'BindRequest', 'podName and selectedNode', 'kai-bind'],
      binder: [666, 326, 'KAI binder', 'submits Pods/Binding', 'kai-binder-deployment'],
      node: [986, 326, 'Node', 'binding target', 'node'],
    },
    edges: [
      ['job:e', 'pod:w', 'own', 'owns'],
      ['job:n', 'group:n', 'own', 'Job owns generated group', [[112, 8], [986, 8]]],
      ['grouper:w', 'pod:e', 'act', 'watches and annotates'],
      ['grouper:e', 'group:w', 'act', 'creates'],
      ['pod:s', 'group:s', 'ref', 'pod-group-name annotation', [[372, 132], [986, 132]]],
      ['group:s', 'queue:n', 'ref', 'spec.queue'],
      ['scheduler:e', 'queue:w', 'act', 'assesses capacity'],
      ['scheduler:n', 'group:w', 'act', 'watches group', [[666, 163], [857, 163], [857, 52]], [730, 163]],
      ['scheduler:w', 'bind:n', 'act', 'creates', [[372, 217]]],
      ['bind:w', 'pod:w', 'ref', 'spec.podName', [[240, 326], [240, 52]], [240, 237]],
      ['binder:w', 'bind:e', 'act', 'watches requests'],
      ['bind:n', 'node:n', 'ref', 'spec.selectedNode', [[372, 270], [986, 270]]],
      ['binder:s', 'pod:s', 'act', 'binds Pod to target Node', [[666, 426], [190, 426], [190, 105], [372, 105]], [475, 426]],
    ],
  },
  lws: {
    nodes: {
      lws: [560, 35, 'LeaderWorkerSet', 'engine · replicas: 2 · size: 2', 'lws', 255],
      leaders: [560, 123, 'Leader StatefulSet', 'engine · replicas: 2', 'leader-sts', 235],
      leader0: [138, 220, 'Leader Pod', 'engine-0', 'leader-pod'],
      leader1: [695, 220, 'Leader Pod', 'engine-1', 'leader-pod-1'],
      workers0: [138, 320, 'Worker StatefulSet', 'engine-0', 'worker-sts', 215],
      workers1: [695, 320, 'Worker StatefulSet', 'engine-1', 'worker-sts-1', 215],
      worker0: [138, 425, 'Worker Pod', 'engine-0-1', 'worker-pod'],
      worker1: [695, 425, 'Worker Pod', 'engine-1-1', 'worker-pod-1'],
      svc0: [416, 220, 'Headless Service', 'engine-0 · group 0', 'headless-service'],
      svc1: [973, 220, 'Headless Service', 'engine-1 · group 1', 'headless-service-1'],
    },
    edges: [
      ['lws:s', 'leaders:n', 'own', 'owns'],
      ['leaders:w', 'leader0:n', 'own', 'owns', [[138, 123]]],
      ['leaders:e', 'leader1:n', 'own', 'owns', [[695, 123]]],
      ['leader0:s', 'workers0:n', 'own', 'owns'],
      ['leader1:s', 'workers1:n', 'own', 'owns'],
      ['workers0:s', 'worker0:n', 'own', 'owns'],
      ['workers1:s', 'worker1:n', 'own', 'owns'],
      ['leader0:e', 'svc0:w', 'own', 'owns'],
      ['leader1:e', 'svc1:w', 'own', 'owns'],
      ['svc0:w', 'leader0:e', 'ref', 'selects leader', [[302, 265], [224, 265]]],
      ['svc1:w', 'leader1:e', 'ref', 'selects leader', [[859, 265], [781, 265]]],
      ['svc0:s', 'worker0:e', 'ref', 'selects worker', [[416, 425]]],
      ['svc1:s', 'worker1:e', 'ref', 'selects worker', [[973, 425]]],
    ],
  },
  disagg: {
    nodes: {
      ds: [560, 30, 'DisaggregatedSet', 'inference · one slice', 'disagg'],
      pf: [153, 114, 'Prefill LeaderWorkerSet', 'one slice and revision', 'role-lws', 226],
      dc: [967, 114, 'Decode LeaderWorkerSet', 'one slice and revision', 'decode-lws', 226],
      pfsts: [153, 196, 'Leader StatefulSet', 'prefill', 'prefill-leader-sts'],
      dcsts: [967, 196, 'Leader StatefulSet', 'decode', 'decode-leader-sts'],
      pfleader: [153, 278, 'Leader Pod', 'prefill', 'prefill-leader-pod'],
      dcleader: [967, 278, 'Leader Pod', 'decode', 'decode-leader-pod'],
      pfworkers: [153, 361, 'Worker StatefulSet', 'prefill group', 'prefill-worker-sts'],
      dcworkers: [967, 361, 'Worker StatefulSet', 'decode group', 'decode-worker-sts'],
      pfpod: [153, 443, 'Worker Pod', 'prefill', 'prefill-worker-pod'],
      dcpod: [967, 443, 'Worker Pod', 'decode', 'decode-worker-pod'],
      scaler: [560, 153, 'Prefill RoleScaler', 'External scaling variant', 'role-scaler', 205],
      pfsvc: [399, 301, 'Prefill Role Service', 'slice + role + revision', 'role-service'],
      dcsvc: [721, 301, 'Decode Role Service', 'slice + role + revision', 'decode-role-service'],
    },
    edges: [
      ['ds:w', 'pf:n', 'own', 'owns child LWS', [[153, 30]]],
      ['ds:e', 'dc:n', 'own', 'owns child LWS', [[967, 30]]],
      ['ds:s', 'scaler:n', 'own', 'owns if External'],
      ['scaler:w', 'pf:e', 'act', 'DS controller sets LWS replicas', [[366, 153], [366, 114]], [389, 99]],
      ['pf:s', 'pfsts:n', 'own', 'owns'],
      ['dc:s', 'dcsts:n', 'own', 'owns'],
      ['pfsts:s', 'pfleader:n', 'own', 'owns'],
      ['dcsts:s', 'dcleader:n', 'own', 'owns'],
      ['pfleader:s', 'pfworkers:n', 'own', 'owns'],
      ['dcleader:s', 'dcworkers:n', 'own', 'owns'],
      ['pfworkers:s', 'pfpod:n', 'own', 'owns'],
      ['dcworkers:s', 'dcpod:n', 'own', 'owns'],
      ['ds:w', 'pfsvc:n', 'own', 'owns role Service', [[399, 30]], [393, 202]],
      ['ds:e', 'dcsvc:n', 'own', 'owns role Service', [[721, 30]], [726, 202]],
      ['pfsvc:w', 'pfleader:e', 'ref', 'selects role', [[307, 278]]],
      ['dcsvc:e', 'dcleader:w', 'ref', 'selects role', [[813, 278]]],
      ['pfsvc:s', 'pfpod:e', 'ref', 'same selector', [[399, 443]]],
      ['dcsvc:s', 'dcpod:w', 'ref', 'same selector', [[721, 443]]],
    ],
  },
  grove: {
    nodes: {
      pcs: [425, 31, 'PodCliqueSet', 'inference', 'pcs'],
      standalone: [111, 223, 'PodClique', 'frontend', 'clique'],
      pcsg: [425, 121, 'PodCliqueScalingGroup', 'worker-pair', 'pcsg', 221],
      leader: [351, 223, 'PodClique', 'leader', 'grove-leader-clique'],
      worker: [590, 223, 'PodClique', 'worker', 'grove-worker-clique'],
      pods0: [111, 353, 'Frontend Pod', '', 'grove-pod'],
      pods1: [351, 353, 'Leader Pod', '', 'grove-leader-pod'],
      pods2: [590, 353, 'Worker Pod', '', 'grove-worker-pod'],
      map: [954, 31, 'PodGangMap', 'composition per PCS replica', 'gangmap', 235],
      gang: [954, 121, 'PodGang', 'placement unit', 'podgang'],
      grouper: [954, 223, 'KAI Pod Grouper', 'Grove plugin', 'kai-grouper-deployment'],
      kaigroup: [954, 326, 'KAI PodGroup', 'subGroups per gang and clique', 'grove-kai-group', 220],
      svc: [425, 445, 'Headless Service', 'selects replica 0', 'grove-service', 210],
    },
    edges: [
      ['pcs:w', 'standalone:n', 'own', 'owns', [[111, 31]]],
      ['pcs:s', 'pcsg:n', 'own', 'owns'],
      ['pcsg:w', 'leader:n', 'own', 'owns', [[285, 121], [285, 171], [351, 171]]],
      ['pcsg:e', 'worker:n', 'own', 'owns', [[590, 121]]],
      ['standalone:s', 'pods0:n', 'own', 'owns'],
      ['leader:s', 'pods1:n', 'own', 'owns'],
      ['worker:s', 'pods2:n', 'own', 'owns'],
      ['pcs:e', 'map:w', 'own', 'owns'],
      ['map:s', 'gang:n', 'act', 'Grove materializes'],
      ['pcs:e', 'gang:w', 'own', 'owns', [[720, 31], [720, 121]], [763, 121]],
      ['grouper:n', 'gang:s', 'ref', 'reads PodGang'],
      ['grouper:s', 'kaigroup:n', 'act', 'maps to subGroups'],
      ['gang:e', 'pods0:w', 'ref', 'podgroups[].podReferences', [[1082, 121], [1082, 307], [15, 307], [15, 353]], [468, 307]],
      ['gang:e', 'pods1:n', 'ref', '', [[1082, 121], [1082, 307], [351, 307]]],
      ['gang:e', 'pods2:n', 'ref', '', [[1082, 121], [1082, 307], [590, 307]]],
      ['pcs:w', 'svc:w', 'own', 'owns Service', [[251, 31], [251, 445]], [251, 415]],
      ['svc:n', 'pods0:s', 'ref', 'replica selector', [[425, 427], [111, 427]], [238, 427]],
      ['svc:n', 'pods1:s', 'ref', 'selects group', [[425, 423], [351, 423]]],
      ['svc:e', 'pods2:s', 'ref', 'selects group', [[590, 445]]],
    ],
  },
  dra: {
    nodes: {
      slice: [131, 57, 'ResourceSlice', 'pool and capacities', 'resource-slice'],
      class: [377, 57, 'DeviceClass', 'device matching rules', 'device-class'],
      scheduler: [690, 57, 'kube-scheduler', 'matches devices and nodes'],
      node: [988, 57, 'Node', 'chosen worker', 'node'],
      template: [131, 202, 'ResourceClaimTemplate', 'demo-device', 'claim-template', 234],
      claim: [377, 202, 'ResourceClaim', 'allocation and reservation', 'resource-claim', 204],
      pod: [690, 202, 'Pod', 'dra-client', 'dra-pod'],
      kubelet: [988, 202, 'kubelet', 'node-side preparation'],
      container: [377, 397, 'Container', 'client with device access', 'dra-pod', 220],
      runtime: [690, 397, 'CRI runtime', 'containerd or CRI-O'],
      driver: [988, 397, 'DRA driver', 'node-local kubelet plugin', 'dra-driver'],
    },
    edges: [
      ['driver:e', 'slice:n', 'act', 'publishes inventory', [[1102, 397], [1102, 10], [131, 10]], [560, 10]],
      ['scheduler:w', 'class:e', 'act', 'evaluates DeviceClass CEL'],
      ['scheduler:n', 'slice:n', 'act', 'reads advertised devices', [[690, 27], [131, 27]], [385, 25]],
      ['template:e', 'claim:w', 'act', 'controller creates'],
      ['claim:n', 'class:s', 'ref', 'deviceClassName'],
      ['scheduler:w', 'claim:e', 'act', 'persists allocation and reservedFor', [[555, 57], [555, 170], [479, 170]], [529, 113]],
      ['scheduler:e', 'node:w', 'act', 'selects feasible node'],
      ['scheduler:s', 'pod:n', 'act', 'binds Pod'],
      ['pod:w', 'claim:e', 'own', 'owns generated claim'],
      ['pod:s', 'template:s', 'ref', 'resourceClaimTemplateName', [[690, 290], [131, 290]], [405, 290]],
      ['kubelet:w', 'pod:e', 'act', 'observes bound Pod'],
      ['kubelet:s', 'driver:n', 'act', 'NodePrepareResources'],
      ['driver:w', 'kubelet:w', 'act', 'returns CDI device IDs', [[874, 359], [874, 239]], [858, 319]],
      ['kubelet:w', 'runtime:n', 'act', 'CRI CreateContainer + CDI IDs', [[797, 202], [797, 315], [690, 315]], [677, 342]],
      ['runtime:w', 'container:e', 'act', 'applies CDI edits'],
    ],
  },
  keda: {
    nodes: {
      scaled: [122, 62, 'ScaledObject', 'prefill-queue', 'scaledobject', 206],
      hpa: [431, 62, 'HorizontalPodAutoscaler', 'keda-hpa-prefill-queue', 'keda-hpa', 234],
      scaler: [744, 62, 'DisaggregatedSetRoleScaler', 'inference-prefill', 'role-scaler', 244],
      ds: [995, 177, 'DisaggregatedSet', 'prefill · External', 'keda-disagg', 214],
      metrics: [431, 177, 'KEDA metrics API', 'external.metrics.k8s.io', 'keda-metrics-api', 220],
      operator: [122, 177, 'KEDA operator', 'runs the configured scaler', 'keda-operator', 206],
      prom: [122, 300, 'Prometheus', 'prefill-leaders scrape job', 'keda-prometheus-service', 206],
      lws: [744, 225, 'Prefill LeaderWorkerSet', 'one slice and revision', 'role-lws', 221],
      leaders: [431, 300, 'Leader StatefulSet', 'one leader Pod per group', 'prefill-leader-sts', 216],
      leader: [431, 420, 'Leader Pod', 'one group shown', 'prefill-leader-pod', 194],
      workers: [720, 420, 'Worker StatefulSet', 'owned by that leader', 'prefill-worker-sts', 206],
      worker: [1000, 420, 'Worker Pod', 'same group', 'prefill-worker-pod', 192],
    },
    edges: [
      ['scaled:e', 'hpa:w', 'own', 'owns HPA'],
      ['scaled:n', 'scaler:n', 'ref', 'scaleTargetRef', [[122, 15], [744, 15]], [438, 15]],
      ['hpa:e', 'scaler:w', 'act', 'writes /scale', [], [588, 101]],
      ['hpa:s', 'metrics:n', 'act', 'reads external metric'],
      ['operator:n', 'scaled:s', 'act', 'watches'],
      ['metrics:w', 'operator:e', 'act', 'fetches via gRPC'],
      ['operator:s', 'prom:n', 'act', 'runs PromQL'],
      ['prom:s', 'leader:w', 'act', 'scrapes /metrics', [[122, 420]], [246, 417]],
      ['ds:n', 'scaler:e', 'own', 'owns', [[995, 62]], [932, 62]],
      ['ds:s', 'lws:e', 'own', 'owns', [[995, 225]], [946, 225]],
      ['scaler:s', 'lws:n', 'act', 'DS reconciles group count', [], [744, 143]],
      ['lws:s', 'leaders:e', 'own', 'owns', [[744, 300]], [641, 300]],
      ['leaders:s', 'leader:n', 'own', 'owns'],
      ['leader:e', 'workers:w', 'own', 'owns'],
      ['workers:e', 'worker:w', 'own', 'owns'],
    ],
  },
  dynamo: {
    nodes: {
      dgd: [560, 34, 'DynamoGraphDeployment', 'operator selects a provider', 'dynamo-graph', 252],
      pcs: [152, 145, 'PodCliqueSet', 'Grove · all roles', 'dynamo-pcs', 215],
      cliques: [152, 278, 'PodCliques', 'frontend · prefill · decode', 'dynamo-clique', 215],
      grovepods: [152, 440, 'Pods', 'Grove reconciles cliques', 'dynamo-clique-pod'],
      dcd: [560, 145, 'DynamoComponentDeployment', 'per role · frontend for DS', 'dynamo-component', 268],
      deployment: [560, 245, 'Deployment', 'single-node component', 'dynamo-frontend-deploy'],
      rs: [560, 343, 'ReplicaSet', 'Deployment revision', 'dynamo-frontend-rs'],
      componentpods: [560, 440, 'Pods', 'e.g. frontend', 'dynamo-frontend-pod'],
      ds: [966, 145, 'DisaggregatedSet', 'DS · multi-node roles', 'dynamo-disagg', 220],
      rolelws: [966, 245, 'Role LeaderWorkerSets', 'per slice and revision', 'dynamo-role-lws', 227],
      roleSets: [966, 343, 'StatefulSets', 'leaders and workers', 'dynamo-role-sts'],
      dspods: [966, 440, 'Pods', 'e.g. prefill and decode', 'dynamo-role-pod'],
    },
    edges: [
      ['dgd:w', 'pcs:n', 'own', 'Grove selected', [[152, 34]], [294, 34]],
      ['dgd:s', 'dcd:n', 'own', 'Component roles or DS frontend'],
      ['dgd:e', 'ds:n', 'own', 'DS selected', [[966, 34]], [817, 34]],
      ['pcs:s', 'cliques:n', 'own', 'owns rendered cliques'],
      ['cliques:s', 'grovepods:n', 'own', 'owns'],
      ['dcd:s', 'deployment:n', 'act', 'reconciles child workload'],
      ['deployment:s', 'rs:n', 'own', 'owns'],
      ['rs:s', 'componentpods:n', 'own', 'owns'],
      ['ds:s', 'rolelws:n', 'own', 'owns role groups'],
      ['rolelws:s', 'roleSets:n', 'act', 'reconciles group'],
      ['roleSets:s', 'dspods:n', 'own', 'owns'],
    ],
  },
  tp2: {
    nodes: {
      client: [155, 64, 'curl client', '127.0.0.1:18002'],
      leader: [908, 100, 'Pod · rank 0', 'qwen-tp2-leader · API + shard 0', 'tp2-leader', 238],
      service: [459, 255, 'Headless Service', 'tp2-rendezvous', 'tp2-service', 212],
      slice: [908, 255, 'EndpointSlice', 'leader Pod IP', 'tp2-slice', 202],
      follower: [155, 399, 'Pod · rank 1', 'qwen-tp2-follower · shard 1', 'tp2-follower', 225],
    },
    edges: [
      ['client:e', 'leader:n', 'data', 'HTTP :8000 via port-forward', [[908, 64]], [466, 44]],
      ['follower:n', 'service:w', 'ref', 'resolves tp2-rendezvous via DNS', [[155, 255]], [282, 231]],
      ['service:n', 'leader:w', 'ref', 'selector: rank 0', [[459, 151], [740, 151], [740, 100]], [599, 132]],
      ['service:e', 'slice:w', 'own', 'owns EndpointSlice', [], [684, 236]],
      ['slice:n', 'leader:s', 'ref', 'address + targetRef', [], [969, 177]],
      ['follower:e', 'leader:e', 'data', 'TCPStore :29501, then Gloo direct between Pods', [[1070, 399], [1070, 100]], [657, 377]],
    ],
  },
};

const graphStyles = {
  own: { color: '#70ddc9', label: 'Ownership', dash: [] },
  ref: { color: '#a9cbff', label: 'Reference or selector', dash: [7, 5] },
  act: { color: '#ffcb79', label: 'Reconciliation or action', dash: [2, 5] },
  data: { color: '#f0f7f9', label: 'Request path', dash: [11, 4, 2, 4] },
};

const draTrace = [
  ['Publish inventory', 'The driver publishes ResourceSlices. The scheduler evaluates DeviceClass CEL against the advertised devices.', ['driver>slice', 'scheduler>slice', 'scheduler>class']],
  ['Create the claim', 'The control plane follows the Pod template reference and records the generated claim name in Pod status.', ['pod>template', 'template>claim', 'pod>claim', 'claim>class']],
];

const gatewayWiring = [
  ['Gateway wiring', 'GatewayClass selects the controller. Gateway and EnvoyProxy configuration produce the data plane.', ['gateway>class', 'gateway>proxy', 'gateway>envoy', 'envoy>envoyrs', 'envoyrs>envoypod', 'envoysvc>envoypod']],
  ['Route wiring', 'HTTPRoute attaches to the Gateway. Its inference rule refers to the InferencePool; other rules can use a Service.', ['route>gateway', 'route>pool', 'route>svc', 'pool>pod']],
  ['Picker wiring', 'InferencePool references the Endpoint Picker Service. Its selector identifies the picker Pods.', ['pool>eppsvc', 'eppsvc>epppod']],
];

const graphTraces = {
  serving: [
    ['Merge the two inputs', 'KServe selects its single-node workload preset and merges the workshop-cpu config from baseRefs.', ['isvc>preset', 'isvc>cpu']],
    ['Roll out one model Pod', 'KServe owns the Deployment. Kubernetes creates its ReplicaSet and one Pod with the vLLM container.', ['isvc>deployment', 'deployment>rs', 'rs>pod']],
    ['Expose the ready backend', 'The ClusterIP Service selects model Pods. Its EndpointSlice identifies the one ready Pod on port 8000.', ['isvc>service', 'service>pod', 'service>slice', 'slice>pod']],
    ['Follow the Pod references', 'KServe creates the TLS Secret. Kubernetes supplies the default ServiceAccount and CA bundle. Select the Pod to inspect its complete spec.', ['isvc>secret', 'pod>secret', 'pod>sa', 'pod>ca']],
  ],
  gateway: [
    ['Send the completion request', 'curl posts to localhost:18080. The Service-targeted port-forward tunnels to an Envoy Pod selected by the Service.', ['client>envoysvc', 'envoysvc>envoypod']],
    ['Read route configuration', 'Envoy matches the chat path, rewrites it to /v1/chat/completions and resolves the InferencePool backend.', ['route>gateway', 'route>pool']],
    ['Ask the Endpoint Picker', 'Envoy holds the inference payload and sends the picker query over gRPC.', ['pool>eppsvc', 'eppsvc>epppod', 'envoypod>epppod']],
    ['Receive the selection', 'The picker returns the chosen endpoint to Envoy.', ['envoypod>epppod'], true],
    ['Forward the request', 'Envoy sends the HTTP payload to the selected vLLM pod.', ['envoypod>pod']],
  ],
  picker: [
    ['Create separate workloads', 'KServe manages separate Deployments for selection and the configured tokenizer.', ['isvc>epp', 'isvc>tk', 'isvc>sa']],
    ['Publish their pods', 'KServe owns the Services. ReplicaSets bring up the Pods, and the Service selectors identify their endpoints.', ['epprs>epppod', 'tkrs>tkpod', 'isvc>eppsvc', 'isvc>tksvc', 'eppsvc>epppod', 'tksvc>tkpod']],
    ['Optional render request', 'With a render-backed token producer, the EPP calls the tokenizer through its Service. Lab 20 scores text prefixes directly.', ['epppod>tkpod', 'tksvc>tkpod']],
  ],
  native: [
    ['Create the scheduling objects', 'With optional WorkloadWithJob and an explicit Job gang policy, the Job owns its Workload, PodGroup and member Pods.', ['job>workload', 'job>group', 'job>pod']],
    ['Connect policy to membership', 'The PodGroup points to the Workload template. Each member Pod points to the PodGroup.', ['workload>template', 'group>template', 'pod>group']],
    ['Place the group', 'The scheduler checks gang feasibility before binding eligible members. Lab 30 directly applies the PodGroup and Pods.', ['group>scheduler', 'scheduler>node', 'scheduler>pod']],
  ],
  kai: [
    ['Build the PodGroup', 'The pod grouper watches the Job pods, creates the group and annotates its members.', ['job>pod', 'job>group', 'grouper>pod', 'grouper>group', 'pod>group']],
    ['Check capacity', 'The KAI scheduler watches the group and evaluates queue capacity and node feasibility.', ['group>queue', 'scheduler>group', 'scheduler>queue']],
    ['Bind each placement', 'The scheduler creates a BindRequest. The binder watches it and submits the Pod binding with the selected Node.', ['scheduler>bind', 'bind>pod', 'bind>node', 'binder>bind', 'binder>pod']],
  ],
  lws: [
    ['Create the leaders', 'The LeaderWorkerSet owns one leader StatefulSet with two leader replicas.', ['lws>leaders', 'leaders>leader0', 'leaders>leader1']],
    ['Find each worker owner', 'Each leader Pod owns the StatefulSet for its own replica group.', ['leader0>workers0', 'leader1>workers1', 'workers0>worker0', 'workers1>worker1']],
    ['Discover peers', 'With UniquePerReplica, each leader owns a headless Service. Each Service selects that group’s leader and worker.', ['leader0>svc0', 'leader1>svc1', 'svc0>leader0', 'svc1>leader1', 'svc0>worker0', 'svc1>worker1']],
  ],
  disagg: [
    ['Materialize the roles', 'One child LeaderWorkerSet per slice, revision and role.', ['ds>pf', 'ds>dc']],
    ['Trace the owner chain', 'Each child LWS owns the leader StatefulSet. The leader Pod owns its worker StatefulSet.', ['pf>pfsts', 'dc>dcsts', 'pfsts>pfleader', 'dcsts>dcleader', 'pfleader>pfworkers', 'dcleader>dcworkers', 'pfworkers>pfpod', 'dcworkers>dcpod']],
    ['Select a role and revision', 'The DisaggregatedSet owns the role Services in this lab version. Each selects role, slice and revision.', ['ds>pfsvc', 'ds>dcsvc', 'pfsvc>pfleader', 'dcsvc>dcleader', 'pfsvc>pfpod', 'dcsvc>dcpod']],
    ['Scale an external role', 'In the External variant the autoscaler writes RoleScaler /scale and the DisaggregatedSet controller reconciles the LWS replica count.', ['ds>scaler', 'scaler>pf']],
  ],
  grove: [
    ['Workload ownership', 'The PodCliqueSet owns the standalone clique and scaling group. The resulting cliques own their Pods.', ['pcs>standalone', 'pcs>pcsg', 'pcsg>leader', 'pcsg>worker', 'standalone>pods0', 'leader>pods1', 'worker>pods2']],
    ['Describe the gang', 'Grove materializes a PodGang with member references derived from its scheduling composition.', ['pcs>map', 'map>gang', 'pcs>gang', 'gang>pods0', 'gang>pods1', 'gang>pods2']],
    ['Hand placement to KAI', 'The KAI Pod Grouper’s Grove plugin reads the PodGang and generates the KAI PodGroup and its subGroups.', ['grouper>gang', 'grouper>kaigroup']],
    ['Discover the replica', 'The PodCliqueSet owns the headless Service, which selects Pods of this replica.', ['pcs>svc', 'svc>pods0', 'svc>pods1', 'svc>pods2']],
  ],
  dra: [
    ...draTrace,
    ['Allocate, reserve and bind', 'The device meets the minimum. The scheduler records the allocation and reservation at PreBind, then binds the Pod.', ['scheduler>slice', 'scheduler>class', 'scheduler>claim', 'scheduler>node', 'scheduler>pod']],
    ['Prepare and inject', 'The kubelet calls NodePrepareResources and passes the returned CDI device IDs to the CRI runtime.', ['kubelet>pod', 'kubelet>driver', 'driver>kubelet', 'kubelet>runtime', 'runtime>container']],
  ],
  keda: [
    ['Wire the policy', 'KEDA creates the HPA for this ScaledObject. The DisaggregatedSet controller creates the stable scaler for its External role.', ['operator>scaled', 'scaled>hpa', 'scaled>scaler', 'ds>scaler']],
    ['Read the queue', 'Prometheus scrapes prefill leaders. The HPA queries KEDA’s metrics API, which asks the operator for the Prometheus metric.', ['prom>leader', 'operator>prom', 'metrics>operator', 'hpa>metrics']],
    ['Request more groups', 'The HPA writes to the RoleScaler /scale. The DisaggregatedSet controller applies that group count to the child LWS.', ['hpa>scaler', 'scaler>lws', 'ds>lws']],
    ['Create Pods for each group', 'The LWS owns the leader StatefulSet. Each leader Pod owns the worker StatefulSet for its own group.', ['lws>leaders', 'leaders>leader', 'leader>workers', 'workers>worker']],
  ],
  dynamo: [
    ['Grove provider', 'One PodCliqueSet covers the graph, including the frontend clique in this versioned example.', ['dgd>pcs', 'pcs>cliques', 'cliques>grovepods']],
    ['Component provider', 'A single-node component uses a Deployment and ReplicaSet as shown. A multi-node component uses a LeaderWorkerSet.', ['dgd>dcd', 'dcd>deployment', 'deployment>rs', 'rs>componentpods']],
    ['DisaggregatedSet provider', 'At least two eligible multi-node worker roles go into the DisaggregatedSet. The frontend keeps its own DCD and Deployment.', ['dgd>ds', 'ds>rolelws', 'rolelws>roleSets', 'roleSets>dspods', 'dgd>dcd', 'dcd>deployment', 'deployment>rs', 'rs>componentpods']],
  ],
  tp2: [
    ['Publish the leader address', 'The headless Service selects only rank 0. Its EndpointSlice publishes the Pod IP before vLLM becomes ready.', ['service>leader', 'service>slice', 'slice>leader']],
    ['Join the two-rank group', 'Rank 1 resolves the Service name to the leader Pod IP and dials TCP port 29501. Gloo then exchanges tensors over the Pod network.', ['follower>service', 'follower>leader']],
    ['Send a request to rank 0', 'Only the leader runs the HTTP API. The two ranks execute one sharded model together.', ['client>leader', 'follower>leader']],
  ],
};

function edgeKey(from, to) {
  return `${from.split(':')[0]}>${to.split(':')[0]}`;
}

const graphWidth = 1120;
const graphHeight = 480;
const graphBackground = '#101c27';
const nodeHeight = 54;
const defaultNodeWidth = 172;

function nodeAnchor(nodes, endpoint) {
  const [name, side] = endpoint.split(':');
  const [x, y, , , , width = defaultNodeWidth] = nodes[name];
  switch (side) {
    case 'n': return [x, y - nodeHeight / 2];
    case 's': return [x, y + nodeHeight / 2];
    case 'e': return [x + width / 2, y];
    case 'w': return [x - width / 2, y];
    default: throw new Error(`Unknown graph anchor: ${endpoint}`);
  }
}

function labelPosition(points) {
  const segments = points.slice(1).map(([x, y], i) => {
    const [previousX, previousY] = points[i];
    return { position: [(x + previousX) / 2, (y + previousY) / 2], length: Math.hypot(x - previousX, y - previousY) };
  });
  return segments.reduce((longest, segment) => segment.length > longest.length ? segment : longest).position;
}

function rectanglesOverlap(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function labelBox(x, y, width, height) {
  return { left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2 };
}

function findLabelPosition(origin, width, obstacles) {
  const [x, y] = origin;
  const offsets = [
    [0, 0], [0, -19], [0, 19], [0, -37], [0, 37], [0, -51], [0, 51],
    [-31, -24], [31, -24], [-31, 24], [31, 24], [-62, -37], [62, -37],
    [-62, 37], [62, 37], [0, -68], [0, 68],
  ];
  for (const [dx, dy] of offsets) {
    const box = labelBox(x + dx, y + dy, width, 18);
    if (box.left < 1 || box.right > graphWidth - 1 || box.top < 1 || box.bottom > graphHeight - 1) continue;
    if (!obstacles.some(obstacle => rectanglesOverlap(box, obstacle))) return [x + dx, y + dy];
  }
  return origin;
}

function drawGraph(canvas, definition, activeEdges, reverse) {
  const context = canvas.getContext('2d');
  context.setTransform(2, 0, 0, 2, 0, 0);
  context.fillStyle = graphBackground;
  context.fillRect(0, 0, graphWidth, graphHeight);
  const labels = [];
  const activePaths = [];
  for (const [from, to, type, text, bends = [], label] of definition.edges) {
    const points = [nodeAnchor(definition.nodes, from), ...bends, nodeAnchor(definition.nodes, to)];
    const style = graphStyles[type];
    const active = activeEdges?.has(edgeKey(from, to));
    const alpha = !activeEdges || active ? 1 : 0.28;
    if (active && reverse) points.reverse();
    if (active) activePaths.push({ points, color: style.color, type });
    context.globalAlpha = alpha;
    context.strokeStyle = context.fillStyle = style.color;
    context.lineWidth = active ? 3 : 1.65;
    context.setLineDash(style.dash);
    context.beginPath();
    context.moveTo(...points[0]);
    for (const point of points.slice(1)) context.lineTo(...point);
    context.stroke();

    const [x, y] = points.at(-1);
    const [previousX, previousY] = points.at(-2);
    const angle = Math.atan2(y - previousY, x - previousX);
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x - 9 * Math.cos(angle - 0.48), y - 9 * Math.sin(angle - 0.48));
    context.lineTo(x - 9 * Math.cos(angle + 0.48), y - 9 * Math.sin(angle + 0.48));
    context.fill();
    if (text) labels.push({ position: label || labelPosition(points), text, color: style.color, alpha, active });
  }

  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const obstacles = Object.values(definition.nodes).map(([x, y, , , , width = defaultNodeWidth]) =>
    labelBox(x, y, width + 7, nodeHeight + 7));
  context.setLineDash([]);

  // Reserve space for active labels first and paint them above the overview labels.
  const positioned = [];
  for (const label of labels.sort((a, b) => Number(Boolean(b.active)) - Number(Boolean(a.active)))) {
    const font = `600 ${label.active ? 17 : 13.5}px Helvetica Neue, Arial, sans-serif`;
    context.font = font;
    const width = context.measureText(label.text).width + 10;
    const [x, y] = findLabelPosition(label.position, width, obstacles);
    obstacles.push(labelBox(x, y, width + 5, 23));
    positioned.push({ ...label, font, width, x, y });
  }
  for (const { position, text, color, alpha, font, width, x, y } of positioned.reverse()) {
    if (x !== position[0] || y !== position[1]) {
      context.strokeStyle = color;
      context.globalAlpha = 0.65 * alpha;
      context.lineWidth = 0.9;
      context.beginPath();
      context.moveTo(...position);
      context.lineTo(x, y);
      context.stroke();
    }
    context.globalAlpha = 1;
    context.fillStyle = graphBackground;
    context.fillRect(x - width / 2, y - 10, width, 20);
    context.globalAlpha = alpha;
    context.fillStyle = color;
    context.font = font;
    context.fillText(text, x, y);
  }
  context.globalAlpha = 1;
  return activePaths;
}

function pointAlongGraphEdge(points, progress) {
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
  let distance = progress * lengths.reduce((sum, length) => sum + length, 0);
  for (const [i, length] of lengths.entries()) {
    if (length > 0 && distance <= length) {
      const [x, y] = points[i];
      const [nextX, nextY] = points[i + 1];
      return [x + (nextX - x) * distance / length, y + (nextY - y) * distance / length];
    }
    distance -= length;
  }
  return points.at(-1);
}

function mountGraphTrace(graph, canvas, definition, nodes) {
  const slide = graph.closest('section');
  const toolbar = document.createElement('div');
  toolbar.className = 'graph-toolbar screen-only';
  const controls = document.createElement('div');
  controls.className = 'demo-controls';
  const status = document.createElement('output');
  status.className = 'demo-status';
  status.setAttribute('aria-live', 'polite');
  toolbar.append(controls, status);
  graph.parentElement.after(toolbar);

  const trail = document.createElement('canvas');
  trail.width = canvas.width;
  trail.height = canvas.height;
  trail.className = 'graph-trail';
  trail.setAttribute('aria-hidden', 'true');
  graph.append(trail);
  const context = trail.getContext('2d');
  context.scale(2, 2);
  let frame;
  let activeEdges = null;
  let backwards = false;

  function stopTrail() {
    cancelAnimationFrame(frame);
    context.clearRect(0, 0, graphWidth, graphHeight);
  }

  function pulse(paths) {
    if (paths.length === 0 || reducedSlideMotion.matches) return;
    const start = performance.now();
    function paint(now) {
      const progress = (now - start) / 1000;
      context.clearRect(0, 0, graphWidth, graphHeight);
      if (progress >= 1) return;
      for (const { points, color } of paths) {
        const [x, y] = pointAlongGraphEdge(points, progress);
        context.fillStyle = color;
        context.beginPath();
        context.arc(x, y, 4, 0, Math.PI * 2);
        context.fill();
      }
      frame = requestAnimationFrame(paint);
    }
    frame = requestAnimationFrame(paint);
  }

  const trace = graphTraces[graph.dataset.objectGraph];
  const scenarios = graph.dataset.objectGraph === 'dra';
  const gateway = graph.dataset.objectGraph === 'gateway';
  const modes = gateway ? document.createElement('select') : null;
  if (modes) {
    modes.setAttribute('aria-label', 'Gateway trace');
    modes.add(new Option('Request path', 'request'));
    modes.add(new Option('Object wiring', 'objects'));
    controls.append(modes);
    modes.addEventListener('change', () => setTrace(modes.value === 'objects' ? gatewayWiring : trace, 0));
  }
  let outcome;
  if (scenarios) {
    outcome = document.createElement('select');
    outcome.setAttribute('aria-label', 'DRA claim size');
    outcome.add(new Option('≥10 GiB device', 'matching'));
    outcome.add(new Option('≥1 TiB device', 'unmatched'));
    controls.append(outcome);
  }
  const setTrace = mountSlidePlayer(slide, controls, trace, (phase, step, total) => {
    activeEdges = phase ? new Set(phase[2]) : null;
    backwards = Boolean(phase?.[3]);
    const activeNodes = new Set(phase ? phase[2].flatMap(key => key.split('>')) : []);
    graph.dataset.tracing = String(Boolean(phase));
    for (const [key, node] of nodes) node.classList.toggle('graph-node-active', activeNodes.has(key));
    stopTrail();
    const paths = drawGraph(canvas, definition, activeEdges, backwards);
    pulse(modes?.value === 'request' ? paths.filter(path => path.type === 'data') : paths);
    status.value = phase ? `${step + 1}/${total} · ${phase[0]}. ${phase[1]}` : 'Play the trace or step through it. Select any object to inspect its YAML.';
  }, { name: 'trace', resetLabel: 'Overview' });
  outcome?.addEventListener('change', () => {
    if (outcome.value === 'matching') {
      setTrace(trace, 2);
      return;
    }
    setTrace([...draTrace, ['Keep the pod pending', 'No advertised device has 1 TiB. The scheduler cannot allocate the claim, so node binding and CDI injection wait.', ['claim>class', 'scheduler>class', 'scheduler>slice', 'pod>claim']]], 2);
  });
  slide.addEventListener('slidepause', stopTrail);
  window.addEventListener('beforeprint', () => {
    graph.dataset.tracing = 'false';
    drawGraph(canvas, definition);
  });
  window.addEventListener('afterprint', () => {
    graph.dataset.tracing = String(Boolean(activeEdges));
    drawGraph(canvas, definition, activeEdges, backwards);
  });
}

function mountObjectGraphs() {
  for (const graph of document.querySelectorAll('[data-object-graph]')) {
    const definition = objectGraphs[graph.dataset.objectGraph];
    const canvas = document.createElement('canvas');
    canvas.width = graphWidth * 2;
    canvas.height = graphHeight * 2;
    canvas.setAttribute('aria-hidden', 'true');
    graph.append(canvas);
    const nodes = new Map();
    for (const [key, [x, y, title, detail, yaml, width = defaultNodeWidth]] of Object.entries(definition.nodes)) {
      const node = document.createElement(yaml ? 'a' : 'div');
      node.className = 'graph-node';
      node.dataset.objectKey = key;
      node.style.left = `${x / graphWidth * 100}%`;
      node.style.top = `${y / graphHeight * 100}%`;
      node.style.width = `${width / graphWidth * 100}%`;
      node.style.height = `${nodeHeight / graphHeight * 100}%`;
      if (yaml) {
        node.href = `${yamlReferenceUrl}#yaml-${yaml}`;
        node.dataset.yaml = yaml;
      }
      const heading = document.createElement('strong');
      const caption = document.createElement('small');
      heading.textContent = title;
      caption.textContent = detail;
      node.append(heading, caption);
      graph.append(node);
      nodes.set(key, node);
    }

    const caption = document.createElement('figcaption');
    caption.className = 'graph-legend';
    const usedTypes = new Set(definition.edges.map(edge => edge[2]));
    for (const type of usedTypes) {
      const item = document.createElement('span');
      item.dataset.edgeType = type;
      item.textContent = graphStyles[type].label;
      caption.append(item);
    }
    const detail = document.createElement('span');
    detail.textContent = 'Select an object for its YAML';
    detail.className = 'screen-only';
    caption.append(detail);
    graph.after(caption);
    mountGraphTrace(graph, canvas, definition, nodes);
  }
}
