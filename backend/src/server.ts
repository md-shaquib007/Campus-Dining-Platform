import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import swaggerJsdoc from 'swagger-jsdoc';
import path from 'path';
import fs from 'fs';
import { createServer, type Server } from 'http';
import { env } from './config';
import { prisma } from './config/database';
import logger from './logger';
import routes from './routes';
import { errorHandler, notFoundHandler } from './middlewares/validate.middleware';

const app = express();
app.set('trust proxy', 1);
let httpServer: Server | undefined;

const resolvedUploadDir = path.isAbsolute(env.UPLOAD_DIR)
  ? env.UPLOAD_DIR
  : path.join(process.cwd(), env.UPLOAD_DIR);

if (!env.isVercel && !fs.existsSync('logs')) {
  fs.mkdirSync('logs', { recursive: true });
}
try {
  if (!fs.existsSync(resolvedUploadDir)) fs.mkdirSync(resolvedUploadDir, { recursive: true });
} catch (err) {
  logger.warn('Could not initialize upload directory:', err);
}

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https:'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        fontSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'", 'https:'],
        upgradeInsecureRequests: null,
      },
    },
    hsts: env.isProd ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false,
  })
);

const allowedOrigins = new Set(
  env.FRONTEND_URL.split(',')
    .map((o) => o.trim())
    .filter(Boolean)
);
if (process.env.VERCEL_URL) allowedOrigins.add(`https://${process.env.VERCEL_URL}`);
if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
  allowedOrigins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
}
if (process.env.RENDER_EXTERNAL_URL) {
  allowedOrigins.add(process.env.RENDER_EXTERNAL_URL);
}

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(resolvedUploadDir));

const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'CDIP API',
      version: '2.0.0',
      description: 'Campus Dining Intelligence Platform — Production API',
    },
    servers: [{ url: env.isProd || env.isVercel ? '/api/v1' : `http://localhost:${env.port}/api/v1` }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
    },
    security: [{ bearerAuth: [] }],
  },
  apis: ['./src/routes/*.ts', './src/controllers/*.ts'],
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.get(['/health', '/health/liveness'], (_req, res) => {
  res.json({ status: 'ok', version: '2.0.0', timestamp: new Date().toISOString() });
});

app.get('/health/readiness', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: 'ready',
      database: 'connected',
      version: '2.0.0',
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    logger.error('Readiness probe failed:', error);
    res.status(503).json({
      status: 'degraded',
      database: 'disconnected',
      error: error?.message || 'Database connection error',
      timestamp: new Date().toISOString(),
    });
  }
});

app.use('/api/v1', routes);

const publicDirCandidates = [
  process.env.FRONTEND_DIST_DIR,
  path.join(process.cwd(), 'public'),
  path.join(__dirname, '..', 'public'),
].filter((dir): dir is string => Boolean(dir));

const frontendDistDir = !env.isVercel
  ? publicDirCandidates.find((dir) => fs.existsSync(path.join(dir, 'index.html')))
  : undefined;

if (frontendDistDir) {
  app.use(express.static(frontendDistDir, { index: false }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads') || req.path.startsWith('/health')) {
      return next();
    }
    res.sendFile(path.join(frontendDistDir, 'index.html'));
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

const start = async () => {
  try {
    httpServer = createServer(app);
    httpServer.listen(env.port, () => {
      logger.info(`CDIP Server v2.0 running on port ${env.port} [${env.NODE_ENV}]`);
      logger.info(`Swagger: http://localhost:${env.port}/api-docs`);
      logger.info(`SSE stream: GET /api/v1/events/stream`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

const handleGracefulShutdown = (signal: string) => {
  logger.info(`Received ${signal}. Starting graceful shutdown...`);
  const closeFn = (cb: () => Promise<void>) => (httpServer ? httpServer.close(() => { void cb(); }) : void cb());
  closeFn(async () => {
    logger.info('HTTP server closed.');
    try {
      await prisma.$disconnect();
      logger.info('Prisma database client disconnected.');
      process.exit(0);
    } catch (err) {
      logger.error('Error during database disconnect:', err);
      process.exit(1);
    }
  });

  setTimeout(() => {
    logger.error('Forced shutdown after timeout.');
    process.exit(1);
  }, 10000).unref();
};

if (!env.isVercel) {
  process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));
  start();
}

export default app;

