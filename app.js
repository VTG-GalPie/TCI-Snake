const CELL_SIZE = 20;
const GRID_WIDTH = 30;
const GRID_HEIGHT = 30;
const DEFAULT_MOVE_DELAY_MS = 110;
const OBSTACLE_SAFE_DISTANCE = 4;
const LETTER_SPACING = 2;
const LINE_SPACING = 2;

const LEFT_WALL = -(GRID_WIDTH / 2);
const RIGHT_WALL = GRID_WIDTH / 2 - 1;
const BOTTOM_WALL = -(GRID_HEIGHT / 2);
const TOP_WALL = GRID_HEIGHT / 2 - 1;

const COLORS = {
  wall: "#0f6b3a",
  wallInset: "#3f9b69",
  snake: "#6d6e71",
  snakeHead: "#4f5052",
  food: "#f25f5c",
  obstacle: "#00843d",
  obstacleInset: "#00843d",
  grid: "rgba(22, 50, 70, 0.06)",
};

const LETTER_PATTERNS = {
  A: ["010", "101", "111", "101", "101"],
  C: ["111", "100", "100", "100", "111"],
  D: ["110", "101", "101", "101", "110"],
  E: ["111", "100", "110", "100", "111"],
  F: ["111", "100", "110", "100", "100"],
  G: ["111", "100", "101", "101", "111"],
  H: ["101", "101", "111", "101", "101"],
  I: ["111", "010", "010", "010", "111"],
  L: ["100", "100", "100", "100", "111"],
  M: ["101", "111", "111", "101", "101"],
  N: ["101", "111", "111", "111", "101"],
  O: ["111", "101", "101", "101", "111"],
  P: ["110", "101", "110", "100", "100"],
  R: ["110", "101", "110", "101", "101"],
  S: ["111", "100", "111", "001", "111"],
  T: ["111", "010", "010", "010", "010"],
  U: ["101", "101", "101", "101", "111"],
  V: ["101", "101", "101", "101", "010"],
  Y: ["101", "101", "010", "010", "010"],
};

const THEMES = [
  { label: "T", lines: ["T"], scale: 3 },
  { label: "C", lines: ["C"], scale: 3 },
  { label: "I", lines: ["I"], scale: 3 },
  { label: "RAIL", lines: ["RAIL"], scale: 1 },
  { label: "ROAD", lines: ["ROAD"], scale: 1 },
  { label: "AIR", lines: ["AIR"], scale: 1 },
  { label: "CITY", lines: ["CITY"], scale: 1 },
  { label: "TRAVEL", lines: ["TRAVEL"], scale: 1 },
  { label: "HOTEL", lines: ["HOTEL"], scale: 1 },
  { label: "OTA", lines: ["OTA"], scale: 1 },
  { label: "SHIPPING", lines: ["SHIPPING"], scale: 1 },
  { label: "LOGISTICS", lines: ["LOGISTICS"], scale: 1 },
  { label: "POSTAL", lines: ["POSTAL"], scale: 1 },
  { label: "INFRA", lines: ["INFRA"], scale: 1 },
  { label: "REAL ESTATE", lines: ["REAL", "ESTATE"], scale: 1 },
  { label: "TOURISM", lines: ["TOURISM"], scale: 1 },
];

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const themeEl = document.getElementById("theme");
const speedSlider = document.getElementById("speedSlider");
const statusEl = document.getElementById("statusMessage");
const restartButton = document.getElementById("restartButton");
const highScoreListEl = document.getElementById("highScoreList");

let snake = [];
let direction = "Right";
let nextDirection = "Right";
let food = { x: 0, y: 0 };
let obstacles = [];
let obstacleThemeIndex = 0;
let currentThemeLabel = "T";
let score = 0;
let gameOver = false;
let gameTimerId = null;
let moveDelayMs = DEFAULT_MOVE_DELAY_MS;
let isAwaitingStart = true;
let hasRoundStarted = false;
let hasSeenWelcomeScreen = false;
const highScores = [];

function coordKey(x, y) {
  return `${x},${y}`;
}

function clearScheduledTick() {
  if (gameTimerId) {
    clearTimeout(gameTimerId);
    gameTimerId = null;
  }
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function scaleCells(cells, scale) {
  const scaled = [];
  for (const cell of cells) {
    for (let dx = 0; dx < scale; dx += 1) {
      for (let dy = 0; dy < scale; dy += 1) {
        scaled.push({ x: cell.x * scale + dx, y: cell.y * scale + dy });
      }
    }
  }
  return scaled;
}

function textToCells(lines, scale) {
  const cells = [];
  const totalRows = lines.length * 5 + (lines.length - 1) * LINE_SPACING;

  lines.forEach((line, lineIndex) => {
    let cursorX = 0;
    const baseY = totalRows - 1 - lineIndex * (5 + LINE_SPACING);

    for (const letter of line) {
      const pattern = LETTER_PATTERNS[letter];
      for (let rowIndex = 0; rowIndex < pattern.length; rowIndex += 1) {
        for (let colIndex = 0; colIndex < pattern[rowIndex].length; colIndex += 1) {
          if (pattern[rowIndex][colIndex] === "1") {
            cells.push({ x: cursorX + colIndex, y: baseY - rowIndex });
          }
        }
      }
      cursorX += pattern[0].length + LETTER_SPACING;
    }
  });

  return scaleCells(cells, scale);
}

function obstacleCandidates(theme) {
  const template = textToCells(theme.lines, theme.scale);
  const width = Math.max(...template.map((cell) => cell.x)) + 1;
  const height = Math.max(...template.map((cell) => cell.y)) + 1;
  const minX = LEFT_WALL + 2;
  const maxX = RIGHT_WALL - width - 1;
  const minY = BOTTOM_WALL + 2;
  const maxY = TOP_WALL - height - 1;

  if (minX > maxX || minY > maxY) {
    return [];
  }

  const centerX = -Math.floor(width / 2);
  const centerY = -Math.floor(height / 2);
  const anchors = [
    [centerX, centerY],
    [minX, centerY],
    [maxX, centerY],
    [centerX, minY],
    [centerX, maxY],
    [minX, minY],
    [minX, maxY],
    [maxX, minY],
    [maxX, maxY],
  ];

  const unique = new Set();
  const candidates = [];

  for (const [offsetX, offsetY] of anchors) {
    const shifted = template.map((cell) => ({ x: cell.x + offsetX, y: cell.y + offsetY }));
    const key = shifted
      .map((cell) => coordKey(cell.x, cell.y))
      .sort()
      .join("|");

    if (!unique.has(key)) {
      unique.add(key);
      candidates.push(shifted);
    }
  }

  return candidates;
}

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}

function isSafeObstacleLayout(layout) {
  const snakeKeys = new Set(snake.map((segment) => coordKey(segment.x, segment.y)));

  if (layout.some((cell) => snakeKeys.has(coordKey(cell.x, cell.y)))) {
    return false;
  }

  if (layout.some((cell) => cell.x === food.x && cell.y === food.y)) {
    return false;
  }

  for (const cell of layout) {
    for (const segment of snake) {
      const distance = Math.abs(cell.x - segment.x) + Math.abs(cell.y - segment.y);
      if (distance < OBSTACLE_SAFE_DISTANCE) {
        return false;
      }
    }
  }

  return true;
}

function updateObstacles(force = false) {
  const startIndex = force ? obstacleThemeIndex : obstacleThemeIndex + 1;

  for (let step = 0; step < THEMES.length; step += 1) {
    const themeIndex = (startIndex + step) % THEMES.length;
    const theme = THEMES[themeIndex];
    const candidates = obstacleCandidates(theme);
    shuffle(candidates);

    for (const candidate of candidates) {
      if (isSafeObstacleLayout(candidate)) {
        obstacles = candidate;
        obstacleThemeIndex = themeIndex;
        currentThemeLabel = theme.label;
        return;
      }
    }
  }

  obstacles = [];
  currentThemeLabel = "NONE";
}

function recordHighScore() {
  highScores.push({
    score,
    theme: currentThemeLabel,
  });

  highScores.sort((left, right) => {
    if (right.score !== left.score) {
      return right.score - left.score;
    }
    return left.theme.localeCompare(right.theme);
  });

  highScores.splice(5);
}

function renderHighScores() {
  highScoreListEl.innerHTML = "";

  if (highScores.length === 0) {
    const item = document.createElement("li");
    item.textContent = "No scores yet";
    highScoreListEl.append(item);
    return;
  }

  for (const entry of highScores) {
    const item = document.createElement("li");
    const name = document.createElement("span");
    const value = document.createElement("strong");

    name.textContent = `${entry.score} pts - ${entry.theme}`;
    value.textContent = `#${highScores.indexOf(entry) + 1}`;

    item.append(name, value);
    highScoreListEl.append(item);
  }
}

function updateSpeedLabel() {
  speedSlider.setAttribute(
    "aria-valuetext",
    `${moveDelayMs} milliseconds per move`,
  );
}

function placeFood() {
  const blocked = new Set([
    ...snake.map((segment) => coordKey(segment.x, segment.y)),
    ...obstacles.map((cell) => coordKey(cell.x, cell.y)),
  ]);

  let nextFood = null;
  while (!nextFood) {
    const candidate = {
      x: randomInt(LEFT_WALL + 1, RIGHT_WALL - 1),
      y: randomInt(BOTTOM_WALL + 1, TOP_WALL - 1),
    };

    if (!blocked.has(coordKey(candidate.x, candidate.y))) {
      nextFood = candidate;
    }
  }

  food = nextFood;
}

function resetGame() {
  clearScheduledTick();

  snake = [
    { x: 0, y: 0 },
    { x: -1, y: 0 },
    { x: -2, y: 0 },
  ];
  direction = "Right";
  nextDirection = "Right";
  score = 0;
  gameOver = false;
  isAwaitingStart = !hasSeenWelcomeScreen;
  hasRoundStarted = false;
  obstacleThemeIndex = 0;
  currentThemeLabel = "T";
  obstacles = [];
  food = { x: 0, y: 0 };
  updateObstacles(true);
  placeFood();
  draw();
  updateHud();
  if (isAwaitingStart) {
    statusEl.textContent = "Press any key to start. Use the slider to tune the speed.";
  } else {
    hasRoundStarted = true;
    statusEl.textContent = "Round live. Avoid walls, your trail, and the theme obstacle.";
    scheduleNextTick();
  }
}

function scheduleNextTick() {
  clearScheduledTick();
  gameTimerId = window.setTimeout(gameLoop, moveDelayMs);
}

function startRoundIfNeeded() {
  if (gameOver || !isAwaitingStart) {
    return;
  }

  isAwaitingStart = false;
  hasSeenWelcomeScreen = true;
  hasRoundStarted = true;
  statusEl.textContent = "Round live. Avoid walls, your trail, and the theme obstacle.";
  scheduleNextTick();
}

function nextHeadPosition() {
  const head = snake[0];
  const offsets = {
    Up: { x: 0, y: 1 },
    Down: { x: 0, y: -1 },
    Left: { x: -1, y: 0 },
    Right: { x: 1, y: 0 },
  };
  const offset = offsets[direction];
  return { x: head.x + offset.x, y: head.y + offset.y };
}

function hitsWall(position) {
  return (
    position.x <= LEFT_WALL ||
    position.x >= RIGHT_WALL ||
    position.y <= BOTTOM_WALL ||
    position.y >= TOP_WALL
  );
}

function updateHud() {
  scoreEl.textContent = String(score);
  themeEl.textContent = currentThemeLabel;
  updateSpeedLabel();
}

function gameLoop() {
  if (gameOver) {
    draw();
    return;
  }

  direction = nextDirection;
  const newHead = nextHeadPosition();
  const isGrowing = newHead.x === food.x && newHead.y === food.y;
  const bodyToCheck = isGrowing ? snake : snake.slice(0, -1);
  const obstacleKeys = new Set(obstacles.map((cell) => coordKey(cell.x, cell.y)));
  const bodyHit = bodyToCheck.some((segment) => segment.x === newHead.x && segment.y === newHead.y);

  if (hitsWall(newHead) || bodyHit || obstacleKeys.has(coordKey(newHead.x, newHead.y))) {
    gameOver = true;
    recordHighScore();
    renderHighScores();
    statusEl.textContent = "Game over. Press Restart to try again.";
    draw();
    updateHud();
    clearScheduledTick();
    return;
  }

  snake.unshift(newHead);

  if (isGrowing) {
    score += 1;
    updateObstacles();
    placeFood();
    statusEl.textContent = "Obstacle theme changed after your pickup.";
  } else {
    snake.pop();
  }

  draw();
  updateHud();
  scheduleNextTick();
}

function drawCell(x, y, color, insetColor = null) {
  const pixelX = (x - LEFT_WALL) * CELL_SIZE;
  const pixelY = (TOP_WALL - y) * CELL_SIZE;

  ctx.fillStyle = color;
  ctx.fillRect(pixelX, pixelY, CELL_SIZE, CELL_SIZE);

  if (insetColor) {
    ctx.fillStyle = insetColor;
    ctx.fillRect(pixelX + 4, pixelY + 4, CELL_SIZE - 8, CELL_SIZE - 8);
  }
}

function drawGrid() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#eef4f6";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;

  for (let x = 0; x <= canvas.width; x += CELL_SIZE) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }

  for (let y = 0; y <= canvas.height; y += CELL_SIZE) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }
}

function drawWalls() {
  for (let x = LEFT_WALL; x <= RIGHT_WALL; x += 1) {
    drawCell(x, TOP_WALL, COLORS.wall, COLORS.wallInset);
    drawCell(x, BOTTOM_WALL, COLORS.wall, COLORS.wallInset);
  }

  for (let y = BOTTOM_WALL + 1; y < TOP_WALL; y += 1) {
    drawCell(LEFT_WALL, y, COLORS.wall, COLORS.wallInset);
    drawCell(RIGHT_WALL, y, COLORS.wall, COLORS.wallInset);
  }
}

function drawObstacles() {
  for (const cell of obstacles) {
    drawCell(cell.x, cell.y, COLORS.obstacle, COLORS.obstacleInset);
  }
}

function drawSnake() {
  snake.forEach((segment, index) => {
    drawCell(
      segment.x,
      segment.y,
      index === 0 ? COLORS.snakeHead : COLORS.snake,
      index === 0 ? COLORS.snakeHead : COLORS.snake,
    );
  });
}

function drawFood() {
  const pixelX = (food.x - LEFT_WALL) * CELL_SIZE;
  const pixelY = (TOP_WALL - food.y) * CELL_SIZE;
  ctx.fillStyle = COLORS.food;
  ctx.beginPath();
  ctx.arc(pixelX + CELL_SIZE / 2, pixelY + CELL_SIZE / 2, CELL_SIZE / 2 - 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawGameOverOverlay() {
  if (!gameOver) {
    return;
  }

  ctx.fillStyle = "rgba(22, 50, 70, 0.18)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#163246";
  ctx.font = 'bold 34px Georgia, "Times New Roman", serif';
  ctx.textAlign = "center";
  ctx.fillText("Game Over", canvas.width / 2, canvas.height / 2 - 12);
  ctx.font = '18px "Trebuchet MS", "Gill Sans", sans-serif';
  ctx.fillText("Press Restart to play again", canvas.width / 2, canvas.height / 2 + 22);
}

function drawStartOverlay() {
  if (!isAwaitingStart) {
    return;
  }

  ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#163246";
  ctx.font = 'bold 34px Georgia, "Times New Roman", serif';
  ctx.textAlign = "center";
  ctx.fillText("Press Any Key", canvas.width / 2, canvas.height / 2 - 12);
  ctx.font = '18px "Trebuchet MS", "Gill Sans", sans-serif';
  ctx.fillText("The board is ready when you are", canvas.width / 2, canvas.height / 2 + 22);
}

function draw() {
  drawGrid();
  drawWalls();
  drawObstacles();
  drawFood();
  drawSnake();
  drawStartOverlay();
  drawGameOverOverlay();
}

function setDirection(newDirection) {
  const opposite = {
    Up: "Down",
    Down: "Up",
    Left: "Right",
    Right: "Left",
  };

  if (opposite[direction] !== newDirection) {
    nextDirection = newDirection;
  }
}

window.addEventListener("keydown", (event) => {
  if (event.key === "r" || event.key === "R") {
    event.preventDefault();
    resetGame();
    return;
  }

  startRoundIfNeeded();

  const keyMap = {
    ArrowUp: "Up",
    ArrowDown: "Down",
    ArrowLeft: "Left",
    ArrowRight: "Right",
    w: "Up",
    W: "Up",
    s: "Down",
    S: "Down",
    a: "Left",
    A: "Left",
    d: "Right",
    D: "Right",
  };

  const mappedDirection = keyMap[event.key];
  if (mappedDirection) {
    event.preventDefault();
    setDirection(mappedDirection);
  }
});

restartButton.addEventListener("click", resetGame);
speedSlider.addEventListener("input", () => {
  const sliderValue = Number(speedSlider.value);
  moveDelayMs = Number(speedSlider.max) + Number(speedSlider.min) - sliderValue;
  updateSpeedLabel();

  if (hasRoundStarted && !gameOver && !isAwaitingStart) {
    scheduleNextTick();
  }
});

renderHighScores();
updateSpeedLabel();
resetGame();
