# STP Private World V1 — consolidation contract
Status: specification, not implemented or runtime validated.
Base: integration/stp-world-foundation-v1. Preserve existing narrative IDs and seven origins; no forced contract.
## World
One private persistent world, initially one human, expandable to ten human participants total (including owner) through private invitation links. All other players are persistent simulated AI. Shared authoritative clock, results and state; separate account/player ownership. No public matchmaking or registration. Invitations must be revocable, single-use, server-validated and enforce the ten-account cap atomically; admission age rules still apply. Offline progression policy must be explicit; test clock manually advanceable. Target season 14 real days, summer window 3 days, winter 1 day, 16 league matches per team. World lifetime target 18 months. One season advances age by one year. Admission requires enough remaining complete season rollovers for the entrant to reach at least age 34 before world closure. Compute eligibility from the authoritative calendar and starting age; disclose closure date, projected age at closure, and that reaching 40 is not guaranteed before enrollment. Age 34 is not mandatory retirement. Sporting career may continue until 40 depending on ability, division, injuries and career events. At retirement, allow future lightweight coach, agent or scout roles in the same world, or a new character in another world. Archive career history at closure. Reconversion gameplay is deferred; preserve compatible character states. No transfer outside eligible windows except explicitly modeled youth recruitment.
## Catalog migration
Reuse domain/world/worldCatalog.js and constants.js YOUTH_CLUBS_POOL. Preserve real names and stable IDs; audit reserves, duplicate aliases, historical league membership, academy links. Do not silently delete clubs or invent current membership. Separate immutable catalog version from per-world club assignments, squads, finances, tables, fixtures, player history. Normalize prestige with explicit scale conversions. Never mutate catalog objects in promotion/relegation. Audit existing 198 senior and 66 youth entries. Legacy transferMarket fallback must not become a second source of truth.
## Calendar
16 games is a compressed schedule, not full double round robin for existing 18–24 team leagues. Use deterministic balanced scheduling with unique fixture IDs, home/away balance, equal games and documented opponent rotation. No duplicate results. Reuse competition and career engines via adapters. Validate youth and senior schedules.
## Vertical slice
1. Existing 3D player creation studio, shared rig and exported avatar.
2. Existing attributes and seven origins.
3. Existing origin-appropriate narrative and prologue; preserve story IDs.
4. Street 3v3 using latest tested gameplay commit from Dot, not merely newest timestamp; pin SHA, use latest compatible rig/animation assets. Other origins retain their own entry paths.
5. Actual match telemetry feeds performance assessment.
6. Existing scouting and club needs.
7. Age-appropriate offers/trials, including no immediate offer with a credible continuation.
8. Club selection and persistent career hub using existing career, calendar, progression, relationships and narrative engines.
## Integration
Compare engine/world-model-v1 and integration/chapter3d-career-bridge-v1 with base; recover useful code without blind merges. Keep existing main untouched until validation. One canonical runtime, labs remain authoring/test tools. Server authoritative for shared world; clients cannot write match results or advance clock directly. AI simulation at appropriate detail, not continuous 3D.
## Acceptance
Two isolated worlds cannot mutate each other's catalog or state. Two users initially, then up to ten participants, see identical shared fixtures/results but separate careers; reconnect restores state. Duplicate submission is idempotent. Validate full creation-to-career flow, save/reload, accelerated season rollover, transfers, promotion/relegation, mobile performance and actual 3v3 gameplay. Report source SHAs, tests run and failures; no claim of completion without runtime evidence.

## Admission validation
Test exact eligibility boundary, one rollover short, ages 14 and 15, and disclosure before confirmation. Reject ineligible admissions server-side; existing careers continue after admission closes.
