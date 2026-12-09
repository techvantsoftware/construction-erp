import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { checkDbHealth } from './config/db.js';
import { swaggerSpec } from './config/swagger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

import authRoutes from './modules/auth/auth.routes.js';
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';
import companyRoutes from './modules/company/company.routes.js';
import projectsRoutes from './modules/projects/projects.routes.js';
import salesRoutes from './modules/sales/sales.routes.js';
import purchaseRoutes from './modules/purchase/purchase.routes.js';
import inventoryRoutes from './modules/inventory/inventory.routes.js';
import dprRoutes from './modules/dpr/dpr.routes.js';
import tenderingRoutes from './modules/tendering/tendering.routes.js';
import machineryRoutes from './modules/machinery/machinery.routes.js';
import financeRoutes from './modules/finance/finance.routes.js';
import operationsRoutes from './modules/operations/operations.routes.js';
import platformRoutes from './modules/platform/platform.routes.js';
import expansionRoutes from './modules/expansion/expansion.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || env.webOrigins.includes(origin) || env.nodeEnv !== 'production') {
          return cb(null, true);
        }
        return cb(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(compression());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
  app.use('/api/v1/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 120 }));

  app.get('/health', async (_req, res) => {
    try {
      const db = await checkDbHealth();
      res.json({ status: 'ok', service: 'construction-erp-api', db });
    } catch (err) {
      res.status(503).json({ status: 'degraded', error: err.message });
    }
  });

  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1', dashboardRoutes);
  app.use('/api/v1', companyRoutes);
  app.use('/api/v1', projectsRoutes);
  app.use('/api/v1', salesRoutes);
  app.use('/api/v1', purchaseRoutes);
  app.use('/api/v1', inventoryRoutes);
  app.use('/api/v1', dprRoutes);
  app.use('/api/v1', tenderingRoutes);
  app.use('/api/v1', machineryRoutes);
  app.use('/api/v1', financeRoutes);
  app.use('/api/v1', operationsRoutes);
  app.use('/api/v1', platformRoutes);
  app.use('/api/v1', expansionRoutes);

  // Hostinger single-node deployment option: serve built React SPA if SERVE_WEB=true
  const webDist = path.resolve(__dirname, '..', '..', 'web', 'dist');
  if (process.env.SERVE_WEB === 'true' && fs.existsSync(webDist)) {
    app.use(express.static(webDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/api-docs') || req.path === '/health') {
        return next();
      }
      return res.sendFile(path.join(webDist, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
