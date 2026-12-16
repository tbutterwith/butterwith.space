const byId = (id) => document.getElementById(id);
const canvas = byId('harbour');
const pen = canvas.getContext('2d', { alpha: false });
const backgroundImages = Object.fromEntries(
  Object.entries(backgrounds).map(([id, { imageId }]) => [id, byId(imageId)]),
);
const bay = backgroundImages.original;
const mast = byId('mast-image');
const fir = byId('fir-image');
const replyBubble = byId('ship-reply');
const replyFlags = byId('reply-flags');
const replyText = byId('reply-text');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const ease = (x) => x * x * (3 - 2 * x);
const mix = (a, b, amount) => a + (b - a) * amount;
const TAU = 2 * Math.PI;
const shipArt = {
  coaster: { crop: [25 / 710, 58 / 236, 660 / 710, 117 / 236], signal: [.520, .097], funnel: [.482, .248, .032], size: 1, widthScale: .9, heightScale: 1.3, wake: 1 },
  freighter: { crop: [46 / 710, 39 / 236, 618 / 710, 132 / 236], signal: [.169, .079], funnel: [.117, .42, .041], size: 1, widthScale: .9, heightScale: 1.3, wake: 1 },
  tug: { crop: [64 / 600, 30 / 300, 468 / 600, 235 / 300], signal: [.774, .085], funnel: [.438, .021, .11], size: .35, wake: 1.13 },
  launch: { crop: [62 / 600, 15 / 200, 479 / 600, 162 / 200], signal: [.296, .074], size: .33, wake: .72 },
  fishing: { crop: [71 / 600, 34 / 200, 453 / 600, 155 / 200], signal: [.565, .077], size: .46, wake: .73 },
  cutter: { crop: [58 / 600, 11 / 400, 478 / 600, 375 / 400], signal: [.559, .051], size: .47, wake: .25, sail: true },
  schooner: { crop: [101 / 600, 9 / 300, 414 / 600, 277 / 300], signal: [.372, .058], size: .55, heightScale: 1.2, wake: .29, sail: true },
};
for (const [name, art] of Object.entries(shipArt)) art.image = byId(`${name}-image`);

const harbourPeriod = 294;
const harbourOpening = 9;
const routeSeed = Math.random();
const firstRoute = Math.floor(routeSeed * 2);
// In departure order. Only adjacent passages can overlap.
const passages = [
  { vessel: 'tug', departs: 0, duration: 25, facing: 1 },
  { vessel: 'cutter', departs: 18, duration: 32, facing: -1 },
  { vessel: 'fishing', departs: 45, duration: 28, facing: 1 },
  { vessel: 'coaster', departs: 69, duration: 31, facing: 1 },
  { vessel: 'launch', departs: 101, duration: 24, facing: -1 },
  { vessel: 'schooner', departs: 121, duration: 32, facing: 1 },
  { vessel: 'fishing', departs: 152, duration: 27, facing: 1 },
  { vessel: 'tug', departs: 177, duration: 27, facing: -1 },
  { vessel: 'freighter', departs: 204, duration: 33, facing: -1 },
  { vessel: 'launch', departs: 234, duration: 24, facing: 1 },
  { vessel: 'cutter', departs: 256, duration: 30, facing: -1 },
];
const sailboatPassages = [
  { vessel: 'cutter', departs: 0, duration: 36, facing: 1 },
  { vessel: 'schooner', departs: 42, duration: 34, facing: -1 },
  { vessel: 'cutter', departs: 83, duration: 36, facing: 1 },
  { vessel: 'cutter', departs: 125, duration: 34, facing: -1 },
  { vessel: 'schooner', departs: 166, duration: 37, facing: 1 },
  { vessel: 'cutter', departs: 211, duration: 34, facing: -1 },
  { vessel: 'schooner', departs: 253, duration: 35, facing: -1 },
];

function crossingDepth(order, cycle, t, large) {
  // Passages that overlap take different parts of the bay. The positions within
  // those areas vary between passages and change gently during a crossing.
  const inner = (order + cycle + firstRoute) % 2 === 0;
  const variation = (order * .381966 + cycle * .618034 + routeSeed) % 1;
  const drift = Math.sin(order * 2.4 + cycle * 1.9 + routeSeed * TAU) * .013 * (t - .5);
  const outerLane = large ? mix(.501, .523, variation) : mix(.515, .540, variation);
  const innerLane = large ? mix(.552, .566, variation) : mix(.572, .608, variation);
  return (inner ? innerLane : outerLane) + drift;
}

const scene = {
  width: 0, height: 0, density: 1,
  backgroundId: 'original',
  clock: harbourOpening, trafficClock: harbourOpening, lastTick: null, frame: 0, paused: reduceMotion.matches,
  hoist: { flags: [], target: [], height: 0, phase: 'still' },
  activeSignal: null, reply: null,
  onMessage: () => {},
};

function measure() {
  const rect = canvas.getBoundingClientRect();
  scene.width = rect.width;
  scene.height = rect.height;
  scene.density = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(scene.width * scene.density));
  canvas.height = Math.max(1, Math.round(scene.height * scene.density));
  scheduleFrame();
}

function frameGeometry() {
  const { width, height } = scene;
  const id = backgroundImages[scene.backgroundId].naturalWidth ? scene.backgroundId : 'original';
  const background = backgrounds[id];
  const image = id === 'original' ? bay : backgroundImages[id];
  const artWidth = image.naturalWidth || 1672;
  const artHeight = image.naturalHeight || 941;
  const scale = Math.max(width / artWidth, height / artHeight);
  const w = artWidth * scale;
  const h = artHeight * scale;
  return {
    x: (width - w) * (background.focus ?? .5),
    y: (height - h) * .53,
    w, h,
    background, image,
    portrait: width / height < 1,
  };
}

function inkLine(points, colour, weight) {
  pen.beginPath();
  pen.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) pen.lineTo(x, y);
  pen.strokeStyle = colour;
  pen.lineWidth = weight;
  pen.stroke();
}

const flecks = Array.from({ length: 93 }, (_, i) => ({
  x: ((i * 67 + 13) % 109) / 109,
  y: .47 + ((i * 47 + 9) % 101) / 101 * .26,
  width: 1 + (i % 7),
  phase: i * 1.23,
}));

function waterShimmer(bounds, clock) {
  const { x, y, w, h } = bounds;
  const waterOffset = bounds.background.waterOffset ?? 0;
  pen.lineCap = 'round';
  pen.lineWidth = .65;
  for (const speck of flecks) {
    const distance = (speck.y - .47) / .26;
    const side = mix(.014, .28, distance);
    if (speck.x < side || speck.x > 1 - side) continue;
    const shine = (1 + Math.sin(speck.phase + clock * .92)) / 2;
    const px = x + speck.x * w + Math.sin(clock * .47 + speck.phase) * 3;
    if (px < -12 || px > scene.width + 12) continue;
    const py = y + (speck.y + waterOffset) * h;
    const length = speck.width * (.43 + distance);
    pen.strokeStyle = `rgba(252,244,191,${shine * shine * .39})`;
    pen.beginPath();
    pen.moveTo(px, py);
    pen.lineTo(px + length, py);
    pen.stroke();
  }
}

function trafficRate(aspect) {
  const wide = clamp((aspect - 4 / 3) / (16 / 9 - 4 / 3));
  return mix(.42, .24, wide);
}

function shipDimensions(bounds, vessel, depth) {
  const { background, portrait } = bounds;
  const { image, crop, size, widthScale = 1, heightScale = 1 } = shipArt[vessel];
  const limit = scene.width * (portrait ? .32 : .175);
  const shipScale = 1.5 * (background.shipScale ?? 1);
  const referenceWidth = Math.min(limit, clamp(scene.height * .255, 79, 248)) * shipScale;
  const largeShipScale = size === 1 ? background.largeShipScale ?? 1 : 1;
  const tugScale = vessel === 'tug' ? background.tugScale ?? 1 : 1;
  const baseWidth = referenceWidth * size * mix(.64, 1.02, depth) * largeShipScale * tugScale;
  const baseHeight = baseWidth * crop[3] / crop[2] * ((image.naturalHeight || 1) / (image.naturalWidth || 3));
  return { width: baseWidth * widthScale, height: baseHeight * heightScale };
}

function shipsAt(bounds, trafficClock) {
  const { clock } = scene;
  const { background, portrait } = bounds;
  const { steadyBoats } = background;
  const waterOffset = background.shipWaterOffset ?? background.waterOffset ?? 0;
  const fleet = background.fleet;
  const sailboats = fleet === 'sailboats';
  const routes = sailboats ? sailboatPassages : passages;
  const shipPrefix = fleet ? `${fleet}:` : '';
  const cycle = Math.floor(trafficClock / harbourPeriod);
  const moment = trafficClock % harbourPeriod;
  const ships = [];
  for (const [order, trip] of routes.entries()) {
    const { vessel, departs, duration } = trip;
    const age = moment - departs;
    if (age < 0 || age >= duration) continue;

    const t = age / duration;
    const art = shipArt[vessel];
    const { signal } = art;
    const large = art.size === 1;
    const facing = (cycle + firstRoute) % 2 === 0 ? trip.facing : -trip.facing;
    const lane = crossingDepth(order, cycle, t, large);
    const depth = clamp((lane - .526) / .118);
    const { width, height } = shipDimensions(bounds, vessel, depth);
    const travel = t + (art.sail ? Math.sin(t * TAU) * .021 : 0);
    const margin = Math.max(width * .55, scene.width * .055);
    const x = mix(-margin, scene.width + margin, facing === 1 ? travel : 1 - travel);
    const swell = steadyBoats ? 0 : Math.sin(clock * 1.15 + departs * 1.9 + lane * 20) * mix(.29, .74, depth);
    const waterline = bounds.y + bounds.h * (lane + waterOffset) + swell;
    const edge = portrait ? .105 : mix(.105, .165, depth);
    const trailAlpha = ease(clamp(t / edge)) * ease(clamp((1 - t) / edge)) * mix(.77, .99, depth);
    const heel = art.sail && !steadyBoats ? .022 + Math.sin(clock * .81 + departs) * .033 : 0;
    const mastX = width * (signal[0] - .5);
    const mastY = height * (signal[1] - 1);
    ships.push({
      index: `${shipPrefix}${cycle}:${vessel}:${departs}`,
      vessel, facing, art, width, height, x, waterline, depth, heel,
      trailAlpha,
      available: t >= .15 && t <= .80,
      mastX: x + facing * (mastX * Math.cos(heel) - mastY * Math.sin(heel)),
      mastY: waterline + mastX * Math.sin(heel) + mastY * Math.cos(heel),
    });
  }
  return ships.sort((a, b) => a.waterline - b.waterline);
}

function drawWake(ship, clock) {
  const width = ship.width;
  const spread = mix(.61, 1, ship.depth);
  const energy = spread * ship.art.wake;
  const stern = -width * .44;
  const bow = width * .46;
  const shadow = pen.createRadialGradient(0, 0, 1, 0, 0, width * .52);
  shadow.addColorStop(0, 'rgba(22,68,73,.36)');
  shadow.addColorStop(1, 'rgba(22,68,73,0)');
  pen.save();
  pen.scale(1, .105);
  pen.fillStyle = shadow;
  pen.fillRect(-width * .55, -width * .24, width * 1.1, width * .63);
  pen.restore();

  for (let i = 0; i < 4; i++) {
    const length = width * (.54 + .19 * i) * mix(.6, 1.04, ship.art.wake);
    const drift = (2.1 + i * 2.05) * spread;
    const fade = (1 - i / 5) * energy;
    const glimmer = Math.sin(clock * 1.45 + i * 1.35) * 1.1;
    const glaze = pen.createLinearGradient(stern - length, 0, stern + 12, 0);
    glaze.addColorStop(0, 'rgba(223,244,222,0)');
    glaze.addColorStop(.55, `rgba(219,241,222,${.28 * fade})`);
    glaze.addColorStop(1, `rgba(249,247,224,${.59 * fade})`);
    pen.beginPath();
    pen.moveTo(stern + 6, 1 + i * .8);
    pen.bezierCurveTo(stern - length * .21, 1 + i * 1.1, stern - length * .63, glimmer + drift * .57, stern - length, drift);
    pen.strokeStyle = glaze;
    pen.lineWidth = .8 + fade * .65;
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(bow + width * .062, .7);
  pen.quadraticCurveTo(bow - width * .038, 3 * spread, bow - width * .19, 3.2 * spread);
  pen.strokeStyle = `rgba(244,249,224,${.53 * energy})`;
  pen.lineWidth = .9;
  pen.stroke();
}

function drawReflections(ship, clock) {
  const swells = Math.round(mix(3, 7, ship.depth));
  const step = mix(.75, 1.2, ship.depth);
  for (let i = 0; i < swells; i++) {
    const offset = Math.sin(clock * 2.4 + i * 1.23) * (i + 1) * .64;
    const depth = i * step;
    pen.save();
    pen.globalAlpha *= .31 * (1 - i / swells);
    pen.beginPath();
    pen.rect(-ship.width * .6, depth + 1.15, ship.width * 1.2, .82);
    pen.clip();
    pen.translate(offset, 1);
    pen.scale(1, -.42);
    paintHull(ship);
    pen.restore();
  }
}

function paintHull(ship) {
  const { image, crop } = ship.art;
  const [left, top, width, height] = crop;
  pen.drawImage(
    image, left * image.naturalWidth, top * image.naturalHeight,
    width * image.naturalWidth, height * image.naturalHeight,
    -ship.width / 2, -ship.height, ship.width, ship.height,
  );
}

function drawFunnelTrail(ship, clock) {
  const [funnelX, funnelY, funnelWidth] = ship.art.funnel;
  const originX = ship.width * (funnelX - .5);
  const originY = ship.height * (funnelY - 1);
  const outlet = ship.width * funnelWidth;
  const phase = (clock % .7) / .7;
  const strength = mix(.32, .49, ship.depth);

  // Sample the same trail from the scene clock so it follows pause and resize.
  for (let i = 6; i >= 0; i--) {
    const age = (i + phase) / 7;
    const curl = Math.sin(clock * .75 - age * 8) * age * .38;
    const x = originX - outlet * age * 4.2;
    const y = originY - outlet * (2 * age ** .72 + curl);
    const radius = outlet * (.36 + .60 * age);
    const opacity = strength * clamp(age * 18) * (1 - age) ** 1.4;
    const puff = pen.createRadialGradient(x, y, 0, x, y, radius);
    puff.addColorStop(0, `rgba(54,61,62,${opacity})`);
    puff.addColorStop(.46, `rgba(65,69,68,${opacity * .64})`);
    puff.addColorStop(1, 'rgba(65,69,68,0)');
    pen.fillStyle = puff;
    pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
}

function drawShip(ship, clock) {
  if (!ship.art.image.naturalWidth) return;
  pen.save();
  pen.globalAlpha = ship.trailAlpha;
  pen.translate(ship.x, ship.waterline);
  pen.scale(ship.facing, 1);
  drawReflections(ship, clock);
  drawWake(ship, clock);
  pen.rotate(ship.heel);
  if (ship.art.funnel) drawFunnelTrail(ship, clock);
  pen.globalAlpha = 1;
  paintHull(ship);
  pen.restore();
}

function clipBehindHillside(bounds) {
  pen.beginPath();
  pen.moveTo(bounds.x, bounds.y);
  pen.lineTo(bounds.x + bounds.w, bounds.y);
  for (const [x, y] of bounds.background.edge) pen.lineTo(bounds.x + x * bounds.w, bounds.y + y * bounds.h);
  pen.closePath();
  pen.clip();
}

function cloth(code, x, y, width, height, beat, direction = 1) {
  const texture = flagImages.get(code);
  const bins = 24;
  const length = width * (.92 + .08 * Math.sin(beat * .63));
  pen.save();
  pen.translate(x, y);
  pen.scale(direction, 1);
  for (let i = 0; i < bins; i++) {
    const q = i / bins;
    const nx = q * length;
    const wind = Math.sin(beat - q * 7.4);
    const fall = q * q * height * .22;
    const lift = -wind * q * height * .21 + fall;
    const sectionHeight = height * (1 - q * .075 + Math.cos(beat - q * 7.4) * q * .09);
    const stripe = texture.width / bins;
    const sourceWidth = Math.min(stripe + .7, texture.width - i * stripe);
    pen.drawImage(texture, i * stripe, 0, sourceWidth, texture.height, nx, lift, length / bins + .6, sectionHeight);
  }
  pen.fillStyle = 'rgba(246,236,197,.81)';
  pen.fillRect(-1, 1, 1.8, height * .92);
  pen.restore();
}

function polePosition(bounds) {
  const height = scene.height;
  const foot = clamp(bounds.y + bounds.h * .882, height * .80, height * .925);
  return {
    x: scene.width * (bounds.portrait ? .468 : .505),
    top: Math.max(height * .176, foot - height * .584),
    foot,
  };
}

function drawPole(bounds, clock) {
  if (!mast.naturalWidth) return;
  const { x, top, foot } = polePosition(bounds);
  const length = foot - top;
  const imageWidth = length * (mast.naturalWidth / mast.naturalHeight) * 1.08;
  const left = x - imageWidth * .493;
  const timberEdge = left + imageWidth * .528;
  const pulley = { x: left + imageWidth * .539, y: top + length * .021 };
  const cleat = { x: timberEdge - 1.6, y: foot - length * .105 };
  const bendX = pulley.x + clamp(length * .012, 2, 7) + Math.sin(clock * 1.24) * 1.4;
  const midpointY = (pulley.y + cleat.y) / 2;

  pen.save();
  pen.translate(x + imageWidth * .034, foot - 1);
  pen.rotate(-.19);
  pen.scale(1, .20);
  const shadowRadius = imageWidth * .205;
  const contact = pen.createRadialGradient(0, 0, 1, 0, 0, shadowRadius);
  contact.addColorStop(0, 'rgba(29,49,24,.40)');
  contact.addColorStop(1, 'rgba(29,49,24,0)');
  pen.fillStyle = contact;
  pen.fillRect(-shadowRadius, -shadowRadius, shadowRadius * 2, shadowRadius * 2);
  pen.restore();
  pen.drawImage(mast, left, top, imageWidth, length);

  pen.save();
  pen.lineCap = 'round';
  inkLine([[cleat.x - 2, cleat.y + 5], [cleat.x + 1, cleat.y - 4]], '#34352c', 2.55);
  inkLine([[cleat.x - 2, cleat.y + 4], [cleat.x + 1, cleat.y - 4]], '#8d8d77', .75);
  pen.beginPath();
  pen.moveTo(pulley.x, pulley.y);
  pen.quadraticCurveTo(bendX, midpointY, cleat.x, cleat.y);
  pen.strokeStyle = '#423e2fc8';
  pen.lineWidth = 1.65;
  pen.stroke();
  pen.strokeStyle = '#cfc0a0dd';
  pen.lineWidth = .7;
  pen.stroke();

  const { flags, height } = scene.hoist;
  if (flags.length) {
    const clothHeight = clamp(scene.height * .052, 24, 45);
    const width = clothHeight * 1.5;
    const start = mix(cleat.y - (clothHeight + 8) * (flags.length - 1), pulley.y + 7, ease(height));
    for (const [i, flag] of flags.entries()) {
      const flagY = start + i * (clothHeight + 8);
      const t = clamp((flagY - pulley.y) / (cleat.y - pulley.y));
      const anchor = mix(mix(pulley.x, bendX, t), mix(bendX, cleat.x, t), t);
      cloth(flag, anchor, flagY, width, clothHeight, clock * (2.4 + i * .04) - i * .62);
    }
  }
  pen.restore();
}

function drawFir() {
  if (!fir.naturalWidth) return;
  const { width, height } = scene;
  const treeWidth = Math.min(height * .64, width * .70);
  const treeHeight = treeWidth * fir.naturalHeight / fir.naturalWidth;
  const left = width - treeWidth * .42;
  const top = height - treeHeight * .96;
  pen.drawImage(fir, left, top, treeWidth, treeHeight);
}

function grassInBreeze(bounds, clock) {
  const { x, y, w, h } = bounds;
  const strokes = ['#6a843fa8', '#b7ac53c8', '#587338bc', '#c7bb71ac', '#3e6237b3'];
  for (let i = 0; i < 54; i++) {
    const col = ((i * 31 + 10) % 71) / 71;
    const row = ((i * 11 + 3) % 37) / 37;
    const px = x + w * col;
    if (px < -8 || px > scene.width + 8) continue;
    const py = y + h * (.896 + row * .108);
    const blade = scene.height * (.013 + (i % 8) * .003);
    const sway = Math.sin(clock * 1.16 + col * 9 + row * 2) * blade * .23;
    pen.beginPath();
    pen.moveTo(px, py);
    pen.quadraticCurveTo(px - blade * .2, py - blade * .62, px - blade * .44 + sway, py - blade);
    pen.strokeStyle = strokes[i % strokes.length];
    pen.lineWidth = .55 + (i % 4) * .22;
    pen.stroke();
  }
}

function paintNightLights(bounds, twilight, clock) {
  const amount = ease(clamp((twilight - .1) / .72));
  if (!amount) return;
  const { x, y, w, h, background } = bounds;
  const unit = clamp(h / 725, .7, 2.2);
  pen.save();
  pen.globalCompositeOperation = 'screen';

  if (background.waterGlow) {
    const [u, v, size, color] = background.waterGlow;
    const radius = w * size;
    pen.save();
    pen.translate(x + w * u, y + h * v);
    pen.scale(1, .15);
    const wash = pen.createRadialGradient(0, 0, 0, 0, 0, radius);
    wash.addColorStop(0, `rgba(${color},${amount * .23})`);
    wash.addColorStop(1, `rgba(${color},0)`);
    pen.fillStyle = wash;
    pen.fillRect(-radius, -radius, radius * 2, radius * 2);
    pen.restore();
  }

  for (const [u, v, waterStart, strength] of background.shoreLights ?? []) {
    const px = x + w * u;
    const py = y + h * v;
    const radius = 5 * unit * strength;
    const halo = pen.createRadialGradient(px, py, 0, px, py, radius);
    halo.addColorStop(0, `rgba(255,200,115,${amount * strength * .66})`);
    halo.addColorStop(1, 'rgba(255,179,107,0)');
    pen.fillStyle = halo;
    pen.fillRect(px - radius, py - radius, radius * 2, radius * 2);
    pen.fillStyle = `rgba(255,220,159,${amount * strength * .91})`;
    pen.fillRect(px - .9 * unit, py - .75 * unit, 1.8 * unit, 1.5 * unit);
    if (waterStart == null) continue;

    for (let ripple = 0; ripple < 9; ripple++) {
      const spread = 1 - ripple / 9;
      const drift = Math.sin(clock * .75 + ripple * 1.6 + u * 30);
      const length = (1.5 + ripple * .6 + drift) * unit * strength;
      const row = y + h * waterStart + ripple * unit * 1.65;
      pen.fillStyle = `rgba(255,193,114,${amount * strength * spread * .40})`;
      pen.fillRect(px + drift * unit - length / 2, row, length, .9 * unit);
    }
  }

  for (const [u, v, strength = 1] of background.windows ?? []) {
    pen.fillStyle = `rgba(255,220,159,${amount * strength * .77})`;
    pen.fillRect(x + w * u - 1.05 * unit, y + h * v - .75 * unit, 2.1 * unit, 1.5 * unit);
  }
  pen.restore();
}

function moodAt(clock, background) {
  const phase = (clock - harbourOpening) % 138;
  const sunset = ease(clamp((phase - 13) / 27)) * (1 - ease(clamp((phase - 60) / 26))) *
    (background.sunsetWarmth ?? 1);
  const twilight = ease(clamp((phase - 55) / 24)) * (1 - ease(clamp((phase - 101) / 36)));
  return { sunset, twilight };
}

function moodLight(background, sunset, twilight) {
  if (sunset < .001 && twilight < .001) return;
  const { width, height } = scene;
  pen.save();
  pen.globalCompositeOperation = 'multiply';
  pen.fillStyle = `rgba(218,203,173,${sunset * .32})`;
  pen.fillRect(0, 0, width, height);
  pen.fillStyle = `rgba(${background.nightTint ?? '71,87,147'},${twilight * (background.nightDepth ?? .75)})`;
  pen.fillRect(0, 0, width, height);

  pen.globalCompositeOperation = 'soft-light';
  const glow = pen.createLinearGradient(0, 0, 0, height);
  glow.addColorStop(0, `rgba(195,109,118,${sunset * .55 + twilight * .16})`);
  glow.addColorStop(.48, `rgba(255,161,84,${sunset * .83})`);
  glow.addColorStop(.74, `rgba(255,191,105,${sunset * .53})`);
  glow.addColorStop(1, `rgba(63,52,79,${sunset * .44 + twilight * .28})`);
  pen.fillStyle = glow;
  pen.fillRect(0, 0, width, height);
  pen.globalCompositeOperation = 'screen';
  const haze = pen.createRadialGradient(width * .78, height * .38, 0, width * .78, height * .38, width * .55);
  haze.addColorStop(0, `rgba(223,142,77,${sunset * .25})`);
  haze.addColorStop(1, 'rgba(223,142,77,0)');
  pen.fillStyle = haze;
  pen.fillRect(0, 0, width, height);
  pen.restore();
}

const replyHistory = new Map();
const replyDuration = 7;

function startReply(ship, signal) {
  const previous = replyHistory.get(signal);
  const newRound = !previous?.unused.length;
  const unused = newRound ? signal.captions.filter((caption) => caption !== previous?.caption) : previous.unused;
  const [caption] = unused.splice(Math.floor(Math.random() * unused.length), 1);
  // Return the last caption to the pool after picking the first of the new round.
  if (newRound && previous) unused.push(previous.caption);
  replyHistory.set(signal, { caption, unused });

  scene.reply = {
    ship: ship.index,
    started: scene.clock - (scene.paused ? 1.25 : 0),
    signal, caption,
    announced: false,
  };
  replyFlags.replaceChildren(...signal.reply.map(flagThumbnail));
  replyText.textContent = caption;
  scene.onMessage('', '');
}

function considerShipReply(ships) {
  if (scene.reply && (scene.clock - scene.reply.started >= replyDuration ||
      !ships.some((ship) => ship.index === scene.reply.ship))) {
    scene.reply = null;
  }
  const active = scene.activeSignal;
  if (!active || scene.reply) return;

  const ship = ships.findLast(({ available, index }) => available && !active.considered.has(index));
  if (!ship) return;
  const first = active.considered.size === 0;
  active.considered.add(ship.index);
  if (first || Math.random() < .33) startReply(ship, active.message);
}

function shipAnswer(ship, poleX) {
  if (!scene.reply || ship?.index !== scene.reply.ship) {
    replyBubble.style.opacity = 0;
    return;
  }
  const elapsed = scene.clock - scene.reply.started;
  const lift = ease(clamp(elapsed / 1.05));
  const total = scene.reply.signal.reply.length;
  const height = clamp(Math.min(ship.height * (total > 2 ? .24 : .29), ship.width * .089), 4, 10);
  const mastY = ship.mastY + mix(ship.height * .34, 1, lift);
  for (const [i, flag] of scene.reply.signal.reply.entries()) {
    cloth(flag, ship.mastX, mastY + i * (height + 1), height * 1.45, height, scene.clock * 2.7 - i * .6);
  }
  if (elapsed >= 1.05 && !scene.reply.announced) {
    scene.reply.announced = true;
    const description = replyBubble.hidden
      ? scene.reply.signal.reply.map((flag) => flag === 'answer' ? 'Answering pennant' : nameOf(flag)).join(', ')
      : scene.reply.caption;
    scene.onMessage('', `Ship's reply. ${description}`);
  }
  if (replyBubble.hidden) return;
  const bubbleWidth = replyBubble.offsetWidth;
  const flagSpan = total * (height + 1);
  const left = ship.mastX - bubbleWidth - 13;
  const right = ship.mastX + 14;
  const besideLeft = ship.mastX < poleX;
  const preferred = besideLeft ? left : right;
  const limit = scene.width - bubbleWidth - 12;
  const compact = scene.width < 540;
  const besideShip = preferred >= 12 && preferred <= limit ? preferred : (besideLeft ? right : left);
  const x = clamp(compact ? ship.x - bubbleWidth / 2 : besideShip, 12, limit);
  const bottom = compact ? ship.waterline + replyBubble.offsetHeight + 11 : ship.mastY - Math.max(13, flagSpan * .37);
  replyBubble.style.left = `${x}px`;
  replyBubble.style.top = `${bottom}px`;
  replyBubble.style.opacity = ease(clamp((elapsed - 1) * 2.4)) * ease(clamp((replyDuration - elapsed) * 1.7));
}

function advanceHoist(dt) {
  const line = scene.hoist;
  if (line.phase === 'lower') {
    line.height = Math.max(0, line.height - dt * 1.42);
    if (line.height === 0) {
      line.flags = line.target;
      line.phase = line.flags.length ? 'raise' : 'still';
    }
  } else if (line.phase === 'raise') {
    line.height = Math.min(1, line.height + dt * .87);
    if (line.height === 1) {
      line.phase = 'still';
      const message = guide.find((signal) => matches(line.flags, signal)) ?? unrecognisedSignal;
      scene.activeSignal = { message, considered: new Set() };
      const letters = line.flags.map(nameOf).join(', ');
      scene.onMessage('Waiting for a ship', `${letters} raised. Waiting for a ship.`);
    }
  }
}

function setHoist(flags) {
  const current = scene.hoist;
  current.target = [...flags];
  scene.activeSignal = null;
  scene.reply = null;
  if (current.height > 0 && current.flags.length) {
    current.phase = 'lower';
  } else {
    current.flags = current.target;
    current.phase = current.flags.length ? 'raise' : 'still';
  }
  scene.onMessage(flags.length ? 'Raising flags' : '', flags.length ? 'Raising flags.' : 'Flags lowered.');
  scheduleFrame();
}

function repaint(timestamp) {
  scene.frame = 0;
  const dt = scene.lastTick === null ? 0 : clamp((timestamp - scene.lastTick) / 1000, 0, .05);
  scene.lastTick = timestamp;
  const running = !scene.paused;
  if (running) {
    scene.clock += dt;
    scene.trafficClock += dt * trafficRate(scene.width / Math.max(1, scene.height));
  }
  advanceHoist(reduceMotion.matches ? 3 : dt);
  const bounds = frameGeometry();
  const ships = shipsAt(bounds, scene.trafficClock);
  const { sunset, twilight } = moodAt(scene.clock, bounds.background);
  considerShipReply(ships);

  pen.setTransform(scene.density, 0, 0, scene.density, 0, 0);
  pen.fillStyle = '#527981';
  pen.fillRect(0, 0, scene.width, scene.height);
  if (bounds.image.naturalWidth) pen.drawImage(bounds.image, bounds.x, bounds.y, bounds.w, bounds.h);
  paintNightLights(bounds, twilight, scene.clock);
  pen.save();
  clipBehindHillside(bounds);
  waterShimmer(bounds, scene.clock);
  ships.forEach((ship) => drawShip(ship, scene.clock));
  shipAnswer(ships.find((ship) => ship.index === scene.reply?.ship), polePosition(bounds).x);
  pen.restore();
  drawPole(bounds, scene.clock);
  if (bounds.background.foregroundTree) {
    drawFir();
    grassInBreeze(bounds, scene.clock);
  }
  moodLight(bounds.background, sunset, twilight);
  if (running || scene.hoist.phase !== 'still') scheduleFrame();
  else scene.lastTick = null;
}

function scheduleFrame() {
  if (!scene.frame) scene.frame = requestAnimationFrame(repaint);
}

function togglePause(value) {
  scene.paused = value;
  scene.lastTick = null;
  scheduleFrame();
}

const sceneResize = new ResizeObserver(measure);
sceneResize.observe(canvas);
for (const asset of [...Object.values(backgroundImages), mast, fir, ...Object.values(shipArt).map(({ image }) => image)]) {
  asset.addEventListener('load', scheduleFrame);
}
