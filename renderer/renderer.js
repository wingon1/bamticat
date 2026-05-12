let apiKey = '';
let conversationHistory = [];
let isStreaming = false;
let chatVisible = false;
let hideTimer = null;
const HIDE_DELAY = 5 * 60 * 1000;
const COMPACT_H = 132;
const FULL_H = 640;

function setPetState(state) {
  if (window.catPet) window.catPet.setState(state);
}

const $ = (id) => document.getElementById(id);

const apiSetup = $('api-setup');
const chatContainer = $('chat-container');
const messagesEl = $('messages');
const userInput = $('user-input');
const btnSend = $('btn-send');
const historyPanel = $('history-panel');
const historyList = $('history-list');
const historyEmpty = $('history-empty');
const toastEl = $('toast');
const chatBody = $('chat-body');
const appEl = document.querySelector('.app');

// ===== 화면 전환 =====
function showChat() {
  apiSetup.style.display = 'none';
  chatContainer.style.display = 'flex';
  chatBody.classList.add('hidden');
  appEl.classList.add('compact');
  window.claudeAPI.resizeWindow(COMPACT_H);
}

function showSetup() {
  chatContainer.style.display = 'none';
  apiSetup.style.display = 'flex';
  historyPanel.classList.add('hidden');
}

// ===== 채팅 UI 토글 =====
function showChatUI() {
  if (chatVisible) { resetHideTimer(); return; }
  chatVisible = true;
  chatBody.classList.remove('hidden');
  appEl.classList.remove('compact');
  window.claudeAPI.resizeWindow(FULL_H);
  resetHideTimer();
  userInput.focus();
}

function hideChatUI() {
  if (!chatVisible || isStreaming) return;
  chatVisible = false;
  chatBody.classList.add('hidden');
  appEl.classList.add('compact');
  window.claudeAPI.resizeWindow(COMPACT_H);
  clearTimeout(hideTimer);
  hideTimer = null;
}

function resetHideTimer() {
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => hideChatUI(), HIDE_DELAY);
}

// 앱 시작 시 저장된 키 불러오기
window.claudeAPI.getStoredKey().then(storedKey => {
  if (storedKey) {
    apiKey = storedKey;
    showChat();
  } else {
    showSetup();
  }
});

// ===== API 키 =====
$('btn-save-key').addEventListener('click', async () => {
  const key = $('api-key-input').value.trim();
  if (!key) return;
  const result = await window.claudeAPI.setApiKey(key);
  if (result.ok) {
    apiKey = key;
    showChat();
  } else {
    alert('API 키 오류: ' + result.error);
  }
});

$('api-key-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('btn-save-key').click();
});

// ===== 창 컨트롤 =====
$('btn-close').addEventListener('click', () => window.claudeAPI.closeWindow());
$('btn-minimize').addEventListener('click', () => window.claudeAPI.minimizeWindow());

// ===== 하단 버튼 =====
$('btn-clear').addEventListener('click', clearChat);
$('btn-change-key').addEventListener('click', () => {
  apiKey = '';
  $('api-key-input').value = '';
  showSetup();
});

$('btn-save').addEventListener('click', saveCurrentConversation);
$('btn-history').addEventListener('click', showHistoryPanel);
$('btn-close-history').addEventListener('click', hideHistoryPanel);

// ===== 자동 시작 토글 =====
const autoStartToggle = $('auto-start-toggle');

async function initAutoStartToggle() {
  autoStartToggle.checked = await window.claudeAPI.getAutoStart();
}

autoStartToggle.addEventListener('change', async () => {
  await window.claudeAPI.setAutoStart(autoStartToggle.checked);
});

// ===== 고양이 드래그 + 클릭 =====
let dragState = null;

$('pet-area').addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  dragState = { startX: e.screenX, startY: e.screenY, hasMoved: false };
});

window.addEventListener('mousemove', (e) => {
  if (!dragState) return;
  const dx = e.screenX - dragState.startX;
  const dy = e.screenY - dragState.startY;
  if (!dragState.hasMoved && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
    dragState.hasMoved = true;
  }
  if (dragState.hasMoved) {
    window.claudeAPI.moveWindowBy(dx, dy);
    dragState.startX = e.screenX;
    dragState.startY = e.screenY;
  }
});

window.addEventListener('mouseup', (e) => {
  if (!dragState) return;
  if (!dragState.hasMoved) {
    if (chatVisible) hideChatUI();
    else showChatUI();
  }
  dragState = null;
});

window.addEventListener('blur', () => hideChatUI());

// ===== 트레이 이벤트 =====
window.claudeAPI.onNewConversation(() => { clearChat(); showChatUI(); });

// ===== 채팅 =====
userInput.addEventListener('input', () => {
  userInput.style.height = 'auto';
  userInput.style.height = Math.min(userInput.scrollHeight, 120) + 'px';
  if (chatVisible) resetHideTimer();
});

userInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    if (!isStreaming) sendMessage();
  }
  if (e.key === 'Escape' && isStreaming) {
    cancelStream();
  }
  if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !isStreaming) {
    e.preventDefault();
    undoLastMessage();
  }
});

btnSend.addEventListener('click', () => {
  if (isStreaming) {
    cancelStream();
  } else {
    sendMessage();
  }
});

function cancelStream() {
  window.claudeAPI.cancelStream();
}

function undoLastMessage() {
  if (conversationHistory.length === 0) return;
  // 마지막 assistant + user 쌍 제거
  const lastRole = conversationHistory[conversationHistory.length - 1].role;
  if (lastRole === 'assistant') conversationHistory.pop();
  if (conversationHistory.length > 0 && conversationHistory[conversationHistory.length - 1].role === 'user') {
    conversationHistory.pop();
  }
  // DOM에서 마지막 두 메시지 제거
  const msgs = messagesEl.querySelectorAll('.message');
  const toRemove = lastRole === 'assistant' ? 2 : 1;
  for (let i = 0; i < toRemove; i++) {
    if (msgs[msgs.length - 1 - i]) msgs[msgs.length - 1 - i].remove();
  }
  showToast('↩ 마지막 메시지를 되돌렸습니다');
}

function clearChat() {
  conversationHistory = [];
  messagesEl.innerHTML = '';
}

function renderMessage(role, content = '') {
  const wrapper = document.createElement('div');
  wrapper.className = `message ${role}`;

  const roleLabel = document.createElement('div');
  roleLabel.className = 'message-role';
  roleLabel.textContent = role === 'user' ? '나' : 'Claude';

  const bubble = document.createElement('div');
  bubble.className = 'message-bubble';
  bubble.textContent = content;

  wrapper.appendChild(roleLabel);
  wrapper.appendChild(bubble);
  messagesEl.appendChild(wrapper);
  messagesEl.scrollTop = messagesEl.scrollHeight;

  return bubble;
}

function renderConversation(messages) {
  messagesEl.innerHTML = '';
  for (const msg of messages) {
    renderMessage(msg.role, msg.content);
  }
}

function appendError(text) {
  const el = document.createElement('div');
  el.className = 'error-msg';
  el.textContent = text;
  messagesEl.appendChild(el);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

async function sendMessage() {
  const text = userInput.value.trim();
  if (!text || !apiKey) return;

  userInput.value = '';
  userInput.style.height = 'auto';

  renderMessage('user', text);
  conversationHistory.push({ role: 'user', content: text });

  const assistantBubble = renderMessage('assistant');
  const cursor = document.createElement('span');
  cursor.className = 'cursor';
  assistantBubble.appendChild(cursor);

  isStreaming = true;
  btnSend.textContent = '■';
  btnSend.title = '중단 (ESC)';
  setPetState('thinking');

  let responseText = '';
  let firstChunk = true;
  window.claudeAPI.removeStreamListeners();

  const resetSendBtn = () => {
    btnSend.textContent = '▶';
    btnSend.title = '';
    btnSend.disabled = false;
    isStreaming = false;
  };

  window.claudeAPI.onStreamChunk((chunk) => {
    if (firstChunk) {
      firstChunk = false;
      setPetState('running');
    }
    responseText += chunk;
    assistantBubble.textContent = responseText;
    assistantBubble.appendChild(cursor);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  });

  window.claudeAPI.onStreamDone(() => {
    cursor.remove();
    setPetState('sleeping');
    conversationHistory.push({ role: 'assistant', content: responseText });
    window.claudeAPI.removeStreamListeners();
    resetSendBtn();
    resetHideTimer();
    userInput.focus();
  });

  window.claudeAPI.onStreamCancelled(() => {
    cursor.remove();
    if (responseText) {
      // 받은 내용까지만 저장
      conversationHistory.push({ role: 'assistant', content: responseText });
      const badge = document.createElement('span');
      badge.style.cssText = 'font-size:10px;color:#888;margin-left:6px;';
      badge.textContent = '(중단됨)';
      assistantBubble.appendChild(badge);
    } else {
      assistantBubble.closest('.message')?.remove();
      conversationHistory.pop();
    }
    setPetState('sleeping');
    window.claudeAPI.removeStreamListeners();
    resetSendBtn();
    userInput.focus();
  });

  const result = await window.claudeAPI.sendMessage([...conversationHistory], apiKey);

  if (result?.error) {
    cursor.remove();
    assistantBubble.closest('.message')?.remove();
    appendError('오류: ' + result.error);
    conversationHistory.pop();
    setPetState('sleeping');
    window.claudeAPI.removeStreamListeners();
    resetSendBtn();
  }
}

// ===== 토스트 =====
let toastTimer;
function showToast(msg) {
  clearTimeout(toastTimer);
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2000);
}

// ===== 대화 저장 =====
async function saveCurrentConversation() {
  if (conversationHistory.length === 0) {
    showToast('저장할 대화가 없습니다');
    return;
  }
  const firstUserMsg = conversationHistory.find(m => m.role === 'user');
  const title = firstUserMsg
    ? firstUserMsg.content.slice(0, 40) + (firstUserMsg.content.length > 40 ? '…' : '')
    : '대화';
  const result = await window.claudeAPI.saveConversation(title, conversationHistory);
  if (result.ok) {
    showToast('저장됐습니다 ✓');
  } else {
    showToast('저장 실패: ' + result.error);
  }
}

// ===== 히스토리 패널 =====
async function showHistoryPanel() {
  historyPanel.classList.remove('hidden');
  await loadHistoryList();
  await initAutoStartToggle();
}

function hideHistoryPanel() {
  historyPanel.classList.add('hidden');
}

function formatDate(isoStr) {
  const d = new Date(isoStr);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

async function loadHistoryList() {
  const list = await window.claudeAPI.listConversations();

  // 기존 아이템만 제거 (empty 제외)
  historyList.querySelectorAll('.history-item').forEach(el => el.remove());

  if (list.length === 0) {
    historyEmpty.style.display = 'block';
    return;
  }

  historyEmpty.style.display = 'none';

  for (const conv of list) {
    const item = document.createElement('div');
    item.className = 'history-item';

    const info = document.createElement('div');
    info.className = 'history-item-info';
    info.innerHTML = `
      <div class="history-item-title">${conv.title}</div>
      <div class="history-item-meta">${formatDate(conv.createdAt)} · ${conv.messageCount}개 메시지</div>
    `;
    info.addEventListener('click', () => loadConversationById(conv.id));

    const delBtn = document.createElement('button');
    delBtn.className = 'history-item-del';
    delBtn.textContent = '×';
    delBtn.title = '삭제';
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteConversationById(conv.id, item);
    });

    item.appendChild(info);
    item.appendChild(delBtn);
    historyList.appendChild(item);
  }
}

async function loadConversationById(id) {
  const data = await window.claudeAPI.loadConversation(id);
  if (data.error) {
    showToast('불러오기 실패');
    return;
  }
  conversationHistory = data.messages;
  renderConversation(data.messages);
  hideHistoryPanel();
  showToast('대화를 불러왔습니다');
}

async function deleteConversationById(id, itemEl) {
  const result = await window.claudeAPI.deleteConversation(id);
  if (result.ok) {
    itemEl.remove();
    const remaining = historyList.querySelectorAll('.history-item').length;
    if (remaining === 0) historyEmpty.style.display = 'block';
  }
}
