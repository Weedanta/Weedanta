// The score images: streak, GitHub rank and trophies. sea.mjs supplies the data
// and the theme colours; this file does the sums and the drawing.
import { SAILS, n, svg, text } from './lib.mjs';

const W = 1280;
const num = (v) => v.toLocaleString('en-US');
const day = (iso, year = true) => new Date(`${iso}T00:00:00Z`)
  .toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(year && { year: 'numeric' }), timeZone: 'UTC' });

// -------------------------------------------------------------------- sums

/** Longest and current run of days with contributions. A quiet today does not end a run yet. */
export function streaks(days) {
  let longest = { length: 0 };
  let run = { length: 0 };
  days.forEach((d, i) => {
    if (d.contributionCount > 0) {
      run = run.length ? { ...run, length: run.length + 1, end: d.date } : { length: 1, start: d.date, end: d.date };
      if (run.length > longest.length) longest = run;
    } else if (i < days.length - 1) run = { length: 0 };
  });
  return { current: run, longest };
}

/** The percentile and letter used by github-readme-stats, so the grade means what it does elsewhere. */
export function rank({ commits, prs, issues, reviews, stars, followers }) {
  const exp = (x) => 1 - 2 ** -x;
  const log = (x) => x / (1 + x);
  const score = (2 * exp(commits / 1000) + 3 * exp(prs / 50) + exp(issues / 25) + exp(reviews / 2) +
    4 * log(stars / 50) + log(followers / 10)) / 12;
  const top = (1 - score) * 100;
  const levels = [[1, 'S'], [12.5, 'A+'], [25, 'A'], [37.5, 'A-'], [50, 'B+'], [62.5, 'B'], [75, 'B-'], [87.5, 'C+'], [100, 'C']];
  return { level: levels.find(([t]) => top <= t)[1], score };
}

// Thresholds from github-profile-trophy, highest first.
const GRADES = ['SSS', 'SS', 'S', 'AAA', 'AA', 'A', 'B', 'C'];
const TROPHIES = {
  commits: [4000, 2000, 1000, 500, 200, 100, 10, 1],
  'pull requests': [1000, 500, 200, 100, 50, 20, 10, 1],
  stars: [2000, 700, 200, 100, 50, 30, 10, 1],
  followers: [1000, 400, 200, 100, 50, 20, 10, 1],
  repositories: [50, 45, 40, 35, 30, 20, 10, 1],
  'days on GitHub': [7000, 5500, 4000, 2800, 1800, 1100, 600, 200],
};
export const grade = (kind, value) => GRADES[TROPHIES[kind].findIndex((t) => value >= t)];

// ------------------------------------------------------------------ streak

export function streakCard(theme, c, { streak, allTime, since }) {
  const H = 500;
  const water = 300;
  const { current, longest } = streak;
  const cx = W / 2;
  const cy = 172;

  // One ripple per day of the longest streak.
  const perRow = 43;
  const rows = Math.ceil(longest.length / perRow);
  const stepX = (W - 80) / perRow;
  const stepY = Math.min(15, (H - water - 40) / rows);
  let ripples = '';
  for (let r = 0; r < rows; r++) {
    const inRow = Math.min(perRow, longest.length - r * perRow);
    let d = '';
    for (let q = 0; q < inRow; q++) {
      const x = 40 + q * stepX + (r % 2 ? 4 : -4);
      d += `M${n(x + 3)} ${n(water + 32 + r * stepY)}q${n(stepX / 2 - 4)} -9 ${n(stepX - 8)} 0`;
    }
    ripples += `<path class="day" style="animation-delay:${n(r * 0.16)}s" d="${d}"/>`;
  }

  const rays = Array.from({ length: 36 }, (_, i) => {
    const a = (i / 36) * Math.PI * 2;
    const [r1, r2] = [140, i % 3 ? 152 : 164];
    return `M${n(Math.cos(a) * r1)} ${n(Math.sin(a) * r1)}L${n(Math.cos(a) * r2)} ${n(Math.sin(a) * r2)}`;
  }).join('');
  const inDisc = theme === 'light' ? '#0A1258' : '#FFFFFF';
  const side = (x, big, lines) => text(big, { x, y: 158, size: 74, font: 'display', anchor: 'middle', fill: c.name }) +
    lines.map((l, i) => text(l, { x, y: 206 + i * 34, size: 26, font: i ? 'text' : 'bold', anchor: 'middle', fill: c.name })).join('');

  return svg({
    w: W, h: H, round: 14,
    title: `Current streak: ${current.length} days. Longest streak: ${longest.length} days, ${day(longest.start)} to ${day(longest.end)}. ${num(allTime)} contributions since ${day(since)}.`,
    css: '.rays{animation:spin 90s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}' +
      '.day{animation:day 5s ease-in-out infinite alternate}@keyframes day{from{transform:translateX(-7px);opacity:.55}to{transform:translateX(7px);opacity:1}}' +
      '.up{animation:up 1.8s cubic-bezier(.16,.8,.3,1) both}@keyframes up{from{transform:translateY(300px)}}',
    defs: `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c.sky[0]}"/><stop offset=".62" stop-color="${c.sky[1]}"/><stop offset="1" stop-color="${c.sky[2]}"/></linearGradient>`,
    body: `<rect width="${W}" height="${water + 10}" fill="url(#sky)"/>` +
      `<g class="up"><g transform="translate(${cx} ${cy})"><path class="rays" d="${rays}" stroke="${c.disc}" stroke-width="7" stroke-linecap="round"/><circle r="124" fill="${c.disc}"/></g>` +
      text(String(current.length), { x: cx, y: cy + 34, size: 92, font: 'display', anchor: 'middle', fill: inDisc }) +
      text('day streak', { x: cx, y: cy + 74, size: 28, font: 'bold', anchor: 'middle', fill: inDisc }) + '</g>' +
      side(230, num(allTime), ['contributions', `since ${day(since)}`]) +
      side(1050, String(longest.length), ['days, my longest streak', longest.start ? `${day(longest.start)} to ${day(longest.end)}` : '']) +
      `<rect y="${water}" width="${W}" height="${H - water}" fill="${c.near}"/>` +
      `<g fill="none" stroke="${theme === 'light' ? '#FFE08A' : c.glint}" stroke-width="3" stroke-linecap="round">${ripples}</g>`,
  });
}

// -------------------------------------------------------------------- rank

export function rankCard(theme, c, stats) {
  const H = 400;
  const { level, score } = rank(stats);
  const panel = theme === 'light' ? '#E3EAFF' : '#0B1240';
  const [cx, cy, R] = [250, 200, 150];
  const ticks = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2 - Math.PI / 2;
    const r = i % 4 ? 138 : 128;
    return `M${n(cx + Math.cos(a) * r)} ${n(cy + Math.sin(a) * r)}L${n(cx + Math.cos(a) * R)} ${n(cy + Math.sin(a) * R)}`;
  }).join('');
  const around = 2 * Math.PI * 166;
  const rows = [
    ['Stars earned', stats.stars], ['Commits', stats.commits], ['Pull requests', stats.prs],
    ['Issues', stats.issues], ['Repos contributed to', stats.contributedTo], ['Followers', stats.followers],
  ];
  return svg({
    w: W, h: H, round: 14,
    title: `GitHub rank ${level}. ${rows.map(([k, v]) => `${k}: ${num(v)}`).join(', ')}.`,
    css: `.arc{animation:arc 2.2s cubic-bezier(.2,.7,.2,1) both}@keyframes arc{from{stroke-dashoffset:${n(around)}}}` +
      `.needle{transform-origin:${cx}px ${cy}px;transform:rotate(${n(score * 360)}deg);animation:needle 2.6s cubic-bezier(.3,1.5,.5,1) both}@keyframes needle{from{transform:rotate(-40deg)}}`,
    body: `<rect width="${W}" height="${H}" fill="${panel}"/>` +
      `<circle cx="${cx}" cy="${cy}" r="166" fill="none" stroke="${c.mark}" stroke-opacity=".22" stroke-width="16"/>` +
      `<circle class="arc" cx="${cx}" cy="${cy}" r="166" fill="none" stroke="${SAILS.magenta}" stroke-width="16" stroke-linecap="round" stroke-dasharray="${n(around)}" stroke-dashoffset="${n(around * (1 - score))}" transform="rotate(-90 ${cx} ${cy})"/>` +
      `<path d="${ticks}" stroke="${c.ink}" stroke-width="3" stroke-linecap="round" opacity=".55"/>` +
      `<g class="needle"><path d="M${cx - 13} ${cy - 88}L${cx} ${cy - 122}L${cx + 13} ${cy - 88}Z" fill="${SAILS.yellow}" stroke="${c.ink}" stroke-width="3" stroke-linejoin="round"/></g>` +
      text(level, { x: cx, y: cy + 46, size: 78, font: 'display', anchor: 'middle', fill: c.ink }) +
      rows.map(([label, value], i) => {
        const x = 540 + (i % 2) * 380;
        const y = 100 + Math.floor(i / 2) * 112;
        return text(num(value), { x, y, size: 46, font: 'display', fill: c.ink }) + text(label, { x, y: y + 38, size: 28, fill: c.quiet });
      }).join(''),
  });
}

// ---------------------------------------------------------------- trophies

export function trophyCard(theme, c, stats) {
  const H = 330;
  const flags = [
    { label: 'languages', grade: stats.languages >= 10 ? 'S' : null, value: stats.languages },
    { label: 'commits', grade: grade('commits', stats.yearCommits), value: stats.yearCommits },
    { label: 'pull requests', grade: grade('pull requests', stats.prs), value: stats.prs },
    { label: 'stars', grade: grade('stars', stats.stars), value: stats.stars },
    { label: 'followers', grade: grade('followers', stats.followers), value: stats.followers },
    { label: 'repositories', grade: grade('repositories', stats.repos), value: stats.repos },
    { label: 'days on GitHub', grade: grade('days on GitHub', stats.days), value: stats.days },
  ].filter((f) => f.grade);
  const cloth = { S: [SAILS.magenta, '#FFFFFF'], A: [SAILS.yellow, '#0A1258'], B: ['#3F62F0', '#FFFFFF'], C: ['#007A5C', '#FFFFFF'] };
  const gap = W / flags.length;
  const rope = (x) => 26 + 44 * (1 - ((x - W / 2) / (W / 2)) ** 2);
  const line = Array.from({ length: 33 }, (_, i) => `${i ? 'L' : 'M'}${i * 40} ${n(rope(i * 40))}`).join('');
  return svg({
    w: W, h: H,
    title: `Trophies: ${flags.map((f) => `${f.grade} for ${num(f.value)} ${f.label}`).join(', ')}.`,
    css: '.flag{animation:flap 3.4s ease-in-out infinite alternate}@keyframes flap{from{transform:skewX(-5deg)}to{transform:skewX(5deg)}}',
    body: `<path d="${line}" fill="none" stroke="${c.quiet}" stroke-width="5" stroke-linecap="round"/>` +
      flags.map((f, i) => {
        const x = gap * (i + 0.5);
        const [fill, ink] = cloth[f.grade[0]];
        return `<g transform="translate(${n(x)} ${n(rope(x))})"><g class="flag" style="animation-delay:${n(-i * 0.8)}s">` +
          `<path d="M-74 0H74V158L0 128L-74 158Z" fill="${fill}"/><path d="M-74 0H74V14H-74Z" fill="${ink}" opacity=".9"/>` +
          `${text(f.grade, { y: 98, size: 46, font: 'display', anchor: 'middle', fill: ink })}</g>` +
          text(num(f.value), { y: 200, size: 34, font: 'bold', anchor: 'middle', fill: c.ink }) +
          `${text(f.label, { y: 234, size: 24, anchor: 'middle', fill: c.quiet })}</g>`;
      }).join(''),
  });
}
