# 05 SkillCandidate Draft

Convert accepted or reviewed KnowledgeRecords into Opus SkillCandidates.

Each candidate must include:
- `knowledgeRecordIds`
- `groupId`
- `name`
- `definition`
- `corePrinciple`
- `beforeGuide`
- `duringChecks`
- `diagnosticCases`
- `evidenceIds`
- `status`

Rules:
- One skill must represent one core ability.
- During checks must be observable during practice.
- Diagnostic cases must use symptom/cause/prescription.
- Keep weakly supported ideas as KnowledgeRecords instead of exporting them.

