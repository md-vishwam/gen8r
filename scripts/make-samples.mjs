// Draws stand-in "customer photos" for the mock, so no real photo is needed to
// walk the path. Real photos uploaded on the photo step replace them.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const W = 1200;
const H = 1500;
const OUT = join(process.cwd(), "public", "samples");

let seed = 7;
function random() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
const pick = (list) => list[Math.floor(random() * list.length)];
const range = (count, draw) => Array.from({ length: count }, (_, index) => draw(index)).join("");

const frame = (ground, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <filter id="soft"><feGaussianBlur stdDeviation="6"/></filter>
  <filter id="far"><feGaussianBlur stdDeviation="28"/></filter>
  <radialGradient id="vignette" cx="50%" cy="45%" r="75%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="0.28"/></radialGradient>
  ${ground.defs}
</defs>
<rect width="100%" height="100%" fill="url(#ground)"/>
${body}
<rect width="100%" height="100%" fill="url(#vignette)"/>
</svg>`;

const ground = (from, to) => ({ defs: `<linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>` });

const blooms = (count, palette, place) =>
  range(count, (index) => {
    const { x, y } = place(index);
    const size = 26 + random() * 46;
    return `<circle cx="${x}" cy="${y}" r="${size}" fill="${pick(palette)}" opacity="${0.78 + random() * 0.22}"/><circle cx="${x - size * 0.2}" cy="${y - size * 0.2}" r="${size * 0.35}" fill="#fff" opacity="0.18"/>`;
  });

const FLORAL = ["#E8A3B0", "#F4C9B4", "#D9647A", "#F2E3D0", "#7FA37A", "#B24A63"];
const MARIGOLD = ["#F2A21E", "#E8791C", "#F6C445", "#D95B13"];

const scenes = {
  "floral-arch": frame(ground("#F3E6DA", "#D9C2AE"), `
    <rect x="0" y="1180" width="${W}" height="320" fill="#B79880"/>
    <g filter="url(#far)">${blooms(18, FLORAL, () => ({ x: random() * W, y: 200 + random() * 300 }))}</g>
    ${blooms(70, FLORAL, (index) => { const angle = Math.PI * (index / 69); return { x: 600 - Math.cos(angle) * 380 + (random() - 0.5) * 70, y: 1180 - Math.sin(angle) * 760 + (random() - 0.5) * 70 }; })}
    ${blooms(14, FLORAL, () => ({ x: 200 + random() * 60, y: 900 + random() * 280 }))}
    ${blooms(14, FLORAL, () => ({ x: 940 + random() * 60, y: 900 + random() * 280 }))}
    <rect x="470" y="1040" width="260" height="26" rx="8" fill="#F7EFE6"/><rect x="490" y="1066" width="16" height="120" fill="#C9A77C"/><rect x="694" y="1066" width="16" height="120" fill="#C9A77C"/>`),
  "evening-lights": frame(ground("#16233B", "#0B1220"), `
    <g filter="url(#far)">${range(40, () => `<circle cx="${random() * W}" cy="${random() * 900}" r="${30 + random() * 50}" fill="${pick(["#F6C76B", "#F2A64A", "#FFE2A8"])}" opacity="${0.25 + random() * 0.4}"/>`)}</g>
    ${range(5, (row) => range(16, (index) => `<circle cx="${40 + index * 76 + (random() - 0.5) * 10}" cy="${150 + row * 120 + Math.sin(index / 2.4) * 44}" r="13" fill="#FFE2A8"/><circle cx="${40 + index * 76}" cy="${150 + row * 120 + Math.sin(index / 2.4) * 44}" r="34" fill="#F6C76B" opacity="0.25" filter="url(#soft)"/>`))}
    <ellipse cx="600" cy="1240" rx="520" ry="150" fill="#F2E9DC"/><ellipse cx="600" cy="1230" rx="520" ry="150" fill="#FBF5EC"/>
    ${range(6, (index) => `<rect x="${250 + index * 130}" y="${1040 + (index % 2) * 30}" width="26" height="150" rx="10" fill="#F7EBD6"/><ellipse cx="${263 + index * 130}" cy="${1030 + (index % 2) * 30}" rx="12" ry="24" fill="#FFC56B"/><circle cx="${263 + index * 130}" cy="${1030 + (index % 2) * 30}" r="60" fill="#F6C76B" opacity="0.2" filter="url(#soft)"/>`)}`),
  "table-setting": frame(ground("#EFE7DC", "#E3D6C5"), `
    ${range(4, (index) => { const x = 330 + (index % 2) * 540; const y = 430 + Math.floor(index / 2) * 640; return `<circle cx="${x}" cy="${y}" r="210" fill="#C9A45C"/><circle cx="${x}" cy="${y}" r="196" fill="#FBF8F2"/><circle cx="${x}" cy="${y}" r="120" fill="#F3ECE0"/><rect x="${x + 240}" y="${y - 150}" width="12" height="300" rx="6" fill="#C9A45C"/><rect x="${x - 252}" y="${y - 150}" width="12" height="300" rx="6" fill="#C9A45C"/>`; })}
    ${blooms(26, FLORAL, () => ({ x: 520 + random() * 160, y: 180 + random() * 1140 }))}
    ${range(5, (index) => `<circle cx="600" cy="${260 + index * 250}" r="26" fill="#FFF3D6"/><circle cx="600" cy="${260 + index * 250}" r="60" fill="#F6C76B" opacity="0.25" filter="url(#soft)"/>`)}`),
  "garland-swing": frame(ground("#F6E4E0", "#E8C9C2"), `
    <rect x="0" y="1220" width="${W}" height="280" fill="#7A5A44"/>
    <g filter="url(#far)">${blooms(16, ["#7FA37A", "#A8C3A0", "#F2E3D0"], () => ({ x: random() * W, y: random() * 300 }))}</g>
    <rect x="322" y="0" width="14" height="980" fill="#C9A45C"/><rect x="864" y="0" width="14" height="980" fill="#C9A45C"/>
    ${blooms(34, MARIGOLD.concat(FLORAL.slice(0, 3)), (index) => ({ x: (index % 2 ? 329 : 871) + (random() - 0.5) * 30, y: 30 + Math.floor(index / 2) * 56 }))}
    <rect x="260" y="960" width="680" height="54" rx="16" fill="#8B5E3C"/><rect x="290" y="880" width="620" height="90" rx="30" fill="#D9647A"/><rect x="330" y="850" width="200" height="110" rx="30" fill="#F2E3D0"/><rect x="670" y="850" width="200" height="110" rx="30" fill="#F6C445"/>
    ${blooms(22, MARIGOLD, () => ({ x: 180 + random() * 840, y: 1250 + random() * 120 }))}`),
  "stage-drapes": frame(ground("#3B1F4A", "#1E1028"), `
    <g filter="url(#far)">${range(14, () => `<circle cx="${random() * W}" cy="${random() * 500}" r="60" fill="#F6C76B" opacity="0.3"/>`)}</g>
    <rect x="120" y="1160" width="960" height="60" fill="#C9A45C"/><rect x="60" y="1220" width="1080" height="280" fill="#5A2E6B"/>
    ${range(4, (index) => `<rect x="${170 + index * 280}" y="300" width="24" height="870" fill="#E7C987"/>`)}
    ${range(3, (index) => `<path d="M ${194 + index * 280} 310 Q ${322 + index * 280} 620 ${450 + index * 280} 310 Z" fill="${["#F4C9B4", "#FBF5EC", "#E8A3B0"][index]}" opacity="0.92"/>`)}
    ${blooms(44, MARIGOLD.concat(["#FBF5EC"]), () => ({ x: 150 + random() * 900, y: 250 + random() * 90 }))}
    <rect x="430" y="980" width="340" height="170" rx="40" fill="#B24A63"/><rect x="460" y="900" width="280" height="110" rx="40" fill="#D9647A"/>`),
  "sweet-tray": frame(ground("#F8EBDD", "#EBD3BC"), `
    <ellipse cx="600" cy="800" rx="520" ry="520" fill="#C9A45C"/><ellipse cx="600" cy="790" rx="490" ry="490" fill="#FBF5EC"/>
    ${range(23, (index) => { const ring = index < 8 ? 150 : 350; const count = index < 8 ? 8 : 15; const angle = (index % count) / count * Math.PI * 2; const x = 600 + Math.cos(angle) * ring; const y = 790 + Math.sin(angle) * ring; const fill = pick(["#F2A21E", "#E8A3B0", "#D9A441", "#F6E2B8", "#8FB37E"]); return `<circle cx="${x}" cy="${y + 8}" r="62" fill="#000" opacity="0.12" filter="url(#soft)"/><circle cx="${x}" cy="${y}" r="58" fill="${fill}"/><circle cx="${x - 16}" cy="${y - 18}" r="16" fill="#fff" opacity="0.35"/><circle cx="${x}" cy="${y}" r="9" fill="#B24A63"/>`; })}
    <circle cx="600" cy="790" r="70" fill="#F6C445"/><circle cx="600" cy="790" r="26" fill="#B24A63"/>
    ${blooms(10, FLORAL, () => ({ x: 80 + random() * 180, y: 80 + random() * 200 }))}`),
  "marigold-door": frame(ground("#F2D9B8", "#D8B58A"), `
    <rect x="300" y="240" width="600" height="1260" rx="300" fill="#6B3F2A"/><rect x="340" y="290" width="520" height="1210" rx="260" fill="#8B5E3C"/><rect x="590" y="330" width="20" height="1170" fill="#6B3F2A"/>
    ${range(9, (strand) => blooms(18, MARIGOLD, (index) => ({ x: 280 + strand * 80 + Math.sin(index / 3 + strand) * 10, y: 190 + index * 44 * (1 - Math.abs(strand - 4) * 0.13) })))}
    ${blooms(40, MARIGOLD.concat(["#7FA37A"]), () => ({ x: 240 + random() * 720, y: 150 + random() * 90 }))}
    <rect x="0" y="1400" width="${W}" height="100" fill="#B38D66"/>`),
  "centrepiece": frame(ground("#EEF1EA", "#D5DDCF"), `
    <g filter="url(#far)">${blooms(14, ["#A8C3A0", "#F2E3D0", "#E8A3B0"], () => ({ x: random() * W, y: random() * 500 }))}</g>
    <rect x="0" y="1150" width="${W}" height="350" fill="#F7F3EC"/>
    <path d="M 500 1180 Q 480 900 540 760 L 660 760 Q 720 900 700 1180 Z" fill="#DCE6EA" opacity="0.9"/><path d="M 520 1180 Q 505 950 550 800 L 580 800 Q 545 950 560 1180 Z" fill="#fff" opacity="0.5"/>
    ${range(9, (index) => `<rect x="${596 + (index - 4) * 12}" y="${420 + Math.abs(index - 4) * 30}" width="8" height="${360 - Math.abs(index - 4) * 30}" fill="#6E8F68" transform="rotate(${(index - 4) * 6} 600 780)"/>`)}
    ${blooms(46, FLORAL, () => { const angle = random() * Math.PI * 2; const radius = random() * 250; return { x: 600 + Math.cos(angle) * radius, y: 440 + Math.sin(angle) * radius * 0.8 }; })}`),
};

mkdirSync(OUT, { recursive: true });
for (const [name, svg] of Object.entries(scenes)) {
  await sharp(Buffer.from(svg)).jpeg({ quality: 84 }).toFile(join(OUT, `${name}.jpg`));
  console.log("drew", name);
}
