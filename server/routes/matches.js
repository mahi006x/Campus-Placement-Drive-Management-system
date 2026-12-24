const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Drive = require('../models/Drive');
const Registration = require('../models/Registration');
const KnowledgeChunk = require('../models/KnowledgeChunk');
const { protect, adminOnly } = require('../middleware/auth');
const { computeMatch } = require('../utils/match');

function studentOnly(req, res, next) {
  if (!req.user || req.user.role !== 'student') {
    return res.status(403).json({ message: 'Access denied. Student account required.' });
  }
  return next();
}

/**
 * Fetch drive embeddings strictly scoped to sourceType: 'drive' and matching drive IDs.
 * Prefers chunkIndex 0 when a drive has multiple chunks.
 * @param {string[]} driveIds
 * @returns {Promise<Map<string, number[]>>}
 */
async function loadDriveEmbeddings(driveIds) {
  const embeddingMap = new Map();
  if (!Array.isArray(driveIds) || driveIds.length === 0) {
    return embeddingMap;
  }

  const chunks = await KnowledgeChunk.find({
    sourceType: 'drive',
    sourceId: { $in: driveIds },
  })
    .select('sourceId metadata.chunkIndex +embedding')
    .sort({ 'metadata.chunkIndex': 1 })
    .lean();

  for (const chunk of chunks) {
    const key = String(chunk.sourceId);
    if (!embeddingMap.has(key) && Array.isArray(chunk.embedding) && chunk.embedding.length > 0) {
      embeddingMap.set(key, chunk.embedding);
    }
  }

  return embeddingMap;
}

/**
 * @route   GET /api/matches/me
 * @desc    Compute match scores for the logged-in student across all drives
 * @access  Private/Student
 */
router.get('/me', protect, studentOnly, async (req, res) => {
  try {
    const student = await User.findById(req.user._id).select('skills resumeUpdatedAt +resumeEmbedding');
    if (!student || !student.resumeUpdatedAt) {
      return res.json([]);
    }

    const drives = await Drive.find({}).sort({ driveDate: 1 }).lean();
    const driveIds = drives.map((drive) => String(drive._id));
    const embeddingMap = await loadDriveEmbeddings(driveIds);

    const matches = drives.map((drive) => {
      const driveId = String(drive._id);
      const driveEmbedding = embeddingMap.get(driveId) || null;
      const result = computeMatch(
        student.skills || [],
        student.resumeEmbedding || null,
        drive,
        driveEmbedding
      );

      return {
        driveId,
        ...result,
      };
    });

    return res.json(matches);
  } catch (error) {
    console.error('Student matches error:', error.message);
    return res.status(500).json({ message: 'Server error computing drive matches' });
  }
});

/**
 * @route   GET /api/matches/drive/:driveId
 * @desc    Get registered applicants for a drive ranked by match score (no resume text)
 * @access  Private/Admin
 */
router.get('/drive/:driveId', protect, adminOnly, async (req, res) => {
  try {
    const drive = await Drive.findById(req.params.driveId).lean();
    if (!drive) {
      return res.status(404).json({ message: 'Placement drive not found' });
    }

    const driveId = String(drive._id);
    const embeddingMap = await loadDriveEmbeddings([driveId]);
    const driveEmbedding = embeddingMap.get(driveId) || null;

    const registrations = await Registration.find({ driveId: drive._id })
      .populate({
        path: 'userId',
        select: 'name email branch cgpa backlogs skills resumeUpdatedAt +resumeEmbedding',
      })
      .lean();

    const ranked = registrations
      .filter((reg) => Boolean(reg.userId))
      .map((reg) => {
        const student = reg.userId;
        const result = computeMatch(
          student.skills || [],
          student.resumeEmbedding || null,
          drive,
          driveEmbedding
        );

        return {
          registrationId: String(reg._id),
          userId: String(student._id),
          name: student.name,
          email: student.email,
          branch: student.branch,
          cgpa: student.cgpa,
          backlogs: student.backlogs,
          matchPercent: result.matchPercent,
          matchedSkills: result.matchedSkills,
          missingSkills: result.missingSkills,
          confidence: result.confidence,
        };
      })
      .sort((a, b) => b.matchPercent - a.matchPercent);

    return res.json(ranked);
  } catch (error) {
    console.error('Drive matches error:', error.message);
    return res.status(500).json({ message: 'Server error ranking drive applicants' });
  }
});

module.exports = router;
