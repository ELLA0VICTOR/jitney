/**
 * A picture for every Stellar account: a small world drawn from the account's address. The same
 * address gives the same world on any device, with no server, no upload and no fee.
 */
type Colour = [number, number, number];
type Palette = [sea: Colour, land: Colour, high: Colour, cloud: Colour];

const colour = (hex: string): Colour => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as Colour;
const PALETTES = [
  ["#14222e", "#3f5b66", "#a9a491", "#e9e4d6"], ["#2a1712", "#7d3f26", "#c98a55", "#f0d9b5"], ["#1a1f16", "#4d5a34", "#a59a5c", "#e6dfc0"],
  ["#1c1b24", "#4b4a66", "#9a90a6", "#e4dfe6"], ["#231a0c", "#7a5a1c", "#d0a13a", "#f4e6bd"], ["#101d1f", "#2c5a58", "#8fb0a0", "#e5ece2"],
  ["#22130f", "#5e2f2a", "#a8695a", "#ecd2c4"], ["#161a22", "#33455f", "#7f97b0", "#e3e9ee"], ["#1f1d1a", "#5b564d", "#a39c8d", "#ece7dc"],
  ["#0f1a26", "#1f4b6e", "#c2b280", "#f3efe2"], ["#26180f", "#8a5a34", "#dcb88a", "#f7ecd8"], ["#1b1420", "#573a5c", "#b08a9c", "#eadbe0"],
].map((palette) => palette.map(colour) as Palette);

function seedOf(text: string): number {
  let value = 2_166_136_261;
  for (const letter of text) value = Math.imul(value ^ letter.charCodeAt(0), 16_777_619);
  return value >>> 0;
}

/** Repeatable random numbers from one seed. */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const mix = (from: number, to: number, share: number) => from + (to - from) * share;
const mixColour = (from: Colour, to: Colour, share: number) => from.map((value, at) => mix(value, to[at] as number, share)) as Colour;
const clamp = (value: number) => Math.min(1, Math.max(0, value));
function smooth(from: number, to: number, value: number): number {
  const share = clamp((value - from) / (to - from));
  return share * share * (3 - 2 * share);
}

type Noise = (x: number, y: number, z: number) => number;

function noiseFrom(random: () => number): Noise {
  const order = new Uint8Array(512);
  for (let at = 0; at < 256; at += 1) order[at] = at;
  for (let at = 255; at > 0; at -= 1) {
    const other = Math.floor(random() * (at + 1));
    [order[at], order[other]] = [order[other] as number, order[at] as number];
  }
  for (let at = 0; at < 256; at += 1) order[at + 256] = order[at] as number;
  const pick = (at: number) => order[at] as number;
  const corner: Noise = (x, y, z) => pick(pick(pick(x & 255) + (y & 255)) + (z & 255)) / 255;
  const ease = (value: number) => value * value * (3 - 2 * value);
  return (x, y, z) => {
    const [X, Y, Z] = [Math.floor(x), Math.floor(y), Math.floor(z)];
    const [u, v, w] = [ease(x - X), ease(y - Y), ease(z - Z)];
    const plane = (depth: number) => mix(
      mix(corner(X, Y, depth), corner(X + 1, Y, depth), u),
      mix(corner(X, Y + 1, depth), corner(X + 1, Y + 1, depth), u), v);
    return mix(plane(Z), plane(Z + 1), w);
  };
}

function layered(noise: Noise, x: number, y: number, z: number, octaves: number): number {
  let [sum, weight, total] = [0, 0.5, 0];
  for (let octave = 0; octave < octaves; octave += 1) {
    sum += weight * noise(x, y, z);
    total += weight;
    [x, y, z] = [x * 2.03 + 7, y * 2.03 + 3, z * 2.03 + 11];
    weight *= 0.52;
  }
  return sum / total;
}

const EDGE = 0.985;

function draw(address: string, size: number): string {
  const random = randomFrom(seedOf(address));
  const [sea, land, high, cloud] = PALETTES[Math.floor(random() * PALETTES.length)] as Palette;
  const noise = noiseFrom(random);
  const large = size > 200;
  const kind = Math.floor(random() * 3);
  const tilt = (random() - 0.5) * 1.5;
  const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
  const scale = 1.5 + random() * 1.3;
  const level = 0.42 + random() * 0.16;
  const bands = 2.4 + random() * 2.6;
  const cloudy = random();
  const start = random() * 40;
  const angle = -2.5 + random() * 0.9;
  const light = [Math.cos(angle) * 0.72, Math.sin(angle) * 0.72, 0.69] as const;
  const octaves = large ? 6 : 4;
  const shade = large ? 0.26 : 0.5;

  /** The ground at one point: continents, bands of gas, or cracked rock. */
  const ground = (X: number, Y: number, z: number): Colour => {
    if (kind === 0) {
      const height = layered(noise, X * scale + start, Y * scale, z * scale, octaves);
      const rough = layered(noise, X * 5 + start, Y * 5, z * 5 + 9, 3);
      if (Math.abs(Y) > 0.8 + (rough - 0.5) * 0.25) return cloud;
      return height < level
        ? mixColour(sea, land, smooth(level - 0.16, level, height) * 0.55)
        : mixColour(land, high, smooth(level, level + 0.2, height + (rough - 0.5) * 0.12));
    }
    if (kind === 1) {
      const swirl = layered(noise, X * 1.7 + start, Y * 4, z * 1.7, octaves);
      const band = Y * bands + (swirl - 0.5) * 1.5;
      const height = noise(start, band * 1.6 + 40, 1.5) * 0.62 + noise(start + 9, band * 4.3 + 40, 2.5) * 0.26 + swirl * 0.24;
      return height > 0.74
        ? mixColour(high, cloud, smooth(0.74, 1.02, height) * 0.7)
        : mixColour(land, high, smooth(0.22, 0.86, height));
    }
    const height = layered(noise, X * scale * 1.4 + start, Y * scale * 1.4, z * scale * 1.4, octaves);
    const crack = Math.abs(layered(noise, X * 2.1, Y * 2.1 + start, z * 2.1, 5) - 0.5) * 2;
    const rock = mixColour(land, high, smooth(0.26, 0.74, height));
    return crack < 0.05 ? mixColour(rock, sea, (1 - crack / 0.05) * 0.5) : rock;
  };

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const pen = canvas.getContext("2d");
  if (!pen) return "";
  const image = pen.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const x = (((column + 0.5) / size) * 2 - 1) / EDGE;
      const y = (((row + 0.5) / size) * 2 - 1) / EDGE;
      const distance = x * x + y * y;
      if (distance > 1.06) continue;
      const z = Math.sqrt(Math.max(0, 1 - distance));
      const X = x * cos - y * sin;
      const Y = x * sin + y * cos;
      let point = ground(X, Y, z);
      if (kind !== 1 && cloudy > 0.35) {
        point = mixColour(point, cloud, smooth(0.54, 0.74, layered(noise, X * 2.4 + 60, Y * 5.5 + start, z * 2.4, 4)) * 0.8);
      }
      const grey = point[0] * 0.3 + point[1] * 0.59 + point[2] * 0.11;
      const facing = x * light[0] + y * light[1] + z * light[2];
      const lit = shade + (1.2 - shade) * smooth(-0.35, 0.95, facing);
      const rim = (1 - z) ** 3 * smooth(0, 0.6, facing) * (large ? 0.35 : 0.12);
      const at = (row * size + column) * 4;
      point.forEach((value, channel) => {
        image.data[at + channel] = Math.min(255, mix(value, grey, 0.22) * lit + (cloud[channel] as number) * rim);
      });
      image.data[at + 3] = clamp((1 - Math.sqrt(distance)) * size * 0.5 * EDGE + 0.5) * 255;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

const pictures = new Map<string, string>();
const waiting: { key: string; address: string; size: number; show: (source: string) => void }[] = [];
let timer = 0;

/** Paints a few pictures at a time, so that a long list never blocks the page. */
function paint() {
  timer = 0;
  const end = performance.now() + 12;
  while (waiting.length && performance.now() < end) {
    const job = waiting.shift();
    if (!job) break;
    const picture = pictures.get(job.key) ?? draw(job.address, job.size);
    pictures.set(job.key, picture);
    job.show(picture);
  }
  if (waiting.length) timer = window.setTimeout(paint, 4);
}

const keyOf = (address: string, size: number) => `${address}.${size}`;
export const paintedWorld = (address: string, size: number) => pictures.get(keyOf(address, size));

/** Calls `show` once the picture is ready. Returns a way to stop waiting. */
export function requestWorld(address: string, size: number, show: (source: string) => void): () => void {
  const job = { key: keyOf(address, size), address, size, show };
  waiting.push(job);
  if (!timer) timer = window.setTimeout(paint, 0);
  return () => {
    const at = waiting.indexOf(job);
    if (at >= 0) waiting.splice(at, 1);
  };
}
