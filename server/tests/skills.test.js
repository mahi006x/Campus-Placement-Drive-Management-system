const { normalizeSkill, normalizeSkills, expandSkillVariants } = require('../utils/skills');

describe('utils/skills', () => {
  test('normalizes whitespace, case, and known aliases', () => {
    expect(normalizeSkill('  JS ')).toBe('javascript');
    expect(normalizeSkill('ReactJS')).toBe('react');
    expect(normalizeSkill('Node.js')).toBe('node');
    expect(normalizeSkill('NODEJS')).toBe('node');
    expect(normalizeSkill('Mongo')).toBe('mongodb');
    expect(normalizeSkill('Postgres')).toBe('postgresql');
    expect(normalizeSkill('CPP')).toBe('c++');
    expect(normalizeSkill('Object-Oriented Programming (OOP)')).toBe('oop');
    expect(normalizeSkill('object oriented programming')).toBe('oop');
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

  test('expandSkillVariants extracts parenthetical outer and inner skills', () => {
    expect(expandSkillVariants('Amazon Web Services (AWS)')).toEqual(
      expect.arrayContaining(['amazon web services (aws)', 'amazon web services', 'aws'])
    );
    expect(expandSkillVariants('Object-Oriented Programming (OOP)')).toEqual(['oop']);
    expect(expandSkillVariants('react')).toEqual(['react']);
    expect(expandSkillVariants('')).toEqual([]);
  });
});
