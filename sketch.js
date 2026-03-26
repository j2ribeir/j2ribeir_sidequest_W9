/*
  Week 9 — Example 3: Adding Sound & Music

  Course: GBDA302 | Instructors: Dr. Karen Cochrane & David Han
  Date: Mar. 19, 2026

  Controls:
    A or D (Left / Right Arrow)   Horizontal movement
    W (Up Arrow)                  Jump
    Space Bar                     Attack

  Tile key:
    g = groundTile.png       (surface ground)
    d = groundTileDeep.png   (deep ground, below surface)
      = empty (no sprite)
*/

let player;
let playerImg, bgImg;
let jumpSfx, musicSfx;
let musicStarted = false;

let playerAnis = {
  idle: { row: 0, frames: 4, frameDelay: 10 },
  run: { row: 1, frames: 4, frameDelay: 3 },
  jump: { row: 2, frames: 3, frameDelay: Infinity, frame: 0 },
  attack: { row: 3, frames: 6, frameDelay: 2 },
};

let ground, groundDeep;
let groundImg, groundDeepImg;

let attacking = false; // track if the player is attacking
let attackFrameCounter = 0; // tracking attack animation

// --- TILE MAP ---
// an array that uses the tile key to create the level
let level = [
  "              ",
  "              ",
  "              ",
  "              ",
  "              ",
  "       ggg    ",
  "gggggggggggggg", // surface ground
  "dddddddddddddd", // deep ground
];

// --- LEVEL CONSTANTS ---
// camera view size
const VIEWW = 320,
  VIEWH = 180;

// tile width & height
const TILE_W = 24,
  TILE_H = 24;

// size of individual animation frames
const FRAME_W = 32,
  FRAME_H = 32;

// Y-coordinate of player start (4 tiles above the bottom)
const MAP_START_Y = VIEWH - TILE_H * 4;

// gravity
const GRAVITY = 10;
const MOON_GRAVITY = 1.6;

// --- DEBUG ---
let debugOpen = false;
let debugFlags = {
  moonGravity: false,
  showHitboxes: false,
  speedBoost: false,
};
let debugDiv, debugHintDiv;

function preload() {
  // --- IMAGES ---
  playerImg = loadImage("assets/foxSpriteSheet.png");
  bgImg = loadImage("assets/combinedBackground.png");
  groundImg = loadImage("assets/groundTile.png");
  groundDeepImg = loadImage("assets/groundTileDeep.png");

  // --- SOUND ---
  if (typeof loadSound === "function") {
    jumpSfx = loadSound("assets/sfx/jump.wav");
    musicSfx = loadSound("assets/sfx/music.wav");
  }
}

function setup() {
  // pixelated rendering with autoscaling
  new Canvas(VIEWW, VIEWH, "pixelated");

  // needed to correct an visual artifacts from attempted antialiasing
  allSprites.pixelPerfect = true;

  world.gravity.y = GRAVITY;

  // Try to start background music immediately.
  if (musicSfx) musicSfx.setLoop(true);
  startMusicIfNeeded();

  // --- TILE GROUPS ---
  ground = new Group();
  ground.physics = "static";
  ground.img = groundImg;
  ground.tile = "g";

  groundDeep = new Group();
  groundDeep.physics = "static";
  groundDeep.img = groundDeepImg;
  groundDeep.tile = "d";

  // a Tiles object creates a level based on the level map array (defined at the beginning)
  new Tiles(level, 0, 0, TILE_W, TILE_H);

  // --- DEBUG DOM OVERLAY ---
  // Rendered as HTML so it stays crisp at any canvas scale
  debugHintDiv = createElement("div", "` = debug");
  debugHintDiv.style("position", "fixed");
  debugHintDiv.style("top", "6px");
  debugHintDiv.style("left", "8px");
  debugHintDiv.style("color", "rgba(255,255,255,0.6)");
  debugHintDiv.style("font-family", "monospace");
  debugHintDiv.style("font-size", "11px");
  debugHintDiv.style("pointer-events", "none");
  debugHintDiv.style("z-index", "1000");

  debugDiv = createElement("div");
  debugDiv.style("position", "fixed");
  debugDiv.style("top", "28px");
  debugDiv.style("left", "8px");
  debugDiv.style("background", "rgba(0,0,0,0.82)");
  debugDiv.style("border", "1px solid #ffd700");
  debugDiv.style("border-radius", "6px");
  debugDiv.style("padding", "8px 14px 10px");
  debugDiv.style("font-family", "monospace");
  debugDiv.style("font-size", "13px");
  debugDiv.style("color", "#fff");
  debugDiv.style("line-height", "1.8");
  debugDiv.style("min-width", "200px");
  debugDiv.style("pointer-events", "none");
  debugDiv.style("z-index", "1000");
  debugDiv.style("display", "none");

  // --- PLAYER ---
  player = new Sprite(FRAME_W, MAP_START_Y, FRAME_W, FRAME_H); // create the player
  player.spriteSheet = playerImg; // use the sprite sheet
  player.rotationLock = true; // turn off rotations (player shouldn't rotate)

  // player animation parameters
  player.anis.w = FRAME_W;
  player.anis.h = FRAME_H;
  player.anis.offset.y = -4; // offset the collision box up
  player.addAnis(playerAnis); // add the player animations defined earlier
  player.ani = "idle"; // default to the idle animation
  player.w = 18; // set the width of the collsion box
  player.h = 20; // set the height of the collsion box
  player.friction = 0; // set the friciton to 0 so we don't stick to walls
  player.bounciness = 0; // set the bounciness to 0 so the player doesn't bounce

  // --- GROUND SENSOR --- for use when detecting if the player is standing on the ground
  sensor = new Sprite();
  sensor.x = player.x;
  sensor.y = player.y + player.h / 2;
  sensor.w = player.w;
  sensor.h = 2;
  sensor.mass = 0.01;
  sensor.removeColliders();
  sensor.visible = false;
  let sensorJoint = new GlueJoint(player, sensor);
  sensorJoint.visible = false;
}

function startMusicIfNeeded() {
  if (musicStarted || !musicSfx) return;

  const startLoop = () => {
    if (!musicSfx.isPlaying()) musicSfx.play();
    musicStarted = musicSfx.isPlaying();
  };

  // Some browsers require a user gesture before audio can start.
  const maybePromise = userStartAudio();
  if (maybePromise && typeof maybePromise.then === "function") {
    maybePromise.then(startLoop).catch(() => {});
  } else {
    startLoop();
  }
}

function keyPressed() {
  startMusicIfNeeded();

  // Toggle debug panel with backtick
  if (key === "`") {
    debugOpen = !debugOpen;
  }

  if (debugOpen) {
    // 1 — moon gravity
    if (key === "1") {
      debugFlags.moonGravity = !debugFlags.moonGravity;
      world.gravity.y = debugFlags.moonGravity ? MOON_GRAVITY : GRAVITY;
    }
    // 2 — show hitboxes
    if (key === "2") {
      debugFlags.showHitboxes = !debugFlags.showHitboxes;
      allSprites.debug = debugFlags.showHitboxes ? "collider" : false;
    }
    // 3 — speed boost
    if (key === "3") {
      debugFlags.speedBoost = !debugFlags.speedBoost;
    }
  }
}

function mousePressed() {
  startMusicIfNeeded();
}

function touchStarted() {
  startMusicIfNeeded();
  return false;
}

function draw() {
  // --- BACKGROUND ---
  camera.off();
  imageMode(CORNER);
  image(bgImg, 0, 0, bgImg.width, bgImg.height);
  camera.on();

  // --- PLAYER CONTROLS ---
  // first check to see if the player is on the ground
  let grounded = sensor.overlapping(ground);

  // -- ATTACK INPUT --
  if (grounded && !attacking && kb.presses("space")) {
    attacking = true;
    attackFrameCounter = 0;
    player.vel.x = 0;
    player.ani.frame = 0;
    player.ani = "attack";
    player.ani.play(); // plays once to end
  }

  // -- JUMP --
  if (grounded && kb.presses("up")) {
    player.vel.y = -4;
    if (jumpSfx) jumpSfx.play();
  }

  // --- STATE MACHINE ---
  if (attacking) {
    attackFrameCounter++;
    // Attack lasts ~6 frames * frameDelay 2 = 12 cycles (adjust if needed)
    if (attackFrameCounter > 12) {
      attacking = false;
      attackFrameCounter = 0;
    }
  } else if (!grounded) {
    player.ani = "jump";
    player.ani.frame = player.vel.y < 0 ? 0 : 1;
  } else {
    player.ani = kb.pressing("left") || kb.pressing("right") ? "run" : "idle";
  }

  // --- MOVEMENT ---
  if (!attacking) {
    const speed = debugFlags.speedBoost ? 3.5 : 1.5;
    player.vel.x = 0;
    if (kb.pressing("left")) {
      player.vel.x = -speed;
      player.mirror.x = true;
    } else if (kb.pressing("right")) {
      player.vel.x = speed;
      player.mirror.x = false;
    }
  }

  // --- KEEP IN VIEW ---
  player.pos.x = constrain(player.pos.x, FRAME_W / 2, VIEWW - FRAME_W / 2);

  // --- DEBUG HUD ---
  updateDebugDiv();
}

function updateDebugDiv() {
  if (!debugOpen) {
    debugDiv.style("display", "none");
    return;
  }

  const row = (k, label, on) =>
    `<div>${on ? "🟢" : "⬜"} [${k}] ${label}: ` +
    `<b style="color:${on ? "#4f4" : "#f66"}">${on ? "ON" : "OFF"}</b></div>`;

  debugDiv.html(
    `<div style="color:#ffd700;font-weight:bold;margin-bottom:4px;">` +
      `DEBUG &nbsp;<span style="color:#aaa;font-size:11px">` +
      `FPS: ${floor(frameRate())}</span></div>` +
    `<hr style="border:none;border-top:1px solid #ffd70066;margin:2px 0 4px">` +
    row("1", "Moon Gravity", debugFlags.moonGravity) +
    row("2", "Show Hitboxes", debugFlags.showHitboxes) +
    row("3", "Speed Boost", debugFlags.speedBoost) +
    `<div style="color:#888;font-size:10px;margin-top:6px">Press \` to close</div>`
  );

  debugDiv.style("display", "block");
}
