const {
  COSINE_FLOOR,
  COSINE_CEILING,
  cosineSimilarity,
  scaleCosineSimilarity,
  computeMatch,
} = require('../utils/match');

describe('utils/match', () => {
  test('heuristic cosine scaling maps unrelated texts near 0 and related texts near 1', () => {
    expect(scaleCosineSimilarity(0.1)).toBe(0);
    expect(scaleCosineSimilarity(0.3)).toBe(0);
    expect(scaleCosineSimilarity(COSINE_FLOOR)).toBe(0);
    expect(scaleCosineSimilarity(0.8)).toBe(1);
    expect(scaleCosineSimilarity(0.95)).toBe(1);
    expect(scaleCosineSimilarity(COSINE_CEILING)).toBe(1);

    const midpoint = (COSINE_FLOOR + COSINE_CEILING) / 2;
    expect(scaleCosineSimilarity(midpoint)).toBeCloseTo(0.5, 5);
  });

  test('cosineSimilarity handles valid and invalid vectors', () => {
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1, 5);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0, 5);
    expect(cosineSimilarity([1, 0], [1])).toBeNull();
    expect(cosineSimilarity([], [])).toBeNull();
    expect(cosineSimilarity(null, [1, 0])).toBeNull();
    expect(cosineSimilarity([0, 0], [1, 0])).toBeNull();
  });

  test('full skill match with identical embeddings returns 100% and high confidence', () => {
    const drive = { requiredSkills: ['React', 'Node.js', 'MongoDB'] };
    const res = computeMatch(['reactjs', 'nodejs', 'mongo'], [1, 0, 0], drive, [1, 0, 0]);
    expect(res.matchPercent).toBe(100);
    expect(res.matchedSkills).toEqual(['react', 'node', 'mongodb']);
    expect(res.missingSkills).toEqual([]);
    expect(res.confidence).toBe('high');
  });

  test('zero skill match with orthogonal (unrelated) embeddings returns 0%', () => {
    const drive = { requiredSkills: ['java', 'spring boot'] };
    const res = computeMatch(['photoshop', 'figma'], [1, 0, 0], drive, [0, 1, 0]);
    expect(res.matchPercent).toBe(0);
    expect(res.matchedSkills).toEqual([]);
    expect(res.missingSkills).toEqual(['java', 'spring boot']);
    expect(res.confidence).toBe('high');
  });

  test('drive with no required skills uses semantic similarity only with low confidence', () => {
    const drive = { requiredSkills: [] };
    const related = computeMatch(['python'], [0.9, 0.435], drive, [0.9, 0.435]);
    expect(related.matchPercent).toBe(100);
    expect(related.confidence).toBe('low');

    const unrelated = computeMatch(['python'], [1, 0], drive, [0.2, 0.98]);
    expect(unrelated.matchPercent).toBe(0);
    expect(unrelated.confidence).toBe('low');
  });

  test('empty student skills with missing embeddings returns 0% and medium confidence', () => {
    const drive = { requiredSkills: ['sql', 'python'] };
    const res = computeMatch([], null, drive, null);
    expect(res.matchPercent).toBe(0);
    expect(res.matchedSkills).toEqual([]);
    expect(res.missingSkills).toEqual(['sql', 'python']);
    expect(res.confidence).toBe('medium');
  });

  test('partial skill overlap blends 60% overlap + 40% scaled cosine similarity', () => {
    const drive = { requiredSkills: ['react', 'node'] };
    // overlap = 0.5, raw cos = 1.0 -> scaled similarity = 1.0
    // score = 0.6 * 0.5 + 0.4 * 1.0 = 0.7 -> 70%
    const res = computeMatch(['react'], [1, 0], drive, [1, 0]);
    expect(res.matchPercent).toBe(70);
    expect(res.matchedSkills).toEqual(['react']);
    expect(res.missingSkills).toEqual(['node']);
  });

  test('matches parenthetical and OOP long phrases against short required skills', () => {
    const drive = { requiredSkills: ['oop', 'aws'] };
    const res = computeMatch(
      ['Object-Oriented Programming (OOP)', 'Amazon Web Services (AWS)'],
      null,
      drive,
      null
    );
    expect(res.matchPercent).toBe(100);
    expect(res.matchedSkills).toEqual(['oop', 'aws']);
    expect(res.missingSkills).toEqual([]);
  });

  test('matches outer name from parenthetical skill phrase', () => {
    const drive = { requiredSkills: ['version control'] };
    const res = computeMatch(['Version Control (Git)'], null, drive, null);
    expect(res.matchPercent).toBe(100);
    expect(res.matchedSkills).toEqual(['version control']);
  });
});
