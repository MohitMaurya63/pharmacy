const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const { securityHeaders, sanitizeInputs, apiRateLimiter } = require('./middleware/securityMiddleware');

dotenv.config();

const ensureDefaultAdmin = async () => {
  const defaultEmail = (process.env.DEFAULT_ADMIN_EMAIL || 'admin@pharmacy.com').toLowerCase();
  const defaultPassword = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123';
  const defaultName = process.env.DEFAULT_ADMIN_NAME || 'Admin';

  const existingAdmin = await User.findOne({ email: defaultEmail });
  if (existingAdmin) {
    return;
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(defaultPassword, salt);
  await User.create({
    name: defaultName,
    email: defaultEmail,
    password: hashedPassword,
    role: 'admin',
  });
  console.log(`Default admin created: ${defaultEmail}`);
};

const startServer = async () => {
  if (!process.env.JWT_SECRET) {
    console.error('FATAL: JWT_SECRET environment variable is required.');
    process.exit(1);
  }

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  const allowedOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors(
      allowedOrigins.length > 0
        ? {
            origin: (origin, callback) => {
              if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
              }
              return callback(new Error('Not allowed by CORS'));
            },
            credentials: true,
          }
        : undefined
    )
  );
  app.use(securityHeaders);
  app.use(express.json({ limit: '1mb' }));
  app.use(sanitizeInputs);
  app.use('/api', apiRateLimiter);

  const uploadsDir = process.env.UPLOADS_DIR || path.join(__dirname, 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  app.use('/uploads', express.static(uploadsDir));

  // Load routes
  app.use('/api/auth', require('./routes/authRoutes'));
  app.use('/api/medicines', require('./routes/medicineRoutes'));
  app.use('/api/sales', require('./routes/saleRoutes'));
  app.use('/api/purchases', require('./routes/purchaseRoutes'));
  app.use('/api/suppliers', require('./routes/supplierRoutes'));
  app.use('/api/customers', require('./routes/customerRoutes'));
  app.use('/api/reports', require('./routes/reportRoutes'));
  app.use('/api/settings', require('./routes/settingsRoutes'));
  app.use('/api/upload', require('./routes/uploadRoutes'));
  app.use('/api/expenses', require('./routes/expenseRoutes'));
  app.use('/api/storefront', require('./routes/storefrontRoutes'));
  app.use('/api/shifts', require('./routes/shiftRoutes'));

  app.get('/api/health', (req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
      status: dbReady ? 'ok' : 'degraded',
      db: dbReady ? 'connected' : 'disconnected',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  // Optional single-server mode: serve built React SPA (Docker / Render / VPS)
  const frontendDist = process.env.FRONTEND_DIST_PATH || path.join(__dirname, '..', 'frontend', 'dist');
  if (process.env.SERVE_FRONTEND === 'true' && fs.existsSync(frontendDist)) {
    app.use(
      express.static(frontendDist, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        },
      })
    );
    app.use((req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      return res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }

  app.use((req, res) => {
    res.status(404).json({ message: `Route ${req.originalUrl} not found` });
  });

  app.use((err, req, res, next) => {
    if (err.name === 'CastError') {
      return res.status(400).json({ message: `Invalid ${err.path || 'ID'} format` });
    }
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors || {}).map((e) => e.message);
      return res.status(400).json({ message: messages.join(', ') || 'Validation failed' });
    }
    console.error('Unhandled error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Internal server error' });
  });

  const PORT = process.env.PORT || 5000;
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });

  connectDB()
    .then(async () => {
      try {
        const Medicine = require('./models/Medicine');
        const indexes = await Medicine.collection.indexes();
        const legacyIdx = indexes.find(
          (idx) => idx.name === 'batchNumber_1_supplier_1' && !idx.partialFilterExpression?.batchNumber
        );
        if (legacyIdx) {
          await Medicine.collection.dropIndex('batchNumber_1_supplier_1');
          await Medicine.syncIndexes();
          console.log('Migrated Medicine batchNumber_1_supplier_1 index to partialFilterExpression');
        }
      } catch (idxErr) {
        // Non-fatal if collection does not exist yet
      }
      await ensureDefaultAdmin();
    })
    .catch((err) => {
      console.error('Startup DB initialization error:', err.message);
    });

  const shutdown = (signal) => {
    console.log(`${signal} received. Closing server gracefully...`);
    server.close(async () => {
      try {
        await mongoose.connection.close();
      } finally {
        process.exit(0);
      }
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
};

startServer();
