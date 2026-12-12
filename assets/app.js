// Interactive parts on top of the pre-built pages: the signal chart, BibTeX copy, publication filters.
{
const $ = (s, r = document) => r.querySelector(s);

/* signal chart on the home page */
const sig = $('#sig');
if (sig) {
  const N = 140; let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const ph = [rnd() * 6, rnd() * 6, rnd() * 6];
  const x = Array.from({ length: N }, (_, i) => Math.sin(i / 9 + ph[0]) * .55 + Math.sin(i / 3.7 + ph[1]) * .22 + Math.sin(i / 23 + ph[2]) * .35);
  const thr = .28; let last = x[0]; const sent = [0];
  for (let i = 1; i < N; i++) if (Math.abs(x[i] - last) > thr) { sent.push(i); last = x[i]; }
  $('#sig-sum').textContent = `${sent.length} of ${N} samples sent`;
  let anim = true;
  const draw = () => {
    const W = sig.clientWidth, H = sig.clientHeight, m = 10;
    const X = i => m + i / (N - 1) * (W - 2 * m), Y = v => H / 2 - v * (H / 2 - m) / 1.15;
    const src = x.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('');
    let hold = `M${X(0)},${Y(x[0])}`;
    sent.slice(1).forEach(i => { hold += `H${X(i).toFixed(1)}V${Y(x[i]).toFixed(1)}`; });
    hold += `H${X(N - 1)}`;
    const step = W < 520 ? 2 : 1;
    const skips = x.map((v, i) => i % step || sent.includes(i) ? '' : `<circle class="skip" cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="1.6"/>`).join('');
    const dots = sent.map(i => `<line class="stem" x1="${X(i)}" x2="${X(i)}" y1="${H - 2}" y2="${Y(x[i])}"/><circle class="dot${anim ? ' draw' : ''}" style="animation-delay:${(.2 + 2.2 * i / N).toFixed(2)}s" cx="${X(i).toFixed(1)}" cy="${Y(x[i]).toFixed(1)}" r="4.5"/>`).join('');
    sig.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><line class="axis" x1="0" x2="${W}" y1="${H - 1}" y2="${H - 1}"/><path class="src" d="${src}"/>${skips}<path class="hold${anim ? ' draw' : ''}" id="hold" d="${hold}"/>${dots}</svg>`;
    const h = $('#hold', sig); if (anim) h.style.setProperty('--len', h.getTotalLength());
    anim = false;
  };
  const ro = new ResizeObserver(draw); ro.observe(sig);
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
