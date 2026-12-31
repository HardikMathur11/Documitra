import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import documentRoutes from './routes/documents.js';
import chatRoutes from './routes/chat.js';

export function createApp() {
  const app = express();

  if (env.NODE_ENV === 'production' || env.TRUST_PROXY > 0) {
    app.set('trust proxy', env.TRUST_PROXY || 1);
  }

  app.use(helmet());
  app.use(express.json({ limit: '2mb' }));

  const allowedOrigins = env.WEB_ORIGIN.split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);

  const corsOptions: cors.CorsOptions = {
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      const clean = origin.replace(/\/$/, '');
      if (
        allowedOrigins.includes('*') ||
        allowedOrigins.includes(clean) ||
        clean === 'https://frontend-i4hp.vercel.app' ||
        clean.endsWith('.vercel.app')
      ) {
        return cb(null, true);
      }
      return cb(new Error(`Not allowed by CORS: ${origin}`));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false,
  };

  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));

  app.get('/', (_req, res) => {
    res.json({ ok: true, service: 'documitra-backend', message: 'API is working' });
  });

  app.get('/api/health', (_req, res) => {
    const dbState = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
    res.json({
      ok: dbState === 'connected',
      service: 'documitra-backend',
      db: dbState,
      vectorStore: env.VECTOR_STORE_PROVIDER,
      embeddingProvider: env.EMBEDDING_PROVIDER,
      groqConfigured: Boolean(env.GROQ_API_KEY && !env.GROQ_API_KEY.includes('your_groq_api_key')),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/documents', documentRoutes);
  app.use('/api', chatRoutes);

  app.use(errorHandler);
  return app;
}
