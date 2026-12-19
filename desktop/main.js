const { app, BrowserWindow, Menu, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const net = require('net');
const { fork } = require('child_process');

let mainWindow = null;
let backendProcess = null;
let PORT = Number(process.env.PORT || 5000);
let BASE_URL = `http://127.0.0.1:${PORT}`;
let lastBackendError = '';

const findFreePort = (preferredPort) =>
  new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.on('error', () => {
      const fallback = net.createServer();
      fallback.unref();
      fallback.listen(0, '127.0.0.1', () => {
        const { port } = fallback.address();
        fallback.close(() => resolve(port));
      });
    });
    server.listen(preferredPort, '127.0.0.1', () => {
      server.close(() => resolve(preferredPort));
    });
  });

const isPackaged = app.isPackaged;
const backendDir = isPackaged
  ? path.join(process.resourcesPath, 'backend')
  : path.join(__dirname, '..', 'backend');
const frontendDistDir = isPackaged
  ? path.join(process.resourcesPath, 'frontend', 'dist')
  : path.join(__dirname, '..', 'frontend', 'dist');

const parseEnvFile = (filePath) => {
  const env = {};
  if (!fs.existsSync(filePath)) return env;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
};

const checkHealth = () =>
  new Promise((resolve) => {
    const req = http.get(`${BASE_URL}/api/health`, { timeout: 1500 }, (res) => {
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });

const waitForBackend = async (retries = 30) => {
  for (let i = 0; i < retries; i += 1) {
    const ok = await checkHealth();
    if (ok) return true;
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
};

const startEmbeddedBackend = async () => {
  // Reuse already running server if user started backend externally
  if (await checkHealth()) {
    return true;
  }

  PORT = await findFreePort(PORT);
  BASE_URL = `http://127.0.0.1:${PORT}`;
  lastBackendError = '';

  const serverEntry = path.join(backendDir, 'server.js');
  if (!fs.existsSync(serverEntry)) {
    throw new Error(`Backend server entry not found at ${serverEntry}`);
  }

  const userEnvPath = path.join(app.getPath('userData'), '.env');
  const localEnvPath = path.join(backendDir, '.env');
  const envFromFile = fs.existsSync(userEnvPath)
    ? parseEnvFile(userEnvPath)
    : parseEnvFile(localEnvPath);

  const uploadsDir = isPackaged
    ? path.join(app.getPath('userData'), 'uploads')
    : path.join(backendDir, 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });

  const childEnv = {
    ...process.env,
    ...envFromFile,
    PORT: String(PORT),
    SERVE_FRONTEND: 'true',
    FRONTEND_DIST_PATH: frontendDistDir,
    UPLOADS_DIR: uploadsDir,
    JWT_SECRET: envFromFile.JWT_SECRET || process.env.JWT_SECRET || 'pharmacy_desktop_local_secret',
    MONGO_URI: envFromFile.MONGO_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/pharmacy_pos',
  };

  backendProcess = fork(serverEntry, [], {
    cwd: backendDir,
    env: childEnv,
    stdio: 'pipe',
  });

  backendProcess.stdout?.on('data', (d) => console.log(`[Backend] ${String(d).trim()}`));
  backendProcess.stderr?.on('data', (d) => {
    const msg = String(d).trim();
    lastBackendError = msg;
    console.error(`[Backend Error] ${msg}`);
  });

  return waitForBackend(40);
};

const buildAppMenu = () => {
  const navigateTo = (route) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.loadURL(`${BASE_URL}${route}`);
    }
  };

  const template = [
    {
      label: 'File',
      submenu: [
        { label: 'Reload', accelerator: 'CmdOrCtrl+R', click: () => mainWindow?.reload() },
        { label: 'Print Current View', accelerator: 'CmdOrCtrl+P', click: () => mainWindow?.webContents.print() },
        { type: 'separator' },
        { role: 'quit', label: 'Exit' },
      ],
    },
    {
      label: 'Quick Go',
      submenu: [
        { label: 'Dashboard', click: () => navigateTo('/dashboard') },
        { label: 'POS Billing', accelerator: 'F2', click: () => navigateTo('/pos') },
        { label: 'Sales & Invoices', click: () => navigateTo('/sales') },
        { label: 'Online Orders', click: () => navigateTo('/online-orders') },
        { type: 'separator' },
        { label: 'Medicines', click: () => navigateTo('/medicines') },
        { label: 'Purchases', click: () => navigateTo('/purchases') },
        { label: 'Batch & Expiry', click: () => navigateTo('/batch-expiry') },
        { label: 'Reports & GST', click: () => navigateTo('/reports') },
        { label: 'Settings', click: () => navigateTo('/settings') },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { role: 'toggleDevTools' },
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Check Server Status',
          click: async () => {
            const ok = await checkHealth();
            dialog.showMessageBox(mainWindow, {
              type: ok ? 'info' : 'warning',
              title: 'Server Status',
              message: ok
                ? `Pharmacy ERP Server is running at ${BASE_URL}`
                : 'Backend server is not responding. Ensure MongoDB is running.',
            });
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
};

const createSplashHtml = () =>
  `data:text/html;charset=utf-8,${encodeURIComponent(`
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>MedCare Pharmacy ERP</title>
        <style>
          body { margin:0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#0f172a; color:#f8fafc; display:flex; align-items:center; justify-content:center; height:100vh; }
          .card { text-align:center; padding:32px 40px; border-radius:16px; background:#1e293b; border:1px solid #334155; box-shadow:0 20px 50px rgba(0,0,0,0.4); }
          .badge { display:inline-block; padding:6px 12px; border-radius:999px; background:#0d9488; color:white; font-weight:700; font-size:12px; letter-spacing:0.5px; margin-bottom:14px; }
          h1 { margin:0 0 8px; font-size:20px; }
          p { margin:0; font-size:13px; color:#94a3b8; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="badge">Rx PHARMACY ERP</div>
          <h1>Starting MedCare Pharmacy Desktop...</h1>
          <p>Connecting to local database &amp; POS engine</p>
        </div>
      </body>
    </html>
  `)}`;

const createWindow = async () => {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 840,
    minWidth: 1024,
    minHeight: 680,
    title: 'MedCare Pharmacy ERP',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    backgroundColor: '#f8fafc',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  buildAppMenu();
  await mainWindow.loadURL(createSplashHtml());

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      if (!url.startsWith(BASE_URL)) {
        shell.openExternal(url);
        return { action: 'deny' };
      }
    }
    return { action: 'allow' };
  });

  try {
    const ready = await startEmbeddedBackend();
    if (!ready) {
      dialog.showErrorBox(
        'Database Connection Error',
        `Backend server could not start. Please ensure MongoDB is running and check backend/.env.${lastBackendError ? `\n\nDetails: ${lastBackendError}` : ''}`
      );
      return;
    }
    await mainWindow.loadURL(BASE_URL);
  } catch (err) {
    dialog.showErrorBox('Startup Error', err.message || 'Failed to launch Pharmacy ERP Desktop.');
  }
};

const stopBackend = () => {
  if (backendProcess && !backendProcess.killed) {
    backendProcess.kill();
    backendProcess = null;
  }
};

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  stopBackend();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  stopBackend();
});
