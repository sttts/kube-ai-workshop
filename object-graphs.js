const objectGraphs = {
  serving: {
    nodes: {
      isvc: [510, 34, 'LLMInferenceService', 'qwen', 'isvc'],
      cpu: [925, 34, 'LLMInferenceServiceConfig', 'workshop-cpu', 'runtime-preset', 222],
      deployment: [190, 160, 'Deployment', 'qwen-kserve', 'deployment'],
      service: [565, 160, 'Service', 'qwen-kserve-workload-svc', 'workload-service', 224],
      secret: [925, 160, 'Secret', 'qwen-kserve-self-signed-certs', 'serving-secret', 222],
      rs: [190, 298, 'ReplicaSet', 'current Deployment revision', 'replicaset'],
      slice: [565, 298, 'EndpointSlice', 'ready backing addresses', 'endpoint-slice'],
      pod: [190, 424, 'Pod', 'vLLM + storage initializer', 'model-pod'],
    },
    edges: [
      ['isvc:e', 'cpu:w', 'ref', 'baseRefs'],
      ['isvc:w', 'deployment:n', 'own', 'owns', [[190, 34]]],
      ['isvc:s', 'service:n', 'own', 'owns', [[510, 98], [565, 98]]],
      ['isvc:s', 'secret:n', 'own', 'owns', [[510, 103], [925, 103]], [743, 103]],
      ['deployment:s', 'rs:n', 'own', 'owns'],
      ['rs:s', 'pod:n', 'own', 'owns'],
      ['service:s', 'slice:n', 'own', 'owns slice'],
      ['slice:s', 'pod:e', 'ref', 'endpoint targetRef', [[565, 424]]],
      ['pod:s', 'secret:s', 'ref', 'volumes[].secret.secretName', [[190, 458], [925, 458]], [665, 458]],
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
      envoyrs: [115, 311, 'Envoy ReplicaSet', '', 'replicaset'],
      envoypod: [351, 311, 'Envoy Pods', 'request proxy', 'envoy-deployment'],
      envoysvc: [116, 425, 'Envoy Service', 'ClusterIP · HTTP listener', 'envoy-service'],
      pod: [625, 425, 'vLLM Pods', 'selected backend · 8000', 'model-pod'],
      epppod: [943, 311, 'EPP Pod', 'llm-d chooses endpoint', 'epp-deployment'],
    },
    edges: [
      ['gateway:w', 'class:e', 'ref', 'gatewayClassName'],
      ['route:w', 'gateway:e', 'ref', 'parentRefs'],
      ['route:e', 'pool:w', 'ref', 'backendRef for inference'],
      ['gateway:s', 'envoy:n', 'act', 'Envoy controller reconciles'],
      ['gateway:w', 'proxy:n', 'ref', 'parametersRef', [[238, 34], [238, 93], [116, 93]]],
      ['route:s', 'svc:n', 'ref', 'Service backendRef'],
      ['pool:s', 'eppsvc:n', 'ref', 'endpointPickerRef'],
      ['pool:e', 'pod:e', 'ref', 'selector.matchLabels', [[1090, 34], [1090, 425]]],
      ['envoy:s', 'envoyrs:n', 'own', 'owns', [[352, 240], [115, 240]]],
      ['envoyrs:e', 'envoypod:w', 'own', 'owns'],
      ['envoysvc:e', 'envoypod:s', 'ref', 'selector', [[265, 425], [265, 367], [351, 367]]],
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
      epprs: [390, 302, 'ReplicaSet', 'EPP revision', 'replicaset'],
      tkrs: [730, 302, 'ReplicaSet', 'tokenizer revision', 'replicaset'],
      tksvc: [968, 302, 'Tokenizer Service', 'qwen-tokenizer', 'tokenizer-service'],
      epppod: [390, 433, 'EPP Pod', 'endpoint selection', 'epp-deployment'],
      tkpod: [730, 433, 'Tokenizer Pod', 'vLLM render endpoint', 'tokenizer-deployment'],
    },
    edges: [
      ['isvc:w', 'epp:n', 'own', 'owns', [[175, 42]]],
      ['isvc:s', 'sa:n', 'own', 'owns'],
      ['isvc:e', 'tk:n', 'own', 'owns', [[930, 42]]],
      ['epp:s', 'epprs:n', 'own', 'owns', [[175, 237], [390, 237]]],
      ['tk:s', 'tkrs:n', 'own', 'owns', [[930, 237], [730, 237]]],
      ['epprs:s', 'epppod:n', 'own', 'owns'],
      ['tkrs:s', 'tkpod:n', 'own', 'owns'],
      ['eppsvc:s', 'epppod:w', 'ref', 'selector', [[150, 433]]],
      ['tksvc:s', 'tkpod:e', 'ref', 'selector', [[968, 433]]],
      ['epppod:e', 'tkpod:w', 'data', 'render request via Service'],
      ['epp:e', 'sa:w', 'ref', 'pod serviceAccountName'],
    ],
  },
  native: {
    nodes: {
      job: [530, 38, 'Job', 'WorkloadWithJob enabled', 'native-job', 222],
      workload: [165, 173, 'Workload', 'scheduling.k8s.io/v1beta1', 'workload'],
      group: [530, 173, 'PodGroup', 'runtime scheduling policy', 'native-group'],
      pod: [900, 173, 'Pod A and Pod B', 'same scheduling group', 'member-pod', 222],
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
      job: [110, 40, 'Job', 'minimum member annotation', 'kai-job', 208],
      pod: [380, 40, 'Pod', 'schedulerName: kai-scheduler', 'kai-job', 222],
      grouper: [674, 40, 'KAI pod grouper', 'constructs the group', 'kai-grouper-deployment'],
      group: [990, 40, 'KAI PodGroup', 'minMember: 2', 'kai-group'],
      queue: [988, 190, 'Queue', 'default-queue', 'kai-queue'],
      scheduler: [682, 190, 'KAI scheduler', 'queue and node feasibility', 'kai-scheduler-deployment'],
      bind: [380, 308, 'BindRequest', 'podName and selectedNode', 'kai-bind'],
      binder: [676, 308, 'KAI binder', 'submits the binding', 'kai-binder-deployment'],
      node: [988, 308, 'Node', 'selectedNode', 'node'],
    },
    edges: [
      ['job:e', 'pod:w', 'own', 'owns'],
      ['pod:e', 'grouper:w', 'act', 'watches pods'],
      ['grouper:e', 'group:w', 'act', 'creates'],
      ['group:s', 'queue:n', 'ref', 'spec.queue'],
      ['scheduler:e', 'queue:w', 'act', 'evaluates capacity'],
      ['group:w', 'scheduler:n', 'act', 'passes group to scheduler', [[838, 40], [838, 115], [682, 115]]],
      ['scheduler:w', 'bind:n', 'act', 'creates', [[380, 190]]],
      ['bind:n', 'pod:s', 'ref', 'spec.podName', [[380, 240], [265, 240], [265, 100], [380, 100]], [265, 164]],
      ['bind:e', 'binder:w', 'act', 'watches requests'],
      ['binder:e', 'node:w', 'act', 'binds pod to node'],
    ],
  },
  lws: {
    nodes: {
      lws: [545, 35, 'LeaderWorkerSet', 'engine · replicas: 2 · size: 2', 'lws', 238],
      leaders: [545, 126, 'Leader StatefulSet', 'engine · replicas: 2', 'leader-sts', 220],
      leader0: [270, 218, 'Leader Pod', 'engine-0', 'leader-pod'],
      leader1: [820, 218, 'Leader Pod', 'engine-1', 'leader-pod'],
      workers0: [270, 318, 'Worker StatefulSet', 'engine-0 · replicas: 1', 'worker-sts', 215],
      workers1: [820, 318, 'Worker StatefulSet', 'engine-1 · replicas: 1', 'worker-sts', 215],
      worker0: [270, 420, 'Worker Pod', 'engine-0-1', 'worker-pod'],
      worker1: [820, 420, 'Worker Pod', 'engine-1-1', 'worker-pod'],
      svc0: [545, 218, 'Headless Services', 'one per replica group here', 'headless-service', 224],
    },
    edges: [
      ['lws:s', 'leaders:n', 'own', 'owns'],
      ['leaders:w', 'leader0:n', 'own', 'owns', [[270, 126]]],
      ['leaders:e', 'leader1:n', 'own', 'owns', [[820, 126]]],
      ['leader0:s', 'workers0:n', 'own', 'owns'],
      ['leader1:s', 'workers1:n', 'own', 'owns'],
      ['workers0:s', 'worker0:n', 'own', 'owns'],
      ['workers1:s', 'worker1:n', 'own', 'owns'],
      ['svc0:w', 'leader0:e', 'ref', 'group selector'],
      ['svc0:e', 'leader1:w', 'ref', 'group selector'],
      ['svc0:s', 'worker0:e', 'ref', 'peer DNS', [[545, 420]], [449, 420]],
      ['svc0:s', 'worker1:w', 'ref', 'peer DNS', [[545, 420]], [642, 420]],
    ],
  },
  disagg: {
    nodes: {
      ds: [540, 40, 'DisaggregatedSet', 'inference · one slice', 'disagg'],
      pf: [266, 164, 'LeaderWorkerSet', 'slice 0 · revision · prefill', 'role-lws', 226],
      dc: [802, 164, 'LeaderWorkerSet', 'slice 0 · revision · decode', 'role-lws', 226],
      pfsts: [266, 292, 'StatefulSets', 'leader and per-group workers', 'worker-sts', 228],
      dcsts: [802, 292, 'StatefulSets', 'leader and per-group workers', 'worker-sts', 228],
      pfpod: [266, 422, 'Prefill Pods', 'ranked role groups', 'worker-pod'],
      dcpod: [802, 422, 'Decode Pods', 'ranked role groups', 'worker-pod'],
      scaler: [540, 164, 'RoleScaler', 'external scaling only', 'role-scaler'],
      svc: [540, 292, 'Role Services', 'revision-aware selectors', 'role-service'],
    },
    edges: [
      ['ds:w', 'pf:n', 'own', 'owns per slice × revision × role', [[266, 40]]],
      ['ds:e', 'dc:n', 'own', 'owns per slice × revision × role', [[802, 40]]],
      ['ds:s', 'scaler:n', 'own', 'owns stable scaler'],
      ['scaler:w', 'pf:e', 'act', 'controller applies /scale'],
      ['pf:s', 'pfsts:n', 'own', 'leader ownership'],
      ['dc:s', 'dcsts:n', 'own', 'leader ownership'],
      ['pfsts:s', 'pfpod:n', 'own', 'own'],
      ['dcsts:s', 'dcpod:n', 'own', 'own'],
      ['svc:s', 'pfpod:e', 'ref', 'selects slice, role, revision', [[540, 387], [365, 387], [365, 422]], [443, 387]],
      ['svc:s', 'dcpod:w', 'ref', 'selects slice, role, revision', [[540, 387], [707, 387], [707, 422]], [620, 387]],
    ],
  },
  grove: {
    nodes: {
      pcs: [428, 38, 'PodCliqueSet', 'inference', 'pcs'],
      standalone: [113, 236, 'PodClique', 'frontend', 'clique'],
      pcsg: [428, 138, 'PodCliqueScalingGroup', 'worker-pair', 'pcsg', 221],
      leader: [351, 236, 'PodClique', 'leader', 'clique'],
      worker: [590, 236, 'PodClique', 'worker', 'clique'],
      pods0: [113, 380, 'Frontend Pod', '', 'grove-pod'],
      pods1: [351, 380, 'Leader Pod', '', 'grove-pod'],
      pods2: [590, 380, 'Worker Pod', '', 'grove-pod'],
      map: [937, 38, 'PodGangMap', 'composition per PCS replica', 'gangmap', 235],
      gang: [937, 138, 'PodGang', 'placement unit', 'podgang'],
      kaigroup: [937, 254, 'KAI PodGroup', 'subGroups per gang and clique', 'grove-kai-group', 220],
      svc: [937, 380, 'Headless Service', 'replica DNS', 'grove-service'],
    },
    edges: [
      ['pcs:w', 'standalone:n', 'own', 'owns', [[113, 38]]],
      ['pcs:s', 'pcsg:n', 'own', 'owns'],
      ['pcsg:w', 'leader:n', 'own', 'owns', [[285, 138], [285, 185], [351, 185]]],
      ['pcsg:e', 'worker:n', 'own', 'owns', [[590, 138]]],
      ['standalone:s', 'pods0:n', 'own', 'owns'],
      ['leader:s', 'pods1:n', 'own', 'owns'],
      ['worker:s', 'pods2:n', 'own', 'owns'],
      ['pcs:e', 'map:w', 'own', 'owns'],
      ['map:s', 'gang:n', 'act', 'Grove materializes'],
      ['pcs:e', 'gang:w', 'own', 'owns', [[730, 38], [730, 105], [826, 105], [826, 138]], [775, 105]],
      ['gang:s', 'kaigroup:n', 'act', 'Grove maps to subGroups'],
      ['gang:w', 'pods2:e', 'ref', 'member references', [[762, 138], [762, 380]], [762, 317]],
      ['svc:w', 'pods2:s', 'ref', 'replica selector', [[813, 380], [813, 439], [590, 439]], [729, 439]],
    ],
  },
  dra: {
    nodes: {
      driver: [128, 54, 'Driver DaemonSet', 'mock kubelet plugin', 'dra-driver', 215],
      slice: [415, 54, 'ResourceSlice', 'device pool and capacities', 'resource-slice'],
      class: [709, 54, 'DeviceClass', 'gpu.example.com', 'device-class'],
      kubelet: [990, 54, 'Kubelet', 'node-side preparation'],
      template: [128, 206, 'ResourceClaimTemplate', 'demo-device', 'claim-template', 234],
      claim: [415, 206, 'ResourceClaim', 'per-pod allocation status', 'resource-claim', 215],
      scheduler: [709, 206, 'kube-scheduler', 'matches nodes and devices'],
      node: [990, 206, 'Node', 'chosen worker', 'node'],
      pod: [420, 400, 'Pod', 'dra-client', 'dra-pod'],
      container: [813, 400, 'Container', 'client gets the prepared device', 'dra-pod', 245],
    },
    edges: [
      ['driver:e', 'slice:w', 'act', 'publishes inventory'],
      ['class:w', 'slice:e', 'ref', 'matches available devices'],
      ['template:e', 'claim:w', 'act', 'controller instantiates'],
      ['claim:n', 'class:s', 'ref', 'deviceClassName', [[415, 124], [709, 124]], [562, 124]],
      ['scheduler:w', 'claim:e', 'act', 'writes status.allocation'],
      ['scheduler:e', 'node:w', 'act', 'selects feasible node'],
      ['node:n', 'kubelet:s', 'act', 'kubelet runs on node'],
      ['kubelet:n', 'driver:n', 'act', 'NodePrepareResources', [[990, 9], [128, 9]], [565, 13]],
      ['pod:n', 'claim:s', 'own', 'owns generated claim'],
      ['pod:w', 'template:s', 'ref', 'resourceClaimTemplateName', [[128, 400]], [225, 400]],
      ['pod:e', 'container:w', 'ref', 'container resources.claims'],
      ['kubelet:e', 'container:e', 'act', 'passes CDI device IDs', [[1102, 54], [1102, 400]], [1012, 348]],
    ],
  },
  dynamo: {
    nodes: {
      dgd: [530, 45, 'DynamoGraphDeployment', 'vLLM graph', 'dynamo-graph', 235],
      frontend: [160, 180, 'DynamoComponentDeployment', 'frontend', 'dynamo-component', 265],
      prefill: [530, 180, 'DynamoComponentDeployment', 'prefill', 'dynamo-component', 265],
      decode: [892, 180, 'DynamoComponentDeployment', 'decode', 'dynamo-component', 265],
      deployment: [160, 321, 'Deployment', 'frontend reconciliation path', 'deployment', 224],
      pcs: [720, 321, 'PodCliqueSet', 'when Grove is configured', 'pcs', 223],
      rs: [159, 424, 'ReplicaSet and frontend Pods', '', 'replicaset', 247],
      group: [721, 424, 'PodCliques and worker Pods', 'Grove handles workload lifecycle', 'clique', 251],
    },
    edges: [
      ['dgd:w', 'frontend:n', 'own', 'owns component', [[160, 45]]],
      ['dgd:s', 'prefill:n', 'own', 'owns component'],
      ['dgd:e', 'decode:n', 'own', 'owns component', [[892, 45]]],
      ['frontend:s', 'deployment:n', 'act', 'operator reconciles'],
      ['deployment:s', 'rs:n', 'own', 'owns ReplicaSet'],
      ['prefill:s', 'pcs:w', 'act', 'lowers role to Grove', [[530, 321]]],
      ['decode:s', 'pcs:e', 'act', 'lowers role to Grove', [[892, 321]]],
      ['pcs:s', 'group:n', 'act', 'reconciles roles to pods'],
    ],
  },
};

const graphStyles = {
  own: { color: '#70ddc9', label: 'Ownership', dash: [] },
  ref: { color: '#a9cbff', label: 'Reference or selector', dash: [7, 5] },
  act: { color: '#ffcb79', label: 'Reconciliation or action', dash: [2, 5] },
  data: { color: '#f0f7f9', label: 'Request path', dash: [11, 4, 2, 4] },
};

const graphWidth = 1120;
const graphHeight = 480;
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

function drawGraph(canvas, definition) {
  const context = canvas.getContext('2d');
  context.scale(2, 2);
  const labels = [];
  for (const [from, to, type, text, bends = [], label] of definition.edges) {
    const points = [nodeAnchor(definition.nodes, from), ...bends, nodeAnchor(definition.nodes, to)];
    const style = graphStyles[type];
    context.strokeStyle = context.fillStyle = style.color;
    context.lineWidth = 1.65;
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
    labels.push({ position: label || labelPosition(points), text, color: style.color });
  }

  context.font = '600 13.5px Helvetica Neue, Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const obstacles = Object.values(definition.nodes).map(([x, y, , , , width = defaultNodeWidth]) =>
    labelBox(x, y, width + 7, nodeHeight + 7));
  context.setLineDash([]);
  for (const { position, text, color } of labels) {
    const width = context.measureText(text).width + 10;
    const [x, y] = findLabelPosition(position, width, obstacles);
    if (x !== position[0] || y !== position[1]) {
      context.strokeStyle = color;
      context.globalAlpha = 0.65;
      context.lineWidth = 0.9;
      context.beginPath();
      context.moveTo(...position);
      context.lineTo(x, y);
      context.stroke();
      context.globalAlpha = 1;
    }
    context.fillStyle = '#101c27';
    context.fillRect(x - width / 2, y - 9, width, 18);
    context.fillStyle = color;
    context.fillText(text, x, y);
    obstacles.push(labelBox(x, y, width + 5, 21));
  }
}

function mountObjectGraphs() {
  for (const graph of document.querySelectorAll('[data-object-graph]')) {
    const definition = objectGraphs[graph.dataset.objectGraph];
    const canvas = document.createElement('canvas');
    canvas.width = graphWidth * 2;
    canvas.height = graphHeight * 2;
    canvas.setAttribute('aria-hidden', 'true');
    graph.append(canvas);
    drawGraph(canvas, definition);

    for (const [x, y, title, detail, yaml, width = defaultNodeWidth] of Object.values(definition.nodes)) {
      const node = document.createElement(yaml ? 'a' : 'div');
      node.className = 'graph-node';
      node.style.left = `${x / graphWidth * 100}%`;
      node.style.top = `${y / graphHeight * 100}%`;
      node.style.width = `${width / graphWidth * 100}%`;
      node.style.height = `${nodeHeight / graphHeight * 100}%`;
      if (yaml) node.href = `#yaml-${yaml}`;
      const heading = document.createElement('strong');
      const caption = document.createElement('small');
      heading.textContent = title;
      caption.textContent = detail;
      node.append(heading, caption);
      graph.append(node);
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
    caption.append(detail);
    graph.after(caption);
  }
}
