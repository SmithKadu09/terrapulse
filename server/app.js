import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import authRoutes from './routes/auth.js';
import regionRoutes from './routes/regions.js';
import analysisRoutes from './routes/analyses.js';
import mapRoutes from './routes/maps.js';
import historyRoutes from './routes/history.js';
import assistantRoutes from './routes/assistant.js';
import reportRoutes from './routes/reports.js';
import { notFound, errorHandler } from './middleware/error.js';
import { env } from './config/env.js';

const app = express();
// behind Render and Vercel the visitor's address arrives in X-Forwarded-For
app.set('trust proxy', Number(process.env.TRUST_PROXY || 0));

app.use(helmet());
app.use(cors({ origin: env.clientOrigin }));
app.use(express.json({ limit: '10kb' }));
if (env.nodeEnv !== 'test') app.use(morgan('dev'));

app.get('/api/v1/health', (req, res) =>
  res.json({ status: 'ok', db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' })
);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts, try again later' },
});

app.use('/api/v1/auth', authLimiter, authRoutes);
app.use('/api/v1/regions', regionRoutes);
app.use('/api/v1/analyses', analysisRoutes);
app.use('/api/v1/maps', mapRoutes);
app.use('/api/v1/history', historyRoutes);
app.use('/api/v1/assistant', assistantRoutes);
app.use('/api/v1/reports', reportRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
