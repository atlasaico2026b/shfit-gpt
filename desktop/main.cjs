'use strict';

const { app, BrowserWindow, dialog, shell } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const APP_HOST = '127.0.0.1';
const APP_PORT = 41739;
const APP_ORIGIN = `http://${APP_HOST}:${APP_PORT}`;
const APP_ROOT = app.getAppPath();

function configureDataDirectory() {
  // electron-builder's portable launcher supplies this path. Keeping the
  // Chromium profile beside the portable EXE keeps IndexedDB/localStorage
  // and the app's encrypted device key together when the folder is moved.
  const portableDir = process.env.PORTABLE_EXECUTABLE_DIR;
  if (portableDir) {
    const dataDir = path.join(portableDir, 'ATLAS SHIFT Data');
    fs.mkdirSync(dataDir, { recursive: true });
    app.setPath('userData', dataDir);
  }
}

configureDataDirectory();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.pdf': 'application/pdf'
};

function resolveRequestPath(requestUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(requestUrl, APP_ORIGIN).pathname);
  } catch (_) {
    return null;
  }

  if (pathname === '/') pathname = '/index.html';
  const filePath = path.resolve(APP_ROOT, `.${pathname}`);
  const relative = path.relative(APP_ROOT, filePath);
  if (relative.startsWith('..') || path.isAbsolute(relative)) return null;

  try {
    if (fs.statSync(filePath).isDirectory()) return path.join(filePath, 'index.html');
  } catch (_) {
    return filePath;
  }
  return filePath;
}

const server = http.createServer((request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { 'Allow': 'GET, HEAD', 'Cache-Control': 'no-store' });
    response.end();
    return;
  }

  const filePath = resolveRequestPath(request.url || '/');
  if (!filePath) {
    response.writeHead(403, { 'Cache-Control': 'no-store' });
    response.end('Forbidden');
    return;
  }

  fs.stat(filePath, (error, stats) => {
    if (error || !stats.isFile()) {
      response.writeHead(404, { 'Cache-Control': 'no-store' });
      response.end('Not found');
      return;
    }

    const extension = path.extname(filePath).toLowerCase();
    const isRevalidatedFile = ['.html', '.json'].includes(extension) || path.basename(filePath) === 'sw.js';
    const cacheControl = isRevalidatedFile ? 'no-cache' : 'public, max-age=0, must-revalidate';
    const etag = 'W/"' + stats.size.toString(16) + '-' + Math.trunc(stats.mtimeMs).toString(16) + '"';
    const commonHeaders = {
      'ETag': etag,
      'Last-Modified': stats.mtime.toUTCString(),
      'Cache-Control': cacheControl,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer'
    };

    // Chromium can reuse cached static assets after a lightweight 304 response.
    // The old no-store policy forced every CSS/JS/image request to reread the file.
    if (request.headers['if-none-match'] === etag) {
      response.writeHead(304, commonHeaders);
      response.end();
      return;
    }

    response.writeHead(200, {
      ...commonHeaders,
      'Content-Type': MIME_TYPES[extension] || 'application/octet-stream',
      'Content-Length': stats.size
    });

    if (request.method === 'HEAD') {
      response.end();
      return;
    }
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!response.headersSent) response.writeHead(500);
      response.end();
    });
    stream.pipe(response);
  });
});

let mainWindow = null;
let serverStarted = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 900,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#0a0c11',
    icon: path.join(APP_ROOT, 'desktop', 'icon.ico'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      devTools: !app.isPackaged
    }
  });

  mainWindow.once('ready-to-show', () => mainWindow && mainWindow.show());
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url === APP_ORIGIN || url.startsWith(APP_ORIGIN + '/')) return;
    event.preventDefault();
    if (url.startsWith('https://') || url.startsWith('http://')) shell.openExternal(url);
  });
  mainWindow.on('closed', () => { mainWindow = null; });
  mainWindow.loadURL(`${APP_ORIGIN}/index.html`);
}

function startServer() {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(APP_PORT, APP_HOST, () => {
      serverStarted = true;
      resolve();
    });
  });
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      await startServer();
      createWindow();
    } catch (error) {
      await dialog.showMessageBox({
        type: 'error',
        title: 'ATLAS SHIFT',
        message: 'برنامه نتوانست سرویس محلی خود را راه‌اندازی کند.',
        detail: error && error.code === 'EADDRINUSE'
          ? 'درگاه محلی موردنیاز برنامه اشغال است. برنامهٔ دیگری را که از درگاه 41739 استفاده می‌کند ببندید و دوباره اجرا کنید.'
          : String(error && error.message || error)
      });
      app.quit();
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && serverStarted) createWindow();
  });
}

app.on('before-quit', () => {
  if (serverStarted) server.close();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
