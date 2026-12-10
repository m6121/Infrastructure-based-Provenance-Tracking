import { QueryEngine, Store, TurtleParser, JsonLdParser } from './vendor/rdf-bundle.min.js';

const $ = (id) => document.getElementById(id);

const state = {
  manifest: null,
  queries: [],
  current: null,          // selected query entry
  original: '',           // text of the query file
  sources: [],            // { entry, quads, error, enabled }
  store: null,
  engine: new QueryEngine(),
  lastResult: null,       // { vars, rows } for CSV export and re-render
};

// Prefixes used to shorten IRIs in the result table. Prefixes declared in the
// current query are added on top of these.
const DEFAULT_PREFIXES = {
  rdf: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
  rdfs: 'http://www.w3.org/2000/01/rdf-schema#',
  owl: 'http://www.w3.org/2002/07/owl#',
  xsd: 'http://www.w3.org/2001/XMLSchema#',
  prov: 'http://www.w3.org/ns/prov#',
  foaf: 'http://xmlns.com/foaf/0.1/',
  schema: 'http://schema.org/',
  rocrate: 'https://w3id.org/ro/crate/1.2/context#',
  obo: 'http://purl.obolibrary.org/obo/',
  wd: 'https://www.wikidata.org/entity/',
  gndo: 'https://d-nb.info/standards/elementset/gnd#',
  'p-plan': 'http://purl.org/net/p-plan/#',
  repr: 'https://w3id.org/reproduceme#',
  dwprov: 'https://www.w3id.org/dwprov#',
  elaine: 'https://eln-provenance.elaine.uni-rostock.de/ontology/0.1/',
};

// ---------------------------------------------------------------- loading

async function init() {
  try {
    const res = await fetch('manifest.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`manifest.json: HTTP ${res.status}`);
    state.manifest = await res.json();
  } catch (e) {
    setStatus(`Could not load manifest.json (${e.message}). Build the site with build_site.py first.`, 'err');
    return;
  }
  state.queries = state.manifest.queries;
  renderQueryList();
  selectFromHash();
  window.addEventListener('hashchange', selectFromHash);
  await loadSources();
}

async function loadSources() {
  const entries = state.manifest.data;
  state.sources = entries.map((entry) => ({ entry, quads: null, error: null, enabled: true }));
  renderSourceList();
  setStatus(`Loading ${entries.length} data files…`);
  await Promise.all(state.sources.map(async (src) => {
    try {
      src.quads = await loadFile(src.entry);
    } catch (e) {
      src.error = e.message || String(e);
      src.enabled = false;
      console.error(src.entry.path, e);
    }
    renderSourceList();
  }));
  rebuildStore();
}

async function loadFile(entry) {
  const url = new URL(entry.path, document.baseURI).href;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  const baseIRI = entry.base || url;
  if (entry.format === 'turtle') {
    return new TurtleParser({ baseIRI }).parse(text);
  }
  return new Promise((resolve, reject) => {
    const quads = [];
    const parser = new JsonLdParser({ baseIRI });
    parser.on('data', (q) => quads.push(q));
    parser.on('error', reject);
    parser.on('end', () => resolve(quads));
    parser.write(text);
    parser.end();
  });
}

function rebuildStore() {
  const store = new Store();
  let files = 0;
  for (const src of state.sources) {
    if (src.enabled && src.quads) { store.addQuads(src.quads); files++; }
  }
  state.store = store;
  setStatus(`${store.size.toLocaleString('en')} triples from ${files} of ${state.sources.length} files`, 'ok');
  $('run-btn').disabled = !state.current;
}

function setStatus(text, kind = '') {
  const el = $('store-status');
  el.textContent = text;
  el.className = `store-status ${kind}`;
}

// ---------------------------------------------------------------- sidebar

function renderQueryList() {
  const nav = $('query-list');
  nav.replaceChildren();
  let lastGroup = null;
  for (const q of state.queries) {
    if (q.group !== lastGroup) {
      const g = document.createElement('div');
      g.className = 'group';
      g.textContent = q.group === '.' ? '/' : `${q.group}/`;
      nav.append(g);
      lastGroup = q.group;
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = q.name;
    b.title = q.path;
    b.dataset.path = q.path;
    b.addEventListener('click', () => { location.hash = `q=${encodeURIComponent(q.path)}`; });
    nav.append(b);
  }
}

function renderSourceList() {
  const box = $('source-list');
  box.replaceChildren();
  let lastComp = null;
  for (const src of state.sources) {
    const { entry } = src;
    if (entry.component !== lastComp) {
      const c = document.createElement('div');
      c.className = 'src-comp';
      c.textContent = entry.component;
      box.append(c);
      lastComp = entry.component;
    }
    const label = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = src.enabled;
    cb.disabled = !src.quads;
    cb.addEventListener('change', () => { src.enabled = cb.checked; rebuildStore(); });
    const name = document.createElement('span');
    name.className = 'src-name';
    const parts = entry.label.split('/');
    const file = parts.pop();
    name.textContent = parts.length ? parts.join('/') : file;
    name.title = entry.path;
    const meta = document.createElement('span');
    meta.className = 'src-meta';
    if (src.error) {
      meta.classList.add('src-error');
      meta.textContent = `failed: ${src.error}`;
    } else if (src.quads) {
      meta.textContent = `${parts.length ? `${file} · ` : ''}${src.quads.length.toLocaleString('en')} triples`;
    } else {
      meta.textContent = 'loading…';
    }
    label.append(cb, name, meta);
    box.append(label);
  }
}

// ---------------------------------------------------------------- query selection

function selectFromHash() {
  const m = location.hash.match(/q=([^&]+)/);
  const path = m ? decodeURIComponent(m[1]) : null;
  const q = state.queries.find((x) => x.path === path) || state.queries[0];
  if (q) selectQuery(q);
}

async function selectQuery(q) {
  state.current = q;
  for (const b of document.querySelectorAll('#query-list button')) {
    b.setAttribute('aria-current', b.dataset.path === q.path ? 'true' : 'false');
  }
  $('query-title').textContent = q.name;
  $('query-group').textContent = q.path;
  const dl = $('query-download');
  dl.href = q.path;
  dl.hidden = false;
  $('reset-btn').hidden = false;
  try {
    const res = await fetch(q.path, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.original = await res.text();
  } catch (e) {
    state.original = `# Could not load ${q.path}: ${e.message}`;
  }
  setEditor(state.original);
  clearResults('Run the query to see its results.');
  $('run-btn').disabled = !state.store;
  document.title = `${q.name} · Provenance SPARQL Queries`;
}

// ---------------------------------------------------------------- editor

const KEYWORDS = new Set(('select construct describe ask where prefix base distinct reduced from named optional union minus graph service bind values filter group by order having limit offset as asc desc not exists in a true false undef count sum min max avg sample group_concat separator str lang langmatches datatype bound iri uri bnode rand abs ceil floor round concat strlen ucase lcase encode_for_uri contains strstarts strends strbefore strafter year month day hours minutes seconds timezone tz now uuid struuid md5 sha1 sha256 sha384 sha512 coalesce if strlang strdt sameterm isiri isuri isblank isliteral isnumeric regex substr replace').split(' '));

function escapeHtml(s) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function highlight(src) {
  const re = /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(<[^<>\s"{}|^`\\]*>)|([?$][A-Za-z0-9_]+)|([A-Za-z_][A-Za-z0-9_-]*)/g;
  let out = '';
  let last = 0;
  for (const m of src.matchAll(re)) {
    out += escapeHtml(src.slice(last, m.index));
    const [tok, comment, str, iri, variable, word] = m;
    if (comment) out += `<span class="tok-comment">${escapeHtml(tok)}</span>`;
    else if (str) out += `<span class="tok-str">${escapeHtml(tok)}</span>`;
    else if (iri) out += `<span class="tok-iri">${escapeHtml(tok)}</span>`;
    else if (variable) out += `<span class="tok-var">${escapeHtml(tok)}</span>`;
    else if (word && KEYWORDS.has(word.toLowerCase()) && src[m.index + tok.length] !== ':') out += `<span class="tok-kw">${escapeHtml(tok)}</span>`;
    else out += escapeHtml(tok);
    last = m.index + tok.length;
  }
  out += escapeHtml(src.slice(last));
  // Trailing newline keeps the <pre> as tall as the textarea.
  return `${out}\n`;
}

function setEditor(text) {
  $('query-text').value = text;
  syncHighlight();
}

function syncHighlight() {
  const ta = $('query-text');
  $('highlight').innerHTML = highlight(ta.value);
  syncScroll();
}

function syncScroll() {
  const ta = $('query-text');
  const pre = document.querySelector('.editor-highlight');
  pre.scrollTop = ta.scrollTop;
  pre.scrollLeft = ta.scrollLeft;
}

// ---------------------------------------------------------------- running

async function runQuery() {
  if (!state.store || !state.current) return;
  const text = $('query-text').value;
  const btn = $('run-btn');
  btn.disabled = true;
  btn.textContent = 'Running…';
  $('result-meta').textContent = '';
  $('results').replaceChildren(message('empty', 'Running…'));
  $('csv-btn').hidden = true;
  state.lastResult = null;
  const t0 = performance.now();
  try {
    const result = await state.engine.query(text, { sources: [state.store] });
    if (result.resultType === 'bindings') {
      const stream = await result.execute();
      const meta = await result.metadata();
      const vars = (meta.variables || []).map((v) => (v.variable || v).value);
      const rows = await collect(stream);
      state.lastResult = { kind: 'bindings', vars, rows, prefixes: queryPrefixes(text) };
    } else if (result.resultType === 'quads') {
      const stream = await result.execute();
      const quads = await collect(stream);
      state.lastResult = {
        kind: 'quads',
        vars: ['subject', 'predicate', 'object'],
        rows: quads.map((q) => new Map([['subject', q.subject], ['predicate', q.predicate], ['object', q.object]])),
        prefixes: queryPrefixes(text),
      };
    } else if (result.resultType === 'boolean') {
      state.lastResult = { kind: 'boolean', value: await result.execute() };
    } else {
      throw new Error(`Unsupported result type: ${result.resultType}`);
    }
    const ms = Math.round(performance.now() - t0);
    renderResult(ms);
  } catch (e) {
    console.error(e);
    $('result-meta').textContent = '';
    $('results').replaceChildren(message('error', e.message || String(e)));
  } finally {
    btn.disabled = false;
    btn.textContent = 'Run query';
  }
}

function collect(stream) {
  return new Promise((resolve, reject) => {
    const items = [];
    stream.on('data', (x) => {
      if (typeof x.get === 'function' && typeof x.keys === 'function') {
        const m = new Map();
        for (const [k, v] of x) m.set(k.value, v);
        items.push(m);
      } else {
        items.push(x);
      }
    });
    stream.on('error', reject);
    stream.on('end', () => resolve(items));
  });
}

function queryPrefixes(text) {
  const p = { ...DEFAULT_PREFIXES };
  for (const m of text.matchAll(/PREFIX\s+([A-Za-z][\w.-]*)?:\s*<([^>]*)>/gi)) {
    p[m[1] || ''] = m[2];
  }
  return p;
}

// ---------------------------------------------------------------- rendering

function message(cls, text) {
  const p = document.createElement('p');
  p.className = cls;
  p.textContent = text;
  return p;
}

function clearResults(text) {
  state.lastResult = null;
  $('result-meta').textContent = '';
  $('csv-btn').hidden = true;
  $('results').replaceChildren(message('empty', text));
}

function renderResult(ms) {
  const r = state.lastResult;
  if (!r) return;
  const box = $('results');
  if (r.kind === 'boolean') {
    $('result-meta').textContent = ms != null ? `ASK · ${ms} ms` : '';
    box.replaceChildren(message('boolean', r.value ? 'true' : 'false'));
    return;
  }
  const label = r.kind === 'quads' ? 'triple' : 'row';
  if (ms != null) {
    r.meta = `${r.rows.length.toLocaleString('en')} ${label}${r.rows.length === 1 ? '' : 's'} · ${ms} ms`;
  }
  $('result-meta').textContent = r.meta || '';
  $('csv-btn').hidden = r.rows.length === 0;
  if (r.rows.length === 0) {
    box.replaceChildren(message('empty', 'The query returned no results.'));
    return;
  }
  const short = $('short-iris').checked;
  const table = document.createElement('table');
  const thead = table.createTHead().insertRow();
  const th0 = document.createElement('th');
  th0.className = 'rownum';
  th0.textContent = '#';
  thead.append(th0);
  for (const v of r.vars) {
    const th = document.createElement('th');
    th.textContent = r.kind === 'quads' ? v : `?${v}`;
    thead.append(th);
  }
  const tbody = table.createTBody();
  r.rows.forEach((row, i) => {
    const tr = tbody.insertRow();
    const n = tr.insertCell();
    n.className = 'rownum';
    n.textContent = i + 1;
    for (const v of r.vars) {
      const td = tr.insertCell();
      td.append(renderTerm(row.get(v), short ? r.prefixes : null));
    }
  });
  box.replaceChildren(table);
}

function shorten(iri, prefixes) {
  if (!prefixes) return iri;
  let best = null;
  for (const [p, ns] of Object.entries(prefixes)) {
    if (ns && iri.startsWith(ns) && (!best || ns.length > best[1].length)) best = [p, ns];
  }
  if (!best) return iri;
  const local = iri.slice(best[1].length);
  return `${best[0]}:${local}`;
}

function renderTerm(term, prefixes) {
  if (!term) {
    const s = document.createElement('span');
    s.className = 'term-unbound';
    s.textContent = '–';
    return s;
  }
  if (term.termType === 'NamedNode') {
    const a = document.createElement('a');
    a.className = 'term-iri';
    a.href = term.value;
    a.target = '_blank';
    a.rel = 'noopener';
    a.title = term.value;
    a.textContent = shorten(term.value, prefixes);
    return a;
  }
  if (term.termType === 'BlankNode') {
    const s = document.createElement('span');
    s.className = 'term-bnode';
    s.textContent = `_:${term.value}`;
    return s;
  }
  const frag = document.createDocumentFragment();
  const s = document.createElement('span');
  s.className = 'term-lit';
  s.textContent = term.value;
  frag.append(s);
  let tag = '';
  if (term.language) tag = `@${term.language}`;
  else if (term.datatype && !/#string$/.test(term.datatype.value)) tag = shorten(term.datatype.value, prefixes || DEFAULT_PREFIXES);
  if (tag) {
    const t = document.createElement('span');
    t.className = 'term-tag';
    t.textContent = tag;
    frag.append(t);
  }
  return frag;
}

function downloadCsv() {
  const r = state.lastResult;
  if (!r || !r.rows) return;
  const esc = (s) => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const lines = [r.vars.map(esc).join(',')];
  for (const row of r.rows) lines.push(r.vars.map((v) => esc(row.get(v)?.value ?? '')).join(','));
  const blob = new Blob([`${lines.join('\r\n')}\r\n`], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${state.current?.name || 'results'}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------------------------------------------------------------- events

$('query-text').addEventListener('input', syncHighlight);
$('query-text').addEventListener('scroll', syncScroll);
$('query-text').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); runQuery(); }
  if (e.key === 'Tab' && !e.shiftKey) {
    e.preventDefault();
    const ta = e.target;
    const { selectionStart: s, selectionEnd: end } = ta;
    ta.setRangeText('  ', s, end, 'end');
    syncHighlight();
  }
});
$('run-btn').addEventListener('click', runQuery);
$('reset-btn').addEventListener('click', () => { setEditor(state.original); });
$('csv-btn').addEventListener('click', downloadCsv);
$('short-iris').addEventListener('change', () => renderResult(null));

init();
