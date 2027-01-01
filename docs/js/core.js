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
    coches: [{ id: 'ebro-s800', n: 'Ebro S800 PHEV', neta: 18.3, kw: 3.7, hasta: 100, kwh100: 18, l100: 8 }], coche: 'ebro-s800', pct: 20, pctAt: 0, cargas: [], lect: [],
    /* gaso: €/l; dia: % de batería que se gasta al día; cons: consumos puestos por el usuario; meta: { pct, at } lo necesito a tal hora, y con km, para un viaje.
       lect: lo que marca el coche, p % y k km, en un día f y una hora h */
    gaso: 1.44, gasf: null, dia: null, cons: false, meta: null,
    /* no: ratos [desde, hasta] en los que el usuario no puede; cita: la hora a la que ha dicho que sí */
    no: [], cita: null,
    aparatos: [
      { id: 'coche', n: 'Coche', ic: 'car', kwh: 15, kw: 3.7, from: '16:00', to: '07:00', finde: true, on: true }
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
    /* la app es solo del coche: los electrodomésticos de copias anteriores se descartan */
    const a0 = (Array.isArray(o.aparatos) ? o.aparatos : []).find(a => a?.id === 'coche'), co = c.aparatos[0];
    if (a0) Object.assign(co, { kw: num(a0.kw, 3.7, .5, 22), from: time(a0.from, '00:00'), to: time(a0.to, '00:00'), finde: a0.finde !== false });
    /* ajustes guardados antes de separar el fin de semana: si tenían el horario supuesto, pasa al nuevo */
    if (a0 && a0.finde === undefined && co.from === '22:00' && co.to === '08:00') Object.assign(co, { from: '16:00', to: '07:00' });
    /* ajustes de antes de elegir coche: se conserva la potencia de carga que hubiera */
    c.coches[0].kw = co.kw;
    if (Array.isArray(o.coches) && o.coches.length) c.coches = o.coches.map(x => ({ id: String(x.id), n: String(x.n || 'Coche').slice(0, 30), neta: num(x.neta, 50, 1, 250), kw: num(x.kw, 3.7, .5, 22), hasta: Math.round(num(x.hasta, 100, 10, 100)),
      kwh100: num(x.kwh100, 18, 5, 60), l100: num(x.l100, x.id === 'ebro-s800' ? 8 : 0, 0, 30) }));
    c.gaso = num(o.gaso, 1.44, .3, 5); c.dia = num(o.dia, null, 1, 100);
    /* gasf: de dónde sale el precio de la gasolina. p: provincia; m: municipio y e: gasolinera, o vacíos para la media; n: nombre; f: día leído */
    if (o.gasf && /^\d\d$/.test(o.gasf.p)) c.gasf = { p: o.gasf.p, m: String(o.gasf.m || '').slice(0, 80), e: String(o.gasf.e || '').slice(0, 12), n: String(o.gasf.n || '').slice(0, 90), f: /^\d{4}-\d\d-\d\d$/.test(o.gasf.f) ? o.gasf.f : '' }; c.cons = !!o.cons;
    c.coche = c.coches.some(x => x.id === o.coche) ? o.coche : c.coches[0].id; c.pct = Math.round(num(o.pct, 20, 0, 99)); c.pctAt = num(o.pctAt, 0, 0, 9e15);
    c.cargas = (Array.isArray(o.cargas) ? o.cargas : []).filter(x => x && /^\d{4}-\d\d-\d\d$/.test(x.f) && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.h) && x.de >= 0 && x.a <= 100 && x.a > x.de && x.kwh > 0 && x.kwh < 300).map(x => ({ f: x.f, h: x.h, c: String(x.c), de: +x.de, a: +x.a, kwh: +x.kwh, eur: x.eur != null && Number.isFinite(+x.eur) ? +x.eur : null, ...(x.g >= .3 && x.g <= 5 ? { g: +x.g } : {}) })).sort((x, y) => x.f + x.h < y.f + y.h ? -1 : 1).slice(-400);
    c.lect = (Array.isArray(o.lect) ? o.lect : []).filter(x => x && /^\d{4}-\d\d-\d\d$/.test(x.f) && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.h) && x.p >= 10 && x.p <= 100 && x.k >= 1 && x.k <= 2000).map(x => ({ f: x.f, h: x.h, c: String(x.c), p: Math.round(x.p), k: Math.round(x.k) })).sort((x, y) => x.f + x.h < y.f + y.h ? -1 : 1).slice(-600);
    /* en un viaje, el % necesario se vuelve a calcular cada vez, porque la autonomía se va aprendiendo */
    const M = o.meta; if (M && M.at > now) { if (M.km >= 1 && M.km <= 3000) c.meta = { km: Math.round(M.km), pct: viaje(c, M.km).pct, at: +M.at }; else if (M.pct >= 1 && M.pct <= 100) c.meta = { pct: Math.round(M.pct), at: +M.at }; }
    const rato = (s, e) => Number.isFinite(s) && Number.isFinite(e) && e > s && e - s <= 200 * H;
    c.no = (Array.isArray(o.no) ? o.no : []).filter(x => Array.isArray(x) && rato(x[0], x[1]) && x[1] > now).map(x => [x[0], x[1]]).slice(-60);
    /* la hora elegida se conserva dos días después para proponerla al apuntar la carga */
    if (o.cita && rato(o.cita.s, o.cita.e) && o.cita.e > now - 48 * H) c.cita = { s: o.cita.s, e: o.cita.e };
    return descuento(llenar(c), bills, now);
  }
  /* kWh cada 100 km. Con lecturas del coche se aprende: pesan más las cercanas al día f (por defecto, la última) y las de batería alta, que redondean menos.
     Sin lecturas, lo que diga la ficha */
  function consumo(c, car, f) {
    const L = c.lect.filter(x => x.c === car.id); if (!L.length) return car.kwh100;
    const D = L.map(x => Math.abs(Date.parse(x.f) - Date.parse(f || L.at(-1).f)) / 864e5), m = Math.min(...D); let p = 0, k = 0;
    L.forEach((x, i) => { const w = Math.exp((m - D[i]) / 30); p += w * x.p; k += w * x.k; });
    return car.neta * p / k;
  }
  /* ¿llega para esos km? need: % que gasta el viaje; pct: con el que salir, con un 10 % de margen; sobra: km de más con lo que hay */
  function viaje(c, d) {
    const car = elegido(c), lleno = car.neta / consumo(c, car) * 100, need = d / lleno * 100, hay = lleno * c.pct / 100;
    return { lleno, hay, need, pct: Math.min(100, Math.ceil(need + RES - 1e-6)), sobra: hay - d, fuera: Math.max(0, d - lleno) };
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
    const car = elegido(c), a = c.aparatos[0]; c.hasta = c.meta ? c.meta.pct : car.hasta; c.pct = Math.min(c.pct, Math.max(c.hasta, car.hasta) - 1);
    a.kw = car.kw; a.sobra = c.pct >= c.hasta; a.kwh = a.sobra ? .1 : Math.max(.1, +estima(c, car, c.pct, c.hasta).kwh.toFixed(2)); return c;
  }
  const taxes = c => (1 + c.iee / 100) * (1 + c.iva / 100), tax = c => taxes(c) * (1 - (c.ef || 0) / 100); /* tax incluye el bono social */
  const dur = a => Math.max(.25, Math.ceil(a.kwh / a.kw * 4 - 1e-6) / 4);

  /* índice hora→precio */
  function index(prices) {
    const map = new Map(), days = Object.keys(prices).sort();
    for (const d of days) { const t0 = at(d); prices[d].forEach((p, i) => map.set(t0 + i * H, p)); }
    const last = days.at(-1), end = last ? at(last) + prices[last].length * H : 0;
    const sum = Array(24).fill(0), n = Array(24).fill(0), S2 = [Array(24).fill(0), Array(24).fill(0)], N2 = [Array(24).fill(0), Array(24).fill(0)], memo = new Map();
    for (const d of days.slice(-14)) { const t0 = at(d), g = +libre(d); prices[d].forEach((p, i) => { const h = parts(t0 + i * H).h; sum[h] += p; n[h]++; S2[g][h] += p; N2[g][h]++; }); }
    const typ = sum.map((s, h) => n[h] ? s / n[h] : null);
    const get = t => map.get(Math.floor(t / H) * H) ?? null;
    return { days, end, typ, get, guess: t => { const p = get(t); if (p != null) return p; const q = Math.floor(t / H); if (!memo.has(q)) { const x = parts(t), g = +libre(x.d); memo.set(q, N2[g][x.h] > 1 ? S2[g][x.h] / N2[g][x.h] : typ[x.h]); } return memo.get(q); } };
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
  /* lo que queda de unos ratos al quitar aquellos en los que no puede */
  const quita = (W, no) => no.reduce((L, [a, b]) => L.flatMap(([s, e]) => b <= s || a >= e ? [[s, e]] : [[s, a], [b, e]].filter(([x, y]) => y > x)), W);
  const plazo = (c, now) => c.meta && c.meta.at > now ? c.meta.at : 0;
  /* mejor hueco seguido para cargar */
  function best(ix, a, now, cfg) {
    const h = dur(a), L = h * H, k = tax(cfg), M = plazo(cfg, now), cabe = ([s, e]) => e - Math.ceil(s / Q) * Q >= L;
    if (a.sobra) return { a, h: 0, nofit: true, sobra: true };
    const no = cfg.no || [], libres = L => quita(L, no).filter(cabe);
    let W = windows(a, now);
    /* con hora límite: los ratos en casa hasta entonces y, si no basta, desde ya */
    if (M) { W = W.map(([s, e]) => [s, Math.min(e, M)]).filter(([s, e]) => e > s); if (!W.some(cabe)) W = [[now, M]]; }
    const scan = (get, wins) => {
      let r = null;
      for (const [s0, e] of wins) for (let s = Math.ceil(s0 / Q) * Q; s + L <= e; s += Q) {
        const c = cost(get, s, h, a.kwh); if (c == null) continue;
        if (!r || c < r.c - 1e-9) r = { s, c };
      }
      return r;
    };
    const fit = libres(W);
    if (!fit.length && W.some(cabe) && M) return { a, h, nofit: true, bloq: true };
    if (!W.some(cabe)) return { a, h, nofit: true, ...(M ? { llega: Math.floor(cfg.pct + (cfg.hasta - cfg.pct) * Math.max(0, M - Math.ceil(now / Q) * Q) / H * a.kw / a.kwh) } : {}) };
    let r = null, est = false;
    if (M) { r = scan(M > ix.end ? ix.guess : ix.get, fit); est = !!r && r.s + L > ix.end; }
    else if (a.from !== a.to) {
      /* el primer rato en casa; si ya ha dicho que no a todo lo que cabe en él, el siguiente */
      for (let t = now, n = 0, w; !r && n < 12 && (w = stay(ix, a, t)); t = w[1], n++) { const F = libres([w]); if (F.length) { r = scan(w[1] > ix.end ? ix.guess : ix.get, F); est = !!r && r.s + L > ix.end; } }
    }
    else { r = scan(ix.get, fit.map(([s, e]) => [s, Math.min(e, ix.end)])); if (!r) { est = true; r = scan(ix.guess, fit.map(([s, e]) => [s, Math.min(e, now + 36 * H)])); } }
    if (!r) return { a, h, nofit: true, ...(no.length ? { bloq: true } : {}) };
    return ficha(ix, a, now, cfg, r, est);
  }
  function ficha(ix, a, now, cfg, r, est) {
    const h = dur(a), L = h * H, k = tax(cfg);
    let worst = 0; for (let s = Math.ceil(now / Q) * Q; s + L <= ix.end; s += Q) { const c = cost(ix.get, s, h, a.kwh); if (c > worst) worst = c; }
    return { a, h, start: r.s, end: r.s + L, kw: a.kw, cost: r.c * k, worst: worst * k, save: est ? null : Math.max(0, worst - r.c) * k, est };
  }
  const cita = (c, now) => c.cita && c.cita.e > now ? c.cita : null;
  function plan(prices, cfg, now) {
    const ix = index(prices), C = cita(cfg, now);
    return { ix, items: ix.days.length ? cfg.aparatos.map(a => {
      if (!C || a.sobra) return best(ix, a, now, cfg);
      const e = C.s + dur(a) * H, c = cost(ix.guess, C.s, dur(a), a.kwh); return c == null ? best(ix, a, now, cfg) : { ...ficha(ix, a, now, cfg, { s: C.s, c }, e > ix.end), cita: true };
    }) : [] };
  }
  /* bloque de n horas seguidas más caro o más barato entre dos instantes */
  function block(ix, from, to, n, hi) {
    let r = null; for (let s = Math.ceil(from / H) * H; s + n * H <= to; s += H) { const c = cost(ix.get, s, n, 1); if (c != null && (!r || (hi ? c > r.c : c < r.c))) r = { s, e: s + n * H, c }; } return r;
  }
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const dayWord = (ts, now) => { const d = parts(ts).d, t = parts(now).d; return d === t ? 'hoy' : d === addDays(t, 1) ? 'mañana' : new Date(d + 'T12:00:00Z').toLocaleDateString('es-ES', { weekday: 'long', timeZone: 'UTC' }); };

  /* ---- luz o gasolina ---- */
  const factor = c => { const a = c.aparatos[0], car = elegido(c); return a.sobra ? PERD : a.kwh / (car.neta * (c.hasta - c.pct) / 100); };
  const km = (c, car, de, a, f) => car.neta * (a - de) / consumo(c, car, f);
  const gasolina = (c, car, de, a, f) => km(c, car, de, a, f) / 100 * car.l100 * c.gaso;
  /* respuesta del Ministerio: solo estaciones abiertas al público y con precio */
  const surtidores = j => (Array.isArray(j?.ListaEESSPrecio) ? j.ListaEESSPrecio : []).map(x => ({ e: String(x.IDEESS ?? ''), r: String(x['Rótulo'] || '').trim(), d: String(x['Dirección'] || '').trim(), m: String(x.Municipio || '').trim(), v: parseFloat(String(x.PrecioProducto ?? x['Precio Gasolina 95 E5'] ?? '').replace(',', '.')), t: x['Tipo Venta'] })).filter(x => x.e && x.m && x.v >= .3 && x.v <= 5 && x.t !== 'R');
  /* precio de la gasolinera elegida o media de la zona; null si no está */
  const surtidor = (L, g) => { const a = L.filter(x => g.e ? x.e === g.e : !g.m || x.m === g.m); return a.length ? +mean(a.map(x => x.v)).toFixed(3) : null; };
  /* €/kWh del enchufe a partir del cual sale mejor la gasolina */
  const tope = c => { const car = elegido(c); return car.l100 > 0 ? car.l100 * c.gaso / (consumo(c, car) * factor(c)) : Infinity; };

  /* ---- cargo hoy o espero ---- */
  const DIA = 24 * H, RES = 10; /* margen de batería que no se cuenta */
  /* % que se gasta al día: lo que bajó entre cargas seguidas o, si aún hay pocas, lo que diga el usuario */
  function uso(c) {
    const L = c.cargas.filter(x => x.c === c.coche); let b = 0, d = 0, n = 0;
    for (let i = 1; i < L.length; i++) { const t = (at(L[i].f, L[i].h) - at(L[i - 1].f, L[i - 1].h)) / DIA, v = L[i - 1].a - L[i].de; if (t >= .3 && t <= 7 && v > 0) { b += v; d += t; n++; } }
    return n >= 3 ? { v: b / d, n } : c.dia ? { v: c.dia, n: 0 } : null;
  }
  function espera(P, c, now) {
    const i0 = P.items[0]; if (!i0 || i0.nofit || i0.cita || plazo(c, now)) return null;
    const u = uso(c); if (!u) return { falta: true };
    const car = elegido(c), f = factor(c), p0 = i0.cost / i0.a.kwh, dias = Math.max(0, Math.floor((c.pct - RES) / u.v)), today = parts(now).d; let r = null;
    for (let k = 1; k <= Math.min(dias, 4); k++) {
      const t = at(addDays(today, k), hm(now)), p = c.pct - u.v * k, i = best(P.ix, { ...i0.a, kwh: car.neta * (c.hasta - p) / 100 * f }, t, c); if (i.nofit) continue;
      const q = c.pct - u.v * (i.start - now) / DIA, v = (p0 - i.cost / i.a.kwh) * i0.a.kwh; if (q < RES || i.start <= i0.start) continue;
      if (!r || v > r.ahorro + .02) r = { i, ahorro: v, queda: Math.round(q) };
    }
    return { dias, u, esperar: !!r && r.ahorro > .15 && r.ahorro > i0.cost * .1, ...r };
  }

  /* ---- resumen de las cargas ---- */
  function mes(c, ix, m) {
    const L = c.cargas.filter(x => x.f.startsWith(m)), o = { n: L.length, kwh: 0, eur: 0, pag: 0, km: 0, gas: null, llegar: null }, w = c.aparatos[0], h0 = w.from === w.to ? '20:00' : w.from;
    for (const x of L) {
      const car = c.coches.find(y => y.id === x.c); o.kwh += x.kwh; if (car) o.km += km(c, car, x.de, x.a, x.f);
      if (x.eur == null) continue; o.eur += x.eur; o.pag += x.kwh; if (!car) continue;
      if (car.l100 > 0) o.gas = (o.gas ?? 0) + gasolina(x.g ? { ...c, gaso: x.g } : c, car, x.de, x.a, x.f) - x.eur;
      /* la misma carga, enchufando al llegar a casa */
      const g = s => cost(ix.get, s, Math.max(.25, x.kwh / car.kw), x.kwh), a = g(at(x.f, x.h)), b = g(at(x.h >= h0 ? x.f : addDays(x.f, -1), h0));
      if (a > .01 && b != null) o.llegar = (o.llegar ?? 0) + x.eur * (b / a - 1);
    }
    return o;
  }
  /* parte de la última factura que fue el coche; solo si ya se apuntaban cargas al empezar el periodo */
  function cuota(c, bills) {
    for (const b of [...bills].reverse().slice(0, 12)) if (c.cargas.length && c.cargas[0].f <= addDays(b.inicio, 5)) { const k = c.cargas.filter(x => x.f >= b.inicio && x.f < b.fin).reduce((s, x) => s + x.kwh, 0); if (k > 0 && k < b.consumo) return { b, kwh: k, p: k / b.consumo * 100 }; }
    return null;
  }
  const mediana = a => { const b = [...a].sort((x, y) => x - y), n = b.length >> 1; return b.length % 2 ? b[n] : (b[n - 1] + b[n]) / 2; };
  /* salud: cada carga frente a lo normal para su % de inicio. Primeras contra últimas */
  function salud(c) {
    const car = elegido(c), L = c.cargas.filter(x => x.c === car.id && x.a - x.de >= 15), n = L.length, d = n ? (at(L[n - 1].f) - at(L[0].f)) / DIA : 0;
    if (n < 10 || d < 60) return { n, faltan: Math.max(0, 10 - n), dias: Math.max(0, Math.ceil(60 - d)) };
    const y = L.map(x => ({ f: x.f, v: x.kwh / (car.neta * (x.a - x.de) / 100) / estima(c, car, x.de, x.a).f * 100 })), k = Math.min(8, n >> 1), p = (mediana(y.slice(-k).map(x => x.v)) / mediana(y.slice(0, k).map(x => x.v)) - 1) * 100;
    return { n, L: y, p, tipo: p < -7 ? 'baja' : p > 7 ? 'sube' : 'bien' };
  }

  /* autonomía con la batería llena: cada lectura, la mediana de cada mes y, si hay datos, la comparación con hace un año y entre meses */
  function rango(c) {
    const car = elegido(c), L = c.lect.filter(x => x.c === car.id).map(x => ({ ...x, v: x.k / x.p * 100 })), n = L.length, kwh100 = consumo(c, car), r = { n, L, kwh100, lleno: car.neta / kwh100 * 100, M: [] }; if (!n) return r;
    r.M = [...new Set(L.map(x => x.f.slice(0, 7)))].map(m => { const y = L.filter(x => x.f.startsWith(m)).map(x => x.v); return { m, n: y.length, v: mediana(y) }; });
    const cerca = d => L.filter(x => Math.abs(Date.parse(x.f) - Date.parse(d)) <= 45 * 864e5).map(x => x.v), u = L[n - 1].f, a = cerca(u), b = cerca(addDays(u, -365));
    if (a.length >= 4 && b.length >= 4) r.anyo = (mediana(a) / mediana(b) - 1) * 100;
    const S = r.M.filter(x => x.n >= 3).slice(-12).sort((x, y) => x.v - y.v); if (S.length > 1 && S[0].v < S.at(-1).v * .95) Object.assign(r, { peor: S[0], mejor: S.at(-1) });
    return r;
  }

  /* propuestas: solo salen si los números las sostienen */
  function ideas(prices, cfg, now, P = plan(prices, cfg, now)) {
    const { ix, items } = P, out = [], k = tax(cfg); if (!ix.days.length || ix.end <= now) return out;
    const today = parts(now).d, tom = addDays(today, 1), car = items.find(i => i.a.id === 'coche');
    const lim = tope(cfg);
    if (car && !car.nofit && car.cost / car.a.kwh > lim) out.push({ ic: 'ban', t: 'Esta vez sale mejor la gasolina', x: `Cargar te costaría ${eur(car.cost)}, y los mismos kilómetros con gasolina ${eur(car.a.kwh * lim)}.` });
    if (car && !car.nofit && !car.est && !car.cita && !plazo(cfg, now)) {
      const free = best(ix, { ...car.a, from: '00:00', to: '00:00' }, now, cfg), dif = car.cost - (free.cost ?? Infinity);
      if (!free.est && dif > .1 && dif > car.cost * .08) out.push({ ic: 'sun', t: `El coche sale mejor fuera de tu horario`, x: `Si puedes tenerlo enchufado ${dayWord(free.start, now)} de ${hm(free.start)} a ${hm(free.end)}, pagas ${eur(free.cost)} en vez de ${eur(car.cost)}.` });
      const w = stay(ix, car.a, now), hs = [];
      if (w) for (let t = Math.ceil(w[0] / H) * H; t + H <= Math.min(w[1], ix.end); t += H) if (!cfg.no.some(([a, b]) => a < t + H && b > t)) hs.push(ix.get(t));
      hs.sort((a, b) => a - b); let left = car.h, c = 0; for (const p of hs) { const u = Math.min(1, left); c += p * u * car.a.kwh / car.h; left -= u; if (left <= 0) break; }
      if (left <= 0 && car.cost - c * k > .1) out.push({ ic: 'split', t: 'Partir la carga ahorra algo más', x: `Cargando solo en las horas más baratas de tu horario, aunque no sean seguidas, bajarías otros ${eur(car.cost - c * k)}.` });
    }
    if (prices[tom] && prices[today]) {
      const a = mean(prices[today]), b = mean(prices[tom]), v = a > 0 ? (b / a - 1) * 100 : 0;
      const d = car && !car.nofit && !car.est && !car.cita && !plazo(cfg, now) ? parts(car.start).d : '';
      if (v >= 10 && d === today) out.push({ ic: 'up', t: `Mañana la luz sube un ${Math.round(v)} %`, x: 'Mejor cargar hoy que esperar.' });
      if (v <= -10 && d === tom) out.push({ ic: 'down', t: `Mañana la luz baja un ${Math.round(-v)} %`, x: 'Si el coche aguanta, espera a mañana para cargar.' });
    }
    const w = block(ix, now, Math.min(ix.end, now + 24 * H), 3, true);
    if (w && !(car?.cita && car.start < w.e && car.end > w.s)) out.push({ ic: 'ban', t: `No cargues ${dayWord(w.s, now)} de ${hm(w.s)} a ${hm(w.e)}`, x: `Es el tramo más caro que viene: ${eur(w.c * k, 3)} el kWh con impuestos.${w.c * k > lim ? ' A esa hora moverte con luz cuesta más que con gasolina.' : ''}` });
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
    for (const i of P.items) if (!i.nofit && !i.est) L.push(`Coche: ${dayWord(i.start, now)} de ${hm(i.start)} a ${hm(i.end)} (del ${cfg.pct} al ${cfg.hasta} %, ${eur(i.cost)})`);
    const id = ideas(prices, cfg, now, P)[0];
    return L.join('\n') + (id ? `\n${id.t}. ${id.x}` : '');
  }
  return { H, Q, BASE, PERD, cita, plazo, factor, consumo, viaje, rango, km, gasolina, surtidores, surtidor, tope, uso, espera, mes, cuota, salud, estima, elegido, parts, addDays, at, hm, eur, config, anual, BONO_FIN, tax, taxes, dur, index, cost, best, plan, block, ideas, festivo, aviso, pvpc, esios, mean, dayWord };
})();
if (typeof module !== 'undefined') module.exports = Luz;
