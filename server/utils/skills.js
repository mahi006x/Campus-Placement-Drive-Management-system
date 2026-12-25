const SKILL_ALIASES = {
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  ts: 'typescript',
  reactjs: 'react',
  'react.js': 'react',
  nextjs: 'next.js',
  vuejs: 'vue',
  'vue.js': 'vue',
  nodejs: 'node',
  'node.js': 'node',
  expressjs: 'express',
  'express.js': 'express',
  mongo: 'mongodb',
  postgres: 'postgresql',
  psql: 'postgresql',
  mysql8: 'mysql',
  py: 'python',
  python3: 'python',
  cpp: 'c++',
  csharp: 'c#',
  golang: 'go',
  k8s: 'kubernetes',
  tf: 'terraform',
  awscloud: 'aws',
  gcp: 'google cloud',
  'spring boot': 'spring boot',
  springboot: 'spring boot',
  dsa: 'data structures & algorithms',
  'data structures and algorithms': 'data structures & algorithms',
  ml: 'machine learning',
  ai: 'artificial intelligence',
  oop: 'oop',
  oops: 'oop',
  'object-oriented programming': 'oop',
  'object oriented programming': 'oop',
  'object-oriented programming (oop)': 'oop',
  'object oriented programming (oop)': 'oop',
  'rest api': 'rest apis',
  restful: 'rest apis',
  'rest apis': 'rest apis',
  html5: 'html',
  css3: 'css',
  tailwindcss: 'tailwind css',
  tailwind: 'tailwind css',
  git: 'git',
  github: 'git',
  docker: 'docker',
  sql: 'sql',
};

const DEFAULT_MAX_SKILLS = 30;
const MAX_SKILL_LENGTH = 40;

/**
 * Normalize a single skill string (trim, lowercase, map common aliases).
 * @param {string} raw
 * @returns {string}
 */
function normalizeSkill(raw) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  const mapped = SKILL_ALIASES[cleaned] || cleaned;
  return mapped.slice(0, MAX_SKILL_LENGTH).trim();
}

/**
 * Normalize, filter, deduplicate, and cap a list of skills.
 * @param {string[]} list
 * @param {number} [max=30]
 * @returns {string[]}
 */
function normalizeSkills(list, max = DEFAULT_MAX_SKILLS) {
  if (!Array.isArray(list)) return [];
  const cap = Number.isInteger(max) && max > 0 ? max : DEFAULT_MAX_SKILLS;
  const seen = new Set();
  const result = [];

  for (const item of list) {
    const normalized = normalizeSkill(item);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
    if (result.length >= cap) break;
  }

  return result;
}

/**
 * Return normalized matching variants for a skill, including parenthetical
 * parts so "foo (bar)" can also match "foo" or "bar" during comparison.
 * @param {string} raw
 * @returns {string[]}
 */
function expandSkillVariants(raw) {
  if (typeof raw !== 'string') return [];
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!cleaned) return [];

  const variants = new Set();
  const base = normalizeSkill(cleaned);
  if (base) variants.add(base);

  const parenMatch = /^([^()]+?)\s*\(([^()]+?)\)\s*$/.exec(cleaned);
  if (parenMatch) {
    const outer = normalizeSkill(parenMatch[1]);
    const inner = normalizeSkill(parenMatch[2]);
    if (outer) variants.add(outer);
    if (inner) variants.add(inner);
  }

  return [...variants];
}

module.exports = {
  SKILL_ALIASES,
  MAX_SKILL_LENGTH,
  normalizeSkill,
  normalizeSkills,
  expandSkillVariants,
};
