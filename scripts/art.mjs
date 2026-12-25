// Draws the fixed images in assets/. Run after editing: node scripts/art.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { SAILS, dolphin, jukung, measure, n, paragraph, rng, smooth, svg, text } from './lib.mjs';

const OUT = new URL('../assets/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const save = (name, markup) => writeFileSync(new URL(name, OUT), markup);
const NAVY = '#0A1258';

// ---------------------------------------------------------------- the stack

const LAYERS = [
  { title: 'What people touch', fill: '#3F62F0', names: ['TypeScript', 'Next.js', 'React', 'Vue', 'Tailwind', 'Flutter', 'Kotlin', 'React Native'] },
  { title: 'What answers them', fill: '#2B47CC', names: ['Rust', 'Go', 'Laravel', 'Node.js', 'PHP', 'Java', 'Python'] },
  { title: 'What remembers', fill: '#1A2E9C', names: ['PostgreSQL', 'MySQL', 'Redis', 'MongoDB', 'Supabase', 'SQLite'] },
  { title: 'What holds it all up', fill: '#0F1C69', names: ['Docker', 'Linux', 'Git', 'AWS', 'Cloudflare', 'Vercel'] },
];

function wave(y, amp, length, phase = 0) {
  const pts = [];
  for (let x = -80; x <= 1360; x += 20) pts.push([x, y + Math.sin((x / length) * Math.PI * 2 + phase) * amp]);
  return smooth(pts);
}

function depth() {
  const W = 1280;
  const surface = 150;
  const band = 215;
  const H = surface + band * 4 + 60;
  const lineX = 1150;
  const CYCLE = 14;
  let body = '';

  LAYERS.forEach((layer, i) => {
    const y = surface + band * i;
    body += `<path class="w" style="animation-delay:${-i * 1.7}s" d="M-80 ${H}${wave(y, i ? 5 : 8, i ? 420 : 210, i)}L1360 ${H}Z" fill="${layer.fill}"/>`;
  });

  LAYERS.forEach((layer, i) => {
    const y = surface + band * i;
    let names = '';
    const half = Math.ceil(layer.names.length / 2);
    [layer.names.slice(0, half), layer.names.slice(half)].forEach((list, row) => {
      let x = 56;
      for (const name of list) {
        names += text(name, { x, y: y + 122 + row * 62, size: 50, font: 'bold', fill: '#fff' });
        x += measure(name, 50, 'bold') + 38;
      }
    });
    // Each layer brightens as the lead line's weight reaches it.
    body += `<g>${text(layer.title, { x: 56, y: y + 58, size: 28, fill: '#C3D0FF' })}<g class="names" style="animation-delay:${[1.2, 2.2, 3.1, 4.2][i]}s">${names}</g></g>`;
  });

  const floor = [[-20, H - 30], [120, H - 44], [300, H - 22], [520, H - 38], [760, H - 18], [980, H - 40], [1150, H - 26], [1300, H - 46]];
  body += `<path d="M-20 ${H}${smooth(floor)}L1300 ${H}Z" fill="#FFC21A"/>`;

  const drop = band * 4 + 6;
  body += `<g class="lead"><path d="M${lineX} ${surface - drop}V${surface + 6}" stroke="#fff" stroke-width="3"/>` +
    `<path d="M${lineX - 13} ${surface + 4}H${lineX + 13}L${lineX + 20} ${surface + 40}H${lineX - 20}Z" fill="${SAILS.yellow}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></g>`;

  // Hides the rope while it is still wound up above the boat.
  const water = `<clipPath id="below"><rect x="0" y="${surface - 14}" width="${W}" height="${H}"/></clipPath>`;
  return svg({
    w: W, h: H, round: 14,
    title: `My stack by depth. ${LAYERS.map((l) => `${l.title}: ${l.names.join(', ')}.`).join(' ')}`,
    defs: water,
    css: '.w{animation:sway 6s ease-in-out infinite alternate}@keyframes sway{from{transform:translateX(-30px)}to{transform:translateX(30px)}}' +
      '.bob{animation:bob 4s ease-in-out infinite alternate}@keyframes bob{from{transform:rotate(-2.5deg)}to{transform:rotate(2.5deg)}}' +
      `.lead{transform:translateY(${drop - 40}px);animation:lead ${CYCLE}s cubic-bezier(.4,0,.6,1) infinite}@keyframes lead{0%,4%{transform:translateY(0)}46%,56%{transform:translateY(${drop - 40}px)}98%,100%{transform:translateY(0)}}` +
      `.names{animation:lit ${CYCLE}s ease-in-out infinite both}@keyframes lit{0%,24%,100%{opacity:.8}6%,14%{opacity:1}}`,
    body: `<rect width="${W}" height="${H}" fill="#C9D6FF"/><g clip-path="url(#below)">${body}</g><g transform="translate(${lineX - 8} ${surface - 4})"><g class="bob"><g transform="scale(1.12)">${jukung({ hull: NAVY })}</g></g></g>`,
  });
}

// ------------------------------------------------------------ project cards

const CW = 640;
const CH = 400;

function card({ name, line, bg, ink, art, css = '', defs = '', title }) {
  return svg({
    w: CW, h: CH, round: 12, css, defs, title: title ?? `${name}. ${line}`,
    body: `<rect width="${CW}" height="${CH}" fill="${bg}"/>${art}` +
      text(name, { x: 30, y: 316, size: 36, font: 'display', fill: ink }) +
      paragraph(line, { x: 30, y: 350, size: 24, font: 'text', fill: ink, width: CW - 60, lead: 30 }),
  });
}

// Kawal: supporters fill up until the 10,000 line, then the reply arrives.
function kawal() {
  let crowd = '';
  for (let r = 0; r < 6; r++) for (let q = 0; q < 26; q++) crowd += `<circle cx="${40 + q * 17}" cy="${70 + r * 30}" r="5.5"/>`;
  return card({
    name: 'Kawal', bg: '#C4145F', ink: '#fff',
    line: 'Petition backend in Rust. At 10,000 supporters, officials have to answer.',
    defs: '<clipPath id="fill"><rect class="fill" x="0" y="0" width="480" height="260"/></clipPath>',
    css: '.fill{animation:fill 8s linear infinite}@keyframes fill{0%{transform:translateX(-480px)}60%,100%{transform:none}}' +
      '.reply{transform-origin:510px 170px;animation:reply 8s ease-out infinite}@keyframes reply{0%,60%{transform:scale(0)}66%,96%{transform:scale(1)}100%{transform:scale(0)}}',
    art: `<g fill="#fff" opacity=".28">${crowd}</g><g fill="#fff" clip-path="url(#fill)">${crowd}</g>` +
      `<path d="M486 56V234" stroke="${SAILS.yellow}" stroke-width="5" stroke-linecap="round"/>` +
      text('10,000', { x: 486, y: 40, size: 26, font: 'bold', anchor: 'middle', fill: SAILS.yellow }) +
      `<g class="reply"><path d="M520 100H606A8 8 0 0 1 614 108V168A8 8 0 0 1 606 176H544L518 198V108Z" fill="${SAILS.yellow}"/><path d="M546 138L560 152L588 122" fill="none" stroke="#C4145F" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></g>`,
  });
}

// PgBouncer: a crowd of clients funnels into a handful of database connections.
function pgbouncer() {
  let lines = '';
  let dots = '';
  const clients = 22;
  for (let i = 0; i < clients; i++) {
    const y0 = 28 + i * 10.4;
    const lane = i % 4;
    const y1 = 107 + lane * 17;
    const d = `M30 ${n(y0)}C190 ${n(y0)} 200 ${y1} 330 ${y1}H520`;
    lines += `<path d="${d}"/>`;
    if (i % 2) dots += `<circle class="moving" r="5"><animateMotion dur="${n(2.6 + (i % 5) * 0.4)}s" begin="${n(-i * 0.47)}s" repeatCount="indefinite" path="${d}"/></circle>`;
  }
  return card({
    name: 'PgBouncer research', bg: '#0F1C69', ink: '#fff',
    line: 'My thesis: what connection pooling does to PostgreSQL, from 1 to 1,000 clients.',
    art: `<g fill="none" stroke="#6E8BFF" stroke-width="2">${lines}</g><g fill="${SAILS.yellow}">${dots}</g>` +
      `<path d="M318 90H346V176H318Z" fill="#fff"/>` +
      `<g fill="#fff"><path d="M520 84V182A46 16 0 0 0 612 182V84Z"/><ellipse cx="566" cy="84" rx="46" ry="16" fill="#C3D0FF"/></g>` +
      `<g fill="none" stroke="#0F1C69" stroke-width="4"><path d="M520 116A46 16 0 0 0 612 116M520 149A46 16 0 0 0 612 149"/></g>`,
  });
}

// RAJA Brawijaya: 850 committee members, ticked off one column at a time.
function raja() {
  const grid = (fill) => `<path fill="${fill}" d="${Array.from({ length: 850 }, (_, i) => `M${30 + Math.floor(i / 17) * 11.8 | 0} ${36 + (i % 17) * 12.4 | 0}h8v8h-8z`).join('')}"/>`;
  return card({
    name: 'RAJA Brawijaya', bg: '#FFC21A', ink: NAVY,
    line: 'Attendance and meals for the 850+ committee members of a campus event.',
    title: 'RAJA Brawijaya. Attendance and meals for the 850+ committee members of a campus event. One square per person.',
    defs: '<clipPath id="fill"><rect class="fill" width="640" height="260"/></clipPath>',
    css: '.fill{animation:fill 9s steps(50) infinite}@keyframes fill{0%{transform:translateX(-620px)}70%,100%{transform:none}}',
    art: `${grid('#E39C00')}<g clip-path="url(#fill)">${grid(NAVY)}</g>`,
  });
}

// DolTrip Lovina: the reason people get up before sunrise in North Bali.
function doltrip() {
  const look = { back: NAVY, belly: '#FFFFFF', eye: '#FFFFFF' };
  const swell = (y, fill, cls) => `<path class="${cls}" d="M-80 ${CH}${wave(y, 9, 180, y)}L1360 ${CH}Z" fill="${fill}"/>`;
  const leap = 'M150 330C210 60 400 40 490 330';
  return card({
    name: 'DolTrip Lovina', bg: '#FFB9C9', ink: '#fff',
    line: 'Booking for sunrise dolphin trips and snorkeling in North Bali.',
    css: '.a{animation:sway 5s ease-in-out infinite alternate}.b{animation:sway 6s ease-in-out infinite alternate-reverse}@keyframes sway{from{transform:translateX(-40px)}to{transform:translateX(30px)}}',
    art: `<circle cx="450" cy="190" r="120" fill="${SAILS.yellow}"/>${swell(200, '#7F9BFF', 'a')}` +
      `<g class="moving">${dolphin(look)}<animateMotion path="${leap}" dur="6s" repeatCount="indefinite" rotate="auto" calcMode="linear" keyPoints="0;1;1" keyTimes="0;.4;1"/></g>` +
      `<g class="still" transform="translate(310 130)">${dolphin(look)}</g>${swell(236, '#3557E8', 'b')}`,
  });
}

// Tini Salon: hair, combed.
function tini() {
  const colours = ['#0A1258', '#C4145F', '#FFC21A', '#0A1258', '#4E71FF'];
  let strands = '';
  for (let i = 0; i < 26; i++) {
    const o = i * 8.6;
    strands += `<path pathLength="1" style="animation-delay:${n(i * 0.05)}s" d="M-20 ${n(24 + o)}C130 ${n(-70 + o * 1.2)} 210 ${n(170 + o * 0.35)} 350 ${n(60 + o * 0.6)}S560 ${n(10 + o * 0.9)} 670 ${n(80 + o * 0.62)}" stroke="${colours[i % 5]}"/>`;
  }
  return card({
    name: 'Tini Salon', bg: '#FFD9E3', ink: NAVY,
    line: 'Beauty salon and training academy in Medan, open since 2003.',
    css: '.hair path{stroke-dasharray:1;animation:comb 7s ease-in-out infinite both}@keyframes comb{0%{stroke-dashoffset:1}35%,92%{stroke-dashoffset:0}100%{stroke-dashoffset:-1}}',
    art: `<g class="hair" fill="none" stroke-width="6" stroke-linecap="round">${strands}</g>`,
  });
}

// Desa Senggreng: rice terraces, with the 4 destinations and 4 businesses pinned.
function senggreng() {
  const rand = rng(4);
  const phase = [rand() * 6, rand() * 6, rand() * 6];
  const greens = ['#0B8F6C', '#0FA57D', '#23B98D', '#4ACBA0', '#7DDCB8', '#B5EDD5'];
  const terraces = greens.map((g, i) => {
    const pts = [];
    for (let a = 0; a <= 64; a++) {
      const t = (a / 64) * Math.PI * 2;
      const r = 1 + 0.16 * Math.sin(3 * t + phase[0]) + 0.1 * Math.sin(5 * t + phase[1]) + 0.05 * Math.sin(2 * t + phase[2]);
      const k = 1 - i * 0.155;
      pts.push(`${n(330 + Math.cos(t) * 390 * k * r)} ${n(130 + Math.sin(t) * 175 * k * r)}`);
    }
    return `<path d="M${pts.join('L')}Z" fill="${g}"/>`;
  }).join('');
  const pins = [[96, 120, 1], [190, 70, 0], [246, 176, 1], [318, 92, 0], [372, 200, 0], [430, 110, 1], [512, 176, 1], [566, 88, 0]]
    .map(([x, y, shop], i) => `<g transform="translate(${x} ${y})"><path class="pin" style="animation-delay:${n(i * 0.18)}s" d="M0 0C-6 -16 -17 -22 -17 -36A17 17 0 0 1 17 -36C17 -22 6 -16 0 0Z" fill="${shop ? '#FFC21A' : '#fff'}" stroke="${NAVY}" stroke-width="3"/></g>`).join('');
  return card({
    name: 'Desa Senggreng', bg: '#067055', ink: '#fff',
    line: 'A village portal that maps 4 destinations and 4 local businesses.',
    css: '.pin{animation:pin 7s cubic-bezier(.3,1.4,.5,1) infinite both}@keyframes pin{0%{transform:translateY(-240px)}9%,96%{transform:none}100%{transform:translateY(-240px)}}',
    defs: '<clipPath id="land"><rect width="640" height="262"/></clipPath>',
    art: `<g clip-path="url(#land)">${terraces}${pins}</g>`,
  });
}

// --------------------------------------------------------------- PageSpeed

// Glass fishing floats, filled to the score. Update these after a new test.
const PAGESPEED = [['Performance', 100], ['Accessibility', 100], ['Best practices', 100], ['SEO', 100]];

function pagespeed() {
  const W = 1280;
  const H = 390;
  const r = 104;
  const floats = PAGESPEED.map(([, score], i) => {
    const x = 175 + i * 310;
    const level = 2 * r * (1 - score / 100) - r + 16;
    return `<g transform="translate(${x} 158)"><g class="bob" style="animation-delay:${n(-i * 1.1)}s">` +
      `<circle r="${r}" fill="#0F1C69"/><g clip-path="url(#glass)"><g class="fill" style="animation-delay:${n(i * 0.25)}s"><g transform="translate(-640 ${n(level)})"><path class="slosh" d="M-80 260${wave(0, 7, 150, i)}L1360 260Z" fill="#00A37A"/></g></g></g>` +
      `<circle r="${r}" fill="none" stroke="#C9D6FF" stroke-width="7"/><path d="M-66 -46A80 80 0 0 1 -28 -75" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".85"/>` +
      `${text(String(score), { y: 28, size: 58, font: 'display', anchor: 'middle', fill: '#fff' })}</g></g>`;
  }).join('');
  return svg({
    w: W, h: H, round: 14,
    title: `PageSpeed Insights scores for baguswedanta.com. ${PAGESPEED.map(([l, s]) => `${l}: ${s}`).join(', ')}.`,
    defs: `<clipPath id="glass"><circle r="${r - 3}"/></clipPath>`,
    css: '.bob{animation:bob 4.5s ease-in-out infinite alternate}@keyframes bob{from{transform:translateY(-6px) rotate(-3deg)}to{transform:translateY(8px) rotate(3deg)}}' +
      '.fill{animation:fill 2.6s cubic-bezier(.2,.7,.2,1) both}@keyframes fill{from{transform:translateY(220px)}}' +
      '.slosh{animation:slosh 5s ease-in-out infinite alternate}@keyframes slosh{from{transform:translateX(-40px)}to{transform:translateX(40px)}}',
    body: `<rect width="${W}" height="${H}" fill="#1A2E9C"/>${floats}<path class="slosh" d="M-80 ${H}${wave(286, 8, 260)}L1360 ${H}Z" fill="#2B47CC" opacity=".55"/>` +
      PAGESPEED.map(([label], i) => text(label, { x: 175 + i * 310, y: 350, size: 30, font: 'bold', anchor: 'middle', fill: '#fff' })).join(''),
  });
}

// ------------------------------------------------------------------- output

save('depth.svg', depth());
save('pagespeed.svg', pagespeed());
for (const [name, draw] of Object.entries({ kawal, pgbouncer, raja, doltrip, tini, senggreng })) save(`project-${name}.svg`, draw());
for (const [name, sail] of Object.entries(SAILS)) {
  save(`sail-${name}.svg`, svg({
    w: 200, h: 170, round: 12, title: `Set sail with a ${name} sail`,
    css: '.bob{transform-origin:100px 140px;animation:bob 3s ease-in-out infinite alternate}@keyframes bob{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}',
    body: `<rect width="200" height="170" fill="#C9D6FF"/><g class="bob"><g transform="translate(96 142)">${jukung({ sail, hull: NAVY })}</g></g><path d="M0 170V146Q25 138 50 146T100 146T150 146T200 146V170Z" fill="#1B33B8"/>`,
  }));
}
