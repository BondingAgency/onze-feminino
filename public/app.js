const app = document.getElementById('app');
let DB = { competitions: [] };
const FOLLOW_KEY = 'elas-follow';
const getFollow = () => { try { return JSON.parse(localStorage.getItem(FOLLOW_KEY)) || []; } catch { return []; } };
const setFollow = (a) => { try { localStorage.setItem(FOLLOW_KEY, JSON.stringify(a)); } catch {} };
const fKey = (c, t) => c + ':' + t;
// Campeonatos favoritos (guardados neste dispositivo, como as equipas seguidas)
const FAVC_KEY = 'elas-fav-comps';
const getFavC = () => { try { return JSON.parse(localStorage.getItem(FAVC_KEY)) || []; } catch { return []; } };
const setFavC = (a) => { try { localStorage.setItem(FAVC_KEY, JSON.stringify(a)); } catch {} };
const isFavC = (id) => getFavC().includes(id);
const favOrder = (list) => { const f = getFavC(); return [...list].sort((a, b) => f.includes(b.id) - f.includes(a.id)); };
const cstar = (id, cls = '') => `<button type="button" class="cstar ${isFavC(id) ? 'on' : ''} ${cls}" data-cstar="${id}" aria-pressed="${isFavC(id)}" aria-label="${isFavC(id) ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}" title="Campeonato favorito">${isFavC(id) ? '★' : '☆'}</button>`;

const fmtDate = (d) => d ? new Date(d + 'T12:00').toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '') : 'Data por definir';
const todayStr = () => new Date().toISOString().slice(0, 10);
const tname = (c, id) => (c.teams.find((t) => t.id === id) || { name: '?' }).name;
const sname = (c, id) => { const t = c.teams.find((x) => x.id === id); return t ? t.short || t.name : '?'; };

const crestSrc = (id) => 'clubes/' + id.replace(/-b$/, '') + '.png';
const CREST = (c, id, s = 34) => { const n = tname(c, id), src = crestSrc(id); return `<span class="cr" style="--s:${s}px;background:${colorOf(id)}"><b>${esc(initials(n))}</b>${src ? `<img src="${src}" alt="" decoding="async" onerror="this.remove()">` : ''}</span>`; };

const roundName = (c, r) => (c && c.rounds && c.rounds[r]) || `Jornada ${r}`;
function matchCard(c, m, withComp, noDate) {
  const done = played(m);
  const pw = done && +m.hg === +m.ag && m.pen;                      // decidido nos penáltis
  const hw = done && (+m.hg > +m.ag || (pw && m.pen[0] > m.pen[1])), aw = done && (+m.ag > +m.hg || (pw && m.pen[1] > m.pen[0]));
  const row = (id, g, lo) => `<div class="tn ${lo ? 'lo' : ''}">${CREST(c, id, 30)}<span>${esc(sname(c, id))}</span>${done ? `<b class="g">${g}</b>` : ''}</div>`;
  const info = [];
  if (done) info.push('<span class="ft">Final</span>'); else info.push(`<b>${esc(m.time || '--:--')}</b>`);
  if (m.pen) info.push(`<small>g.p. ${m.pen[0]}–${m.pen[1]}</small>`);
  if (!noDate) info.push(`<small>${shortDate(m.date)}</small>`);
  if (withComp) info.push(`<small>${esc(c.name.replace(/ Feminina$/, ''))}${m.serie ? ' ' + esc(m.serie.replace(/^Série /, '')) : ''}${c.cup ? ' · ' + esc(roundName(c, m.round)) : ''}</small>`);
  else if (m.serie) info.push(`<small>${esc(m.serie.replace(/^Série /, 'Série '))}</small>`);
  return `<a class="match" href="#/c/${c.id}/jogo/${m.id}"><div class="fxt">${row(m.home, m.hg, aw)}${row(m.away, m.ag, hw)}</div><div class="fxr">${info.join('')}</div></a>`;
}
const shortDate = (d) => d ? new Date(d + 'T12:00').toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric' }).replace('.', '').replace(/^./, (x) => x.toUpperCase()).replace(',', '') : 'Por definir';
function untilLabel(m) {
  if (played(m)) return 'Terminado';
  if (!m.date) return 'Data por definir';
  const h = (new Date(m.date + 'T' + (m.time || '12:00')) - new Date()) / 36e5;
  if (h < -2.5) return 'Resultado por chegar';
  if (h < 0) return 'A decorrer';
  if (h < 1) return `Começa em ${Math.max(1, Math.round(h * 60))} min`;
  if (h < 36) return `Começa em ${Math.round(h)} h`;
  const d = Math.round(h / 24);
  return `Faltam ${d} dias`;
}
const compShort = (c) => c.name.replace(/ Feminina$/, '');

function lastRounds(all) {
  const groups = {};
  all.filter(({ m }) => played(m)).forEach((x) => { const k = x.c.id + '|' + (x.m.serie || ''); (groups[k] = groups[k] || []).push(x); });
  const out = [];
  Object.values(groups).forEach((g) => {
    const rounds = [...new Set(g.map((x) => +x.m.round))].sort((a, b) => b - a);
    let pick = g.filter((x) => +x.m.round === rounds[0]);
    if (pick.length < 3 && rounds[1] !== undefined) pick = pick.concat(g.filter((x) => +x.m.round === rounds[1])).slice(0, 4);
    out.push(...pick.sort((a, b) => (b.m.date + b.m.time).localeCompare(a.m.date + a.m.time)));
  });
  return out;
}

function byComp(items, noDate) {
  const groups = [];
  for (const it of items) {
    const key = it.c.id + '|' + (it.m.serie || '');
    let g = groups.find((x) => x.key === key);
    if (!g) groups.push((g = { key, c: it.c, serie: it.m.serie, ms: [] }));
    g.ms.push(it.m);
  }
  const ord = (g) => DB.competitions.indexOf(g.c) * 10 + (g.c.series ? g.c.series.findIndex((sr) => sr.name === g.serie) + 1 : 0);
  groups.sort((a, b) => ord(a) - ord(b));
  return groups.map((g) => `<a class="cgh" href="#/c/${g.c.id}">${EMB(20, g.c.id)}<span>${esc(compShort(g.c))}</span>${g.serie ? `<span class="cgs">${esc(g.serie)}</span>` : ''}</a>${g.ms.map((m) => matchCard(g.c, { ...m, serie: undefined }, false, noDate)).join('')}`).join('');
}

// Menos opções à vista: grupos que se abrem com um toque (lembra-se do que ficou aberto)
const abertos = new Map();
const grupo = (k, aberto, cabeca, corpo) => `<details class="gr" data-k="${k}" ${(abertos.has(k) ? abertos.get(k) : aberto) ? 'open' : ''}><summary>${cabeca}<i aria-hidden="true"></i></summary><div class="grc">${corpo}</div></details>`;
document.addEventListener('toggle', (e) => { if (e.target.matches && e.target.matches('details.gr')) abertos.set(e.target.dataset.k, e.target.open); }, true);
const nJogos = (n) => `${n} ${n === 1 ? 'jogo' : 'jogos'}`;
// uma linha por competição; só a primeira (a favorita, se houver) vem aberta
function porCompeticao(prefixo, items) {
  const comps = favOrder(DB.competitions).filter((c) => items.some((x) => x.c === c));
  return comps.map((c, i) => {
    const ms = items.filter((x) => x.c === c).map((x) => x.m);
    const series = [...new Set(ms.map((m) => m.serie || ''))].sort((a, b) => a.localeCompare(b, 'pt'));
    const corpo = series.map((sr) => `${sr ? `<div class="dh">${esc(sr)}</div>` : ''}${ms.filter((m) => (m.serie || '') === sr).map((m) => matchCard(c, { ...m, serie: undefined })).join('')}`).join('');
    return grupo(`${prefixo}:${c.id}`, i === 0, `${EMB(26, c.id)}<span>${esc(compShort(c))}</span><small>${nJogos(ms.length)}</small>`, corpo);
  }).join('');
}

function allMatches() { return DB.competitions.flatMap((c) => c.matches.map((m) => ({ c, m }))); }

function home() {
  const all = allMatches();
  const t = todayStr();
  const up = all.filter(({ m }) => !played(m) && (m.date || '9999') >= t).sort((a, b) => (a.m.date + a.m.time).localeCompare(b.m.date + b.m.time));
  const lim = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  const week = up.filter(({ m }) => m.date <= lim);
  const next = week.length ? week : up.slice(0, 4);
  const last = lastRounds(all);
  const c0 = DB.competitions.find((c) => c.matches.some(played));
  const head = (title, href, label) => `<div class="sh2"><h2>${title}</h2><a href="${href}">${label} ›</a></div>`;
  app.innerHTML = `${heroCard(all, t)}
  <div class="compchips">${favOrder(DB.competitions).map((c) => `<a class="cchip" href="#/c/${c.id}">${EMB(26, c.id)}${esc(compShort(c))}${isFavC(c.id) ? '<i class="fav">★</i>' : ''}</a>`).join('')}</div>
  ${followBlock()}${favBlock()}
  <div class="cols"><div>${head(week.length ? 'Esta semana' : 'Próximos jogos', '#/jogos/proximos', 'Ver tudo')}${next.length ? porCompeticao('semana', next) : '<div class="empty">Ainda não há jogos marcados.</div>'}</div>
  <div>${head('Últimos resultados', '#/jogos/resultados', 'Ver tudo')}${last.length ? porCompeticao('ultimos', last) : '<div class="empty">Ainda não há resultados.</div>'}</div>
  ${c0 ? `<div class="stand-col home-tab">${head('Classificação', `#/c/${c0.id}/classificacao`, esc(compShort(c0)))}<div class="mini">${tabela(c0)}</div></div>` : ''}</div>`;
}

// Jogo em destaque de cada favorito (equipas seguidas e campeonatos favoritos): o próximo jogo, ou o último se não houver próximo
function featured(list, t) {
  const byDate = [...list].sort((x, y) => (x.m.date + x.m.time).localeCompare(y.m.date + y.m.time));
  return byDate.find(({ m }) => !played(m) && (m.date || '9999') >= t) || [...byDate].reverse().find(({ m }) => played(m)) || null;
}
function heroItems(all, t) {
  const out = [], seen = new Set(), add = (it, tag) => { if (!it) return; const k = it.c.id + '|' + it.m.id; if (seen.has(k)) return; seen.add(k); out.push({ ...it, tag }); };
  for (const k of getFollow()) {                                   // equipas que segue
    const [cid, tid] = k.split(':'), c = DB.competitions.find((x) => x.id === cid); if (!c) continue;
    add(featured(c.matches.filter((m) => m.home === tid || m.away === tid).map((m) => ({ c, m })), t), tname(c, tid));
  }
  for (const id of getFavC()) {                                    // campeonatos favoritos
    const c = DB.competitions.find((x) => x.id === id); if (!c) continue;
    add(featured(c.matches.map((m) => ({ c, m })), t), compShort(c));
  }
  if (!out.length) add(featured(all, t), '');                      // sem favoritos: o jogo mais próximo de todos
  return out.slice(0, 8);
}
function heroOne({ c, m, tag }, fav) {
  const done = played(m);
  const side = (id) => { const r = teamRow(c, id); return `<a class="ht" href="${teamHref(c, id)}">${CREST(c, id, 78)}<span>${esc(sname(c, id))}</span><small>${r ? r.pos + '.º lugar' : '&nbsp;'}</small></a>`; };
  const day = m.date ? new Date(m.date + 'T12:00').toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', '').replace(/^./, (x) => x.toUpperCase()) : 'Data por definir';
  return `<section class="hero">${fav && tag ? `<div class="hfav">★ ${esc(tag)}</div>` : ''}<div class="hk">${EMB(24, c.id)}<span>${esc(compShort(c))}</span><span class="dot"></span><span>${esc(roundName(c, m.round))}</span><span class="cd">${untilLabel(m)}</span></div>
  <div class="hm">${side(m.home)}<div class="hc"><div class="hs">${done ? `${m.hg}–${m.ag}` : esc(m.time || '--:--')}</div><div class="hd">${day}</div></div>${side(m.away)}</div>
  <div class="hb"><a class="b1" href="#/c/${c.id}/jogo/${m.id}">Ver jogo</a><a class="b2" href="#/c/${c.id}/jogos/${m.round}">${esc(roundName(c, m.round))}</a></div></section>`;
}
function heroCard(all, t) {
  const items = heroItems(all, t); if (!items.length) return '';
  const fav = getFollow().length || getFavC().length;
  if (items.length === 1) return heroOne(items[0], fav);
  return `<div class="herow" role="region" aria-label="Jogos dos teus favoritos">${items.map((it) => `<div class="hslide">${heroOne(it, true)}</div>`).join('')}</div><div class="hdots" aria-hidden="true">${items.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>`;
}
// pontos do carrossel acompanham o scroll (o scroll não borbulha, por isso ouve em captura)
document.addEventListener('scroll', (e) => {
  const r = e.target; if (!r || !r.classList || !r.classList.contains('herow')) return;
  const i = Math.round(r.scrollLeft / Math.max(1, r.clientWidth)), d = r.nextElementSibling;
  if (d && d.classList.contains('hdots')) [...d.children].forEach((x, j) => x.classList.toggle('on', j === i));
}, true);

function followBlock() {
  const f = getFollow();
  if (!f.length) return `<a class="follow" href="#/conta"><div class="t">☆ Segue a tua equipa</div><div>Os jogos dela passam a aparecer aqui, no topo.</div></a>`;
  const items = [];
  for (const k of f) {
    const [cid, tid] = k.split(':');
    const c = DB.competitions.find((x) => x.id === cid);
    if (!c) continue;
    const ms = c.matches.filter((m) => m.home === tid || m.away === tid);
    const n = ms.filter((m) => !played(m)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
    const l = ms.filter(played).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))[0];
    items.push(`<div class="follow"><div class="t">★ ${esc(tname(c, tid))}</div>${l ? matchCard(c, l) : ''}${n ? matchCard(c, n) : ''}</div>`);
  }
  return items.join('');
}

function favBlock() {
  const t = todayStr();
  return getFavC().map((id) => DB.competitions.find((c) => c.id === id)).filter(Boolean).map((c) => {
    const nx = c.matches.filter((m) => !played(m) && (m.date || '9999') >= t).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 3);
    const last = c.matches.filter(played).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)).slice(0, 3);
    const sec = (title, l) => l.length ? `<div class="dh">${title}</div>${l.map((m) => matchCard(c, m)).join('')}` : '';
    return `<div class="follow favc"><div class="t">★ ${esc(c.name)}<a class="all" href="#/c/${c.id}">Ver tudo ›</a></div>${sec('Últimos resultados', last)}${sec('Próximos jogos', nx)}${!last.length && !nx.length ? '<div class="empty sm">Ainda não há jogos.</div>' : ''}</div>`;
  }).join('');
}

const EMB = (s, id) => id === "liga-bpi" ? `<span class="emb bpi" style="--s:${s}px"><img src="ligas/liga-bpi.png" alt=""></span>` : `<span class="emb" style="--s:${s}px"><img src="ligas/emblema-fpf-feminino.png" alt=""></span>`;

function sideLeagues(active) {
  return `<h2>Ligas</h2>${favOrder(DB.competitions).map((c) => `<a class="sl ${c.id === active ? 'on' : ''}" href="#/c/${c.id}">${EMB(30, c.id)}<span>${esc(c.name)}</span>${isFavC(c.id) ? '<i class="fav">★</i>' : ''}</a>`).join('')}`;
}

function compCards() {
  return favOrder(DB.competitions).map((c) => `<div class="compw"><a class="comp" href="#/c/${c.id}">${EMB(52, c.id)}<div><div class="t">${esc(c.name)}</div><div class="s">Época ${esc(c.season)}</div></div><div class="go">›</div></a>${cstar(c.id, 'abs')}</div>`).join('');
}

function ligas() { app.innerHTML = `<h1>Competições</h1><p class="sub">Escolhe a liga. Toca na ☆ para a pôr nos teus favoritos.</p><div class="cards">${compCards()}</div>`; }

function comp(id, tab, arg) {
  const c = DB.competitions.find((x) => x.id === id);
  if (!c) return (app.innerHTML = '<div class="empty">Competição não encontrada.</div>');
  tab = tab || (!c.matches.length && c.series ? 'classificacao' : 'jogos');
  const tabs = [['jogos', 'Jogos'], ['classificacao', 'Classificação'], ['equipas', 'Equipas']].filter(([k]) => !(c.cup && k === 'classificacao'));
  let body = '';
  if (tab === 'jogos') body = jogos(c, arg);
  else if (tab === 'classificacao') body = tabela(c);
  else body = equipas(c);
  app.innerHTML = `<a class="back" href="#/ligas">‹ Competições</a><div class="ch">${EMB(64, c.id)}<div><h1>${esc(c.name)}</h1><p class="sub">Época ${esc(c.season)}</p></div>${cstar(c.id)}</div>
  <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${k === tab}" data-go="#/c/${id}/${k}">${l}</button>`).join('')}</div>${body}`;
}

function jogos(c, arg) {
  const rounds = [...new Set(c.matches.map((m) => +m.round))].sort((a, b) => a - b);
  if (!rounds.length) return '<div class="empty">Ainda não há jornadas nesta competição.</div>';
  const t = todayStr();
  let r = +arg;
  if (!rounds.includes(r)) {
    // jornada atual = a do próximo jogo por data; se já acabou, a do último jogo
    const byDate = [...c.matches].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const nx = byDate.find((m) => !played(m) && (m.date || '9999') >= t);
    const last = [...byDate].reverse().find(played);
    r = nx ? +nx.round : last ? +last.round : rounds[0];
  }
  const ms = c.matches.filter((m) => +m.round === r).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const days = [...new Set(ms.map((m) => m.date))];
  const range = days.length > 1 ? `${fmtDate(days[0])} a ${fmtDate(days[days.length - 1])}` : fmtDate(days[0]);
  const chips = `<div class="chips">${rounds.map((n) => `<button class="chip ${n === r ? 'on' : ''}" data-go="#/c/${c.id}/jogos/${n}">${n}</button>`).join('')}</div>`;
  const byDay = (list) => [...new Set(list.map((m) => m.date))].map((d) => `<div class="dh">${fmtDate(d)}</div>${list.filter((m) => m.date === d).map((m) => matchCard(c, { ...m, serie: undefined }, false, true)).join('')}`).join('');
  const groups = c.series
    ? c.series.map((sr) => { const l = ms.filter((m) => m.serie === sr.name); return l.length ? `<div class="sh">${esc((c.phase ? c.phase + ' · ' : '') + sr.name)}</div>${byDay(l)}` : ''; }).join('') + byDay(ms.filter((m) => !c.series.some((sr) => sr.name === m.serie)))
    : byDay(ms);
  const ri = rounds.indexOf(r), pr = rounds[ri - 1], nx = rounds[ri + 1];
  const arrow = (n, l, lab) => `<button class="rnav" ${n ? `data-go="#/c/${c.id}/jogos/${n}"` : 'disabled'} aria-label="${lab}">${l}</button>`;
  return `<div class="rh"><div class="rt2">${arrow(pr, '‹', 'Jornada anterior')}<strong>${esc(roundName(c, r))}</strong>${arrow(nx, '›', 'Jornada seguinte')}</div><span>${range}</span></div>${chips}${groups}`;
}

function tabela(c) {
  if (c.series) {
    const fm = Object.fromEntries(standings(c).map((t) => [t.id, t.form]));
    return c.series.map((sr) => {
      const rows = sr.table.map((r) => ({ ...r, name: tname(c, r.id), form: fm[r.id] || [] }));
      return `<div class="sh">${esc((c.phase ? c.phase + ' · ' : '') + sr.name)}</div><div style="height:10px"></div>${tabelaRows(c, rows)}`;
    }).join('<div style="height:18px"></div>') + LEG;
  }
  return tabelaRows(c, standings(c)) + LEG;
}
const LEG = '<div class="leg"><span><i class="v"></i>Vitória</span><span><i class="e"></i>Empate</span><span><i class="d"></i>Derrota</span><span class="lt">Toca numa equipa para ver os jogos dela</span></div>';

function tabelaRows(c, s) {
  if (!s.length) return '<div class="empty">Ainda não há equipas nesta competição.</div>';
  return `<table class="tbl"><thead><tr><th>#</th><th class="nm">Equipa</th><th>J</th><th class="hide-s">V</th><th class="hide-s">E</th><th class="hide-s">D</th><th>DG</th><th>Pts</th><th class="hide-s">Forma</th></tr></thead><tbody>${s.map((t, i) => `<tr class="go" data-go="${teamHref(c, t.id)}"><td class="ps">${i + 1}</td><td class="nm"><span class="tn">${CREST(c, t.id, 26)}${esc(t.name)}</span></td><td>${t.j}</td><td class="hide-s">${t.v}</td><td class="hide-s">${t.e}</td><td class="hide-s">${t.d}</td><td>${t.gm - t.gs > 0 ? '+' : ''}${t.gm - t.gs}</td><td class="pt">${t.pts}</td><td class="hide-s"><div class="form">${t.form.slice(-5).map((f) => `<i class="${f}">${f.toUpperCase()}</i>`).join('')}</div></td></tr>`).join('')}</tbody></table>`;
}

function equipas(c) {
  if (!c.teams.length) return '<div class="empty">Ainda não há equipas.</div>';
  const f = getFollow();
  return '<div class="tgrid">' + [...c.teams].sort((a, b) => a.name.localeCompare(b.name, 'pt')).map((t) => `<div class="team go" data-go="${teamHref(c, t.id)}">${CREST(c, t.id, 38)}<div>${esc(t.name)}</div><button class="star ${f.includes(fKey(c.id, t.id)) ? 'on' : ''}" data-star="${fKey(c.id, t.id)}" aria-label="Seguir ${esc(t.name)}">★</button></div>`).join('') + '</div>';
}

const JOGOS_POR_VEZ = 12, jogosVer = { chave: '', n: JOGOS_POR_VEZ };
document.addEventListener('click', (e) => { if (e.target.closest('[data-vermais]')) { jogosVer.n += JOGOS_POR_VEZ; const y = scrollY; route(); scrollTo(0, y); } });
function jogosAll(mode, cf) {
  mode = mode === 'resultados' ? 'resultados' : 'proximos';
  const t = todayStr();
  const comps = DB.competitions.filter((c) => c.matches.length);
  const fol = getFollow();
  const favc = getFavC().filter((id) => comps.some((c) => c.id === id));
  if (!comps.some((c) => c.id === cf) && !(cf === 'minha' && fol.length) && !(cf === 'fav' && favc.length)) cf = '';
  const all = allMatches().filter(({ c, m }) => !cf || (cf === 'minha' ? fol.includes(fKey(c.id, m.home)) || fol.includes(fKey(c.id, m.away)) : cf === 'fav' ? favc.includes(c.id) : c.id === cf));
  const list = mode === 'proximos'
    ? all.filter(({ m }) => !played(m) && (m.date || '9999') >= t).sort((a, b) => (a.m.date + a.m.time).localeCompare(b.m.date + b.m.time))
    : all.filter(({ m }) => played(m)).sort((a, b) => (b.m.date + b.m.time).localeCompare(a.m.date + a.m.time));
  const days = [...new Set(list.map(({ m }) => m.date))];
  if (jogosVer.chave !== mode + '|' + cf) Object.assign(jogosVer, { chave: mode + '|' + cf, n: JOGOS_POR_VEZ });
  let vistos = 0, resto = 0, blocos = '';
  for (const d of days) {
    const doDia = list.filter(({ m }) => m.date === d), mostra = [];
    for (const k of new Set(doDia.map(({ c, m }) => c.id + '|' + (m.serie || '')))) {   // não parte um grupo a meio
      const g = doDia.filter(({ c, m }) => c.id + '|' + (m.serie || '') === k);
      if (vistos < jogosVer.n) { mostra.push(...g); vistos += g.length; } else resto += g.length;
    }
    if (mostra.length) blocos += `<div class="dh">${fmtDate(d)}</div>${byComp(mostra, true)}`;
  }
  const body = list.length
    ? blocos + (resto ? '<button type="button" class="vermais" data-vermais>Mostrar mais jogos</button>' : '')
    : `<div class="empty">${mode === 'proximos' ? 'Ainda não há jogos marcados.' : 'Ainda não há resultados.'}</div>`;
  app.innerHTML = `<h1>Jogos</h1><p class="sub">${cf === 'minha' ? 'Jogos das equipas que segues' : cf === 'fav' ? 'Jogos dos teus campeonatos favoritos' : cf ? esc(DB.competitions.find((c) => c.id === cf).name) : 'Todas as competições'}, por data.</p>
  <div class="tabs" role="tablist"><button role="tab" aria-selected="${mode === 'proximos'}" data-go="#/jogos/proximos/${cf}">Próximos</button><button role="tab" aria-selected="${mode === 'resultados'}" data-go="#/jogos/resultados/${cf}">Resultados</button></div>
  ${comps.length > 1 ? `<div class="filt">${[['', 'Todas'], ...(favc.length ? [['fav', '★ Favoritos']] : []), ...(fol.length ? [['minha', '★ A minha equipa']] : []), ...favOrder(comps).map((c) => [c.id, compShort(c)])].map(([id, l]) => `<button class="pill ${id === cf ? 'on' : ''}" data-go="#/jogos/${mode}/${id}">${esc(l)}</button>`).join('')}</div>` : ''}${body}`;
}

function motmPh(c, mo) {
  const p = ((c.teams.find((t) => t.id === mo.team) || {}).squad || []).find((x) => x.name === mo.name);
  return p && p.ph ? `<span class="pph"><b>${esc(pinit(mo.name))}</b><img src="jogadoras/${esc(p.ph)}" alt="" onerror="this.remove()"></span>` : '';
}

function noticia(id) {
  const x = (DB.news || []).find((n) => n.id === id);
  if (!x) { noticias(); return; }
  app.innerHTML = `<a class="back" href="#/noticias">‹ Notícias</a><article class="nart">${x.img ? `<img src="${esc(x.img)}" alt="">` : ''}<div class="nk">${esc([x.date ? fmtDate(x.date) : '', x.tag || ''].filter(Boolean).join(' · '))}</div><h1>${esc(x.title || '')}</h1><p class="ns">${esc(x.summary || '')}</p></article>`;
}

function noticias() {
  const n = [...(DB.news || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const card = (x) => `<a class="news" ${x.url ? `href="${esc(x.url)}" target="_blank" rel="noopener"` : `href="#/noticias/${esc(x.id)}"`}>${x.img ? `<img src="${esc(x.img)}" alt="" loading="lazy">` : ''}<div class="nk">${esc(x.date ? fmtDate(x.date) : '')}</div><div class="nt">${esc(x.title || '')}</div></a>`;
  app.innerHTML = `<h1>Notícias</h1><p class="sub">O que se passa no futebol feminino.</p>${n.length ? `<div class="cols">${n.map(card).join('')}</div>` : '<div class="empty">Ainda não há notícias.</div>'}`;
}

function conta() {
  const f = getFollow();
  const dark = document.documentElement.dataset.theme === 'dark';
  const followed = f.map((k) => { const [cid, tid] = k.split(':'); const c = DB.competitions.find((x) => x.id === cid); return c ? { c, tid } : null; }).filter(Boolean);
  app.innerHTML = `<h1>Conta</h1><p class="sub">As tuas equipas e preferências. Fica guardado neste dispositivo.</p>
  <div class="acc"><div class="av"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg></div><div><div class="t">Adepta do Onze</div><div class="s">${followed.length ? `${followed.length} ${followed.length === 1 ? 'equipa seguida' : 'equipas seguidas'}` : 'Ainda não segues nenhuma equipa'}</div></div></div>
  <h2>Preferências</h2>
  <div class="opt"><div><div>Aspeto</div><div class="s">${{ auto: 'Igual ao telemóvel', light: 'Sempre claro', dark: 'Sempre escuro' }[document.documentElement.dataset.pref || 'auto']}</div></div><div class="seg">${[['auto', 'Auto'], ['light', 'Claro'], ['dark', 'Escuro']].map(([k, l]) => `<button class="${(document.documentElement.dataset.pref || 'auto') === k ? 'on' : ''}" data-theme-set="${k}">${l}</button>`).join('')}</div></div>
  <h2>As minhas equipas</h2>
  ${followed.length ? '<div class="tgrid">' + followed.map(({ c, tid }) => `<div class="team go" data-go="${teamHref(c, tid)}">${CREST(c, tid, 38)}<div>${esc(tname(c, tid))}<div class="s" style="color:#5b5a86;font-size:13px">${esc(c.name)}</div></div><button class="star on" data-star="${fKey(c.id, tid)}" aria-label="Deixar de seguir">★</button></div>`).join('') + '</div>' : '<div class="empty">Clica na estrela numa equipa para a seguires.</div>'}
  <h2>Campeonatos favoritos</h2>
  <div class="cards">${compCards()}</div>
  <h2>Seguir equipas</h2>
  ${favOrder(DB.competitions).filter((c) => c.teams.length).map((c) => grupo('seguir:' + c.id, false, `${EMB(26, c.id)}<span>${esc(compShort(c))}</span><small>${c.teams.length} equipas</small>`, equipas(c))).join('')}`;
}


const teamHref = (c, id) => `#/c/${c.id}/equipa/${id}`;
function teamRow(c, id) {
  if (c.cup) return null;
  if (c.series) for (const sr of c.series) { const i = sr.table.findIndex((r) => r.id === id); if (i > -1) return { ...sr.table[i], pos: i + 1, grp: (c.phase ? c.phase + ' · ' : '') + sr.name }; }
  const s = standings(c); const i = s.findIndex((r) => r.id === id);
  return i > -1 && s[i].j ? { ...s[i], pos: i + 1, grp: '' } : null;
}
// Fotos dos clubes: cada uma com a sua fonte (regra: nunca usar uma foto sem indicar de onde veio)
const FOTOS = {
  'clube-albergaria': { src: 'fotos/clube-albergaria.png', fonte: 'Instagram @clubealbergariafutfeminino', url: 'https://www.instagram.com/p/Df-hM8BBO9R/' },
  'gil-vicente': { src: 'fotos/gil-vicente.png', fonte: 'Instagram @gilvicente.fc', url: 'https://www.instagram.com/p/DgAvm_4Nv_W/' },
};
const fotoClube = (id) => { const f = FOTOS[id]; return f ? `<figure class="foto"><img src="${f.src}" alt="" loading="lazy"><figcaption>Foto: <a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.fonte)}</a></figcaption></figure>` : ''; };

// bandeira (emoji) a partir do código de país de 2 letras
const flag = (cc) => /^[A-Z]{2}$/.test(cc || '') ? `<img class="fl" src="bandeiras/${cc.toLowerCase()}.svg" alt="${cc}" title="${cc}" loading="lazy" onerror="this.remove()">` : '';
const pinit = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
// golos de cada jogadora nesta competição (as marcadoras vêm das fichas dos jogos)
function goalsBy(c, tid) {
  const g = {};
  for (const m of c.matches) for (const x of m.goals || []) { const side = x.team === 'home' ? m.home : m.away; if (side !== tid || x.note === 'autogolo') continue; g[x.player] = (g[x.player] || 0) + 1; }
  return g;
}
// primeiro e último nome (Manu Baptista Filipe → Manu Filipe)
const shortName = (n) => { const p = String(n).trim().split(/\s+/); return p.length > 2 ? p[0] + ' ' + p[p.length - 1] : p.join(' '); };
function plantel(c, t) {
  if (!t.squad || !t.squad.length) return '';
  const g = goalsBy(c, t.id), order = ['Guarda-redes', 'Defesa', 'Médio', 'Avançado'];
  const ph = (x) => `<span class="pph"><b>${esc(pinit(x.name))}</b>${x.ph ? `<img src="jogadoras/${esc(x.ph)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ''}</span>`;
  const body = order.map((p) => ({ p, l: t.squad.filter((x) => x.pos === p).sort((a, b) => (a.n ?? 999) - (b.n ?? 999)) })).filter((o) => o.l.length)
    .map(({ p, l }) => `<div class="dh">${p === 'Guarda-redes' ? 'Guarda-redes' : p + 's'}</div><div class="plist">${l.map((x) => `<div class="pl">${ph(x)}<span class="pn">${x.n ?? '·'}</span><span class="pnb"><span class="pnm">${esc(shortName(x.name))}</span><span class="psub">${flag(x.nat)}${x.age ? '<span>' + x.age + ' anos</span>' : ''}</span></span><span class="pgl">${g[x.name] ? '⚽ ' + g[x.name] : ''}</span></div>`).join('')}</div>`).join('');
  return `<h2>Plantel</h2><p class="sub">${t.coach ? 'Treinador: <b>' + esc(t.coach) + '</b> · ' : ''}${t.squad.length} jogadoras</p>${body}`;
}
function equipa(cid, tid, tab) {
  const c = DB.competitions.find((x) => x.id === cid);
  const t = c && c.teams.find((x) => x.id === tid);
  if (!t) return (app.innerHTML = '<div class="empty">Equipa não encontrada.</div>');
  const on = getFollow().includes(fKey(c.id, t.id));
  const r = teamRow(c, t.id);
  const ms = c.matches.filter((m) => m.home === t.id || m.away === t.id);
  const next = ms.filter((m) => !played(m)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const res = ms.filter(played).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const stat = (k, v) => `<div class="st"><b>${v}</b><span>${k}</span></div>`;
  const gb = goalsBy(c, t.id), scorers = Object.entries(gb).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], 'pt'));
  const tabs = [['resumo', 'Resumo'], ['calendario', 'Calendário']];
  if (t.squad && t.squad.length) tabs.push(['plantel', 'Plantel']);
  if (scorers.length) tabs.push(['golos', 'Golos']);
  if (!tabs.some(([k]) => k === tab)) tab = 'resumo';
  const card = (m) => matchCard(c, { ...m, serie: undefined });
  let body = '';
  if (tab === 'resumo') {
    body = `<div class="cols"><div><h2>Próximos jogos</h2>${next.length ? next.slice(0, 6).map(card).join('') : '<div class="empty">Sem jogos marcados.</div>'}</div>
    <div><h2>Resultados</h2>${res.length ? res.slice(0, 6).map(card).join('') : '<div class="empty">Ainda sem resultados.</div>'}</div></div>`;
  } else if (tab === 'calendario') {
    const all = [...ms].sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time)), days = [...new Set(all.map((m) => m.date))];
    body = all.length ? days.map((d) => `<div class="dh">${fmtDate(d)}</div>${all.filter((m) => m.date === d).map((m) => matchCard(c, { ...m, serie: undefined }, false, true)).join('')}`).join('') : '<div class="empty">Sem jogos.</div>';
  } else if (tab === 'plantel') {
    body = plantel(c, t);
  } else {
    const byName = Object.fromEntries((t.squad || []).map((x) => [x.name, x]));
    body = `<h2>Golos</h2><div class="plist">${scorers.map(([nm, n], i) => { const x = byName[nm] || { name: nm }; return `<div class="pl"><span class="pn">${i + 1}</span><span class="pph"><b>${esc(pinit(nm))}</b>${x.ph ? `<img src="jogadoras/${esc(x.ph)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ''}</span><span class="pnb"><span class="pnm">${esc(shortName(nm))}</span>${x.nat ? `<span class="psub">${flag(x.nat)}</span>` : ''}</span><span class="pgl" style="font-size:15px">⚽ ${n}</span></div>`; }).join('')}</div>`;
  }
  app.innerHTML = `<a class="back" href="#/c/${c.id}/classificacao">‹ ${esc(c.name)}</a>
  <div class="th">${CREST(c, t.id, 72)}<div class="thn"><h1>${esc(t.name)}</h1><p class="sub">${esc(c.name)}${r && r.grp ? ' · ' + esc(r.grp) : ''}</p></div>
  <button class="fbtn ${on ? 'on' : ''}" data-star="${fKey(c.id, t.id)}" aria-pressed="${on}" aria-label="Seguir equipa" title="Seguir">${on ? '★' : '☆'}</button></div>
  ${tab === 'resumo' ? fotoClube(t.id) : ''}
  ${r ? `<div class="stats">${stat('Posição', r.pos + '.º')}${stat('Pontos', r.pts)}${stat('Jogos', r.j)}${stat('V-E-D', `${r.v}-${r.e}-${r.d}`)}${stat('Golos', `${r.gm}:${r.gs}`)}</div>` : ''}
  <div class="tabs tabs-eq" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${k === tab}" data-go="#/c/${c.id}/equipa/${t.id}/${k}">${l}</button>`).join('')}</div>${body}`;
}

const MOTM_COMPS = ['liga-bpi'];
function jogo(cid, mid) {
  const c = DB.competitions.find((x) => x.id === cid);
  const m = c && c.matches.find((x) => x.id === mid);
  if (!m) return (app.innerHTML = '<div class="empty">Jogo não encontrado.</div>');
  const done = played(m);
  const side = (id) => `<a class="ht" href="${teamHref(c, id)}">${CREST(c, id, 64)}<span>${esc(sname(c, id))}</span></a>`;
  const meta = [c.name, c.phase && m.serie ? `${c.phase} · ${m.serie}` : m.serie, roundName(c, m.round)].filter(Boolean).map(esc).join(' · ');
  const when = [m.date ? fmtDate(m.date) : 'Data por definir', m.time, m.venue].filter(Boolean).map(esc).join(' · ');
  let h = `<a class="back" href="#/c/${c.id}/jogos/${m.round}">‹ ${esc(roundName(c, m.round))}</a>
  <div class="hero mh">${done || m.date ? `<button class="shico" data-share="${esc(c.id)}|${esc(m.id)}" type="button" aria-label="Partilhar jogo" title="Partilhar"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6"/></svg></button>` : ''}<div class="hk">${meta}</div>
  <div class="hm">${side(m.home)}<div class="hc"><div class="hs">${done ? `${m.hg}–${m.ag}` : esc(m.time || '--:--')}</div><div class="hd"><span class="stt ${done ? 'fin' : ''}">${done ? 'Terminado' : 'Por jogar'}</span></div>${m.pen ? `<div class="hd" style="margin-top:6px">g.p. ${m.pen[0]}–${m.pen[1]}</div>` : ''}</div>${side(m.away)}</div>
  <div class="hd mw">${when}</div></div>`;


  // Mulher do jogo (Liga BPI)
  if (MOTM_COMPS.includes(c.id)) {
    const mo = m.motm;
    h += `<h2>Mulher do jogo</h2>` + (mo && mo.name
      ? `<div class="motm">${motmPh(c, mo) || (mo.team ? CREST(c, mo.team, 48) : '')}<div><div class="mn">${esc(mo.name)}</div><div class="ms">${mo.team ? esc(tname(c, mo.team)) : ''}${mo.note ? ' · ' + esc(mo.note) : ''}</div></div><div class="mstar">★</div></div>`
      : `<div class="empty sm">${done ? 'A Mulher do jogo ainda não foi indicada.' : 'Conhecida no final do jogo.'}</div>`);
  }

  // Golos
  if (done) {
    const g = (m.goals || []).slice().sort((a, b) => (parseInt(a.min) || 0) - (parseInt(b.min) || 0));
    h += `<h2>Golos</h2>` + (g.length
      ? `<div class="goals">${g.map((x) => `<div class="gl ${x.team === 'away' ? 'aw' : ''}"><span class="gm">${esc(x.min)}'</span><span class="gp">${esc(x.player || '')}${x.note ? ` <i>(${esc(x.note)})</i>` : ''}</span></div>`).join('')}</div>`
      : `<div class="empty sm">${+m.hg + +m.ag === 0 ? 'Sem golos.' : 'As marcadoras ainda não estão disponíveis.'}</div>`);
  }
  if (m.foto && m.foto.src) h += `<figure class="foto"><img src="${esc(m.foto.src)}" alt="" loading="lazy"><figcaption>Foto: <a href="${esc(m.foto.url)}" target="_blank" rel="noopener">${esc(m.foto.fonte)}</a></figcaption></figure>`;

  // Resumo / antevisão
  if (done) {
    if (m.summary) h += `<h2>Resumo</h2><div class="sum">${String(m.summary).split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join('')}</div>`;   // sem resumo, não mostra nada
  } else {
    const rh = teamRow(c, m.home), ra = teamRow(c, m.away);
    const fm = c.cup ? {} : Object.fromEntries(standings(c).map((t) => [t.id, t.form]));
    const col = (id, r) => `<div class="pv">${CREST(c, id, 36)}<b>${esc(sname(c, id))}</b><span>${r ? `${r.pos}.º · ${r.pts} pts` : '—'}</span><div class="form">${(fm[id] || []).slice(-5).map((f) => `<i class="${f}">${f.toUpperCase()}</i>`).join('')}</div></div>`;
    h += `<h2>Frente a frente</h2><div class="prev">${col(m.home, rh)}<div class="vs">vs</div>${col(m.away, ra)}</div>`;
    if (m.summary) h += `<div class="sum">${String(m.summary).split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join('')}</div>`;
  }
  if (m.video) h += `<a class="btn pri vid" href="${esc(m.video)}" target="_blank" rel="noopener">▶ Ver vídeo do jogo</a>`;

  // Outros jogos da jornada
  const others = c.matches.filter((x) => x.round === m.round && x.id !== m.id && (!m.serie || x.serie === m.serie)).slice(0, c.cup ? 5 : 999);
  if (others.length) h += `<h2>Outros jogos da jornada</h2>${others.map((x) => matchCard(c, { ...x, serie: undefined }, false, false)).join('')}`;
  app.innerHTML = h;
}

const norm = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function procurar() {
  app.innerHTML = `<h1>Procurar</h1><div class="sbox"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="q" type="search" placeholder="Equipa ou competição" autocomplete="off" enterkeyhint="search"></div><div id="qr"></div>`;
}
function procurarRes(q) {
  const box = document.getElementById('qr'); if (!box) return;
  const n = norm(q).trim();
  const teams = []; DB.competitions.forEach((c) => c.teams.forEach((t) => { if (n && norm(t.name + ' ' + (t.short || '')).includes(n)) teams.push({ c, t }); }));
  const comps = DB.competitions.filter((c) => !n || norm(c.name).includes(n));
  teams.sort((a, b) => a.t.name.localeCompare(b.t.name, 'pt'));
  box.innerHTML = (comps.length ? `<div class="dh">Competições</div><div class="qlist">${comps.map((c) => `<a class="qi" href="#/c/${c.id}">${EMB(30, c.id)}<div class="qt">${esc(c.name)}</div><i>›</i></a>`).join('')}</div>` : '')
    + (teams.length ? `<div class="dh">Equipas</div><div class="qlist">${teams.slice(0, 60).map(({ c, t }) => `<a class="qi" href="${teamHref(c, t.id)}">${CREST(c, t.id, 30)}<div class="qt">${esc(t.name)}<small>${esc(compShort(c))}</small></div><i>›</i></a>`).join('')}</div>` : '')
    + (!n ? '<div class="empty sm">Escreve o nome de uma equipa para a encontrares.</div>' : '')
    + (!teams.length && !comps.length ? `<div class="empty">Nada encontrado para "${esc(q)}". Experimenta outro nome.</div>` : '');
}
document.addEventListener('input', (e) => { if (e.target.id === 'q') procurarRes(e.target.value); });

function groupMatches(root) {
  root.querySelectorAll('a.match').forEach((m) => {
    if (m.parentElement.classList.contains('list')) return;
    const w = document.createElement('div'); w.className = 'list'; m.before(w);
    let n = m;
    while (n && n.matches && n.matches('a.match')) { const nx = n.nextElementSibling; w.appendChild(n); n = nx; }
  });
}

function route() {
  const [, a, b, c, d, e5] = location.hash.split('/');
  const sec = a === 'ligas' || a === 'c' ? 'ligas' : a === 'jogos' ? 'jogos' : a === 'noticias' ? 'noticias' : a === 'conta' || a === 'seguir' ? 'conta' : a === 'procurar' ? '' : 'home';
  document.querySelectorAll('nav a[data-n]').forEach((x) => x.classList.toggle('on', x.dataset.n === sec));
  if (a === 'ligas') ligas();
  else if (a === 'c' && c === 'equipa') equipa(b, d, e5);
  else if (a === 'c' && c === 'jogo') jogo(b, d);
  else if (a === 'fundos') fundos(b, c);
  else if (a === 'c') comp(b, c, d);
  else if (a === 'jogos') jogosAll(b, c);
  else if (a === 'noticias') (b ? noticia(b) : noticias());
  else if (a === 'procurar') procurar();
  else if (a === 'conta' || a === 'seguir') conta();
  else home();
  app.innerHTML = `<div class="layout"><aside class="side">${sideLeagues(a === 'c' ? b : '')}</aside><div class="mainc">${app.innerHTML}</div></div>`;
  groupMatches(app);
  paintHeroes();
  paintRings();
  if (a === 'procurar') { procurarRes(''); setTimeout(() => document.getElementById('q')?.focus(), 50); }
  window.scrollTo(0, 0);
  document.querySelector('.chip.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
}

document.addEventListener('click', (e) => {
  const na = e.target.closest('nav a.on');
  if (na && (location.hash || '#/') === na.getAttribute('href')) { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  const ts = e.target.closest('[data-theme-set]');
  if (ts) { setPref(ts.dataset.themeSet); const y = scrollY; route(); scrollTo(0, y); return; }
  const cs = e.target.closest('[data-cstar]');
  if (cs) {
    e.preventDefault(); e.stopPropagation();
    const f = getFavC(), k = cs.dataset.cstar;
    setFavC(f.includes(k) ? f.filter((x) => x !== k) : [...f, k]);
    const y = scrollY; route(); scrollTo(0, y);
    return;
  }
  const s = e.target.closest('[data-star]');
  if (s) {
    const f = getFollow(), k = s.dataset.star;
    setFollow(f.includes(k) ? f.filter((x) => x !== k) : [...f, k]);
    s.classList.toggle('on');
    if (s.classList.contains('fbtn')) { const on = s.classList.contains('on'); s.textContent = on ? '★' : '☆'; s.setAttribute('aria-pressed', on); }
    if (location.hash.startsWith('#/conta') || location.hash.startsWith('#/seguir')) { const y = scrollY; route(); scrollTo(0, y); }
    return;
  }
  const g = e.target.closest('[data-go]');
  if (g) location.hash = g.dataset.go;
});

let tx0 = null, ty0 = 0;
document.addEventListener('touchstart', (e) => { if (!/^#\/c\/[^/]+(\/jogos)?(\/\d+)?$/.test(location.hash) || (e.target.closest && e.target.closest('.chips,.compchips,.filt,.tabs'))) { tx0 = null; return; } tx0 = e.touches[0].clientX; ty0 = e.touches[0].clientY; }, { passive: true });
document.addEventListener('touchend', (e) => {
  if (tx0 === null) return;
  const dx = e.changedTouches[0].clientX - tx0, dy = e.changedTouches[0].clientY - ty0; tx0 = null;
  if (Math.abs(dx) < 70 || Math.abs(dy) > 45) return;
  const btn = document.querySelectorAll('.rnav')[dx > 0 ? 0 : 1];
  if (btn && btn.dataset.go) location.hash = btn.dataset.go;
}, { passive: true });

async function load() {
  try { DB = await (await fetch('/api/data', { cache: 'no-store' })).json(); } catch { app.innerHTML = '<div class="empty">Não foi possível carregar os dados.</div>'; return; }
  route();
}
// ===== Puxar para atualizar, com a seta que vira =====
const PTR = document.getElementById('ptr'), PTR_TXT = PTR.querySelector('span');
const PTR_LIMITE = 64, PTR_ALTURA = 56;
const PTR_FRASES = { puxa: 'Puxa para atualizar', pronto: 'Larga para atualizar', carrega: 'A atualizar…', feito: 'Atualizado agora mesmo', erro: 'Não foi possível atualizar' };
let ptrBusy = false, ptrG = null;
function ptrSet(estado, altura, suave) {
  PTR.classList.toggle('anim', !!suave);
  if (PTR.dataset.e !== estado) { PTR.dataset.e = estado; PTR_TXT.textContent = PTR_FRASES[estado] || ''; }
  PTR.style.height = altura + 'px';
}
// o que mudou em cada jogo (resultado, dia, hora ou marcadoras), para o destacar depois de atualizar
const jogosAssim = () => new Map((DB ? DB.competitions : []).flatMap((c) => c.matches.map((m) => [`#/c/${c.id}/jogo/${m.id}`, JSON.stringify([m.date, m.time, m.hg, m.ag, (m.goals || []).length])])));
async function refresh() {
  if (ptrBusy) return;
  if (!DB) return load();
  ptrBusy = true; ptrSet('carrega', PTR_ALTURA, true);
  const antes = jogosAssim();
  try {
    const ctl = new AbortController(), fim = setTimeout(() => ctl.abort(), 10000);
    const [novo] = await Promise.all([
      fetch('/api/data', { cache: 'no-store', signal: ctl.signal }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }),
      new Promise((r) => setTimeout(r, 700)),   // tempo mínimo para se perceber que atualizou
    ]);
    clearTimeout(fim);
    DB = novo;
    const y = window.scrollY; route(); window.scrollTo(0, y);
    const depois = jogosAssim();
    const mudou = [...depois].filter(([k, v]) => antes.get(k) !== v).map(([k]) => k);
    mudou.forEach((k) => app.querySelectorAll(`a.match[href="${k}"]`).forEach((el) => { el.closest('details')?.setAttribute('open', ''); el.classList.add('novo'); setTimeout(() => el.classList.remove('novo'), 6000); }));
    ptrSet('feito', PTR_ALTURA, true);
    await new Promise((r) => setTimeout(r, 1200));
  } catch {
    ptrSet('erro', PTR_ALTURA, true);
    await new Promise((r) => setTimeout(r, 2200));
  }
  ptrSet(PTR.dataset.e, 0, true);
  ptrBusy = false;
}
document.addEventListener('touchstart', (e) => {
  const livre = !ptrBusy && e.touches.length === 1 && window.scrollY <= 0 && !document.body.classList.contains('shopen') && !(e.target.closest && e.target.closest('.inst,#splash,nav.bar'));
  ptrG = livre ? { x: e.touches[0].clientX, y: e.touches[0].clientY, ativo: false, d: 0 } : null;
}, { passive: true });
document.addEventListener('touchmove', (e) => {
  if (!ptrG) return;
  const dx = e.touches[0].clientX - ptrG.x, dy = e.touches[0].clientY - ptrG.y;
  if (!ptrG.ativo) {
    if (e.touches.length > 1 || dy < -6 || (Math.abs(dx) > 10 && Math.abs(dx) > dy)) { ptrG = null; return; }
    if (dy < 8 || dy < Math.abs(dx) * 1.2 || window.scrollY > 0) return;
    ptrG.ativo = true;
  }
  if (e.cancelable) e.preventDefault();
  ptrG.d = Math.max(0, Math.min(112, (dy - 8) * 0.5));   // resistência, como numa app do telemóvel
  const pronto = ptrG.d >= PTR_LIMITE;
  if (pronto && PTR.dataset.e !== 'pronto' && navigator.vibrate) { try { navigator.vibrate(10); } catch {} }
  ptrSet(pronto ? 'pronto' : 'puxa', ptrG.d, false);
}, { passive: false });
function ptrLarga(cancelado) {
  const g = ptrG; ptrG = null;
  if (!g || !g.ativo) return;
  if (!cancelado && g.d >= PTR_LIMITE) refresh(); else ptrSet(PTR.dataset.e, 0, true);
}
document.addEventListener('touchend', () => ptrLarga(false), { passive: true });
document.addEventListener('touchcancel', () => ptrLarga(true), { passive: true });
document.getElementById('refresh').onclick = refresh;
const navStack = [location.hash || '#/'], scrollMem = {};
window.addEventListener('hashchange', (e) => {
  const prev = navStack[navStack.length - 1];
  scrollMem[prev] = window.scrollY;
  const h = location.hash || '#/';
  const back = navStack.length > 1 && navStack[navStack.length - 2] === h;
  if (back) navStack.pop(); else navStack.push(h);
  if (navStack.length > 50) navStack.splice(0, navStack.length - 50);
  route();
  if (back && scrollMem[h] != null) requestAnimationFrame(() => window.scrollTo(0, scrollMem[h]));
});
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
load();

const LOGO = { dark: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjExIDE0IDI4OCA2OCI+PHBhdGggZD0iTTIxIDE1Ljc1aDcuNmwtOS4xIDE3LjRoLTcuNnoiIGZpbGw9IiNmZmZmZmYiLz48cGF0aCBkPSJNMzEgMTUuNzVoMTYuMjV2NjUuM0gzMC44OHYtNDcuOUgyMS45eiIgZmlsbD0iI2ZmZmZmZiIvPjxwYXRoIGQ9Ik0yMC44OCAzNS4xNWg3Ljk4djQ1LjloLTcuOTh6IiBmaWxsPSIjZmZmZmZmIi8+PHBhdGggZD0iTTU5LjYzIDE2aDIzLjYydjExLjI1SDcyLjYzdjE1LjYyaDEwdjExLjI1aC0xMHYyNi45M2gtMTN6IiBmaWxsPSIjZmZmZmZmIi8+PHBhdGggZD0iTTg1LjYzIDE2aDIzLjYydjExLjI1SDk4LjYzdjE0aDEwLjV2MTEuMzhoLTEwLjV2MTYuNzVoMTAuODd2MTEuNjdIODUuNjN6IiBmaWxsPSIjZmZmZmZmIi8+PHBhdGggZD0iTTExMiAxNmgxNi44NWwzLjk3IDQyLjloLjY4bDQtNDIuOWgxNi42M3Y2NS4wNWgtMTAuMzhWMzguNzVoLS43NWwtNS4yOCA0Mi4zaC04LjU4bC01LjU4LTQyLjNoLS45M3Y0Mi4zSDExMnoiIGZpbGw9IiNmZmZmZmYiLz48cGF0aCBkPSJNMTU3LjUgMTZoMTN2NjUuMDVoLTEzeiIgZmlsbD0iI2ZmZmZmZiIvPjxwYXRoIGQ9Ik0xNzMuNjMgMTZoMTQuM2w5LjQyIDQyLjloLjUyVjE2aDEwdjY1LjA1aC0xMy45OWwtOS4zMy00Mi4zaC0uOHY0Mi4zaC0xMC4xMnoiIGZpbGw9IiNmZmZmZmYiLz48cGF0aCBkPSJNMjExIDE2aDEzdjY1LjA1aC0xM3oiIGZpbGw9IiNmZmZmZmYiLz48cGF0aCBkPSJNMjI3LjEzIDE2aDE0LjQzbDkuMTggNDIuOWguNzZWMTZoOS44OHY2NS4wNWgtMTQuMzlsLTkuMjItNDIuM2gtLjUydjQyLjNoLTEwLjEyeiIgZmlsbD0iI2ZmZmZmZiIvPjxwYXRoIGZpbGwtcnVsZT0iZXZlbm9kZCIgZD0iTTI4MS4yNSAxNS4xM2MxMSAwIDE3IDYuMjMgMTcgMTguNnYyOS41NGMwIDEyLjQtNiAxOC42NS0xNyAxOC42NXMtMTYuNzUtNi4yNS0xNi43NS0xOC42NVYzMy43M2MwLTEyLjM3IDUuNzUtMTguNiAxNi43NS0xOC42Wm0wIDExLjI1Yy0yLjk1IDAtMy43NSAxLjk0LTMuNzUgNS40M3YzMy4zOGMwIDMuNjYuOCA1LjU1IDMuNzUgNS41NXM0LjEzLTEuODkgNC4xMy01LjU1VjMxLjgxYzAtMy40OS0xLjE4LTUuNDMtNC4xMy01LjQzWiIgZmlsbD0iI2ZmZmZmZiIvPjwvc3ZnPg==", light: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjExIDE0IDI4OCA2OCI+PHBhdGggZD0iTTIxIDE1Ljc1aDcuNmwtOS4xIDE3LjRoLTcuNnoiIGZpbGw9IiMwYTBhMGEiLz48cGF0aCBkPSJNMzEgMTUuNzVoMTYuMjV2NjUuM0gzMC44OHYtNDcuOUgyMS45eiIgZmlsbD0iIzBhMGEwYSIvPjxwYXRoIGQ9Ik0yMC44OCAzNS4xNWg3Ljk4djQ1LjloLTcuOTh6IiBmaWxsPSIjMGEwYTBhIi8+PHBhdGggZD0iTTU5LjYzIDE2aDIzLjYydjExLjI1SDcyLjYzdjE1LjYyaDEwdjExLjI1aC0xMHYyNi45M2gtMTN6IiBmaWxsPSIjMGEwYTBhIi8+PHBhdGggZD0iTTg1LjYzIDE2aDIzLjYydjExLjI1SDk4LjYzdjE0aDEwLjV2MTEuMzhoLTEwLjV2MTYuNzVoMTAuODd2MTEuNjdIODUuNjN6IiBmaWxsPSIjMGEwYTBhIi8+PHBhdGggZD0iTTExMiAxNmgxNi44NWwzLjk3IDQyLjloLjY4bDQtNDIuOWgxNi42M3Y2NS4wNWgtMTAuMzhWMzguNzVoLS43NWwtNS4yOCA0Mi4zaC04LjU4bC01LjU4LTQyLjNoLS45M3Y0Mi4zSDExMnoiIGZpbGw9IiMwYTBhMGEiLz48cGF0aCBkPSJNMTU3LjUgMTZoMTN2NjUuMDVoLTEzeiIgZmlsbD0iIzBhMGEwYSIvPjxwYXRoIGQ9Ik0xNzMuNjMgMTZoMTQuM2w5LjQyIDQyLjloLjUyVjE2aDEwdjY1LjA1aC0xMy45OWwtOS4zMy00Mi4zaC0uOHY0Mi4zaC0xMC4xMnoiIGZpbGw9IiMwYTBhMGEiLz48cGF0aCBkPSJNMjExIDE2aDEzdjY1LjA1aC0xM3oiIGZpbGw9IiMwYTBhMGEiLz48cGF0aCBkPSJNMjI3LjEzIDE2aDE0LjQzbDkuMTggNDIuOWguNzZWMTZoOS44OHY2NS4wNWgtMTQuMzlsLTkuMjItNDIuM2gtLjUydjQyLjNoLTEwLjEyeiIgZmlsbD0iIzBhMGEwYSIvPjxwYXRoIGZpbGwtcnVsZT0iZXZlbm9kZCIgZD0iTTI4MS4yNSAxNS4xM2MxMSAwIDE3IDYuMjMgMTcgMTguNnYyOS41NGMwIDEyLjQtNiAxOC42NS0xNyAxOC42NXMtMTYuNzUtNi4yNS0xNi43NS0xOC42NVYzMy43M2MwLTEyLjM3IDUuNzUtMTguNiAxNi43NS0xOC42Wm0wIDExLjI1Yy0yLjk1IDAtMy43NSAxLjk0LTMuNzUgNS40M3YzMy4zOGMwIDMuNjYuOCA1LjU1IDMuNzUgNS41NXM0LjEzLTEuODkgNC4xMy01LjU1VjMxLjgxYzAtMy40OS0xLjE4LTUuNDMtNC4xMy01LjQzWiIgZmlsbD0iIzBhMGEwYSIvPjwvc3ZnPg==" };
const mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
const getPref = () => { try { return localStorage.getItem('onze-theme') || 'auto'; } catch { return 'auto'; } };
const resolveTheme = (p) => (p === 'auto' ? (mq && mq.matches ? 'dark' : 'light') : p);
function applyTheme() {
  const p = getPref(), t = resolveTheme(p);
  document.documentElement.dataset.theme = t; document.documentElement.dataset.pref = p;
  const img = document.querySelector("header.top .logo img"); if (img) img.src = LOGO[t];
  const b = document.getElementById("theme"); if (b) { b.textContent = t === "dark" ? "☀" : "☾"; b.setAttribute('aria-label', t === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'); }
  const m = document.querySelector("meta[name=theme-color]"); if (m) m.content = t === "dark" ? "#090A22" : "#F3F4F8";
}
function setPref(p) { try { localStorage.setItem('onze-theme', p); } catch {} applyTheme(); }
if (mq) (mq.addEventListener ? mq.addEventListener('change', () => { if (getPref() === 'auto') applyTheme(); }) : mq.addListener(() => { if (getPref() === 'auto') applyTheme(); }));
applyTheme();

// ===== Cartão do jogo com degradê nas cores dos dois clubes (tiradas dos emblemas) =====
const _cc = {};
function crestColor(img) {
  const k = img.currentSrc || img.src;
  if (_cc[k]) return _cc[k];
  return (_cc[k] = new Promise((res) => {
    const go = () => {
      try {
        const S = 40, cv = document.createElement('canvas'); cv.width = cv.height = S;
        const cx = cv.getContext('2d', { willReadFrequently: true });
        cx.fillStyle = '#fff'; cx.fillRect(0, 0, S, S);
        cx.drawImage(img, 0, 0, S, S);
        const d = cx.getImageData(0, 0, S, S).data, b = {};
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], g = d[i + 1], bl = d[i + 2];
          const mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), sat = mx ? (mx - mn) / mx : 0;
          if (sat < 0.4 || mx < 70 || mn > 200) continue;            // ignora branco, preto e cinzentos
          let h = mx === r ? ((g - bl) / (mx - mn)) % 6 : mx === g ? (bl - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4;
          h = Math.round(((h * 60 + 360) % 360) / 20);              // 18 famílias de cor
          const e = b[h] || (b[h] = { n: 0, r: 0, g: 0, b: 0 }); const w = sat;
          e.n += w; e.r += r * w; e.g += g * w; e.b += bl * w;
        }
        const top = Object.values(b).sort((x, y) => y.n - x.n)[0];
        res(top && top.n > 6 ? [top.r / top.n, top.g / top.n, top.b / top.n] : null);
      } catch { res(null); }
    };
    img.complete && img.naturalWidth ? go() : (img.onload = go, setTimeout(() => res(null), 2500));
  }));
}
function tone([r, g, b]) {  // escurece/satura para o texto branco ler bem
  const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255; let l = (mx + mn) / 2;
  const d = mx - mn; let s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)); let h = 0;
  if (d) { h = mx * 255 === r ? ((g - b) / 255 / d) % 6 : mx * 255 === g ? (b - r) / 255 / d + 2 : (r - g) / 255 / d + 4; h = (h * 60 + 360) % 360; }
  l = Math.min(0.46, Math.max(0.32, l + .04)); s = Math.max(0.72, Math.min(0.98, s + .1));
  return `hsl(${h.toFixed(0)} ${(s * 100).toFixed(0)}% ${(l * 100).toFixed(0)}%)`;
}
// cores fixas de clubes cujo emblema não dá a cor certa (o vermelho do Benfica é um pouco mais escuro que o do Braga)
const CLUB_TONE = { benfica: 'hsl(356 88% 33%)', braga: 'hsl(356 84% 46%)' };
async function clubTone(img, fb) {
  const m = ((img && (img.currentSrc || img.src)) || '').match(/clubes\/([^/.?]+)\.png/);
  if (m && CLUB_TONE[m[1]]) return CLUB_TONE[m[1]];
  const c = img ? await crestColor(img) : null; return c ? tone(c) : fb;
}
async function paintHeroes() {
  for (const hero of document.querySelectorAll('.hero')) {
    const imgs = hero.querySelectorAll('.cr img');
    if (imgs.length < 2) continue;
    const [ca, cb] = await Promise.all([clubTone(imgs[0], '#1b1a6b'), clubTone(imgs[1], '#2a2a55')]);
    hero.style.background = `linear-gradient(rgba(0,0,0,.02),rgba(0,0,0,.14)),linear-gradient(100deg,${ca} 0%,${cb} 100%)`;
    if (window.CSS && CSS.supports('background', 'linear-gradient(100deg in oklch, red, blue)')) hero.style.background = `linear-gradient(rgba(0,0,0,.02),rgba(0,0,0,.14)),linear-gradient(100deg in oklch,${ca} 0%,${cb} 100%)`;   // mistura viva, sem passar por cinzento
  }
}

// Anel do emblema na página da equipa: cor tirada do próprio emblema
async function paintRings() {
  for (const cr of document.querySelectorAll('.th .cr')) {
    const img = cr.querySelector('img'); if (!img) continue;
    const c = await crestColor(img); if (!c) continue;
    const [r, g, b] = c; const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, l0 = (mx + mn) / 2, d = mx - mn;
    let h = 0; if (d) { h = mx * 255 === r ? ((g - b) / 255 / d) % 6 : mx * 255 === g ? (b - r) / 255 / d + 2 : (r - g) / 255 / d + 4; h = (h * 60 + 360) % 360; }
    cr.style.setProperty('--ring', `hsl(${h.toFixed(0)} 72% ${Math.min(0.55, Math.max(0.42, l0)) * 100}%)`);
  }
}

// ===== Imagem de partilha do jogo (tipo Strava): resultado, emblemas e marcadoras =====
const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
function fitText(cx, text, maxW, size, weight) {
  let s = size; cx.font = `${weight} ${s}px ArchivoV, system-ui, sans-serif`;
  while (cx.measureText(text).width > maxW && s > 18) { s -= 2; cx.font = `${weight} ${s}px ArchivoV, system-ui, sans-serif`; }
  return s;
}
function goalLines(m, team) {
  const by = new Map();
  (m.goals || []).filter((g) => g.team === team).forEach((g) => {
    const k = g.player || '?'; if (!by.has(k)) by.set(k, []);
    by.get(k).push(`${g.min}'${g.note === 'penálti' ? ' (g.p.)' : g.note === 'autogolo' ? ' (a.g.)' : ''}`);
  });
  return [...by].map(([p, mins]) => ({ p, t: mins.join('  ') }));
}
// ===== Imagem de partilha: 5 estilos =====
const sFont = (w, s) => `${w} ${s}px ArchivoV, system-ui, sans-serif`;
function rr(cx, x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
function cover(cx, img, x, y, w, h) { const r = Math.max(w / img.width, h / img.height), iw = img.width * r, ih = img.height * r; cx.save(); cx.beginPath(); cx.rect(x, y, w, h); cx.clip(); cx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); cx.restore(); }
function crestAt(S, img, name, x, y, r) {
  // emblema solto (sem círculo branco), com sombra para se ler sobre a foto; sem emblema, cai para as iniciais
  const cx = S.cx;
  if (img) {
    const k = (r * 2 * 1.05) / Math.max(img.width, img.height), w = img.width * k, h = img.height * k;
    cx.save(); cx.shadowColor = S.light ? 'rgba(0,0,0,.24)' : 'rgba(0,0,0,.50)'; cx.shadowBlur = 30; cx.shadowOffsetY = 10;
    cx.drawImage(img, x - w / 2, y - h / 2, w, h); cx.restore();
  } else {
    cx.save(); cx.shadowColor = 'rgba(0,0,0,.28)'; cx.shadowBlur = 34; cx.shadowOffsetY = 12; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fillStyle = '#fff'; cx.fill(); cx.restore();
    const t = initials(name); cx.fillStyle = '#15136B'; fitText(cx, t, r * 1.3, r * .8, 800); cx.textAlign = 'center'; cx.fillText(t, x, y + r * .26);
  }
}
function nameAt(S, text, x, y, maxW, size, color) { S.curG = (S.curG || 0) + 1; nameAt0(S, text, x, y, maxW, size, color); S.curG = 0; }
function nameAt0(S, text, x, y, maxW, size, color) {
  const cx = S.cx; cx.fillStyle = color; cx.textAlign = 'center'; cx.font = sFont(800, size);
  if (cx.measureText(text).width <= maxW) { cx.fillText(text, x, y); return; }
  const words = text.split(' '); let best = null;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
    const w = Math.max(cx.measureText(a).width, cx.measureText(b).width);
    if (!best || w < best.w) best = { a, b };
  }
  if (!best) { fitText(cx, text, maxW, size, 800); cx.fillText(text, x, y); return; }
  let sz = size; cx.font = sFont(800, sz);
  while (Math.max(cx.measureText(best.a).width, cx.measureText(best.b).width) > maxW && sz > 22) { sz -= 2; cx.font = sFont(800, sz); }
  cx.fillText(best.a, x, y - 8); cx.fillText(best.b, x, y - 8 + sz * 1.05);
}
function scorersAt(S, list, x, y, w, o) {
  const cx = S.cx; let yy = y; const more = list.length - o.max;
  list.slice(0, o.max).forEach((l) => {
    cx.textAlign = o.align; cx.fillStyle = o.nameC; fitText(cx, l.p, w, o.ns, 800); cx.fillText(l.p, x, yy);
    cx.fillStyle = o.minC; fitText(cx, l.t, w, o.ms, 600); cx.fillText(l.t, x, yy + o.ms + 10);
    yy += o.row;
  });
  if (more > 0) { cx.fillStyle = o.minC; cx.font = sFont(600, o.ms); cx.textAlign = o.align; cx.fillText(`+${more} mais`, x, yy); yy += o.row * .6; }
  return yy;
}
function logoAt(S, lg, x, y, w) { if (!lg) return; const h = w / (288 / 68); S.cx.drawImage(lg, x - w / 2, y - h / 2, w, h); }
function emblemChip(S, x, y, size) { const { cx, em } = S; if (!em) return; cx.beginPath(); cx.arc(x + size / 2, y, size / 2 + 4, 0, 7); cx.fillStyle = '#fff'; cx.fill(); if (S.light) { cx.lineWidth = 2; cx.strokeStyle = 'rgba(21,19,107,.25)'; cx.stroke(); } const r = size * .78 / em.height; cx.drawImage(em, x + size / 2 - em.width * r / 2, y - size * .39, em.width * r, size * .78); }
function noPhotoBg(S, x, y, w, h) {  // dois blocos lisos com as cores dos clubes (sem degradê)
  const { cx } = S; cx.fillStyle = S.A; cx.fillRect(x, y, w, h); cx.fillStyle = S.B; cx.beginPath(); cx.moveTo(x + w, y); cx.lineTo(x + w, y + h); cx.lineTo(x + w * .34, y + h); cx.lineTo(x + w * .66, y); cx.closePath(); cx.fill();
}
const rowsFor = (avail, row, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(avail / row)));

// ===== Cinco variações do estilo Vidro =====
// ===== Imagem de partilha: estilo Vidro, com zonas seguras =====
// Zonas seguras (px, na imagem final): o Instagram/Facebook cobrem o topo dos Stories (perfil) e a base (caixa de resposta).
const SHARE_SAFE = { story: { top: 250, bot: 340 }, post: { top: 90, bot: 90 } };

// vidro: copia a zona do que já está desenhado, desfoca-a (reduz e amplia, funciona em todos os browsers) e põe um brilho por cima
function glass(S, x, y, w, h, r, tint) {
  const { cx } = S, k = 20, mk = (cw, ch) => { const c2 = document.createElement('canvas'); c2.width = cw; c2.height = ch; const g2 = c2.getContext('2d'); g2.imageSmoothingEnabled = true; g2.imageSmoothingQuality = 'high'; return c2; };
  // desfoque: copia a zona e reduz-a por metades (média correta, sem degraus) antes de a ampliar
  const K = S.k || 1; let t = mk(Math.round(w * K), Math.round(h * K)); t.getContext('2d').drawImage(cx.canvas, x * K, y * K, w * K, h * K, 0, 0, t.width, t.height);
  while (t.width > w / k && t.width > 4) { const n2 = mk(Math.max(2, Math.ceil(t.width / 2)), Math.max(2, Math.ceil(t.height / 2))); n2.getContext('2d').drawImage(t, 0, 0, t.width, t.height, 0, 0, n2.width, n2.height); t = n2; }
  cx.save(); rr(cx, x, y, w, h, r); cx.clip();
  cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high'; cx.drawImage(t, 0, 0, t.width, t.height, x - 6, y - 6, w + 12, h + 12);
  if (S.light) { cx.fillStyle = 'rgba(21,19,107,.07)'; cx.fillRect(x, y, w, h); }
  else { cx.fillStyle = `rgba(10,10,36,${tint})`; cx.fillRect(x, y, w, h); cx.fillStyle = 'rgba(255,255,255,.07)'; cx.fillRect(x, y, w, h); }
  cx.restore();
  rr(cx, x, y, w, h, r); cx.lineWidth = 2; cx.strokeStyle = S.light ? 'rgba(21,19,107,.24)' : 'rgba(255,255,255,.34)'; cx.stroke();
  if (!S.light) { cx.save(); rr(cx, x, y, w, h, r); cx.clip(); cx.fillStyle = 'rgba(255,255,255,.22)'; cx.fillRect(x + r, y, w - 2 * r, 2); cx.restore(); }
}

// ===== Fundos com a identidade Onze Feminino (azul-marinho #15136B, laranja #FF7A0A, laranja-vermelho #FF3B0F) =====
const BRAND_NAMES = ['Marca', 'Campo', 'Faixas', 'Campo degradê', 'Relvado'];
function pitch(S, line, spot, corner, lw) {   // campo de futebol vertical com todas as marcações
  const { cx, W, H, story } = S;
  // proporções medidas nas duas referências: Story 9:16 e Publicação 4:5 (medidas em px da largura do campo "base")
  const P = story ? { mx: .034 * W, my: .0598 * H, base: 877, pbW: 502, pbH: 213, gaW: 242, gaH: 74, sp: 141, ar: 131, cc: 150, cr: 45 }
                  : { mx: .0463 * W, my: .0235 * H, base: 1018, pbW: 512, pbH: 210, gaW: 240, gaH: 75, sp: 150, ar: 118, cc: 151, cr: 44 };
  const x1 = P.mx, x2 = W - P.mx, y1 = P.my, y2 = H - P.my, k = (x2 - x1) / P.base, th = Math.acos((P.pbH - P.sp) / P.ar), x0 = W / 2, ym = (y1 + y2) / 2;
  cx.lineWidth = lw || 7; cx.strokeStyle = line; cx.lineJoin = 'miter';
  cx.strokeRect(x1, y1, x2 - x1, y2 - y1);                                                 // limite do campo
  for (const dir of [1, -1]) {                                                             // 1 = baliza de cima, -1 = de baixo
    const y0 = dir === 1 ? y1 : y2, sy = y0 + dir * P.sp * k;
    cx.strokeRect(x0 - P.pbW * k / 2, dir === 1 ? y0 : y0 - P.pbH * k, P.pbW * k, P.pbH * k);   // grande área
    cx.strokeRect(x0 - P.gaW * k / 2, dir === 1 ? y0 : y0 - P.gaH * k, P.gaW * k, P.gaH * k);   // pequena área
    cx.fillStyle = spot; cx.beginPath(); cx.arc(x0, sy, 8 * k, 0, 7); cx.fill();                // marca de penálti
    cx.beginPath(); cx.arc(x0, sy, P.ar * k, dir * Math.PI / 2 - th, dir * Math.PI / 2 + th); cx.stroke();   // meia-lua
  }
  cx.beginPath(); cx.moveTo(x1, ym); cx.lineTo(x2, ym); cx.stroke();                       // meio-campo
  cx.beginPath(); cx.arc(x0, ym, P.cc * k, 0, 7); cx.stroke();                              // círculo central
  cx.fillStyle = spot; cx.beginPath(); cx.arc(x0, ym, 11 * k, 0, 7); cx.fill();
  cx.strokeStyle = corner; const cr = P.cr * k;                                            // cantos
  [[x1, y1, 0], [x2, y1, .5], [x2, y2, 1], [x1, y2, 1.5]].forEach(([x, y, q]) => { cx.beginPath(); cx.arc(x, y, cr, q * Math.PI, (q + .5) * Math.PI); cx.stroke(); });
}
// textura de relva (ruído fixo, igual em todas as imagens)
function grassNoise(cx, W, H) {
  const t = document.createElement('canvas'); t.width = t.height = 256; const g = t.getContext('2d'), d = g.createImageData(256, 256); let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < d.data.length; i += 4) { const v = rnd(), l = v < .5; d.data[i] = d.data[i + 1] = d.data[i + 2] = l ? 255 : 0; d.data[i + 3] = l ? v * 40 : (v - .5) * 70; }
  g.putImageData(d, 0, 0); cx.fillStyle = cx.createPattern(t, 'repeat'); cx.fillRect(0, 0, W, H);
}
function brandBg(S) {
  const { cx, W, H } = S, NAVY = '#15136B', OR = '#FF7A0A', RED = '#FF3B0F', v = S.brand || 1;
  if (v === 2) {   // Campo: linhas de campo, com detalhes laranja
    cx.fillStyle = NAVY; cx.fillRect(0, 0, W, H); pitch(S, 'rgba(255,255,255,.20)', OR, OR); return;
  }
  if (v === 4) {   // Campo com degradê nas cores da marca (azul-marinho para laranja-avermelhado)
    const g = cx.createLinearGradient(W * .15, 0, W * .85, H); g.addColorStop(0, NAVY); g.addColorStop(.45, '#3b1a7a'); g.addColorStop(1, RED);
    cx.fillStyle = g; cx.fillRect(0, 0, W, H); pitch(S, 'rgba(255,255,255,.30)', '#fff', '#fff'); return;
  }
  if (v === 5) {   // Relvado: riscas de corte, textura de relva, degradê suave e as marcações do campo
    const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0c4a1a'); g.addColorStop(1, '#1f7f2d');
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    const nb = S.story ? 19 : 14, bh = H / nb; cx.fillStyle = 'rgba(0,0,0,.15)'; for (let i = 1; i < nb; i += 2) cx.fillRect(0, i * bh, W, bh);
    grassNoise(cx, W, H);
    const rg = cx.createRadialGradient(W / 2, H / 2, W * .35, W / 2, H / 2, H * .8); rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,.30)');
    cx.fillStyle = rg; cx.fillRect(0, 0, W, H);
    pitch(S, 'rgba(255,255,255,.95)', '#fff', '#fff', 8); return;
  }
  if (v === 3) {   // Faixas: laranja com faixas inclinadas
    cx.fillStyle = OR; cx.fillRect(0, 0, W, H);
    const band = (y0, y1, th, col) => { cx.fillStyle = col; cx.beginPath(); cx.moveTo(0, y0); cx.lineTo(W, y1); cx.lineTo(W, y1 + th); cx.lineTo(0, y0 + th); cx.closePath(); cx.fill(); };
    band(H * .20, H * .04, H * .15, NAVY); band(H * .30, H * .14, H * .035, RED);
    band(H * .90, H * .74, H * .15, NAVY); band(H * .83, H * .67, H * .035, RED);
    return;
  }
  // 1 · Marca: o nome em grande, tom sobre tom, com barras laranja
  cx.fillStyle = NAVY; cx.fillRect(0, 0, W, H);
  if (S.lgW) {
    const L = H * 1.02, T = L / (288 / 68);
    cx.save(); cx.translate(W * .13, H / 2); cx.rotate(-Math.PI / 2); cx.globalAlpha = .09; cx.drawImage(S.lgW, -L / 2, -T / 2, L, T); cx.restore();
    cx.save(); cx.translate(W * .93, H / 2); cx.rotate(Math.PI / 2); cx.globalAlpha = .06; cx.drawImage(S.lgW, -L / 2, -T / 2, L, T); cx.restore();
  }
  cx.fillStyle = OR; cx.fillRect(W - 26, 0, 26, H); cx.fillStyle = RED; cx.fillRect(W - 44, 0, 10, H);
}
// Página para comparar as propostas de fundo: #/fundos/<competição>/<jogo>/<story|post>
function fundos(cid, mid) {
  const c = DB.competitions.find((x) => x.id === (cid || '4-liga')), m = c && c.matches.find((x) => x.id === (mid || 'l4-h-22'));
  if (!m) return (app.innerHTML = '<div class="empty">Jogo não encontrado.</div>');
  const fmt = location.hash.split('/')[4] === 'post' ? 'post' : 'story';
  app.innerHTML = `<h1>Fundos da identidade</h1><p class="sub">${esc(tname(c, m.home))} ${m.hg}–${m.ag} ${esc(tname(c, m.away))}</p><div class="estg">${BRAND_NAMES.map((nm, i) => `<div class="est"><div class="esl"><b>${i + 1}</b> ${nm}</div><div class="esc" data-i="${i + 1}"></div></div>`).join('')}</div>`;
  setTimeout(async () => { for (const box of document.querySelectorAll('.esc')) { box.appendChild(await drawShare(c, m, fmt, { brand: +box.dataset.i })); } }, 0);
}

function vBg(S, topY) {
  const { cx, W, H, ph, M, top } = S, bg = S.bg || { mode: 'auto' };
  if (bg.mode === 'color') { cx.fillStyle = bg.color; cx.fillRect(0, 0, W, H); return; }
  if (ph) { cover(cx, ph, 0, 0, W, H); cx.fillStyle = 'rgba(7,7,26,.10)'; cx.fillRect(0, 0, W, H); return; }
  if (bg.mode !== 'clubs') { brandBg(S); return; }
  const g = cx.createLinearGradient(0, 0, W, H * .75); g.addColorStop(0, S.A); g.addColorStop(1, S.B); cx.fillStyle = g; cx.fillRect(0, 0, W, H); cx.fillStyle = 'rgba(0,0,0,.14)'; cx.fillRect(0, 0, W, H);
}
function vHeader(S) {
  const { cx, W, M, top } = S;
  glass(S, M, top, W - 2 * M, 116, 58, .34);
  emblemChip(S, M + 26, top + 58, 64); cx.textAlign = 'left'; const tw = W - 2 * M - 150;
  cx.fillStyle = S.light ? '#15136B' : '#fff'; fitText(cx, S.c.name, tw, 38, 800); cx.fillText(S.c.name, M + 114, top + 54);
  cx.fillStyle = S.light ? 'rgba(21,19,107,.72)' : 'rgba(255,255,255,.82)'; fitText(cx, S.sub, tw, 26, 600); cx.fillText(S.sub, M + 114, top + 90);
}
const longDate = (d) => { if (!d) return ''; const t = new Date(d + 'T12:00').toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' }); return t.charAt(0).toUpperCase() + t.slice(1); };

// ===== Dia e hora (pastilha de vidro no topo do painel) e estado (pastilha branca por baixo dos nomes) =====
function datePill(S, y) {
  const { cx, W, m } = S, dt = m.date ? new Date(m.date + 'T12:00') : null;
  if (!dt) return;
  const wd = dt.toLocaleDateString('pt-PT', { weekday: 'long' }).toUpperCase(), mon = dt.toLocaleDateString('pt-PT', { month: 'short' }).replace('.', '').toUpperCase();
  const a = `${wd} ${dt.getDate()} ${mon}`, tm = S.pre ? '' : m.time || '', sep = '   ·   ';
  cx.font = sFont(700, 28); const wa = cx.measureText(a).width; cx.font = sFont(800, 28); const ws = tm ? cx.measureText(sep + tm).width : 0;
  const w = wa + ws + 64, x0 = W / 2 - w / 2;
  rr(cx, x0, y, w, 60, 30); cx.fillStyle = S.light ? 'rgba(21,19,107,.08)' : 'rgba(255,255,255,.12)'; cx.fill(); cx.lineWidth = 2; cx.strokeStyle = S.light ? 'rgba(21,19,107,.3)' : 'rgba(255,255,255,.45)'; cx.stroke();
  cx.textAlign = 'left'; cx.fillStyle = S.light ? '#15136B' : '#fff'; cx.font = sFont(700, 28); cx.fillText(a, x0 + 32, y + 41);
  if (tm) { cx.fillStyle = S.mc; cx.font = sFont(800, 28); cx.fillText(sep + tm, x0 + 32 + wa, y + 41); }
}
function statusPill(S, y) {
  const { cx, W, m } = S, t = S.pre ? 'PRÓXIMO JOGO' : 'TERMINADO' + (m.pen ? `  ·  G.P. ${m.pen[0]}–${m.pen[1]}` : '');
  cx.font = sFont(800, 28); const w = cx.measureText(t).width + 64, x0 = W / 2 - w / 2;
  rr(cx, x0, y, w, 60, 30); cx.fillStyle = S.light ? '#15136B' : '#fff'; cx.fill();
  cx.fillStyle = S.light ? '#fff' : '#15136B'; cx.textAlign = 'center'; cx.fillText(t, W / 2, y + 41);
}

function shareVidro(S) {
  const { cx, W, H, story, M, top, bot, m } = S, R = 92, row = 84, ink = S.light ? '#15136B' : '#fff', mc = S.mc;
  const maxRows = story ? 5 : 3, nRows = Math.min(maxRows, Math.max(S.hl.length, S.al.length)), more = Math.max(S.hl.length, S.al.length) > maxRows, hasG = S.hl.length + S.al.length > 0;
  const cyOff = 142 + R, pillOff = cyOff + R + 130, gyOff = cyOff + R + 268;
  const baseEnd = hasG ? gyOff + 10 + (nRows - 1) * row + 50 + (more ? 44 : 0) : pillOff + 68, ph2 = baseEnd + 130;
  let py = H - bot - ph2;
  if (!S.ph) { const hb = top + 116 + 30; py = Math.round(hb + (H - bot - hb - ph2) / 2); }
  S.panel = { x: M, y: py, w: W - 2 * M, h: ph2 };
  vBg(S, py); S.rec = true; vHeader(S);
  if (S.ph && m.foto && !S.own) { cx.fillStyle = 'rgba(255,255,255,.88)'; cx.font = sFont(600, 21); cx.textAlign = 'left'; cx.fillText(`Foto: ${m.foto.fonte}`, M + 30, py - 22); }
  glass(S, M, py, W - 2 * M, ph2, 64, .36);
  datePill(S, py + 38);   // dia e hora, por cima dos emblemas, ao centro
  const cy = py + cyOff, xl = M + 160, xr = W - M - 160;
  crestAt(S, S.ih, S.hf, xl, cy, R); crestAt(S, S.ia, S.af, xr, cy, R);
  cx.save(); cx.shadowColor = S.light ? 'rgba(0,0,0,.10)' : 'rgba(0,0,0,.35)'; cx.shadowBlur = 24; cx.fillStyle = ink; cx.textAlign = 'center';
  const ss = fitText(cx, S.sc, xr - xl - 2 * R - 40, 240, 800); cx.fillText(S.sc, W / 2, cy + ss * .34); cx.restore();
  for (const [nm, x] of [[S.hn, xl], [S.an, xr]]) nameAt(S, nm, x, cy + R + 62, 2 * (Math.min(x - M, W - M - x) - 36), 42, ink);
  statusPill(S, py + pillOff);   // "Terminado" em baixo, por baixo dos nomes
  const gy = py + gyOff;
  if (hasG) {
    const q = { max: nRows, row, ns: 39, ms: 29, nameC: ink, minC: mc }, w = W / 2 - M - 48 - 20;
    scorersAt(S, S.hl, M + 48, gy + 6, w, { ...q, align: 'left' }); scorersAt(S, S.al, W - M - 48, gy + 6, w, { ...q, align: 'right' });
  }
  logoAt(S, S.light ? S.lgK : S.lgW, W / 2, py + ph2 - 62, 150);
}

// luminância relativa (para escolher texto claro ou escuro sobre uma cor lisa)
function lumOf(hex) {
  const h = String(hex).replace('#', ''), n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16), f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
  return .2126 * f(n >> 16 & 255) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255);
}
async function drawShare(c, m, fmt, opt) {
  opt = opt || {}; const bgm = opt.bg || { mode: 'auto' }, solid = bgm.mode === 'color', own = !solid && bgm.mode === 'own' ? opt.own : null;
  const W = 1080, story = fmt === 'story', H = story ? 1920 : 1350, sz = SHARE_SAFE[story ? 'story' : 'post'];
  const K = 2, cv = document.createElement('canvas'); cv.width = W * K; cv.height = H * K; cv.__k = K; cv.__W = W; cv.__H = H;   // exporta a 2160 de largura: mais nítida quando o Instagram volta a comprimir
  const cx = cv.getContext('2d'); cx.scale(K, K); cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
  try { await document.fonts.load('800 100px ArchivoV'); await document.fonts.load('600 40px ArchivoV'); await document.fonts.load('700 40px ArchivoV'); } catch {}
  const hd = async (id) => (await loadImg(crestSrc(id).replace('clubes/', 'clubes/hd/'))) || loadImg(crestSrc(id));
  const [ih, ia, ph, lgW, lgK, em] = await Promise.all([hd(m.home), hd(m.away), solid || bgm.mode === 'clubs' || bgm.mode === 'grass' ? null : own || (m.foto && m.foto.src ? loadImg(m.foto.src) : null), loadImg(LOGO.dark), loadImg(LOGO.light), loadImg(c.id === 'liga-bpi' ? 'ligas/liga-bpi.png' : 'ligas/emblema-fpf-feminino.png')]);
  const [CA, CB] = await Promise.all([clubTone(ih, '#1b1a6b'), clubTone(ia, '#6b1d1d')]);
  const S = {
    cx, W, H, k: K, story, c, m, ih, ia, ph, lgW, lgK, em, brand: opt.brand || 4, own: !!own, bg: bgm, light: solid && lumOf(bgm.color) > .22, mc: solid && lumOf(bgm.color) > .22 ? (lumOf(bgm.color) > .6 ? '#c2570a' : 'rgba(21,19,107,.74)') : '#ffb066', M: 56, top: sz.top, bot: sz.bot, A: CA, B: CB,
    hl: goalLines(m, 'home'), al: goalLines(m, 'away'),
    hn: sname(c, m.home), an: sname(c, m.away), hf: tname(c, m.home), af: tname(c, m.away),
    sub: [c.phase && m.serie ? `${c.phase} · ${m.serie}` : m.serie, roundName(c, m.round)].filter(Boolean).join(' · '),
    pre: !played(m), sc: played(m) ? `${m.hg}–${m.ag}` : m.time || 'vs',
  };
  S.rects = []; S.rec = false;
  const _ft = cx.fillText.bind(cx), _di = cx.drawImage.bind(cx);
  cx.fillText = (t, x, y, mw) => {
    if (S.rec && String(t).trim()) {
      const sz = parseFloat(cx.font.split(' ').find((p) => p.endsWith('px'))), w = cx.measureText(t).width, al = cx.textAlign;
      const x0 = al === 'center' ? x - w / 2 : al === 'right' ? x - w : x;
      S.rects.push({ k: 'texto', t: String(t), g: S.curG || 0, x0, x1: x0 + w, y0: y - sz * .78, y1: y + sz * (/[gjpqyçÇ(),;]/.test(String(t)) ? .22 : .04) });
    }
    _ft(t, x, y, mw);
  };
  cx.drawImage = (...a) => {
    if (S.rec && a.length === 5 && typeof HTMLImageElement !== 'undefined' && a[0] instanceof HTMLImageElement) S.rects.push({ k: 'imagem', t: 'imagem', x0: a[1], y0: a[2], x1: a[1] + a[3], y1: a[2] + a[4] });
    _di(...a);
  };
  shareVidro(S);
  cv.__rects = S.rects; cv.__panel = S.panel;
  return cv;
}
// Regras de design: dentro da zona segura, folga das margens e do painel, e nada a tocar em nada
function shareIssues(cv, fmt) {
  const R = cv.__rects || [], z = SHARE_SAFE[fmt], W = cv.__W || cv.width, H = cv.__H || cv.height, M = 56, P = cv.__panel, out = [], gap = 6;
  const id = (a) => a.t === 'imagem' ? 'emblema/logo' : a.t;
  R.forEach((a) => {
    if (a.y0 < z.top - 1 || a.y1 > H - z.bot + 1) out.push('fora da zona segura: ' + id(a));
    if (a.x0 < M + 24 || a.x1 > W - M - 24) out.push('encosta à margem: ' + id(a));
    if (P && a.y0 >= P.y - 2 && a.y1 <= P.y + P.h + 2 && (a.y0 < P.y + 20 || a.y1 > P.y + P.h - 16)) out.push('encosta ao fundo/topo do painel: ' + id(a));
  });
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    const a = R[i], b = R[j];
    if (a.g && a.g === b.g) continue;   // linhas de um mesmo nome
    if (a.k === 'texto' && b.k === 'texto' && Math.abs(a.y0 - b.y0) < 1 && (Math.abs(a.x1 - b.x0) < 3 || Math.abs(b.x1 - a.x0) < 3)) continue;   // pedaços da mesma linha
    if (a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.y0 < b.y1 + gap && b.y0 < a.y1 + gap) out.push('toca: ' + id(a) + ' / ' + id(b));
  }
  return out;
}

async function openShare(cid, mid) {
  const c = DB.competitions.find((x) => x.id === cid), m = c && c.matches.find((x) => x.id === mid); if (!m) return;
  let fmt = 'story', cv = null, guide = false, own = null, sel = 'auto', custom = '#2b6cb0';
  const COL = { black: '#000000', white: '#ffffff', orange: '#ff7a0a', navy: '#15136b' };
  const opts = () => sel === 'auto' ? {} : sel === 'grass' ? { bg: { mode: 'grass' }, brand: 5 } : sel === 'clubs' ? { bg: { mode: 'clubs' } } : sel === 'own' ? { own, bg: { mode: 'own' } } : { bg: { mode: 'color', color: sel === 'custom' ? custom : COL[sel] } };
  const mark = () => { box.querySelectorAll('[data-bg]').forEach((b) => b.classList.toggle('on', b.dataset.bg === sel)); box.querySelector('.shfoto span').textContent = own ? 'Trocar foto' : 'Adicionar foto'; };
  const box = document.createElement('div'); box.className = 'shm';
  box.innerHTML = `<div class="shc"><button class="shx" aria-label="Fechar">✕</button><div class="shseg"><button data-f="story" class="on">Story</button><button data-f="post">Publicação</button></div><div class="shp"><canvas></canvas><span class="shl">A criar a imagem…</span></div><button class="shfoto" data-bg="own" type="button"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg><span>Adicionar foto</span></button><div class="shdots" role="group" aria-label="Fundo"><button data-bg="auto" class="on" type="button" aria-label="Original" title="Original"><i class="dot dot-auto"></i></button><button data-bg="grass" type="button" aria-label="Relvado" title="Relvado"><i class="dot dot-grass"></i></button><button data-bg="clubs" type="button" aria-label="Cores dos clubes" title="Cores dos clubes"><i class="dot dot-clubs"></i></button><button data-bg="black" class="mais" type="button" aria-label="Preto" title="Preto"><i class="dot" style="background:#000"></i></button><button data-bg="white" class="mais" type="button" aria-label="Branco" title="Branco"><i class="dot" style="background:#fff"></i></button><button data-bg="orange" class="mais" type="button" aria-label="Laranja" title="Laranja"><i class="dot" style="background:#ff7a0a"></i></button><button data-bg="navy" class="mais" type="button" aria-label="Azul" title="Azul"><i class="dot" style="background:#15136b"></i></button><button data-bg="custom" class="mais" type="button" aria-label="Outra cor" title="Outra cor"><i class="dot dot-custom"></i></button><button data-mais type="button" aria-label="Mais cores de fundo" title="Mais cores de fundo"><i class="dot dot-mais">+</i></button></div><input class="shfile" type="file" accept="image/*" hidden><input class="shcol" type="color" value="#2b6cb0" hidden><div class="shb"><button class="btn pri" data-a="share">Partilhar</button><button class="btn" data-a="save">Guardar imagem</button></div>${/[?&]guias=1/.test(location.search) ? '<button class="shg" data-g>Mostrar zona segura</button>' : ''}</div>`;
  document.body.appendChild(box); document.body.classList.add('shopen');
  const note = () => {};
  const close = () => { box.remove(); document.body.classList.remove('shopen'); };
  const name = () => `onze-feminino-${sname(c, m.home)}-${played(m) ? m.hg + '-' + m.ag : 'horario'}-${sname(c, m.away)}-${fmt}.png`.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9.-]+/g, '-');
  const blobOf = () => new Promise((r) => cv.toBlob(r, 'image/png'));
  const paint = () => {   // pré-visualização; as linhas da zona segura só aparecem aqui, nunca na imagem final
    const pv = box.querySelector('canvas'), x = pv.getContext('2d'); pv.width = cv.width; pv.height = cv.height; x.drawImage(cv, 0, 0);
    pv.style.aspectRatio = `${cv.width} / ${cv.height}`;
    if (guide) { const kk = cv.__k || 1, z0 = SHARE_SAFE[fmt], z = { top: z0.top * kk, bot: z0.bot * kk }, W = cv.width, H = cv.height; x.fillStyle = 'rgba(255,40,90,.22)'; x.fillRect(0, 0, W, z.top); x.fillRect(0, H - z.bot, W, z.bot); x.setLineDash([16, 12]); x.lineWidth = 4; x.strokeStyle = 'rgba(255,60,110,.95)'; x.beginPath(); x.moveTo(0, z.top); x.lineTo(W, z.top); x.moveTo(0, H - z.bot); x.lineTo(W, H - z.bot); x.stroke(); }
  };
  const render = async () => { box.querySelector('.shl').style.display = ''; note(); cv = await drawShare(c, m, fmt, opts()); paint(); box.querySelector('.shl').style.display = 'none'; };
  box.addEventListener('click', async (e) => {
    if (e.target === box || e.target.closest('.shx')) return close();
    const f = e.target.closest('[data-f]');
    if (f) { fmt = f.dataset.f; box.querySelectorAll('[data-f]').forEach((b) => b.classList.toggle('on', b === f)); return render(); }
    if (e.target.closest('[data-mais]')) { box.querySelector('.shdots').classList.add('abre'); return; }
    const bg = e.target.closest('[data-bg]');
    if (bg) {
      const k = bg.dataset.bg;
      if (k === 'custom') return box.querySelector('.shcol').click();
      if (k === 'own') { if (own && sel !== 'own') { sel = 'own'; mark(); return render(); } return box.querySelector('.shfile').click(); }
      sel = k; mark(); return render();
    }
    const g = e.target.closest('[data-g]');
    if (g) { guide = !guide; g.textContent = guide ? 'Esconder zona segura' : 'Mostrar zona segura'; if (cv) paint(); return; }
    const a = e.target.closest('[data-a]'); if (!a || !cv) return;
    const blob = await blobOf(), file = new File([blob], name(), { type: 'image/png' });
    if (a.dataset.a === 'share' && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Onze Feminino', text: played(m) ? `${tname(c, m.home)} ${m.hg}–${m.ag} ${tname(c, m.away)}` : `${tname(c, m.home)} - ${tname(c, m.away)} · ${fmtDate(m.date)}${m.time ? ' · ' + m.time : ''}` }); } catch {}
      return;
    }
    const u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = name(); document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  });
  box.querySelector('.shfile').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const u = URL.createObjectURL(f), img = await loadImg(u); e.target.value = '';
    if (!img) return; own = img; sel = 'own'; mark(); render();
  });
  box.querySelector('.shcol').addEventListener('input', (e) => { custom = e.target.value; sel = 'custom'; box.querySelector('.dot-custom').style.background = custom; mark(); render(); });
  render();
}

document.addEventListener('click', (e) => { const b = e.target.closest('[data-share]'); if (b) { const [cid, mid] = b.dataset.share.split('|'); openShare(cid, mid); } });

// ===== Pop-up "Instalar a app no telemóvel?" =====
(function installPrompt() {
  const KEY = 'onze-install-ate';
  const q = new URLSearchParams(location.search);
  const forced = q.has('instalar');                         // ?instalar=1&p=ios|android para pré-visualizar
  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const plat = forced && q.get('p') ? q.get('p') : ios ? 'ios' : android ? 'android' : '';
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const inApp = /FBAN|FBAV|Instagram|WhatsApp|Line\/|Messenger|TikTok/i.test(ua);
  if (!forced && (!/^https?:/.test(location.protocol) || standalone || !plat)) return;
  try { if (!forced && Date.now() < (+localStorage.getItem(KEY) || 0)) return; } catch {}
  let deferred = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; });
  const later = (days) => { try { localStorage.setItem(KEY, String(Date.now() + days * 864e5)); } catch {} };
  const close = () => document.querySelector('.inst')?.remove();
  const SHARE = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8"/></svg>';
  const DOTS = '<svg class="ic" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';
  const DOTSH = '<svg class="ic" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
  const steps = () => {
    const open = inApp ? `<li>Abre esta página no ${plat === 'ios' ? 'Safari' : 'Chrome'}: toca nos três pontinhos e em <b>Abrir no browser</b>.</li>` : `<li>Abre esta página no ${plat === 'ios' ? '<b>Safari</b>' : '<b>Chrome</b>'}.</li>`;
    return plat === 'ios'
      ? `${open}<li>Toca nos <b>três pontinhos</b> ${DOTSH} (ou no botão <b>Partilhar</b> ${SHARE}), em baixo no ecrã.</li><li>Escolhe <b>Partilhar</b> e, na lista, <b>Adicionar ao ecrã principal</b>.</li><li>Toca em <b>Adicionar</b>. O ícone fica no teu telemóvel como uma app.</li>`
      : `${open}<li>Toca nos <b>três pontinhos</b> ${DOTS}, no canto de cima.</li><li>Escolhe <b>Instalar app</b> (ou <b>Adicionar ao ecrã principal</b>).</li><li>Confirma em <b>Instalar</b>. O ícone fica no teu telemóvel como uma app.</li>`;
  };
  const ask = () => {
    if (document.querySelector('.inst')) return;
    const el = document.createElement('div'); el.className = 'inst'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = `<div class="inst-card"><img class="inst-ic" src="marca/icone-192.png" alt=""><h3>Instalar a app no telemóvel?</h3><p>Fica no ecrã principal, abre mais depressa e sem a barra do browser.</p><div class="inst-b"><button class="yes">Sim, mostrar como</button><button class="no">Agora não</button></div></div>`;
    document.body.appendChild(el);
    el.querySelector('.no').onclick = () => { later(14); close(); };
    el.addEventListener('click', (e) => { if (e.target === el) { later(14); close(); } });
    el.querySelector('.yes').onclick = async () => {
      if (deferred && plat === 'android') { deferred.prompt(); try { await deferred.userChoice; } catch {} later(90); close(); return; }
      el.querySelector('.inst-card').innerHTML = `<h3>Como instalar</h3><ol class="inst-s">${steps()}</ol><div class="inst-b"><button class="yes ok">Percebi</button></div>`;
      el.querySelector('.ok').onclick = () => { later(90); close(); };
    };
  };
  setTimeout(ask, forced ? 300 : 6000);
})();
