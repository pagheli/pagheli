// Builds the static site into _site/ from data/*.json and posts/*.md.
// Run with: npm run build
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, '_site');
const read = f => readFileSync(join(ROOT, f), 'utf8');
const data = n => JSON.parse(read(`data/${n}.json`));

const D = {
  profile: data('profile'),
  // newest first: by "month" (YYYY-MM) when given, otherwise by year
  publications: data('publications').sort((a, b) => String(b.month || b.year).localeCompare(String(a.month || a.year))),
  projects: data('projects'),
  resume: data('resume'),
  news: data('news'),
  posts: data('posts').sort((a, b) => String(b.date).localeCompare(String(a.date)))
};
const P = D.profile;
const SITE = (P.siteUrl || '').replace(/\/$/, '');
const ICONS = read('scripts/icons.svg');
const YEAR = new Date().getFullYear();
const TODAY = new Date().toISOString().slice(0, 10);
const hash = f => createHash('sha1').update(readFileSync(join(ROOT, f))).digest('hex').slice(0, 8);
const V = { css: hash('assets/style.css'), js: hash('assets/app.js') };

/* helpers */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// names that must not break across lines in running text; longest first so "Nokia Bell Labs" wins over "Bell Labs"
const NOWRAP = ['Prof. Marios Kountouris', 'Linköping University', 'Sorbonne Université', 'Nokia Bell Labs', 'O-RAN Alliance', 'Near-RT RIC', 'Non-RT RIC', 'Bell Labs', 'TU Delft', 'Open RAN', 'ib-ORAN', 'O-RAN', '5G NR', 'ns-3']
  .sort((a, b) => b.length - a.length);
// listed names, plus any hyphenated word (intent-based, high-level), so no line breaks at a hyphen
const NOWRAP_RE = new RegExp([...NOWRAP.map(n => esc(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), '[\\p{L}\\p{N}]+(?:-[\\p{L}\\p{N}]+)+'].join('|'), 'gu');
const prose = s => esc(s).replace(NOWRAP_RE, m => `<span class="nw">${m}</span>`);
const icon = id => `<svg class="ic" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const isExt = u => /^(https?:|mailto:)/i.test(u || '');
// '#publications' in the data files means the Publications page
const resolve = (u, base) => isExt(u) ? u : u?.startsWith('#') ? (u === '#home' ? base || './' : `${base}${u.slice(1)}/`) : `${base}${u}`;
const link = (u, base) => isExt(u) && !u.startsWith('mailto:') ? ` href="${esc(u)}" target="_blank" rel="noopener"` : ` href="${esc(resolve(u, base))}"`;
const abs = path => `${SITE}/${path}`;

const TYPES = { journal: 'Journal', conference: 'Conference', preprint: 'Preprint', thesis: 'Thesis' };
const SECTIONS = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'publications', label: 'Publications', icon: 'pub', count: D.publications.length },
  { id: 'projects', label: 'Projects', icon: 'proj', count: D.projects.length },
  { id: 'resume', label: 'Resume', icon: 'cv' },
  ...(D.posts.length ? [{ id: 'blog', label: 'Blog', icon: 'blog', count: D.posts.length }] : [])
];
const socials = () => [
  P.links?.scholar && { url: P.links.scholar, label: 'Google Scholar', icon: 'scholar' },
  P.links?.linkedin && { url: P.links.linkedin, label: 'LinkedIn', icon: 'linkedin' },
  P.links?.github && { url: P.links.github, label: 'GitHub', icon: 'github' },
  P.links?.orcid && { url: P.links.orcid, label: 'ORCID', icon: 'orcid' },
  P.email && { url: `mailto:${P.email}`, label: P.email, icon: 'mail' }
].filter(Boolean);
const fmtDate = d => {
  const [y, m, day] = String(d).split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, day || 1)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
};
const jsonld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

/* page shell */
function page({ path, title, description, body, active, type = 'website', ld = '', head = '' }) {
  const depth = path ? path.split('/').filter(Boolean).length : 0;
  const base = path === '404.html' ? '/' : '../'.repeat(depth);
  const url = abs(path === '404.html' ? '' : path);
  const nav = SECTIONS.map(s => `<a href="${s.id === 'home' ? base || './' : `${base}${s.id}/`}"${s.id === active ? ' aria-current="page"' : ''}>${icon(s.icon)}<span>${s.label}</span>${s.count ? `<span class="count">${s.count}</span>` : ''}</a>`).join('');
  const avatar = P.photo ? `<img src="${base}${esc(P.photo)}" alt="" width="128" height="128">` : esc(P.initials);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<script>try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}</script>
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="${esc(P.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
${P.photo ? `<meta property="og:image" content="${esc(abs(P.photo))}">\n<meta property="og:image:alt" content="Portrait of ${esc(P.name)}">` : ''}
<meta name="twitter:card" content="summary">
<link rel="icon" href="${base}assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${base}assets/style.css?v=${V.css}">
${ld}${head}
</head>
<body>
${ICONS}
<div class="shell">
  <aside class="side">
    <a class="me" href="${base || './'}">
      <span class="avatar">${avatar}</span>
      <span class="me-text"><strong>${esc(P.name)}</strong><span>${esc(P.role)}</span></span>
    </a>
    <button class="theme" id="theme" type="button" aria-label="Switch colour theme" title="Switch colour theme">${icon('moon')}${icon('sun')}</button>
    <nav class="nav" id="nav" aria-label="Sections">${nav}</nav>
    <div class="side-foot">
      <div class="socials">${socials().map(s => `<a${link(s.url, base)} aria-label="${esc(s.label)}" title="${esc(s.label)}">${icon(s.icon)}</a>`).join('')}</div>
      ${P.location ? `<p class="side-loc">${icon('pin')}<span>${esc(P.location)}</span></p>` : ''}
      <p class="side-copy">© ${YEAR} ${esc(P.name)}</p>
    </div>
  </aside>
  <main class="main" id="main">
    <div class="view">
${body}
    </div>
    <footer class="foot"><span>© ${YEAR} ${esc(P.name)}</span></footer>
  </main>
</div>
<script src="${base}assets/app.js?v=${V.js}" defer></script>
</body>
</html>
`;
}

/* publications */
const venueLine = p => [p.venue, p.volume && `vol. ${p.volume}`, p.number && `no. ${p.number}`, p.pages && `pp. ${p.pages}`, p.year].filter(Boolean).join(', ');
const authorsHtml = list => list.map(a => a === P.name ? `<b>${esc(a)}</b>` : esc(a)).join(', ');
function bibtex(p) {
  const last = p.authors[0].split(' ').pop().normalize('NFD').replace(/[^\w]/g, '').toLowerCase();
  const word = p.title.split(/\W+/).find(w => w.length > 3)?.toLowerCase() || 'paper';
  const f = [['title', `{${p.title}}`], ['author', p.authors.join(' and ')], ['year', p.year]];
  if (p.type === 'journal') f.push(['journal', p.venue]);
  if (p.type === 'conference') f.push(['booktitle', p.venue]);
  if (p.type === 'thesis') f.push(['school', p.school || p.venue]);
  if (p.volume) f.push(['volume', p.volume]);
  if (p.number) f.push(['number', p.number]);
  if (p.pages) f.push(['pages', p.pages.replace('–', '--')]);
  if (p.doi) f.push(['doi', p.doi]);
  if (p.arxiv && p.type === 'preprint') f.push(['eprint', p.arxiv], ['archivePrefix', 'arXiv']);
  if (p.techrxiv && p.type === 'preprint') f.push(['eprint', p.techrxiv], ['archivePrefix', 'TechRxiv']);
  const kind = { journal: 'article', conference: 'inproceedings', thesis: 'phdthesis' }[p.type] || 'misc';
  // LaTeX needs & escaped in BibTeX fields
  return `@${kind}{${last}${p.year}${word},\n${f.map(([k, v]) => `  ${k} = {${String(v).replace(/&/g, '\\&')}}`).join(',\n')}\n}`;
}
function pubCard(p, id, base) {
  const main = p.doi ? `https://doi.org/${p.doi}` : p.arxiv ? `https://arxiv.org/abs/${p.arxiv}` : p.techrxiv ? `https://www.techrxiv.org/doi/full/${p.techrxiv}` : '';
  const acts = [
    p.doi && `<a class="act"${link(`https://doi.org/${p.doi}`)}>${icon('out')}DOI</a>`,
    p.arxiv && `<a class="act"${link(`https://arxiv.org/abs/${p.arxiv}`)}>${icon('pub')}arXiv</a>`,
    p.arxiv && `<a class="act"${link(`https://arxiv.org/pdf/${p.arxiv}`)}>${icon('file')}PDF</a>`,
    p.techrxiv && `<a class="act"${link(`https://www.techrxiv.org/doi/full/${p.techrxiv}`)}>${icon('pub')}TechRxiv</a>`,
    p.techrxiv && `<a class="act"${link(`https://www.techrxiv.org/doi/pdf/${p.techrxiv}/?download=true?redirectToLatest=false`)}>${icon('file')}PDF</a>`,
    p.code && `<a class="act"${link(p.code, base)}>${icon('github')}Code</a>`,
    `<button class="act" type="button" data-bib aria-controls="bib-${id}" aria-expanded="false">${icon('copy')}BibTeX</button>`
  ].filter(Boolean).join('');
  const q = [p.title, p.summary, p.venue, p.short, ...p.authors].join(' ').toLowerCase();
  return `<article class="card" data-type="${esc(p.type)}" data-q="${esc(q)}">
  <div class="card-top"><span class="badge b-${esc(p.type)}">${TYPES[p.type] || esc(p.type)}</span></div>
  <h3>${main ? `<a${link(main)}>${esc(p.title)}</a>` : esc(p.title)}</h3>
  ${p.summary ? `<p class="summary">${prose(p.summary)}</p>` : ''}
  <p class="authors">${authorsHtml(p.authors)}</p>
  <p class="venue">${esc(venueLine(p))}</p>
  <div class="acts">${acts}</div>
  <pre class="bib" id="bib-${id}" hidden>${esc(bibtex(p))}</pre>
</article>`;
}

/* projects */
function projCard(p, base) {
  // same four lines on every card: status and period, title, organisation and role, subtitle
  return `<article class="card proj">
  <div class="card-top"><span class="status${p.status === 'active' ? ' active' : ''}">${p.status === 'active' ? 'Active' : 'Completed'}</span>${p.period ? `<span class="period">${esc(p.period)}</span>` : ''}</div>
  <h3>${esc(p.title)}</h3>
  <p class="org">${esc(p.org)}${p.role ? `<span class="role">, ${esc(p.role)}</span>` : ''}</p>
  <p class="sub">${esc(p.subtitle)}</p>
  <p class="txt">${prose(p.text)}</p>
  ${p.links?.length ? `<div class="acts">${p.links.map(l => `<a class="act"${link(l.url, base)}>${icon(isExt(l.url) ? 'out' : 'pub')}${esc(l.label)}</a>`).join('')}</div>` : ''}
  <div class="tags">${(p.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
</article>`;
}

/* blog */
const postHref = (p, base) => p.url || `${base}blog/${p.slug}/`;
const postCard = (p, base) => `<article class="card post-card">
  <div class="card-top"><time datetime="${esc(p.date)}">${esc(fmtDate(p.date))}</time>${(p.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
  <h3><a${link(postHref(p, base), base)}>${esc(p.title)}</a></h3>
  <p>${prose(p.summary)}</p>
  <div class="acts"><a class="act${p.url ? ' ext' : ''}"${link(postHref(p, base), base)}>${p.url ? `${icon('out')}Read article` : `${icon('blog')}Read post`}</a></div>
</article>`;

/* structured data */
const [city, country] = (P.location || '').split(',').map(s => s.trim());
const person = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: P.name,
  url: abs(''),
  ...(P.photo && { image: abs(P.photo) }),
  jobTitle: P.jobTitle,
  worksFor: { '@type': 'Organization', name: P.affiliation },
  // 'Sorbonne Université (EURECOM)' becomes two entries
  alumniOf: [...new Set(D.resume.education.flatMap(e => e.org.split(/\s*[()]\s*/).filter(Boolean)))].map(name => ({ '@type': 'CollegeOrUniversity', name })),
  ...(city && { address: { '@type': 'PostalAddress', addressLocality: city, addressCountry: country } }),
  knowsAbout: P.interests,
  sameAs: Object.values(P.links || {})
};

/* pages */
const pages = [];
const add = (path, opts) => pages.push({ path, ...opts });

// home
{
  const base = '';
  const L = P.links || {};
  const recent = D.publications.slice(0, 3);
  const feat = D.projects.filter(x => x.featured).slice(0, 2);
  const redirect = `<script>(function(){var h=location.hash.slice(1);if(/^(publications|projects|resume|blog)$/.test(h))location.replace(h+'/');else if(h.indexOf('post-')===0)location.replace('blog/'+h.slice(5)+'/');})();</script>`;
  add('', {
    title: `${P.name}, ${P.role}`,
    description: P.tagline,
    active: 'home',
    ld: jsonld(person),
    head: redirect,
    body: `<header>
  <h1>${esc(P.name)}</h1>
  <p class="lede">${prose(P.tagline)}</p>
  <div class="btns">
    ${L.scholar ? `<a class="btn primary"${link(L.scholar)}>${icon('scholar')}Google Scholar</a>` : ''}
    ${L.linkedin ? `<a class="btn"${link(L.linkedin)}>${icon('linkedin')}LinkedIn</a>` : ''}
    ${L.github ? `<a class="btn"${link(L.github)}>${icon('github')}GitHub</a>` : ''}
    ${L.orcid ? `<a class="btn"${link(L.orcid)}>${icon('orcid')}ORCID</a>` : ''}
    ${P.email ? `<a class="btn"${link('mailto:' + P.email)}>${icon('mail')}${esc(P.email)}</a>` : ''}
  </div>
</header>
<section class="sec panel"><div class="sec-head"><h2>About</h2></div><div class="panel-body">
  ${P.about.map(t => `<p class="text">${prose(t)}</p>`).join('\n  ')}
  ${(P.interests || []).length ? `<div class="chips spaced">${P.interests.map(t => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : ''}
  <figure class="signal">
    <p class="net-intent"><span>Intent</span> <em id="net-goal">Keep video latency under 20 ms</em></p>
    <div class="fig" id="net" role="img" aria-label="Each new operator intent travels from the SMO through the near-real-time RIC to the RAN. Once it arrives, the RAN forwards to the RIC only the reports that matter to that intent and keeps the rest local. The RIC then sends one aggregated KPI summary back over O1 to the SMO and the operator."></div>
    <figcaption class="legend"><span><i class="k-intent"></i>Intent</span><span><i class="k-dot"></i>Report forwarded</span><span><i class="k-drop"></i>Report filtered</span><span><i class="k-kpi"></i>KPI summary</span><span class="sum" id="net-sum"></span></figcaption>
  </figure>
</div></section>
<section class="sec panel"><div class="sec-head"><h2>Latest</h2></div><div class="panel-body">
  <ul class="news">${D.news.map(n => `<li><time>${esc(n.date)}</time>${n.url ? `<a${link(n.url, base)}>${prose(n.text)}</a>` : prose(n.text)}</li>`).join('')}</ul>
</div></section>
<section class="sec"><div class="sec-head"><h2>Recent publications</h2><a class="more" href="publications/">All ${D.publications.length} publications</a></div>
  <div class="feed">${recent.map((p, i) => pubCard(p, `h${i}`, base)).join('\n')}</div>
</section>
<section class="sec"><div class="sec-head"><h2>Current projects</h2><a class="more" href="projects/">All projects</a></div>
  <div class="grid2">${feat.map(p => projCard(p, base)).join('\n')}</div>
</section>`
  });
}

// publications
{
  const base = '../';
  const counts = { all: D.publications.length };
  D.publications.forEach(p => counts[p.type] = (counts[p.type] || 0) + 1);
  const years = [...new Set(D.publications.map(p => p.year))];
  const noun = { journal: 'journal paper', conference: 'conference paper', preprint: 'preprint', thesis: 'PhD thesis' };
  const summary = Object.keys(noun).filter(t => counts[t]).map(t => `${counts[t]} ${noun[t]}${counts[t] > 1 && t !== 'thesis' ? 's' : ''}`).join(', ');
  add('publications/', {
    title: `Publications | ${P.name}`,
    description: `Publications by ${P.name}: ${summary}, on semantic communication, intent-based networking, Open RAN and optical wireless networks.`,
    active: 'publications',
    body: `<header class="page-head"><h1>Publications</h1>
  <p>Journal and conference papers and my PhD thesis, newest first.</p></header>
<div class="toolbar">
  <div class="seg" role="group" aria-label="Filter by type">
    ${['all', 'journal', 'conference', 'preprint', 'thesis'].filter(t => counts[t]).map(t => `<button type="button" data-f="${t}" aria-pressed="${t === 'all'}">${t === 'all' ? 'All' : TYPES[t]}<span>${counts[t]}</span></button>`).join('')}
  </div>
  <input class="search" id="pub-search" type="search" placeholder="Search titles, topics, authors, venues" aria-label="Search publications">
</div>
<div id="pub-list">
${years.map(y => `<section class="year"><h2>${y}</h2><div class="feed">
${D.publications.map((p, i) => p.year === y ? pubCard(p, `p${i}`, base) : '').filter(Boolean).join('\n')}
</div></section>`).join('\n')}
<p class="empty" id="pub-empty" hidden>No papers match. Clear the search or pick another type.</p>
</div>`
  });
}

// projects
{
  const base = '../';
  add('projects/', {
    title: `Projects | ${P.name}`,
    description: `Research projects, open-source software and hardware by ${P.name}, including ${D.projects.slice(0, 3).map(p => p.title).join(', ')}.`,
    active: 'projects',
    body: `<header class="page-head"><h1>Projects</h1><p>Research projects, open-source software and hardware I have built or led.</p></header>
<div class="grid2">${D.projects.map(p => projCard(p, base)).join('\n')}</div>`
  });
}

// resume
{
  const base = '../';
  const R = D.resume, L = P.links || {};
  // right-column lists: name on one line, place and date in grey below
  const dated = (head, items) => items?.length ? `<section class="sec panel"><div class="sec-head"><h2>${head}</h2></div><div class="panel-body"><ul class="service">${items.map(i => typeof i === 'string' ? `<li>${esc(i)}</li>` : `<li>${esc(i.title)}<span class="when">${[i.place, i.period].filter(Boolean).map(esc).join(', ')}</span></li>`).join('')}</ul></div></section>` : '';
  // period on two lines, start then end: "Mar – Apr 2025" becomes "Mar 2025 –" / "Apr 2025"
  const when = period => {
    const [a, b] = String(period).split(/\s+[–-]\s+/);
    if (!b) return `<span>${esc(a)}</span>`;
    const yr = (b.match(/\b(19|20)\d{2}\b/) || [])[0];
    const start = /\b(19|20)\d{2}\b/.test(a) || !yr ? a : `${a} ${yr}`;
    return `<span>${esc(start)} –</span><span>${esc(b)}</span>`;
  };
  const tl = e => `<li><span class="when">${when(e.period)}</span><div><h3>${esc(e.title)}</h3><div class="org">${esc(e.org)}${e.place ? `<span class="place">, ${esc(e.place)}</span>` : ''}</div>${e.text ? `<p>${prose(e.text)}</p>` : ''}</div></li>`;
  add('resume/', {
    title: `Resume | ${P.name}`,
    description: `Short resume of ${P.name}: ${R.experience.slice(0, 3).map(e => `${e.title} at ${e.org}`).join('; ')}.`,
    active: 'resume',
    body: `<header class="page-head"><h1>Resume</h1><p>Experience, education, skills, talks and service, newest first.</p>
  ${P.cv ? `<div class="btns"><a class="btn primary"${link(P.cv, base)}>${icon('file')}Download CV (PDF)</a></div>` : ''}</header>
<div class="cv-grid">
  <div>
    <section class="panel"><div class="sec-head"><h2>Experience</h2></div><div class="panel-body"><ul class="tl">${R.experience.map(tl).join('')}</ul></div></section>
    <section class="sec panel"><div class="sec-head"><h2>Education</h2></div><div class="panel-body"><ul class="tl">${R.education.map(tl).join('')}</ul></div></section>
  </div>
  <div>
    <section class="panel">
      <div class="sec-head"><h2>Skills</h2></div><div class="panel-body skills">
      ${R.skills.map(g => `<div><h3>${esc(g.group)}</h3><div class="chips">${g.items.map(i => `<span class="chip">${esc(i)}</span>`).join('')}</div></div>`).join('')}
    </div></section>
    ${dated('Talks and events', R.events)}
    ${dated('Certificates', R.certificates)}
    ${dated('Service', R.service)}
    <section class="sec panel"><div class="sec-head"><h2>Profiles</h2></div><div class="panel-body cv-links">${socials().map(s => `<a class="btn"${link(s.url, base)}>${icon(s.icon)}${esc(s.label)}</a>`).join('')}</div></section>
  </div>
</div>`
  });
}

// blog
if (D.posts.length) {
  const base = '../';
  add('blog/', {
    title: `Blog | ${P.name}`,
    description: `Notes by ${P.name} on research, tools and things he is building.`,
    active: 'blog',
    body: `<header class="page-head"><h1>Blog</h1><p>Notes on research, tools and things I am building.</p></header>
<div class="feed">${D.posts.map(p => postCard(p, base)).join('\n')}</div>`
  });
  for (const p of D.posts.filter(p => p.file && !p.url)) {
    const pb = '../../';
    add(`blog/${p.slug}/`, {
      title: `${p.title} | ${P.name}`,
      description: p.summary,
      active: 'blog',
      type: 'article',
      ld: jsonld({ '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.summary, datePublished: p.date, url: abs(`blog/${p.slug}/`), author: { '@type': 'Person', name: P.name, url: abs('') } }),
      head: `<meta property="article:published_time" content="${esc(p.date)}">`,
      body: `<a class="more back" href="${pb}blog/">Back to all posts</a>
<header class="page-head"><h1>${esc(p.title)}</h1><p><time datetime="${esc(p.date)}">${esc(fmtDate(p.date))}</time></p></header>
<article class="prose">${marked.parse(read(p.file))}</article>`
    });
  }
}

/* write */
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const pg of pages) {
  const dir = join(OUT, pg.path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), page(pg));
}
writeFileSync(join(OUT, '404.html'), page({
  path: '404.html',
  title: `Page not found | ${P.name}`,
  description: 'This page does not exist.',
  active: '',
  head: '<meta name="robots" content="noindex">',
  body: `<header class="page-head"><h1>Page not found</h1><p>This address has no page. Use the menu, or go to the <a href="/">home page</a>.</p></header>`
}));
cpSync(join(ROOT, 'assets'), join(OUT, 'assets'), { recursive: true });
if (existsSync(join(ROOT, 'CNAME'))) cpSync(join(ROOT, 'CNAME'), join(OUT, 'CNAME'));
writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(p => `  <url><loc>${esc(abs(p.path))}</loc><lastmod>${TODAY}</lastmod></url>`).join('\n')}
</urlset>
`);
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${abs('sitemap.xml')}\n`);
console.log(`Built ${pages.length} pages into _site/`);
