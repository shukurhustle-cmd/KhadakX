# AdForge AI Agent Tracking Register

Owner: CTO (agent-managed) | Last verified: 2026-08-23 | Contract: docs/reliability/AGENT-OPERATING-CONTRACT.md

Rule: an agent is GREEN only with live-endpoint evidence on the current production SHA. "DORMANT" = code exists, no HTTP route wired.

## Live AI pipelines (evidence-backed)

| Capability | Endpoint | Status | Evidence |
|---|---|---|---|
| Creative DNA generation (Gemini 2.5 Flash via OpenRouter) | POST /api/generate/ (adforge backend) | GREEN | dna_id 3868e351 produced hook/value_prop/cta from brief 0ce66249 |
| Brief management | POST/GET /api/briefs/ | GREEN | brief 0ce66249 created against tenant 37d85743 |
| KhadakX dish suggestion AI | POST /api/ai/suggest (khadakx-api) | GREEN | real Gemini answer, source:"openai", 2026-08-23 |
| KhadakX->AdForge signed events | POST /api/webhooks/khadakx | GREEN | event campaign-cmt5lxyvh0000pyvxe3yq7y1b-bp1 persisted, HMAC verified, dedupe proven |

## Agent inventory (25 files in adforge/backend/app/agents/) - DORMANT until wired

ceo_agent, cfo_agent, cmo_agent, coo_agent, ai_cto, ai_sales_director, ai_customer_success,
ai_innovation_researcher, marketing_analyst, market_researcher, google_researcher,
instagram_researcher, lead_quality_agent, booking_ride_agent, customer_agent,
compliance_agent, error_resolution_agent, reputation_agent, security_soc_agent,
sourcing_ai_manager, trust_safety_agent, vendor_success_agent, voice_agent.

Supporting infra also unrouted: AgentOrchestrator (register/dispatch/metrics), ResearchCoordinator (imports 3 researchers), plus ~45 services (credit_manager, load_balancer, campaign_orchestrator, etc.).

## Wiring plan (next sprint)

1. Add routes/agents.py: GET /api/agents (list via orchestrator), POST /api/agents/{name}/task (dispatch_task).
2. Register agents at startup through AgentOrchestrator; expose get_metrics for health.
3. Route research_coordinator.research_all as first vertical slice (3 researcher agents live).
4. Each newly routed agent gets a row moved to the GREEN table above with request/response evidence.

## Known constraints

- Free-tier services spin down after idle; first call may take ~50s cold start.
- OpenRouter key is shared across both backends; rotate if exposed.
- Postgres free plan expires 2026-09-21 - upgrade before then or all data freezes.
