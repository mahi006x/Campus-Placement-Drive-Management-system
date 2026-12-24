const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const { protect } = require('../middleware/auth');
const llm = require('../services/llm');
const { answerQuestion } = require('../services/assistant');

const assistantRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String(req.user._id),
  message: { message: 'Too many requests. Please wait a minute before asking again.' },
});

/**
 * @route   POST /api/assistant/ask
 * @desc    Ask the AI Placement Assistant a question about drives or policies
 * @access  Private (student, admin)
 */
router.post('/ask', protect, assistantRateLimiter, async (req, res) => {
  if (!llm.isConfigured()) {
    return res.status(503).json({ message: 'Assistant is not configured' });
  }

  const rawQuestion = req.body ? req.body.question : undefined;
  if (typeof rawQuestion !== 'string') {
    return res.status(400).json({ message: 'Question must be a string between 3 and 500 characters' });
  }

  const question = rawQuestion.trim();
  if (question.length < 3 || question.length > 500) {
    return res.status(400).json({ message: 'Question must be between 3 and 500 characters' });
  }

  try {
    const result = await answerQuestion(question, { user: req.user });
    return res.json({
      answer: result.answer,
      sources: result.sources,
    });
  } catch (error) {
    console.error('Assistant ask error:', error.message);
    return res.status(500).json({ message: 'Unable to answer right now. Please try again later.' });
  }
});

module.exports = router;
