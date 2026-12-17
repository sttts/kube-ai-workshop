# Workshop agenda and lab design

Participants should already know Deployments, Services, container resource requests, and `kubectl`. By the end they should be able to trace a chat request to a model process, explain the router's backend choice, diagnose an unplaced pod group, and trace a device claim from published inventory to a container.

## Agenda

| Time | Block | Terminal task | Checkpoint |
| --- | --- | --- | --- |
| 00–10 | Orientation and preflight | Open the workshop kubeconfig, verify nodes and the PodGroup API, and identify the two workers. | Three Ready nodes and a discoverable `PodGroup` API. |
| 10–26 | One model on a CPU | Apply the CPU preset and single-replica `LLMInferenceService`. Inspect the generated workload and port-forward to the model server. | A real answer from Qwen via `/v1/chat/completions`. |
| 26–44 | Two replicas and request routing | Apply the second serving stage. Compare direct model access with requests through the gateway. Inspect the `HTTPRoute`, `InferencePool`, and llm-d Endpoint Picker. | The gateway accepts the request and a selected backend is observable. |
| 44–63 | Native gang scheduling | Occupy one placement slot. Submit two independent pods, then two fresh pods in a `PodGroup`. Release capacity while watching placement. | One independently scheduled pod, then zero gang members bound, then both gang members bound. |
| 63–74 | KAI Scheduler | Repeat the capacity exercise with an explicit queue and a minimum group size of two. | Inspect the generated KAI group and queue, then release capacity. |
| 74–91 | Dynamic Resource Allocation | Compare the node inventory with a claim template and the resulting claim. Inspect device preparation in the container. Apply a request that cannot match the inventory. | One allocated mock device and a second pod with a failed-scheduling event. |
| 91–105 | Workload hierarchies and diagnosis | Walk through LWS, DisaggregatedSet and Grove. Trace one `ownerReferences` chain and one Service selector against the graphs. | Find the controller, references and readiness signals at the relevant layer. |

## Lab sequence

The instructor prepares images and downloads before the session. Apply one numbered phase at a time and inspect the checkpoint before moving on. Each live phase should have a complete YAML file, a copyable apply command and a reset or cleanup command. Keep installer manifests versioned and expose waits for CRD establishment, controller availability, and model readiness.

| Phase | Change in YAML | What to inspect |
| --- | --- | --- |
| 00 | kind feature gates, namespaces, serving dependencies | API discovery, controller availability and active kubeconfig. |
| 10 | CPU model preset and a single `LLMInferenceService` | Requested CR, rendered container spec, pod readiness, and real response. Follow image pull, weight download, load and readiness in order. |
| 20 | `replicas: 2` and a managed route and picker | Inspect the generated route, pool and effective picker profile. Stream the two shared-prefix requests from the slides. Identify the selected pods and compare their vLLM cache counters. |
| 30 | One worker slot blocker and two independent pods | With one slot left, one pod gets a node and its peer waits. Delete the independent pods before the next phase. |
| 31 | `PodGroup` with `minCount: 2` and two pods referencing it | With one slot left, both `spec.nodeName` fields stay empty. Release the blocker and watch both pods receive node assignments. Check application readiness separately. |
| 40 | KAI queue and workload with `schedulerName: kai-scheduler` | Compare native `minCount` with KAI `minMember` and inspect the fully qualified KAI `PodGroup` resource. |
| 50 | Mock DRA driver, `ResourceClaimTemplate` and Pod | Follow `ResourceSlice` inventory and `DeviceClass` selection, the generated claim's allocation, and the injected mock device. Compare a 10 GiB requirement with an unmatched 1 TiB requirement. |
| 60 | CPU stand-ins for `LeaderWorkerSet`, `DisaggregatedSet` and `PodCliqueSet` | Trace generated StatefulSets, Pods, Services, PodCliqueScalingGroups, PodGangs and the hierarchical KAI PodGroup. Prepare Grove before this block or use the captured graph. |

Use the same placement constraint in the independent and grouped runs. The local demo uses a declared `hostPort` to create one predictable slot per worker. No CPU load or accelerator inventory is needed to reproduce the shortage. The `PodGroup` comparison uses newly created pods because `spec.schedulingGroup` is immutable.

## Slide outline

| Slide | Title | Visual and technical content |
| --- | --- | --- |
| 1 | Building Distributed AI Workloads on Kubernetes | One model service on a two-worker cluster and the three live outcomes. |
| 2 | Workshop agenda | Terminal task and observable checkpoint for each block. |
| 3 | Who makes each decision | Reconciliation, request routing and pod placement in three lanes. |
| 4 | From prompt to streamed tokens | Play one cold request. Watch prefill build KV layer by layer, follow the arrival-to-first-token bracket, and trace how each decode step uses the previous token. |
| 5 | Same prefix, different questions | Trace how Request 1 warms Pod A. Compare full-block reuse with recomputation for Request 2. Play the warm and cold paths together, then add queueing to Pod A to see which first token arrives sooner. |
| 6 | Serve a real model on CPU | Model reference, runtime preset and replica count next to the startup sequence. |
| 7 | Trace the route and the picker callback | Trace the picker’s endpoint selection and the model pod’s local KV lookup. Check the effective picker profile and the runtime cache counters in the lab. |
| 8 | What can an LLM split? | Read a decoder-only transformer stack from embeddings to logits. Compare full copies, tensor shards, layer stages and routed experts. |
| 9 | How parallelism maps to Pods | Trace the request, collective, activation and expert traffic across Pod boundaries. Connect model ranks to the prefilling and decoding pools. |
| 10 | KServe and llm-d down to the pods | Model Deployment, ReplicaSet, Pods, preset, Service, EndpointSlice and TLS Secret. |
| 11 | Gateway, route, pool and endpoint selection | GatewayClass, Gateway, EnvoyProxy, HTTPRoute, InferencePool, Envoy workloads and the request path. |
| 12 | Endpoint Picker and tokenizer workloads | Deployments, ReplicaSets, Pods, Services and picker ServiceAccount. |
| 13 | What happens with one free slot? | Switch from independent pods to a gang and remove the blocker to animate the bindings. |
| 14 | The native scheduler places a minimum group | `minCount` and `spec.schedulingGroup` next to the transition from zero to two bound. |
| 15 | Workload templates and running PodGroups | Job ownership, copied policy, workload reference, pod membership and node binding. |
| 16 | KAI adds queue policy to placement | Scheduler selection, queue membership and the Job's minimum member count. |
| 17 | KAI queue admission and pod binding | Queue, PodGroup, BindRequest, binder and selected Node. |
| 18 | Discover devices before making a claim | Conventional extended GPU resources, ResourceSlice inventory and DeviceClass. |
| 19 | Follow a claim into the container | Trace inventory, claim creation, matching and CDI preparation. Try an unmatched 1 TiB requirement. |
| 20 | Wire a claim to the container | Compare the lab's CEL selector, Pod-level claim reference and container claim name. |
| 21 | Allocate one device and explain a failure | Matching and impossible device requirements on the same kind cluster. |
| 22 | LeaderWorkerSet down to the pods | Leader and worker StatefulSets, pod ownership and headless DNS. |
| 23 | DisaggregatedSet down to the pods | Slices, revisions, roles, child LWS, role Services and the RoleScaler. |
| 24 | Grove down to the pods | PodCliqueSet, PodCliqueScalingGroup, PodClique, PodGangMap, PodGang and the KAI PodGroup. |
| 25 | Which unit does each manifest define? | Compare group sizes, role slices and clique scaling using excerpts from the three lab manifests. |
| 26 | Find the layer that is waiting | A diagnosis path through node assignment, pod readiness, route status and endpoint selection. |
| 27 | From a Dynamo graph to scheduled pods | Optional Dynamo/Grove walkthrough with the orchestrator and scheduler boundaries. |
| 28 | What would KEDA scale? | Optional role-specific scaling exercise with a metric, scale target, readiness and drain. |

Graph edges use distinct styles for ownership, references or selectors, controller actions, and request traffic. Play or step through the highlighted edges to distinguish an `ownerReferences` edge from an `HTTPRoute` reference, a Service selector, or a scheduler action. Select an object to inspect its excerpt while keeping your place on the graph. Use the [YAML reference](YAML-REFERENCE.md) for all object excerpts and the lab files for complete manifests and commands.

## Optional extensions

- **Grove and Dynamo.** Read a concrete `DynamoGraphDeployment` together with its generated Grove resources. Discuss minimum viable role groups, startup ordering, and the difference between binding pods and establishing distributed rank or rendezvous. A live local version needs a verified CPU or mocked workload path.
- **Prefill/decode scaling with KEDA and LeaderWorkerSet.** Show the actual metric, the object behind `scaleTargetRef`, which role grows, when the new pods become eligible for traffic, and what happens while old pods drain. A standalone LeaderWorkerSet can expose its own group count through `/scale`. For a role owned by a DisaggregatedSet with external scaling enabled, use the generated `DisaggregatedSetRoleScaler` as the stable target across child revisions. Drive prompt-heavy and generation-heavy request mixes and observe queue time, TTFT and inter-token latency before choosing a scaling signal. This needs a dedicated environment with a tested role-aware route and metrics source. [LeaderWorkerSet autoscaling](https://lws.sigs.k8s.io/v0.11/docs/examples/leaderworkerset/autoscaling/), [DisaggregatedSet role scaling](https://lws.sigs.k8s.io/v0.11/docs/concepts/disaggregatedset/role-scaler/)
- **Production transfer.** Model staging and cold starts, GPU allocation and topology, and compatible rollout across prefill/decode roles. Fleet provisioning, hardware management and governance belong in a follow-up session.

## Workshop verification

- Run the participant commands in order on a fresh named kind cluster with its own kubeconfig.
- Capture a real completion, an identifiable llm-d pick, the native gang's `0/2 → 2/2` transition, a KAI queue observation, and both outcomes of the DRA lab.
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
