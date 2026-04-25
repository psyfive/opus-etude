import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const etudeRoot = resolve(__dirname, '../..');
const opusRoot = resolve(etudeRoot, '..');
const taxonomyRoot = join(opusRoot, 'src/data/taxonomy');

function ensureDir(path) {
  mkdirSync(path, { recursive: true });
}

function writeJson(relativePath, value) {
  const target = join(etudeRoot, relativePath);
  ensureDir(dirname(target));
  writeFileSync(target, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function writeText(relativePath, value) {
  const target = join(etudeRoot, relativePath);
  ensureDir(dirname(target));
  writeFileSync(target, value, 'utf8');
}

function idPart(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

async function importTaxonomyFile(fileName) {
  return import(pathToFileURL(join(taxonomyRoot, fileName)).href);
}

function normalizeAfter(after) {
  if (!after) return [];
  return (Array.isArray(after) ? after : [after])
    .filter(Boolean)
    .map(item => ({
      symptom: item.symptom ?? '',
      cause: item.cause ?? item.likelyCause ?? '',
      prescription: item.prescription ?? '',
    }));
}

function difficultyForLevel(level) {
  if (level <= 1) return 'beginner';
  if (level === 2) return 'intermediate';
  if (level === 3) return 'advanced';
  return 'expert';
}

function categoryForSkill(skill) {
  return String(skill.id ?? skill.groupId ?? 'G').charAt(0).toUpperCase();
}

function instrumentAreaFor(skill) {
  const category = categoryForSkill(skill);
  const groupId = String(skill.groupId ?? '');
  if (category === 'A' && groupId.startsWith('A-2')) return 'intonation';
  if (category === 'A') return 'left-hand';
  if (category === 'B') return 'right-hand';
  if (category === 'C' && groupId.startsWith('C-2')) return 'rhythm';
  if (category === 'C') return 'expression';
  if (category === 'D' && groupId.startsWith('D-1')) return 'posture';
  if (category === 'D') return 'equipment';
  return 'general';
}

function practicePhaseFor(skill, diagnostics) {
  const phases = [];
  if (skill.before) phases.push('before');
  if (Array.isArray(skill.during) && skill.during.length > 0) phases.push('during');
  if (diagnostics.length > 0) phases.push('after');
  return phases.length > 0 ? phases : ['before'];
}

function hashTaxonomyFiles(files) {
  const hash = createHash('sha256');
  for (const file of files) {
    hash.update(readFileSync(join(taxonomyRoot, file)));
  }
  return `sha256:${hash.digest('hex')}`;
}

const [{ categoryA }, { categoryB }, { categoryC }, { categoryD }, constants, connections] = await Promise.all([
  importTaxonomyFile('categoryA.js'),
  importTaxonomyFile('categoryB.js'),
  importTaxonomyFile('categoryC.js'),
  importTaxonomyFile('categoryD.js'),
  importTaxonomyFile('constants.js'),
  importTaxonomyFile('connections.js'),
]);

const taxonomyFiles = ['categoryA.js', 'categoryB.js', 'categoryC.js', 'categoryD.js', 'constants.js', 'connections.js'];
const allSkills = [...categoryA, ...categoryB, ...categoryC, ...categoryD];
const sourceId = 'src_opus_baseline_taxonomy';
const sourceDocument = {
  id: sourceId,
  title: 'Current Opus taxonomy baseline',
  author: 'Opus project',
  sourceType: 'app-taxonomy',
  pathOrUrl: '../src/data/taxonomy',
  licenseNote: 'Internal project baseline imported for traceability; not an external source.',
  hash: hashTaxonomyFiles(taxonomyFiles),
  language: 'ko',
  status: 'reviewed',
};

const claims = [];
const records = [];
const candidates = [];
const sourceToSkillMap = [];
const taxonomyMap = [];

for (const skill of allSkills) {
  const normalized = idPart(skill.id);
  const claimId = `claim_opus_baseline_${normalized}`;
  const recordId = `kr_opus_baseline_${normalized}`;
  const diagnostics = normalizeAfter(skill.after);
  const category = categoryForSkill(skill);
  const group = constants.SKILL_GROUPS.find(item => item.id === skill.groupId);

  claims.push({
    id: claimId,
    sourceId,
    quoteOrSummary: skill.corePrinciple,
    pageOrLocation: `src/data/taxonomy/category${category}.js#${skill.id}`,
    topic: skill.name,
    techniqueTags: [category, skill.groupId, group?.name ?? skill.groupId].filter(Boolean),
    claimType: 'principle',
    confidence: 1,
    extractionNote: 'Imported from the current Opus taxonomy as a reviewed baseline claim.',
  });

  records.push({
    id: recordId,
    title: skill.name,
    summary: skill.corePrinciple,
    recordType: 'technique',
    sourceClaimIds: [claimId],
    instrumentArea: instrumentAreaFor(skill),
    practicePhase: practicePhaseFor(skill, diagnostics),
    difficulty: difficultyForLevel(Number(skill.level ?? 1)),
    corePrinciple: skill.corePrinciple,
    practiceCues: {
      before: skill.before ? [skill.before] : [],
      during: Array.isArray(skill.during) ? skill.during : [],
      after: diagnostics.map(item => `Review whether this appeared: ${item.symptom}`),
    },
    diagnosticLogic: diagnostics.map(item => ({
      symptom: item.symptom,
      likelyCause: item.cause,
      prescription: item.prescription,
    })),
    visualHints: {
      recommendedViews: ['card', 'checklist', 'diagnosticPanel'],
      diagramIdea: `${skill.name} can be rendered as a phase-based practice card.`,
    },
    interactionSpec: {
      userActions: ['self-check', 'expand'],
      inputTypes: ['checkbox', 'reflection'],
    },
    taxonomyCandidates: [
      {
        category,
        groupId: skill.groupId,
        skillName: skill.name,
        fitScore: 1,
      },
    ],
    qualityScore: {
      clarity: 4,
      evidenceStrength: 3,
      practiceUsefulness: 4,
      taxonomyFit: 5,
      reusability: 4,
    },
    reviewStatus: 'accepted',
  });

  candidates.push({
    id: skill.id,
    knowledgeRecordIds: [recordId],
    groupId: skill.groupId,
    name: skill.name,
    definition: skill.corePrinciple,
    level: Number(skill.level ?? 1),
    xp: Number(skill.xp ?? 0),
    maxXp: Number(skill.maxXp ?? 100),
    corePrinciple: skill.corePrinciple,
    beforeGuide: skill.before ?? '',
    duringChecks: Array.isArray(skill.during) ? skill.during : [],
    diagnosticCases: diagnostics,
    evidenceIds: [claimId],
    status: 'accepted',
    sourceSkillId: skill.id,
    category,
  });

  sourceToSkillMap.push({
    sourceId,
    evidenceClaimId: claimId,
    knowledgeRecordId: recordId,
    skillCandidateId: skill.id,
    opusSkillId: skill.id,
  });

  taxonomyMap.push({
    knowledgeRecordId: recordId,
    skillCandidateId: skill.id,
    opusSkillId: skill.id,
    category,
    groupId: skill.groupId,
  });
}

const categoryCounts = allSkills.reduce((acc, skill) => {
  const category = categoryForSkill(skill);
  acc[category] = (acc[category] ?? 0) + 1;
  return acc;
}, {});

const categoryMap = Object.fromEntries(
  Object.entries(constants.CATEGORY_META).map(([code, meta]) => [
    code,
    {
      code,
      label: meta.label,
      color: meta.color,
      bg: meta.bg,
    },
  ]),
);

const groupMap = constants.SKILL_GROUPS.map(group => ({
  id: group.id,
  name: group.name,
  category: group.category,
}));

const opusFieldMap = {
  version: 1,
  currentOpusPackageName: 'opus',
  sourceFiles: taxonomyFiles.map(file => `src/data/taxonomy/${file}`),
  consumerComponents: [
    'src/components/library/LibraryView.jsx',
    'src/components/library/SkillDetailModal.jsx',
    'src/components/phases/CognitiveBriefing.jsx',
    'src/components/phases/PracticeHUD.jsx',
    'src/components/phases/DiagnosticInterface.jsx',
  ],
  candidateToOpusExport: {
    id: 'id',
    groupId: 'groupId',
    name: 'name',
    level: 'level',
    xp: 'xp',
    maxXp: 'maxXp',
    corePrinciple: 'corePrinciple',
    beforeGuide: 'before',
    duringChecks: 'during',
    diagnosticCases: 'after',
    evidenceIds: 'evidenceRefs',
  },
  canonicalOnlyFields: [
    'sourceClaimIds',
    'practiceCues',
    'diagnosticLogic',
    'visualHints',
    'interactionSpec',
    'taxonomyCandidates',
    'qualityScore',
  ],
  exportOnlyLegacyFields: ['beforeHtml', 'duringHtml', 'afterHtml'],
};

writeJson('sources/manifest.json', [sourceDocument]);
writeJson('knowledge/claims/baseline-opus-claims.json', claims);
writeJson('knowledge/records/baseline-opus-records.json', records);
writeJson('taxonomy/accepted/baseline-skills.json', candidates);
writeJson('taxonomy/taxonomy-map.json', taxonomyMap);
writeJson('mappings/category-map.json', categoryMap);
writeJson('mappings/group-map.json', groupMap);
writeJson('mappings/source-to-skill-map.json', sourceToSkillMap);
writeJson('mappings/opus-field-map.json', opusFieldMap);

const audit = `# Opus Taxonomy Baseline Audit

Generated by Etude baseline import.

## Summary

- Source: \`../src/data/taxonomy\`
- Total skills: ${allSkills.length}
- Category counts: ${Object.entries(categoryCounts).map(([key, value]) => `${key}: ${value}`).join(', ')}
- Groups: ${constants.SKILL_GROUPS.length}
- Prerequisite entries: ${Object.keys(connections.PREREQUISITES ?? {}).length}
- Synergy entries: ${Object.keys(connections.SYNERGIES ?? {}).length}

## Current Opus Consumer Fields

- \`id\`
- \`groupId\`
- \`name\`
- \`level\`
- \`xp\`
- \`maxXp\`
- \`corePrinciple\`
- \`before\`
- \`beforeHtml\` legacy/detail field
- \`during\`
- \`after\`
- \`resources\`

## Etude Baseline Outputs

- \`knowledge/claims/baseline-opus-claims.json\`
- \`knowledge/records/baseline-opus-records.json\`
- \`taxonomy/accepted/baseline-skills.json\`
- \`mappings/opus-field-map.json\`
- \`taxonomy/taxonomy-map.json\`

## Notes

The current Opus taxonomy has been treated as an internal reviewed source so the first Etude baseline remains traceable. These baseline records are not external evidence; future batches should attach external SourceDocuments and EvidenceClaims before generating new or enhanced skills.
`;

writeText('reports/baseline/opus-taxonomy-audit.md', audit);

console.log(`Imported ${allSkills.length} Opus skills into Etude baseline.`);

