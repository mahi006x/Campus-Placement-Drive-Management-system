const express = require('express');
const cors = require('cors');

const app = express();

// Respect reverse proxy headers (e.g. Render) for rate limiting and client IP
app.set('trust proxy', 1);

// Middlewares
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
].filter(Boolean);

app.use(cors({
  origin: function (origin, callback) {
    // Allow server-to-server or local REST client requests with no origin
    if (!origin) return callback(null, true);

    if (allowedOrigins.indexOf(origin) !== -1 || allowedOrigins.includes('*') || allowedOrigins.length === 0) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS policy.'));
  },
  credentials: true,
}));
app.use(express.json());

/**
 * @route   GET /api/health
 * @desc    Health check endpoint for Docker, CI and uptime monitors
 * @access  Public
 */
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Main Router Declarations
app.use('/api/auth', require('./routes/auth'));
app.use('/api/drives', require('./routes/drives'));
app.use('/api/registrations', require('./routes/registrations'));
app.use('/api/assistant', require('./routes/assistant'));
app.use('/api/profile', require('./routes/profile'));
app.use('/api/matches', require('./routes/matches'));

// Route not found fallback
app.use((req, res, next) => {
  res.status(404).json({ message: 'API Endpoint Not Found' });
});

// Centralized express error handler
app.use((err, req, res, next) => {
  console.error('Express Error boundary caught:', err.stack);
  res.status(500).json({
    message: err.message || 'An unexpected server error occurred',
  });
});

module.exports = app;
