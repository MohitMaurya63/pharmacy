const { app, BrowserWindow, Menu, dialog, shell } = require('electron');
const path = require('path');
const https = require('https');
const http = require('http');

let mainWindow = null;
const REMOTE_URL = (process.env.PHARMACY_REMOTE_URL || 'https://pharmacy-8s0r.onrender.com').replace(/\/+$/, '');

const checkRemoteHealth = () =>
  new Promise((resolve) => {
    const client = REMOTE_URL.startsWith('https://') ? https : http;
    const req = client.get(`${REMOTE_URL}/api/health`, { timeout: 6000 }, (res) => {
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });

const waitForRemote = async (retries = 20) => {
  for (let i = 0; i < retries; i += 1) {
    const ok = await checkRemoteHealth();
    if (ok) return true;
    await new Promise((r) => setTimeout(r, 2500));
  }
  return false;
};

const buildAppMenu = () => {
  const navigateTo = (route) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.loadURL(`${REMOTE_URL}${route}`);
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
            const ok = await checkRemoteHealth();
            dialog.showMessageBox(mainWindow, {
              type: ok ? 'info' : 'warning',
              title: 'Server Status',
              message: ok
                ? `Connected to Online Pharmacy Server:\n${REMOTE_URL}`
                : `Online server is unreachable (${REMOTE_URL}). Check your internet connection.`,
            });
          },
        },
        {
          label: 'Open in Browser',
          click: () => shell.openExternal(REMOTE_URL),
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
          .card { text-align:center; padding:32px 40px; border-radius:16px; background:#1e293b; border:1px solid #334155; box-shadow:0 20px 50px rgba(0,0,0,0.4); max-width:420px; }
          .badge { display:inline-block; padding:6px 12px; border-radius:999px; background:#0d9488; color:white; font-weight:700; font-size:12px; letter-spacing:0.5px; margin-bottom:14px; }
          h1 { margin:0 0 8px; font-size:20px; }
          p { margin:0; font-size:13px; color:#94a3b8; line-height:1.5; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="badge">Rx PHARMACY ERP</div>
          <h1>Connecting to MedCare Cloud...</h1>
          <p>Syncing with online server (${REMOTE_URL}). First wake-up may take a few seconds.</p>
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
      if (!url.startsWith(REMOTE_URL)) {
        shell.openExternal(url);
        return { action: 'deny' };
      }
    }
    return { action: 'allow' };
  });

  const ready = await waitForRemote(20);
  if (!ready) {
    const choice = await dialog.showMessageBox(mainWindow, {
      type: 'error',
      title: 'Connection Error',
      message: `Could not reach online server at ${REMOTE_URL}.\nPlease check your internet connection.`,
      buttons: ['Retry', 'Exit'],
      defaultId: 0,
    });
    if (choice.response === 0) {
      await mainWindow.loadURL(REMOTE_URL);
    } else {
      app.quit();
    }
    return;
  }

  await mainWindow.loadURL(REMOTE_URL);
};

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
