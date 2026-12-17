# Workshop agenda and lab design

Participants should already know Deployments, Services, container resource requests, and `kubectl`. By the end they should be able to trace a chat request to a model process, explain the router's backend choice, explain why a pod group waits, and trace a device claim from published inventory to a container.

## Agenda

| Topic | What to do | Lab or walkthrough |
| --- | --- | --- |
| [kind preflight](https://sttts.github.io/kube-ai-workshop/slides.html#control-planes) | Verify four nodes and the PodGroup API. | [🔗](README.md#before-the-workshop "Open the kind preflight checks") |
| [Standalone vLLM on CPU](https://sttts.github.io/kube-ai-workshop/slides.html#vllm-pod) | Generate a chat completion with Qwen. | [🔗](labs/05-vllm/README.md#start-the-pod "Open the standalone vLLM lab") |
| [Tensor parallelism (TP=2)](https://sttts.github.io/kube-ai-workshop/slides.html#vllm-command) | Shard each layer across two CPU ranks. | [🔗](labs/06-tp2/README.md#start-two-ranks-and-generate-a-completion "Open the tensor parallelism lab") |
| [Pipeline parallelism (PP=2)](https://sttts.github.io/kube-ai-workshop/slides.html#vllm-command) | Split the model layers across two stages. | [🔗](labs/07-pp2/README.md#start-two-stages "Open the pipeline parallelism lab") |
| [Serve a model with KServe](https://sttts.github.io/kube-ai-workshop/slides.html#serving-section) | Trace the generated vLLM launch command. | [🔗](labs/10-serve/README.md#apply-the-service "Open the KServe lab") |
| [Route across replicas with llm-d](https://sttts.github.io/kube-ai-workshop/slides.html#routing-section) | Identify the backend chosen for a request. | [🔗](labs/20-route/README.md "Open the llm-d routing lab") |
| [Native gang scheduling](https://sttts.github.io/kube-ai-workshop/slides.html#gang-scheduling) | Compare one, zero and two Pod placements. | [🔗](labs/30-gang/README.md#schedule-two-independent-pods "Open the native gang scheduling lab") |
| [KAI Scheduler](https://sttts.github.io/kube-ai-workshop/slides.html#kai) | Trace the queue and minimum member count. | [🔗](labs/40-kai/README.md#repeat-the-one-slot-experiment "Open the KAI Scheduler lab") |
| [DRA with a mock driver](https://sttts.github.io/kube-ai-workshop/slides.html#dra-section) | Compare a matching claim with a pending Pod. | [🔗](labs/50-dra/README.md#driver-inventory "Open the DRA driver lab") |
| [DRA with static inventory](https://sttts.github.io/kube-ai-workshop/slides.html#dra-lab) | Allocate a device with both node calls skipped. | [🔗](labs/50-dra/README.md#static-inventory-without-a-node-plugin "Open the static DRA lab") |
| [LeaderWorkerSet](https://sttts.github.io/kube-ai-workshop/slides.html#lws-section) | Trace leaders, workers and per-replica Services. | [🔗](labs/60-hierarchies/README.md#leaderworkerset "Open the LeaderWorkerSet lab") |
| [DisaggregatedSet](https://sttts.github.io/kube-ai-workshop/slides.html#disaggset-section) | Follow the prefill and decode role hierarchies. | [🔗](labs/60-hierarchies/README.md#disaggregatedset "Open the DisaggregatedSet lab") |
| [Grove](https://sttts.github.io/kube-ai-workshop/slides.html#grove-objects) | Trace PodCliques into a KAI scheduling group. | [🔗](labs/60-hierarchies/README.md#grove-with-kai "Open the Grove lab") |
| [Dynamo orchestration](https://sttts.github.io/kube-ai-workshop/slides.html#dynamo) | Compare three workload providers. | [🔗](#dynamo-walkthrough "Open the Dynamo walkthrough") |
| [KEDA role scaling](https://sttts.github.io/kube-ai-workshop/slides.html#scaling) | Follow the queue metric through HPA to RoleScaler. | [🔗](#keda-walkthrough "Open the KEDA walkthrough") |

## Lab sequence

[Before the clock](README.md#before-the-workshop), run `bash scripts/bootstrap-kind.sh` to prepare four nodes, the model image, a shared Qwen snapshot, the controllers and the mock DRA inventory. For the live serving labs, all Pods read the snapshot from the workers. The live labs run on kind. Dynamo and KEDA are architecture walkthroughs. Apply one numbered phase at a time and inspect the checkpoint before moving on. Each live phase should have a complete YAML file, a copyable apply command and a reset or cleanup command. Keep installer manifests versioned and expose waits for CRD establishment, controller availability, and model readiness.

| Phase | Change in YAML | What to inspect |
| --- | --- | --- |
| 00 | kind feature gates, namespaces, serving dependencies | API discovery, controller availability and active kubeconfig. |
| 05 | CPU-only vLLM `Pod` with Qwen2.5-0.5B-Instruct | Inspect readiness, then send a chat completion through a Pod port-forward. Delete the Pod before the KServe lab. |
| 06 | CPU vLLM `pod-tp2.yaml` | Shard each layer across two local Gloo ranks and send a real completion. |
| 07 | CPU vLLM `pod-pp2.yaml` | Split the layer stack across two pipeline stages in one Pod and send a real completion. |
| 10 | CPU model preset and a single `LLMInferenceService` | Requested CR, applied configs, rendered container spec, running vLLM argv and a real response. Follow the hostPath mount, local weight loading and readiness in order. |
| 20 | `replicas: 2` and a managed route and picker | Inspect the generated route, pool and effective picker profile. Stream the two shared-prefix requests from the slides. Identify the selected pods and compare their vLLM cache counters. |
| 30 | One worker slot blocker and two independent pods | With one slot left, one pod gets a node and its peer waits. Delete the independent pods before the next phase. |
| 31 | `PodGroup` with `minCount: 2` and two pods referencing it | With one slot left, both `spec.nodeName` fields stay empty. Release the blocker and watch both pods receive node assignments. Check application readiness separately. |
| 40 | KAI queue and workload with `schedulerName: kai-scheduler` | Compare native `minCount` with KAI `minMember` and inspect the fully qualified KAI `PodGroup` resource. |
| 50 | Mock DRA driver, `ResourceClaimTemplate` and Pod | Follow `ResourceSlice` inventory and `DeviceClass` selection, the generated claim's allocation, and the injected mock device. Compare a 10 GiB requirement with an unmatched 1 TiB requirement. |
| 51 | Static DRA `DeviceClass`, `ResourceSlice` and claim | Confirm the 16 GiB virtual allocation and both skipped kubelet DRA operations. |
| 60 | CPU stand-in for `LeaderWorkerSet` | Trace the leader and worker StatefulSets, Pods and per-replica Services. Inspect the DisaggregatedSet and Grove hierarchies in the same station. |

Use the same placement constraint in the independent and grouped runs. The local demo uses a declared `hostPort` to create one predictable slot per worker. No CPU load or accelerator inventory is needed to reproduce the shortage. The `PodGroup` comparison uses newly created pods because `spec.schedulingGroup` is immutable.

## Slide outline

| Slide | Title | Visual and technical content |
| --- | --- | --- |
| 1 | Building Distributed AI Workloads on Kubernetes | Karaoke cover and workshop title. |
| 2 | How the workshop started | The original 12:39 workshop request with reactions. |
| 3 | Workshop agenda | Preflight, live labs and architecture walkthroughs. |
| 4 | [Foundations](https://sttts.github.io/kube-ai-workshop/slides.html#foundations-section) | Preview the model, serving engine and Kubernetes control plane. |
| 5 | Inside a decoder-only LLM | Follow the 24-layer Qwen model from embeddings to next-token scores. Zoom into causal self-attention and the dense FFN, then trace one token through a top-2 MoE alternative. |
| 6 | [Lab 1 · Run vLLM on CPU](https://sttts.github.io/kube-ai-workshop/slides.html#vllm-lab-section) | Preview the standalone Qwen CPU lab. |
| 7 | Start vLLM in a Pod | Annotated Lab 1 Pod command, local model path, readiness and a direct Pod port-forward. |
| 8 | Generate a chat completion | Open the Pod port-forward in one terminal and send the JSON request from a second terminal. |
| 9 | [Inside LLM inference](https://sttts.github.io/kube-ai-workshop/slides.html#inference-section) | Preview prompt processing, time to first token and decode cadence. |
| 10 | From prompt to streamed tokens | Play one cold request. Watch prefill build KV layer by layer, follow the arrival-to-first-token bracket, and trace how each decode step uses the previous token. |
| 11 | Continuous batching reshapes each step | Step through a three-request batch. See one token per decoding request, a short prompt joining, and a completed request leaving. |
| 12 | Why separate prefill and decode? | Watch three named prompt tokens fill KV from the bottom layer up. Watch every active request emit one token per decode step. In the four-request run, B finishes and the already-prefilled E joins its slot. Compare independent KV histories, per-step HBM reads and the handoff cost. |
| 13 | [Model parallelism](https://sttts.github.io/kube-ai-workshop/slides.html#parallelism-section) | Preview model placement and the TP=2 and PP=2 CPU exercises. |
| 14 | LLM parallelism across Pods | Read the transformer stack from embeddings to logits. Trace model copies, tensor shards, vertical pipeline stages and a four-rank expert group over two two-rank attention groups. |
| 15 | Same prefix, different questions | Trace how Request 1 warms Pod A. Compare full-block reuse with recomputation for Request 2. Play the warm and cold paths together, then add queueing to Pod A to see which first token arrives sooner. |
| 16 | Start vLLM, then add ranks | Compare a plain server with the GPU example and run TP=2 and PP=2 in separate CPU Pod exercises. |
| 17 | How two TP Pods find each other | Trace the headless Service, EndpointSlice, rank-0 TCPStore and peer Gloo traffic. |
| 18 | Run TP=2 on kind | Generate the same completion with two ranks inside one Pod and with one rank per kind worker. |
| 19 | [Serving on Kubernetes](https://sttts.github.io/kube-ai-workshop/slides.html#serving-section) | Introduce model workload reconciliation and request routing. |
| 20 | Who makes each decision | Distinguish workload reconciliation, request routing, Pod placement and request execution. Map Dynamo Operator, Modelplane, Dynamo Router, SGLang and TensorRT-LLM to the relevant roles. |
| 21 | Serve a real model on CPU | Trace the preloaded Qwen snapshot from the host through kind and the Pod mount to vLLM. |
| 22 | What KServe rolls out for one replica | Walk from the applied Lab 10 service and two preset inputs to the Deployment, ReplicaSet and Pod. Trace the Service, EndpointSlice, TLS Secret and namespace defaults. |
| 23 | Inside the generated KServe Pod | Read the main container, port, probes, CPU limits and seven mounts. Open the complete observed Pod spec. |
| 24 | KServe overlays to vLLM argv | Separate local Kustomize overlays, optional Server-Side Apply and KServe strategic merge. Follow the CPU preset’s image and env overrides. |
| 25 | Where the vLLM launch script comes from | Locate the installed script and trace the merged spec, service metadata and controller configuration into Go template rendering. Compare it with the running vLLM argv. |
| 26 | [Route requests to model replicas](https://sttts.github.io/kube-ai-workshop/slides.html#routing-section) | Separate HTTPRoute matching, endpoint selection and forwarding to the chosen Pod. |
| 27 | Trace the route and the picker callback | Trace the picker’s endpoint selection and the model pod’s local KV lookup. Check the effective picker profile and the runtime cache counters in the lab. |
| 28 | Gateway, route, pool and endpoint selection | Follow the external POST through the Envoy Service port-forward, the route and pool, the picker and the selected vLLM Pod. |
| 29 | Endpoint Picker and tokenizer workloads | Inspect the Kubernetes objects behind endpoint selection and optional render-backed tokenization. |
| 30 | Where the tokenizer fits | Revisit the decoder stack with the tokenizer at the bottom. Trace token IDs to embeddings in the model Pod and to prefix matching in the picker. |
| 31 | [How an InferencePool wires in the picker](https://sttts.github.io/kube-ai-workshop/slides.html#inference-pool) | Compare the generated InferencePool spec and chat rule backend reference. Follow the Pod selector, model port, EPP Service port and fallback policy. |
| 32 | How the Endpoint Picker is configured | Read the effective `EndpointPickerConfig`, resolve plugin instances and weights, and trace the policy from KServe to the EPP Pod. |
| 33 | How EPP scores and picks a backend | Follow the profile handler, four weighted scorers and endpoint picker. Compare two Pods to see when estimated prefix reuse outweighs queue depth. |
| 34 | [LeaderWorkerSet](https://sttts.github.io/kube-ai-workshop/slides.html#lws-section) | Introduce the replica group as the unit Kubernetes manages. |
| 35 | [What is one LWS replica?](https://sttts.github.io/kube-ai-workshop/slides.html#lws-replica-group) | Map the lab YAML to the four Pods in two replica groups and open the ownership graph. |
| 36 | [How do workers find the leader?](https://sttts.github.io/kube-ai-workshop/slides.html#lws-peer-discovery) | Follow the headless Service selector and distinguish peer discovery from inference routing. |
| 37 | [How does one group recover?](https://sttts.github.io/kube-ai-workshop/slides.html#lws-lifecycle) | Trace what a worker restart does to its group and compare the startup policies. |
| 38 | [Roll out one replica group at a time](https://sttts.github.io/kube-ai-workshop/slides.html#lws-rollout) | Step through a rolling update and relate surge and availability budgets to groups and Pods. |
| 39 | [DisaggregatedSet](https://sttts.github.io/kube-ai-workshop/slides.html#disaggset-section) | Learn why two serving roles need one coordinated update and one revision per request. |
| 40 | [Which Pods are inference endpoints?](https://sttts.github.io/kube-ai-workshop/slides.html#disaggset-role-matching) | Select HTTP-serving LWS leaders by worker index, then split candidates by role. |
| 41 | [Why roll prefill and decode together?](https://sttts.github.io/kube-ai-workshop/slides.html#disaggset-why-coherence) | Trace version-matched KV handoff and see how independent rollouts can strand Ready groups. |
| 42 | [Advance roles in proportion](https://sttts.github.io/kube-ai-workshop/slides.html#disaggset-coherent-updates) | Step through two prefill and four decode groups with readiness and per-role surge budgets. |
| 43 | [Route each request within one revision](https://sttts.github.io/kube-ai-workshop/slides.html#disaggset-revision-gating) | Configure the llm-d v0.10.0 screener and compare eligible traffic shares. |
| 44 | [Gang scheduling](https://sttts.github.io/kube-ai-workshop/slides.html#gang-scheduling) | Introduce the PodGroup and its minimum size before the one-slot exercise. |
| 45 | What happens with one free slot? | Switch from independent pods to a gang and remove the blocker to animate the bindings. |
| 46 | The native scheduler places a minimum group | `minCount` and `spec.schedulingGroup` next to the transition from zero to two bound. |
| 47 | Workload templates and running PodGroups | Alpha Job integration. Contrast the controller-generated chain with the manual PodGroup lab. |
| 48 | KAI adds queue policy to placement | Scheduler selection, queue membership and the Job's minimum member count. |
| 49 | KAI queue admission and pod binding | Queue, PodGroup, BindRequest, binder and selected Node. |
| 50 | [Dynamic Resource Allocation](https://sttts.github.io/kube-ai-workshop/slides.html#dra-section) | Show how the scheduler matches a ResourceClaim to advertised devices. |
| 51 | Discover devices before making a claim | Conventional extended GPU resources, ResourceSlice inventory and DeviceClass. |
| 52 | Follow a claim into the container | Walk inventory, CEL matching, allocation and reservation, Pod binding and runtime CDI injection. |
| 53 | Wire a claim to the container | Compare the lab's CEL selector, Pod-level claim reference and container claim name. |
| 54 | Allocate one device and explain a failure | Matching and impossible device requirements on the same kind cluster. |
| 55 | [Inside a GPU node](https://sttts.github.io/kube-ai-workshop/slides.html#gpu-node-section) | Preview device preparation, CDI injection and the CUDA driver stack. |
| 56 | One allocated GPU reaches a container | Trace DRA node preparation, CDI device IDs and CRI container creation on an NVIDIA node. |
| 57 | What runs when CUDA launches a kernel? | Trace the inference process, CUDA runtime, user-mode driver, host kernel module and physical GPU. |
| 58 | [Workload hierarchies](https://sttts.github.io/kube-ai-workshop/slides.html#workload-section) | Preview the leader ownership chain from a LeaderWorkerSet to a Pod. |
| 59 | Which unit does each manifest define? | Compare group sizes, role slices and clique scaling. Follow each manifest’s nesting down to its Pod spec. |
| 60 | LeaderWorkerSet down to the pods | Leader and worker StatefulSets, pod ownership and headless DNS. |
| 61 | DisaggregatedSet down to the pods | Slices, revisions, roles, child LWS, role Services and the RoleScaler. |
| 62 | Grove down to the pods | PodCliqueSet, PodCliqueScalingGroup, PodClique, PodGangMap, PodGang and the KAI PodGroup. |
| 63 | From a Dynamo graph to scheduled pods | Dynamo v1.7.1 comparison of Grove, component and DisaggregatedSet providers. |
| 64 | [Autoscaling with KEDA](https://sttts.github.io/kube-ai-workshop/slides.html#keda-section) | Preview metric-driven scaling of a single serving role. |
| 65 | [Which serving role needs capacity?](https://sttts.github.io/kube-ai-workshop/slides.html#scaling) | Relate prefill and decode bottlenecks to metrics. Change the queue and compute HPA’s group recommendation. |
| 66 | Follow KEDA from the metric to the Pods | Trace the scrape, external metrics API, HPA write, RoleScaler and child workload ownership. |
| 67 | Wire a ScaledObject to one role | Match the ScaledObject to the generated RoleScaler and set the PromQL query and target. |
| 68 | When can new groups serve requests? | Observe desired and ready groups, identify stalled scale-up, and separate scale-down stabilization from draining. |


Graph edges use distinct styles for ownership, references or selectors, controller actions, and request traffic. Play or step through the highlighted edges to distinguish an `ownerReferences` edge from an `HTTPRoute` reference, a Service selector, or a scheduler action. Select a resource to inspect its labeled YAML excerpt while keeping your place on the graph. Generated names reflect example snapshots; use the lab selectors for your own object names. Use the [YAML reference](YAML-REFERENCE.md) for all object excerpts and the lab files for complete manifests and commands.

## Architecture walkthroughs

### Dynamo walkthrough

Read a concrete `DynamoGraphDeployment` together with its generated Grove resources. Discuss minimum viable role groups, startup ordering, and the difference between binding pods and establishing distributed rank or rendezvous. The Dynamo graph is a walkthrough. [Dynamo Mocker](https://docs.dynamo.nvidia.com/dynamo/v1.7.1/kubernetes/auto-deployment/dynamo-profiler) can simulate serving behavior at the application layer.

### KEDA walkthrough

Start with [the prefill queue example](https://sttts.github.io/kube-ai-workshop/slides.html#scaling). At 19 queued requests and a target of 8 per group, the raw HPA recommendation is 3 groups. The example uses a warm floor of 1 and a ceiling of 4. With two Pods per prefill group, 3 groups request 6 Pods. Decode keeps its own replica count. Prometheus needs the `prefill-leaders` scrape job to expose one queue series per group.

Open the [object graph](https://sttts.github.io/kube-ai-workshop/slides.html#keda-objects) and the [ScaledObject YAML](YAML-REFERENCE.md#yaml-scaledobject). This walkthrough assumes KEDA, Prometheus and a serving workload with a role-aware route. For a standalone LeaderWorkerSet, the HPA can target its own `/scale`. When a DisaggregatedSet controls the child LeaderWorkerSet, enable `scaling.mode: External` with `slices: 1` and target the generated RoleScaler. The name survives child revisions. [KEDA custom resources](https://keda.sh/docs/2.19/concepts/scaling-deployments/#scaling-custom-resources) · [DisaggregatedSet role scaling](https://lws.sigs.k8s.io/v0.11/docs/concepts/disaggregatedset/role-scaler/)

Compare HPA desired groups, the RoleScaler target, ready LWS groups and eligible endpoints. To slow reductions above the warm floor, set `spec.advanced.horizontalPodAutoscalerConfig.behavior.scaleDown` in the ScaledObject. KEDA's `cooldownPeriod` applies to scale-to-zero. The router and application handle draining. [ScaledObject specification](https://keda.sh/docs/2.19/reference/scaledobject-spec/#horizontalpodautoscalerconfigbehavior)

### Production transfer

Model staging and cold starts, GPU allocation and topology, and compatible rollout across prefill/decode roles. Fleet provisioning, hardware management and governance belong in a follow-up session.

## Workshop verification

- Run the participant commands in order on a fresh named kind cluster with its own kubeconfig.
- Capture real completions through the single-rank and TP=2 CPU Pods and through Envoy. Observe an llm-d pick, the native and KAI gang transitions, the mock driver’s CDI result, and the static ResourceSlice’s skipped operations.
- Verify YAML names and field paths in the slide deck against the files actually applied. Use demonstrated outputs on the slides and mark illustrative scenarios as such.
- Record the client architecture, pinned platform versions, and any stage that needs a simulation or a different environment.

## References

- [KServe LLMInferenceService architecture](https://kserve.github.io/website/docs/concepts/architecture/control-plane-llmisvc)
- [InferencePool and endpoint selection](https://gateway-api-inference-extension.sigs.k8s.io/api-types/inferencepool/)
- [vLLM metrics](https://docs.vllm.ai/en/latest/design/metrics/)
- [Kubernetes v1.37 workload-aware scheduling](https://kubernetes.io/blog/2026/09/08/kubernetes-v1-37-advancing-workload-aware-scheduling/)
- [Kubernetes DRA inventory and allocation](https://kubernetes.io/docs/concepts/scheduling-eviction/dynamic-resource-allocation/)
- [KAI Scheduler batch scheduling](https://github.com/kai-scheduler/KAI-Scheduler/blob/main/docs/batch/README.md)
- [KAI scheduler and binder responsibilities](https://github.com/kai-scheduler/KAI-Scheduler/blob/main/docs/developer/scheduler-concepts.md)
- [LeaderWorkerSet default ordinal hierarchy](https://lws.sigs.k8s.io/main/docs/concepts/leaderworkerset/)
- [DisaggregatedSet role and revision hierarchy](https://lws.sigs.k8s.io/stable/docs/concepts/disaggregatedset/)
- [Grove object API and gang composition](https://github.com/ai-dynamo/grove/blob/v0.2.2-beta1/docs/api-reference/operator-api.md)
- [Dynamo orchestration](https://docs.nvidia.com/dynamo/dev/knowledge-base/modular-components/orchestration)
