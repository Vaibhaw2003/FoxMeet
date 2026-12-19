require('dotenv').config();

const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');

const { connectDB, disconnectDB, getDBStatus } = require('./config/db');
const { apiLimiter } = require('./middleware/rateLimiter');
const sanitizeRequest = require('./middleware/sanitize');
const { notFoundHandler, errorHandler } = require('./middleware/error');
const apiRouter = require('./routes');
const initSocketServer = require('./sockets');
const logger = require('./utils/logger');

const PORT = Number(process.env.PORT || 5000);

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const app = express();
const httpServer = http.createServer(app);

// Trust proxy when deployed behind Nginx / Render / Railway / AWS ALB
app.set('trust proxy', 1);

// Security & HTTP middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server tools (Postman, curl) with no origin or whitelisted origins
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());
app.use(sanitizeRequest);
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Static fallback directory for local uploads in development
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Healthcheck endpoint
app.get('/health', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'FoxMeet backend is healthy.',
    data: {
      status: 'ok',
      database: getDBStatus() ? 'connected' : 'disconnected',
      uptimeSeconds: Math.floor(process.uptime()),
      environment: process.env.NODE_ENV || 'development',
    },
  });
});

// Rate-limited API routes (versioned /api/v1 primary + /api compatibility mount)
app.use('/api/v1', apiLimiter, apiRouter);
app.use('/api', apiLimiter, apiRouter);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

let io = null;
let isShuttingDown = false;

async function startServer() {
  try {
    await connectDB();
    io = initSocketServer(httpServer, allowedOrigins);
    app.set('io', io);

    httpServer.listen(PORT, () => {
      logger.info(`🦊 FoxMeet server running on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
    });
  } catch (err) {
    logger.error('Failed to start FoxMeet server:', err.message);
    process.exit(1);
  }
}

async function gracefulShutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  logger.warn(`${signal} received. Starting graceful shutdown...`);

  const forceExitTimer = setTimeout(() => {
    logger.error('Forced shutdown after timeout.');
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  try {
    if (io) {
      await new Promise((resolve) => io.close(resolve));
      logger.info('Socket.IO server closed.');
    }
    if (httpServer.listening) {
      await new Promise((resolve) => httpServer.close(resolve));
      logger.info('HTTP server closed.');
    }
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    logger.error('Error during graceful shutdown:', err.message);
    process.exit(1);
  }
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Rejection:', reason);
});
process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception:', err);
  gracefulShutdown('uncaughtException');
});

if (require.main === module) {
  startServer();
}

module.exports = { app, httpServer, startServer };
