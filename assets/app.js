// Interactive parts on top of the pre-built pages: the intent animation, BibTeX copy, publication filters.
{
const $ = (s, r = document) => r.querySelector(s);

/* colour theme: follows the system until the visitor picks one; picking the system's own theme clears the choice */
const themeBtn = $('#theme');
if (themeBtn) {
  const root = document.documentElement, sys = matchMedia('(prefers-color-scheme: dark)');
  const now = () => root.dataset.theme || (sys.matches ? 'dark' : 'light');
  const label = () => { const to = now() === 'dark' ? 'light' : 'dark'; themeBtn.setAttribute('aria-label', `Switch to ${to} mode`); themeBtn.title = `Switch to ${to} mode`; };
  themeBtn.addEventListener('click', () => {
    const to = now() === 'dark' ? 'light' : 'dark';
    if (to === (sys.matches ? 'dark' : 'light')) { delete root.dataset.theme; try { localStorage.removeItem('theme'); } catch (e) {} }
    else { root.dataset.theme = to; try { localStorage.setItem('theme', to); } catch (e) {} }
    label();
  });
  sys.addEventListener('change', label);
  label();
}

/* intent animation on the home page: the intent goes down, only relevant reports come back up */
const net = $('#net');
if (net) {
  // each cycle the operator sets a new intent; it travels down, then the RAN keeps only the reports that matter to it
  const INTENTS = [
    ['Keep video latency under 20 ms', .25],
    ['Cut night-time energy use by 15%', .12],
    ['Guarantee 50 Mbps in the stadium cell', .35],
    ['Keep the call drop rate below 1%', .18]];
  const C = 8, GO = 2.4, GAP = .15, HOP = 1.4;   // cycle, intent travel time, report spacing, RAN-to-RIC travel time
  const goal = $('#net-goal'), sum = $('#net-sum');
  const noise = k => { let s = (k * 7919 + 13) % 2147483647; for (let n = 0; n < 3; n++) s = s * 16807 % 2147483647; return s / 2147483647; };
  // share of reports that matter at time s: none filtered before the first intent lands, then the latest intent's share
  const share = s => { const c = Math.floor(s / C), tc = s - c * C; return tc >= GO ? INTENTS[c % INTENTS.length][1] : c ? INTENTS[(c - 1) % INTENTS.length][1] : 1; };
  const fwd = k => noise(k) < share(k * GAP);
  let geo, shown = -1;
  const layout = () => {
    const W = net.clientWidth, H = net.clientHeight, narrow = W < 560;
    const st = [['Operator', narrow ? '' : 'business goal'], ['SMO', narrow ? 'rApps' : 'Non-RT RIC, rApps'], [narrow ? 'RIC' : 'Near-RT RIC', 'xApps'], ['RAN', 'dApps']];
    // the RIC-to-RAN gap is wider than the others, so reports have room to travel
    const n = st.length, g0 = narrow ? 10 : 28, bw = Math.min(140, (W - 2 * g0 - Math.max(48, 3 * g0)) / n), bh = Math.min(56, H - 24);
    const g = narrow ? g0 : Math.max(g0, (W - n * bw) / 5), G = W - n * bw - 2 * g, cy = H / 2;
    const gaps = [0, g, g, G];
    let x = 0; const box = st.map((t, i) => ({ x: (x += gaps[i] + (i ? bw : 0)), name: t[0], sub: t[1] }));
    geo = { W, H, bw, bh, cy, box, narrow, up: cy + bh / 2 + 10, dn: cy - bh / 2 - 10 };
  };
  const at = (a, b, f) => a + (b - a) * Math.min(1, Math.max(0, f));
  const draw = t => {
    const { W, H, bw, bh, cy, box, narrow, up, dn } = geo;
    const c = Math.floor(t / C), tc = t - c * C;
    if (c !== shown) { shown = c; goal.textContent = INTENTS[c % INTENTS.length][0]; }
    // intent token: left edge of the operator box to the RAN box, along the top lane
    const x0 = box[0].x + bw / 2, x1 = box[3].x + bw / 2;
    const ix = at(x0, x1, tc / GO), showI = tc <= GO;
    // KPI summary: once the RIC has acted, one aggregated report goes back over O1 to the SMO and the operator
    const KS = 4.6, KT = 2.4, tk = tc - KS, kx = at(box[2].x, box[0].x + bw, tk / KT), showK = tk >= 0 && tk <= KT;
    const hit = i => { const xi = box[i].x + bw / 2; const d = tc - GO * (xi - x0) / (x1 - x0); return (d >= 0 && d < .5) || (i === 0 && tk > KT && tk < KT + .5); };
    // reports: born at the RAN, sent over E2 to the near-real-time RIC, where xApps act on them
    const xr = box[3].x, xric = box[2].x + bw;
    let dots = '', sent = 0, all = 0;
    const k1 = Math.floor(t / GAP), k0 = Math.max(0, Math.ceil((t - HOP) / GAP));
    for (let k = k0; k <= k1; k++) {
      const a = t - k * GAP;
      if (fwd(k)) {
        dots += `<circle class="rep" cx="${at(xr, xric, a / HOP).toFixed(1)}" cy="${up}" r="4"/>`;
      } else if (a < .8) {   // filtered at the source: slides out of the RAN, then fades, never sent over E2
        dots += `<circle class="drop" cx="${(xr - 8 * Math.min(1, a / .2)).toFixed(1)}" cy="${(up + 18 * Math.max(0, a - .2) / .6).toFixed(1)}" r="3.5" style="opacity:${(1 - Math.max(0, a - .2) / .6).toFixed(2)}"/>`;
      }
    }
    // tally for this cycle
    for (let k = Math.ceil(c * C / GAP); k * GAP <= t; k++) { all++; if (fwd(k)) sent++; }
    sum.textContent = `${sent} of ${all} reports forwarded`;
    // lane from box `from` to box `to`; cls ' o1' draws the slow O1 path (aggregated KPIs only) dashed and lighter
    const lane = (y, dir, from, to = 3, cls = '') => `<line class="lane${cls}" x1="${box[from].x + bw}" x2="${box[to].x}" y1="${y}" y2="${y}"/>` +
      box.slice(from, to).map((b, i) => { const mx = (b.x + bw + box[from + i + 1].x) / 2; return `<path class="arrow${cls}" d="M${mx - 4 * dir},${y - 4}L${mx + 4 * dir},${y}L${mx - 4 * dir},${y + 4}"/>`; }).join('');
    const boxes = box.map((b, i) => `<g class="box${hit(i) ? ' hit' : ''}"><rect x="${b.x + .5}" y="${cy - bh / 2}" width="${bw - 1}" height="${bh}" rx="10"/>` +
      `<text x="${b.x + bw / 2}" y="${b.sub ? cy - 3 : cy + 5}" class="bn"${narrow ? ' style="font-size:13px"' : ''}>${b.name}</text>${b.sub ? `<text x="${b.x + bw / 2}" y="${cy + 15}" class="bs">${b.sub}</text>` : ''}</g>`).join('');
    const kpi = showK ? `<rect class="kpi" x="${(kx - 5).toFixed(1)}" y="${up - 5}" width="10" height="10" rx="2"/>` : '';
    const tok = showI ? `<rect class="tok" x="${(ix - 5).toFixed(1)}" y="${dn - 5}" width="10" height="10" transform="rotate(45 ${ix.toFixed(1)} ${dn})"/>` : '';
    net.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${lane(dn, 1, 0)}${lane(up, -1, 0, 2, ' o1')}${lane(up, -1, 2)}${dots}${kpi}${tok}${boxes}</svg>`;
  };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let t0 = null, raf = 0, seen = false;
  const frame = now => { if (t0 === null) t0 = now; draw((now - t0) / 1000); raf = requestAnimationFrame(frame); };
  const ro = new ResizeObserver(() => { layout(); if (still || !raf) draw(still ? C + 5 : 0); }); ro.observe(net);
  if (!still) {
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !raf) { if (seen) t0 = null; seen = true; raf = requestAnimationFrame(frame); }
      else if (!e.isIntersecting && raf) { cancelAnimationFrame(raf); raf = 0; }
    });
    io.observe(net);
  }
}

/* BibTeX: show the entry and copy it */
document.querySelectorAll('[data-bib]').forEach(b => b.addEventListener('click', async () => {
  const pre = document.getElementById(b.getAttribute('aria-controls'));
  const open = pre.hidden;
  pre.hidden = !open;
  b.setAttribute('aria-expanded', open);
  if (!open) return;
  try { await navigator.clipboard.writeText(pre.textContent); b.lastChild.textContent = 'Copied'; } catch {}
  setTimeout(() => { b.lastChild.textContent = 'BibTeX'; }, 1800);
}));

/* publication filters and search */
const list = $('#pub-list');
if (list) {
  let type = 'all', q = '';
  const apply = () => {
    let any = false;
    list.querySelectorAll('.year').forEach(y => {
      let n = 0;
      y.querySelectorAll('article').forEach(a => {
        const ok = (type === 'all' || a.dataset.type === type) && (!q || a.dataset.q.includes(q));
        a.hidden = !ok; if (ok) n++;
      });
      y.hidden = !n; if (n) any = true;
    });
    $('#pub-empty').hidden = any;
  };
  document.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => {
    type = b.dataset.f;
    document.querySelectorAll('[data-f]').forEach(x => x.setAttribute('aria-pressed', x === b));
    apply();
  }));
  $('#pub-search').addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); apply(); });
}

/* keep the current tab visible in the phone tab row */
$('#nav a[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
