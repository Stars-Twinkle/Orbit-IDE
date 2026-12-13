import './styles.css';
import { icon, hydrateIcons } from './icons.js';
import { EditorHost, monaco } from './editor.js';

if (!window.orbit && new URLSearchParams(location.search).has('mock')) {
  await import('./mock-orbit.js');
}

const api = window.orbit;

const LANGUAGES = {
  cpp: { label: 'C++', badge: 'C++', color: '#6ea8fe', runnable: true },
  c: { label: 'C', badge: 'C', color: '#7dd3fc', runnable: true },
  python: { label: 'Python', badge: 'PY', color: '#facc15', runnable: true },
  javascript: { label: 'JavaScript', badge: 'JS', color: '#f7df1e', runnable: true },
  typescript: { label: 'TypeScript', badge: 'TS', color: '#60a5fa', runnable: false },
  java: { label: 'Java', badge: 'JAVA', color: '#f87171', runnable: true },
  go: { label: 'Go', badge: 'GO', color: '#67e8f9', runnable: true },
  rust: { label: 'Rust', badge: 'RS', color: '#fb923c', runnable: true },
  json: { label: 'JSON', badge: '{}', color: '#fbbf24', runnable: false },
  markdown: { label: 'Markdown', badge: 'MD', color: '#94a3b8', runnable: false },
  html: { label: 'HTML', badge: '<>', color: '#fb7185', runnable: false },
  css: { label: 'CSS', badge: '{;}', color: '#818cf8', runnable: false },
  yaml: { label: 'YAML', badge: 'YML', color: '#a3e635', runnable: false },
  shell: { label: 'Shell', badge: 'SH', color: '#a7f3d0', runnable: false },
  text: { label: '纯文本', badge: 'TXT', color: '#94a3b8', runnable: false },
};

const EXT_LANGUAGE = {
  '.cpp': 'cpp', '.cc': 'cpp', '.cxx': 'cpp', '.c++': 'cpp', '.hpp': 'cpp', '.hh': 'cpp', '.hxx': 'cpp', '.h': 'cpp',
  '.c': 'c',
  '.py': 'python', '.pyw': 'python',
  '.js': 'javascript', '.mjs': 'javascript', '.cjs': 'javascript', '.jsx': 'javascript',
  '.ts': 'typescript', '.tsx': 'typescript', '.mts': 'typescript', '.cts': 'typescript',
  '.java': 'java', '.go': 'go', '.rs': 'rust',
  '.json': 'json', '.jsonc': 'json', '.md': 'markdown', '.markdown': 'markdown',
  '.html': 'html', '.htm': 'html', '.css': 'css', '.scss': 'css', '.less': 'css',
  '.yml': 'yaml', '.yaml': 'yaml', '.sh': 'shell', '.bash': 'shell', '.bat': 'shell', '.cmd': 'shell', '.ps1': 'shell',
};

const OI_EXTENSIONS = new Set(['.cpp', '.cc', '.cxx', '.c++', '.c', '.h', '.hpp', '.hh', '.hxx']);
const DEFAULT_EXT = {
  cpp: '.cpp', c: '.c', python: '.py', javascript: '.js', typescript: '.ts', java: '.java', go: '.go', rust: '.rs',
  json: '.json', markdown: '.md', html: '.html', css: '.css', yaml: '.yml', shell: '.sh', text: '.txt',
};
const NEW_FILE_LANGS = ['cpp', 'c', 'python', 'javascript', 'typescript', 'java', 'go', 'rust', 'json', 'markdown', 'html', 'css', 'text'];
const TOOL_LANGUAGES = [
  { id: 'cpp', kind: 'cpp', label: 'C++', hint: 'C++ 编译器' },
  { id: 'c', kind: 'c', label: 'C', hint: 'C 编译器' },
  { id: 'python', kind: 'python', label: 'Python', hint: '解释器' },
  { id: 'javascript', kind: 'node', label: 'JavaScript', hint: 'Node.js' },
  { id: 'java', kind: 'java', label: 'Java', hint: 'JDK' },
  { id: 'go', kind: 'go', label: 'Go', hint: 'Go 工具链' },
  { id: 'rust', kind: 'rust', label: 'Rust', hint: 'rustc' },
];

const state = {
  booted: false,
  appVersion: '',
  isDev: false,
  mode: 'oi',
  settings: {
    fontSize: 14,
    tabSize: 4,
    wordWrap: 'off',
    minimap: true,
    autoSave: false,
    fontLigatures: true,
    oiPanelHeight: 340,
  },
  workspace: null,
  tree: null,
  files: [],
  tabs: [],
  activePath: null,
  collapsedDirs: new Set(),
  compilers: [],
  compilerState: { scanning: false },
  selected: {},
  problems: [],
  tests: { cases: [] },
  expandedCases: new Set(),
  testResults: new Map(),
  testRunning: false,
  panel: 'tests',
  activity: 'explorer',
  ai: { running: false, sessions: [], pending: [], scopes: [], trusted: [] },
  audit: [],
  aiSnippetTab: 'curl',
  loginQueue: [],
  handledLogins: new Set(),
  currentLoginId: null,
  loginModalOpen: false,
  activeRunId: null,
  running: false,
  activeModal: null,
  launcher: null,
  modeSwitching: false,
  terminalHistory: [],
  terminalHistoryIndex: -1,
  terminalBusy: false,
  snippetTimer: null,
  testsSaveTimer: null,
  editorPushTimer: null,
  auditTimer: null,
  autoSaveTimers: new Map(),
  lastWorkspaceApplyAt: 0,
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const dom = {
  boot: $('#boot'),
  bootStatus: $('#bootStatus'),
  app: $('#app'),
  titlebar: $('#titlebar'),
  modeSwitch: $('#modeSwitch'),
  modeGlider: $('#modeGlider'),
  modeBtns: $$('.mode-btn'),
  aiPill: $('#aiPill'),
  aiPillText: $('#aiPillText'),
  aiActivityBadge: $('#aiActivityBadge'),
  winMin: $('#win-min'),
  winMax: $('#win-max'),
  winClose: $('#win-close'),
  activitybar: $('#activitybar'),
  activityBtns: $$('.activity-btn'),
  sidebar: $('#sidebar'),
  workspaceName: $('#workspaceName'),
  workspacePath: $('#workspacePath'),
  fileTree: $('#fileTree'),
  fileCount: $('#fileCount'),
  treeScroll: $('#treeScroll'),
  compilerPanel: $('#compilerPanel'),
  tabs: $('#tabs'),
  breadcrumbs: $('#breadcrumbs'),
  editorContainer: $('#editor'),
  welcome: $('#welcome'),
  bottomPanel: $('#bottomPanel'),
  panelTabs: $$('.panel-tab'),
  panelViews: $$('.panel-view'),
  outputMeta: $('#outputMeta'),
  outputPre: $('#outputPre'),
  problemsList: $('#problemsList'),
  problemsCount: $('#problemsCount'),
  testsCount: $('#testsCount'),
  testsSummary: $('#testsSummary'),
  stdinRow: $('#stdinRow'),
  stdinInput: $('#stdinInput'),
  panelResizer: $('#panelResizer'),
  sidebarResizer: $('#sidebarResizer'),
  caseList: $('#caseList'),
  runTestsBtn: $('#btn-run-tests'),
  terminalPre: $('#terminalPre'),
  terminalInput: $('#terminalInput'),
  terminalPrompt: $('#terminalPrompt'),
  aiDrawer: $('#aiDrawer'),
  aiPanel: $('#aiPanel'),
  statusMode: $('#statusMode'),
  statusCompiler: $('#statusCompiler'),
  statusCompilerName: $('#statusCompilerName'),
  statusStandardWrap: $('#statusStandardWrap'),
  statusStandard: $('#statusStandard'),
  statusStandardLabel: $('#statusStandardLabel'),
  statusProblems: $('#statusProblems'),
  statusProblemsText: $('#statusProblemsText'),
  statusCursor: $('#statusCursor'),
  statusIndent: $('#statusIndent'),
  statusLang: $('#statusLang'),
  statusBuild: $('#statusBuild'),
  statusAI: $('#statusAI'),
  statusAIText: $('#statusAIText'),
  modalRoot: $('#modalRoot'),
  toastRoot: $('#toastRoot'),
  contextMenu: $('#contextMenu'),
  runBtn: $('#btn-run'),
  stopBtn: $('#btn-stop'),
};

let editorHost = null;

/* ── 工具函数 ───────────────────────────────────── */

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function basename(filePath) {
  return String(filePath || '').split('/').pop();
}

function dirname(filePath) {
  const parts = String(filePath || '').split('/');
  parts.pop();
  return parts.join('/');
}

function extname(filePath) {
  const name = basename(filePath);
  const index = name.lastIndexOf('.');
  return index >= 0 ? name.slice(index).toLowerCase() : '';
}

function languageForPath(filePath) {
  return EXT_LANGUAGE[extname(filePath)] || 'text';
}

function languageMeta(id) {
  return LANGUAGES[id] || LANGUAGES.text;
}

function isOiAllowed(filePath) {
  return OI_EXTENSIONS.has(extname(filePath));
}

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function relativeTime(timestamp) {
  if (!timestamp) return '';
  const diff = Date.now() - timestamp;
  if (diff < 60_000) return '刚刚';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`;
  return `${Math.floor(diff / 86_400_000)} 天前`;
}

function timeText(timestamp) {
  try {
    return new Date(timestamp).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return '';
  }
}

function badgeFor(tab) {
  const meta = languageMeta(tab.language);
  return { text: meta.badge, class: tab.language };
}

function activeTab() {
  return state.tabs.find((tab) => tab.path === state.activePath) || null;
}

function findTab(path) {
  return state.tabs.find((tab) => tab.path === path) || null;
}

function iconSpan(name, className = '') {
  return `<span class="ico-wrap ${className}">${icon(name)}</span>`;
}

function toast(message, type = 'info', timeout = 3600) {
  if (!message) return;
  const icons = { success: 'check', error: 'error', warning: 'warning', info: 'info' };
  const node = document.createElement('div');
  node.className = `toast ${type}`;
  node.innerHTML = `${icon(icons[type] || 'info')}<div>${esc(message)}</div>`;
  dom.toastRoot.append(node);
  const remove = () => {
    if (!node.isConnected) return;
    node.classList.add('hide');
    setTimeout(() => node.remove(), 220);
  };
  setTimeout(remove, timeout);
  node.addEventListener('click', remove);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(String(text));
    toast('已复制到剪贴板', 'success', 1800);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = String(text);
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    try {
      document.execCommand('copy');
      toast('已复制到剪贴板', 'success', 1800);
      return true;
    } catch {
      toast('复制失败，请手动选择文本', 'error');
      return false;
    }
  }
}

function truncate(text, length = 60) {
  const value = String(text ?? '').replace(/\s+/g, ' ').trim();
  return value.length > length ? `${value.slice(0, length)}…` : value;
}

/* ── 启动 ───────────────────────────────────────── */

async function boot() {
  hydrateIcons();
  bindWindowControls();
  bindActivity();
  bindModeSwitch();
  bindTabsActions();
  bindExplorer();
  bindCompilerActions();
  bindPanel();
  bindWelcome();
  bindEditorFloats();
  bindTerminal();
  bindTests();
  bindAI();
  bindKeyboard();
  bindEvents();
  bindResizers();

  try {
    const init = await api.invoke('app:init');
    state.appVersion = init.appVersion;
    state.isDev = init.isDev;
    state.mode = init.settings.mode || 'oi';
    state.settings = { ...state.settings, ...init.settings };
    state.workspace = init.workspace;
    state.tree = init.tree;
    state.compilers = init.compilers || [];
    state.selected = init.selected || {};
    state.compilerState = init.compilerState || { scanning: false };
    state.ai = init.ai || state.ai;

    setupEditor();
    applyModeVisual(state.mode, { initial: true });
    applySettingsVisual();
    if (init.settings.trustedClients) state.settings.trustedClients = init.settings.trustedClients;
    renderWorkspaceHeader();
    renderTree();
    renderCompilers();
    renderTabs();
    renderBreadcrumbs();
    renderStatus();
    renderAI();
    updateAIChrome();
    await refreshFiles();
    await loadTests();

    if (init.initialFile) {
      await openFile(init.initialFile, { silent: true });
    } else if (state.mode === 'oi') {
      const first = firstCppFromTree();
      if (first) await openFile(first, { silent: true });
    }

    if (state.mode === 'oi') openPanel('tests', { silent: true });
    else openPanel('output', { silent: true });

    const windowState = await api.invoke('window:state').catch(() => ({}));
    updateMaxIcon(windowState.maximized);

    if (!activeTab()) renderWelcome();
    state.booted = true;
    setTimeout(() => {
      dom.boot.classList.add('hidden');
      document.body.classList.remove('booting');
    }, 420);

    for (const pending of init.ai?.pending || []) enqueueLogin(pending);
    setTimeout(() => refreshAudit(), 900);
  } catch (error) {
    console.error('[boot]', error);
    dom.bootStatus.textContent = `启动失败：${error.message || error}`;
    dom.bootStatus.style.color = '#fb7185';
  }
}

function setupEditor() {
  if (editorHost) return;
  editorHost = new EditorHost(dom.editorContainer, {
    onSave: () => saveActive(),
    onSaveAll: () => saveAll(),
    onRun: () => runActive(),
    onBuild: () => buildActive(),
    onQuickOpen: () => openQuickOpen(),
    onCommandPalette: () => openCommandPalette(),
    onChange: (model) => {
      const tab = state.tabs.find((item) => item.model === model);
      if (!tab) return;
      const dirty = model.getAlternativeVersionId() !== tab.savedVersion;
      if (tab.dirty !== dirty) {
        tab.dirty = dirty;
        renderTabs();
        updateWindowTitle();
      }
      scheduleEditorState();
      if (state.settings.autoSave && dirty) {
        clearTimeout(state.autoSaveTimers.get(tab.path));
        state.autoSaveTimers.set(
          tab.path,
          setTimeout(() => saveTab(tab, { silent: true }).catch(() => {}), 900)
        );
      }
    },
    onCursor: (position, selection) => {
      updateCursorStatus(position, selection);
      scheduleEditorState();
    },
    onSelection: () => updateCursorStatus(editorHost.getPosition(), editorHost.getSelection()),
    onFocus: () => {
      // 保持用户当前选择的侧边栏视图，不因编辑器聚焦而跳转。
    },
  });
  editorHost.setOptions(state.settings);
}

/* ── 模式 ───────────────────────────────────────── */

function applyModeVisual(mode, options = {}) {
  state.mode = mode;
  document.body.classList.toggle('mode-oi', mode === 'oi');
  document.body.classList.toggle('mode-dev', mode === 'dev');
  for (const button of dom.modeBtns) {
    const active = button.dataset.mode === mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', String(active));
  }
  editorHost?.setMode(mode);
  renderStatus();
  if (!activeTab()) renderWelcome();
  if (!options.silent) hydrateIcons();
}

async function switchMode(target) {
  if (state.modeSwitching || target === state.mode) return;
  state.modeSwitching = true;
  dom.modeBtns.forEach((button) => (button.disabled = true));
  try {
    const result = await api.invoke('mode:set', target);
    if (result?.cancelled) {
      toast('已取消模式切换', 'info', 2000);
      return;
    }
    if (state.mode !== target) {
      applyModeVisual(target);
      await afterModeChanged(target, 'user');
    }
  } catch (error) {
    toast(error.message || '切换模式失败', 'error');
  } finally {
    state.modeSwitching = false;
    dom.modeBtns.forEach((button) => (button.disabled = false));
  }
}

async function afterModeChanged(mode, source) {
  await refreshTree();
  try {
    const data = await api.invoke('compilers:list');
    state.compilers = data.compilers || state.compilers;
    state.selected = data.selected || state.selected;
    state.compilerState = data.state || state.compilerState;
  } catch {
    // 编译器状态刷新失败时保留当前选择。
  }
  renderCompilers();
  renderStatus();
  await loadTests();
  if (mode === 'oi') {
    openPanel('tests', { silent: true });
    await ensureCppTab();
    toast('已进入 OI 模式 · 仅支持 C/C++，编译器标准已自动匹配', 'info', 3800);
  } else {
    if (state.panel === 'tests') openPanel('output', { silent: true });
    toast('已进入开发模式 · 已启用多语言支持与完整工具链', 'info', 3200);
  }
  if (source === 'ai') refreshAudit();
  renderWelcome();
  renderStatus();
}

async function ensureCppTab() {
  const current = activeTab();
  if (current && (current.language === 'cpp' || current.language === 'c')) return;
  const cppTab = state.tabs.find((tab) => tab.language === 'cpp' || tab.language === 'c');
  if (cppTab) {
    await activateTab(cppTab);
    return;
  }
  const first = firstCppFromTree();
  if (first) {
    await openFile(first, { silent: true });
    return;
  }
  try {
    const result = await api.invoke('file:create', { path: 'main.cpp', kind: 'file', content: cppTemplate() });
    await refreshTree();
    await refreshFiles();
    await openFile(result.path, { silent: true });
    toast('已创建 main.cpp，开始你的 OI 之旅', 'success');
  } catch (error) {
    toast(`无法创建 C++ 文件：${error.message}`, 'error');
  }
}

function cppTemplate() {
  return `#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n\n    \n    return 0;\n}\n`;
}

/* ── 设置 / 状态栏 ──────────────────────────────── */

function applySettingsVisual() {
  editorHost?.setOptions(state.settings);
  document.documentElement.style.setProperty('--panel-height', `${state.settings.oiPanelHeight || 268}px`);
  dom.statusIndent.textContent = String(state.settings.tabSize || 4);
  renderStatus();
}

async function patchSettings(patch, { render = true } = {}) {
  try {
    const updated = await api.invoke('settings:patch', patch);
    state.settings = { ...state.settings, ...updated };
    applySettingsVisual();
    if (render) renderSettingsIfOpen();
  } catch (error) {
    toast(error.message || '设置更新失败', 'error');
  }
}

function updateCursorStatus(position, selection) {
  if (!position) return;
  const selected =
    selection && (selection.startLineNumber !== selection.endLineNumber || selection.startColumn !== selection.endColumn);
  if (selected) {
    const lines = Math.abs(selection.endLineNumber - selection.startLineNumber) + 1;
    const chars = Math.abs(selection.endColumn - selection.startColumn);
    dom.statusCursor.textContent = `行 ${position.lineNumber}，列 ${position.column} · 选中 ${lines > 1 ? `${lines} 行` : `${chars} 字符`}`;
  } else {
    dom.statusCursor.textContent = `行 ${position.lineNumber}，列 ${position.column}`;
  }
}

function updateActiveCompiler() {
  const tab = activeTab();
  const language = tab?.language || 'cpp';
  const selection = state.selected?.[language];
  const compiler = selection ? state.compilers.find((item) => item.id === selection.compilerId) : null;
  const meta = languageMeta(language);
  dom.statusLang.textContent = meta.label;

  if (!selection || !compiler) {
    dom.statusCompilerName.textContent = `${meta.label} 工具链未检测到`;
    dom.statusCompiler.classList.add('missing');
    dom.statusStandardWrap.style.display = 'none';
    return;
  }
  dom.statusCompiler.classList.remove('missing');
  const shortName = compiler.name.replace(/\s+/g, ' ');
  dom.statusCompilerName.textContent = shortName;
  dom.statusCompiler.title = `${compiler.name}\n${compiler.toolchain} · ${compiler.executable}`;

  if (compiler.standards?.length) {
    const standard = compiler.standards.find((item) => item.id === selection.standard) || compiler.standards[compiler.standards.length - 1];
    dom.statusStandardWrap.style.display = '';
    dom.statusStandardLabel.textContent = standard?.label || standard?.id || '';
    dom.statusStandard.innerHTML = '';
    for (const item of [...compiler.standards].reverse()) {
      const option = document.createElement('option');
      option.value = item.id;
      option.textContent = item.label;
      option.selected = item.id === standard?.id;
      dom.statusStandard.append(option);
    }
    dom.statusStandard.dataset.compilerId = compiler.id;
  } else {
    dom.statusStandardWrap.style.display = 'none';
  }
}

function renderStatus() {
  dom.statusMode.innerHTML = `${icon('orbit')}<b>${state.mode === 'oi' ? 'OI' : 'DEV'}</b>`;
  dom.statusMode.title = state.mode === 'oi' ? '当前：OI 模式（仅 C/C++）' : '当前：开发模式（多语言）';
  updateActiveCompiler();
  updateProblemsStatus();
  updateAIChrome();
  if (state.activePath) {
    const tab = activeTab();
    if (tab) dom.statusLang.textContent = languageMeta(tab.language).label;
  }
}

function setBuildStatus(text, className = '') {
  dom.statusBuild.textContent = text;
  dom.statusBuild.className = `status-item status-build ${className}`.trim();
}

function updateProblemsStatus() {
  const errors = state.problems.filter((item) => item.severity === 'error').length;
  const warnings = state.problems.filter((item) => item.severity === 'warning').length;
  dom.problemsCount.textContent = String(state.problems.length);
  dom.problemsCount.classList.toggle('has-errors', errors > 0);
  dom.statusProblemsText.textContent = String(errors + warnings);
  dom.statusProblems.classList.toggle('has-errors', errors > 0);
  dom.statusProblems.title = `${errors} 个错误，${warnings} 个警告`;
}

function updateWindowTitle() {
  const tab = activeTab();
  document.title = tab ? `${tab.dirty ? '●' : ''}${tab.name} — Orbit IDE` : 'Orbit IDE';
}

/* ── 工作区 / 文件树 ────────────────────────────── */

function renderWorkspaceHeader() {
  if (!state.workspace) {
    dom.workspaceName.textContent = '未打开文件夹';
    dom.workspacePath.textContent = '打开一个文件夹开始';
    return;
  }
  dom.workspaceName.textContent = state.workspace.name;
  dom.workspacePath.textContent = state.workspace.path;
  dom.workspacePath.title = state.workspace.path;
  dom.terminalPrompt.textContent = 'PS>';
  dom.terminalPrompt.title = state.workspace.path;
}

function applyWorkspacePayload(payload, { openInitial = true } = {}) {
  const now = Date.now();
  if (
    payload?.workspace &&
    state.workspace?.path === payload.workspace.path &&
    now - state.lastWorkspaceApplyAt < 700
  ) {
    return;
  }
  state.lastWorkspaceApplyAt = now;
  state.workspace = payload.workspace || null;
  state.tree = payload.tree || null;
  for (const tab of [...state.tabs]) closeTab(tab.path, { force: true, activate: false, silent: true });
  state.tabs = [];
  state.activePath = null;
  editorHost?.editor.setModel(null);
  state.collapsedDirs.clear();
  state.tests = { cases: [] };
  state.testResults.clear();
  state.expandedCases.clear();
  renderWorkspaceHeader();
  renderTree();
  renderTabs();
  renderBreadcrumbs();
  renderWelcome();
  refreshFiles();
  loadTests();
  if (openInitial) {
    if (payload.initialFile) openFile(payload.initialFile, { silent: true });
    else if (state.mode === 'oi') {
      const first = firstCppFromTree();
      if (first) openFile(first, { silent: true });
    }
  }
}

async function refreshTree() {
  if (!state.workspace) {
    state.tree = null;
    renderTree();
    return;
  }
  try {
    state.tree = await api.invoke('workspace:tree');
    renderTree();
  } catch (error) {
    console.warn('刷新文件树失败', error);
  }
}

async function refreshFiles() {
  if (!state.workspace) {
    state.files = [];
    return;
  }
  try {
    state.files = await api.invoke('workspace:files');
  } catch {
    state.files = [];
  }
}

function countFiles(node) {
  if (!node) return 0;
  let total = 0;
  for (const child of node.children || []) {
    if (child.type === 'file') total += 1;
    else total += countFiles(child);
  }
  return total;
}

function renderTree() {
  dom.fileTree.innerHTML = '';
  if (!state.tree) {
    dom.fileTree.innerHTML = `<div class="empty-state">${icon('folder')}<div>尚未打开文件夹</div></div>`;
    dom.fileCount.textContent = '0 文件';
    return;
  }
  dom.fileCount.textContent = `${countFiles(state.tree)} 文件`;
  const rows = document.createElement('div');
  renderTreeNodes(state.tree.children || [], rows, 0);
  dom.fileTree.append(rows);
  updateTreeActive();
}

function renderTreeNodes(nodes, container, depth) {
  for (const node of nodes) {
    const row = document.createElement('div');
    const isDir = node.type === 'dir';
    const collapsed = isDir && state.collapsedDirs.has(node.path);
    row.className = `tree-row${collapsed ? ' collapsed' : ''}${node.locked ? ' locked' : ''}`;
    row.dataset.path = node.path;
    row.dataset.type = node.type;
    row.style.paddingLeft = `${Math.min(depth, 10) * 13 + 2}px`;
    row.title = node.path;

    if (isDir) {
      const chevron = document.createElement('span');
      chevron.className = 'tree-chevron';
      chevron.innerHTML = icon('chevron-down');
      row.append(chevron);
      const folderIcon = document.createElement('span');
      folderIcon.className = 'tree-folder-icon';
      folderIcon.innerHTML = icon('folder');
      row.append(folderIcon);
    } else {
      const spacer = document.createElement('span');
      spacer.className = 'tree-chevron';
      row.append(spacer);
      const meta = languageMeta(node.language);
      const badge = document.createElement('span');
      badge.className = `tree-badge ${node.language}`;
      badge.textContent = meta.badge;
      row.append(badge);
    }

    const name = document.createElement('span');
    name.className = 'tree-name';
    name.textContent = node.name;
    row.append(name);

    if (node.locked) {
      const lock = document.createElement('span');
      lock.className = 'tree-lock';
      lock.innerHTML = icon('lock');
      row.append(lock);
    }

    row.addEventListener('click', () => {
      if (isDir) {
        if (state.collapsedDirs.has(node.path)) state.collapsedDirs.delete(node.path);
        else state.collapsedDirs.add(node.path);
        renderTree();
      } else if (node.locked) {
        toast('OI 模式仅支持 C/C++ 文件，切换到开发模式后可打开该文件', 'warning', 3800);
      } else {
        openFile(node.path);
      }
    });
    row.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      showTreeContextMenu(event, node);
    });
    container.append(row);

    if (isDir && !collapsed && node.children?.length) {
      renderTreeNodes(node.children, container, depth + 1);
    }
  }
}

function updateTreeActive() {
  $$('.tree-row', dom.fileTree).forEach((row) => {
    row.classList.toggle('active', row.dataset.path === state.activePath);
  });
}

function firstCppFromTree() {
  const walk = (nodes) => {
    for (const node of nodes || []) {
      if (node.type === 'file' && (node.language === 'cpp' || node.language === 'c') && !node.locked) return node.path;
      if (node.type === 'dir') {
        const hit = walk(node.children);
        if (hit) return hit;
      }
    }
    return null;
  };
  return walk(state.tree?.children);
}

function showTreeContextMenu(event, node) {
  const items = [];
  if (node.type === 'file') {
    items.push({
      label: node.locked ? '文件被 OI 模式锁定' : '打开',
      icon: 'file',
      disabled: node.locked,
      action: () => openFile(node.path),
    });
    items.push({ separator: true });
  }
  items.push({ label: '新建文件', icon: 'plus', action: () => promptNewFile(node.type === 'dir' ? node.path : dirname(node.path)) });
  if (node.type === 'dir') items.push({ label: '新建文件夹', icon: 'folder-plus', action: () => promptNewFolder(node.path) });
  items.push({ separator: true });
  items.push({ label: '重命名', icon: 'edit', action: () => promptRename(node.path) });
  items.push({ label: '删除', icon: 'trash', danger: true, action: () => promptDelete(node.path, node.type) });
  items.push({ separator: true });
  items.push({ label: '复制相对路径', icon: 'copy', action: () => copyText(node.path) });
  items.push({ label: '在资源管理器中显示', icon: 'external', action: () => api.invoke('workspace:reveal', node.path).catch(() => {}) });
  showContextMenu(event.clientX, event.clientY, items);
}

/* ── 标签页 / 编辑 ─────────────────────────────── */

async function openFile(filePath, options = {}) {
  if (!filePath) return null;
  if (state.mode === 'oi' && !isOiAllowed(filePath)) {
    toast('OI 模式仅支持 C/C++ 文件。切换到开发模式即可编辑其他语言。', 'warning', 4200);
    return null;
  }
  const normalized = filePath.replace(/\\/g, '/');
  const existing = findTab(normalized);
  if (existing) {
    await activateTab(existing);
    if (options.line) editorHost.reveal(options.line, options.column || 1);
    return existing;
  }
  try {
    const file = await api.invoke('file:read', normalized);
    if (file.locked) {
      toast('该文件在 OI 模式下不可编辑', 'warning');
      return null;
    }
    const tab = {
      path: file.path,
      name: file.name || basename(file.path),
      language: file.language || languageForPath(file.path),
      content: file.content,
      model: null,
      savedVersion: 0,
      dirty: false,
      viewState: null,
      size: file.size,
      mtime: file.mtime,
    };
    if (tab.language === 'text') tab.language = languageForPath(tab.path);
    tab.model = editorHost.createModel(tab);
    tab.savedVersion = tab.model.getAlternativeVersionId();
    state.tabs.push(tab);
    renderTabs();
    await activateTab(tab);
    if (options.line) editorHost.reveal(options.line, options.column || 1);
    return tab;
  } catch (error) {
    toast(`无法打开 ${basename(filePath)}：${error.message}`, 'error', 4500);
    return null;
  }
}

async function activateTab(tab) {
  if (!tab) return;
  const previous = activeTab();
  if (previous && previous.model) editorHost.saveViewState(previous);
  state.activePath = tab.path;
  editorHost.showTab(tab);
  renderTabs();
  renderBreadcrumbs();
  updateTreeActive();
  renderWelcome();
  updateActiveCompiler();
  updateCursorStatus(editorHost.getPosition(), editorHost.getSelection());
  setBuildStatus('就绪');
  applyProblemsToModels();
  api.invoke('workspace:setActiveFile', tab.path).catch(() => {});
  scheduleEditorState();
  updateWindowTitle();
  if (state.settings.autoSave) {
    // 自动保存由编辑变更触发，这里无需额外动作。
  }
}

function renderTabs() {
  dom.tabs.innerHTML = '';
  for (const tab of state.tabs) {
    const badge = badgeFor(tab);
    const node = document.createElement('button');
    node.className = `tab${tab.path === state.activePath ? ' active' : ''}${tab.dirty ? ' dirty' : ''}`;
    node.title = tab.path;
    node.dataset.path = tab.path;
    node.innerHTML = `<span class="tab-badge ${badge.class}">${esc(badge.text)}</span><span class="tab-name"></span><span class="tab-dirty"></span><span class="tab-close">${icon('close')}</span>`;
    $('.tab-name', node).textContent = tab.name;
    node.addEventListener('click', () => activateTab(tab));
    node.addEventListener('mousedown', (event) => {
      if (event.button === 1) {
        event.preventDefault();
        closeTab(tab.path);
      }
    });
    node.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      showTabContextMenu(event, tab);
    });
    $('.tab-close', node).addEventListener('click', (event) => {
      event.stopPropagation();
      closeTab(tab.path);
    });
    dom.tabs.append(node);
  }
  const activeNode = $('.tab.active', dom.tabs);
  activeNode?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  dom.welcome.classList.toggle('hidden', state.tabs.length > 0);
  document.body.classList.toggle('no-tabs', state.tabs.length === 0);
  updateTreeActive();
  updateWindowTitle();
}

function renderBreadcrumbs() {
  const tab = activeTab();
  dom.breadcrumbs.innerHTML = '';
  if (!tab) {
    dom.breadcrumbs.innerHTML = '<span class="crumb-muted">未打开文件</span>';
    return;
  }
  const parts = tab.path.split('/');
  parts.forEach((part, index) => {
    if (index > 0) {
      const sep = document.createElement('span');
      sep.className = 'crumb-sep';
      sep.textContent = '·';
      dom.breadcrumbs.append(sep);
    }
    const span = document.createElement('span');
    span.className = index === parts.length - 1 ? 'crumb-file' : 'crumb';
    span.textContent = part;
    dom.breadcrumbs.append(span);
  });
  const tag = document.createElement('span');
  tag.className = 'crumb-tag';
  tag.textContent = languageMeta(tab.language).label;
  dom.breadcrumbs.append(tag);
  if (state.mode === 'oi') {
    const oi = document.createElement('span');
    oi.className = 'crumb-tag';
    oi.textContent = 'OI · C/C++';
    dom.breadcrumbs.append(oi);
  }
  const spacer = document.createElement('span');
  spacer.className = 'crumb-spacer';
  dom.breadcrumbs.append(spacer);
  const hint = document.createElement('span');
  hint.className = 'crumb-hint';
  hint.textContent = state.settings.autoSave ? '自动保存' : 'Ctrl+S 保存';
  dom.breadcrumbs.append(hint);
}

const saveQueues = new Map();

async function saveTab(tab, options = {}) {
  if (!tab?.model) return false;
  const model = tab.model;
  const target = tab.path;
  const version = model.getAlternativeVersionId();
  const content = model.getValue();
  const previous = saveQueues.get(target);
  const write = (async () => {
    if (previous) await previous.catch(() => {});
    if (model.isDisposed() || tab.model !== model || tab.path !== target) return false;
    await api.invoke('file:write', { path: target, content });
    return true;
  })();
  saveQueues.set(target, write);
  try {
    if (!await write || model.isDisposed() || tab.model !== model || tab.path !== target) return false;
    tab.savedVersion = version;
    tab.content = content;
    tab.size = content.length;
    // 写盘成功后即使编辑器里又产生了新改动也算保存成功：新内容由下一个排队任务负责，
    // 调用方用 tab.dirty 判断"仍有未保存的修改"，避免把这种情况误报成保存失败。
    tab.dirty = model.getAlternativeVersionId() !== version;
    renderTabs();
    updateWindowTitle();
    if (saveQueues.get(target) !== write) return true;
    if (!options.silent) {
      if (tab.dirty) toast(`已保存 ${tab.name}，仍有新的修改未保存`, 'warning', 2200);
      else toast(`已保存 ${tab.name}`, 'success', 1600);
      setBuildStatus('已保存', 'ok');
      setTimeout(() => setBuildStatus('就绪'), 1800);
    }
    return true;
  } catch (error) {
    toast(`保存失败：${error.message}`, 'error', 4500);
    return false;
  } finally {
    if (saveQueues.get(target) === write) saveQueues.delete(target);
  }
}

async function saveActive(options = {}) {
  const tab = activeTab();
  if (!tab) return false;
  return saveTab(tab, options);
}

async function saveAll(options = {}) {
  const dirtyTabs = state.tabs.filter((tab) => tab.dirty);
  let success = true;
  for (const tab of dirtyTabs) {
    const ok = await saveTab(tab, { silent: true });
    if (!ok) success = false;
  }
  if (!options.silent) {
    const stillDirty = state.tabs.some((tab) => tab.dirty);
    if (success && stillDirty) toast('已保存，但仍有新的修改未保存', 'warning', 2200);
    else if (success) toast(dirtyTabs.length ? `已保存 ${dirtyTabs.length} 个文件` : '没有需要保存的修改', 'success', 1800);
    else toast('部分文件保存失败', 'error');
  }
  return success && !state.tabs.some((tab) => tab.dirty);
}

async function askSave(tab) {
  if (!tab?.dirty) return 'discard';
  return new Promise((resolve) => {
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      resolve(value);
    };
    const modal = showModal({
      title: '保存对文件的修改？',
      subtitle: `${tab.name} 有未保存的修改。关闭前是否保存？`,
      iconName: 'save',
      dismissible: true,
      onClose: () => finish('cancel'),
      body: `<div class="field-hint">选择「不保存」将丢失本次修改。</div>`,
      buttons: [
        { label: '取消', onClick: () => { finish('cancel'); return true; } },
        { label: '不保存', onClick: () => { finish('discard'); return true; } },
        { label: '保存', class: 'primary', onClick: async () => { const ok = await saveTab(tab); finish(ok ? 'save' : 'cancel'); return ok; } },
      ],
    });
    if (!modal) finish('cancel');
  });
}

async function closeTab(filePath, options = {}) {
  const tab = findTab(filePath);
  if (!tab) return true;
  if (!options.force && tab.dirty) {
    const choice = await askSave(tab);
    if (choice === 'cancel') return false;
    if (choice === 'save' && tab.dirty) return false; // askSave 已完成写入
  }
  const index = state.tabs.indexOf(tab);
  if (tab.model) editorHost.disposeModel(tab);
  state.tabs.splice(index, 1);
  clearTimeout(state.autoSaveTimers.get(tab.path));
  state.autoSaveTimers.delete(tab.path);
  if (state.activePath === tab.path) {
    const next = state.tabs[Math.min(index, state.tabs.length - 1)] || null;
    if (next) {
      await activateTab(next);
    } else {
      state.activePath = null;
      editorHost.editor.setModel(null);
      renderTabs();
      renderBreadcrumbs();
      renderWelcome();
      updateWindowTitle();
      renderStatus();
    }
  } else {
    renderTabs();
    updateTreeActive();
  }
  if (!options.silent) setBuildStatus('就绪');
  return true;
}

async function closeAllTabs(options = {}) {
  for (const tab of [...state.tabs]) {
    const closed = await closeTab(tab.path, { force: options.force, silent: true });
    if (!closed) return false;
  }
  return true;
}

function showTabContextMenu(event, tab) {
  showContextMenu(event.clientX, event.clientY, [
    { label: '关闭', icon: 'close', shortcut: 'Ctrl+W', action: () => closeTab(tab.path) },
    { label: '关闭其他', icon: 'close', action: () => closeOtherTabs(tab.path) },
    { label: '全部关闭', icon: 'close', action: () => closeAllTabs() },
    { separator: true },
    { label: '复制相对路径', icon: 'copy', action: () => copyText(tab.path) },
    { label: '在资源管理器中显示', icon: 'external', action: () => api.invoke('workspace:reveal', tab.path).catch(() => {}) },
  ]);
}

async function closeOtherTabs(keepPath) {
  for (const tab of [...state.tabs]) {
    if (tab.path === keepPath) continue;
    const closed = await closeTab(tab.path, { silent: true });
    if (!closed) break;
  }
}

/* ── 问题 / 标记 ───────────────────────────────── */

function setProblems(problems) {
  state.problems = Array.isArray(problems) ? problems : [];
  updateProblemsStatus();
  renderProblems();
  applyProblemsToModels();
  if (state.problems.some((item) => item.severity === 'error')) setBuildStatus('编译失败', 'err');
}

function applyProblemsToModels() {
  if (!editorHost) return;
  for (const tab of state.tabs) {
    if (tab.model) editorHost.setMarkers(tab.model, state.problems);
  }
}

function renderProblems() {
  dom.problemsList.innerHTML = '';
  if (!state.problems.length) {
    dom.problemsList.innerHTML = `<div class="empty-state">${icon('check')}<div>没有发现问题</div><div class="muted" style="margin-top:4px">编译后，错误与警告会显示在这里</div></div>`;
    return;
  }
  for (const problem of state.problems) {
    const row = document.createElement('div');
    row.className = `problem-row ${problem.severity}`;
    row.innerHTML = `${icon(problem.severity === 'error' ? 'error' : problem.severity === 'warning' ? 'warning' : 'info')}<span class="problem-msg"></span><span class="problem-loc"></span>`;
    $('.problem-msg', row).textContent = problem.message;
    $('.problem-loc', row).textContent = problem.file ? `${problem.file}:${problem.line}:${problem.column}` : '';
    row.title = problem.message;
    row.addEventListener('click', async () => {
      if (!problem.file) return;
      let target = problem.file.replace(/\\/g, '/');
      if (target.startsWith('/') && state.workspace?.path) {
        target = target.replace(state.workspace.path.replace(/\\/g, '/'), '').replace(/^\/+/, '');
      }
      if (!findTab(target) && !state.files.some((file) => file.path === target)) {
        target = basename(target);
      }
      await openFile(target, { line: problem.line, column: problem.column });
      openPanel('problems', { silent: true });
    });
    dom.problemsList.append(row);
  }
}

/* ── 编译器面板 ─────────────────────────────────── */

function renderCompilers() {
  dom.compilerPanel.innerHTML = '';
  if (state.compilerState?.scanning) {
    const banner = document.createElement('div');
    banner.className = 'scan-banner';
    banner.innerHTML = `<span class="spinner"></span><span>正在扫描系统工具链并探测 C++ 标准…</span>`;
    dom.compilerPanel.append(banner);
  }

  for (const language of TOOL_LANGUAGES) {
    const candidates = state.compilers.filter((item) => item.kind === language.kind);
    const isCpp = language.kind === 'cpp';
    if (!candidates.length && !(state.selected?.[language.id])) {
      if (isCpp) {
        const empty = document.createElement('div');
        empty.className = 'compiler-empty';
        empty.innerHTML = `未检测到 C++ 编译器<br><span style="font-size:9px">请安装 MinGW / LLVM，或手动添加</span>`;
        dom.compilerPanel.append(empty);
        const actions = document.createElement('div');
        actions.className = 'compiler-actions';
        const scanBtn = document.createElement('button');
        scanBtn.className = 'mini-btn accent';
        scanBtn.innerHTML = `${icon('refresh')} 重新扫描`;
        scanBtn.addEventListener('click', () => scanCompilers());
        const addBtn = document.createElement('button');
        addBtn.className = 'mini-btn';
        addBtn.innerHTML = `${icon('plus')} 手动添加`;
        addBtn.addEventListener('click', () => browseCompiler());
        actions.append(scanBtn, addBtn);
        dom.compilerPanel.append(actions);
      }
      continue;
    }

    const card = document.createElement('div');
    card.className = `compiler-card${state.selected?.[language.id] ? ' current' : ''}`;
    const head = document.createElement('div');
    head.className = 'cc-head';
    head.innerHTML = `<span class="cc-lang">${esc(language.label)}</span><span class="cc-status">${candidates.length} 个可用</span>`;
    card.append(head);

    const select = document.createElement('select');
    select.className = 'cc-select';
    for (const compiler of candidates) {
      const option = document.createElement('option');
      option.value = compiler.id;
      option.textContent = `${compiler.name} · ${compiler.toolchain || compiler.vendor}`;
      option.selected = state.selected?.[language.id]?.compilerId === compiler.id;
      select.append(option);
    }
    if (!candidates.length) {
      const option = document.createElement('option');
      option.textContent = '未检测到';
      option.value = '';
      select.append(option);
      select.disabled = true;
    }
    select.title = '选择该语言使用的工具链';
    select.addEventListener('change', async () => {
      try {
        const result = await api.invoke('compilers:select', { language: language.id, compilerId: select.value });
        state.selected = result.selected;
        state.compilers = result.compilers || state.compilers;
        renderCompilers();
        renderStatus();
        toast(`已为 ${language.label} 选择 ${result.compiler?.name}`, 'success', 2200);
        if (language.id === 'cpp' || language.id === 'c') {
          const compiler = state.compilers.find((item) => item.id === select.value);
          if (compiler?.standards?.length) {
            toast(`已自动匹配 ${compiler.standards.length} 个 C++ 标准`, 'info', 2600);
          }
        }
      } catch (error) {
        toast(error.message || '选择编译器失败', 'error');
      }
    });
    card.append(select);

    const selectedId = state.selected?.[language.id]?.compilerId;
    const compiler = state.compilers.find((item) => item.id === selectedId);
    if (compiler) {
      const meta = document.createElement('div');
      meta.className = 'cc-meta';
      meta.textContent = compiler.executable;
      meta.title = compiler.executable;
      card.append(meta);
    }

    if (compiler?.standards?.length) {
      const standards = document.createElement('div');
      standards.className = 'cc-standards';
      const activeStd = state.selected[language.id]?.standard;
      standards.innerHTML = `<div class="cc-std-label"><b>${compiler.standards.length} 个标准</b><span>· 由编译器实际探测</span></div>`;
      const chips = document.createElement('div');
      chips.className = 'std-chips';
      for (const standard of [...compiler.standards].reverse()) {
        const chip = document.createElement('button');
        chip.className = `std-chip${standard.id === activeStd ? ' active' : ''}`;
        chip.textContent = standard.label;
        chip.title = `${standard.label} · ${standard.flag || `-std=${standard.id}`}`;
        chip.addEventListener('click', async () => {
          try {
            state.selected = await api.invoke('compilers:standard', { compilerId: compiler.id, standard: standard.id });
            renderCompilers();
            renderStatus();
            toast(`C++ 标准已切换为 ${standard.label}`, 'success', 1800);
          } catch (error) {
            toast(error.message || '切换标准失败', 'error');
          }
        });
        chips.append(chip);
      }
      standards.append(chips);
      card.append(standards);
    }

    if (language.id === 'cpp' && compiler) {
      const auto = document.createElement('div');
      auto.className = 'cc-meta';
      auto.style.color = 'var(--dim)';
      auto.textContent = compiler.defaultStandard
        ? `编译器默认标准：${compiler.defaultStandard} · 已自动选择${state.mode === 'oi' ? ' OI 推荐标准' : '最新可用标准'}`
        : `已自动匹配全部 ${compiler.standards?.length || 0} 个标准`;
      card.append(auto);
    }

    dom.compilerPanel.append(card);
  }

  const footer = document.createElement('div');
  footer.className = 'compiler-actions';
  const scan = document.createElement('button');
  scan.className = 'mini-btn';
  scan.innerHTML = `${icon('refresh')} 扫描`;
  scan.addEventListener('click', () => scanCompilers());
  const add = document.createElement('button');
  add.className = 'mini-btn';
  add.innerHTML = `${icon('plus')} 添加`;
  add.addEventListener('click', () => browseCompiler());
  const open = document.createElement('button');
  open.className = 'mini-btn';
  open.innerHTML = `${icon('terminal')} 终端`;
  open.addEventListener('click', () => openPanel('terminal'));
  footer.append(scan, add, open);
  dom.compilerPanel.append(footer);

  const note = document.createElement('div');
  note.className = 'ai-security';
  note.style.marginTop = '12px';
  note.innerHTML = `${icon('info')}<div>Orbit 会扫描 PATH 与常见安装目录，并逐个尝试编译来确认编译器真正支持的 C/C++ 标准。切换编译器后，标准会自动匹配。</div>`;
  dom.compilerPanel.append(note);
}

async function scanCompilers() {
  if (state.compilerState?.scanning) return;
  state.compilerState = { ...state.compilerState, scanning: true };
  renderCompilers();
  toast('正在重新扫描编译器…', 'info', 2000);
  try {
    const result = await api.invoke('compilers:scan', {});
    state.compilers = result.compilers;
    state.selected = result.selected;
    state.compilerState = result.state;
    renderCompilers();
    renderStatus();
    toast(`扫描完成，检测到 ${result.compilers.length} 个工具链`, 'success');
  } catch (error) {
    toast(error.message || '扫描失败', 'error');
    state.compilerState = { ...state.compilerState, scanning: false };
    renderCompilers();
  }
}

async function browseCompiler() {
  try {
    const result = await api.invoke('compilers:browse');
    if (!result) return;
    state.compilers = result.compilers;
    state.selected = result.selected;
    renderCompilers();
    renderStatus();
    toast(`已添加 ${result.compiler.name}`, 'success');
  } catch (error) {
    toast(error.message || '添加编译器失败', 'error');
  }
}

/* ── 面板 ──────────────────────────────────────── */

function openPanel(panel, options = {}) {
  if (panel === 'tests' && state.mode !== 'oi') panel = 'output';
  state.panel = panel;
  document.body.classList.remove('panel-closed');
  for (const tab of dom.panelTabs) tab.classList.toggle('active', tab.dataset.panel === panel);
  for (const view of dom.panelViews) view.classList.toggle('active', view.dataset.panelView === panel);
  if (!options.silent) {
    if (panel === 'tests') loadTests();
    if (panel === 'problems') renderProblems();
    if (panel === 'terminal') setTimeout(() => dom.terminalInput.focus(), 50);
  }
}

function togglePanel() {
  document.body.classList.toggle('panel-closed');
  if (!document.body.classList.contains('panel-closed')) openPanel(state.panel, { silent: true });
  setTimeout(() => editorHost?.layout(), 220);
}

function closePanel() {
  document.body.classList.add('panel-closed');
  setTimeout(() => editorHost?.layout(), 220);
}

/* ── 运行 / 输出 ───────────────────────────────── */

function appendOutput(text, className = 'out-stdout') {
  if (!text) return;
  const nearBottom = dom.outputPre.scrollHeight - dom.outputPre.scrollTop - dom.outputPre.clientHeight < 70;
  const span = document.createElement('span');
  span.className = className;
  span.textContent = text;
  dom.outputPre.append(span);
  if (nearBottom) dom.outputPre.scrollTop = dom.outputPre.scrollHeight;
}

function appendOutputLine(text, className = 'out-system') {
  appendOutput(`${text}\n`, className);
}

function resetOutput(text = '就绪 · 按 F5 编译并运行当前文件', dot = 'ready') {
  dom.outputPre.innerHTML = '';
  dom.outputMeta.innerHTML = `<span class="dot ${dot}"></span><span>${esc(text)}</span>`;
}

function setOutputMeta(text, dot = 'ready') {
  dom.outputMeta.innerHTML = `<span class="dot ${dot}"></span><span>${esc(text)}</span>`;
}

function setRunning(running, runId = null) {
  state.running = running;
  state.activeRunId = runId;
  dom.runBtn.disabled = running;
  dom.stopBtn.disabled = !running;
  dom.stdinRow.classList.toggle('show', running);
  if (running) {
    setBuildStatus('运行中', 'busy');
    setOutputMeta('程序运行中 · 可在下方输入 stdin', 'running');
  } else {
    setBuildStatus('就绪');
    dom.stdinInput.value = '';
  }
}

async function runActive() {
  const tab = activeTab();
  if (!tab) {
    toast('请先打开一个可运行的文件', 'warning');
    return;
  }
  const meta = languageMeta(tab.language);
  if (!meta.runnable) {
    toast(`${meta.label} 暂不支持直接运行`, 'warning');
    return;
  }
  if (tab.dirty) {
    const ok = await saveTab(tab, { silent: true });
    if (!ok) return;
  }
  openPanel('output');
  resetOutput(`正在编译 ${tab.name}…`, 'running');
  appendOutputLine(`▸ ${tab.path}`, 'out-meta');
  appendOutputLine(`  编译并运行 · ${new Date().toLocaleTimeString('zh-CN')}`, 'out-meta');
  setRunning(true);
  try {
    const result = await api.invoke('run:start', {
      path: tab.path,
      timeoutMs: state.mode === 'oi' ? 15_000 : 60_000,
    });
    if (result?.error) {
      appendOutputLine(`启动失败：${result.error}`, 'out-error');
      setRunning(false);
      return;
    }
    if (result?.build && !result.build.success) {
      appendOutputLine('编译失败，请查看问题面板。', 'out-error');
      setBuildStatus('编译失败', 'err');
      setRunning(false);
      if (result.build.diagnostics?.length) setProblems(result.build.diagnostics);
      openPanel('problems');
      return;
    }
    if (!result?.runId) {
      setRunning(false);
    } else if (!state.activeRunId) {
      setRunning(true, result.runId);
    }
  } catch (error) {
    appendOutputLine(`运行失败：${error.message}`, 'out-error');
    setBuildStatus('运行失败', 'err');
    setRunning(false);
    toast(error.message || '运行失败', 'error');
  }
}

async function buildActive() {
  const tab = activeTab();
  if (!tab) {
    toast('请先打开文件', 'warning');
    return;
  }
  if (tab.dirty) {
    const ok = await saveTab(tab, { silent: true });
    if (!ok) return;
  }
  openPanel('output');
  resetOutput(`正在编译 ${tab.name}…`, 'running');
  setBuildStatus('编译器', 'busy');
  appendOutputLine(`▸ 编译 ${tab.path}`, 'out-meta');
  try {
    const build = await api.invoke('run:build', { path: tab.path });
    if (build.success) {
      appendOutputLine(`✓ 编译成功 · ${build.durationMs} ms`, 'out-success');
      if (build.compiler) {
        appendOutputLine(`  ${build.compiler.name}${build.standard ? ` · ${build.standard}` : ''}`, 'out-meta');
      }
      if (build.autoFallback) {
        appendOutputLine(`  ${build.autoFallback.reason}，已自动使用 ${build.autoFallback.to}`, 'out-stderr');
        toast(`已自动回退到 ${build.autoFallback.to}`, 'warning', 4000);
      }
      setBuildStatus('编译成功', 'ok');
      toast(`编译成功，用时 ${build.durationMs} ms`, 'success', 2200);
    } else {
      appendOutputLine('✗ 编译失败', 'out-error');
      setBuildStatus('编译失败', 'err');
      openPanel('problems');
      if (build.diagnostics?.length) setProblems(build.diagnostics);
    }
  } catch (error) {
    appendOutputLine(`编译失败：${error.message}`, 'out-error');
    setBuildStatus('编译失败', 'err');
    toast(error.message || '编译失败', 'error');
  }
}

async function stopRun() {
  if (!state.activeRunId) return;
  try {
    await api.invoke('run:stop', state.activeRunId);
    appendOutputLine('\n■ 已停止运行', 'out-system');
    setRunning(false);
  } catch (error) {
    toast(error.message || '停止失败', 'error');
  }
}

function sendStdin() {
  if (!state.activeRunId) return;
  const value = dom.stdinInput.value;
  api.invoke('run:input', { runId: state.activeRunId, data: `${value}\n` });
  appendOutput(`${value}\n`, 'out-stdin');
  dom.stdinInput.value = '';
}

function handleRunEvent(event) {
  if (!event) return;
  switch (event.type) {
    case 'build-output':
      appendOutput(event.text, /error:/i.test(event.text) ? 'out-stderr' : 'out-meta');
      break;
    case 'run-started': {
      setRunning(true, event.runId);
      if (event.build) {
        const compiler = event.build.compiler?.name || '';
        const standard = event.build.standard ? ` · ${event.build.standard}` : '';
        appendOutputLine(`▸ ${compiler}${standard}`, 'out-meta');
        if (event.build.commandLine) appendOutputLine(event.build.commandLine, 'out-command');
        appendOutputLine('─'.repeat(52), 'out-meta');
        if (event.build.autoFallback) {
          appendOutputLine(`! ${event.build.autoFallback.reason}，已自动使用 ${event.build.autoFallback.to}。`, 'out-stderr');
          toast(`已自动回退到 ${event.build.autoFallback.to}：${event.build.autoFallback.reason}`, 'warning', 5000);
        }
      }
      break;
    }
    case 'run-output':
      appendOutput(event.data, event.stream === 'stderr' ? 'out-stderr' : 'out-stdout');
      break;
    case 'run-exit': {
      const code = event.run.exitCode;
      if (event.run.timedOut) {
        appendOutputLine(`\n■ 运行超时（${event.run.durationMs} ms）`, 'out-error');
      } else {
        appendOutputLine(`\n■ 进程结束 · 退出码 ${code} · ${event.run.durationMs} ms`, code === 0 ? 'out-success' : 'out-error');
      }
      setOutputMeta(`运行结束 · 退出码 ${code}`, code === 0 ? 'ready' : 'error');
      setRunning(false);
      break;
    }
    case 'run-problems':
      setProblems(event.problems || []);
      break;
    case 'test-case-result':
      if (event.result) {
        state.testResults.set(event.result.id, event.result);
        renderCaseList();
      }
      break;
    default:
      break;
  }
}

/* ── 测试点 ────────────────────────────────────── */

async function loadTests() {
  if (!state.workspace) {
    state.tests = { cases: [] };
    renderTests();
    return;
  }
  try {
    const data = await api.invoke('tests:read');
    state.tests = data && Array.isArray(data.cases) ? data : { cases: [] };
    const ids = new Set(state.tests.cases.map((item) => item.id));
    for (const id of [...state.expandedCases]) if (!ids.has(id)) state.expandedCases.delete(id);
    if (!state.expandedCases.size && state.tests.cases[0]) state.expandedCases.add(state.tests.cases[0].id);
    renderTests();
  } catch (error) {
    console.warn('加载测试点失败', error);
  }
}

function renderTests() {
  dom.testsCount.textContent = String(state.tests.cases.length);
  renderCaseList();
}

function testVerdict(result, running) {
  if (!result) return running ? { className: 'run', label: 'RUN' } : { className: '', label: '' };
  return {
    passed: { className: 'ac', label: 'AC' },
    'wrong-answer': { className: 'wa', label: 'WA' },
    timeout: { className: 'tle', label: 'TLE' },
    'output-limit': { className: 're', label: 'OLE' },
    'runtime-error': { className: 're', label: 'RE' },
    'no-expected': { className: 'ok', label: 'OK' },
    running: { className: 'run', label: 'RUN' },
  }[result.status] || { className: '', label: String(result.status || '').toUpperCase() };
}

function statusLabel(status) {
  return {
    passed: '通过',
    'wrong-answer': '答案错误',
    'output-limit': '输出超限',
    'runtime-error': '运行错误',
    timeout: '超时',
    'no-expected': '运行成功',
    running: '运行中',
  }[status] || status;
}

function renderCaseList() {
  dom.caseList.innerHTML = '';
  const cases = state.tests.cases;
  const passed = cases.filter((item) => state.testResults.get(item.id)?.status === 'passed').length;
  if (dom.testsSummary) {
    dom.testsSummary.textContent = state.testRunning
      ? `${cases.length} tests · running…`
      : `${cases.length} tests · ${passed}/${cases.length} AC`;
  }
  if (!cases.length) {
    const empty = document.createElement('div');
    empty.className = 'cph-empty';
    empty.innerHTML = `${icon('flask')}<b>还没有测试点</b><span>点击下方“添加测试点”，或直接运行程序</span>`;
    dom.caseList.append(empty);
    const addRow = document.createElement('div');
    addRow.className = 'cph-add-row';
    addRow.innerHTML = `<button class="cph-add-btn">${icon('plus')} 添加测试点</button>`;
    addRow.querySelector('button').addEventListener('click', addTestCase);
    dom.caseList.append(addRow);
    return;
  }

  cases.forEach((testCase, index) => {
    const result = state.testResults.get(testCase.id);
    const verdict = testVerdict(result, state.testRunning);
    const expanded = state.expandedCases.has(testCase.id);
    const card = document.createElement('div');
    card.className = `cph-case${verdict.className ? ` ${verdict.className}` : ''}${expanded ? ' expanded' : ''}`;
    card.dataset.id = testCase.id;

    const head = document.createElement('div');
    head.className = 'cph-case-head';
    head.innerHTML = `
      <span class="cph-case-idx">#${index + 1}</span>
      ${verdict.label ? `<span class="cph-verdict">${esc(verdict.label)}</span>` : ''}
      <span class="cph-case-name"></span>
      ${result && Number.isFinite(result.timeMs) ? `<span class="cph-meta-chip">${Math.round(result.timeMs)} ms</span>` : ''}
      <div class="cph-case-actions">
        <button class="cph-icon-btn run" title="运行此测试点" ${state.testRunning ? 'disabled' : ''}>${icon('play')}</button>
        <button class="cph-icon-btn del" title="删除测试点">${icon('trash')}</button>
        <span class="cph-chevron">${icon('chevron-down')}</span>
      </div>
    `;
    head.querySelector('.cph-case-name').textContent = testCase.name;
    head.addEventListener('click', (event) => {
      if (event.target.closest('button')) return;
      if (state.expandedCases.has(testCase.id)) state.expandedCases.delete(testCase.id);
      else state.expandedCases.add(testCase.id);
      renderCaseList();
    });
    head.querySelector('.cph-icon-btn.run').addEventListener('click', (event) => {
      event.stopPropagation();
      runSingleTest(testCase.id);
    });
    head.querySelector('.cph-icon-btn.del').addEventListener('click', (event) => {
      event.stopPropagation();
      deleteTestCase(testCase.id);
    });
    card.append(head);

    if (expanded) {
      const body = document.createElement('div');
      body.className = 'cph-case-body';
      const io = document.createElement('div');
      io.className = 'cph-io-grid';
      io.innerHTML = `
        <label class="cph-io-field">
          <span class="cph-io-label">输入 <small>stdin</small></span>
          <textarea data-field="input" spellcheck="false" placeholder="程序的标准输入"></textarea>
        </label>
        <label class="cph-io-field">
          <span class="cph-io-label">期望输出 <small>answer</small></span>
          <textarea data-field="expected" spellcheck="false" placeholder="留空则只检查是否正常运行"></textarea>
        </label>
      `;
      io.querySelector('[data-field="input"]').value = testCase.input || '';
      io.querySelector('[data-field="expected"]').value = testCase.expected || '';
      for (const textarea of io.querySelectorAll('textarea')) {
        textarea.addEventListener('input', () => {
          testCase[textarea.dataset.field] = textarea.value;
          state.testResults.delete(testCase.id);
          updateCaseCardState(testCase.id);
          scheduleSaveTests();
        });
      }
      body.append(io);

      if (result) {
        const resultBlock = document.createElement('div');
        resultBlock.className = 'cph-result-block';
        const stdoutClass = result.passed ? 'pass' : 'fail';
        const stderrText = result.stderr || (result.timedOut ? '运行超时' : '');
        resultBlock.innerHTML = `
          <div class="cph-output-field">
            <span>STDOUT</span>
            <pre class="${stdoutClass}"></pre>
          </div>
          <div class="cph-output-field">
            <span>STDERR</span>
            <pre class="${stderrText ? 'fail' : ''}"></pre>
          </div>
        `;
        resultBlock.querySelectorAll('pre')[0].textContent = result.actual || result.stdout || '(空)';
        resultBlock.querySelectorAll('pre')[1].textContent = stderrText || '(空)';
        body.append(resultBlock);
      }
      card.append(body);
    }
    dom.caseList.append(card);
  });

  const addRow = document.createElement('div');
  addRow.className = 'cph-add-row';
  addRow.innerHTML = `<button class="cph-add-btn">${icon('plus')} 添加测试点</button>`;
  addRow.querySelector('button').addEventListener('click', addTestCase);
  dom.caseList.append(addRow);
}

function updateCaseCardState(id) {
  const card = [...dom.caseList.querySelectorAll('.cph-case')].find((node) => node.dataset.id === id);
  if (!card) return;
  const result = state.testResults.get(id);
  const verdict = testVerdict(result, false);
  for (const cls of ['ac', 'wa', 'tle', 're', 'ok', 'run']) card.classList.remove(cls);
  if (verdict.className) card.classList.add(verdict.className);
  const old = card.querySelector('.cph-verdict');
  if (verdict.label) {
    if (old) old.textContent = verdict.label;
    else {
      const chip = document.createElement('span');
      chip.className = 'cph-verdict';
      chip.textContent = verdict.label;
      card.querySelector('.cph-case-idx').after(chip);
    }
  } else old?.remove();
  const meta = card.querySelector('.cph-meta-chip');
  if (result && Number.isFinite(result.timeMs)) {
    if (meta) meta.textContent = `${Math.round(result.timeMs)} ms`;
  } else meta?.remove();
}

function scheduleSaveTests() {
  clearTimeout(state.testsSaveTimer);
  state.testsSaveTimer = setTimeout(async () => {
    try {
      await api.invoke('tests:write', { cases: state.tests.cases });
    } catch (error) {
      toast(`保存测试点失败：${error.message}`, 'error');
    }
  }, 500);
}

function addTestCase() {
  const number = state.tests.cases.length + 1;
  const testCase = {
    id: `case-${Date.now().toString(36)}`,
    name: `测试点 ${number}`,
    input: '',
    expected: '',
    enabled: true,
  };
  state.tests.cases.push(testCase);
  state.expandedCases.add(testCase.id);
  state.testResults.delete(testCase.id);
  renderTests();
  scheduleSaveTests();
  setTimeout(() => {
    const textarea = dom.caseList.querySelector(`.cph-case[data-id="${testCase.id}"] textarea`);
    textarea?.focus();
  }, 30);
}

async function deleteTestCase(id) {
  const testCase = state.tests.cases.find((item) => item.id === id);
  if (!testCase) return;
  const confirmed = await confirmDialog({
    title: '删除测试点',
    message: `确定删除「${testCase.name}」吗？`,
    confirmLabel: '删除',
    danger: true,
  });
  if (!confirmed) return;
  state.tests.cases = state.tests.cases.filter((item) => item.id !== id);
  state.testResults.delete(id);
  state.expandedCases.delete(id);
  renderTests();
  scheduleSaveTests();
}

async function clearTestCases() {
  if (!state.tests.cases.length) return;
  const confirmed = await confirmDialog({
    title: '清空测试点',
    message: `确定删除全部 ${state.tests.cases.length} 个测试点吗？`,
    confirmLabel: '全部删除',
    danger: true,
  });
  if (!confirmed) return;
  state.tests.cases = [];
  state.testResults.clear();
  state.expandedCases.clear();
  renderTests();
  scheduleSaveTests();
}

async function resolveTestTarget() {
  const tab = activeTab();
  let target = tab && (tab.language === 'cpp' || tab.language === 'c') ? tab : null;
  if (!target) {
    const first = firstCppFromTree();
    if (first) target = await openFile(first, { silent: true });
  }
  if (!target) {
    toast('OI 模式需要先打开 C/C++ 文件', 'warning');
    return null;
  }
  if (state.mode === 'oi' && target.language !== 'cpp' && target.language !== 'c') {
    toast('OI 模式仅支持 C/C++ 评测', 'warning');
    return null;
  }
  if (target.dirty) {
    const ok = await saveTab(target, { silent: true });
    if (!ok) return null;
  }
  return target;
}

async function executeTestCases(cases, label = '测试') {
  if (state.testRunning) return;
  const list = (cases || []).filter((item) => item.enabled !== false);
  if (!list.length) {
    toast('请先添加至少一个测试点', 'warning');
    return;
  }
  const target = await resolveTestTarget();
  if (!target) return;
  const single = list.length === 1;
  state.testRunning = true;
  if (!single) state.testResults.clear();
  dom.runTestsBtn.disabled = true;
  dom.runTestsBtn.innerHTML = `<span class="cph-running-spinner"></span> Running…`;
  renderCaseList();
  setBuildStatus('评测中', 'busy');
  openPanel('tests', { silent: true });
  try {
    const result = await api.invoke('tests:run', {
      path: target.path,
      cases: list,
      timeoutMs: 5000,
    });
    if (result?.build?.success === false) {
      appendOutputLine('测试编译失败，请查看问题面板。', 'out-error');
      if (result.build.diagnostics?.length) setProblems(result.build.diagnostics);
      openPanel('problems');
      toast('编译失败，无法评测', 'error');
    }
    applyTestResults(result, { merge: single });
    if (single && result?.results?.[0]) {
      const one = result.results[0];
      toast(`${one.name}：${statusLabel(one.status)}`, one.passed ? 'success' : 'error', 2600);
    } else if (result?.allPassed) {
      toast(`${label}全部通过 · ${result.passed}/${result.total}`, 'success');
      appendOutputLine(`全部测试通过：${result.passed}/${result.total}`, 'out-success');
    } else if (result) {
      appendOutputLine(`${label}完成：通过 ${result.passed}/${result.total}`, 'out-error');
    }
  } catch (error) {
    toast(error.message || '评测失败', 'error');
    appendOutputLine(`评测失败：${error.message}`, 'out-error');
  } finally {
    state.testRunning = false;
    dom.runTestsBtn.disabled = false;
    dom.runTestsBtn.innerHTML = `${icon('play')} Run All`;
    setBuildStatus('就绪');
    renderCaseList();
  }
}

async function runTests() {
  await executeTestCases(state.tests.cases, '测试');
}

async function runSingleTest(id) {
  const testCase = state.tests.cases.find((item) => item.id === id);
  if (!testCase) return;
  state.expandedCases.add(id);
  await executeTestCases([testCase], `#${state.tests.cases.indexOf(testCase) + 1} `);
}

function applyTestResults(result, options = {}) {
  if (!result?.results) return;
  if (!options.merge) state.testResults.clear();
  for (const item of result.results) state.testResults.set(item.id, item);
  renderCaseList();
  if (result.build?.diagnostics) setProblems(result.build.diagnostics);
}

/* ── 终端 ──────────────────────────────────────── */

function appendTerminal(text, className = '') {
  const span = document.createElement('span');
  if (className) span.className = className;
  span.textContent = text;
  dom.terminalPre.append(span);
  dom.terminalPre.scrollTop = dom.terminalPre.scrollHeight;
}

async function executeTerminal(command) {
  if (state.terminalBusy || !command.trim()) return;
  appendTerminal(`\nPS ${state.workspace?.path || ''}> ${command}\n`, 'out-command');
  state.terminalHistory.push(command);
  state.terminalHistoryIndex = state.terminalHistory.length;
  if (command.trim() === 'clear' || command.trim() === 'cls') {
    dom.terminalPre.innerHTML = '';
    return;
  }
  state.terminalBusy = true;
  try {
    const result = await api.invoke('terminal:exec', { command });
    if (result.stdout) appendTerminal(result.stdout, 'out-stdout');
    if (result.stderr) appendTerminal(result.stderr, 'out-stderr');
    if (result.timedOut) appendTerminal(`\n[命令超时，已终止]\n`, 'out-error');
    else if (result.exitCode !== 0) appendTerminal(`\n[退出码 ${result.exitCode} · ${result.durationMs} ms]\n`, 'out-meta');
  } catch (error) {
    appendTerminal(`\n[执行失败] ${error.message}\n`, 'out-error');
  } finally {
    state.terminalBusy = false;
  }
}

/* ── AI ────────────────────────────────────────── */

function updateAIChrome() {
  const running = state.ai?.running;
  const sessions = state.ai?.sessions?.length || 0;
  const pending = state.ai?.pending?.length || 0;
  dom.aiPill.classList.toggle('online', Boolean(running && sessions));
  dom.aiPill.classList.toggle('pending', pending > 0);
  dom.aiPillText.textContent = pending ? `${pending} 个待审批` : sessions ? `${sessions} 个 AI 在线` : running ? 'AI 待接入' : 'AI 服务未启动';
  dom.statusAI.classList.toggle('online', Boolean(running && sessions));
  dom.statusAI.classList.toggle('pending', pending > 0);
  dom.statusAIText.textContent = pending ? '等待审批' : sessions ? `${sessions} AI 在线` : 'AI 待接入';
  if (pending > 0) {
    dom.aiActivityBadge.textContent = String(pending);
    dom.aiActivityBadge.classList.add('show');
  } else {
    dom.aiActivityBadge.classList.remove('show');
  }
}

function renderAI() {
  const info = state.ai || {};
  const previousScroll = dom.aiPanel.scrollTop;
  const endpoint = info.endpoint || 'http://127.0.0.1:37821';
  const sessions = info.sessions || [];
  const pending = info.pending || [];
  const scopes = info.scopes || [];
  const scopeLabel = (id) => scopes.find((item) => item.id === id)?.label || id;
  const trusted =
    (Array.isArray(info.trusted) && info.trusted.length ? info.trusted : state.settings.trustedClients) || [];
  const audit = state.audit || [];

  const hero = `
    <div class="ai-hero">
      <div class="ai-hero-head">
        <div class="ai-orb">${icon('sparkles')}</div>
        <div class="ai-hero-title">
          <b>${info.running ? '本地控制服务运行中' : '本地控制服务未启动'}</b>
          <span>仅监听 127.0.0.1 · Bearer 令牌 · 24 小时有效</span>
        </div>
      </div>
      <div class="endpoint-box">
        <span title="${esc(endpoint)}">${esc(endpoint)}</span>
        <button class="icon-btn" data-ai-action="copy-endpoint" title="复制地址">${icon('copy')}</button>
      </div>
      <div class="ai-stats">
        <div class="ai-stat"><b>${sessions.length}</b><span>在线客户端</span></div>
        <div class="ai-stat"><b>${pending.length}</b><span>待审批请求</span></div>
        <div class="ai-stat"><b>${trusted.length}</b><span>受信任</span></div>
      </div>
    </div>
  `;

  const pendingHtml = pending.length
    ? `<div class="ai-section">
        <div class="ai-section-title">${icon('key')} 等待你的批准 <span class="spacer"></span><span style="color:var(--warn)">${pending.length}</span></div>
        ${pending
          .map(
            (request) => `
          <div class="pending-card">
            ${icon('user')}
            <div style="flex:1;min-width:0">
              <b>${esc(request.clientName)}</b>
              <small>${esc(request.remoteAddress || 'localhost')} · ${relativeTime(request.createdAt)}</small>
              <small style="display:block;color:var(--dim);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(request.source || request.userAgent || '本地进程')}</small>
            </div>
            <button class="mini-btn accent" data-ai-action="review" data-id="${esc(request.requestId)}">审阅</button>
          </div>`
          )
          .join('')}
      </div>`
    : '';

  const sessionsHtml = sessions.length
    ? `<div class="ai-section">
        <div class="ai-section-title">${icon('link')} 已连接 <span class="spacer"></span><span>${sessions.length}</span></div>
        ${sessions
          .map(
            (session) => `
          <div class="client-card">
            <div class="client-name"><span class="client-dot"></span>${esc(session.clientName)}</div>
            <div class="client-meta">${relativeTime(session.createdAt)}连接 · ${new Date(session.expiresAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })} 过期</div>
            <div class="scope-chips">${(session.scopes || []).map((scope) => `<span class="scope-chip">${esc(scope)}</span>`).join('')}</div>
            <button class="revoke-btn" data-ai-action="revoke" data-id="${esc(session.id)}">撤销访问</button>
          </div>`
          )
          .join('')}
      </div>`
    : '';

  const trustedHtml = trusted.length
    ? `<div class="ai-section">
        <div class="ai-section-title">${icon('shield')} 受信任客户端 <span class="spacer"></span><span>${trusted.length}</span></div>
        ${trusted
          .map(
            (client) => `
          <div class="client-card">
            <div class="client-name" style="color:var(--text-soft)">${esc(client.clientName)}</div>
            <div class="client-meta">已记住 · ${relativeTime(client.approvedAt)}授权</div>
            <button class="revoke-btn" data-ai-action="revoke-trusted" data-id="${esc(client.id)}">移除信任</button>
          </div>`
          )
          .join('')}
      </div>`
    : '';

  const curl = `curl -X POST ${endpoint}/v1/login \\
  -H "Content-Type: application/json" \\
  -d '{"clientName":"My Agent","scopes":["read","write","editor","run"]}'`;
  const python = `import requests, time

BASE = "${endpoint}"
r = requests.post(f"{BASE}/v1/login", json={
    "clientName": "My Agent",
    "scopes": ["read", "write", "editor", "run"],
})
req = r.json()
print("请在 Orbit IDE 中批准:", req["requestId"])

while req["status"] == "pending":
    time.sleep(1.5)
    req = requests.get(f"{BASE}{req['poll']}").json()

token = req["token"]
requests.get(f"{BASE}/v1/state", headers={
    "Authorization": f"Bearer {token}"
}).json()`;
  const snippet = state.aiSnippetTab === 'python' ? python : curl;

  const auditHtml = audit.length
    ? audit
        .slice(0, 8)
        .map(
          (item) => `
      <div class="audit-item">
        <span class="audit-time">${timeText(item.at)}</span>
        <span class="audit-text"><b>${esc(item.clientName || '系统')}</b> · ${esc(item.summary || item.path || item.kind || '')}</span>
        <span class="audit-status${item.status && item.status >= 400 ? ' err' : ''}"></span>
      </div>`
        )
        .join('')
    : `<div class="empty-state" style="padding:14px 4px">暂无 AI 操作记录</div>`;

  dom.aiPanel.innerHTML = `
    ${hero}
    ${pendingHtml}
    ${sessionsHtml}
    ${trustedHtml}
    <div class="ai-section">
      <div class="ai-section-title">${icon('terminal')} 连接方式 <span class="spacer"></span><button class="link-btn" data-ai-action="open-docs">API 文档</button></div>
      <div class="code-tabs">
        <button class="code-tab ${state.aiSnippetTab === 'curl' ? 'active' : ''}" data-ai-action="tab" data-tab="curl">cURL</button>
        <button class="code-tab ${state.aiSnippetTab === 'python' ? 'active' : ''}" data-ai-action="tab" data-tab="python">Python</button>
      </div>
      <div class="code-block">
        <button class="copy-code" data-ai-action="copy-code" title="复制">${icon('copy')}</button>
        <pre></pre>
      </div>
      <div class="field-hint" style="margin-top:7px">发送登录请求后，IDE 内会弹出审批窗口。批准后即可调用全部操作。</div>
    </div>
    <div class="ai-section">
      <div class="ai-section-title">${icon('clock')} 近期活动 <span class="spacer"></span><button class="link-btn" data-ai-action="refresh-audit">刷新</button></div>
      ${auditHtml}
    </div>
    <div class="ai-security">${icon('shield')}<div>AI 服务只绑定本机回环地址。每个客户端首次连接都需要你在 IDE 内确认；令牌与信任关系可随时撤销。</div></div>
  `;
  const code = $('.code-block pre', dom.aiPanel);
  if (code) code.textContent = snippet;
  hydrateIcons(dom.aiPanel);
  dom.aiPanel.scrollTop = previousScroll;
}

async function refreshAudit() {
  try {
    const data = await api.invoke('ai:audit');
    state.audit = data.audit || [];
    if (data.trusted) state.settings.trustedClients = data.trusted;
    if (document.body.classList.contains('ai-open')) renderAI();
  } catch {
    // 忽略审计刷新错误。
  }
}

function scheduleAuditRefresh() {
  clearTimeout(state.auditTimer);
  state.auditTimer = setTimeout(refreshAudit, 450);
}

function openAIDrawer() {
  document.body.classList.add('ai-open');
  updateActivity();
  renderAI();
  refreshAudit();
  setTimeout(() => editorHost?.layout(), 320);
}

function closeAIDrawer() {
  document.body.classList.remove('ai-open');
  updateActivity();
  setTimeout(() => editorHost?.layout(), 320);
}

function toggleAIDrawer() {
  if (document.body.classList.contains('ai-open')) closeAIDrawer();
  else openAIDrawer();
}

function enqueueLogin(request) {
  if (!request?.requestId) return;
  if (state.handledLogins.has(request.requestId)) return;
  if (state.currentLoginId === request.requestId) return;
  if (state.loginQueue.some((item) => item.requestId === request.requestId)) return;
  state.loginQueue.push(request);
  updateAIChrome();
  maybeShowLogin();
}

function maybeShowLogin() {
  if (state.loginModalOpen || state.activeModal) return;
  const request = state.loginQueue.shift();
  if (!request) return;
  showLoginModal(request);
}

function showLoginModal(request) {
  if (!request) return;
  state.loginModalOpen = true;
  state.currentLoginId = request.requestId;
  state.loginQueue = state.loginQueue.filter((item) => item.requestId !== request.requestId);
  let resolved = false;
  const scopeLabels = state.ai.scopes || [];
  const scopeLabel = (id) => scopeLabels.find((item) => item.id === id)?.label || id;
  const scopeIcons = {
    read: 'file', write: 'edit', editor: 'code', run: 'play', terminal: 'terminal', mode: 'orbit', compilers: 'cpu', settings: 'settings', ui: 'panel',
  };
  const content = document.createElement('div');
  content.innerHTML = `
    <div class="login-client">
      <div class="login-client-head">
        <div class="login-client-avatar">${icon('sparkles')}</div>
        <div style="flex:1;min-width:0">
          <b>${esc(request.clientName)}</b>
          <small>${esc(request.remoteAddress || '127.0.0.1')} · ${relativeTime(request.createdAt)}发起</small>
          <small style="color:var(--dim);word-break:break-all">来源：${esc(request.source || request.userAgent || request.origin || '本地进程')}</small>
        </div>
        <span class="result-pill" style="background:rgba(251,191,36,.1);color:var(--warn)">待审批</span>
      </div>
      ${request.clientId ? `<div class="login-scopes-label" style="margin-top:8px">clientId：<span style="color:var(--text-soft);font-family:var(--mono)">${esc(request.clientId)}</span></div>` : ''}
      <div class="login-scopes">
        <div class="login-scopes-label">请求的权限</div>
        <div class="scope-grid">
          ${(request.scopes || [])
            .map(
              (scope) => `<div class="scope-line">${icon(scopeIcons[scope] || 'check')}<span>${esc(scopeLabel(scope))}</span></div>`
            )
            .join('')}
        </div>
      </div>
    </div>
    <label class="check-row" ${request.clientId ? '' : 'title="客户端未提供 clientId，无法记住"'}><input type="checkbox" id="rememberClient" ${request.clientId ? '' : 'disabled'} /> 记住此客户端，下次自动批准相同权限${request.clientId ? '' : '（需要 clientId）'}</label>
    <div class="login-warning" style="margin-top:12px">${icon('warning')}<div>批准后，该客户端仅能在上方列出的权限范围内操作：读写文件、修改编辑器、运行代码，或执行终端命令。请确认你信任此客户端。</div></div>
  `;
  const modal = showModal({
    title: 'AI 客户端请求接入',
    subtitle: '请明确选择“允许接入”或“拒绝”。点击窗口外部不会关闭或拒绝此请求。',
    iconName: 'key',
    className: 'login-modal',
    content,
    dismissible: false,
    onClose: () => {
      state.loginModalOpen = false;
      state.currentLoginId = null;
      state.handledLogins.add(request.requestId);
      if (!resolved) {
        api.invoke('ai:respond', { requestId: request.requestId, approved: false, remember: false }).catch(() => {});
      }
      setTimeout(maybeShowLogin, 300);
    },
    buttons: [
      {
        label: '拒绝',
        onClick: async () => {
          resolved = true;
          await api.invoke('ai:respond', { requestId: request.requestId, approved: false, remember: false }).catch(() => {});
          toast('已拒绝 AI 登录请求', 'info');
          return true;
        },
      },
      {
        label: '允许接入',
        class: 'primary',
        onClick: async () => {
          const remember = Boolean($('#rememberClient', content)?.checked);
          resolved = true;
          const result = await api.invoke('ai:respond', { requestId: request.requestId, approved: true, remember });
          if (!result?.ok) {
            resolved = false;
            toast(result?.message || '批准失败', 'error');
            return false;
          }
          toast('已批准 AI 接入', 'success');
          state.ai = await api.invoke('ai:status');
          renderAI();
          updateAIChrome();
          openAIDrawer();
          return true;
        },
      },
    ],
  });
  if (!modal) {
    state.loginModalOpen = false;
    state.currentLoginId = null;
    state.handledLogins.add(request.requestId);
    maybeShowLogin();
  }
}

function handleAIAction(event) {
  const target = event.target.closest('[data-ai-action]');
  if (!target) return;
  const action = target.dataset.aiAction;
  if (action === 'copy-endpoint') copyText(state.ai.endpoint || '');
  else if (action === 'copy-code') {
    const code = $('.code-block pre', dom.aiPanel)?.textContent || '';
    copyText(code);
  } else if (action === 'tab') {
    state.aiSnippetTab = target.dataset.tab;
    renderAI();
  } else if (action === 'open-docs') {
    api.invoke('ai:openDocs').catch(() => {});
  } else if (action === 'refresh-audit') {
    refreshAudit();
  } else if (action === 'review') {
    const request = (state.ai.pending || []).find((item) => item.requestId === target.dataset.id);
    if (request) showLoginModal(request);
  } else if (action === 'revoke') {
    revokeSession(target.dataset.id);
  } else if (action === 'revoke-trusted') {
    revokeTrusted(target.dataset.id);
  }
}

async function revokeSession(id) {
  try {
    await api.invoke('ai:revoke', id);
    state.ai = await api.invoke('ai:status');
    renderAI();
    updateAIChrome();
    refreshAudit();
    toast('已撤销该 AI 会话', 'success');
  } catch (error) {
    toast(error.message || '撤销失败', 'error');
  }
}

async function revokeTrusted(id) {
  try {
    await api.invoke('ai:revokeTrusted', id);
    state.settings.trustedClients = (state.settings.trustedClients || []).filter((item) => item.id !== id);
    state.ai = await api.invoke('ai:status');
    renderAI();
    updateAIChrome();
    toast('已移除受信任客户端', 'success');
  } catch (error) {
    toast(error.message || '操作失败', 'error');
  }
}

/* ── 欢迎页 ─────────────────────────────────────── */

function renderWelcome() {
  if (activeTab()) {
    dom.welcome.classList.add('hidden');
    return;
  }
  dom.welcome.classList.remove('hidden');
  const mode = state.mode;
  const compiler = state.selected?.cpp
    ? state.compilers.find((item) => item.id === state.selected.cpp.compilerId)
    : null;
  const standard = compiler?.standards?.find((item) => item.id === state.selected.cpp?.standard);
  const workspaceName = state.workspace?.name || '未打开工作区';
  const endpoint = state.ai?.endpoint || '127.0.0.1';
  dom.welcome.innerHTML = `
    <div class="welcome-inner">
      <div class="welcome-copy">
        <div class="welcome-eyebrow">ORBIT IDE · ${mode === 'oi' ? 'OI COMPETITION' : 'DEVELOPMENT'}</div>
        <h1>让想法<br /><em>进入轨道</em></h1>
        <p class="welcome-lede">
          ${mode === 'oi'
            ? '专注竞赛的 C++ 工作台。编译器标准自动匹配，样例一键评测，让你只关心算法本身。'
            : '一个安静而强大的多语言开发环境。AI 可以通过本地接口接入，在你的许可下直接参与创作。'}
        </p>
        <div class="welcome-actions">
          <button class="btn primary" data-welcome="new-file">${icon('plus')} 新建文件</button>
          <button class="btn" data-welcome="open-folder">${icon('folder-open')} 打开文件夹</button>
          <button class="btn ghost" data-welcome="switch-mode">${icon(mode === 'oi' ? 'code' : 'orbit')} 切换到${mode === 'oi' ? '开始' : 'OI'}模式</button>
        </div>
        <div class="welcome-shortcuts">
          <div class="ws-key"><kbd>F5</kbd> 编译并运行</div>
          <div class="ws-key"><kbd>Ctrl</kbd><kbd>Shift</kbd><kbd>P</kbd> 命令面板</div>
          <div class="ws-key"><kbd>Ctrl</kbd><kbd>P</kbd> 快速打开</div>
          <div class="ws-key"><kbd>Ctrl</kbd><kbd>\`</kbd> 底部面板</div>
          <div class="ws-key"><kbd>Ctrl</kbd><kbd>S</kbd> 保存文件</div>
          <div class="ws-key"><kbd>Ctrl</kbd><kbd>Shift</kbd><kbd>B</kbd> 仅编译</div>
        </div>
      </div>
      <div class="welcome-visual">
        <div class="visual-badge"><span class="dot"></span> ${mode === 'oi' ? 'OI 模式已就绪' : '开发模式已就绪'}</div>
        <div class="orbit-graphic">
          <div class="orbit-ring"></div>
          <div class="orbit-ring r2"></div>
          <div class="orbit-ring r3"></div>
          <div class="orbit-core">${icon('orbit')}</div>
          <div class="orbit-node n1"></div>
          <div class="orbit-node n2"></div>
          <div class="orbit-node n3"></div>
        </div>
        <div class="graph-card g1">
          <div class="line"><b>${mode === 'oi' ? (compiler ? esc(compiler.name) : '等待编译器') : '多语言工具链'}</b></div>
          <div class="line">${mode === 'oi' ? `${esc(standard?.label || '自动匹配')} · C++` : `${state.compilers.length} 个可用工具链`}</div>
        </div>
        <div class="graph-card g2">
          <div class="line"><b>AI LINK</b> · 本地接口</div>
          <div class="line">${esc(endpoint.replace(/^https?:\/\//, ''))}</div>
        </div>
        <div class="welcome-side-label">${esc(workspaceName)} · ORBIT WORKSPACE</div>
      </div>
    </div>
  `;
  hydrateIcons(dom.welcome);
}

function bindWelcome() {
  dom.welcome.addEventListener('click', (event) => {
    const target = event.target.closest('[data-welcome]');
    if (!target) return;
    const action = target.dataset.welcome;
    if (action === 'new-file') promptNewFile();
    else if (action === 'open-folder') chooseWorkspace();
    else if (action === 'switch-mode') switchMode(state.mode === 'oi' ? 'dev' : 'oi');
  });
}

/* ── 新建 / 重命名 / 删除 ─────────────────────── */

function promptNewFile(rootPath = '') {
  const languages = state.mode === 'oi' ? ['cpp', 'c'] : NEW_FILE_LANGS;
  let language = 'cpp';
  const dir = rootPath && rootPath.endsWith('/') ? rootPath.slice(0, -1) : rootPath;
  const defaultPath = dir ? `${dir}/main.cpp` : 'main.cpp';
  const content = document.createElement('div');
  content.innerHTML = `
    <div class="field">
      <label>文件路径</label>
      <input type="text" id="newFilePath" value="${esc(defaultPath)}" spellcheck="false" />
      <div class="field-hint">相对于工作区根目录，例如 <code>src/main.cpp</code></div>
    </div>
    <div class="field">
      <label>语言</label>
      <select id="newFileLanguage">${languages
        .map((id) => `<option value="${id}" ${id === language ? 'selected' : ''}>${esc(languageMeta(id).label)}（${DEFAULT_EXT[id]}）</option>`)
        .join('')}</select>
      <div class="field-error" id="newFileError"></div>
    </div>
  `;
  const input = $('#newFilePath', content);
  const select = $('#newFileLanguage', content);
  const error = $('#newFileError', content);
  select.addEventListener('change', () => {
    language = select.value;
    const current = input.value;
    const currentExt = extname(current);
    const known = Object.values(DEFAULT_EXT);
    if (!currentExt || known.includes(currentExt)) {
      input.value = current.replace(/\.[^.\/]*$/, '') + DEFAULT_EXT[language];
    }
  });
  let submitting = false;
  const submit = async () => {
    if (submitting) return false;
    const raw = input.value.trim();
    if (!raw) {
      error.textContent = '请输入文件路径';
      return false;
    }
    let target = raw.replace(/\\/g, '/');
    if (!extname(target)) target += DEFAULT_EXT[language];
    submitting = true;
    try {
      const result = await api.invoke('file:create', {
        path: target,
        kind: 'file',
        content: newFileContentForLanguage(language, target),
      });
      await refreshTree();
      await refreshFiles();
      await openFile(result.path);
      toast(`已创建 ${result.path}`, 'success');
      closeModal();
      return true;
    } catch (err) {
      error.textContent = err.message || '创建失败';
      submitting = false;
      return false;
    }
  };
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      submit();
    }
  });
  showModal({
    title: '新建文件',
    subtitle: state.mode === 'oi' ? 'OI 模式仅允许创建 C/C++ 系列文件。' : '选择语言后会自动补全扩展名。',
    iconName: 'plus',
    content,
    dismissible: true,
    buttons: [
      { label: '取消', onClick: () => true },
      { label: '创建文件', class: 'primary', onClick: submit },
    ],
  });
  setTimeout(() => {
    input.focus();
    const dot = input.value.lastIndexOf('.');
    input.setSelectionRange(0, dot > 0 ? dot : input.value.length);
  }, 40);
}

function newFileContentForLanguage(language, targetPath = '') {
  if (language === 'cpp') return cppTemplate();
  if (language === 'c') return '#include <stdio.h>\n\nint main(void) {\n    \n    return 0;\n}\n';
  if (language === 'python') return 'def solve() -> None:\n    pass\n\n\nif __name__ == "__main__":\n    solve()\n';
  if (language === 'javascript') return 'function solve() {\n  \n}\n\nsolve();\n';
  if (language === 'typescript') return 'function solve(): void {\n  \n}\n\nsolve();\n';
  if (language === 'java') {
    const raw = basename(targetPath).replace(/\.java$/i, '');
    const className = /^[A-Za-z_$][\w$]*$/.test(raw) ? raw : 'Main';
    return `public class ${className} {\n    public static void main(String[] args) {\n        \n    }\n}\n`;
  }
  if (language === 'go') return 'package main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println("Hello, Orbit")\n}\n';
  if (language === 'rust') return 'fn main() {\n    println!("Hello, Orbit");\n}\n';
  if (language === 'markdown') return '# 新文档\n\n在这里开始书写。\n';
  if (language === 'html') return '<!doctype html>\n<html lang="zh-CN">\n<head>\n  <meta charset="UTF-8" />\n  <title>Orbit</title>\n</head>\n<body>\n  \n</body>\n</html>\n';
  if (language === 'json') return '{\n  \n}\n';
  return '';
}

function promptNewFolder(rootPath = '') {
  const content = document.createElement('div');
  const base = rootPath ? `${rootPath.replace(/\/$/, '')}/` : '';
  content.innerHTML = `
    <div class="field">
      <label>文件夹路径</label>
      <input type="text" id="newFolderPath" value="${esc(base)}" spellcheck="false" placeholder="例如 src/components" />
      <div class="field-hint">路径相对于工作区根目录，可创建多级目录。</div>
      <div class="field-error" id="newFolderError"></div>
    </div>
  `;
  const input = $('#newFolderPath', content);
  const error = $('#newFolderError', content);
  let submitting = false;
  const submit = async () => {
    if (submitting) return false;
    const target = input.value.trim().replace(/\\/g, '/').replace(/\/+$/, '');
    if (!target) {
      error.textContent = '请输入文件夹路径';
      return false;
    }
    submitting = true;
    try {
      await api.invoke('file:mkdir', target);
      await refreshTree();
      toast(`已创建文件夹 ${target}`, 'success');
      closeModal();
      return true;
    } catch (err) {
      error.textContent = err.message || '创建失败';
      submitting = false;
      return false;
    }
  };
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      submit();
    }
  });
  showModal({
    title: '新建文件夹',
    subtitle: '整理你的项目结构。',
    iconName: 'folder-plus',
    content,
    dismissible: true,
    buttons: [
      { label: '取消', onClick: () => true },
      { label: '创建文件夹', class: 'primary', onClick: submit },
    ],
  });
  setTimeout(() => input.focus(), 40);
}

function promptRename(filePath) {
  const content = document.createElement('div');
  content.innerHTML = `
    <div class="field">
      <label>新路径</label>
      <input type="text" id="renamePath" value="${esc(filePath)}" spellcheck="false" />
      <div class="field-error" id="renameError"></div>
    </div>
  `;
  const input = $('#renamePath', content);
  const error = $('#renameError', content);
  const submit = async () => {
    const target = input.value.trim().replace(/\\/g, '/');
    if (!target) {
      error.textContent = '路径不能为空';
      return false;
    }
    const tab = findTab(filePath);
    if (tab?.dirty) {
      const ok = await saveTab(tab, { silent: true });
      if (!ok) return false;
    }
    try {
      await api.invoke('file:rename', { from: filePath, to: target });
      await refreshTree();
      await refreshFiles();
      toast(`已重命名为 ${target}`, 'success');
      closeModal();
      return true;
    } catch (err) {
      error.textContent = err.message || '重命名失败';
      return false;
    }
  };
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      submit();
    }
  });
  showModal({
    title: '重命名',
    subtitle: '文件或文件夹会立即移动到新路径。',
    iconName: 'edit',
    content,
    dismissible: true,
    buttons: [
      { label: '取消', onClick: () => true },
      { label: '重命名', class: 'primary', onClick: submit },
    ],
  });
  setTimeout(() => {
    input.focus();
    input.setSelectionRange(0, input.value.lastIndexOf('.') > 0 ? input.value.lastIndexOf('.') : input.value.length);
  }, 40);
}

async function promptDelete(filePath, type = 'file') {
  const confirmed = await confirmDialog({
    title: `删除${type === 'dir' ? '文件夹' : '文件'}`,
    message: `确定要删除「${filePath}」吗？${type === 'dir' ? '其中的所有内容都会移入回收站。' : '文件会移入回收站。'}`,
    confirmLabel: '删除',
    danger: true,
  });
  if (!confirmed) return;
  try {
    await api.invoke('file:delete', filePath);
    await refreshTree();
    await refreshFiles();
    toast('已删除', 'success');
  } catch (error) {
    toast(error.message || '删除失败', 'error');
  }
}

/* ── 工作区 / 文件树 ────────────────────────────── */

async function chooseWorkspace() {
  if (state.tabs.some((tab) => tab.dirty)) {
    const confirmed = await confirmDialog({
      title: '切换工作区',
      message: '当前有未保存的文件。切换前会先保存这些文件。',
      confirmLabel: '保存并继续',
    });
    if (!confirmed) return;
    const ok = await saveAll({ silent: true });
    if (!ok) return;
  }
  try {
    const payload = await api.invoke('workspace:choose');
    if (!payload) return;
    applyWorkspacePayload(payload);
    toast('工作区已切换', 'success');
    setTimeout(() => editorHost?.layout(), 100);
  } catch (error) {
    toast(error.message || '打开文件夹失败', 'error');
  }
}

/* ── 设置 / 帮助 ──────────────────────────────── */

function showSettings() {
  const s = state.settings;
  const content = document.createElement('div');
  content.className = 'settings-grid';
  content.innerHTML = `
    <div class="settings-section">
      <div class="settings-section-title">编辑器</div>
      <div class="setting-row">
        <div class="setting-label"><b>字体大小</b><span>代码编辑器的字号</span></div>
        <div class="setting-control"><input type="number" class="num-input" id="setFontSize" min="10" max="32" value="${s.fontSize}" /></div>
      </div>
      <div class="setting-row">
        <div class="setting-label"><b>缩进宽度</b><span>Tab 对应的空格数</span></div>
        <div class="setting-control">
          <div class="seg-control" id="setTabSize">
            ${[2, 4, 8].map((n) => `<button data-value="${n}" class="${Number(s.tabSize) === n ? 'active' : ''}">${n}</button>`).join('')}
          </div>
        </div>
      </div>
      <div class="setting-row">
        <div class="setting-label"><b>自动换行</b><span>长行在编辑器宽度处折行</span></div>
        <div class="setting-control">
          <div class="seg-control" id="setWordWrap">
            ${[['off', '关闭'], ['on', '开始']].map(([v, label]) => `<button data-value="${v}" class="${s.wordWrap === v ? 'active' : ''}">${label}</button>`).join('')}
          </div>
        </div>
      </div>
      <div class="setting-row">
        <div class="setting-label"><b>缩略图</b><span>右侧代码小地图</span></div>
        <div class="setting-control"><button class="switch ${s.minimap ? 'on' : ''}" id="setMinimap" aria-label="切换缩略图"></button></div>
      </div>
      <div class="setting-row">
        <div class="setting-label"><b>字体连字</b><span>启用 Cascadia / JetBrains Mono 连字</span></div>
        <div class="setting-control"><button class="switch ${s.fontLigatures ? 'on' : ''}" id="setLigatures" aria-label="切换字体连字"></button></div>
      </div>
    </div>
    <div class="settings-section">
      <div class="settings-section-title">保存与运行</div>
      <div class="setting-row">
        <div class="setting-label"><b>自动保存</b><span>停止输入约 0.9 秒后自动写盘</span></div>
        <div class="setting-control"><button class="switch ${s.autoSave ? 'on' : ''}" id="setAutoSave" aria-label="切换自动保存"></button></div>
      </div>
      <div class="setting-row">
        <div class="setting-label"><b>AI 控制服务</b><span>仅监听本机回环地址</span></div>
        <div class="setting-control"><span class="muted" style="font-family:var(--mono);font-size:9.5px">${esc(state.ai.endpoint || '未启动')}</span></div>
      </div>
    </div>
    <div class="settings-section">
      <div class="settings-section-title">关于</div>
      <div class="setting-row">
        <div class="setting-label"><b>Orbit IDE ${esc(state.appVersion)}</b><span>${state.isDev ? '开发构建' : '正式构建'} · Electron ${esc(window.orbit.versions.electron)}</span></div>
        <div class="setting-control"><button class="mini-btn" id="openUserData">打开数据目录</button></div>
      </div>
      <div class="setting-row">
        <div class="setting-label"><b>编译器自动匹配</b><span>${state.compilers.length} 个工具链已探测</span></div>
        <div class="setting-control"><button class="mini-btn" id="rescanFromSettings">${icon('refresh')} 重新扫描</button></div>
      </div>
    </div>
  `;
  showModal({
    title: '设置',
    subtitle: '调整编码体验与运行环境。',
    iconName: 'settings',
    className: 'wide',
    content,
    dismissible: true,
    buttons: [{ label: '完成', class: 'primary', onClick: () => true }],
  });
  hydrateIcons(content);

  $('#setFontSize', content).addEventListener('change', (event) => patchSettings({ fontSize: Number(event.target.value) }));
  $('#setTabSize', content).addEventListener('click', (event) => {
    const button = event.target.closest('button[data-value]');
    if (!button) return;
    $$('#setTabSize button', content).forEach((item) => item.classList.toggle('active', item === button));
    patchSettings({ tabSize: Number(button.dataset.value) });
  });
  $('#setWordWrap', content).addEventListener('click', (event) => {
    const button = event.target.closest('button[data-value]');
    if (!button) return;
    $$('#setWordWrap button', content).forEach((item) => item.classList.toggle('active', item === button));
    patchSettings({ wordWrap: button.dataset.value });
  });
  const toggle = async (id, key) => {
    const current = Boolean(state.settings[key]);
    const next = !current;
    $(id, content).classList.toggle('on', next);
    await patchSettings({ [key]: next });
  };
  $('#setMinimap', content).addEventListener('click', () => toggle('#setMinimap', 'minimap'));
  $('#setLigatures', content).addEventListener('click', () => toggle('#setLigatures', 'fontLigatures'));
  $('#setAutoSave', content).addEventListener('click', () => toggle('#setAutoSave', 'autoSave'));
  $('#openUserData', content).addEventListener('click', () => api.invoke('app:openUserData').catch(() => {}));
  $('#rescanFromSettings', content).addEventListener('click', () => {
    closeModal();
    scanCompilers();
  });
}

function renderSettingsIfOpen() {
  if (!state.activeModal) return;
  // 设置项即时更新，不重建弹窗，避免输入焦点丢失。
}

function showHelp() {
  const content = document.createElement('div');
  content.innerHTML = `
    <div class="shortcut-grid">
      ${[
        ['保存', 'Ctrl+S'], ['全部保存', 'Ctrl+Shift+S'], ['新建文件', 'Ctrl+N'],
        ['打开文件夹', 'Ctrl+O'], ['快速打开', 'Ctrl+P'], ['命令面板', 'Ctrl+Shift+P'],
        ['编译', 'Ctrl+Shift+B'], ['运行', 'F5'], ['停止运行', 'Shift+F5'],
        ['底部面板', 'Ctrl+`'], ['关闭标签', 'Ctrl+W'], ['切换侧边栏', 'Ctrl+B'],
      ]
        .map(([label, key]) => `<div class="shortcut-row"><span>${label}</span><kbd>${key}</kbd></div>`)
        .join('')}
    </div>
    <div class="modal-note">Orbit IDE 将本地 AI 控制接口限制在 127.0.0.1，并要求在 IDE 内批准每个新客户端。API 文档与所有操作列表可通过 AI 面板打开。</div>
    <div style="display:flex; gap:8px; margin-top:12px">
      <button class="btn" id="helpApiDocs">${icon('external')} 打开 AI API 文档</button>
      <button class="btn ghost" id="helpSettings">${icon('settings')} 打开设置</button>
    </div>
  `;
  showModal({
    title: '快捷键与帮助',
    subtitle: `Orbit IDE ${state.appVersion} · 双模式 AI 原生编辑器`,
    iconName: 'help',
    className: 'wide',
    content,
    dismissible: true,
    buttons: [{ label: '知道了', class: 'primary', onClick: () => true }],
  });
  hydrateIcons(content);
  $('#helpApiDocs', content).addEventListener('click', () => {
    closeModal();
    api.invoke('ai:openDocs').catch(() => {});
  });
  $('#helpSettings', content).addEventListener('click', () => {
    closeModal();
    showSettings();
  });
}

/* ── 弹窗 ──────────────────────────────────────── */

function showModal({ title, subtitle, iconName = 'orbit', content, buttons = [], width = '', className = '', dismissible = true, onClose = null }) {
  closeModal({ silent: true });
  const root = dom.modalRoot;
  root.innerHTML = '';
  const modal = document.createElement('div');
  modal.className = `modal ${className} ${width === 'wide' ? 'wide' : ''}`.trim();
  const head = document.createElement('div');
  head.className = 'modal-head';
  head.innerHTML = `<div class="modal-icon">${icon(iconName)}</div><div class="modal-head-copy"><h3>${esc(title)}</h3>${subtitle ? `<p class="modal-sub">${esc(subtitle)}</p>` : ''}</div>`;
  if (dismissible) {
    const closeButton = document.createElement('button');
    closeButton.className = 'modal-close';
    closeButton.innerHTML = icon('close');
    closeButton.title = '关闭';
    closeButton.addEventListener('click', () => closeModal());
    head.append(closeButton);
  }
  modal.append(head);
  if (content) {
    const body = document.createElement('div');
    body.className = 'modal-body';
    if (content instanceof Node) body.append(content);
    else body.innerHTML = content;
    modal.append(body);
  }
  const foot = document.createElement('div');
  foot.className = 'modal-foot';
  const close = (result) => {
    if (state.activeModal?.modal !== modal) return;
    const callback = state.activeModal.onClose;
    state.activeModal = null;
    root.classList.remove('open');
    root.innerHTML = '';
    callback?.(result);
  };
  for (const button of buttons) {
    const btn = document.createElement('button');
    btn.className = `btn ${button.class || ''}`.trim();
    btn.textContent = button.label;
    btn.addEventListener('click', async () => {
      if (btn.disabled) return;
      const original = btn.textContent;
      btn.disabled = true;
      try {
        const outcome = button.onClick ? await button.onClick(close) : true;
        if (outcome !== false) close();
      } catch (error) {
        toast(error.message || '操作失败', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = original;
      }
    });
    foot.append(btn);
  }
  modal.append(foot);
  root.append(modal);
  root.classList.add('open');
  state.activeModal = {
    modal,
    onClose,
    dismissible,
  };
  root.onclick = (event) => {
    if (event.target === root && dismissible) closeModal();
  };
  const firstButton = buttons.findIndex((button) => button.class === 'primary');
  setTimeout(() => {
    const focusTarget =
      $('input:not([type="checkbox"])', modal) ||
      $('textarea', modal) ||
      $('.modal-foot .btn.primary', modal) ||
      $('.modal-foot .btn', modal);
    focusTarget?.focus();
  }, 30);
  return { modal, close };
}

function closeModal(options = {}) {
  if (!state.activeModal) return;
  const { modal, onClose } = state.activeModal;
  state.activeModal = null;
  dom.modalRoot.classList.remove('open');
  dom.modalRoot.innerHTML = '';
  dom.modalRoot.onclick = null;
  if (!options.silent) onClose?.();
  setTimeout(maybeShowLogin, 260);
}

function confirmDialog({ title, message, confirmLabel = '确定', danger = false }) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      resolve(value);
    };
    showModal({
      title,
      subtitle: message,
      iconName: danger ? 'warning' : 'info',
      dismissible: true,
      onClose: () => finish(false),
      body: `<div class="field-hint">此操作会立即生效。</div>`,
      buttons: [
        { label: '取消', onClick: () => { finish(false); return true; } },
        { label: confirmLabel, class: danger ? 'danger' : 'primary', onClick: () => { finish(true); return true; } },
      ],
    });
  });
}

async function confirmCloseApp() {
  const dirty = state.tabs.filter((tab) => tab.dirty);
  if (!dirty.length) return true;
  return new Promise((resolve) => {
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      resolve(value);
    };
    const modal = showModal({
      title: '退出 Orbit IDE？',
      subtitle: `${dirty.length} 个文件有未保存的修改。`,
      iconName: 'warning',
      dismissible: true,
      onClose: () => finish(false),
      body: `<div class="field-hint">${dirty.map((tab) => esc(tab.name)).join('、')}</div>`,
      buttons: [
        { label: '取消', onClick: () => { finish(false); return true; } },
        { label: '不保存退出', onClick: () => { finish(true); return true; } },
        {
          label: '全部保存并退出',
          class: 'primary',
          onClick: async () => {
            const ok = await saveAll({ silent: true });
            finish(ok);
            return ok;
          },
        },
      ],
    });
    if (!modal) finish(false);
  });
}

/* ── 命令面板 / 快速打开 ──────────────────────── */

function commandItems() {
  const tab = activeTab();
  const items = [
    { id: 'mode', label: state.mode === 'oi' ? '切换到开发模式' : '切换到 OI 模式', detail: state.mode === 'oi' ? '多语言' : 'C/C++', icon: 'orbit', shortcut: '', action: () => switchMode(state.mode === 'oi' ? 'dev' : 'oi') },
    { id: 'new-file', label: '新建文件', icon: 'plus', shortcut: 'Ctrl+N', action: () => promptNewFile(tab ? dirname(tab.path) : '') },
    { id: 'new-folder', label: '新建文件夹', icon: 'folder-plus', action: () => promptNewFolder(tab ? dirname(tab.path) : '') },
    { id: 'open-folder', label: '打开文件夹…', icon: 'folder-open', shortcut: 'Ctrl+O', action: () => chooseWorkspace() },
    { id: 'save', label: '保存文件', icon: 'save', shortcut: 'Ctrl+S', action: () => saveActive() },
    { id: 'save-all', label: '全部保存', icon: 'save', shortcut: 'Ctrl+Shift+S', action: () => saveAll() },
    { id: 'close-tab', label: '关闭当前标签页', icon: 'close', shortcut: 'Ctrl+W', action: () => tab && closeTab(tab.path) },
    { id: 'build', label: '编译当前文件', icon: 'hammer', shortcut: 'Ctrl+Shift+B', action: () => buildActive() },
    { id: 'run', label: '运行当前文件', icon: 'play', shortcut: 'F5', action: () => runActive() },
    { id: 'stop', label: '停止运行', icon: 'stop', shortcut: 'Shift+F5', action: () => stopRun() },
    { id: 'tests', label: '打开 OI 测试点', icon: 'flask', action: () => { if (state.mode === 'dev') switchMode('oi'); else openPanel('tests'); } },
    { id: 'panel', label: '切换底部面板', icon: 'panel', shortcut: 'Ctrl+`', action: () => togglePanel() },
    { id: 'scan', label: '重新扫描编译器', icon: 'refresh', action: () => { setActivity('compilers'); scanCompilers(); } },
    { id: 'add-compiler', label: '手动添加编译器…', icon: 'plus', action: () => { setActivity('compilers'); browseCompiler(); } },
    { id: 'ai', label: '打开 AI 接入面板', icon: 'sparkles', action: () => openAIDrawer() },
    { id: 'settings', label: '打开设置', icon: 'settings', action: () => showSettings() },
    { id: 'help', label: '快捷键与帮助', icon: 'help', action: () => showHelp() },
    { id: 'docs', label: '查看 AI API 文档', icon: 'external', action: () => api.invoke('ai:openDocs').catch(() => {}) },
    { id: 'format', label: '格式化当前文档', icon: 'wand', action: () => formatActive() },
    { id: 'copy-path', label: '复制当前文件路径', icon: 'copy', action: () => tab && copyText(tab.path) },
    { id: 'sidebar', label: '切换侧边栏', icon: 'panel', shortcut: 'Ctrl+B', action: () => toggleSidebar() },
  ];
  if (tab) {
    items.splice(7, 0, { id: 'reveal', label: '在资源管理器中显示当前文件', icon: 'external', action: () => api.invoke('workspace:reveal', tab.path).catch(() => {}) });
  }
  return items;
}

function openCommandPalette() {
  openLauncher({
    placeholder: '输入命令名称…',
    hint: 'Ctrl+Shift+P',
    items: commandItems(),
    empty: '没有匹配的命令',
  });
}

async function openQuickOpen() {
  await refreshFiles();
  const items = state.files.map((file) => ({
    id: `file:${file.path}`,
    label: file.name,
    detail: file.path,
    icon: 'file',
    action: () => openFile(file.path),
  }));
  openLauncher({
    placeholder: '按文件名搜索…',
    hint: 'Ctrl+P',
    items,
    empty: '没有匹配的文件',
  });
}

function openLauncher({ placeholder, hint, items, empty }) {
  closeLauncher();
  const overlay = document.createElement('div');
  overlay.className = 'command-overlay';
  overlay.innerHTML = `
    <div class="command-panel">
      <div class="command-input-row">
        ${icon('search')}
        <input id="commandInput" placeholder="${esc(placeholder)}" spellcheck="false" autocomplete="off" />
        <span class="command-hint">${esc(hint)}</span>
      </div>
      <div class="command-list" id="commandList"></div>
    </div>
  `;
  document.body.append(overlay);
  const input = $('#commandInput', overlay);
  const list = $('#commandList', overlay);
  const launcher = { overlay, items, filtered: items, active: 0, input, list };
  state.launcher = launcher;
  const render = () => {
    const query = input.value.trim().toLowerCase();
    launcher.filtered = query
      ? items
          .map((item) => ({ item, score: fuzzyScore(query, `${item.label} ${item.detail || ''}`.toLowerCase()) }))
          .filter((entry) => entry.score > 0)
          .sort((a, b) => b.score - a.score)
          .map((entry) => entry.item)
          .slice(0, 60)
      : items.slice(0, 60);
    if (launcher.active >= launcher.filtered.length) launcher.active = 0;
    list.innerHTML = '';
    if (!launcher.filtered.length) {
      list.innerHTML = `<div class="command-empty">${esc(empty)}</div>`;
      return;
    }
    launcher.filtered.forEach((item, index) => {
      const row = document.createElement('div');
      row.className = `command-item${index === launcher.active ? ' active' : ''}`;
      row.innerHTML = `${icon(item.icon || 'arrow-right')}<span class="command-label"></span>${item.detail ? '<span class="command-detail"></span>' : ''}${item.shortcut ? `<span class="command-hint">${esc(item.shortcut)}</span>` : ''}`;
      $('.command-label', row).textContent = item.label;
      if (item.detail) $('.command-detail', row).textContent = item.detail;
      row.addEventListener('mousemove', () => {
        launcher.active = index;
        $$('.command-item', list).forEach((node, i) => node.classList.toggle('active', i === index));
      });
      row.addEventListener('click', () => executeLauncherItem(item));
      list.append(row);
    });
  };
  input.addEventListener('input', render);
  overlay.addEventListener('mousedown', (event) => {
    if (event.target === overlay) closeLauncher();
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      launcher.active = Math.min(launcher.filtered.length - 1, launcher.active + 1);
      render();
      $('.command-item.active', list)?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      launcher.active = Math.max(0, launcher.active - 1);
      render();
      $('.command-item.active', list)?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const item = launcher.filtered[launcher.active];
      if (item) executeLauncherItem(item);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeLauncher();
    }
  });
  render();
  setTimeout(() => input.focus(), 20);
}

function executeLauncherItem(item) {
  closeLauncher();
  setTimeout(() => {
    try {
      item.action?.();
    } catch (error) {
      toast(error.message || '执行失败', 'error');
    }
  }, 20);
}

function closeLauncher() {
  state.launcher?.overlay?.remove();
  state.launcher = null;
}

function fuzzyScore(query, text) {
  if (!query) return 1;
  if (text.includes(query)) return 1000 - text.indexOf(query);
  let score = 0;
  let index = 0;
  for (const char of query) {
    const found = text.indexOf(char, index);
    if (found === -1) return 0;
    score += found === index ? 3 : 1;
    index = found + 1;
  }
  return score;
}

async function formatActive() {
  if (!activeTab()) {
    toast('没有打开的文件', 'warning');
    return;
  }
  const result = await editorHost.format();
  if (result.formatted && result.changed) {
    toast('文档已格式化', 'success', 2000);
  } else if (result.formatted) {
    toast('文档已经是规范格式', 'info', 2000);
  } else {
    toast(`${languageMeta(activeTab().language).label} 暂无内置格式化器`, 'warning', 3000);
  }
}

/* ── 右键菜单 ──────────────────────────────────── */

function showContextMenu(x, y, items) {
  hideContextMenu();
  const menu = dom.contextMenu;
  menu.innerHTML = '';
  for (const item of items) {
    if (item.separator) {
      const sep = document.createElement('div');
      sep.className = 'ctx-sep';
      menu.append(sep);
      continue;
    }
    const button = document.createElement('button');
    button.className = `ctx-item${item.danger ? ' danger' : ''}`;
    button.innerHTML = `${icon(item.icon || 'arrow-right')}<span></span>${item.shortcut ? `<span class="ctx-shortcut">${esc(item.shortcut)}</span>` : ''}`;
    $('span', button).textContent = item.label;
    button.disabled = Boolean(item.disabled);
    if (item.disabled) button.style.opacity = '0.4';
    button.addEventListener('click', () => {
      hideContextMenu();
      item.action?.();
    });
    menu.append(button);
  }
  menu.style.left = `${Math.min(x, window.innerWidth - 200)}px`;
  menu.style.top = `${Math.min(y, window.innerHeight - menu.offsetHeight - 10)}px`;
  menu.classList.add('open');
}

function hideContextMenu() {
  dom.contextMenu.classList.remove('open');
}

/* ── 活动栏 / 侧边栏 ───────────────────────────── */

function setActivity(view, options = {}) {
  state.activity = view;
  if (view === 'explorer' || view === 'compilers') {
    document.body.classList.remove('sidebar-collapsed');
    $$('.side-view').forEach((node) => node.classList.toggle('active', node.dataset.view === view));
  }
  updateActivity();
  if (!options.silent) {
    if (view === 'compilers') renderCompilers();
    if (view === 'explorer') renderTree();
  }
}

function updateActivity() {
  const aiOpen = document.body.classList.contains('ai-open');
  $$('.activity-btn', dom.activitybar).forEach((button) => {
    const isView = button.dataset.activity === state.activity;
    const isAi = button.dataset.activity === 'ai';
    button.classList.toggle('active', aiOpen ? isAi : isView && !button.dataset.activity.match(/ai|docs|settings/));
  });
}

function bindActivity() {
  dom.activitybar.addEventListener('click', (event) => {
    const button = event.target.closest('.activity-btn');
    if (!button) return;
    const activity = button.dataset.activity;
    if (activity === 'explorer' || activity === 'compilers') {
      if (state.activity === activity && !document.body.classList.contains('sidebar-collapsed') && !document.body.classList.contains('ai-open')) {
        document.body.classList.add('sidebar-collapsed');
        setTimeout(() => editorHost?.layout(), 260);
        updateActivity();
        return;
      }
      setActivity(activity);
      setTimeout(() => editorHost?.layout(), 260);
    } else if (activity === 'ai') {
      toggleAIDrawer();
    } else if (activity === 'settings') {
      showSettings();
    } else if (activity === 'docs') {
      showHelp();
    }
  });
}

function toggleSidebar() {
  document.body.classList.toggle('sidebar-collapsed');
  setTimeout(() => editorHost?.layout(), 260);
}

/* ── 绑定 ──────────────────────────────────────── */

function bindWindowControls() {
  dom.winMin.addEventListener('click', () => api.invoke('window:minimize'));
  dom.winMax.addEventListener('click', async () => {
    const maximized = await api.invoke('window:toggleMaximize');
    updateMaxIcon(maximized);
    setTimeout(() => editorHost?.layout(), 250);
  });
  dom.winClose.addEventListener('click', () => api.invoke('window:close'));
  dom.titlebar.addEventListener('dblclick', (event) => {
    if (event.target.closest('button, .mode-switch, .ai-pill, .brand')) return;
    api.invoke('window:toggleMaximize').then((maximized) => updateMaxIcon(maximized));
  });
}

function updateMaxIcon(maximized) {
  const button = dom.winMax;
  button.innerHTML = icon(maximized ? 'restore' : 'maximize');
  button.title = maximized ? '还原' : '最大化';
}

function bindModeSwitch() {
  dom.modeSwitch.addEventListener('click', (event) => {
    const button = event.target.closest('.mode-btn');
    if (!button) return;
    switchMode(button.dataset.mode);
  });
  dom.statusMode.addEventListener('click', () => {
    switchMode(state.mode === 'oi' ? 'dev' : 'oi');
  });
}

function bindTabsActions() {
  $('#btn-new-tab').addEventListener('click', () => promptNewFile(activeTab() ? dirname(activeTab().path) : ''));
  $('#btn-tab-more').addEventListener('click', (event) => {
    const tab = activeTab();
    const items = [
      { label: '新建文件', icon: 'plus', action: () => promptNewFile() },
      { label: '全部保存', icon: 'save', action: () => saveAll() },
      { label: '全部关闭', icon: 'close', action: () => closeAllTabs() },
    ];
    if (tab) {
      items.unshift({ label: '关闭当前标签页', icon: 'close', action: () => closeTab(tab.path) });
      items.splice(2, 0, { label: '复制当前文件路径', icon: 'copy', action: () => copyText(tab.path) });
    }
    showContextMenu(event.clientX - 120, event.clientY + 10, items);
  });
}

function bindExplorer() {
  $('#btn-new-file').addEventListener('click', () => promptNewFile(activeTab() ? dirname(activeTab().path) : ''));
  $('#btn-new-folder').addEventListener('click', () => promptNewFolder(activeTab() ? dirname(activeTab().path) : ''));
  $('#btn-refresh-tree').addEventListener('click', async () => {
    await refreshTree();
    await refreshFiles();
    toast('文件树已刷新', 'success', 1600);
  });
  $('#btn-switch-workspace').addEventListener('click', () => chooseWorkspace());
  $('#btn-collapse-tree').addEventListener('click', () => {
    const collect = (nodes) => {
      for (const node of nodes || []) {
        if (node.type === 'dir') {
          state.collapsedDirs.add(node.path);
          collect(node.children);
        }
      }
    };
    collect(state.tree?.children);
    renderTree();
  });
  $('#btn-open-folder').addEventListener('click', () => chooseWorkspace());
  $('#btn-palette').addEventListener('click', () => openCommandPalette());
  $('#btn-format').addEventListener('click', () => formatActive());
  $('#btn-editor-save').addEventListener('click', () => saveActive());
}

function bindCompilerActions() {
  $('#btn-scan-compilers').addEventListener('click', () => scanCompilers());
  $('#btn-add-compiler').addEventListener('click', () => browseCompiler());
}

function bindPanel() {
  dom.panelTabs.forEach((tab) => {
    tab.addEventListener('click', () => openPanel(tab.dataset.panel));
  });
  $('#btn-close-panel').addEventListener('click', () => closePanel());
  dom.runBtn.addEventListener('click', () => runActive());
  dom.stopBtn.addEventListener('click', () => stopRun());
  $('#btn-stop').addEventListener('click', () => stopRun());
  $('#btn-clear-output').addEventListener('click', () => {
    resetOutput();
  });
  $('#btn-send-stdin').addEventListener('click', sendStdin);
  dom.stdinInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      sendStdin();
    }
  });
  dom.statusProblems.addEventListener('click', () => openPanel('problems'));
  dom.statusCompiler.addEventListener('click', () => {
    setActivity('compilers');
    setTimeout(() => editorHost?.layout(), 260);
  });
  dom.statusStandard.addEventListener('change', async () => {
    const compilerId = dom.statusStandard.dataset.compilerId;
    const standard = dom.statusStandard.value;
    if (!compilerId || !standard) return;
    try {
      state.selected = await api.invoke('compilers:standard', { compilerId, standard });
      renderStatus();
      renderCompilers();
      const std = state.compilers.find((item) => item.id === compilerId)?.standards?.find((item) => item.id === standard);
      toast(`C++ 标准已切换为 ${std?.label || standard}`, 'success', 1800);
    } catch (error) {
      toast(error.message || '切换标准失败', 'error');
    }
  });
  dom.statusAI.addEventListener('click', () => openAIDrawer());
}

function bindEditorFloats() {
  // 浮动按钮在 bindExplorer 中绑定，保持入口集中。
}

function bindTerminal() {
  dom.terminalInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const command = dom.terminalInput.value;
      dom.terminalInput.value = '';
      if (command.trim()) executeTerminal(command);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!state.terminalHistory.length) return;
      state.terminalHistoryIndex = Math.max(0, state.terminalHistoryIndex - 1);
      dom.terminalInput.value = state.terminalHistory[state.terminalHistoryIndex] || '';
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      state.terminalHistoryIndex = Math.min(state.terminalHistory.length, state.terminalHistoryIndex + 1);
      dom.terminalInput.value = state.terminalHistory[state.terminalHistoryIndex] || '';
    }
  });
  dom.terminalPrompt.addEventListener('click', () => {
    dom.terminalInput.value = '';
  });
}

function bindTests() {
  $('#btn-add-case').addEventListener('click', addTestCase);
  $('#btn-run-tests').addEventListener('click', runTests);
  $('#btn-clear-tests').addEventListener('click', clearTestCases);
  dom.caseList.addEventListener('contextmenu', (event) => {
    const card = event.target.closest('.cph-case');
    if (!card) return;
    event.preventDefault();
    const id = card.dataset.id;
    showContextMenu(event.clientX, event.clientY, [
      { label: '运行此测试点', icon: 'play', action: () => runSingleTest(id) },
      { label: '删除此测试点', icon: 'trash', danger: true, action: () => deleteTestCase(id) },
    ]);
  });
}

function bindAI() {
  dom.aiPill.addEventListener('click', () => openAIDrawer());
  $('#btn-close-ai').addEventListener('click', () => closeAIDrawer());
  dom.aiPanel.addEventListener('click', handleAIAction);
}

function bindEvents() {
  api.onRendererCall(handleRendererCall);
  api.on('ai:status', (info) => {
    state.ai = info;
    updateAIChrome();
    renderAI();
    renderStatus();
    for (const request of info.pending || []) enqueueLogin(request);
  });
  api.on('ai:login-request', (request) => {
    enqueueLogin(request);
    if (!document.body.classList.contains('ai-open')) {
      toast(`${request.clientName} 请求接入 Orbit IDE`, 'warning', 5000);
    }
    openAIDrawer();
  });
  api.on('ai:login-resolved', (payload) => {
    if (payload?.requestId) {
      state.handledLogins.add(payload.requestId);
      state.loginQueue = state.loginQueue.filter((item) => item.requestId !== payload.requestId);
      if (state.currentLoginId === payload.requestId) state.currentLoginId = null;
    }
    refreshAudit();
    api.invoke('ai:status').then((info) => {
      state.ai = info;
      updateAIChrome();
      renderAI();
    });
  });
  api.on('ai:activity', () => scheduleAuditRefresh());
  api.on('run:event', handleRunEvent);
  api.on('run:problems', (payload) => setProblems(payload.problems || []));
  api.on('tests:changed', (data) => {
    if (state.testRunning) return;
    if (document.activeElement?.closest?.('.cph-case-list textarea')) return;
    state.tests = data;
    renderTests();
  });
  api.on('tests:results', (result) => {
    applyTestResults(result);
    if (result.build?.success === false) openPanel('problems');
  });
  api.on('workspace:refresh', () => refreshTree());
  api.on('workspace:changed', (payload) => applyWorkspacePayload(payload));
  api.on('workspace:file-changed', async ({ path: changedPath }) => {
    const tab = findTab(changedPath);
    if (!tab?.model || tab.dirty || saveQueues.has(changedPath)) return;
    const model = tab.model;
    const version = model.getAlternativeVersionId();
    try {
      const file = await api.invoke('file:read', changedPath);
      if (tab.dirty || saveQueues.has(changedPath) || tab.model !== model ||
          model.isDisposed() || model.getAlternativeVersionId() !== version) return;
      tab.model.setValue(file.content);
      tab.savedVersion = tab.model.getAlternativeVersionId();
      tab.dirty = false;
      renderTabs();
    } catch {
      // 文件可能已被删除。
    }
  });
  api.on('workspace:renamed', ({ from, to }) => {
    const affected = state.tabs.filter((tab) => tab.path === from || tab.path.startsWith(`${from}/`));
    const wasFile = state.files.some((file) => file.path === from) || Boolean(extname(from));
    const activeAffected = affected.some((tab) => tab.path === state.activePath);
    Promise.resolve().then(async () => {
      for (const tab of affected) {
        await closeTab(tab.path, { force: true, activate: false, silent: true });
      }
      await refreshTree();
      await refreshFiles();
      if (wasFile && activeAffected && !findTab(to)) await openFile(to, { silent: true });
    });
  });
  api.on('workspace:removed', ({ path: removedPath }) => {
    const affected = state.tabs.filter((tab) => tab.path === removedPath || tab.path.startsWith(`${removedPath}/`));
    Promise.resolve().then(async () => {
      for (const tab of affected) await closeTab(tab.path, { force: true, silent: true });
      await refreshTree();
      await refreshFiles();
    });
  });
  api.on('mode:changed', async ({ mode, source }) => {
    const previous = state.mode;
    if (mode === previous) return;
    applyModeVisual(mode, { silent: true });
    await afterModeChanged(mode, source);
    renderTabs();
  });
  api.on('compilers:changed', (payload) => {
    if (payload.compilers) state.compilers = payload.compilers;
    if (payload.selected) state.selected = payload.selected;
    if (payload.state) state.compilerState = payload.state;
    renderCompilers();
    renderStatus();
    if (!activeTab()) renderWelcome();
  });
  api.on('settings:changed', (settings) => {
    state.settings = { ...state.settings, ...settings };
    applySettingsVisual();
    renderBreadcrumbs();
  });
  api.on('app:notify', (payload) => toast(payload.message, payload.type || 'info'));
  api.on('app:command', (command) => {
    if (command === 'run') runActive();
    else if (command === 'build') buildActive();
    else if (command === 'save') saveActive();
    else if (command === 'scan') scanCompilers();
  });
  api.on('window:state', ({ maximized }) => updateMaxIcon(maximized));

  document.addEventListener('mousedown', (event) => {
    if (!event.target.closest('.context-menu')) hideContextMenu();
    if (state.launcher && !event.target.closest('.command-overlay')) closeLauncher();
  });
  window.addEventListener('blur', () => hideContextMenu());
  window.addEventListener('resize', () => {
    editorHost?.layout();
    hideContextMenu();
  });
  window.addEventListener('online', () => {});
}

/* ── 渲染进程桥（供主进程 / AI 调用）─────────── */

async function handleRendererCall(action, payload) {
  switch (action) {
    case 'editor.get':
      return editorState();
    case 'editor.open': {
      const tab = await openFile(payload.path, { line: payload.line, column: payload.column });
      return editorState(tab);
    }
    case 'editor.setContent': {
      if (!editorHost?.editor.getModel()) throw new Error('没有活动编辑器');
      editorHost.setContent(payload.content);
      scheduleEditorState();
      const tab = activeTab();
      if (tab) {
        tab.dirty = tab.model.getAlternativeVersionId() !== tab.savedVersion;
        renderTabs();
      }
      return editorState();
    }
    case 'editor.insert': {
      if (!editorHost?.editor.getModel()) throw new Error('没有活动编辑器');
      editorHost.insert(payload.text, payload.position);
      return editorState();
    }
    case 'editor.replace': {
      if (!editorHost?.editor.getModel()) throw new Error('没有活动编辑器');
      editorHost.replace(payload.range, payload.text);
      return editorState();
    }
    case 'editor.select': {
      if (!editorHost?.editor.getModel()) throw new Error('没有活动编辑器');
      editorHost.select(payload.startLine, payload.startColumn, payload.endLine, payload.endColumn);
      return editorState();
    }
    case 'editor.save': {
      const tab = activeTab();
      if (!tab) return { saved: false, ...editorState() };
      const saved = await saveTab(tab, { silent: true });
      return { saved, ...editorState() };
    }
    case 'editor.format': {
      if (!editorHost?.editor.getModel()) return { formatted: false };
      return editorHost.format();
    }
    case 'editor.isDirty': {
      const tab = findTab(String(payload.path || '').replace(/\\/g, '/'));
      return { dirty: Boolean(tab?.dirty) };
    }
    case 'editor.syncFile': {
      const target = String(payload.path || '').replace(/\\/g, '/');
      const tab = findTab(target);
      if (!tab) return { synced: false, reason: 'not-open' };
      if (tab.dirty) return { synced: false, reason: 'dirty' };
      const file = await api.invoke('file:read', target);
      tab.model.setValue(file.content);
      tab.savedVersion = tab.model.getAlternativeVersionId();
      tab.dirty = false;
      renderTabs();
      return { synced: true };
    }
    case 'mode.apply': {
      if (payload.mode !== 'oi') return { closedTabs: [] };
      const nonCpp = state.tabs.filter((tab) => tab.language !== 'cpp' && tab.language !== 'c');
      if (nonCpp.length && payload.source === 'user') {
        const confirmed = await confirmDialog({
          title: '切换到 OI 模式',
          message: `OI 模式仅支持 C/C++。将保存并关闭 ${nonCpp.length} 个非 C/C++ 标签页。`,
          confirmLabel: '继续切换',
        });
        if (!confirmed) return { cancelled: true, closedTabs: [] };
      }
      const saved = await saveAll({ silent: true });
      if (!saved) throw new Error('保存文件失败，已取消模式切换');
      const closed = [];
      for (const tab of nonCpp) {
        await closeTab(tab.path, { force: true, silent: true, activate: false });
        closed.push(tab.path);
      }
      renderTabs();
      if (!state.tabs.length) {
        state.activePath = null;
        editorHost.editor.setModel(null);
        renderBreadcrumbs();
        renderWelcome();
      }
      return { closedTabs: closed };
    }
    case 'app.confirmClose':
      return confirmCloseApp();
    case 'ui.notify':
      toast(payload.message, payload.type || 'info');
      return { ok: true };
    case 'ui.openPanel': {
      const panel = payload.panel;
      if (panel === 'explorer') setActivity('explorer');
      else if (panel === 'compilers') setActivity('compilers');
      else if (panel === 'ai') openAIDrawer();
      else if (panel === 'settings') showSettings();
      else if (panel === 'terminal') openPanel('terminal');
      else if (panel === 'problems') openPanel('problems');
      else if (panel === 'tests') openPanel('tests');
      return { ok: true };
    }
    default:
      throw new Error(`未知的界面操作：${action}`);
  }
}

function editorState(tabOverride = null) {
  if (!editorHost) return null;
  const tab = tabOverride || activeTab();
  const current = editorHost.getState();
  const position = editorHost.getPosition();
  const selection = editorHost.getSelection();
  return {
    path: tab?.path || (current.path ? current.path : null),
    name: tab?.name || null,
    language: tab?.language || current.language || null,
    languageLabel: languageMeta(tab?.language || current.language).label,
    content: current.content,
    dirty: Boolean(tab?.dirty),
    line: position.lineNumber,
    column: position.column,
    selection: selection
      ? {
          startLine: selection.startLineNumber,
          startColumn: selection.startColumn,
          endLine: selection.endLineNumber,
          endColumn: selection.endColumn,
        }
      : null,
    mode: state.mode,
  };
}

function scheduleEditorState() {
  clearTimeout(state.editorPushTimer);
  state.editorPushTimer = setTimeout(() => {
    const payload = editorState();
    if (payload) api.invoke('editor:pushState', payload).catch(() => {});
    if (activeTab()) api.invoke('editor:pushProblems', state.problems).catch(() => {});
  }, 150);
}

/* ── 键盘 ──────────────────────────────────────── */

function bindKeyboard() {
  window.addEventListener(
    'keydown',
    (event) => {
      const ctrl = event.ctrlKey || event.metaKey;
      if (event.key === 'Escape') {
        if (state.launcher) {
          closeLauncher();
          event.preventDefault();
          return;
        }
        if (dom.contextMenu.classList.contains('open')) {
          hideContextMenu();
          return;
        }
        if (state.activeModal) {
          if (state.activeModal.dismissible) closeModal();
          event.preventDefault();
          return;
        }
        return;
      }
      if (state.launcher) return;
      if (state.activeModal) return;
      if (ctrl && !event.altKey) {
        const key = event.key.toLowerCase();
        if (key === 's') {
          event.preventDefault();
          event.stopPropagation();
          if (event.shiftKey) saveAll();
          else saveActive();
          return;
        }
        if (key === 'n') {
          event.preventDefault();
          promptNewFile(activeTab() ? dirname(activeTab().path) : '');
          return;
        }
        if (key === 'o') {
          event.preventDefault();
          chooseWorkspace();
          return;
        }
        if (key === 'p') {
          event.preventDefault();
          if (event.shiftKey) openCommandPalette();
          else openQuickOpen();
          return;
        }
        if (key === 'w') {
          event.preventDefault();
          if (activeTab()) closeTab(activeTab().path);
          return;
        }
        if (key === '`') {
          event.preventDefault();
          togglePanel();
          return;
        }
        if (key === 'b' && !event.shiftKey) {
          event.preventDefault();
          toggleSidebar();
          return;
        }
        if (key === 'b' && event.shiftKey) {
          event.preventDefault();
          buildActive();
          return;
        }
        if (key === 'tab') {
          event.preventDefault();
          cycleTab(event.shiftKey ? -1 : 1);
          return;
        }
      }
      if (event.key === 'F5') {
        event.preventDefault();
        if (event.shiftKey) stopRun();
        else runActive();
      }
    },
    true
  );
}

function cycleTab(direction) {
  if (state.tabs.length < 2) return;
  const index = state.tabs.findIndex((tab) => tab.path === state.activePath);
  const next = (index + direction + state.tabs.length) % state.tabs.length;
  activateTab(state.tabs[next]);
}

/* ── 尺寸拖拽 ──────────────────────────────────── */

function bindResizers() {
  const sidebar = dom.sidebar;
  let sidebarDragging = false;
  dom.sidebarResizer.addEventListener('pointerdown', (event) => {
    sidebarDragging = true;
    document.body.style.cursor = 'col-resize';
    dom.sidebarResizer.setPointerCapture(event.pointerId);
  });
  dom.sidebarResizer.addEventListener('pointermove', (event) => {
    if (!sidebarDragging) return;
    const width = Math.max(200, Math.min(420, event.clientX - 48));
    document.documentElement.style.setProperty('--sidebar-width', `${width}px`);
    editorHost?.layout();
  });
  dom.sidebarResizer.addEventListener('pointerup', () => {
    sidebarDragging = false;
    document.body.style.cursor = '';
  });

  let resizing = false;
  dom.panelResizer.addEventListener('pointerdown', (event) => {
    resizing = true;
    document.body.style.cursor = 'row-resize';
    dom.panelResizer.setPointerCapture(event.pointerId);
  });
  dom.panelResizer.addEventListener('pointermove', (event) => {
    if (!resizing) return;
    const height = Math.max(150, Math.min(window.innerHeight * 0.65, window.innerHeight - event.clientY - 26));
    document.documentElement.style.setProperty('--panel-height', `${height}px`);
    state.settings.oiPanelHeight = Math.round(height);
    editorHost?.layout();
  });
  dom.panelResizer.addEventListener('pointerup', () => {
    if (!resizing) return;
    resizing = false;
    document.body.style.cursor = '';
    patchSettings({ oiPanelHeight: state.settings.oiPanelHeight });
  });
}

/* ── 启动入口 ──────────────────────────────────── */

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
