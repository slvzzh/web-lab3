(function() {
  'use strict';

  const SIZE = 4;
  const STORAGE_KEY = 'game2048_state';
  const LEADERS_KEY = 'game2048_leaders';

  let grid = [];
  let score = 0;
  let gameOver = false;
  let history = [];
  let scoreSaved = false;

  const boardEl = document.getElementById('board');
  const scoreEl = document.getElementById('score');
  const overlay = document.getElementById('game-over-overlay');
  const overlayMsg = document.getElementById('game-over-msg');
  const saveBlock = document.getElementById('save-block');
  const playerNameInput = document.getElementById('player-name');
  const btnUndo = document.getElementById('btn-undo');
  const controlsEl = document.getElementById('controls');
  const modal = document.getElementById('modal');
  const leadersBody = document.getElementById('leaders-body');

  function cloneGrid(g) {
    return g.map(row => row.slice());
  }

  function getEmptyCells(g) {
    const cells = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (g[r][c] === 0) cells.push({ r, c });
      }
    }
    return cells;
  }

  function addRandomTile(g) {
    const empty = getEmptyCells(g);
    if (empty.length === 0) return false;
    const { r, c } = empty[Math.floor(Math.random() * empty.length)];
    g[r][c] = Math.random() < 0.9 ? 2 : 4;
    return true;
  }

  function initGrid() {
    grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
    const count = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) addRandomTile(grid);
    score = 0;
    gameOver = false;
    history = [];
    scoreSaved = false;
  }

  function slideAndMerge(row) {
    let arr = row.filter(v => v !== 0);
    let gained = 0;
    const result = [];
    let i = 0;
    while (i < arr.length) {
      if (i + 1 < arr.length && arr[i] === arr[i + 1]) {
        const merged = arr[i] * 2;
        result.push(merged);
        gained += merged;
        i += 2;
      } else {
        result.push(arr[i]);
        i += 1;
      }
    }
    while (result.length < SIZE) result.push(0);
    return { row: result, gained };
  }

  function moveLeft(g) {
    let gained = 0;
    let moved = false;
    for (let r = 0; r < SIZE; r++) {
      const old = g[r].slice();
      const { row, gained: gg } = slideAndMerge(old);
      g[r] = row;
      gained += gg;
      if (row.some((v, i) => v !== old[i])) moved = true;
    }
    return { moved, gained };
  }

  function reverseRows(g) {
    return g.map(row => row.slice().reverse());
  }

  function transpose(g) {
    const t = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
    for (let r = 0; r < SIZE; r++)
      for (let c = 0; c < SIZE; c++) t[c][r] = g[r][c];
    return t;
  }

  function moveRight(g) {
    const rev = reverseRows(g);
    const res = moveLeft(rev);
    const back = reverseRows(rev);
    for (let r = 0; r < SIZE; r++) g[r] = back[r];
    return res;
  }

  function moveUp(g) {
    const t = transpose(g);
    const res = moveLeft(t);
    const back = transpose(t);
    for (let r = 0; r < SIZE; r++) g[r] = back[r];
    return res;
  }

  function moveDown(g) {
    const t = transpose(g);
    const res = moveRight(t);
    const back = transpose(t);
    for (let r = 0; r < SIZE; r++) g[r] = back[r];
    return res;
  }

  function canMove(g) {
    for (let r = 0; r < SIZE; r++)
      for (let c = 0; c < SIZE; c++)
        if (g[r][c] === 0) return true;
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (c + 1 < SIZE && g[r][c] === g[r][c + 1]) return true;
        if (r + 1 < SIZE && g[r][c] === g[r + 1][c]) return true;
      }
    }
    return false;
  }

  function render(newTiles) {
    boardEl.innerHTML = '';
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        const v = grid[r][c];
        if (v !== 0) {
          cell.classList.add('tile-' + (v <= 2048 ? v : 'super'));
          cell.textContent = v;
          if (newTiles && newTiles.some(p => p.r === r && p.c === c)) {
            cell.classList.add('tile-new');
          }
        }
        boardEl.appendChild(cell);
      }
    }
    scoreEl.textContent = score;
    btnUndo.disabled = history.length === 0 || gameOver;
  }

  function saveGame() {
    const state = { grid, score, gameOver, history };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function loadGame() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const s = JSON.parse(raw);
      if (!s.grid || s.grid.length !== SIZE) return false;
      grid = s.grid;
      score = s.score || 0;
      gameOver = !!s.gameOver;
      history = s.history || [];
      scoreSaved = false;
      return true;
    } catch (e) { return false; }
  }

  function saveLeader(name, sc) {
    let leaders = [];
    try { leaders = JSON.parse(localStorage.getItem(LEADERS_KEY)) || []; } catch (e) {}
    const date = new Date().toLocaleString('ru-RU');
    leaders.push({ name, score: sc, date });
    leaders.sort((a, b) => b.score - a.score);
    leaders = leaders.slice(0, 10);
    try { localStorage.setItem(LEADERS_KEY, JSON.stringify(leaders)); } catch (e) {}
  }

  function renderLeaders() {
    let leaders = [];
    try { leaders = JSON.parse(localStorage.getItem(LEADERS_KEY)) || []; } catch (e) {}
    leadersBody.innerHTML = '';
    if (leaders.length === 0) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td colspan="3" style="text-align:center;color:#999;">Пока нет рекордов</td>';
      leadersBody.appendChild(tr);
      return;
    }
    leaders.forEach(l => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${escapeHtml(l.name)}</td><td>${l.score}</td><td>${l.date}</td>`;
      leadersBody.appendChild(tr);
    });
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, s => ({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    }[s]));
  }

  function doMove(dir) {
    if (gameOver) return;
    const prevGrid = cloneGrid(grid);
    const prevScore = score;

    let result;
    if (dir === 'left') result = moveLeft(grid);
    else if (dir === 'right') result = moveRight(grid);
    else if (dir === 'up') result = moveUp(grid);
    else if (dir === 'down') result = moveDown(grid);
    else return;

    if (!result.moved) return;

    history.push({ grid: prevGrid, score: prevScore });
    if (history.length > 50) history.shift();

    score += result.gained;

    const empty = getEmptyCells(grid);
    let newTilePos = null;
    if (empty.length > 0) {
      const { r, c } = empty[Math.floor(Math.random() * empty.length)];
      grid[r][c] = Math.random() < 0.9 ? 2 : 4;
      newTilePos = { r, c };
    }

    if (!canMove(grid)) {
      gameOver = true;
      showGameOver();
    }

    render(newTilePos ? [newTilePos] : []);
    saveGame();
  }

  function showGameOver() {
    overlay.classList.add('active');
    overlayMsg.textContent = 'Игра окончена!';
    saveBlock.style.display = 'block';
    playerNameInput.value = '';
    playerNameInput.focus();
    controlsEl.style.display = 'none';
  }

  function hideOverlay() {
    overlay.classList.remove('active');
    controlsEl.style.display = '';
  }

  function undo() {
    if (gameOver) return;
    if (history.length === 0) return;
    const prev = history.pop();
    grid = prev.grid;
    score = prev.score;
    render();
    saveGame();
  }

  function newGame() {
    initGrid();
    hideOverlay();
    render();
    saveGame();
  }

  function handleKey(e) {
    if (modal.classList.contains('active')) return;
    if (overlay.classList.contains('active')) return;
    const map = {
      ArrowLeft: 'left', ArrowRight: 'right',
      ArrowUp: 'up', ArrowDown: 'down'
    };
    if (map[e.key]) {
      e.preventDefault();
      doMove(map[e.key]);
    }
  }

  let touchStart = null;
  boardEl.addEventListener('touchstart', e => {
    if (overlay.classList.contains('active')) return;
    const t = e.touches[0];
    touchStart = { x: t.clientX, y: t.clientY };
  }, { passive: true });

  boardEl.addEventListener('touchend', e => {
    if (!touchStart || overlay.classList.contains('active')) { touchStart = null; return; }
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.x;
    const dy = t.clientY - touchStart.y;
    touchStart = null;
    const absX = Math.abs(dx), absY = Math.abs(dy);
    if (Math.max(absX, absY) < 30) return;
    if (absX > absY) doMove(dx > 0 ? 'right' : 'left');
    else doMove(dy > 0 ? 'down' : 'up');
  }, { passive: true });

  controlsEl.addEventListener('click', e => {
    const btn = e.target.closest('button[data-dir]');
    if (!btn) return;
    if (overlay.classList.contains('active')) return;
    doMove(btn.dataset.dir);
  });

  function init() {
    const loaded = loadGame();
    if (!loaded) {
      initGrid();
    }
    render();
    if (gameOver) {
      showGameOver();
    } else {
      hideOverlay();
    }
    saveGame();

    document.addEventListener('keydown', handleKey);
    btnUndo.addEventListener('click', undo);
    document.getElementById('btn-new').addEventListener('click', newGame);
    document.getElementById('btn-restart-overlay').addEventListener('click', newGame);

    document.getElementById('btn-leaders').addEventListener('click', () => {
      renderLeaders();
      modal.classList.add('active');
    });
    document.getElementById('btn-close-modal').addEventListener('click', () => {
      modal.classList.remove('active');
    });
    modal.addEventListener('click', e => {
      if (e.target === modal) modal.classList.remove('active');
    });

    document.getElementById('btn-save-score').addEventListener('click', () => {
      if (scoreSaved) return;
      const name = playerNameInput.value.trim() || 'Игрок';
      saveLeader(name, score);
      scoreSaved = true;
      saveBlock.style.display = 'none';
      overlayMsg.textContent = 'Ваш рекорд сохранён!';
    });

    window.addEventListener('beforeunload', saveGame);
  }

  init();
})();