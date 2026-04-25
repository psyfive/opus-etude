# 07 Export Opus

Export only accepted SkillCandidates to Opus-compatible taxonomy output.

Rules:
- Do not export raw sources or long quotes.
- Keep canonical data separate from representation code.
- Generate legacy HTML fields only inside `exports/opus/` if explicitly needed.
- Preserve `evidenceRefs` so every exported skill remains traceable.
- Produce category-level files and an export report.

