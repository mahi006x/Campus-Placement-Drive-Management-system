const { normalizeSkill, normalizeSkills } = require('../utils/skills');

describe('utils/skills', () => {
  test('normalizes whitespace, case, and known aliases', () => {
    expect(normalizeSkill('  JS ')).toBe('javascript');
    expect(normalizeSkill('ReactJS')).toBe('react');
    expect(normalizeSkill('Node.js')).toBe('node');
    expect(normalizeSkill('NODEJS')).toBe('node');
    expect(normalizeSkill('Mongo')).toBe('mongodb');
    expect(normalizeSkill('Postgres')).toBe('postgresql');
    expect(normalizeSkill('CPP')).toBe('c++');
  });

  test('ignores non-strings and empty values', () => {
    expect(normalizeSkill('')).toBe('');
    expect(normalizeSkill('   ')).toBe('');
    expect(normalizeSkill(null)).toBe('');
    expect(normalizeSkill(42)).toBe('');
  });

  test('deduplicates skills after alias mapping', () => {
    const result = normalizeSkills(['js', 'JavaScript', 'React.js', 'reactjs', 'mongo', 'MongoDB']);
    expect(result).toEqual(['javascript', 'react', 'mongodb']);
  });

  test('caps the returned list length', () => {
    const many = Array.from({ length: 25 }, (_, i) => `skill-${i}`);
    expect(normalizeSkills(many, 15)).toHaveLength(15);
    expect(normalizeSkills(many)).toHaveLength(25);
  });
});
