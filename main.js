const { app, BrowserWindow, globalShortcut, ipcMain, screen, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const Anthropic = require('@anthropic-ai/sdk');
require('dotenv').config({ path: path.join(__dirname, '.env') });

let mainWindow;
let tray;
let client;
let currentStream = null;

function initAnthropicClient(apiKey) {
  const baseURL = process.env.ANTHROPIC_BASE_URL;
  client = new Anthropic({ apiKey, ...(baseURL && { baseURL }) });
}

// 16x16 원형 템플릿 아이콘 (macOS 다크/라이트 자동 대응)
function createTrayIcon() {
  const size = 16;
  const buf = Buffer.alloc(size * size * 4, 0);
  const cx = size / 2, cy = size / 2, r = 6;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dist = Math.sqrt((x - cx + 0.5) ** 2 + (y - cy + 0.5) ** 2);
      if (dist <= r) {
        const i = (y * size + x) * 4;
        buf[i] = 0; buf[i + 1] = 0; buf[i + 2] = 0; buf[i + 3] = 255;
      }
    }
  }
  const img = nativeImage.createFromBuffer(buf, { width: size, height: size });
  img.setTemplateImage(true);
  return img;
}

function updateTrayMenu() {
  const autoStart = app.getLoginItemSettings().openAtLogin;
  const menu = Menu.buildFromTemplate([
    {
      label: '열기 / 숨기기',
      click: () => {
        if (!mainWindow) return;
        if (mainWindow.isVisible()) {
          mainWindow.hide();
        } else {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    {
      label: '새 대화',
      click: () => {
        mainWindow?.webContents.send('new-conversation');
        mainWindow?.show();
        mainWindow?.focus();
      },
    },
    { type: 'separator' },
    {
      label: '로그인 시 자동 시작',
      type: 'checkbox',
      checked: autoStart,
      click: (item) => {
        app.setLoginItemSettings({ openAtLogin: item.checked });
      },
    },
    { type: 'separator' },
    { label: '종료', click: () => app.quit() },
  ]);
  tray.setContextMenu(menu);
}

function createTray() {
  tray = new Tray(createTrayIcon());
  tray.setTitle('⚡');
  tray.setToolTip('Claude Bot');
  tray.on('click', () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });
  updateTrayMenu();
}

const COMPACT_H = 132;
const FULL_H = 640;

function createWindow() {
  const { width } = screen.getPrimaryDisplay().workAreaSize;
  const storedKey = loadSettings().apiKey;
  const initialHeight = storedKey ? COMPACT_H : FULL_H;
  mainWindow = new BrowserWindow({
    width: 420,
    height: initialHeight,
    x: width - 440,
    y: 20,
    alwaysOnTop: true,
    frame: false,
    transparent: true,
    resizable: true,
    skipTaskbar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  // 닫기 버튼 → 숨기기 (트레이로 최소화)
  mainWindow.on('close', (e) => {
    e.preventDefault();
    mainWindow.hide();
  });
}

app.whenReady().then(() => {
  const storedKey = process.env.ANTHROPIC_API_KEY || loadSettings().apiKey;
  if (storedKey) initAnthropicClient(storedKey);

  createWindow();
  createTray();

  const shortcut = 'CommandOrControl+Shift+Space';
  globalShortcut.register(shortcut, () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  // 개발용 DevTools 단축키
  globalShortcut.register('CommandOrControl+Option+I', () => {
    mainWindow?.webContents.toggleDevTools();
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  // 트레이로 살아있으므로 여기서 종료하지 않음
});

// --- 설정 파일 저장/불러오기 ---
function getSettingsPath() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function loadSettings() {
  try {
    const raw = fs.readFileSync(getSettingsPath(), 'utf8');
    return JSON.parse(raw);
  } catch { return {}; }
}

function saveSettings(data) {
  const current = loadSettings();
  fs.writeFileSync(getSettingsPath(), JSON.stringify({ ...current, ...data }, null, 2));
}

// --- IPC: API 키 ---
ipcMain.handle('get-stored-key', () => {
  return process.env.ANTHROPIC_API_KEY || loadSettings().apiKey || null;
});

ipcMain.handle('set-api-key', (event, apiKey) => {
  try {
    initAnthropicClient(apiKey);
    saveSettings({ apiKey });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

// --- IPC: Claude 스트리밍 ---
ipcMain.handle('send-message', async (event, { messages, apiKey }) => {
  if (!client && apiKey) initAnthropicClient(apiKey);
  if (!client) return { error: 'API 키가 설정되지 않았습니다.' };

  try {
    let fullText = '';
    currentStream = await client.messages.stream({
      model: 'claude-sonnet-4-6',
      max_tokens: 8192,
      system: '당신은 도움이 되는 AI 어시스턴트입니다. 한국어로 답변해 주세요.',
      messages,
    });

    for await (const chunk of currentStream) {
      if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
        fullText += chunk.delta.text;
        event.sender.send('stream-chunk', chunk.delta.text);
      }
    }

    currentStream = null;
    event.sender.send('stream-done');
    return { ok: true, text: fullText };
  } catch (e) {
    currentStream = null;
    console.error('[send-message error]', e.name, e.message, e.status);
    if (e.message?.includes('abort') || e.name === 'AbortError') {
      event.sender.send('stream-cancelled');
      return { ok: true, cancelled: true };
    }
    return { error: e.message };
  }
});

// --- IPC: 스트리밍 중단 ---
ipcMain.handle('cancel-stream', () => {
  if (currentStream) {
    try { currentStream.abort(); } catch {}
    currentStream = null;
  }
});

// --- IPC: 창 컨트롤 ---
ipcMain.on('close-window', () => mainWindow?.hide());
ipcMain.on('minimize-window', () => mainWindow?.minimize());

// --- IPC: 대화 히스토리 ---
function getConversationsDir() {
  const dir = path.join(app.getPath('userData'), 'conversations');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

ipcMain.handle('save-conversation', (event, { title, messages }) => {
  try {
    const dir = getConversationsDir();
    const id = Date.now().toString();
    const data = { id, title, createdAt: new Date().toISOString(), messages };
    fs.writeFileSync(path.join(dir, `${id}.json`), JSON.stringify(data, null, 2));
    return { ok: true, id };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

ipcMain.handle('list-conversations', () => {
  try {
    const dir = getConversationsDir();
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.json'));
    return files
      .map(f => {
        try {
          const data = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
          return { id: data.id, title: data.title, createdAt: data.createdAt, messageCount: data.messages.length };
        } catch { return null; }
      })
      .filter(Boolean)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch { return []; }
});

ipcMain.handle('load-conversation', (event, id) => {
  try {
    const file = path.join(getConversationsDir(), `${id}.json`);
    if (!fs.existsSync(file)) return { error: 'Not found' };
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    return { error: e.message };
  }
});

ipcMain.handle('delete-conversation', (event, id) => {
  try {
    const file = path.join(getConversationsDir(), `${id}.json`);
    if (fs.existsSync(file)) fs.unlinkSync(file);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

// --- IPC: 창 크기 / 위치 ---
ipcMain.on('resize-window', (event, { height }) => {
  if (mainWindow) {
    const { width } = mainWindow.getBounds();
    mainWindow.setSize(width, height, true);
  }
});

ipcMain.on('move-window-by', (event, { dx, dy }) => {
  if (mainWindow) {
    const [x, y] = mainWindow.getPosition();
    mainWindow.setPosition(x + dx, y + dy);
  }
});

// --- IPC: 자동 시작 ---
ipcMain.handle('get-auto-start', () => app.getLoginItemSettings().openAtLogin);

ipcMain.handle('set-auto-start', (event, enabled) => {
  app.setLoginItemSettings({ openAtLogin: enabled });
  updateTrayMenu();
  return { ok: true };
});
