# 03 EvidenceClaim Extraction

Extract atomic EvidenceClaims from normalized source chunks.

Each claim must include:
- `id`
- `sourceId`
- `quoteOrSummary`
- `pageOrLocation`
- `topic`
- `techniqueTags`
- `claimType`
- `confidence`
- `extractionNote`

Rules:
- One claim should express one useful idea.
- Prefer faithful summaries over long quotes.
- Every claim must point back to a source location.
- Do not create SkillCandidates here.

