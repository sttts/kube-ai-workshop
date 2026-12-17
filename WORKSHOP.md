# Workshop agenda and lab design

Participants should already know Deployments, Services, container resource requests, and `kubectl`. By the end they should be able to trace a chat request to a model process, explain why a router chooses a model replica, and diagnose why a group of pods has yet to receive node assignments.

## Agenda

| Time | Block | Terminal task | Checkpoint |
| --- | --- | --- | --- |
| 00–10 | Orientation and preflight | Open the workshop kubeconfig, verify nodes and the PodGroup API, and identify the two workers. | Three Ready nodes and a discoverable `PodGroup` API. |
| 10–28 | One model on a CPU | Apply the CPU preset and single-replica `LLMInferenceService`. Inspect the generated workload and port-forward to the model server. | A real answer from Qwen via `/v1/chat/completions`. |
| 28–48 | Two replicas and request routing | Apply the second serving stage. Compare direct model access with requests through the gateway. Inspect the `HTTPRoute`, `InferencePool`, and llm-d Endpoint Picker. | The gateway accepts the request and a selected backend is observable. |
| 48–69 | Native gang scheduling | Occupy one placement slot. Submit two independent pods, then repeat with two fresh pods in a `PodGroup`. Release capacity while watching scheduling. | One independently scheduled pod, then zero gang members bound, then both gang members bound. |
| 69–82 | KAI Scheduler | Run the same capacity exercise with an explicit queue and a minimum gang size of two. Inspect the generated KAI group and the queue. | Identify the queue and observe group admission and placement. |
| 82–90 | Review and transfer | Trace a pod that stays pending and a request that reaches the wrong layer. Discuss what a two-role inference graph would add. | Name the owner, resource and check for each failure. |

## Lab sequence

The instructor prepares images and downloads before the session. Apply one numbered phase at a time and inspect the checkpoint before moving on. Each live phase should have a complete YAML file, a copyable apply command and a reset or cleanup command. Keep installer manifests versioned and expose waits for CRD establishment, controller availability, and model readiness.

| Phase | Change in YAML | What to inspect |
| --- | --- | --- |
| 00 | kind feature gates, namespaces, serving dependencies | API discovery, controller availability and active kubeconfig. |
| 10 | CPU model preset and a single `LLMInferenceService` | Requested CR, rendered container spec, pod readiness, and real response. Follow image pull, weight download, load and readiness in order. |
| 20 | `replicas: 2` and a managed route and picker | Inspect the generated route and pool. Trace the data request separately from the picker callback. Send a shared prompt prefix with two different questions and inspect which endpoints were chosen. |
| 30 | One worker slot blocker and two independent pods | With one slot left, one pod gets a node and its peer waits. Delete the independent pods before the next phase. |
| 31 | `PodGroup` with `minCount: 2` and two pods referencing it | With one slot left, both `spec.nodeName` fields stay empty. Release the blocker and watch both pods receive node assignments. Check application readiness separately. |
| 40 | KAI queue and workload with `schedulerName: kai-scheduler` | Compare native `minCount` with KAI `minMember` and inspect the fully qualified KAI `PodGroup` resource. |

Use the same placement constraint in the independent and grouped runs. The local demo uses a declared `hostPort` to create one predictable slot per worker. No CPU load or accelerator inventory is needed to reproduce the shortage. The `PodGroup` comparison uses newly created pods because `spec.schedulingGroup` is immutable.

## Slide outline

| Slide | Title | Visual and technical content |
| --- | --- | --- |
| 1 | Building Distributed AI Workloads on Kubernetes | One model service on a two-worker cluster and the three live outcomes. |
| 2 | From YAML to a Running Model | `LLMInferenceService` on the left, its generated Deployment, Service and pod on the right. Trace an actual reconciled child at the terminal. |
| 3 | From Prompt to Stream | Prefill, first token, repeated decode; place TTFT and inter-token latency on the timeline. |
| 4 | Model Weights and KV Cache | Draw model weights and dynamic cache blocks separately. Show the effect of context and concurrency on the latter, and where a warm prefix can save work. |
| 5 | Run Qwen on CPU | Highlight the model reference, runtime preset and replica count. Show the corresponding checkpoint output. |
| 6 | One Model, Two Endpoints | Add a second replica. The generation API stays the same while the router gains a choice of endpoint. |
| 7 | How llm-d Picks a Backend | Draw the picker callback and the forward request as separate arrows. Map the route, pool and picker configuration to those arrows. |
| 8 | Replicas, Shards, and Prefill/Decode | Side-by-side shapes for identical replicas, tensor-parallel ranks, and separate prefill/decode pools. Draw rendezvous or KV transfer where applicable. |
| 9 | One Free Slot | Two workers, one occupied slot and two independent candidates. Ask for the predicted result before applying the YAML. |
| 10 | Schedule Both Together | Highlight `minCount` and `spec.schedulingGroup`. Animate the transition from zero bound to two bound when a slot is released. |
| 11 | Groups and Queues with KAI | Highlight scheduler selection, queue membership and the job's minimum member count. Inspect the generated group. |
| 12 | Find the Layer That Is Waiting | A diagnosis path through node assignment, pod readiness, route status and endpoint selection. |
| 13 | From a Deployment Graph to Pods | Optional Dynamo/Grove slide with Frontend, Prefill, Decode, and the orchestrator and scheduler boundaries. |

Slides show the fields that change next to the resource or status those fields affect. Put the full manifest and exact commands in the repository so participants can copy them without transcribing slides.

## Optional extensions

- **Grove and Dynamo.** Read a concrete `DynamoGraphDeployment` together with its generated Grove resources. Discuss minimum viable role groups, startup ordering, and the difference between binding pods and establishing distributed rank or rendezvous. A live local version needs a verified CPU or mocked workload path.
- **Prefill/decode scaling with KEDA and LeaderWorkerSet.** Show the actual metric, the object behind `scaleTargetRef`, which role grows, when the new pods become eligible for traffic, and what happens while old pods drain. Drive a prefill-heavy and a decode-heavy request mix and observe how queue time, TTFT and inter-token latency change. This needs a dedicated environment with a tested role-aware route and metrics source.
- **Production transfer.** Model staging and cold starts, GPU allocation and topology, and compatible rollout across prefill/decode roles. Fleet provisioning, hardware management and governance belong in a follow-up session.

## Workshop verification

- Run the participant commands in order on a fresh named kind cluster with its own kubeconfig.
- Capture one real completion, one identifiable llm-d pick, the native gang's `0/2 → 2/2` transition, and a KAI group and queue observation.
- Verify YAML names and field paths in the slide deck against the files actually applied. Use demonstrated outputs on the slides and mark illustrative scenarios as such.
- Record the client architecture, pinned platform versions, and any stage that needs a simulation or a different environment.

## References

- [KServe LLMInferenceService architecture](https://kserve.github.io/website/docs/concepts/architecture/control-plane-llmisvc)
- [InferencePool and endpoint selection](https://gateway-api-inference-extension.sigs.k8s.io/api-types/inferencepool/)
- [vLLM metrics](https://docs.vllm.ai/en/latest/design/metrics/)
- [Kubernetes v1.37 workload-aware scheduling](https://kubernetes.io/blog/2026/09/08/kubernetes-v1-37-advancing-workload-aware-scheduling/)
- [KAI Scheduler batch scheduling](https://github.com/kai-scheduler/KAI-Scheduler/blob/main/docs/batch/README.md)
- [Dynamo orchestration](https://docs.nvidia.com/dynamo/dev/knowledge-base/modular-components/orchestration)
