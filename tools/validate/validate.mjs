import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const etudeRoot = resolve(__dirname, '../..');

const errors = [];
const warnings = [];

function readJson(relativePath, fallback) {
  try {
    return JSON.parse(readFileSync(join(etudeRoot, relativePath), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return fallback;
    errors.push(`${relativePath}: ${error.message}`);
    return fallback;
  }
}

function listJsonFiles(relativeDir) {
  const dir = join(etudeRoot, relativeDir);
  try {
    return readdirSync(dir)
      .filter(file => file.endsWith('.json'))
      .map(file => join(relativeDir, file).replaceAll('\\', '/'));
  } catch {
    return [];
  }
}

function readJsonArrayFiles(relativeDir) {
  return listJsonFiles(relativeDir).flatMap(file => {
    const value = readJson(file, []);
    if (Array.isArray(value)) return value.map(item => ({ ...item, __file: file }));
    if (Array.isArray(value.items)) return value.items.map(item => ({ ...item, __file: file }));
    return [{ ...value, __file: file }];
  });
}

function allFiles(relativeDir) {
  const start = join(etudeRoot, relativeDir);
  const out = [];
  function walk(path) {
    let entries = [];
    try {
      entries = readdirSync(path);
    } catch {
      return;
    }
    for (const entry of entries) {
      const next = join(path, entry);
      const stat = statSync(next);
      if (stat.isDirectory()) walk(next);
      else out.push(next);
    }
  }
  walk(start);
  return out;
}

function typeOf(value) {
  if (Array.isArray(value)) return 'array';
  if (value === null) return 'null';
  return typeof value;
}

function validateSchema(value, schema, context) {
  if (!schema) return;
  const actualType = typeOf(value);
  if (schema.type && actualType !== schema.type) {
    errors.push(`${context}: expected ${schema.type}, got ${actualType}`);
    return;
  }
  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(`${context}: expected one of ${schema.enum.join(', ')}, got ${value}`);
  }
  if (schema.pattern && typeof value === 'string' && !(new RegExp(schema.pattern).test(value))) {
    errors.push(`${context}: value does not match ${schema.pattern}`);
  }
  if (schema.minLength && typeof value === 'string' && value.length < schema.minLength) {
    errors.push(`${context}: must not be empty`);
  }
  if (schema.minimum != null && typeof value === 'number' && value < schema.minimum) {
    errors.push(`${context}: must be >= ${schema.minimum}`);
  }
  if (schema.maximum != null && typeof value === 'number' && value > schema.maximum) {
    errors.push(`${context}: must be <= ${schema.maximum}`);
  }
  if (schema.minItems && Array.isArray(value) && value.length < schema.minItems) {
    errors.push(`${context}: needs at least ${schema.minItems} item(s)`);
  }
  if (schema.type === 'object' && schema.required) {
    for (const key of schema.required) {
      if (!(key in value)) errors.push(`${context}.${key}: required`);
    }
  }
  if (schema.type === 'object' && schema.properties) {
    for (const [key, childSchema] of Object.entries(schema.properties)) {
      if (key in value) validateSchema(value[key], childSchema, `${context}.${key}`);
    }
  }
  if (schema.type === 'array' && schema.items && Array.isArray(value)) {
    value.forEach((item, index) => validateSchema(item, schema.items, `${context}[${index}]`));
  }
}

function validateCollection(collection, schemaFile, label) {
  const schema = readJson(`schemas/${schemaFile}`, null);
  for (const item of collection) {
    validateSchema(item, schema, `${item.__file ?? label}:${item.id ?? '(missing-id)'}`);
  }
}

function requireRef(set, id, context) {
  if (!set.has(id)) errors.push(`${context}: missing reference ${id}`);
}

function hasMarkup(raw) {
  return /<\/?[a-z][^>]*>/i.test(raw)
    || /```mermaid/i.test(raw)
    || /className\s*=/.test(raw)
    || /import\s+React/.test(raw)
    || /<\w+\s+/.test(raw);
}

const sources = readJson('sources/manifest.json', []).map(item => ({ ...item, __file: 'sources/manifest.json' }));
const claims = readJsonArrayFiles('knowledge/claims');
const records = readJsonArrayFiles('knowledge/records');
const candidateFiles = [
  ...readJsonArrayFiles('taxonomy/candidates'),
  ...readJsonArrayFiles('taxonomy/accepted'),
  ...readJsonArrayFiles('taxonomy/rejected'),
];
const exportsOpus = ['A', 'B', 'C', 'D'].flatMap(category => {
  const file = `exports/opus/category${category}.json`;
  const value = readJson(file, []);
  return Array.isArray(value) ? value.map(item => ({ ...item, __file: file })) : [];
});

validateCollection(sources, 'source-document.schema.json', 'SourceDocument');
validateCollection(claims, 'evidence-claim.schema.json', 'EvidenceClaim');
validateCollection(records, 'knowledge-record.schema.json', 'KnowledgeRecord');
validateCollection(candidateFiles, 'skill-candidate.schema.json', 'SkillCandidate');
validateCollection(exportsOpus, 'opus-export-skill.schema.json', 'OpusExportSkill');

const sourceIds = new Set(sources.map(item => item.id));
const claimIds = new Set(claims.map(item => item.id));
const recordIds = new Set(records.map(item => item.id));
const groupMap = readJson('mappings/group-map.json', []);
const groupIds = new Set(Array.isArray(groupMap) ? groupMap.map(item => item.id) : []);

for (const claim of claims) {
  requireRef(sourceIds, claim.sourceId, `${claim.__file}:${claim.id}.sourceId`);
}

for (const record of records) {
  for (const claimId of record.sourceClaimIds ?? []) {
    requireRef(claimIds, claimId, `${record.__file}:${record.id}.sourceClaimIds`);
  }
  if ((record.visualHints?.recommendedViews ?? []).length === 0) {
    warnings.push(`${record.__file}:${record.id}: no recommended visual view`);
  }
  if ((record.interactionSpec?.userActions ?? []).length === 0) {
    warnings.push(`${record.__file}:${record.id}: no interaction user actions`);
  }
}

for (const candidate of candidateFiles) {
  for (const recordId of candidate.knowledgeRecordIds ?? []) {
    requireRef(recordIds, recordId, `${candidate.__file}:${candidate.id}.knowledgeRecordIds`);
  }
  for (const evidenceId of candidate.evidenceIds ?? []) {
    requireRef(claimIds, evidenceId, `${candidate.__file}:${candidate.id}.evidenceIds`);
  }
  if (groupIds.size > 0 && !groupIds.has(candidate.groupId)) {
    errors.push(`${candidate.__file}:${candidate.id}.groupId: unknown group ${candidate.groupId}`);
  }
  if (candidate.status === 'accepted') {
    if ((candidate.evidenceIds ?? []).length === 0) {
      errors.push(`${candidate.__file}:${candidate.id}: accepted candidate needs evidenceIds`);
    }
    if ((candidate.duringChecks ?? []).some(item => !String(item).trim())) {
      errors.push(`${candidate.__file}:${candidate.id}: duringChecks must be non-empty strings`);
    }
    for (const [index, diagnostic] of (candidate.diagnosticCases ?? []).entries()) {
      for (const key of ['symptom', 'cause', 'prescription']) {
        if (!String(diagnostic[key] ?? '').trim()) {
          errors.push(`${candidate.__file}:${candidate.id}.diagnosticCases[${index}].${key}: required`);
        }
      }
    }
  }
}

for (const exported of exportsOpus) {
  for (const evidenceId of exported.evidenceRefs ?? []) {
    requireRef(claimIds, evidenceId, `${exported.__file}:${exported.id}.evidenceRefs`);
  }
  if (!Array.isArray(exported.during)) {
    errors.push(`${exported.__file}:${exported.id}: during must be an array for current Opus compatibility`);
  }
  if (!Array.isArray(exported.after)) {
    errors.push(`${exported.__file}:${exported.id}: after must be an array for current Opus compatibility`);
  }
}

for (const relativeDir of ['knowledge', 'taxonomy']) {
  for (const file of allFiles(relativeDir).filter(file => file.endsWith('.json'))) {
    const raw = readFileSync(file, 'utf8');
    if (hasMarkup(raw)) {
      errors.push(`${file.replace(etudeRoot, '').replaceAll('\\', '/')}: canonical data must not contain HTML/React/Mermaid code`);
    }
  }
}

const gitignore = readFileSync(join(etudeRoot, '.gitignore'), 'utf8');
if (!gitignore.includes('sources/raw/*')) {
  errors.push('.gitignore must ignore sources/raw/*');
}

console.log(`Etude validation checked ${sources.length} sources, ${claims.length} claims, ${records.length} records, ${candidateFiles.length} candidates, ${exportsOpus.length} Opus exports.`);

if (warnings.length > 0) {
  console.log('\nWarnings:');
  for (const warning of warnings) console.log(`- ${warning}`);
}

if (errors.length > 0) {
  console.error('\nErrors:');
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log('Etude validation passed.');

