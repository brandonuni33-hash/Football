# STP Stadium Studio V1 — prototype isolé

Install: `cd stadium-studio && npm install && npm test && npm run dev`. Build: `npm run build`.
The branch starts from the 3D chapter. No existing gameplay file changed. The original city builder at web-chapter/src/city.ts remains authoritative; this studio uses a simplified independent city preset, not the original textured assets. Coordinates: X length, Y up, Z width; metres. JSON exports contain geometry descriptors, not GLB. The renderer batches all boxes into one instanced mesh; triangle counts are theoretical, not measured FPS.

## Research and fidelity
All presets are schematic procedural studies, not exact reproductions. Capacities for generic venues are design targets. Real capacities are reference figures, not counted seats; null means unverified.
- Allianz Arena: https://allianz-arena.com/en/arena/facts/general-information — 75,024 domestic, 105 × 68 m, three tiers; oval facade not yet implemented.
- San Siro: https://sansirostadium.com/the-stadium/?lang=en — 75,817; corner towers, three tiers. Helical ramps and roof trusses pending.
- Camp Nou: https://www.fcbarcelona.com/en/club/facilities/ — historical 99,354; redevelopment means this is not current capacity.
- Wembley and Dortmund: https://www.architecturaldigest.com/gallery/most-architecturally-striking-soccer-stadiums — reference figures 90,000 and 80,667 respectively; latter is historical.
- Other named presets are unverified design placeholders; no claim of architectural fidelity. No logos or licensed textures.

## Validation
Geometry generation was executed for all 16 presets in a JavaScript runtime; all generated boxes had finite coordinates and positive dimensions. Browser rendering, screenshots, mobile performance and build remain unverified: dependency download unavailable in execution environment. Automated test file supplied, not executed via Node. No production merge.
Next: visual review at pitch and aerial cameras, correct corner joins and tiers, add nets and markings, original city adapter, realistic roofs and materials, LOD, lighting and collision contract, GLB export. Do not integrate into gameplay before these gates.
