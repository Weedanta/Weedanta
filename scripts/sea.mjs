// Draws the live images in the README from real GitHub data:
//   sea-{light,dark}.svg    a year of contributions as 53 waves, plus visitors' boats
//   tide-{light,dark}.svg   contributions per month and languages
//   streak-, rank- and trophies-{light,dark}.svg   the scores, see score.mjs
//
//   GITHUB_TOKEN=... node scripts/sea.mjs <out-dir> [--guests a:magenta,b:green]
import { mkdirSync, writeFileSync } from 'node:fs';
import { SAILS, capHeight, dolphin, jukung, measure, mix, n, rng, smooth, svg, text } from './lib.mjs';
import { rankCard, streakCard, streaks, trophyCard } from './score.mjs';

const OWNER = process.env.GITHUB_REPOSITORY_OWNER ?? 'Weedanta';
const REPO = 'Weedanta';
const TOKEN = process.env.GITHUB_TOKEN;
const MAX_GUESTS = 5;

const QUERY = `query($owner:String!,$repo:String!){
  user(login:$owner){
    createdAt
    followers{totalCount}
    repositoriesContributedTo(privacy:PUBLIC,contributionTypes:[COMMIT,ISSUE,PULL_REQUEST,REPOSITORY]){totalCount}
    contributionsCollection{totalCommitContributions restrictedContributionsCount contributionCalendar{totalContributions weeks{contributionDays{date weekday contributionCount}}}}
    allRepositories:repositories(first:100,privacy:PUBLIC,ownerAffiliations:OWNER){totalCount nodes{stargazerCount}}
    repositories(first:100,privacy:PUBLIC,ownerAffiliations:OWNER,isFork:false){nodes{languages(first:20){edges{size node{name}}}}}
  }
  repository(owner:$owner,name:$repo){
    issues(first:100,orderBy:{field:CREATED_AT,direction:DESC}){nodes{title author{login}}}
  }
}`;

const HEADERS = { authorization: `bearer ${TOKEN}`, 'content-type': 'application/json', 'user-agent': 'profile-sea' };

async function graphql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', { method: 'POST', headers: HEADERS, body: JSON.stringify({ query, variables }) });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(`GitHub API: ${res.status} ${JSON.stringify(json.errors ?? json)}`);
  return json.data;
}

// The token GitHub gives a workflow only finds pull requests and issues in this
// repository, so public totals are searched anonymously. That is rate limited
// per address, hence the retries. If it still fails the run stops and the
// images already published stay up, rather than showing a wrong number.
async function count(kind, q, { anonymous = false } = {}) {
  const { authorization, ...open } = HEADERS;
  const url = `https://api.github.com/search/${kind}?per_page=1&q=${encodeURIComponent(q)}`;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: anonymous ? open : HEADERS });
    const json = await res.json();
    if (res.ok && !json.incomplete_results) return json.total_count;
    if (attempt === 4) throw new Error(`GitHub search for "${q}": ${res.status} ${json.message ?? 'incomplete'}`);
    await new Promise((done) => setTimeout(done, attempt * 10_000));
  }
}

async function load() {
  const data = await graphql(QUERY, { owner: OWNER, repo: REPO });
  // The calendar only covers a year at a time, so all-time figures need one request field per year.
  const years = [];
  for (let y = new Date(data.user.createdAt).getUTCFullYear(); y <= new Date().getUTCFullYear(); y++) years.push(y);
  const [history, commits, prs, issues] = await Promise.all([
    graphql(`query($owner:String!){user(login:$owner){${years.map((y) => `y${y}:contributionsCollection(from:"${y}-01-01T00:00:00Z",to:"${y}-12-31T23:59:59Z"){totalPullRequestReviewContributions contributionCalendar{weeks{contributionDays{date contributionCount}}}}`).join(' ')}}}`, { owner: OWNER }),
    count('commits', `author:${OWNER} is:public`),
    count('issues', `author:${OWNER} type:pr is:public`, { anonymous: true }),
    count('issues', `author:${OWNER} type:issue is:public`, { anonymous: true }),
  ]);
  return { ...data, history: years.map((y) => history.user[`y${y}`]), public: { commits, prs, issues } };
}

// Issue titles are written by strangers. Only two things are ever taken from
// them: a colour that must be in SAILS, and the account name GitHub vouches for.
export function guestsFrom(issues) {
  const seen = new Set([OWNER.toLowerCase()]);
  const guests = [];
  for (const { title, author } of issues) {
    const colour = /^set sail: (\w+)$/i.exec(title.trim())?.[1].toLowerCase();
    const login = author?.login;
    if (!Object.hasOwn(SAILS, colour ?? '') || !/^[a-z\d-]{1,39}$/i.test(login ?? '') || seen.has(login.toLowerCase())) continue;
    seen.add(login.toLowerCase());
    guests.push({ login, colour });
  }
  return guests.slice(0, MAX_GUESTS);
}

const THEMES = {
  light: {
    sky: ['#86A9FF', '#FFC9D6', '#FFE6A6'], disc: '#FFC21A', name: '#0A1258', first: '#0A1258',
    far: '#7F9BFF', near: '#0B1C9A', line: '#FFFFFF', glint: '#FFE08A', lineOpacity: [0.5, 0.95],
    hull: '#FFFFFF', tag: '#FFFFFF', tagInk: '#0A1258', back: '#8FA8FF', belly: '#FFFFFF', eye: '#0A1258',
    ink: '#1F2328', quiet: '#59636E', mark: '#3557E8', rule: '#D1D9E0',
  },
  dark: {
    sky: ['#050A2E', '#0E1A5C', '#2338A8'], disc: '#5876FF', name: '#EEF2FF', first: '#EEF2FF',
    far: '#14226E', near: '#02051A', line: '#4E71FF', glint: '#C9F6FF', lineOpacity: [0.55, 1],
    hull: '#EEF2FF', tag: '#EEF2FF', tagInk: '#0A1258', back: '#8FA8FF', belly: '#EEF2FF', eye: '#050A2E',
    ink: '#F0F6FC', quiet: '#9198A1', mark: '#6E8BFF', rule: '#3D444D',
  },
};

const W = 1280;
const H = 720;
const HORIZON = 300;
const SLOTS = [[1085, 612], [735, 668], [545, 604], [872, 560], [1196, 500], [425, 508]];

function sea(theme, { weeks, total, guests }) {
  const c = THEMES[theme];
  const rand = rng(17);
  const max = Math.max(1, ...weeks.flat());
  const disc = { x: 985, y: 236, r: 176 };

  const rows = weeks.map((days, i) => {
    const t = i / (weeks.length - 1);
    const y = HORIZON + 6 + (H - HORIZON - 26) * (0.22 * t + 0.78 * t * t);
    const amp = 10 + 92 * t;
    const sigma = 34 + 20 * t;
    const peaks = days.map((v, d) => ({
      x: (W * (d + 0.5)) / 7 + (rand() - 0.5) * 120,
      h: Math.sqrt(v / max) * amp,
    }));
    const pts = [];
    for (let x = -40; x <= W + 40; x += 20) {
      pts.push([x, y - peaks.reduce((s, p) => s + p.h * Math.exp(-((x - p.x) ** 2) / (2 * sigma * sigma)), 0)]);
    }
    const line = smooth(pts);
    const [lo, hi] = c.lineOpacity;
    return {
      y,
      markup: `<g class="w" style="animation-delay:${n(-i * 0.37)}s">` +
        `<path d="M-40 ${H + 20}${line}L${W + 40} ${H + 20}Z" fill="${mix(c.far, c.near, Math.sqrt(t))}"/>` +
        `<path d="M${line.slice(1)}" fill="none" stroke="url(#glint)" stroke-opacity="${n(lo + (hi - lo) * t)}" stroke-width="${n(0.8 + 2 * t)}"/></g>`,
    };
  });

  // Everything that floats is inserted between the waves so nearer water covers it.
  const floats = [];
  const size = 219;
  const kern = { WE: -8, DA: -14, AN: -6, TA: -46 };
  floats.push({
    y: 392,
    markup: `<g class="rise">${text('Bagus', { x: 58, y: 142, size: 62, font: 'display', fill: c.first })}` +
      `${text('WEDANTA', { x: W / 2, y: 432, size, font: 'display', anchor: 'middle', fill: c.name, kern })}</g>`,
  });

  const leap = 'M60 720C130 380 330 330 470 720';
  const body = `<g transform="scale(.95)">${dolphin(c)}</g>`;
  const drops = [[96, 0.03], [116, 0.05], [78, 0.045], [444, 0.2], [462, 0.215], [424, 0.21]]
    .map(([x, at], i) => `<circle class="drop" style="animation-delay:${n((at + 0.18) * 11)}s" cx="${x}" cy="${594 - (i % 3) * 7}" r="${4 + (i % 2) * 2}" fill="${c.glint}"/>`).join('');
  floats.push({
    y: 602,
    markup: `${drops}<g class="moving">${body}<animateMotion path="${leap}" dur="11s" repeatCount="indefinite" rotate="auto" calcMode="linear" keyPoints="0;0;1;1" keyTimes="0;.18;.42;1"/></g>` +
      `<g class="still" transform="translate(262 470) rotate(-6)">${body}</g>`,
  });

  const fleet = [{ login: OWNER, colour: 'magenta' }, ...guests];
  if (fleet.length < SLOTS.length) fleet.push({ ghost: true });
  fleet.forEach((boat, i) => {
    const [x, y] = SLOTS[i];
    const scale = 0.42 + ((y - 480) / 200) * 0.75;
    const label = boat.ghost ? 'your name here' : boat.login.length > 17 ? `${boat.login.slice(0, 16)}…` : boat.login;
    const w = measure(label, 24, 'bold') + 26;
    floats.push({
      y,
      markup: `<g transform="translate(${x} ${y})"><g class="bob" style="animation-delay:${n(-i * 1.3)}s">` +
        `<g transform="scale(${n(scale * 10) / 10})">${jukung({ sail: SAILS[boat.colour], hull: c.hull, ghost: boat.ghost })}</g>` +
        `<g transform="translate(0 ${n(-118 * scale - 12)})"><rect x="${n(-w / 2)}" y="-34" width="${n(w)}" height="36" rx="4" fill="${c.tag}"/>` +
        `${text(label, { y: -8, size: 24, font: 'bold', anchor: 'middle', fill: c.tagInk })}</g></g></g>`,
    });
  });

  const water = [...rows, ...floats].sort((a, b) => a.y - b.y).map((l) => l.markup).join('');
  const stars = theme === 'dark'
    ? Array.from({ length: 46 }, () => `<circle cx="${n(rand() * W)}" cy="${n(rand() * 270)}" r="${n(0.8 + rand() * 1.5)}" fill="#fff" opacity="${n(0.3 + rand() * 0.7)}"/>`).join('')
    : '';

  return svg({
    w: W, h: H, round: 14,
    title: `Bagus Wedanta. A ${theme === 'dark' ? 'moonlit' : 'sunrise'} sea drawn from ${total} GitHub contributions, one wave per week, with ${fleet.filter((b) => !b.ghost).map((b) => b.login).join(', ')} sailing on it.`,
    css: '.w{animation:sway 7s ease-in-out infinite alternate}@keyframes sway{from{transform:translate(-9px,-2px)}to{transform:translate(9px,3px)}}' +
      '.bob{animation:bob 5s ease-in-out infinite alternate}@keyframes bob{from{transform:translateY(-4px) rotate(-3deg)}to{transform:translateY(5px) rotate(3deg)}}' +
      '.rise{animation:rise 2.4s cubic-bezier(.16,.8,.3,1) both}@keyframes rise{from{transform:translateY(330px)}}' +
      '.disc{animation:disc 3s cubic-bezier(.16,.8,.3,1) both}@keyframes disc{from{transform:translateY(260px)}}' +
      '.drop{opacity:0;animation:drop 11s ease-out infinite}@keyframes drop{0%{opacity:0;transform:none}1%{opacity:1}4%{transform:translateY(-54px)}8%{opacity:1}9%,100%{opacity:0;transform:translateY(20px)}}',
    defs: `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c.sky[0]}"/><stop offset=".62" stop-color="${c.sky[1]}"/><stop offset="1" stop-color="${c.sky[2]}"/></linearGradient>` +
      `<linearGradient id="glint" gradientUnits="userSpaceOnUse" x1="${disc.x - 330}" y1="0" x2="${disc.x + 330}" y2="0"><stop stop-color="${c.line}"/><stop offset=".5" stop-color="${c.glint}"/><stop offset="1" stop-color="${c.line}"/></linearGradient>`,
    body: `<rect width="${W}" height="${HORIZON + 20}" fill="url(#sky)"/>${stars}<circle class="disc" cx="${disc.x}" cy="${disc.y}" r="${disc.r}" fill="${c.disc}"/>${water}`,
  });
}

function tide(theme, { months, languages, busiest }) {
  const c = THEMES[theme];
  const h = 400;
  const base = 330;
  const [left, right] = [10, 720];
  const top = Math.max(...months.map((m) => m.count));
  const px = (i) => left + 30 + ((right - left - 60) * i) / (months.length - 1);
  const py = (v) => base - (v / top) * 210;
  const pts = months.map((m, i) => [px(i), py(m.count)]);
  const line = `M${pts.map((p) => p.map(n).join(' ')).join('L')}`;
  const peak = months.findIndex((m) => m.count === top);

  const chart = text('Contributions per month, last 12 months', { x: left, y: 34, size: 28, font: 'bold', fill: c.ink }) +
    `<path d="M${left} ${base}H${right}" stroke="${c.rule}" stroke-width="2"/>` +
    `<path d="${line}L${n(px(months.length - 1))} ${base}L${n(px(0))} ${base}Z" fill="${c.mark}" opacity=".16"/>` +
    `<path class="draw" pathLength="1" d="${line}" fill="none" stroke="${c.mark}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>` +
    months.map((m, i) => text(m.label, { x: px(i), y: base + 34, size: 22, anchor: 'middle', fill: c.quiet })).join('') +
    [...new Set([peak, months.length - 1])].map((i) => `<circle cx="${n(px(i))}" cy="${n(py(months[i].count))}" r="7" fill="${c.mark}"/>` +
      text(String(months[i].count), { x: px(i), y: py(months[i].count) - 18, size: 28, font: 'bold', anchor: 'middle', fill: c.ink })).join('');

  const x0 = 820;
  const widest = languages[0].share;
  const bars = text('Languages in my public repos', { x: x0, y: 34, size: 28, font: 'bold', fill: c.ink }) +
    languages.map((l, i) => {
      const y = 78 + i * 52;
      return text(l.name, { x: x0, y: y + 21, size: 24, fill: c.ink }) +
        `<rect x="${x0 + 130}" y="${y}" width="${n(Math.max(4, (l.share / widest) * 220))}" height="26" rx="4" fill="${c.mark}"/>` +
        text(l.share < 0.01 ? '<1%' : `${Math.round(l.share * 100)}%`, { x: x0 + 142 + Math.max(4, (l.share / widest) * 220), y: y + 21, size: 24, fill: c.quiet });
    }).join('');

  return svg({
    w: W, h,
    title: `Contributions per month: ${months.map((m) => `${m.label} ${m.count}`).join(', ')}. Busiest day: ${busiest.date} with ${busiest.count}. Languages: ${languages.map((l) => `${l.name} ${(l.share * 100).toFixed(1)}%`).join(', ')}.`,
    css: '.draw{stroke-dasharray:1;animation:draw 2.4s ease-out both}@keyframes draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}',
    body: chart + bars,
  });
}

function shape(data) {
  const calendar = data.user.contributionsCollection.contributionCalendar;
  const days = calendar.weeks.flatMap((w) => w.contributionDays);
  const weeks = calendar.weeks.map((w) => {
    const row = Array(7).fill(0);
    for (const d of w.contributionDays) row[d.weekday] = d.contributionCount;
    return row;
  });

  const byMonth = new Map();
  for (const d of days) byMonth.set(d.date.slice(0, 7), (byMonth.get(d.date.slice(0, 7)) ?? 0) + d.contributionCount);
  const months = [...byMonth].slice(-12).map(([key, count]) => ({
    count, label: new Date(`${key}-01T00:00:00Z`).toLocaleString('en', { month: 'short', timeZone: 'UTC' }),
  }));

  const sizes = new Map();
  for (const repo of data.user.repositories.nodes) {
    for (const { size, node } of repo.languages.edges) sizes.set(node.name, (sizes.get(node.name) ?? 0) + size);
  }
  const bytes = [...sizes.values()].reduce((a, b) => a + b, 0);
  const languages = [...sizes].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, size]) => ({ name, share: size / bytes }));

  const { user } = data;
  const today = days.at(-1).date;
  const allDays = data.history.flatMap((y) => y.contributionCalendar.weeks.flatMap((w) => w.contributionDays)).filter((d) => d.date <= today);
  const stats = {
    ...data.public,
    reviews: data.history.reduce((sum, y) => sum + y.totalPullRequestReviewContributions, 0),
    stars: user.allRepositories.nodes.reduce((sum, r) => sum + r.stargazerCount, 0),
    repos: user.allRepositories.totalCount,
    followers: user.followers.totalCount,
    contributedTo: user.repositoriesContributedTo.totalCount,
    languages: sizes.size,
    days: Math.floor((Date.now() - new Date(user.createdAt)) / 864e5),
    // Same rule as the old trophy card: the past year, private work included.
    yearCommits: user.contributionsCollection.totalCommitContributions + user.contributionsCollection.restrictedContributionsCount,
  };

  const busy = days.reduce((a, b) => (b.contributionCount > a.contributionCount ? b : a));
  return {
    stats, streak: streaks(allDays), since: user.createdAt.slice(0, 10),
    allTime: allDays.reduce((sum, d) => sum + d.contributionCount, 0),
    weeks, months, languages, total: calendar.totalContributions,
    busiest: { date: busy.date, count: busy.contributionCount },
    guests: guestsFrom(data.repository.issues.nodes),
  };
}

if (process.argv[1]?.endsWith('sea.mjs')) {
  const [out = 'dist', flag, list] = process.argv.slice(2);
  const model = shape(await load());
  if (flag === '--guests') model.guests = list.split(',').map((g) => ({ login: g.split(':')[0], colour: g.split(':')[1] }));
  mkdirSync(out, { recursive: true });
  for (const theme of Object.keys(THEMES)) {
    writeFileSync(`${out}/sea-${theme}.svg`, sea(theme, model));
    writeFileSync(`${out}/tide-${theme}.svg`, tide(theme, model));
    writeFileSync(`${out}/streak-${theme}.svg`, streakCard(theme, THEMES[theme], model));
    writeFileSync(`${out}/rank-${theme}.svg`, rankCard(theme, THEMES[theme], model.stats));
    writeFileSync(`${out}/trophies-${theme}.svg`, trophyCard(theme, THEMES[theme], model.stats));
  }
  console.log(`${model.total} contributions, ${model.weeks.length} waves, busiest ${model.busiest.date} (${model.busiest.count}), ${model.guests.length} guests`);
  console.log(model.months.map((m) => `${m.label} ${m.count}`).join(', '));
  console.log(model.languages.map((l) => `${l.name} ${(l.share * 100).toFixed(1)}%`).join(', '));
  console.log(`streak ${model.streak.current.length}, longest ${model.streak.longest.length} (${model.streak.longest.start} to ${model.streak.longest.end}), all time ${model.allTime}`);
  console.log(JSON.stringify(model.stats));
}
