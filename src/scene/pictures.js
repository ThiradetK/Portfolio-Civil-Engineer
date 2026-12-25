// Pictures drawn with the 2D canvas: what the screens in the building show, and a spray of leaves.
import * as THREE from "three";

const GOLD = "#e3a857", INK = "#dfe5ea", QUIET = "#5c6b78", DEEP = "#0e1a26", GREEN = "#58c08a", RED = "#e2604c";

// The order matches SCREEN in building/furnish.js. No real project data on any of them.
const SCREENS = [
  function gantt(g, w, h) {
    title(g, "PROGRAMME");
    for (let i = 0; i < 12; i++) line(g, 120 + i * 30, 44, 120 + i * 30, h - 14, "#1f3142");
    for (let i = 0; i < 13; i++) {
      const y = 54 + i * 14, start = 120 + i * 21 + (i % 3) * 8, long = 60 + ((i * 37) % 60);
      box(g, 16, y, 60 + ((i * 23) % 34), 5, QUIET);
      box(g, start, y - 1, long, 8, i % 4 === 1 ? GOLD : "#3f7fae");
      box(g, start, y - 1, long * Math.max(1 - i * 0.08, 0), 8, i % 4 === 1 ? "#f3cf92" : "#8cc3e8");
    }
    line(g, 268, 40, 268, h - 10, RED, 2);
  },
  function curve(g, w, h) {
    title(g, "S-CURVE");
    for (let i = 0; i < 6; i++) line(g, 40, 50 + i * 32, w - 16, 50 + i * 32, "#1f3142");
    const plan = (t) => h - 34 - 160 * (t * t * (3 - 2 * t));
    for (let i = 0; i < 18; i++) {
      const t = i / 17;
      box(g, 44 + i * 25, h - 30 - 70 * Math.sin(t * Math.PI), 14, 70 * Math.sin(t * Math.PI), "#25425a");
    }
    path(g, 60, (t) => [44 + t * (w - 70), plan(t)], "#8cc3e8", 3);
    path(g, 40, (t) => [44 + t * 0.62 * (w - 70), plan(t * 0.62) + 6 * Math.sin(t * 7)], GOLD, 4);
  },
  function plan(g, w, h) {
    title(g, "PLAN");
    g.strokeStyle = INK;
    g.lineWidth = 3;
    g.strokeRect(70, 54, 370, 180);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) box(g, 70 + i * 123 - 5, 54 + j * 90 - 5, 10, 10, GOLD);
    for (let i = 0; i < 4; i++) line(g, 70 + i * 123, 36, 70 + i * 123, h - 8, QUIET, 1, [8, 5]);
    for (let j = 0; j < 3; j++) line(g, 44, 54 + j * 90, w - 44, 54 + j * 90, QUIET, 1, [8, 5]);
    g.strokeRect(70, 54, 74, 96);
    g.strokeRect(210, 100, 110, 84);
    line(g, 210, 100, 320, 184, QUIET);
    line(g, 320, 100, 210, 184, QUIET);
  },
  function section(g, w) {
    title(g, "SECTION");
    for (let i = 0; i < 7; i++) box(g, i > 2 && i < 6 ? 90 : 120, 60 + (6 - i) * 25, i > 2 && i < 6 ? 330 : 270, 5, INK);
    for (const x of [130, 210, 290, 375]) box(g, x, 62, 7, 150, "#9fb0bd");
    line(g, 60, 214, w - 60, 214, GOLD, 3);
    for (const x of [130, 210, 290, 375]) for (const d of [-8, 8]) box(g, x + d, 220, 4, 28, QUIET);
  },
  function sheet(g, w) {
    title(g, "COST REPORT");
    for (let r = 0; r < 12; r++) for (let c = 0; c < 6; c++) {
      box(g, 14 + c * 82, 46 + r * 17, 78, 15, r ? (r % 2 ? "#152536" : "#1a2c3f") : "#2f5877");
      if (r) box(g, 22 + c * 82, 51 + r * 17, 20 + ((r * 31 + c * 17) % 44), 5, c === 5 && r % 4 === 0 ? RED : c ? INK : GOLD);
    }
    box(g, w - 90, 12, 70, 14, GREEN);
  },
  function wire(g) {
    title(g, "MODEL");
    const p = (x, y, z) => [250 + (x - z) * 15, 214 - y * 19 - (x + z) * 6];
    for (let y = 0; y < 7; y++) {
      const d = y > 2 && y < 6 ? 8 : 6;
      const c = [p(0, y, 0), p(9, y, 0), p(9, y, d), p(0, y, d)];
      c.forEach((a, i) => line(g, ...a, ...c[(i + 1) % 4], y > 2 && y < 6 ? GOLD : "#7fb4d8", 1.6));
    }
    for (const [x, z] of [[0, 0], [3, 0], [6, 0], [9, 0], [0, 6], [3, 6], [6, 6], [9, 6]]) line(g, ...p(x, 0, z), ...p(x, 6, z), INK, 1.4);
  },
  function status(g, w) {
    title(g, "PROJECT STATUS");
    [[GREEN, 0.92], [GOLD, 0.64], ["#8cc3e8", 0.78]].forEach(([colour, share], i) => {
      const x = 90 + i * 165;
      ring(g, x, 116, 46, 1, "#22384c");
      ring(g, x, 116, 46, share, colour);
      box(g, x - 22, 112, 44, 8, INK);
      box(g, x - 34, 184, 68, 7, QUIET);
    });
    for (let i = 0; i < 3; i++) box(g, 24, 206 + i * 14, (w - 48) * (0.5 + i * 0.2), 7, i ? QUIET : GOLD);
  },
  function site(g, w, h) {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#274a68");
    sky.addColorStop(1, "#e0a05c");
    box(g, 0, 0, w, h, sky);
    box(g, 0, 206, w, 50, "#2b2620");
    for (let i = 0; i < 6; i++) box(g, 190, 180 - i * 24, 170, 6, "#14181c");
    for (let i = 0; i < 5; i++) box(g, 196 + i * 38, 60, 6, 148, "#14181c");
    line(g, 110, 208, 110, 24, "#14181c", 5); // tower crane
    line(g, 60, 40, 330, 40, "#14181c", 4);
    line(g, 110, 20, 330, 40, "#14181c", 2);
    line(g, 280, 40, 280, 96, "#14181c", 2);
  },
];
const box = (g, x, y, w, h, fill) => {
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
};
const line = (g, x0, y0, x1, y1, colour, width = 1, dash = []) => {
  g.strokeStyle = colour;
  g.lineWidth = width;
  g.setLineDash(dash);
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
  g.setLineDash([]);
};
const path = (g, steps, at, colour, width) => {
  g.strokeStyle = colour;
  g.lineWidth = width;
  g.beginPath();
  for (let i = 0; i <= steps; i++) g.lineTo(...at(i / steps));
  g.stroke();
};
const ring = (g, x, y, r, share, colour) => {
  g.strokeStyle = colour;
  g.lineWidth = 14;
  g.beginPath();
  g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + share * 2 * Math.PI);
  g.stroke();
};
const title = (g, text) => {
  g.fillStyle = GOLD;
  g.font = "600 17px sans-serif";
  g.fillText(text, 16, 27);
};

const canvasOf = (w, h) => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext("2d")];
};

export function screensTexture() {
  const [canvas, g] = canvasOf(2048, 512);
  SCREENS.forEach((draw, i) => {
    g.save();
    g.translate((i % 4) * 512, Math.floor(i / 4) * 256);
    g.beginPath();
    g.rect(0, 0, 512, 256);
    g.clip();
    box(g, 0, 0, 512, 256, DEEP);
    draw(g, 512, 256);
    g.restore();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// A cluster of leaves on nothing: green tells leaves apart, alpha cuts them out.
export function leafTexture() {
  const [canvas, g] = canvasOf(256, 256);
  for (let i = 0; i < 130; i++) {
    const turn = i * 2.39996, reach = Math.sqrt((i + 0.5) / 130) * 112;
    g.save();
    g.translate(128 + Math.cos(turn) * reach, 128 + Math.sin(turn) * reach);
    g.rotate(turn * 1.7);
    const shade = 95 + ((i * 53) % 130);
    g.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
    g.beginPath();
    g.ellipse(0, 0, 15, 6, 0, 0, 2 * Math.PI);
    g.fill();
    g.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export function surfaceTexture({ size, data }) {
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}
