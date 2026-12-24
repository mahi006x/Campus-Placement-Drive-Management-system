const express = require('express');
const multer = require('multer');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const llm = require('../services/llm');
const { extractPdfText } = require('../services/ingest');
const { normalizeSkills } = require('../utils/skills');
const { extractResumeData, buildResumeEmbeddingText } = require('../utils/resumeExtraction');

const MAX_RESUME_BYTES = 2 * 1024 * 1024; // 2 MB
const MIN_RESUME_CHARS = 200;
const MAX_RESUME_CHARS = 12000;
const MAX_STUDENT_SKILLS = 30;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RESUME_BYTES },
});

const uploadRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String(req.user._id),
  message: { message: 'Resume upload limit reached (5 per hour). Please try again later.' },
});

function studentOnly(req, res, next) {
  if (!req.user || req.user.role !== 'student') {
    return res.status(403).json({ message: 'Access denied. Student account required.' });
  }
  return next();
}

function isPdfBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;
  return buffer.subarray(0, 4).toString('ascii') === '%PDF';
}

function handleMulterUpload(req, res, next) {
  upload.single('resume')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: 'Resume PDF must be 2 MB or smaller' });
    }
    return res.status(400).json({ message: 'Invalid resume upload request' });
  });
}

/**
 * @route   POST /api/profile/resume
 * @desc    Upload a PDF resume, extract skills via LLM, and store embedding
 * @access  Private/Student
 */
router.post('/resume', protect, studentOnly, uploadRateLimiter, handleMulterUpload, async (req, res) => {
  if (!llm.isConfigured()) {
    return res.status(503).json({ message: 'Resume parsing is not configured' });
  }

  const file = req.file;
  if (!file || !file.buffer) {
    return res.status(400).json({ message: 'Please upload a PDF file under the field name "resume"' });
  }

  if (file.mimetype !== 'application/pdf' || !isPdfBuffer(file.buffer)) {
    return res.status(400).json({ message: 'Only valid PDF files are accepted' });
  }

  let rawText = '';
  try {
    rawText = await extractPdfText(file.buffer);
  } catch (error) {
    console.error('Resume PDF parse error:', error.message);
    return res.status(400).json({ message: 'Could not read this PDF file' });
  }

  if (!rawText || rawText.trim().length < MIN_RESUME_CHARS) {
    return res.status(400).json({ message: 'This PDF looks scanned or empty' });
  }

  const cappedText = rawText.trim().slice(0, MAX_RESUME_CHARS);

  try {
    const extracted = await extractResumeData(cappedText, llm);
    const embeddingText = buildResumeEmbeddingText(extracted);
    const embedding = await llm.embed(embeddingText);
    const now = new Date();

    await User.findByIdAndUpdate(
      req.user._id,
      {
        $set: {
          skills: extracted.skills,
          resumeText: cappedText,
          resumeEmbedding: embedding,
          resumeUpdatedAt: now,
        },
      },
      { runValidators: false }
    );

    return res.status(200).json({
      hasResume: true,
      skills: extracted.skills,
      resumeUpdatedAt: now,
    });
  } catch (error) {
    // Never log resume text, extracted JSON, or embeddings
    console.error('Resume processing error:', error.message);
    return res.status(500).json({ message: 'Failed to process resume. Please try again later.' });
  }
});

/**
 * @route   GET /api/profile/resume-status
 * @desc    Get current student's resume upload status and extracted skills
 * @access  Private/Student
 */
router.get('/resume-status', protect, studentOnly, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('skills resumeUpdatedAt');
    return res.json({
      hasResume: Boolean(user && user.resumeUpdatedAt),
      skills: user && Array.isArray(user.skills) ? user.skills : [],
      resumeUpdatedAt: user ? user.resumeUpdatedAt : null,
    });
  } catch (error) {
    console.error('Resume status error:', error.message);
    return res.status(500).json({ message: 'Server error retrieving resume status' });
  }
});

/**
 * @route   PUT /api/profile/skills
 * @desc    Update current student's extracted skills list
 * @access  Private/Student
 */
router.put('/skills', protect, studentOnly, async (req, res) => {
  const { skills } = req.body || {};
  if (!Array.isArray(skills)) {
    return res.status(400).json({ message: 'Skills must be an array of strings' });
  }

  if (skills.length > MAX_STUDENT_SKILLS) {
    return res.status(400).json({ message: `A maximum of ${MAX_STUDENT_SKILLS} skills is allowed` });
  }

  const normalized = normalizeSkills(skills, MAX_STUDENT_SKILLS);

  try {
    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { skills: normalized } },
      { new: true, select: 'skills resumeUpdatedAt' }
    );

    return res.json({
      hasResume: Boolean(updated && updated.resumeUpdatedAt),
      skills: updated && Array.isArray(updated.skills) ? updated.skills : normalized,
      resumeUpdatedAt: updated ? updated.resumeUpdatedAt : null,
    });
  } catch (error) {
    console.error('Update skills error:', error.message);
    return res.status(500).json({ message: 'Server error updating skills' });
  }
});

/**
 * @route   DELETE /api/profile/resume
 * @desc    Delete current student's resume text, embedding, skills, and date
 * @access  Private/Student
 */
router.delete('/resume', protect, studentOnly, async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user._id, {
      $set: { skills: [], resumeUpdatedAt: null },
      $unset: { resumeText: 1, resumeEmbedding: 1 },
    });

    return res.json({
      hasResume: false,
      skills: [],
      resumeUpdatedAt: null,
      message: 'Resume data deleted successfully',
    });
  } catch (error) {
    console.error('Delete resume error:', error.message);
    return res.status(500).json({ message: 'Server error deleting resume' });
  }
});

module.exports = router;
