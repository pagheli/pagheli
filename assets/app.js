{
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (id, cls = 'ic') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const isExt = u => /^https?:/i.test(u || '');
const linkAttrs = u => isExt(u) ? ` href="${esc(u)}" target="_blank" rel="noopener"` : ` href="${esc(u)}"`;
const D = {};
const view = $('#view');

const TYPES = { journal: 'Journal', conference: 'Conference', preprint: 'Preprint', thesis: 'Thesis' };
const venueLine = p => [p.venue, p.volume && `vol. ${p.volume}`, p.number && `no. ${p.number}`, p.pages && `pp. ${p.pages}`, p.year].filter(Boolean).join(', ');
let pubFilter = 'all', pubQuery = '';

async function load() {
  const names = ['profile', 'publications', 'projects', 'resume', 'news', 'posts'];
  await Promise.all(names.map(async n => {
    const r = await fetch(`data/${n}.json`, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`data/${n}.json returned ${r.status}`);
    D[n] = await r.json();
  }));
  D.publications.sort((a, b) => b.year - a.year);
  D.posts.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

/* sidebar */
function sections() {
  const s = [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'publications', label: 'Publications', icon: 'pub', count: D.publications.length },
    { id: 'projects', label: 'Projects', icon: 'proj', count: D.projects.length },
    { id: 'resume', label: 'Resume', icon: 'cv' }
  ];
  if (D.posts.length) s.push({ id: 'blog', label: 'Blog', icon: 'blog', count: D.posts.length });
  return s;
}
function socialList() {
  const p = D.profile, L = p.links || {};
  return [
    L.scholar && { url: L.scholar, label: 'Google Scholar', icon: 'scholar' },
    L.linkedin && { url: L.linkedin, label: 'LinkedIn', icon: 'linkedin' },
    L.github && { url: L.github, label: 'GitHub', icon: 'github' },
    L.orcid && { url: L.orcid, label: 'ORCID', icon: 'orcid' },
    p.email && { url: `mailto:${p.email}`, label: p.email, icon: 'mail' }
  ].filter(Boolean);
}
function renderSide() {
  const p = D.profile;
  $('#side-name').textContent = p.name;
  $('#side-role').textContent = p.role;
  const av = $('#avatar');
  if (p.photo) av.innerHTML = `<img src="${esc(p.photo)}" alt="">`; else av.textContent = p.initials || '';
  $('#nav').innerHTML = sections().map(s =>
    `<a href="#${s.id}" data-id="${s.id}">${icon(s.icon)}<span>${s.label}</span>${s.count ? `<span class="count">${s.count}</span>` : ''}</a>`).join('');
  $('#socials').innerHTML = socialList().map(s =>
    `<a${linkAttrs(s.url)} aria-label="${esc(s.label)}" title="${esc(s.label)}">${icon(s.icon)}</a>`).join('');
  $('#side-loc').innerHTML = p.location ? `${icon('pin')}<span>${esc(p.location)}</span>` : '';
  $('#foot').innerHTML = `<span>© ${new Date().getFullYear()} ${esc(p.name)}</span><span>${socialList().filter(s => !s.url.startsWith('mailto')).map(s => `<a${linkAttrs(s.url)}>${esc(s.label)}</a>`).join(' &nbsp; ')}</span>`;
}

/* publications */
function authorsHtml(list) {
  const me = D.profile.name;
  return list.map(a => a === me ? `<b>${esc(a)}</b>` : esc(a)).join(', ');
}
function bibtex(p) {
  const last = p.authors[0].split(' ').pop().normalize('NFD').replace(/[^\w]/g, '').toLowerCase();
  const word = p.title.split(/\W+/).find(w => w.length > 3)?.toLowerCase() || 'paper';
  const key = `${last}${p.year}${word}`;
  const f = [['title', `{${p.title}}`], ['author', p.authors.join(' and ')], ['year', p.year]];
  if (p.type === 'journal') f.push(['journal', p.venue]);
  if (p.type === 'conference') f.push(['booktitle', p.venue]);
  if (p.type === 'thesis') f.push(['school', p.school || p.venue]);
  if (p.volume) f.push(['volume', p.volume]);
  if (p.number) f.push(['number', p.number]);
  if (p.pages) f.push(['pages', p.pages.replace('–', '--')]);
  if (p.doi) f.push(['doi', p.doi]);
  if (p.arxiv && p.type === 'preprint') f.push(['eprint', p.arxiv], ['archivePrefix', 'arXiv']);
  const kind = { journal: 'article', conference: 'inproceedings', thesis: 'phdthesis' }[p.type] || 'misc';
  return `@${kind}{${key},\n${f.map(([k, v]) => `  ${k} = {${v}}`).join(',\n')}\n}`;
}
function pubCard(p, i) {
  const main = p.doi ? `https://doi.org/${p.doi}` : p.arxiv ? `https://arxiv.org/abs/${p.arxiv}` : '';
  const acts = [
    p.doi && `<a class="act"${linkAttrs(`https://doi.org/${p.doi}`)}>${icon('out')}DOI</a>`,
    p.arxiv && `<a class="act"${linkAttrs(`https://arxiv.org/abs/${p.arxiv}`)}>${icon('pub')}arXiv</a>`,
    p.arxiv && `<a class="act"${linkAttrs(`https://arxiv.org/pdf/${p.arxiv}`)}>${icon('file')}PDF</a>`,
    p.code && `<a class="act"${linkAttrs(p.code)}>${icon('github')}Code</a>`,
    `<button class="act" type="button" data-bib="${i}" aria-expanded="false">${icon('copy')}BibTeX</button>`
  ].filter(Boolean).join('');
  return `<article class="card">
    <div class="card-top"><span class="badge b-${p.type}">${TYPES[p.type] || esc(p.type)}</span><span>${esc(p.short)}</span></div>
    <h3>${main ? `<a${linkAttrs(main)}>${esc(p.title)}</a>` : esc(p.title)}</h3>
    <p class="authors">${authorsHtml(p.authors)}</p>
    <p class="venue">${esc(venueLine(p))}</p>
    <div class="acts">${acts}</div>
    <pre class="bib" id="bib-${i}" hidden></pre>
  </article>`;
}
function bindBib(root, list) {
  root.querySelectorAll('[data-bib]').forEach(b => b.addEventListener('click', async () => {
    const i = +b.dataset.bib, pre = $(`#bib-${i}`, root), txt = bibtex(list[i]);
    const open = pre.hidden;
    pre.hidden = !open; pre.textContent = txt; b.setAttribute('aria-expanded', open);
    if (open) {
      try { await navigator.clipboard.writeText(txt); b.lastChild.textContent = 'Copied'; }
      catch { b.lastChild.textContent = 'BibTeX'; }
      setTimeout(() => { b.lastChild.textContent = 'BibTeX'; }, 1800);
    }
  }));
}
function viewPublications() {
  const counts = { all: D.publications.length };
  D.publications.forEach(p => counts[p.type] = (counts[p.type] || 0) + 1);
  view.innerHTML = `<header class="page-head"><h1>Publications</h1>
      <p>Journal and conference papers, preprints and my PhD thesis, newest first. Citation counts are on <a${linkAttrs(D.profile.links.scholar)}>Google Scholar</a>.</p></header>
    <div class="toolbar">
      <div class="seg" role="group" aria-label="Filter by type">
        ${['all', 'journal', 'conference', 'preprint', 'thesis'].filter(t => counts[t]).map(t =>
          `<button type="button" data-f="${t}" aria-pressed="${pubFilter === t}">${t === 'all' ? 'All' : TYPES[t]}<span>${counts[t]}</span></button>`).join('')}
      </div>
      <input class="search" id="pub-search" type="search" placeholder="Search titles, authors, venues" value="${esc(pubQuery)}" aria-label="Search publications">
    </div>
    <div id="pub-list"></div>`;
  const draw = () => {
    const q = pubQuery.trim().toLowerCase();
    const list = D.publications.filter(p => (pubFilter === 'all' || p.type === pubFilter) &&
      (!q || [p.title, p.venue, p.short, ...p.authors].join(' ').toLowerCase().includes(q)));
    const years = [...new Set(list.map(p => p.year))];
    const box = $('#pub-list');
    box.innerHTML = list.length ? years.map(y => `<section class="year"><h2>${y}</h2><div class="feed">${
      list.map((p, i) => p.year === y ? pubCard(p, i) : '').join('')}</div></section>`).join('')
      : `<p class="empty">No papers match “${esc(pubQuery)}”. Clear the search or pick another type.</p>`;
    bindBib(box, list);
  };
  view.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => {
    pubFilter = b.dataset.f;
    view.querySelectorAll('[data-f]').forEach(x => x.setAttribute('aria-pressed', x === b));
    draw();
  }));
  $('#pub-search').addEventListener('input', e => { pubQuery = e.target.value; draw(); });
  draw();
}

/* projects */
function projCard(p) {
  const meta = [p.org, p.period].filter(Boolean).map(esc).join(', ');
  return `<article class="card proj">
    <div class="card-top"><span class="status ${p.status === 'active' ? 'active' : ''}">${p.status === 'active' ? 'Active' : 'Completed'}</span><span>${meta}</span></div>
    <h3>${esc(p.title)}</h3>
    <p class="sub">${esc(p.subtitle)}${p.role ? `. ${esc(p.role)}` : ''}</p>
    <p class="txt">${esc(p.text)}</p>
    ${p.links?.length ? `<div class="acts" style="margin:0 0 14px">${p.links.map(l => `<a class="act"${linkAttrs(l.url)}>${icon(isExt(l.url) ? 'out' : 'pub')}${esc(l.label)}</a>`).join('')}</div>` : ''}
    <div class="tags">${(p.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
  </article>`;
}
function viewProjects() {
  view.innerHTML = `<header class="page-head"><h1>Projects</h1><p>Research projects, open-source software and hardware I have built or led.</p></header>
    <div class="grid2">${D.projects.map(projCard).join('')}</div>`;
}

/* resume */
const tlItem = e => `<li><span class="when">${esc(e.period)}</span><div><h3>${esc(e.title)}</h3><div class="org">${esc(e.org)}${e.place ? `<span style="color:var(--muted);font-weight:400">, ${esc(e.place)}</span>` : ''}</div>${e.text ? `<p>${esc(e.text)}</p>` : ''}</div></li>`;
function viewResume() {
  const R = D.resume, L = D.profile.links;
  view.innerHTML = `<header class="page-head"><h1>Resume</h1><p>A short version. The full history is on <a${linkAttrs(L.linkedin)}>LinkedIn</a> and the complete publication record on <a${linkAttrs(L.scholar)}>Google Scholar</a>.</p>
      ${D.profile.cv ? `<div class="btns"><a class="btn primary"${linkAttrs(D.profile.cv)}>${icon('file')}Download CV (PDF)</a></div>` : ''}</header>
    <div class="cv-grid">
      <div>
        <section><div class="sec-head"><h2>Experience</h2></div><ul class="tl">${R.experience.map(tlItem).join('')}</ul></section>
        <section class="sec"><div class="sec-head"><h2>Education</h2></div><ul class="tl">${R.education.map(tlItem).join('')}</ul></section>
      </div>
      <div class="skills">
        <div class="sec-head" style="margin:0"><h2>Skills</h2></div>
        ${R.skills.map(g => `<div><h3>${esc(g.group)}</h3><div class="chips">${g.items.map(i => `<span class="chip">${esc(i)}</span>`).join('')}</div></div>`).join('')}
        ${R.service?.length ? `<div><h3>Service</h3><ul class="plain">${R.service.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>` : ''}
        <div><h3>Profiles</h3><div class="cv-links">${socialList().map(s => `<a class="btn"${linkAttrs(s.url)}>${icon(s.icon)}${esc(s.label)}</a>`).join('')}</div></div>
      </div>
    </div>`;
}

/* blog */
const fmtDate = d => { const [y, m, day] = String(d).split('-').map(Number); return new Date(y, (m || 1) - 1, day || 1).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
const postHref = p => p.url || `#post-${p.slug}`;
const postCard = p => `<article class="card post-card">
    <div class="card-top"><time datetime="${esc(p.date)}">${esc(fmtDate(p.date))}</time>${p.url ? `<span>External</span>` : ''}${(p.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
    <h3><a${linkAttrs(postHref(p))}>${esc(p.title)}</a></h3>
    <p>${esc(p.summary)}</p>
  </article>`;
function viewBlog() {
  view.innerHTML = `<header class="page-head"><h1>Blog</h1><p>Notes on research, tools and things I am building.</p></header>
    ${D.posts.length ? `<div class="feed">${D.posts.map(postCard).join('')}</div>` : `<p class="empty">No posts yet.</p>`}`;
}
let markedP;
function loadMarked() {
  if (window.marked) return Promise.resolve();
  return markedP ||= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/marked/12.0.2/marked.min.js';
    s.onload = ok; s.onerror = () => no(new Error('Markdown renderer failed to load'));
    document.head.appendChild(s);
  });
}
async function viewPost(slug) {
  const p = D.posts.find(x => x.slug === slug);
  if (!p || !p.file) return viewBlog();
  view.innerHTML = `<a class="more back" href="#blog">Back to all posts</a>
    <header class="page-head"><h1>${esc(p.title)}</h1><p><time datetime="${esc(p.date)}">${esc(fmtDate(p.date))}</time></p></header>
    <article class="prose" id="post-body"><p class="loading">Loading post…</p></article>`;
  try {
    const [r] = await Promise.all([fetch(p.file), loadMarked()]);
    if (!r.ok) throw new Error(`${p.file} returned ${r.status}`);
    $('#post-body').innerHTML = window.marked.parse(await r.text());
  } catch (e) { $('#post-body').innerHTML = `<p class="error">This post could not be loaded: ${esc(e.message)}.</p>`; }
}

/* home */
function signalFigure() {
  return `<figure class="signal" style="margin-inline:0">
    <div class="fig" id="sig" role="img" aria-label="A source signal over time. Only the samples that change what the receiver needs to know are sent; the receiver holds the last update between them."></div>
    <figcaption class="legend"><span><i class="k-src"></i>Source signal</span><span><i class="k-dot"></i>Update sent</span><span><i class="k-hold"></i>Receiver's view</span><span class="sum" id="sig-sum"></span></figcaption>
  </figure>`;
}
function drawSignal() {
  const s = $('#sig'); if (!s) return;
  const N = 140; let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const ph = [rnd() * 6, rnd() * 6, rnd() * 6];
  const x = Array.from({ length: N }, (_, i) => Math.sin(i / 9 + ph[0]) * .55 + Math.sin(i / 3.7 + ph[1]) * .22 + Math.sin(i / 23 + ph[2]) * .35);
  const thr = .28; let last = x[0]; const sent = [0];
  for (let i = 1; i < N; i++) if (Math.abs(x[i] - last) > thr) { sent.push(i); last = x[i]; }
  $('#sig-sum').textContent = `${sent.length} of ${N} samples sent`;
  let anim = true;
  const draw = () => {
    const W = s.clientWidth, H = s.clientHeight, m = 10;
    const X = i => m + i / (N - 1) * (W - 2 * m), Y = v => H / 2 - v * (H / 2 - m) / 1.15;
    const src = x.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('');
    let hold = `M${X(0)},${Y(x[0])}`;
    sent.slice(1).forEach(i => { hold += `H${X(i).toFixed(1)}V${Y(x[i]).toFixed(1)}`; });
    hold += `H${X(N - 1)}`;
    const step = W < 520 ? 2 : 1;
    const skips = x.map((v, i) => i % step || sent.includes(i) ? '' : `<circle class="skip" cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="1.6"/>`).join('');
    const dots = sent.map((i, k) => `<line class="stem" x1="${X(i)}" x2="${X(i)}" y1="${H - 2}" y2="${Y(x[i])}"/><circle class="dot${anim ? ' draw' : ''}" style="animation-delay:${(.2 + 2.2 * i / N).toFixed(2)}s" cx="${X(i).toFixed(1)}" cy="${Y(x[i]).toFixed(1)}" r="4.5"/>`).join('');
    s.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><line class="axis" x1="0" x2="${W}" y1="${H - 1}" y2="${H - 1}"/><path class="src" d="${src}"/>${skips}<path class="hold${anim ? ' draw' : ''}" id="hold" d="${hold}"/>${dots}</svg>`;
    const h = $('#hold', s); if (anim) h.style.setProperty('--len', h.getTotalLength());
    anim = false;
  };
  const ro = new ResizeObserver(draw); ro.observe(s);
}
function viewHome() {
  const p = D.profile, L = p.links;
  const recent = D.publications.slice(0, 3);
  const feat = D.projects.filter(x => x.featured).slice(0, 2);
  view.innerHTML = `<header>
      <h1>${esc(p.name)}</h1>
      <p class="lede">${esc(p.tagline)}</p>
      <div class="btns">
        ${L.scholar ? `<a class="btn primary"${linkAttrs(L.scholar)}>${icon('scholar')}Google Scholar</a>` : ''}
        ${L.linkedin ? `<a class="btn"${linkAttrs(L.linkedin)}>${icon('linkedin')}LinkedIn</a>` : ''}
        ${L.github ? `<a class="btn"${linkAttrs(L.github)}>${icon('github')}GitHub</a>` : ''}
        ${p.email ? `<a class="btn"${linkAttrs('mailto:' + p.email)}>${icon('mail')}${esc(p.email)}</a>` : ''}
      </div>
    </header>
    ${signalFigure()}
    <section class="sec"><div class="sec-head"><h2>About</h2></div>
      ${p.about.map(t => `<p style="margin:0 0 14px;max-width:68ch">${esc(t)}</p>`).join('')}
      <div class="chips" style="margin-top:18px">${p.interests.map(t => `<span class="chip">${esc(t)}</span>`).join('')}</div>
    </section>
    <section class="sec"><div class="sec-head"><h2>Latest</h2></div>
      <ul class="news">${D.news.map(n => `<li><time>${esc(n.date)}</time>${n.url ? `<a${linkAttrs(n.url)}>${esc(n.text)}</a>` : esc(n.text)}</li>`).join('')}</ul>
    </section>
    <section class="sec"><div class="sec-head"><h2>Recent publications</h2><a class="more" href="#publications">All ${D.publications.length} publications</a></div>
      <div class="feed" id="home-pubs">${recent.map(pubCard).join('')}</div>
    </section>
    <section class="sec"><div class="sec-head"><h2>Current projects</h2><a class="more" href="#projects">All projects</a></div>
      <div class="grid2">${feat.map(projCard).join('')}</div>
    </section>`;
  bindBib($('#home-pubs'), recent);
  drawSignal();
}

/* router */
const routes = { home: viewHome, publications: viewPublications, projects: viewProjects, resume: viewResume, blog: viewBlog };
function route() {
  const h = location.hash.slice(1) || 'home';
  const isPost = h.startsWith('post-');
  const key = isPost ? 'blog' : (routes[h] ? h : 'home');
  document.querySelectorAll('#nav a').forEach(a => {
    if (a.dataset.id === key) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  if (isPost) viewPost(h.slice(5)); else routes[key]();
  const sec = sections().find(s => s.id === key);
  document.title = key === 'home' ? D.profile.name : `${sec ? sec.label : 'Blog'} | ${D.profile.name}`;
  window.scrollTo(0, 0);
  $('#nav a[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

load().then(() => { renderSide(); route(); window.addEventListener('hashchange', route); })
  .catch(e => { view.innerHTML = `<p class="error">The site data could not be loaded (${esc(e.message)}). If you opened index.html straight from disk, serve the folder instead, for example with: python3 -m http.server</p>`; });
}
