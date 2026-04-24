const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;
const BASE_DROP_MS = 700;

const COLORS = {
  I: "#4FD6FF",
  O: "#FFD93D",
  T: "#B58CFF",
  S: "#59E390",
  Z: "#FF6B6B",
  J: "#6E7BFF",
  L: "#FFA94D",
};

const SHAPES = {
  I: [[1, 1, 1, 1]],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
  ],
};

const boardEl = document.getElementById("board");
const ctx = boardEl.getContext("2d");
const scoreEl = document.getElementById("score");
const linesEl = document.getElementById("lines");
const levelEl = document.getElementById("level");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayText = document.getElementById("overlay-text");
const restartBtn = document.getElementById("restart");

let board = [];
let currentPiece = null;
let score = 0;
let lines = 0;
let level = 1;
let dropCounter = 0;
let lastTime = 0;
let paused = false;
let gameOver = false;

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function randomType() {
  const types = Object.keys(SHAPES);
  return types[Math.floor(Math.random() * types.length)];
}

function rotate(matrix) {
  return matrix[0].map((_, index) => matrix.map((row) => row[index]).reverse());
}

function spawnPiece() {
  const type = randomType();
  const shape = SHAPES[type].map((row) => [...row]);
  const piece = {
    type,
    shape,
    x: Math.floor((COLS - shape[0].length) / 2),
    y: 0,
  };

  if (collides(piece, board)) {
    gameOver = true;
    showOverlay("游戏结束", "方块堆到顶部了，点击“重新开始”再试一次。");
  }

  return piece;
}

function collides(piece, boardState) {
  return piece.shape.some((row, y) =>
    row.some((cell, x) => {
      if (!cell) return false;
      const newX = piece.x + x;
      const newY = piece.y + y;
      if (newX < 0 || newX >= COLS || newY >= ROWS) return true;
      if (newY < 0) return false;
      return Boolean(boardState[newY][newX]);
    }),
  );
}

function mergePiece() {
  currentPiece.shape.forEach((row, y) => {
    row.forEach((cell, x) => {
      if (!cell) return;
      board[currentPiece.y + y][currentPiece.x + x] = currentPiece.type;
    });
  });
}

function clearLines() {
  let cleared = 0;
  for (let y = ROWS - 1; y >= 0; y -= 1) {
    if (board[y].every((cell) => cell !== null)) {
      board.splice(y, 1);
      board.unshift(Array(COLS).fill(null));
      cleared += 1;
      y += 1;
    }
  }

  if (cleared > 0) {
    const scoreMap = [0, 100, 300, 500, 800];
    score += scoreMap[cleared] * level;
    lines += cleared;
    level = Math.floor(lines / 10) + 1;
    refreshStats();
  }
}

function drop() {
  currentPiece.y += 1;
  if (collides(currentPiece, board)) {
    currentPiece.y -= 1;
    mergePiece();
    clearLines();
    currentPiece = spawnPiece();
  }
  dropCounter = 0;
}

function hardDrop() {
  while (!collides(currentPiece, board)) {
    currentPiece.y += 1;
  }
  currentPiece.y -= 1;
  mergePiece();
  clearLines();
  currentPiece = spawnPiece();
  dropCounter = 0;
}

function move(dir) {
  currentPiece.x += dir;
  if (collides(currentPiece, board)) {
    currentPiece.x -= dir;
  }
}

function spin() {
  const oldShape = currentPiece.shape;
  currentPiece.shape = rotate(currentPiece.shape);

  if (collides(currentPiece, board)) {
    currentPiece.x += 1;
    if (collides(currentPiece, board)) {
      currentPiece.x -= 2;
      if (collides(currentPiece, board)) {
        currentPiece.x += 1;
        currentPiece.shape = oldShape;
      }
    }
  }
}

function drawBlock(x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
  ctx.strokeStyle = "#0d0f1a";
  ctx.lineWidth = 2;
  ctx.strokeRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
}

function drawBoard() {
  ctx.clearRect(0, 0, boardEl.width, boardEl.height);

  board.forEach((row, y) => {
    row.forEach((cell, x) => {
      if (cell) drawBlock(x, y, COLORS[cell]);
    });
  });

  if (!currentPiece) return;
  currentPiece.shape.forEach((row, y) => {
    row.forEach((cell, x) => {
      if (cell) {
        drawBlock(currentPiece.x + x, currentPiece.y + y, COLORS[currentPiece.type]);
      }
    });
  });
}

function refreshStats() {
  scoreEl.textContent = String(score);
  linesEl.textContent = String(lines);
  levelEl.textContent = String(level);
}

function dropInterval() {
  return Math.max(120, BASE_DROP_MS - (level - 1) * 60);
}

function showOverlay(title, text) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  overlay.classList.remove("hidden");
}

function hideOverlay() {
  overlay.classList.add("hidden");
}

function update(time = 0) {
  if (gameOver) {
    drawBoard();
    return;
  }

  if (!paused) {
    const delta = time - lastTime;
    lastTime = time;
    dropCounter += delta;
    if (dropCounter > dropInterval()) {
      drop();
    }
  } else {
    lastTime = time;
  }

  drawBoard();
  requestAnimationFrame(update);
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (paused) {
    showOverlay("已暂停", "按 P 继续游戏");
  } else {
    hideOverlay();
  }
}

function resetGame() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  paused = false;
  gameOver = false;
  dropCounter = 0;
  lastTime = 0;
  refreshStats();
  hideOverlay();
  currentPiece = spawnPiece();
  requestAnimationFrame(update);
}

window.addEventListener("keydown", (event) => {
  if (!currentPiece) return;

  if (event.code === "KeyP") {
    togglePause();
    return;
  }

  if (paused || gameOver) return;

  switch (event.code) {
    case "ArrowLeft":
      move(-1);
      break;
    case "ArrowRight":
      move(1);
      break;
    case "ArrowDown":
      drop();
      break;
    case "ArrowUp":
      spin();
      break;
    case "Space":
      hardDrop();
      break;
    default:
      return;
  }

  event.preventDefault();
  drawBoard();
});

restartBtn.addEventListener("click", resetGame);

resetGame();
