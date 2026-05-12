const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('claudeAPI', {
  // 기존
  getStoredKey: () => ipcRenderer.invoke('get-stored-key'),
  setApiKey: (apiKey) => ipcRenderer.invoke('set-api-key', apiKey),
  sendMessage: (messages, apiKey) => ipcRenderer.invoke('send-message', { messages, apiKey }),
  onStreamChunk: (cb) => ipcRenderer.on('stream-chunk', (_, text) => cb(text)),
  onStreamDone: (cb) => ipcRenderer.on('stream-done', () => cb()),
  onStreamCancelled: (cb) => ipcRenderer.on('stream-cancelled', () => cb()),
  cancelStream: () => ipcRenderer.invoke('cancel-stream'),
  removeStreamListeners: () => {
    ipcRenderer.removeAllListeners('stream-chunk');
    ipcRenderer.removeAllListeners('stream-done');
    ipcRenderer.removeAllListeners('stream-cancelled');
  },
  closeWindow: () => ipcRenderer.send('close-window'),
  minimizeWindow: () => ipcRenderer.send('minimize-window'),
  resizeWindow: (height) => ipcRenderer.send('resize-window', { height }),
  moveWindowBy: (dx, dy) => ipcRenderer.send('move-window-by', { dx, dy }),

  // 대화 히스토리
  saveConversation: (title, messages) => ipcRenderer.invoke('save-conversation', { title, messages }),
  listConversations: () => ipcRenderer.invoke('list-conversations'),
  loadConversation: (id) => ipcRenderer.invoke('load-conversation', id),
  deleteConversation: (id) => ipcRenderer.invoke('delete-conversation', id),

  // 자동 시작
  getAutoStart: () => ipcRenderer.invoke('get-auto-start'),
  setAutoStart: (enabled) => ipcRenderer.invoke('set-auto-start', enabled),

  // 트레이 이벤트
  onNewConversation: (cb) => ipcRenderer.on('new-conversation', () => cb()),
});
