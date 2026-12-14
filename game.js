'use strict';

/* =========================================================
   请删掉这个按钮 / v2 三章结构
   引擎：章节、关卡、阶段、删除、依赖、权限、镜像、存档
   ========================================================= */

const SAVE_KEY = 'delete-this-button.save.v2';
const SAVE_KEY_V1 = 'delete-this-button.save.v1';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const pad2 = (value) => String(value).padStart(2, '0');
const clone = (value) => JSON.parse(JSON.stringify(value));
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/* =========================================================
   图标
   ========================================================= */

const PIXEL_ICONS = {
  close: [[2, 2, 2, 2], [6, 2, 2, 2], [4, 4, 2, 2], [2, 6, 2, 2], [6, 6, 2, 2]],
  more: [[2, 5, 2, 2], [5, 5, 2, 2], [8, 5, 2, 2]],
  check: [[1, 6, 2, 2], [3, 8, 2, 2], [5, 8, 2, 2], [7, 6, 2, 2], [9, 4, 2, 2], [10, 2, 2, 2]],
  dot: [[5, 5, 2, 2]],
  lock: [[4, 3, 4, 2], [3, 5, 6, 5], [5, 7, 2, 2]],
  eraser: [[7, 1, 3, 2], [6, 2, 3, 2], [5, 3, 3, 2], [4, 4, 3, 2], [3, 5, 3, 2], [2, 6, 3, 2], [1, 7, 3, 2], [2, 9, 8, 2]],
  undo: [[2, 5, 2, 2], [3, 4, 2, 2], [3, 6, 2, 2], [5, 5, 5, 2]],
  reset: [[3, 1, 5, 2], [1, 3, 2, 4], [3, 8, 5, 2], [8, 4, 2, 4], [8, 1, 2, 3]],
  help: [[3, 2, 6, 2], [7, 4, 2, 2], [5, 5, 2, 2], [5, 7, 2, 2], [5, 10, 2, 1]],
  speaker: [[2, 5, 2, 2], [4, 3, 2, 6], [6, 4, 1, 4], [8, 2, 1, 2], [8, 8, 1, 2], [9, 4, 1, 4]],
  home: [[5, 1, 2, 2], [3, 3, 6, 2], [1, 5, 2, 2], [9, 5, 2, 2], [3, 7, 6, 4], [5, 8, 2, 3]],
  target: [[5, 1, 2, 2], [5, 9, 2, 2], [1, 5, 2, 2], [9, 5, 2, 2], [5, 5, 2, 2]],
  warning: [[5, 1, 2, 6], [5, 8, 2, 2]],
  restore: [[3, 1, 5, 2], [1, 3, 2, 4], [3, 8, 5, 2], [8, 4, 2, 4], [8, 1, 2, 3]],
  link: [[2, 3, 3, 2], [3, 2, 2, 2], [7, 7, 3, 2], [7, 8, 2, 2], [4, 4, 4, 1], [5, 5, 2, 1], [4, 7, 2, 1], [6, 6, 2, 1]],
  shield: [[4, 1, 4, 2], [3, 3, 6, 4], [4, 7, 4, 2], [5, 9, 2, 1]]
};

function icon(name, extraClass = '') {
  const rects = (PIXEL_ICONS[name] || PIXEL_ICONS.dot)
    .map(([x, y, width, height]) => `<rect x="${x}" y="${y}" width="${width}" height="${height}"/>`)
    .join('');
  return `<svg class="pixel-icon ${extraClass}" viewBox="0 0 12 12" aria-hidden="true" focusable="false" shape-rendering="crispEdges">${rects}</svg>`;
}

function sysLockHtml() {
  return `<span class="sys-lock" data-el="sysLock" data-protected="true" title="系统保留区">${icon('lock')}<span>SYS</span></span>`;
}

function hydrateIcons() {
  $$('[data-icon]').forEach((node) => {
    node.innerHTML = icon(node.dataset.icon);
  });
}

/* =========================================================
   数据展平
   ========================================================= */

const CHAPTERS = Array.isArray(window.GAME_CHAPTERS) ? window.GAME_CHAPTERS : [];
const LEVELS = [];

CHAPTERS.forEach((chapter, chapterIndex) => {
  chapter.index = chapterIndex;
  chapter.levels.forEach((level, levelIndex) => {
    level.chapter = chapter;
    level.chapterIndex = chapterIndex;
    level.chapterLevel = levelIndex + 1;
    level.globalIndex = LEVELS.length;
    level.id = LEVELS.length + 1;
    level.workNo = `${chapter.id}-${levelIndex + 1}`;
    level.stages.forEach((stage, stageIndex) => {
      stage.index = stageIndex;
      stage.level = level;
      stage.id = `${level.id}-${stageIndex + 1}`;
    });
    LEVELS.push(level);
  });
});

const MAX_LEVEL = LEVELS.length;

function ensureStageElements(stage) {
  if (stage._elements) return stage._elements;
  const elements = Object.assign({}, stage.elements || {});
  if (!elements.titlebar) {
    elements.titlebar = { label: '整个标题栏', hint: '会连同系统保留区和关闭按钮一起消失。' };
  }
  if (!elements.closeX) {
    elements.closeX = { label: '关闭按钮 ×' };
  }
  if (!elements.sysLock) {
    elements.sysLock = { label: 'SYS 系统保留区', protected: true, hint: '系统组件，受保护，无法删除。' };
  }
  stage._elements = elements;
  return elements;
}

/* =========================================================
   存档
   ========================================================= */

function defaultSave() {
  return {
    version: 2,
    unlocked: 1,
    completed: [],
    current: null,
    muted: false
  };
}

function normalizeSave(raw) {
  if (!raw || typeof raw !== 'object') return defaultSave();
  const completed = Array.isArray(raw.completed)
    ? Array.from(new Set(raw.completed.map(Number).filter((id) => Number.isInteger(id) && id >= 1 && id <= MAX_LEVEL)))
    : [];
  const maxCompleted = completed.length ? Math.max(...completed) : 0;
  const unlocked = clamp(Math.max(Number(raw.unlocked) || 1, maxCompleted + 1), 1, MAX_LEVEL);
  let current = null;
  if (raw.current && typeof raw.current === 'object') {
    const levelId = Number(raw.current.levelId);
    const stageIndex = Number(raw.current.stageIndex);
    const targetLevel = LEVELS.find((level) => level.id === levelId);
    if (targetLevel && Number.isInteger(stageIndex) && stageIndex >= 0 && stageIndex < targetLevel.stages.length && !completed.includes(levelId)) {
      current = {
        levelId,
        stageIndex,
        flags: raw.current.flags && typeof raw.current.flags === 'object' ? clone(raw.current.flags) : {},
        deleteCount: Math.max(0, Number(raw.current.deleteCount) || 0)
      };
    }
  }
  return {
    version: 2,
    unlocked,
    completed,
    current,
    muted: Boolean(raw.muted)
  };
}

function loadSave() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (raw) return normalizeSave(JSON.parse(raw));
    const legacy = window.localStorage.getItem(SAVE_KEY_V1);
    if (legacy) {
      const old = JSON.parse(legacy);
      return { ...defaultSave(), muted: Boolean(old.muted) };
    }
  } catch (error) {
    return defaultSave();
  }
  return defaultSave();
}

let save = loadSave();

function persistSave() {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch (error) {
    // 本地文件环境下少数浏览器会禁用 localStorage。
  }
}

/* =========================================================
   音效
   ========================================================= */

let audioContext = null;

function ensureAudio() {
  if (save.muted) return null;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  try {
    if (!audioContext) audioContext = new AudioCtor();
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
    return audioContext;
  } catch (error) {
    return null;
  }
}

function tone(frequency, duration = 0.06, type = 'square', volume = 0.035, delay = 0, slideTo = null) {
  const context = ensureAudio();
  if (!context) return;
  try {
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(30, frequency), start);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  } catch (error) {
    // 音效失败不中断游戏。
  }
}

function noiseBurst(duration = 0.12, volume = 0.04) {
  const context = ensureAudio();
  if (!context) return;
  try {
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      const decay = 1 - i / length;
      data[i] = (Math.random() * 2 - 1) * decay;
    }
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, context.currentTime);
    filter.frequency.exponentialRampToValueAtTime(240, context.currentTime + duration);
    filter.Q.value = 0.7;
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);
    source.start();
    source.stop(context.currentTime + duration);
  } catch (error) {
    // 忽略音频错误。
  }
}

function playClick() { tone(480, 0.035, 'square', 0.025); }
function playToggle() { tone(380, 0.035, 'triangle', 0.028); tone(620, 0.045, 'triangle', 0.022, 0.035); }
function playErase() { noiseBurst(0.16, 0.045); tone(340, 0.13, 'sawtooth', 0.03, 0, 90); }
function playError() { tone(150, 0.11, 'square', 0.035); tone(110, 0.16, 'square', 0.028, 0.09); }
function playSuccess() { [523.25, 659.25, 783.99].forEach((frequency, index) => tone(frequency, 0.16, 'triangle', 0.03, index * 0.085)); }
function playReady() { tone(660, 0.08, 'triangle', 0.025); tone(880, 0.12, 'triangle', 0.022, 0.07); }

/* =========================================================
   DOM / 状态
   ========================================================= */

const elements = {
  titleScreen: $('#title-screen'),
  gameScreen: $('#game-screen'),
  titleProgress: $('#title-progress'),
  btnContinue: $('#btn-continue'),
  btnHelp: $('#btn-help'),
  btnGameHelp: $('#btn-game-help'),
  btnSound: $('#btn-sound'),
  btnHome: $('#btn-home'),
  levelIndicator: $('#level-indicator'),
  ticket: $('#ticket'),
  appWindow: $('#app-window'),
  modeLabel: $('#mode-label'),
  btnEraser: $('#btn-eraser'),
  btnUndo: $('#btn-undo'),
  btnReset: $('#btn-reset'),
  toolbarHint: $('#toolbar-hint'),
  toolbarProgress: $('#toolbar-progress'),
  modalRoot: $('#modal-root'),
  toastRoot: $('#toast-root'),
  eraseTip: $('#erase-tip')
};

let game = null;
let eraser = false;
let modalState = null;
let hoveredEraseElement = null;
let toastTimer = null;

function currentLevel() { return game ? LEVELS[game.levelIndex] : null; }
function currentStage() { return game ? currentLevel().stages[game.stageIndex] : null; }
function getElement(id) { return elements.appWindow.querySelector(`[data-el="${id}"]`); }

function hasDeletedAncestor(node) {
  let cursor = node;
  while (cursor && cursor !== elements.appWindow) {
    if (cursor.dataset && cursor.dataset.el && game && game.deleted.has(cursor.dataset.el)) return true;
    cursor = cursor.parentElement;
  }
  return false;
}

function isActive(id) {
  if (!game) return false;
  const node = getElement(id);
  if (!node || hasDeletedAncestor(node)) return false;
  const stage = currentStage();
  const definition = stage ? ensureStageElements(stage)[id] : null;
  if (definition && typeof definition.enabled === 'function' && !definition.enabled(game)) return false;
  return true;
}

function isProtectedNode(node, definition) {
  return Boolean(
    (definition && definition.protected) ||
    (node && node.dataset.protected === 'true')
  );
}

function containsProtected(node) {
  return Boolean(node && node.querySelector && node.querySelector('[data-protected="true"]'));
}

function isBroken(id) {
  if (!game) return false;
  const node = getElement(id);
  if (!node || hasDeletedAncestor(node)) return false;
  const definition = ensureStageElements(currentStage())[id] || {};
  return Boolean(typeof definition.enabled === 'function' && !definition.enabled(game));
}

function disabledReason(definition) {
  if (!definition) return '这个控件当前不可用。';
  if (typeof definition.disabledReason === 'function') return definition.disabledReason(game);
  return definition.disabledReason || '这个控件当前不可用。';
}

function conditionContext() {
  return { active: isActive, flags: game ? game.flags : {} };
}

function getConditionStates() {
  const stage = currentStage();
  if (!stage) return [];
  const context = conditionContext();
  return (stage.conditions || []).map((condition) => ({
    ...condition,
    ok: Boolean(condition.check(context))
  }));
}

/* =========================================================
   标题页 / 章节地图
   ========================================================= */

function allCompleted() { return LEVELS.every((level) => save.completed.includes(level.id)); }

function firstIncompleteIndex() {
  const index = LEVELS.findIndex((level) => !save.completed.includes(level.id));
  return index === -1 ? 0 : index;
}

function findCurrent() {
  if (!save.current) return null;
  const level = LEVELS.find((item) => item.id === save.current.levelId);
  if (!level || save.completed.includes(level.id)) return null;
  return level;
}

function renderTitle() {
  const completedCount = save.completed.length;
  const currentLevel = findCurrent();
  const first = firstIncompleteIndex();

  if (currentLevel) {
    elements.btnContinue.textContent = `继续 ${currentLevel.workNo} · 阶段 ${save.current.stageIndex + 1}`;
  } else if (allCompleted()) {
    elements.btnContinue.textContent = '从头再玩';
  } else if (completedCount > 0) {
    elements.btnContinue.textContent = `继续 ${LEVELS[first].workNo}`;
  } else {
    elements.btnContinue.textContent = '开始工单';
  }

  const chapterHtml = CHAPTERS.map((chapter) => {
    const chapterComplete = chapter.levels.every((level) => save.completed.includes(level.id));
    const chapterLocked = chapter.levels[0].id > save.unlocked;
    const levelsHtml = chapter.levels.map((level) => {
      const unlocked = level.id <= save.unlocked;
      const completed = save.completed.includes(level.id);
      const current = Boolean(save.current && save.current.levelId === level.id);
      const classes = [
        'level-tile',
        completed ? 'is-complete' : '',
        current ? 'is-current' : '',
        unlocked ? '' : 'is-locked'
      ].filter(Boolean).join(' ');
      const progress = current ? `<i>阶段 ${save.current.stageIndex + 1}/3</i>` : '';
      return `
        <button class="${classes}" type="button" data-level-index="${level.globalIndex}" ${unlocked ? '' : 'disabled'} title="${level.title}">
          <b>${level.workNo}</b><span>${level.title}</span>${progress}
        </button>
      `;
    }).join('');
    return `
      <div class="chapter-row ${chapterComplete ? 'is-complete' : ''} ${chapterLocked ? 'is-locked' : ''}">
        <div class="chapter-label">
          <span>CH.0${chapter.id}</span>
          <b>${chapter.title}</b>
          <small>${chapter.subtitle || ''}</small>
        </div>
        <div class="chapter-levels">${levelsHtml}</div>
      </div>
    `;
  }).join('');

  elements.titleProgress.innerHTML = `
    <div class="chapter-map-head"><span>工单档案 / 3 章</span><span>${completedCount}/${MAX_LEVEL} 完成</span></div>
    <div class="chapter-map">${chapterHtml}</div>
  `;
  updateSoundButton();
}

function showTitle() {
  clearToast();
  clearEraseFx();
  game = null;
  eraser = false;
  modalState = null;
  hideModal();
  hideEraseTip();
  document.body.classList.remove('eraser-mode');
  elements.titleScreen.classList.remove('hidden');
  elements.gameScreen.classList.add('hidden');
  elements.btnUndo.disabled = true;
  renderTitle();
}

function showGameScreen() {
  elements.titleScreen.classList.add('hidden');
  elements.gameScreen.classList.remove('hidden');
}

function startLevel(levelIndex, options = {}) {
  const level = LEVELS[levelIndex];
  if (!level) return;
  if (level.id > save.unlocked && !options.force) {
    toast('这个工单还没有解锁。', 'error');
    return;
  }

  clearToast();
  clearEraseFx();
  hideModal();
  hideEraseTip();
  eraser = false;
  document.body.classList.remove('eraser-mode');

  const canResume = options.resume !== false
    && save.current
    && save.current.levelId === level.id
    && !save.completed.includes(level.id);

  let stageIndex = canResume ? clamp(save.current.stageIndex, 0, level.stages.length - 1) : 0;
  let flags = clone(level.stages[stageIndex].initialFlags || {});
  let deleteCount = 0;
  if (canResume) {
    flags = Object.assign(flags, clone(save.current.flags || {}));
    deleteCount = Math.max(0, Number(save.current.deleteCount) || 0);
  }

  game = {
    levelIndex,
    stageIndex,
    deleted: new Set(),
    flags: {},
    activeTab: null,
    openMenu: null,
    undo: [],
    deleteCount,
    stageDeleteCount: 0,
    stageStartFlags: {},
    stageStartTab: null,
    stageStartDeleteCount: deleteCount,
    conditionMemory: {},
    finished: false
  };

  showGameScreen();
  startStage(stageIndex, flags, { resume: canResume });
  playClick();
}

function startStage(stageIndex, carriedFlags = {}, options = {}) {
  if (!game) return;
  const level = currentLevel();
  const stage = level.stages[stageIndex];
  if (!stage) return;
  const baseFlags = clone(stage.initialFlags || {});
  const flags = Object.assign(baseFlags, clone(carriedFlags || {}), clone(stage.forceFlags || {}));

  game.stageIndex = stageIndex;
  game.hintOpen = false;
  elements.gameScreen.dataset.chapter = level.chapter.id;
  elements.ticket.scrollTop = elements.appWindow.scrollTop = 0;
  game.flags = flags;
  game.deleted = new Set();
  game.activeTab = stage.initialTab || null;
  game.openMenu = null;
  game.undo = [];
  game.stageDeleteCount = 0;
  game.stageStartFlags = clone(flags);
  game.stageStartTab = game.activeTab;
  game.stageStartDeleteCount = game.deleteCount;
  game.conditionMemory = {};
  game.finished = false;

  if (!save.completed.includes(currentLevel().id)) save.current = {
    levelId: level.id,
    stageIndex,
    flags: clone(flags),
    deleteCount: game.deleteCount
  };
  persistSave();

  hideModal();
  hideEraseTip();
  eraser = false;
  document.body.classList.remove('eraser-mode');
  renderLevel();
  updateSoundButton();

  if (!options.resume) {
    toast(`阶段 ${stageIndex + 1}/3：${stage.title}`);
  }
}

/* =========================================================
   渲染
   ========================================================= */

function renderLevel() {
  if (!game) return;
  const level = currentLevel();
  const stage = currentStage();
  ensureStageElements(stage);
  const scene = window.SCENES && window.SCENES[stage.scene];
  const scrollTop = elements.appWindow.scrollTop;
  if (typeof scene !== 'function') {
    elements.appWindow.innerHTML = `<div class="scene-missing">场景加载失败：${stage.scene}</div>`;
  } else {
    elements.appWindow.innerHTML = scene(stage, game);
  }
  applyState();
  renderTicket();
  updateHeader();
  updateToolbar();
  hideEraseTip();
  elements.appWindow.scrollTop = scrollTop;
  document.body.classList.toggle('eraser-mode', eraser);
}

function applyState() {
  if (!game) return;
  const level = currentLevel();
  const stage = currentStage();
  const stageElements = ensureStageElements(stage);
  $$('[data-el]', elements.appWindow).forEach((node) => {
    const id = node.dataset.el;
    const definition = stageElements[id] || {};
    const protectedNode = isProtectedNode(node, definition);
    const hasProtectedChild = containsProtected(node);
    node.classList.toggle('is-deleted', game.deleted.has(id));
    node.classList.toggle('is-protected', protectedNode || hasProtectedChild);
    if (typeof definition.enabled === 'function') {
      const broken = !hasDeletedAncestor(node) && !definition.enabled(game);
      node.classList.toggle('is-broken', broken);
      if (broken) node.setAttribute('aria-disabled', 'true');
      else node.removeAttribute('aria-disabled');
    }
  });

  const states = getConditionStates();
  const ready = states.length > 0 && states.every((condition) => condition.ok);
  const target = getElement(stage.targetId);
  if (target) target.classList.toggle('is-ready', ready);
}

function stageRailHtml() {
  if (!game) return '';
  return `<div class="stage-rail">${[0, 1, 2].map((index) => {
    const classes = [
      'stage-step',
      index < game.stageIndex ? 'is-done' : '',
      index === game.stageIndex ? 'is-current' : ''
    ].filter(Boolean).join(' ');
    return `<span class="${classes}">${index + 1}</span>`;
  }).join('')}</div>`;
}

function renderTicket() {
  if (!game) return;
  const level = currentLevel();
  const stage = currentStage();
  const states = getConditionStates();
  const ready = states.length > 0 && states.every((condition) => condition.ok);
  const okCount = states.filter((condition) => condition.ok).length;

  const conditionHtml = states.map((condition, index) => {
    const wasOk = Boolean(game.conditionMemory[index]);
    const className = condition.ok ? 'is-ok' : (wasOk ? 'is-bad' : 'is-pending');
    game.conditionMemory[index] = condition.ok;
    return `
      <li class="cond-item ${className}">
        <span class="cond-mark">${condition.ok ? icon('check') : icon('dot')}</span>
        <span>${condition.label}</span>
      </li>
    `;
  }).join('');

  elements.ticket.innerHTML = `
    <div class="ticket-top">
      <div class="ticket-brand">第 ${level.chapter.id} 章 / ${level.chapter.title}</div>
      <div class="ticket-no">工单 ${level.workNo}</div>
    </div>
    ${stageRailHtml()}
    <div class="ticket-title-row">
      <h2>${level.title}</h2>
      <span class="ticket-status ${ready ? 'is-ready' : ''}">${ready ? '可删除' : `阶段 ${game.stageIndex + 1}/3`}</span>
    </div>
    <div class="stage-heading">阶段 ${game.stageIndex + 1} · ${stage.title}</div>
    <p class="ticket-brief">${stage.brief}</p>
    <div class="target-card ${ready ? 'is-ready' : ''}">
      <div class="target-kicker">删除目标</div>
      <div class="target-name"><span class="target-icon">${icon('target')}</span>${stage.targetLabel}</div>
      <div class="target-sub">${ready ? '本阶段验收条件已满足，可以删除目标。' : '满足当前阶段全部条件后，再删除目标。'}</div>
    </div>
    <div class="cond-block">
      <div class="cond-head">阶段验收 <span>${okCount}/${states.length}</span></div>
      <ul class="cond-list">${conditionHtml}</ul>
    </div>
    <button type="button" class="hint-toggle" aria-expanded="${game.hintOpen}">${game.hintOpen ? '− 收起提示' : '+ 查看同事提示'}　[H]</button>
    ${game.hintOpen ? `<div class="ticket-note">${stage.tip}</div>` : ''}
    <div class="ticket-punch"></div>
  `;
}

function updateHeader() {
  if (!game) return;
  const level = currentLevel();
  const pips = [0, 1, 2].map((index) => {
    const classes = [
      'level-pip',
      index < game.stageIndex ? 'is-done' : '',
      index === game.stageIndex ? 'is-current' : ''
    ].filter(Boolean).join(' ');
    return `<span class="${classes}"></span>`;
  }).join('');
  elements.levelIndicator.innerHTML = `第 ${level.chapter.id} 章 <b>${level.workNo}</b> <span class="level-pips">${pips}</span>`;
  elements.toolbarProgress.textContent = `${save.completed.length}/${MAX_LEVEL} 关 · 阶段 ${game.stageIndex + 1}/3 · 已删 ${game.deleteCount}`;
}

function updateToolbar() {
  if (!game) {
    elements.btnUndo.disabled = true;
    return;
  }
  const stage = currentStage();
  elements.btnUndo.disabled = game.undo.length === 0;
  elements.btnEraser.classList.toggle('is-active', eraser);
  elements.btnEraser.setAttribute('aria-pressed', String(eraser));
  elements.modeLabel.textContent = eraser ? 'ERASE MODE' : 'OPERATE MODE';
  elements.toolbarHint.innerHTML = eraser
    ? '<b>删除模式：</b>浅黄色虚线框可删除；暗红色斜纹为系统保留。点击目标会结算本阶段。'
    : (game.levelIndex === 0 && game.stageIndex === 0 ? '先点“稍后提醒”，按 E 擦掉广告贴纸，再擦目标。' :
      stage.scene === 'console' ? '按留言依次点选记录，再点已签项可回退。H 查看提示。' :
      stage.scene === 'dual' ? '开同步可双端同擦，关同步只擦一侧。按 E 切换工具。' : '先看工单，再试试软件里的普通操作。卡住时按 H。');
  elements.toolbarProgress.textContent = `${save.completed.length}/${MAX_LEVEL} 关 · 阶段 ${game.stageIndex + 1}/3 · 已删 ${game.deleteCount}`;
}

function updateSoundButton() {
  if (!elements.btnSound) return;
  const muted = Boolean(save.muted);
  elements.btnSound.classList.toggle('is-off', muted);
  elements.btnSound.setAttribute('aria-label', muted ? '开启音效' : '关闭音效');
  elements.btnSound.setAttribute('title', muted ? '音效：关' : '音效：开');
}

/* =========================================================
   模式 / 声音
   ========================================================= */

function setEraser(value) {
  if (!game || game.finished || modalState) return;
  eraser = Boolean(value);
  document.body.classList.toggle('eraser-mode', eraser);
  hideEraseTip();
  updateToolbar();
  playToggle();
  if (eraser && !game.eraserUsed) {
    game.eraserUsed = true;
    toast('橡皮擦已启用。点击控件删除，点击目标结算当前阶段。');
  }
}

function toggleEraser() {
  if (!game || game.finished || modalState) return;
  setEraser(!eraser);
}

function toggleSound() {
  save.muted = !save.muted;
  persistSave();
  updateSoundButton();
  if (!save.muted) playClick();
  toast(save.muted ? '音效已关闭。' : '音效已开启。');
}

/* =========================================================
   撤销 / 阶段重置
   ========================================================= */

function pushUndo() {
  if (!game) return;
  game.undo.push({
    deleted: Array.from(game.deleted),
    flags: clone(game.flags),
    activeTab: game.activeTab,
    openMenu: game.openMenu,
    deleteCount: game.deleteCount,
    stageDeleteCount: game.stageDeleteCount
  });
  if (game.undo.length > 80) game.undo.shift();
  updateToolbar();
}

function undo() {
  if (!game) return;
  if (modalState === 'stage-win' || modalState === 'level-win' || modalState === 'final') return;
  if (game.undo.length === 0) {
    toast('没有可以撤销的操作。');
    playClick();
    return;
  }
  const snapshot = game.undo.pop();
  game.deleted = new Set(snapshot.deleted);
  game.flags = clone(snapshot.flags);
  game.activeTab = snapshot.activeTab;
  game.openMenu = snapshot.openMenu;
  game.deleteCount = snapshot.deleteCount;
  game.stageDeleteCount = snapshot.stageDeleteCount;
  game.finished = false;
  hideModal();
  hideEraseTip();
  renderLevel();
  playToggle();
  toast('已撤销上一步。');
}

function resetStage() {
  if (!game) return;
  game.deleted = new Set();
  game.flags = clone(game.stageStartFlags);
  game.activeTab = game.stageStartTab;
  game.openMenu = null;
  game.undo = [];
  game.deleteCount = game.stageStartDeleteCount;
  game.stageDeleteCount = 0;
  game.conditionMemory = {};
  game.finished = false;
  eraser = false;
  document.body.classList.remove('eraser-mode');
  if (!save.completed.includes(currentLevel().id)) save.current = {
    levelId: currentLevel().id,
    stageIndex: game.stageIndex,
    flags: clone(game.flags),
    deleteCount: game.deleteCount
  };
  persistSave();
  hideModal();
  hideEraseTip();
  renderLevel();
  playToggle();
  toast('本阶段已重置。');
}

function resetLevel() {
  if (!game) return;
  const index = game.levelIndex;
  hideModal();
  startLevel(index, { resume: false, force: true });
  toast('整关已重置，从阶段 1 重新开始。');
}

/* =========================================================
   删除 / 镜像
   ========================================================= */

function spawnEraseFx(node) {
  if (!node) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try {
    const rect = node.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    const ghost = document.createElement('div');
    ghost.className = 'erase-ghost';
    ghost.style.left = `${rect.left}px`;
    ghost.style.top = `${rect.top}px`;
    ghost.style.width = `${rect.width}px`;
    ghost.style.height = `${rect.height}px`;
    document.body.appendChild(ghost);
    window.setTimeout(() => ghost.remove(), 300);

    const stamp = document.createElement('div');
    stamp.className = 'erase-stamp';
    stamp.textContent = 'ERASED';
    stamp.style.left = `${Math.max(8, rect.left + 4)}px`;
    stamp.style.top = `${Math.max(8, rect.top + 4)}px`;
    document.body.appendChild(stamp);
    window.setTimeout(() => stamp.remove(), 520);
  } catch (error) {
    // 动画失败不影响删除。
  }
}

function deleteElement(node) {
  if (!game || game.finished || modalState) return;
  const stage = currentStage();
  const stageElements = ensureStageElements(stage);
  const id = node.dataset.el;
  const definition = stageElements[id] || {};

  if (isProtectedNode(node, definition) || containsProtected(node)) {
    node.classList.remove('is-refusing');
    void node.offsetWidth;
    node.classList.add('is-refusing');
    window.setTimeout(() => node.classList.remove('is-refusing'), 340);
    toast(containsProtected(node) ? '这个容器包含 SYS 保留组件，无法删除。' : 'SYS 保留区受保护，无法删除。', 'error');
    playError();
    return;
  }

  const deleteIds = [id];
  if (stage.syncFlag && game.flags[stage.syncFlag] && stage.mirrors && stage.mirrors[id]) {
    deleteIds.push(stage.mirrors[id]);
  }

  const targetNode = getElement(stage.targetId);
  const nodes = deleteIds.map((item) => getElement(item)).filter(Boolean);
  const removesTarget = Boolean(targetNode && nodes.some((item) => item === targetNode || item.contains(targetNode)));
  const beforeStates = getConditionStates();

  pushUndo();
  nodes.forEach(spawnEraseFx);
  if (/^cache[LR]\d$/.test(id)) {
    game.flags.cacheCuts.push(id.slice(-1) + (deleteIds.length === 2 ? 'LR' : id[5]));
  }
  deleteIds.forEach((item) => game.deleted.add(item));
  game.openMenu = null;
  game.deleteCount += deleteIds.length;
  game.stageDeleteCount += deleteIds.length;
  hideEraseTip();
  renderLevel();
  playErase();

  if (id.startsWith('cache') && stage.validCuts) {
    if (!stage.validCuts(game.flags.cacheCuts)) {
      toast('擦除范围或顺序不符，按 Ctrl+Z 撤回错误步骤。', 'error');
      playError();
    } else {
      toast(`清理成功 ${game.flags.cacheCuts.length}/${stage.cacheNames.length} · 按 E 切回操作模式`, 'good');
      playReady();
    }
    return;
  }
  if (deleteIds.length > 1) toast('同步开启：镜像控件也被一起删除了。', 'error');

  if (!removesTarget) {
    const afterStates = getConditionStates();
    const brokenConditions = beforeStates.filter((condition, index) => condition.ok && !afterStates[index].ok);
    if (brokenConditions.length > 0) {
      toast(`阶段条件被破坏：${brokenConditions.map((condition) => condition.label).join('、')}`, 'error');
      playError();
    } else if (afterStates.length > 0 && afterStates.every((condition) => condition.ok) && !beforeStates.every((condition) => condition.ok)) {
      toast('本阶段条件已满足，可以删除目标了。', 'good');
      playReady();
    }
  }

  if (removesTarget) validateStage();
}

/* =========================================================
   阶段 / 关卡结算
   ========================================================= */

function validateStage() {
  if (!game) return;
  const states = getConditionStates();
  const failed = states.filter((condition) => !condition.ok);
  if (failed.length === 0) completeStage();
  else showStageFail(failed);
}

function completeStage() {
  if (!game) return;
  clearToast();
  clearEraseFx();
  game.finished = true;
  const level = currentLevel();

  if (game.stageIndex < level.stages.length - 1) {
    if (!save.completed.includes(currentLevel().id)) save.current = {
      levelId: level.id,
      stageIndex: game.stageIndex + 1,
      flags: clone(game.flags),
      deleteCount: game.deleteCount
    };
    persistSave();
    showStageWin();
    return;
  }

  if (save.current?.levelId === level.id) save.current = null;
  completeLevel();
}

function nextStage() {
  if (!game) return;
  const nextIndex = game.stageIndex + 1;
  hideModal();
  startStage(nextIndex, game.flags, { resume: false });
}

function completeLevel() {
  if (!game) return;
  const level = currentLevel();
  if (!save.completed.includes(level.id)) save.completed.push(level.id);
  save.completed.sort((a, b) => a - b);
  save.unlocked = Math.min(MAX_LEVEL, Math.max(save.unlocked, level.id + 1));
  if (save.current?.levelId === level.id) save.current = null;
  persistSave();
  renderTitle();
  updateHeader();
  updateToolbar();
  playSuccess();

  if (level.globalIndex === LEVELS.length - 1) {
    showFinal();
  } else {
    showLevelWin();
  }
}

/* =========================================================
   弹窗
   ========================================================= */

function clearEraseFx() {
  $$('.erase-ghost, .erase-stamp').forEach((node) => node.remove());
}

function hideModal() {
  modalState = null;
  elements.modalRoot.classList.add('hidden');
  elements.modalRoot.innerHTML = '';
}

function showStageWin() {
  const level = currentLevel();
  const stage = currentStage();
  const next = level.stages[game.stageIndex + 1];
  modalState = 'stage-win';
  elements.modalRoot.classList.remove('hidden');
  elements.modalRoot.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-label="阶段通过">
      <div class="result-stamp">STAGE CLEAR</div>
      <div class="modal-kicker">${level.chapter.title} / ${level.workNo} / STAGE ${game.stageIndex + 1}</div>
      <h2>阶段通过</h2>
      <p>“${stage.title}”已验收。功能状态已保存，进入下一阶段后仍然有效。</p>
      <div class="stage-clear-rail">${[0, 1, 2].map((index) => `<span class="${index <= game.stageIndex ? 'is-done' : ''}">${index + 1}</span>`).join('')}</div>
      <div class="modal-actions">
        <button class="primary-btn" type="button" data-modal-action="next-stage">进入阶段 ${game.stageIndex + 2}${next ? `：${next.title}` : ''}</button>
        <button class="ghost-btn" type="button" data-modal-action="home">保存并返回标题</button>
      </div>
      <p class="modal-note">已自动保存到当前阶段。关闭页面后可从标题页继续。</p>
    </div>
  `;
}

function showStageFail(failed) {
  const level = currentLevel();
  const stage = currentStage();
  modalState = 'fail';
  game.finished = true;
  elements.modalRoot.classList.remove('hidden');
  elements.modalRoot.innerHTML = `
    <div class="modal-card is-fail" role="dialog" aria-modal="true" aria-label="阶段验收失败">
      <div class="result-stamp">REJECTED</div>
      <div class="modal-kicker">${level.workNo} / STAGE ${game.stageIndex + 1} / FAILED</div>
      <h2>阶段验收失败</h2>
      <p>目标按钮已经删除，但以下条件没有满足：</p>
      <div class="modal-conditions">
        ${failed.map((condition) => `<div class="modal-condition"><span>${icon('close')}</span>${condition.label}</div>`).join('')}
      </div>
      <div class="modal-actions">
        <button class="primary-btn" type="button" data-modal-action="undo">撤销这一步</button>
        <button class="ghost-btn" type="button" data-modal-action="reset-stage">重置本阶段</button>
        <button class="ghost-btn" type="button" data-modal-action="reset-level">重置整关</button>
      </div>
      <p class="modal-note">跨阶段条件若已经丢失，请选择“重置整关”。</p>
    </div>
  `;
}

function showLevelWin() {
  clearToast();
  clearEraseFx();
  const level = currentLevel();
  const chapterComplete = level.chapter.levels.every((item) => save.completed.includes(item.id));
  const isLast = level.globalIndex === LEVELS.length - 1;
  modalState = 'level-win';
  elements.modalRoot.classList.remove('hidden');
  elements.modalRoot.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-label="工单完成">
      <div class="result-stamp">PASSED</div>
      <div class="modal-kicker">${level.chapter.title} / ${level.workNo} / ACCEPTED</div>
      <h2>工单完成</h2>
      <p>“${level.title}”已安全清理。三个阶段的必要功能全部保留。</p>
      ${chapterComplete ? `<div class="chapter-complete">第 ${level.chapter.id} 章完成</div>` : ''}
      <div class="level-result-strip">
        ${LEVELS.map((item) => `<span class="level-result-dot ${save.completed.includes(item.id) ? 'is-done' : ''}">${item.workNo}</span>`).join('')}
      </div>
      <div class="modal-actions">
        <button class="primary-btn" type="button" data-modal-action="${isLast ? 'home' : 'next-level'}">${isLast ? '查看总结' : '下一张工单'}</button>
        <button class="ghost-btn" type="button" data-modal-action="replay-level">重玩本关</button>
        <button class="ghost-btn" type="button" data-modal-action="home">回到标题</button>
      </div>
      <p class="modal-note">本关累计删除 ${game.deleteCount} 个控件。进度已保存。</p>
    </div>
  `;
}

function showFinal() {
  clearToast();
  clearEraseFx();
  modalState = 'final';
  game.finished = true;
  elements.modalRoot.classList.remove('hidden');
  elements.modalRoot.innerHTML = `
    <div class="modal-card modal-wide" role="dialog" aria-modal="true" aria-label="全部工单完成">
      <div class="result-stamp">ALL CLEAN</div>
      <div class="modal-kicker">CLEANUP DEPT. / 3 CHAPTERS / 12 JOBS</div>
      <h2>桌面干净了。</h2>
      <p>三章、十二张工单、三十六个阶段。你保住了所有该保住的功能，也删掉了所有该删掉的按钮。</p>
      <div class="chapter-clear-grid">
        ${CHAPTERS.map((chapter) => `<span class="chapter-clear">CH.0${chapter.id} ${chapter.title}</span>`).join('')}
      </div>
      <div class="modal-actions">
        <button class="primary-btn" type="button" data-modal-action="home">回到标题</button>
        <button class="ghost-btn" type="button" data-modal-action="replay-first">重玩 1-1</button>
      </div>
      <p class="modal-note">全部 12 个工单完成。进度、阶段保存和音效设置均已保存在本机。</p>
    </div>
  `;
}

function showHelp() {
  clearToast();
  modalState = 'help';
  elements.modalRoot.classList.remove('hidden');
  elements.modalRoot.innerHTML = `
    <div class="modal-card modal-wide is-neutral" role="dialog" aria-modal="true" aria-label="玩法说明">
      <div class="modal-kicker">操作手册 / 3 CHAPTERS / 36 STAGES</div>
      <h2>先保住功能，再删除按钮。</h2>
      <p>游戏包含 3 个章节 × 4 个工单。每个工单有 3 个连续阶段，阶段完成会自动保存，失败只影响当前阶段。</p>
      <div class="help-grid">
        <div class="help-card"><b>1. 正常操作</b><p>左键点击按钮、开关和菜单。先看清哪些功能必须保留，哪些控件只是干扰。</p></div>
        <div class="help-card"><b>2. 切换橡皮擦</b><p>按 <span class="help-key">E</span> 或点击底部“橡皮擦”，再点击控件删除。浅黄虚线表示可删除。</p></div>
        <div class="help-card"><b>3. 阶段与存档</b><p>每关 3 个阶段。阶段通过后进入下一阶段，权限、备份、同步等状态会保留。</p></div>
        <div class="help-card"><b>4. 随时反悔</b><p><span class="help-key">Ctrl</span>+<span class="help-key">Z</span> 撤销，<span class="help-key">R</span> 重置当前阶段。失败弹窗还可以重置整关。</p></div>
      </div>
      <p class="modal-note">按 H 看提示。第二章按留言点记录签核；第三章用同步同时擦除两端，断开后只擦一侧。擦掉 DEL 目标立即验收。</p>
      <div class="modal-actions"><button class="primary-btn" type="button" data-modal-action="close-help">知道了</button></div>
    </div>
  `;
}

function showConfirmHome() {
  if (!game) {
    showTitle();
    return;
  }
  clearToast();
  modalState = 'confirm';
  elements.modalRoot.classList.remove('hidden');
  elements.modalRoot.innerHTML = `
    <div class="modal-card is-neutral" role="dialog" aria-modal="true" aria-label="返回标题确认">
      <div class="modal-kicker">离开阶段 / LEAVE</div>
      <h2>返回标题？</h2>
      <p>当前阶段尚未完成的进度会丢失。已经通过的阶段和关卡会保留。</p>
      <div class="modal-actions">
        <button class="primary-btn" type="button" data-modal-action="cancel-home">继续本阶段</button>
        <button class="ghost-btn" type="button" data-modal-action="confirm-home">返回标题</button>
      </div>
    </div>
  `;
}

/* =========================================================
   通用动作
   ========================================================= */

function mutate(change, options = {}) {
  if (!game) return;
  const { message = '', type = '', sound = 'click' } = options;
  pushUndo();
  change();
  game.openMenu = null;
  renderLevel();
  if (sound === 'good') playSuccess();
  else if (sound === 'toggle') playToggle();
  else if (sound === 'error') playError();
  else if (sound !== 'none') playClick();
  const messageText = typeof message === 'function' ? message() : message;
  if (messageText) toast(messageText, type);
}

function actionLabelForFlag(flag) {
  if (!flag) return '这个控件';
  return flag;
}

function commonAction(action, node, arg) {
  if (!game) return true;
  const stage = currentStage();
  const stageElements = ensureStageElements(stage);
  const id = node.dataset.el;
  const definition = id ? (stageElements[id] || {}) : {};
  if (definition.enabled && !definition.enabled(game)) {
    toast(disabledReason(definition), 'error');
    playError();
    return true;
  }

  if (action === 'toggle-flag') {
    const flag = node.dataset.flag;
    if (!flag) return false;
    mutate(() => { game.flags[flag] = !game.flags[flag]; }, {
      message: () => `${node.dataset.label || actionLabelForFlag(flag)}已${game.flags[flag] ? '开启' : '关闭'}。`,
      sound: 'toggle'
    });
    return true;
  }

  if (action === 'set-flag' || action === 'select-flag') {
    const flag = node.dataset.flag;
    if (!flag) return false;
    if (game.flags[flag]) {
      toast('这个状态已经完成了。');
      playClick();
      return true;
    }
    mutate(() => {
      game.flags[flag] = true;
      if (flag === 'signatureAdded' || flag === 'encrypted') game.flags.draftSaved = false;
      if (flag === 'autoSchedule') game.flags.manualVerified = false;
    }, {
      message: `已完成：${node.dataset.label || actionLabelForFlag(flag)}。`,
      sound: 'good'
    });
    return true;
  }

  if (action === 'switch-tab') {
    game.activeTab = arg || node.dataset.tab || null;
    game.openMenu = null;
    renderLevel();
    playClick();
    return true;
  }

  if (action === 'next-stage') {
    nextStage();
    return true;
  }

  return false;
}

/* =========================================================
   交互
   ========================================================= */

function handleAction(action, arg, node) {
  const stage = currentStage();
  if (!game || !stage) return;
  const definition = node.dataset.el ? (ensureStageElements(stage)[node.dataset.el] || {}) : {};

  if (definition.isTarget || node.dataset.el === stage.targetId || action === 'target') {
    toast('这是当前阶段目标。请切换橡皮擦后删除它。');
    playClick();
    return;
  }

  if (action === 'cache-info') {
    toast('按 E 切换橡皮擦。同步开启时同名项会一起消失。');
    return;
  }
  if (action === 'blocked-close') {
    toast('关闭请求被工单拦截。请先完成当前阶段。');
    playError();
    return;
  }

  if (typeof definition.enabled === 'function' && !definition.enabled(game)) {
    toast(disabledReason(definition), 'error');
    playError();
    return;
  }

  const handler = (stage.actions || {})[action];
  if (typeof handler === 'function') {
    handler({ arg, node });
    return;
  }

  if (commonAction(action, node, arg)) return;

  toast('这个控件没有反应。它可能更适合被删除。');
  playClick();
}

function handleWindowClick(event) {
  if (!game || game.finished || modalState) return;
  const elementNode = event.target.closest('[data-el]');
  const actionNode = event.target.closest('[data-action]');

  if (eraser) {
    if (!elementNode || !elements.appWindow.contains(elementNode)) return;
    event.preventDefault();
    event.stopPropagation();
    deleteElement(elementNode);
    return;
  }

  const node = actionNode || elementNode;
  if (!node || !elements.appWindow.contains(node)) return;
  const action = node.dataset.action;
  if (action) {
    event.preventDefault();
    handleAction(action, node.dataset.arg, node);
  }
}

function eraseTipHtml(node) {
  if (!game) return '';
  const stage = currentStage();
  const id = node.dataset.el;
  const definition = ensureStageElements(stage)[id] || {};
  const protectedNode = isProtectedNode(node, definition);
  const hasProtectedChild = containsProtected(node);
  const targetNode = getElement(stage.targetId);
  const containsTarget = Boolean(targetNode && (node === targetNode || node.contains(targetNode)));
  const childCount = node.querySelectorAll('[data-el]').length;
  const label = definition.label || (node.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 28) || '未命名控件';

  if (protectedNode || hasProtectedChild) {
    return `
      <div class="erase-tip-title"><span>LOCK</span> 系统保留</div>
      <div class="erase-tip-label">${label}</div>
      <div class="erase-tip-hint">${hasProtectedChild ? '这个容器包含受保护的系统组件。' : '这个控件由系统保护，不能删除。'}</div>
      <div class="erase-tip-warning">受保护状态：尝试删除会被拒绝。</div>
    `;
  }

  let hint = definition.hint || '';
  if (!hint) {
    if (definition.switchFlag) {
      const current = game.flags[definition.switchFlag] ? '开启' : '关闭';
      hint = `删除后，当前状态会锁定为：${current}。`;
    } else if (childCount > 0) {
      hint = `整块删除会连带删除内部 ${childCount} 个控件。`;
    } else {
      hint = '删除后可以在本阶段内撤销。';
    }
  }

  const peer = stage.mirrors?.[id];
  if (peer && game.flags[stage.syncFlag]) hint = `同步连带擦除：${stage.elements[peer].label}。`;
  let warning = '';
  if (definition.isTarget || id === stage.targetId) {
    const ready = getConditionStates().every((condition) => condition.ok);
    warning = ready ? '阶段条件已满足。删除后立即结算。' : '这是阶段目标。当前条件未满足，删除会失败。';
  } else if (containsTarget) {
    warning = '这个容器包含阶段目标。删除它也会立即结算。';
  } else if (definition.switchFlag) {
    const current = game.flags[definition.switchFlag] ? '开启' : '关闭';
    warning = `删除后状态锁定为“${current}”，不会自动恢复默认值。`;
  } else if (childCount > 0) {
    warning = '注意：父容器删除会级联到内部控件。';
  }

  return `
    <div class="erase-tip-title"><span>ERASE</span> 删除控件</div>
    <div class="erase-tip-label">${label}</div>
    <div class="erase-tip-hint">${hint}</div>
    ${warning ? `<div class="erase-tip-warning">${warning}</div>` : ''}
  `;
}

function positionEraseTip(event) {
  if (!elements.eraseTip || elements.eraseTip.classList.contains('hidden')) return;
  const margin = 14;
  const width = 252;
  const height = 112;
  let left = event.clientX + 18;
  let top = event.clientY + 18;
  if (left + width > window.innerWidth - margin) left = event.clientX - width - 18;
  if (top + height > window.innerHeight - margin) top = event.clientY - height - 18;
  elements.eraseTip.style.left = `${Math.max(margin, left)}px`;
  elements.eraseTip.style.top = `${Math.max(margin, top)}px`;
}

function updateEraseHover(event) {
  if (!eraser || !game || modalState) { hideEraseTip(); return; }
  const node = event.target.closest('[data-el]');
  if (!node || !elements.appWindow.contains(node)) { hideEraseTip(); return; }
  if (hoveredEraseElement !== node) {
    if (hoveredEraseElement) hoveredEraseElement.classList.remove('erase-hover');
    hoveredEraseElement = node;
    node.classList.add('erase-hover');
    elements.eraseTip.innerHTML = eraseTipHtml(node);
    elements.eraseTip.classList.remove('hidden');
  }
  positionEraseTip(event);
}

function hideEraseTip() {
  if (hoveredEraseElement) {
    hoveredEraseElement.classList.remove('erase-hover');
    hoveredEraseElement = null;
  }
  if (elements.eraseTip) {
    elements.eraseTip.classList.add('hidden');
    elements.eraseTip.innerHTML = '';
  }
}

function toast(message, type = '') {
  if (!elements.toastRoot) return;
  if (toastTimer) window.clearTimeout(toastTimer);
  elements.toastRoot.innerHTML = '';
  const item = document.createElement('div');
  item.className = `toast${type ? ` is-${type}` : ''}`;
  item.textContent = message;
  elements.toastRoot.appendChild(item);
  toastTimer = window.setTimeout(() => {
    item.classList.add('is-leaving');
    window.setTimeout(() => item.remove(), 200);
  }, 3000);
}

function clearToast() {
  if (toastTimer) { window.clearTimeout(toastTimer); toastTimer = null; }
  if (elements.toastRoot) elements.toastRoot.innerHTML = '';
}

/* =========================================================
   事件
   ========================================================= */

function toggleHint() {
  if (!game || modalState) return;
  game.hintOpen = !game.hintOpen;
  renderTicket();
  if (game.hintOpen) elements.ticket.scrollTop = elements.ticket.scrollHeight;
  else elements.ticket.scrollTop = 0;
  playClick();
}

function bindEvents() {
  elements.ticket.addEventListener('click', e => { if (e.target.closest('.hint-toggle')) toggleHint(); });
  elements.btnContinue.addEventListener('click', () => {
    const current = findCurrent();
    if (current) {
      startLevel(current.globalIndex, { resume: true });
      return;
    }
    const index = allCompleted() ? 0 : firstIncompleteIndex();
    startLevel(index, { resume: false });
  });

  elements.btnHelp.addEventListener('click', showHelp);
  elements.btnGameHelp.addEventListener('click', () => { if (!modalState) showHelp(); });

  elements.titleProgress.addEventListener('click', (event) => {
    const tile = event.target.closest('[data-level-index]');
    if (!tile || tile.disabled) return;
    const level = LEVELS[Number(tile.dataset.levelIndex)];
    if (!level) return;
    const resume = Boolean(save.current && save.current.levelId === level.id && !save.completed.includes(level.id));
    startLevel(level.globalIndex, { resume });
  });

  elements.btnSound.addEventListener('click', toggleSound);
  elements.btnHome.addEventListener('click', () => {
    if (!game || modalState) return;
    showConfirmHome();
  });

  elements.btnEraser.addEventListener('click', toggleEraser);
  elements.btnUndo.addEventListener('click', undo);
  elements.btnReset.addEventListener('click', resetStage);

  elements.appWindow.addEventListener('click', handleWindowClick);
  elements.appWindow.addEventListener('mousemove', updateEraseHover);
  elements.appWindow.addEventListener('mouseover', updateEraseHover);
  elements.appWindow.addEventListener('mouseleave', hideEraseTip);
  elements.appWindow.addEventListener('scroll', hideEraseTip, { passive: true });

  elements.modalRoot.addEventListener('click', (event) => {
    const button = event.target.closest('[data-modal-action]');
    if (!button) return;
    const action = button.dataset.modalAction;
    if (action === 'next-stage') { hideModal(); nextStage(); return; }
    if (action === 'undo') { undo(); return; }
    if (action === 'reset-stage') { resetStage(); return; }
    if (action === 'reset-level') { resetLevel(); return; }
    if (action === 'next-level') {
      const next = game ? game.levelIndex + 1 : 0;
      hideModal();
      if (next < LEVELS.length) startLevel(next, { resume: true });
      else if (game) showFinal();
      return;
    }
    if (action === 'replay-level') {
      const index = game ? game.levelIndex : 0;
      hideModal();
      startLevel(index, { resume: false, force: true });
      return;
    }
    if (action === 'replay-first') {
      hideModal();
      startLevel(0, { resume: false, force: true });
      return;
    }
    if (action === 'home' || action === 'confirm-home') { hideModal(); showTitle(); return; }
    if (action === 'cancel-home' || action === 'close-help') { hideModal(); return; }
  });

  document.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    const mod = event.ctrlKey || event.metaKey;

    if (event.key === 'Escape') {
      if (modalState === 'help' || modalState === 'confirm') { hideModal(); return; }
      if (game && !modalState && game.openMenu) {
        game.openMenu = null;
        renderLevel();
      }
      return;
    }

    if (mod && key === 'z') {
      if (game && (modalState === null || modalState === 'fail')) {
        event.preventDefault();
        undo();
      }
      return;
    }

    if (modalState === 'stage-win' && event.key === 'Enter') {
      event.preventDefault();
      hideModal();
      nextStage();
      return;
    }

    if (modalState === 'level-win' && event.key === 'Enter') {
      event.preventDefault();
      const next = game ? game.levelIndex + 1 : 0;
      hideModal();
      if (next < LEVELS.length) startLevel(next, { resume: true });
      return;
    }

    if (!game || modalState) return;

    if (mod || event.altKey || event.repeat) return;
    if (key === 'h') { event.preventDefault(); toggleHint(); }
    else if (key === 'e') { event.preventDefault(); toggleEraser(); }
    else if (key === 'r') { event.preventDefault(); resetStage(); }
    else if (key === 'm') { event.preventDefault(); toggleSound(); }
  });

  window.addEventListener('blur', hideEraseTip);
  window.addEventListener('resize', hideEraseTip);
}

function init() {
  hydrateIcons();
  bindEvents();
  updateSoundButton();
  showTitle();
}

init();
