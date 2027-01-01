'use strict';
/* ============================================================
   core.js · cálculo puro, sin pantalla. Lo usan la página y las pruebas.
   Precios: {'AAAA-MM-DD': [€/kWh sin impuestos, una cifra por hora real del día]}
   (23 o 25 cifras los días de cambio de hora). Todo en hora peninsular.
   ============================================================ */
const Luz = (() => {
  const H = 3600e3, Q = H / 4, TZ = 'Europe/Madrid';
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const memo = new Map();
  function parts(ts) {
    const k = Math.floor(ts / 60e3); let r = memo.get(k);
    if (!r) { const o = {}; for (const p of fmt.formatToParts(ts)) o[p.type] = p.value; r = { d: `${o.year}-${o.month}-${o.day}`, h: +o.hour, m: +o.minute }; if (memo.size > 40000) memo.clear(); memo.set(k, r); }
    return r;
  }
  const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  /* instante de una hora local */
  function at(d, hm = '00:00') {
    const [h, m] = hm.split(':').map(Number), want = Date.parse(d + 'T00:00:00Z') + h * H + m * 60e3;
    let t = want - H;
    for (let i = 0; i < 2; i++) { const p = parts(t); t += want - (Date.parse(p.d + 'T00:00:00Z') + p.h * H + p.m * 60e3); }
    return t;
  }
  const hm = ts => { const p = parts(ts); return String(p.h).padStart(2, '0') + ':' + String(p.m).padStart(2, '0'); };
  const eur = (n, d = 2) => n.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }) + ' €';

  const BASE = {
    v: 1, iva: 21, iee: 5.1127, bono: 0, bonoHasta: '', limite: 4761, potencia: null, listo: false,
    /* neta: kWh útiles de la batería; hasta: % al que se carga. pct: % de batería al enchufar */
    coches: [{ id: 'ebro-s800', n: 'Ebro S800 PHEV', neta: 18.3, kw: 3.7, hasta: 100 }], coche: 'ebro-s800', pct: 20, pctAt: 0, cargas: [],
    aparatos: [
      { id: 'coche', n: 'Coche', ic: 'car', kwh: 15, kw: 3.7, from: '16:00', to: '07:00', finde: true, on: true },
      { id: 'lavadora', n: 'Lavadora', ic: 'washer', kwh: 0.9, h: 2, kw: 2, from: '08:00', to: '22:00', on: true },
      { id: 'lavavajillas', n: 'Lavavajillas', ic: 'dish', kwh: 1.1, h: 3, kw: 1.8, from: '00:00', to: '00:00', on: true },
      { id: 'secadora', n: 'Secadora', ic: 'dryer', kwh: 1.8, h: 2, kw: 1, from: '08:00', to: '22:00', on: true }
    ]
  };
  /* bono social: solo descuenta hasta un límite anual de kWh, y el 42,5 % extraordinario tiene fecha de fin */
  const BONO_FIN = '2027-01-31';
  const anual = bills => { const l = bills?.at(-1); return l ? bills.filter(b => b.fin > addDays(l.fin, -365)).reduce((s, b) => s + b.consumo, 0) : 0; };
  function descuento(c, bills, now) {
    const p = c.bono === 42.5 && c.bonoHasta && parts(now).d > c.bonoHasta ? 35 : c.bono, u = anual(bills);
    c.bonoHoy = p; c.ef = p * (u > c.limite ? c.limite / u : 1); return c;
  }
  function config(o, bills = [], now = Date.now()) {
    const c = JSON.parse(JSON.stringify(BASE)); if (!o) return descuento(llenar(c), bills, now);
    const num = (v, d, a, b) => Number.isFinite(+v) && v !== null && v !== '' ? Math.min(b, Math.max(a, +v)) : d;
    const time = (v, d) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : d;
    c.iva = num(o.iva, c.iva, 0, 40); c.iee = num(o.iee, c.iee, 0, 20); c.bono = num(o.bono, 0, 0, 80); c.limite = num(o.limite, 4761, 1, 50000); c.bonoHasta = /^\d{4}-\d\d-\d\d$/.test(o.bonoHasta) ? o.bonoHasta : ''; c.potencia = num(o.potencia, null, 0.5, 50); c.listo = !!o.listo;
    if (Array.isArray(o.aparatos) && o.aparatos.length) c.aparatos = o.aparatos.map(a => ({
      id: String(a.id), n: String(a.n || 'Aparato').slice(0, 24), ic: String(a.ic || 'plug'), kwh: num(a.kwh, 1, .1, 150), kw: num(a.kw, 1, .1, 22),
      ...(a.id === 'coche' ? {} : { h: num(a.h, 1, .25, 12) }), from: time(a.from, '00:00'), to: time(a.to, '00:00'), ...(a.id === 'coche' ? { finde: a.finde !== false } : {}), on: a.on !== false
    }));
    /* ajustes guardados antes de separar el fin de semana: si tenían el horario supuesto, pasa al nuevo */
    for (const [i, a] of c.aparatos.entries()) if (a.id === 'coche' && o.aparatos?.[i]?.finde === undefined && a.from === '22:00' && a.to === '08:00') Object.assign(a, { from: '16:00', to: '07:00' });
    /* ajustes de antes de elegir coche: se conserva la potencia de carga que hubiera */
    const old = c.aparatos.find(a => a.id === 'coche'); if (old) c.coches[0].kw = old.kw;
    if (Array.isArray(o.coches) && o.coches.length) c.coches = o.coches.map(x => ({ id: String(x.id), n: String(x.n || 'Coche').slice(0, 30), neta: num(x.neta, 50, 1, 250), kw: num(x.kw, 3.7, .5, 22), hasta: Math.round(num(x.hasta, 100, 10, 100)) }));
    c.coche = c.coches.some(x => x.id === o.coche) ? o.coche : c.coches[0].id; c.pct = Math.round(num(o.pct, 20, 0, 99)); c.pctAt = num(o.pctAt, 0, 0, 9e15);
    c.cargas = (Array.isArray(o.cargas) ? o.cargas : []).filter(x => x && /^\d{4}-\d\d-\d\d$/.test(x.f) && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.h) && x.de >= 0 && x.a <= 100 && x.a > x.de && x.kwh > 0 && x.kwh < 300).map(x => ({ f: x.f, h: x.h, c: String(x.c), de: +x.de, a: +x.a, kwh: +x.kwh, eur: x.eur != null && Number.isFinite(+x.eur) ? +x.eur : null })).sort((x, y) => x.f + x.h < y.f + y.h ? -1 : 1).slice(-400);
    return descuento(llenar(c), bills, now);
  }
  /* kWh que saldrán del enchufe para ir de un % a otro. Parte de un 12 % de pérdidas y aprende de las cargas apuntadas:
     las que empezaron con una batería parecida mandan, y el resto corrige el punto de partida */
  const PERD = 1.12;
  function estima(c, car, de, a) {
    const L = c.cargas.filter(x => x.c === car.id), f = x => x.kwh / (car.neta * (x.a - x.de) / 100);
    const base = (PERD * 2 + L.reduce((s, x) => s + f(x), 0)) / (2 + L.length); let w = .05, s = base * .05;
    for (const x of L) { const k = Math.exp(-(((de - x.de) / 12) ** 2)); w += k; s += k * f(x); }
    return { kwh: car.neta * (a - de) / 100 * s / w, n: L.length, f: s / w };
  }
  const elegido = c => c.coches.find(x => x.id === c.coche) || c.coches[0];
  function llenar(c) {
    const car = elegido(c), a = c.aparatos.find(x => x.id === 'coche'); c.pct = Math.min(c.pct, car.hasta - 1);
    if (a) { a.kw = car.kw; a.kwh = Math.max(.1, +estima(c, car, c.pct, car.hasta).kwh.toFixed(2)); } return c;
  }
  const taxes = c => (1 + c.iee / 100) * (1 + c.iva / 100), tax = c => taxes(c) * (1 - (c.ef || 0) / 100); /* tax incluye el bono social */
  const dur = a => Math.max(.25, Math.ceil((a.id === 'coche' ? a.kwh / a.kw : a.h) * 4 - 1e-6) / 4);

  /* índice hora→precio */
  function index(prices) {
    const map = new Map(), days = Object.keys(prices).sort();
    for (const d of days) { const t0 = at(d); prices[d].forEach((p, i) => map.set(t0 + i * H, p)); }
    const last = days.at(-1), end = last ? at(last) + prices[last].length * H : 0;
    const sum = Array(24).fill(0), n = Array(24).fill(0);
    for (const d of days.slice(-14)) { const t0 = at(d); prices[d].forEach((p, i) => { const h = parts(t0 + i * H).h; sum[h] += p; n[h]++; }); }
    const typ = sum.map((s, h) => n[h] ? s / n[h] : null);
    const get = t => map.get(Math.floor(t / H) * H) ?? null;
    return { days, end, typ, get, guess: t => get(t) ?? typ[parts(t).h] };
  }
  function cost(get, s, hours, kwh) {
    let t = s, c = 0; const e = s + hours * H;
    while (t < e - 1) { const n = Math.min(e, Math.floor(t / H) * H + H), p = get(t); if (p == null) return null; c += p * (n - t) / H * kwh / hours; t = n; }
    return c;
  }
  /* festivos de toda España: los de fecha fija y el Viernes Santo, dos días antes del Domingo de Pascua */
  const FIJOS = ['01-01', '01-06', '05-01', '08-15', '10-12', '11-01', '12-06', '12-08', '12-25'];
  function pascua(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - (b >> 2) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - c % 4) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    return `${y}-${String(Math.floor(n / 31)).padStart(2, '0')}-${String(n % 31 + 1).padStart(2, '0')}`;
  }
  const festivo = d => FIJOS.includes(d.slice(5)) || d === addDays(pascua(+d.slice(0, 4)), -2);
  const libre = d => [0, 6].includes(new Date(d + 'T12:00:00Z').getUTCDay()) || festivo(d);
  const windows = (a, now) => {
    const today = parts(now).d, out = [];
    if (a.from === a.to) return [[now, Infinity]];
    if (a.finde) { /* ratos seguidos en casa: sábados, domingos y festivos enteros, el resto según el horario */
      const add = (s, e) => { const l = out.at(-1); if (l && l[1] === s) l[1] = e; else out.push([s, e]); };
      for (let k = -1; k <= 7; k++) {
        const d = addDays(today, k), s = at(d), e = at(addDays(d, 1));
        if (libre(d)) add(s, e); else if (a.to > a.from) add(at(d, a.from), at(d, a.to)); else { if (a.to > '00:00') add(s, at(d, a.to)); add(at(d, a.from), e); }
      }
      return out.filter(([, e]) => e > now).map(([s, e]) => [Math.max(s, now), e]);
    }
    for (let k = -1; k <= 2; k++) { const d = addDays(today, k), s = at(d, a.from), e = at(a.to <= a.from ? addDays(d, 1) : d, a.to); if (e > now) out.push([Math.max(s, now), e]); }
    return out;
  };
  /* primer rato en casa en el que cabe la carga. Si es largo, como un fin de semana, llega hasta donde hay precios o hasta la mañana siguiente */
  function stay(ix, a, now) {
    const L = dur(a) * H, w = windows(a, now).find(([s, e]) => e - Math.ceil(s / Q) * Q >= L); if (!w || a.from === a.to) return w;
    let d = parts(w[0]).d; while (at(d, a.to) < w[0] + L + Q) d = addDays(d, 1);
    return [w[0], Math.min(w[1], Math.max(ix.end, at(d, a.to)))];
  }
  /* mejor hueco para un aparato; busy = lo ya colocado, para no saltar los plomos */
  function best(ix, a, now, cfg, busy = []) {
    const h = dur(a), L = h * H, W = windows(a, now), k = tax(cfg);
    const clash = s => cfg.potencia && busy.some(b => s < b.end && s + L > b.start && b.kw + a.kw + .3 > cfg.potencia);
    const scan = (get, wins) => {
      let r = null, dodge = null;
      for (const [s0, e] of wins) for (let s = Math.ceil(s0 / Q) * Q; s + L <= e; s += Q) {
        const c = cost(get, s, h, a.kwh); if (c == null) continue;
        if (clash(s)) { if (!dodge || c < dodge.c - 1e-9) dodge = { s, c }; continue; }
        if (!r || c < r.c - 1e-9) r = { s, c };
      }
      return r && { ...r, moved: !!dodge && dodge.c < r.c - 1e-9 };
    };
    const fit = W.filter(([s, e]) => e - Math.ceil(s / Q) * Q >= L);
    if (!fit.length) return { a, h, nofit: true };
    let r = null, est = false;
    if (a.id === 'coche' && a.from !== a.to) { const w = stay(ix, a, now); r = scan(w[1] > ix.end ? ix.guess : ix.get, [w]); est = !!r && r.s + L > ix.end; }
    else { r = scan(ix.get, fit.map(([s, e]) => [s, Math.min(e, ix.end)])); if (!r) { est = true; r = scan(ix.guess, fit.map(([s, e]) => [s, Math.min(e, now + 36 * H)])); } }
    if (!r) return { a, h, nofit: true };
    let worst = 0; for (let s = Math.ceil(now / Q) * Q; s + L <= ix.end; s += Q) { const c = cost(ix.get, s, h, a.kwh); if (c > worst) worst = c; }
    return { a, h, start: r.s, end: r.s + L, kw: a.kw, cost: r.c * k, worst: worst * k, save: est ? null : Math.max(0, worst - r.c) * k, est, moved: r.moved };
  }
  function plan(prices, cfg, now) {
    const ix = index(prices), busy = [], items = [];
    if (!ix.days.length) return { ix, items };
    for (const a of cfg.aparatos.filter(a => a.on)) {
      const lav = a.id === 'secadora' && items.find(i => i.a.id === 'lavadora' && !i.nofit); /* la ropa se seca después de lavarla */
      const r = best(ix, a, lav ? Math.max(now, lav.end) : now, cfg, busy); items.push(r); if (!r.nofit) busy.push(r); }
    return { ix, items };
  }
  /* bloque de n horas seguidas más caro o más barato entre dos instantes */
  function block(ix, from, to, n, hi) {
    let r = null; for (let s = Math.ceil(from / H) * H; s + n * H <= to; s += H) { const c = cost(ix.get, s, n, 1); if (c != null && (!r || (hi ? c > r.c : c < r.c))) r = { s, e: s + n * H, c }; } return r;
  }
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const dayWord = (ts, now) => { const d = parts(ts).d, t = parts(now).d; return d === t ? 'hoy' : d === addDays(t, 1) ? 'mañana' : new Date(d + 'T12:00:00Z').toLocaleDateString('es-ES', { weekday: 'long', timeZone: 'UTC' }); };

  /* propuestas: solo salen si los números las sostienen */
  function ideas(prices, cfg, now, P = plan(prices, cfg, now)) {
    const { ix, items } = P, out = [], k = tax(cfg); if (!ix.days.length || ix.end <= now) return out;
    const today = parts(now).d, tom = addDays(today, 1), car = items.find(i => i.a.id === 'coche');
    if (car && !car.nofit && !car.est) {
      const free = best(ix, { ...car.a, from: '00:00', to: '00:00' }, now, cfg), dif = car.cost - (free.cost ?? Infinity);
      if (!free.est && dif > .1 && dif > car.cost * .08) out.push({ ic: 'sun', t: `El coche sale mejor fuera de tu horario`, x: `Si puedes tenerlo enchufado ${dayWord(free.start, now)} de ${hm(free.start)} a ${hm(free.end)}, pagas ${eur(free.cost)} en vez de ${eur(car.cost)}.` });
      const w = stay(ix, car.a, now), hs = [];
      if (w) for (let t = Math.ceil(w[0] / H) * H; t + H <= Math.min(w[1], ix.end); t += H) hs.push(ix.get(t));
      hs.sort((a, b) => a - b); let left = car.h, c = 0; for (const p of hs) { const u = Math.min(1, left); c += p * u * car.a.kwh / car.h; left -= u; if (left <= 0) break; }
      if (left <= 0 && car.cost - c * k > .1) out.push({ ic: 'split', t: 'Partir la carga ahorra algo más', x: `Cargando solo en las horas más baratas de tu horario, aunque no sean seguidas, bajarías otros ${eur(car.cost - c * k)}.` });
    }
    if (prices[tom] && prices[today]) {
      const a = mean(prices[today]), b = mean(prices[tom]), v = a > 0 ? (b / a - 1) * 100 : 0;
      if (Math.abs(v) >= 10) out.push(v > 0 ? { ic: 'up', t: `Mañana la luz sube un ${Math.round(v)} %`, x: 'Lo que puedas adelantar a hoy, mejor.' } : { ic: 'down', t: `Mañana la luz baja un ${Math.round(-v)} %`, x: 'Lo que no corra prisa, déjalo para mañana.' });
    }
    const w = block(ix, now, Math.min(ix.end, now + 24 * H), 3, true);
    if (w) out.push({ ic: 'ban', t: `Evita ${dayWord(w.s, now)} de ${hm(w.s)} a ${hm(w.e)}`, x: `Es el tramo más caro que viene: ${eur(w.c * k, 3)} el kWh con impuestos.` });
    const mv = items.filter(i => i.moved); if (mv.length) out.push({ ic: 'plug', t: 'He separado aparatos para no pasarte de potencia', x: `${mv.map(i => i.a.n).join(' y ')} no ${mv.length > 1 ? 'van' : 'va'} en su hora más barata porque coincidiría con otro consumo grande.` });
    return out;
  }
  /* respuesta de Red Eléctrica (apidatos) → {día: [€/kWh por hora]}; solo días completos */
  function pvpc(j) {
    const s = (j?.included || []).find(x => /PVPC/i.test(x.type || x.attributes?.title || '')), by = {}, r = {};
    for (const v of s?.attributes?.values || []) { const t = Date.parse(v.datetime); if (Number.isFinite(t) && Number.isFinite(v.value)) (by[parts(t).d] ??= []).push([t, v.value / 1000]); }
    for (const d in by) {
      const n = Math.round((at(addDays(d, 1)) - at(d)) / H), a = by[d].sort((x, y) => x[0] - y[0]).map(x => x[1]);
      const h = a.length === n ? a : a.length === n * 4 ? Array.from({ length: n }, (_, i) => mean(a.slice(i * 4, i * 4 + 4))) : null;
      if (h && h.every(p => p > -1 && p < 5)) r[d] = h.map(p => +p.toFixed(5));
    }
    return r;
  }
  /* segunda fuente, ESIOS: un día por respuesta, €/MWh con coma decimal; PCB es la península, Baleares y Canarias */
  function esios(j, d) {
    const L = Array.isArray(j?.PVPC) ? j.PVPC : [], n = Math.round((at(addDays(d, 1)) - at(d)) / H), dia = d.split('-').reverse().join('/');
    if (L.length !== n || L.some(x => x.Dia !== dia || typeof x.PCB !== 'string' || !x.PCB.trim())) return null;
    const h = L.map(x => +(Number(x.PCB.replace(/\./g, '').replace(',', '.')) / 1000).toFixed(5));
    return h.every(p => p > -1 && p < 5) ? h : null;
  }
  /* texto del aviso de cada noche */
  function aviso(prices, cfg, now) {
    const P = plan(prices, cfg, now), L = [];
    for (const i of P.items) if (!i.nofit && !i.est) L.push(`${i.a.n}: ${dayWord(i.start, now)} de ${hm(i.start)} a ${hm(i.end)}${i.a.id === 'coche' ? ` (del ${cfg.pct} al ${elegido(cfg).hasta} %, ${eur(i.cost)})` : ''}`);
    const id = ideas(prices, cfg, now, P)[0];
    return L.join('\n') + (id ? `\n${id.t}. ${id.x}` : '');
  }
  return { H, Q, BASE, estima, elegido, parts, addDays, at, hm, eur, config, anual, BONO_FIN, tax, taxes, dur, index, cost, best, plan, block, ideas, festivo, aviso, pvpc, esios, mean, dayWord };
})();
if (typeof module !== 'undefined') module.exports = Luz;
