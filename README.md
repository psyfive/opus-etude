# Etude: Opus Knowledge & Taxonomy Foundry

Etude is the knowledge foundry for Opus. It does not exist to hand-write final app taxonomy records directly. Its primary output is a source-traceable canonical knowledge base that can later be exported into Opus taxonomy, diagnostic data, PracticeHUD cues, CognitiveBriefing content, and interactive learning artifacts.

```text
SourceDocument
  -> EvidenceClaim
  -> KnowledgeRecord
  -> SkillCandidate
  -> OpusExportSkill
```

## Design Rules

- Canonical data must not contain HTML, React, CSS, or Mermaid code.
- Reusable presentation intent belongs in structured fields such as `practiceCues`, `visualHints`, `interactionSpec`, `recommendedViews`, `contentBlocks`, `diagnosticLogic`, and `evidenceRefs`.
- Legacy HTML fields are allowed only inside `exports/opus/` for temporary Opus compatibility.
- Raw copyrighted source files stay in `sources/raw/`, which is ignored by git by default.
- The Opus app repo should receive only reviewed export output, not raw sources, OCR dumps, claim databases, or long review logs.

## Repository Layout

```text
sources/      Source registry, raw files, rights notes
corpus/       Normalized text, chunks, document index
knowledge/    Evidence claims and canonical KnowledgeRecords
taxonomy/     Skill candidates, accepted/rejected taxonomy drafts
mappings/     Opus category/group/tag/field mappings
schemas/      JSON schemas for every core artifact
prompts/      Repeatable LLM processing prompts
batches/      Batch-local inputs, generated artifacts, reports
reviews/      Domain, app, and data review outputs
exports/      Opus and interactive export targets
reports/      Cross-batch quality, conflict, copyright reports
tools/        Local validation, export, dedupe, review utilities
```

## Core Types

- `SourceDocument`: source metadata and processing status.
- `EvidenceClaim`: atomic claim extracted from a source.
- `KnowledgeRecord`: reusable canonical knowledge distilled from one or more claims.
- `SkillCandidate`: an Opus taxonomy candidate derived from KnowledgeRecords.
- `OpusExportSkill`: a reviewed app-facing export format.

## Commands

```bash
npm run baseline
npm run validate
npm run export:opus
npm run check
```

`npm run baseline` imports the current Opus taxonomy as a traceable baseline. `npm run export:opus` converts accepted SkillCandidates into `exports/opus/categoryA-D.*`. `npm run validate` checks schema shape, references, evidence coverage, diagnostic structure, interaction readiness, and canonical-data presentation separation.

## Processing Phases

1. **Baseline Analysis**: audit current Opus taxonomy, consumer fields, and existing 118 skills.
2. **Etude Bootstrap**: create schemas, sample/baseline data, validation, and export tooling.
3. **Pilot Batch**: register up to 10 documents, extract text, normalize, chunk, extract claims, create KnowledgeRecords, classify deltas.
4. **Skill Candidate Draft**: convert accepted/reviewed KnowledgeRecords into Opus skill candidates.
5. **Quality Gate**: run domain, app, and data reviews before export.
6. **Export**: emit only accepted candidates to Opus-compatible export files.
7. **Scale-Up**: repeat in batches of 10-20 documents with review and delta reports.

