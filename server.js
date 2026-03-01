const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoose = require('mongoose');
require('dotenv').config();

// Database connection
const connectDB = require('./database/connection');

// Authentication middleware
const { authenticateApiKey } = require('./middleware/auth');

// ADVANCED CONCEPT: API Security Layers
// Each middleware serves a specific security purpose
// Research: Defense in depth, OWASP API Security Top 10
// Consider: Input validation, output encoding, authentication flows

// ARCHITECTURE DECISION: Middleware Stack Order
// The order of middleware matters for security and performance
// Question: Why is rate limiting after CORS but before authentication?
// Research: Express middleware execution flow

const app = express();
const PORT = process.env.PORT || 3000;

// Connect to database
connectDB();

// PRODUCTION THINKING: Security Headers
// Helmet sets various HTTP headers for security
// Research: CSP, HSTS, X-Frame-Options, referrer policies
// Consider: Are default settings appropriate for APIs vs web apps?

// Security middleware
app.use(helmet());

// Logging middleware
app.use(morgan('combined'));

// BEST PRACTICE: CORS Configuration Strategy
// Wildcard origins (*) are convenient but insecure
// This whitelist approach is better, but how do you handle dynamic origins?
// Research: CORS preflight requests, credential handling

// CORS configuration
const allowedOrigins = process.env.CORS_ORIGIN ? 
  process.env.CORS_ORIGIN.split(',') : 
  ['http://localhost:3000', 'http://localhost:3001', 'https://*.stackblitz.io'];

app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ADVANCED CONCEPT: Rate Limiting Strategies
// Per-IP limiting prevents abuse but can hurt legitimate users
// Consider: Per-user limiting, distributed rate limiting, sliding windows
// Research: Token bucket vs fixed window vs sliding window algorithms

// Rate limiting middleware
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: {
    error: 'Too many requests from this IP',
    retryAfter: '15 minutes',
    type: 'rate_limit_exceeded'
  },
  standardHeaders: true,
  legacyHeaders: false
});

app.use('/api/', limiter);

// Apply authentication to all API routes
app.use('/api/', authenticateApiKey);

// Request counter
let requestCount = 0;
app.use('/api/', (req, res, next) => {
  requestCount++;
  next();
});

// Health check endpoints
app.get('/health', (req, res) => {
  const dbState = mongoose.connection.readyState;
  const dbStatus = dbState === 1 ? 'connected' : 'disconnected';
  
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    version: '2.0.0',
    environment: process.env.NODE_ENV || 'development',
    database: dbStatus,
    totalRequests: requestCount
  });
});

app.get('/api/status', (req, res) => {
  res.json({
    api_status: 'operational',
    version: '2.0.0',
    features: {
      authentication: 'JWT + Legacy API Key',
      database: 'MongoDB',
      social_features: true,
      quest_sharing: true,
      leaderboards: true,
      real_time: false
    },
    endpoints: {
      authentication: {
        register: 'POST /api/auth/register',
        login: 'POST /api/auth/login',
        refresh: 'POST /api/auth/refresh',
        profile: 'GET /api/auth/me'
      },
      quests: {
        list: 'GET /api/quests',
        create: 'POST /api/quests',
        get: 'GET /api/quests/:id',
        update: 'PUT /api/quests/:id',
        delete: 'DELETE /api/quests/:id',
        complete: 'POST /api/quests/:id/complete',
        share: 'POST /api/quests/:id/share',
        clone: 'POST /api/quests/:id/clone'
      },
      social: {
        trending: 'GET /api/discover/trending',
        shared: 'GET /api/quests/shared',
        templates: 'GET /api/quests/templates',
        like: 'POST /api/social/quests/:id/like',
        follow: 'POST /api/social/follow/:playerId'
      },
      players: {
        leaderboard: 'GET /api/players',
        profile: 'GET /api/players/:id',
        achievements: 'GET /api/players/me/achievements'
      }
    },
    rate_limits: {
      requests_per_15_minutes: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
      current_usage: 'Available via /api/stats'
    },
    authentication: {
      methods: ['JWT Bearer Token', 'X-API-Key Header (Legacy)'],
      headers: {
        jwt: 'Authorization: Bearer <token>',
        api_key: 'X-API-Key: demo_key_12345'
      }
    },
    last_updated: new Date().toISOString()
  });
});

app.get('/api/stats', (req, res) => {
  res.json({
    total_requests: requestCount,
    requests_per_minute: Math.round(requestCount / (process.uptime() / 60)),
    server_uptime_seconds: Math.round(process.uptime()),
    active_connections: req.socket.server._connections || 0,
    memory_usage_mb: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
    version: '2.0.0',
    features_enabled: [
      'JWT Authentication',
      'MongoDB Integration',
      'Quest Ownership',
      'Quest Sharing',
      'Leaderboards',
      'Rate Limiting',
      'Legacy API Key Support'
    ]
  });
});

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/quests', require('./routes/quests'));
app.use('/api/players', require('./routes/players'));
app.use('/api/categories', require('./routes/categories'));
app.use('/api/social', require('./routes/social'));
app.use('/api/discover', require('./routes/social'));

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: '🏆 Quest Tracker API v2.0',
    description: 'Extended Quest Tracker with JWT Authentication, MongoDB Integration, and Social Features',
    documentation: '/api/docs',
    health_check: '/health',
    api_status: '/api/status',
    endpoints: {
      authentication: '/api/auth',
      quests: '/api/quests',
      players: '/api/players',
      categories: '/api/categories'
    },
    authentication: {
      methods: ['JWT Bearer Token', 'Legacy API Key'],
      jwt_header: 'Authorization: Bearer <token>',
      legacy_api_key: 'X-API-Key: demo_key_12345',
      hint: 'Use /api/auth/login or /api/auth/register for JWT tokens'
    },
    version: '2.0.0',
    status: 'active',
    server_time: new Date().toISOString()
  });
});

// API documentation endpoint
app.get('/api/docs', (req, res) => {
  res.json({
    title: 'Quest Tracker API v2.0 Documentation',
    version: '2.0.0',
    description: 'Production-ready Quest Tracker API with authentication, database persistence, and social features',
    base_url: `http://localhost:${PORT}/api`,
    authentication: {
      methods: [
        {
          type: 'JWT Bearer Token',
          header: 'Authorization: Bearer <token>',
          endpoints: {
            register: 'POST /api/auth/register',
            login: 'POST /api/auth/login',
            refresh: 'POST /api/auth/refresh'
          }
        },
        {
          type: 'Legacy API Key',
          header: 'X-API-Key: demo_key_12345',
          query_param: 'api_key=demo_key_12345',
          note: 'For backward compatibility with Template 11'
        }
      ]
    },
    endpoints: [
      {
        method: 'POST',
        path: '/api/auth/register',
        description: 'Register a new user',
        body: {
          username: 'string (required)',
          email: 'string (required)',
          password: 'string (required, min 6 chars)',
          displayName: 'string (required)'
        },
        response: 'User object with JWT tokens'
      },
      {
        method: 'POST',
        path: '/api/auth/login',
        description: 'Login and receive JWT token',
        body: {
          identifier: 'string (username or email)',
          password: 'string'
        },
        response: 'User object with JWT tokens'
      },
      {
        method: 'GET',
        path: '/api/auth/me',
        description: 'Get current user profile (requires JWT)',
        headers: { 'Authorization': 'Bearer <token>' },
        response: 'Current user profile'
      },
      {
        method: 'GET',
        path: '/api/quests',
        description: 'Get user\'s quests with filtering',
        parameters: {
          status: 'pending, in_progress, completed',
          priority: 'low, medium, high, critical',
          category: 'work, health, personal, learning, creative',
          tags: 'comma-separated tags',
          sort_by: 'created_at, priority, deadline, xp_reward',
          limit: 'number (max 50)'
        },
        auth: 'JWT or API Key'
      },
      {
        method: 'POST',
        path: '/api/quests',
        description: 'Create a new quest (requires JWT)',
        body: {
          title: 'string (required)',
          description: 'string',
          category: 'string (required)',
          priority: 'string (required)',
          deadline: 'ISO date string'
        },
        auth: 'JWT Required'
      },
      {
        method: 'GET',
        path: '/api/quests/:id',
        description: 'Get specific quest by ID',
        parameters: { id: 'Quest ID (required)' },
        auth: 'JWT or API Key'
      },
      {
        method: 'PUT',
        path: '/api/quests/:id',
        description: 'Update quest (owner only)',
        auth: 'JWT Required'
      },
      {
        method: 'DELETE',
        path: '/api/quests/:id',
        description: 'Delete quest (owner only, soft delete)',
        auth: 'JWT Required'
      },
      {
        method: 'POST',
        path: '/api/quests/:id/complete',
        description: 'Complete quest and earn XP',
        auth: 'JWT Required'
      },
      {
        method: 'POST',
        path: '/api/quests/:id/share',
        description: 'Share quest publicly',
        auth: 'JWT Required'
      },
      {
        method: 'GET',
        path: '/api/quests/shared',
        description: 'Browse public shared quests',
        auth: 'Optional'
      },
      {
        method: 'GET',
        path: '/api/players',
        description: 'Get player leaderboard',
        parameters: {
          sort_by: 'level, xp, streak, activity',
          order: 'asc, desc',
          limit: 'number'
        },
        auth: 'JWT or API Key'
      },
      {
        method: 'GET',
        path: '/api/players/:id',
        description: 'Get player profile',
        auth: 'JWT or API Key'
      },
      {
        method: 'GET',
        path: '/api/players/me/achievements',
        description: 'Get user achievements (requires JWT)',
        auth: 'JWT Required'
      },
      {
        method: 'GET',
        path: '/api/categories',
        description: 'Get quest categories with statistics',
        auth: 'JWT or API Key'
      }
    ],
    rate_limits: {
      requests_per_15_minutes: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
      note: 'Rate limiting applies per IP address'
    },
    error_codes: {
      200: 'Success',
      201: 'Created',
      400: 'Bad Request - Invalid input data',
      401: 'Unauthorized - Authentication required',
      403: 'Forbidden - Insufficient permissions',
      404: 'Not Found - Resource does not exist',
      409: 'Conflict - Resource already exists',
      429: 'Too Many Requests - Rate limit exceeded',
      500: 'Internal Server Error'
    },
    response_format: {
      success: 'boolean',
      data: 'object or array',
      message: 'string (human-readable)',
      meta: 'object (pagination, counts, etc.)'
    },
    testing: {
      quick_start: [
        'curl "http://localhost:3000/api/status"',
        'curl "http://localhost:3000/api/quests?api_key=demo_key_12345"',
        'curl -X POST "http://localhost:3000/api/auth/login" -H "Content-Type: application/json" -d \'{"identifier":"demo","password":"Password123"}\''
      ]
    },
    changelog: {
      '2.0.0': [
        'Added JWT authentication system',
        'Integrated MongoDB database',
        'Added user registration and login',
        'Implemented quest ownership',
        'Added quest sharing and discovery',
        'Enhanced player profiles',
        'Added social features (following, likes)',
        'Maintained backward compatibility with API keys'
      ]
    }
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err.stack);
  
  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map(e => e.message);
    return res.status(400).json({
      error: 'Validation failed',
      message: 'Please check your input data',
      errors: messages
    });
  }
  
  // Mongoose duplicate key error
  if (err.code === 11000) {
    return res.status(409).json({
      error: 'Duplicate entry',
      message: 'A resource with this identifier already exists'
    });
  }
  
  // Mongoose cast error (invalid ObjectId)
  if (err.name === 'CastError') {
    return res.status(400).json({
      error: 'Invalid ID',
      message: `The provided ${err.path} is not a valid ID`
    });
  }
  
  res.status(500).json({
    error: 'Internal server error',
    message: 'Something went wrong on our end',
    timestamp: new Date().toISOString(),
    request_id: req.headers['x-request-id'] || 'unknown'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Endpoint not found',
    message: `Cannot ${req.method} ${req.originalUrl}`,
    available_endpoints: [
      'GET /',
      'GET /health',
      'GET /api/status',
      'GET /api/docs',
      'POST /api/auth/register',
      'POST /api/auth/login',
      'GET /api/auth/me',
      'GET /api/quests',
      'POST /api/quests',
      'GET /api/quests/:id',
      'PUT /api/quests/:id',
      'DELETE /api/quests/:id',
      'POST /api/quests/:id/complete',
      'POST /api/quests/:id/share',
      'GET /api/players',
      'GET /api/players/:id',
      'GET /api/categories'
    ],
    documentation: '/api/docs',
    hint: 'Check the endpoint URL and HTTP method'
  });
});

// Graceful shutdown handling
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  server.close(() => {
    console.log('Process terminated');
    process.exit(0);
  });
});

// Start server
const server = app.listen(PORT, () => {
  console.log(`⚡ Quest Tracker API v2.0 server running on port ${PORT}`);
  console.log(`📖 Documentation: http://localhost:${PORT}/api/docs`);
  console.log(`🔑 Authentication: JWT (Bearer) + Legacy API Key support`);
  console.log(`🗄️  Database: MongoDB`);
  console.log(`🎯 Demo endpoints:`);
  console.log(`   - http://localhost:${PORT}/api/status`);
  console.log(`   - http://localhost:${PORT}/api/quests?api_key=demo_key_12345`);
  console.log(`   - POST http://localhost:${PORT}/api/auth/login`);
});

module.exports = app;