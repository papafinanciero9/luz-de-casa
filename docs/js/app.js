'use strict';
/* ============================================================
   app.js · datos, pantallas y acciones
   Los precios se leen de Red Eléctrica desde el propio navegador.
   Las facturas y los ajustes se guardan solo en este dispositivo.
   ============================================================ */
{
const { H, parts, addDays, at, hm, eur, mean, dayWord } = Luz;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ICON = {
  car: '<path d="M5 17H3v-5l2-5.500A2 2 0 0 1 7 5h7.500a2 2 0 0 1 1.700.900L19 11l2 1v5h-2"/><circle cx="7.500" cy="17" r="2.200"/><circle cx="16.500" cy="17" r="2.200"/><path d="M9.700 17h4.600M3.500 11H19M11 5v6"/>',
  plug: '<path d="M9 2v6M15 2v6M6 8h12v3a6 6 0 0 1-12 0zM12 17v5"/>',
  fuel: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M4 11h10M14 13h2a1.500 1.500 0 0 1 1.500 1.500V17a1.700 1.700 0 0 0 3.400 0V9l-3-3"/>', left: '<path d="m15 5-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>', wait: '<path d="M6 3h12M6 21h12M7 3c0 5 10 7 10 9s-10 4-10 9M17 3c0 5-10 7-10 9s10 4 10 9"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', grid: '<path d="M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z"/>',
  bill: '<path d="M5 2.500v19l2.500-1.700 2.200 1.700 2.300-1.700 2.300 1.700 2.200-1.700 2.500 1.700v-19zM9 8h6M9 12h6"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', plus: '<path d="M5 12h14M12 5v14"/>', minus: '<path d="M5 12h14"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M6.300 17.700l-1.400 1.400M19.100 4.900l-1.400 1.400"/>',
  moon: '<path d="M21 12.800A9 9 0 1 1 11.200 3 7 7 0 0 0 21 12.800z"/>', auto: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M12 7.500h5M12 12h8.500M12 16.500h5"/>',
  up: '<path d="m3 17 6-6 4 4 8-8M15 7h6v6"/>', down: '<path d="m3 7 6 6 4-4 8 8M15 17h6v-6"/>', ban: '<circle cx="12" cy="12" r="9"/><path d="m5.700 5.700 12.600 12.600"/>', split: '<path d="M3 12h5M11 12h3M17 12h4M3 7v10M21 7v10"/>', down2: '<path d="M12 4v11M7 10.500l5 5 5-5M4 20h16"/>', up2: '<path d="M12 15.500V4.500M7 9.500l5-5 5 5M4 20h16"/>', ok: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', coin: '<circle cx="12" cy="12" r="9"/><path d="M15.500 8.800a4.500 4.500 0 1 0 0 6.400M7 10.800h5.500M7 13.200h5.500"/>'
};
const ic = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[k] || ICON.plug}</svg>`;
const kwh = n => Math.round(n).toLocaleString('es-ES') + ' kWh', num = (n, d = 1) => n.toLocaleString('es-ES', { maximumFractionDigits: d });
const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } } };
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const dia = (d, y) => `${+d.slice(8)} ${MES[+d.slice(5, 7) - 1]}${y ? ' ' + d.slice(0, 4) : ''}`;
/* cada comercializadora lleva el color de su orden de aparición; a partir de la cuarta, gris */
const prov = p => { const n = [...new Set(bills.map(b => b.proveedor))].indexOf(p); return [p === 'EnergiaXXI' ? 'Energía XXI' : String(p), n < 0 || n > 2 ? 'var(--mu)' : `var(--s${n + 1})`]; };

/* ---------- datos ---------- */
const okDay = a => Array.isArray(a) && a.length >= 23 && a.length <= 25 && a.every(Number.isFinite), isDay = d => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d));
const okBill = b => b && isDay(b.inicio) && isDay(b.fin) && b.fin > b.inicio && b.consumo > 0 && b.importe > 0 && !!b.proveedor;
const cleanBills = a => (Array.isArray(a) ? a : []).filter(okBill).map(b => ({ inicio: b.inicio, fin: b.fin, proveedor: String(b.proveedor).slice(0, 30), importe: +b.importe, consumo: +b.consumo })).sort((a, b) => a.inicio < b.inicio ? -1 : 1);
const mine = LS.get('luz.casa') || {};
let prices = LS.get('luz.precios') || {}, bills = cleanBills(mine.bills), cfg = Luz.config(mine.cfg, bills), loaded = Object.keys(prices).length > 0, status = '', busy = false, fails = 0, nextTry = 0;
const ui = { view: 'reloj', day: '24', sel: null, metric: 'importe', fixed: LS.get('luz.fija') ?? '', raw: LS.get('luz.neto') === true, table: false };
function save() { const ok = LS.set('luz.casa', { v: 1, bills, cfg }); if (!ok) toast('Este dispositivo no deja guardar los datos.'); try { navigator.storage?.persist?.(); } catch (e) {} return ok; }
/* otra pestaña con la app abierta */
addEventListener('storage', e => { if (e.key === 'luz.casa' && e.newValue) { const o = LS.get('luz.casa') || {}; bills = cleanBills(o.bills); cfg = Luz.config(o.cfg, bills); render(); } });

/* precios: el histórico viene con la app y los días que faltan se piden a Red Eléctrica */
const wait = ms => new Promise(f => setTimeout(f, ms));
async function ask(url, headers) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
  try { const q = await fetch(url, { headers, signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!q.ok) throw new Error('HTTP ' + q.status); return await q.json(); } finally { clearTimeout(t); }
}
/* dos servidores de Red Eléctrica: apidatos da varios días de una vez y ESIOS uno por petición */
const add = async f => { try { Object.assign(prices, await f()); return true; } catch (e) { return false; } };
const ree = (a, b) => add(async () => Luz.pvpc(await ask(`https://apidatos.ree.es/es/datos/mercados/precios-mercados-tiempo-real?start_date=${a}T00:00&end_date=${b}T23:59&time_trunc=hour`)));
const esios = d => add(async () => { const h = Luz.esios(await ask(`https://api.esios.ree.es/archives/70/download_json?locale=es&date=${d}`), d); return h ? { [d]: h } : {}; });
const missing = now => { const last = addDays(parts(now).d, parts(now).h * 60 + parts(now).m >= 20 * 60 + 16 ? 1 : 0), D = Object.keys(prices).sort(), from = D.length ? D[Math.max(0, D.length - 30)] : addDays(last, -60), out = []; for (let d = from; d <= last; d = addDays(d, 1)) if (!prices[d]) out.push(d); return out; };
/* gasolina 95: el móvil la pide una vez al día al Ministerio, que no atiende a servidores de fuera de España */
const PROV = 'Álava,Albacete,Alicante,Almería,Ávila,Badajoz,Illes Balears,Barcelona,Burgos,Cáceres,Cádiz,Castellón,Ciudad Real,Córdoba,A Coruña,Cuenca,Girona,Granada,Guadalajara,Gipuzkoa,Huelva,Huesca,Jaén,León,Lleida,La Rioja,Lugo,Madrid,Málaga,Murcia,Navarra,Ourense,Asturias,Palencia,Las Palmas,Pontevedra,Salamanca,Santa Cruz de Tenerife,Cantabria,Segovia,Sevilla,Soria,Tarragona,Teruel,Toledo,Valencia,Valladolid,Bizkaia,Zamora,Zaragoza,Ceuta,Melilla'.split(',');
const surtidores = async p => { const L = Luz.surtidores(await ask(`https://energia.serviciosmin.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/FiltroProvinciaProducto/${p}/1`, { Accept: 'application/json' })); if (!L.length) throw new Error('sin datos'); return L; };
let gasNext = 0;
async function updateGas() {
  const o = cfg.gasf, hoy = parts(Date.now()).d; if (!o || o.f === hoy || Date.now() < gasNext) return; gasNext = Date.now() + 36e5;
  try { const v = Luz.surtidor(await surtidores(o.p), o); if (v == null || cfg.gasf?.p !== o.p || cfg.gasf.e !== o.e || cfg.gasf.m !== o.m) return; cfg.gaso = v; cfg.gasf.f = hoy; save(); render(); } catch (e) {}
}
async function update(force) {
  if (busy || (!force && Date.now() < nextTry)) return; busy = true;
  if (!Object.keys(prices).length) try { const o = await (await fetch('precios/historico.json')).json(); for (const d in o) if (isDay(d) && okDay(o[d])) prices[d] = o[d]; } catch (e) {}
  let miss = missing(Date.now()), err = false;
  if (Object.keys(prices).length) loaded = true; /* con el histórico ya hay algo que enseñar mientras llega el resto */
  if (miss.length) render();
  const range = async () => { /* todos los días que faltan, en tramos de 25 */
    while (miss.length) { const a = miss[0], b = addDays(a, 24) < miss.at(-1) ? addDays(a, 24) : miss.at(-1); if (!await ree(a, b)) return false; miss = miss.filter(d => d > b); if (miss.length) await wait(1500); }
    return true;
  };
  err = !await range();
  /* lo que siga faltando, a ESIOS: primero lo más nuevo, que es lo que decide cuándo cargar */
  let bad = 0; for (const d of missing(Date.now()).reverse().slice(0, 6)) { if (!await esios(d) && ++bad > 1) break; if (prices[d]) render(); await wait(800); }
  if (err && (miss = missing(Date.now())).length) { await wait(5000); err = !await range(); }
  const D = Object.keys(prices).sort(); for (const d of D.slice(0, -400)) delete prices[d]; LS.set('luz.precios', prices);
  const left = missing(Date.now()); err = err && left.length > 0; fails = err ? fails + 1 : 0; nextTry = Date.now() + (err ? Math.min(30, 2 ** fails) : left.length ? 5 : 1) * 60e3;
  status = err && !prices[parts(Date.now()).d] ? 'Red Eléctrica no responde ahora. Ves los últimos precios guardados y lo reintento solo.' : ''; loaded = true; busy = false; render();
}
let tt; function toast(m) { const t = $('#toast'); ($('dialog[open]') || document.body).append(t); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3200); }

/* ---------- reloj ---------- */
const pol = (r, a) => [200 + r * Math.sin(a), 200 - r * Math.cos(a)].map(x => x.toFixed(2)).join(' ');
function ring(r0, r1, a0, a1) { const f = a1 - a0 > Math.PI ? 1 : 0; return `M${pol(r1, a0)}A${r1} ${r1} 0 ${f} 1 ${pol(r1, a1)}L${pol(r0, a1)}A${r0} ${r0} 0 ${f} 0 ${pol(r0, a0)}Z`; }
const ang = ts => { const p = parts(ts); return (p.h + p.m / 60) / 24 * 2 * Math.PI; };
function slots(P, now) {
  const today = parts(now).d, s0 = ui.day === '24' ? Math.floor(now / H) * H : at(ui.day === 'hoy' ? today : addDays(today, 1));
  const n = ui.day === '24' ? 24 : Math.round((at(addDays(parts(s0).d, 1)) - s0) / H);
  const L = Array.from({ length: n }, (_, i) => ({ t: s0 + i * H, p: P.ix.get(s0 + i * H) }));
  const v = L.filter(x => x.p != null).map(x => x.p), lo = Math.min(...v), hi = Math.max(...v);
  for (const x of L) if (x.p != null) { x.f = hi > lo ? (x.p - lo) / (hi - lo) : 0; x.c = x.f < .34 ? 'low' : x.f > .66 ? 'high' : 'mid'; x.len = hi > 0 ? Math.max(.08, x.p / hi) : .08; }
  return { L, s0, e: s0 + n * H };
}
function dialSVG(S, P, now) {
  const g = .013, w = 2 * Math.PI / 24; let o = '';
  for (const x of S.L) {
    const a = parts(x.t).h * w;
    o += `<g class="hr${ui.sel === x.t ? ' sel' : ''}" data-t="${x.t}"><path d="${ring(96, 172, a, a + w)}" fill="transparent"/>` + (x.p == null ? `<path d="${ring(110, 116, a + g, a + w - g)}" fill="var(--nl)"/>` : `<path d="${ring(110, 110 + 58 * x.len, a + g, a + w - g)}" fill="var(--${x.c})"/>`) + '</g>';
  }
  for (let h = 0; h < 24; h += 3) { const [x, y] = pol(185, h * w).split(' '); o += `<text x="${x}" y="${y}">${h}</text>`; }
  const car = P.items.find(i => i.a.id === 'coche' && !i.nofit);
  o += `<circle cx="200" cy="200" r="101" fill="none" stroke="var(--nl)" stroke-width="7"/>`;
  if (car) { const a = Math.max(car.start, S.s0), b = Math.min(car.end, S.e); if (b > a) { let x0 = ang(a), x1 = x0 + (b - a) / H * w; if (x1 - x0 > 6.27) x1 = x0 + 6.27; const f = x1 - x0 > Math.PI ? 1 : 0; o += `<path d="M${pol(101, x0)}A101 101 0 ${f} 1 ${pol(101, x1)}" fill="none" stroke="var(--nk)" stroke-width="7" stroke-linecap="round" ${car.est ? 'stroke-dasharray="1 11"' : ''}/>`; } }
  if (ui.day !== 'man') { const a = ang(now); o += `<path d="M${pol(94, a)}L${pol(174, a)}" stroke="var(--nk)" stroke-width="2"/><circle cx="${pol(174, a).split(' ')[0]}" cy="${pol(174, a).split(' ')[1]}" r="4" fill="var(--nk)"/>`; }
  return `<svg viewBox="0 0 400 400" role="img" aria-label="Reloj de 24 horas con el precio de cada hora. La lista completa está más abajo.">${o}</svg>`;
}
const cuando = (t, now = Date.now()) => `las ${hm(t)} de ${dayWord(t, now)}`;
const gasto = () => { const a = cfg.aparatos[0]; return a.sobra ? `Ya tienes el <b>${cfg.hasta} %</b>` : `Entran unos <b>${num(a.kwh)} kWh</b> en ${num(Luz.dur(a), 2)}\u00a0h`; };
/* la última lectura vale como actual mientras no cambie el % y no pasen 12 horas */
const leida = () => { const x = cfg.lect.filter(y => y.c === cfg.coche).at(-1); return x && x.p === cfg.pct && Date.now() - at(x.f, x.h) < 12 * H ? x : null; };
const llega = (d, v = Luz.viaje(cfg, d)) => { const c = Luz.elegido(cfg), n = x => num(x, 0), F = v.fuera;
  if (F > .5) return `Con la batería llena haces unos <b>${n(v.lleno)} km</b>. ${c.l100 > 0 ? `Los otros ${n(F)}, con gasolina: unos ${eur(F / 100 * c.l100 * cfg.gaso)}` : `Para los otros ${n(F)} tendrás que cargar por el camino`}`;
  if (cfg.pct >= v.pct) return `Te llega y te sobran unos <b>${n(v.sobra)} km</b>. Puedes esperar a un día más barato`;
  return v.sobra >= 0 ? `Te llegaría muy justo. Con un <b>${v.pct}\u00a0%</b> vas con margen` : `Te faltan unos <b>${n(-v.sobra)} km</b>. Carga hasta el ${v.pct}\u00a0% y vas con margen`; };
const viaje = () => { if (cfg.meta?.km) return llega(cfg.meta.km); const c = Luz.elegido(cfg), k = Luz.km(cfg, c, cfg.pct, cfg.hasta); return cfg.aparatos[0].sobra ? 'No hace falta cargar.' : `Da para unos <b>${num(k, 0)} km</b>${c.l100 > 0 ? `. Con gasolina serían <b>${eur(Luz.gasolina(cfg, c, cfg.pct, cfg.hasta))}</b>` : ''}`; };
const hay = () => num(Luz.viaje(cfg, 1).hay, 0);
function battery() {
  const c = Luz.elegido(cfg), n = cfg.cargas.filter(x => x.c === c.id).length;
  return `<div class="batt"><div class="bh"><label for="pct">Batería al enchufar</label><button data-act="edit" data-id="coche">${esc(c.n)}</button></div>
    <div class="bl"><button data-act="pct" data-n="-1" aria-label="Un 1 % menos">${ic('minus')}</button><input type="range" id="pct" min="0" max="100" step="1" value="${cfg.pct}" style="--p:${cfg.pct};--t:${cfg.hasta}" aria-valuetext="${cfg.pct} %"><button data-act="pct" data-n="1" aria-label="Un 1 % más">${ic('plus')}</button></div>
    <div class="bv"><label class="pv" for="pv"><input id="pv" inputmode="numeric" enterkeyhint="done" autocomplete="off" maxlength="3" value="${cfg.pct}" aria-label="Batería al enchufar, en porcentaje">%</label><span id="pk">${gasto()}</span></div>
    <p class="bk">${ic(c.l100 > 0 ? 'fuel' : 'car')}<span id="pg">${viaje()}</span></p>
    <div class="bf"><label class="mk" for="mk"><small>El coche marca</small><input id="mk" inputmode="numeric" enterkeyhint="done" autocomplete="off" maxlength="4" value="${leida()?.k ?? ''}" placeholder="${hay()}" aria-label="Kilómetros eléctricos que marca el coche"><small>km</small></label><button data-act="viaje">¿Me llega?</button></div>
    <div class="bf">${cfg.meta ? `<small><b>${cfg.meta.km ? cfg.meta.km + ' km' : cfg.meta.pct + ' %'}</b> para ${cuando(cfg.meta.at)}</small><button data-act="${cfg.meta.km ? 'viaje' : 'meta'}">Cambiar</button><button data-act="unmeta">Quitar</button>` : '<small>Sin prisa: busco lo más barato de tu horario</small><button data-act="meta">Lo necesito a una hora</button>'}</div>
    <div class="bf"><small>${n ? `Aprendido de ${n === 1 ? 'la carga que has apuntado' : `tus ${n} cargas apuntadas`}` : 'Cuento un 12 % de pérdidas. Apunta tus cargas y lo afino'}</small><button data-act="carga" data-n="-1">Apuntar carga</button></div></div>`;
}
function setPct(v) { cfg.pct = Math.max(0, Math.min(Math.max(cfg.hasta, Luz.elegido(cfg).hasta) - 1, Math.round(v))); cfg.pctAt = Date.now(); cfg = Luz.config(cfg, bills); }
/* lo que se pagó de verdad: los kWh del cargador a los precios de las horas en que cargó */
function pagado(f, h, kwh, kw) { const c = Luz.cost(Luz.index(prices).get, at(f, h), Math.max(.25, kwh / kw), kwh); return c == null ? null : +(c * Luz.tax(cfg)).toFixed(3); }
const MESL = m => new Date(m + '-15T12:00Z').toLocaleDateString('es-ES', { month: 'long', timeZone: 'UTC' });
const chargeRow = ([x, n]) => `<li><button class="row" data-act="carga" data-n="${n}"><i>${ic('car')}</i><span class="t"><b>Del ${x.de} al ${x.a} %</b><small>${dia(x.f)}, ${x.h}${new Set(cfg.cargas.map(y => y.c)).size > 1 ? ', ' + esc(cfg.coches.find(c => c.id === x.c)?.n || 'otro coche') : ''}</small></span><span class="a"><b>${num(x.kwh)} kWh</b><small>${x.eur == null ? 'sin precio' : eur(x.eur)}</small></span></button></li>`;
const chargeList = f => cfg.cargas.map((x, n) => [x, n]).filter(([x]) => f(x)).reverse();
/* en Hoy, las últimas; el resto está en su pestaña */
function lastCharges() {
  if (!cfg.cargas.length) return `<section><h2 class="sec">Tus cargas</h2><p>Aquí verás lo que entró y lo que costó cada carga. Con la primera ya empiezo a aprender de tu coche.</p><button class="btn" data-act="carga" data-n="-1">${ic('plus')}Apuntar la primera carga</button></section>`;
  return `<section><h2 class="sec">Tus últimas cargas</h2><p>Toca una para corregirla.</p><ul>${chargeList(() => true).slice(0, 3).map(chargeRow).join('')}</ul><div style="padding-top:10px"><button class="btn" data-act="nav" data-v="cargas">Ver el resumen del mes</button></div></section>`;
}
/* ¿te va bien a esa hora? Con un no, se propone la siguiente más barata, y así hasta un sí */
function pregunta(P, car, now) {
  const n = cfg.no.length, box = (c, t, x, b) => `<div class="ask${c}"><p aria-live="polite"><b>${t}</b>${x ? `<small>${x}</small>` : ''}</p><div>${b}</div></div>`, B = (a, t, c = '') => `<button class="btn${c}" data-act="${a}">${t}</button>`;
  if (car.bloq) return box('', `Has dicho que no a ${n === 1 ? 'la única hora posible' : 'todas las horas posibles'}`, cfg.meta ? 'Puedes cambiar la hora a la que lo necesitas o volver a empezar.' : 'Vuelve a empezar para ver otra vez las propuestas.', B('deNuevo', 'Volver a empezar'));
  if (car.nofit) return '';
  const r = `${dayWord(car.start, now)} de ${hm(car.start)} a ${hm(car.end)}`;
  if (car.cita) return box(' si', `${ic('ok')}${car.start <= now ? `En marcha hasta las ${hm(car.end)}` : `Elegido: ${r}`}`, car.start <= now ? 'Cuando acabe, apunta la carga.' : 'Programa el coche para esa hora.', B('cambiar', 'Cambiar'));
  const o = n ? Luz.best(P.ix, car.a, now, { ...cfg, no: [] }) : null, d = o && !o.nofit ? car.cost - o.cost : 0;
  return box('', `¿Te va bien ${r}?`, n ? `${d >= .01 ? `${eur(d)} más que la mejor hora` : 'Cuesta lo mismo que la mejor hora'}. <button class="lk" data-act="deNuevo">Volver a la primera</button>` : '', B('va', 'Sí', ' pri') + B('noVa', 'No puedo'));
}
/* ¿cargo hoy o espero? */
function verdict(P, now) {
  const w = Luz.espera(P, cfg, now); if (!w) return ''; const box = (i, t, x, b = '') => `<div class="ver">${ic(i)}<p><b>${t}</b>${x}</p>${b}</div>`;
  if (w.falta) return box('wait', '¿Cargas hoy o esperas?', 'Dime cuánta batería gastas al día y te digo si compensa esperar.', '<button data-act="edit">Decírtelo</button>');
  const g = `${w.u.n ? 'Gastas' : 'Cuentas con gastar'} un ${num(w.u.v, 0)} % al día`;
  if (w.esperar) return box('wait', `Mejor espera a ${dayWord(w.i.start, now) === 'mañana' ? 'mañana' : 'el ' + dayWord(w.i.start, now)}`.replace('a el', 'al'), `${g} y llegarías con un ${w.queda} %. La misma carga te costaría unos ${eur(w.ahorro)} menos${w.i.est ? ', según los precios de las dos últimas semanas' : ''}.`);
  return box('plug', 'Carga en la próxima hora barata', w.dias < 1 ? `${g} y con un ${cfg.pct} % no aguantas otro día con margen.` : `Tienes batería para ${w.dias === 1 ? 'un día' : w.dias + ' días'} más, pero esperar apenas te ahorraría.`);
}
function viewCargas(now) {
  const C = cfg.cargas, add = `<button class="btn pri" data-act="carga" data-n="-1">${ic('plus')}Apuntar una carga</button>`, car = Luz.elegido(cfg);
  const le = cfg.lect.some(x => x.c === car.id), supuesto = cfg.cons || le && !(car.l100 > 0) ? '' : `<div class="note own"><span>He supuesto ${[le ? '' : num(car.kwh100) + ' kWh', car.l100 > 0 ? num(car.l100) + ' litros' : ''].filter(Boolean).join(' y ')} cada 100 km${car.l100 > 0 ? `${cfg.gasf ? '' : `, y la gasolina a ${eur(cfg.gaso)} el litro`}` : ''}. Pon tus datos.</span><button data-act="edit">Ajustar</button></div>`;
  if (!C.length) return `<div class="night"><div class="wrap"><h2 class="title">Apunta tu primera carga</h2><p class="lead">Con los kWh que marca el cargador sabrás lo que te cuesta cada mes, cuánto ahorras frente a la gasolina y cómo va la batería.</p><div class="acts">${add}</div></div></div><div class="wrap">${fuelSection(now)}${supuesto}${rangeSection()}</div>`;
  const ms = [...new Set(C.map(x => x.f.slice(0, 7)))], cur = ms.includes(ui.mes) ? ui.mes : ms.at(-1), i = ms.indexOf(cur), ix = Luz.index(prices), o = Luz.mes(cfg, ix, cur), y = cur.slice(0, 4) !== parts(now).d.slice(0, 4) ? ' de ' + cur.slice(0, 4) : '';
  const k = (t, b, x) => `<div><span>${t}</span><b>${b}</b><small>${x}</small></div>`, q = Luz.cuota(cfg, bills), all = ms.slice(-12).map(m => [m, Luz.mes(cfg, ix, m)]), mx = Math.max(...all.map(([, a]) => a.eur), .01);
  const tiles = (o.pag ? k('Precio medio', eur(o.eur / o.pag, 3), 'por kWh cargado') : '') + (o.km ? k('Kilómetros', 'unos ' + num(o.km, 0), 'con esa electricidad') : '') + (o.llegar != null ? k(o.llegar >= 0 ? 'Ahorro por la hora' : 'De más por la hora', eur(Math.abs(o.llegar)), 'frente a enchufar al llegar a casa') : '') + (o.gas != null ? k(o.gas >= 0 ? 'Ahorro en gasolina' : 'De más que en gasolina', eur(Math.abs(o.gas)), 'por los mismos kilómetros') : '');
  const L = chargeList(x => x.f.startsWith(cur));
  return `<div class="night"><div class="wrap"><div class="mnav"><button class="ib" data-act="mes" data-v="${ms[i - 1] || ''}" ${i ? '' : 'disabled'} aria-label="Mes anterior">${ic('left')}</button><b>${MESL(cur)}${y}</b><button class="ib" data-act="mes" data-v="${ms[i + 1] || ''}" ${i < ms.length - 1 ? '' : 'disabled'} aria-label="Mes siguiente">${ic('right')}</button></div>
  <h2 class="title">${o.pag ? `${eur(o.eur)} por ${num(o.kwh)} kWh` : `${num(o.kwh)} kWh cargados`}</h2><p class="lead">${o.n === 1 ? '1 carga' : o.n + ' cargas'}${o.pag < o.kwh - .01 ? '. Falta el precio de alguna, porque no tengo los de ese día' : ''}.</p><div class="kp">${tiles}</div><div class="acts">${add}</div></div></div>
  <div class="wrap">${supuesto}<div class="two"><section><h2 class="sec">Cargas de ${MESL(cur)}</h2><p>Toca una para corregirla.</p><ul>${L.slice(0, 5).map(chargeRow).join('')}</ul>${L.length > 5 ? `<details id="cargas"><summary>Ver las otras ${L.length - 5}</summary><ul>${L.slice(5).map(chargeRow).join('')}</ul></details>` : ''}</section>
  ${fuelSection(now)}</div><div class="two">${all.length > 1 ? `<section><h2 class="sec">Mes a mes</h2><p>Lo que te ha costado cargar el coche.</p><ul class="bars">${all.map(([m, a]) => `<li><span>${MES[+m.slice(5) - 1]} ${m.slice(2, 4)}</span><u style="width:${a.eur / mx * 100}%"></u><b>${eur(a.eur)}<small>${num(a.kwh, 0)} kWh</small></b></li>`).join('')}</ul></section>` : ''}
  <section><h2 class="sec">Parte de tu factura</h2><p>${q ? `En la factura del ${dia(q.b.inicio)} al ${dia(q.b.fin)}, el coche fue el <b>${num(q.p, 0)} %</b> del consumo: ${num(q.kwh)} de ${kwh(q.b.consumo)}, contando las cargas que apuntaste.` : 'Te lo diré cuando añadas una factura de un periodo en el que ya apuntabas las cargas.'}</p>${q ? `<div class="part"><i style="width:${q.p}%"></i></div>` : ''}</section></div><div class="two">${rangeSection()}${healthSection()}</div></div>`;
}
/* lo que cuestan 100 km con cada una, con lo que se ha pagado de verdad o, si no, con la próxima carga */
function fuelSection(now) {
  const c = Luz.elegido(cfg); if (!(c.l100 > 0)) return '';
  const k100 = Luz.consumo(cfg, c), P = cfg.cargas.filter(x => x.c === c.id && x.eur != null).slice(-10), i = Luz.plan(prices, cfg, now).items[0], ok = i && !i.nofit; if (!P.length && !ok) return '';
  const e = P.length ? sum(P, x => x.eur) / sum(P, x => c.neta * (x.a - x.de) / 100) * k100 : i.cost / (c.neta * (cfg.hasta - cfg.pct) / 100) * k100, g = c.l100 * cfg.gaso, m = Math.max(e, g), t = Luz.tope(cfg);
  return `<section><h2 class="sec">Luz o gasolina</h2><p>${e < g ? `Cada 100 km eléctricos te ahorran ${eur(g - e)}.` : `Ahora mismo la gasolina sale ${eur(e - g)} más barata cada 100 km.`} La luz deja de compensar si el kWh pasa de ${eur(t, 3)}.</p><ul class="bars"><li><span>Con luz</span><u style="width:${e / m * 100}%;background:var(--s3)"></u><b>${eur(e)}<small>cada 100 km</small></b></li><li><span>Gasolina</span><u style="width:${g / m * 100}%;background:var(--s2)"></u><b>${eur(g)}<small>cada 100 km</small></b></li></ul><p class="fine">${P.length ? `Con lo que pagaste en ${P.length === 1 ? 'tu última carga' : `tus ${P.length} últimas cargas`}` : 'Con el precio de la próxima carga'}, ${num(k100)} kWh y ${num(c.l100)} litros cada 100 km, y la gasolina a ${eur(cfg.gaso, 3)}${cfg.gasf ? ` (${esc(cfg.gasf.n)}, ${dia(cfg.gasf.f)})` : ''}.</p><button class="btn" data-act="gas">${ic('fuel')}${cfg.gasf ? 'Cambiar de gasolinera' : 'Poner la gasolina al día'}</button></section>`;
}
/* cuántos km hace con la batería llena, según lo que marca el coche */
function rangeSection() {
  const r = Luz.rango(cfg), T = '<section id="auto"><h2 class="sec">Autonomía</h2>', n = x => num(x, 0), ML = m => MESL(m) + (r.M[0].m.slice(0, 4) !== r.M.at(-1).m.slice(0, 4) ? ' de ' + m.slice(0, 4) : '');
  if (!r.n) return `${T}<p>Cuento con unos ${n(r.lleno)} km con la batería llena, por el consumo de la ficha. En Hoy, escribe los kilómetros eléctricos que marca el coche y usaré los tuyos.</p><button class="btn" data-act="nav" data-v="reloj">Ir a Hoy</button></section>`;
  const x = r.anyo != null && Math.abs(r.anyo) >= 3 ? `${n(Math.abs(r.anyo))} % ${r.anyo < 0 ? 'menos' : 'más'} que hace un año por estas fechas.${r.anyo <= -10 ? ' Si no has cambiado de ruta ni de ruedas, puede ser desgaste de la batería.' : ''}` : r.anyo != null ? 'Igual que hace un año por estas fechas.' : r.peor ? `En ${ML(r.peor.m)} hacías ${n(r.peor.v)} km y en ${ML(r.mejor.m)}, ${n(r.mejor.v)}. ${[11, 12, 1, 2, 3].includes(+r.peor.m.slice(5)) ? 'Con frío es normal que baje.' : ''}` : r.n < 4 ? 'Con más lecturas será más fiable.' : '';
  const t0 = at(r.L[0].f, r.L[0].h), t1 = at(r.L.at(-1).f, r.L.at(-1).h), vs = r.L.map(y => y.v), st = Math.max(...vs) - Math.min(...vs) > 60 ? 50 : 20, lo = Math.floor((Math.min(...vs) - 4) / st) * st, hi = Math.ceil((Math.max(...vs) + 4) / st) * st, W = 340, Y = v => 150 - (v - lo) / (hi - lo) * 138, X = t => 40 + (t - t0) / (t1 - t0) * (W - 50);
  let g = ''; for (let v = lo; v <= hi; v += st) g += `<path d="M34 ${Y(v)}H${W}" stroke="var(--ln)"/><text x="0" y="${Y(v) + 4}">${v}</text>`;
  const med = r.M.map(y => { const a = r.L.filter(z => z.f.startsWith(y.m)).map(z => at(z.f, z.h)); return [X(mean(a)), Y(y.v)]; });
  const chart = r.n > 1 && t1 - t0 > 20 * H ? `<div class="panel narrow"><svg class="g" viewBox="0 0 ${W} 156" role="img" aria-label="Kilómetros con la batería llena en cada lectura. Ahora, unos ${n(r.lleno)}">${g}${r.L.map((y, i) => `<circle cx="${X(at(y.f, y.h)).toFixed(1)}" cy="${Y(y.v).toFixed(1)}" r="${i === r.n - 1 ? 5.5 : 4.5}" fill="var(--s3)" ${med.length > 1 && i < r.n - 1 ? 'fill-opacity=".45"' : ''} stroke="var(--paper)" stroke-width="1.500"><title>${dia(y.f, 1)}: ${n(y.v)} km</title></circle>`).join('')}${med.length > 1 ? `<path d="M${med.map(p => p.map(q => q.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="var(--s3)" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round"/>` : ''}</svg><div class="ends"><span>${dia(r.L[0].f, 1)}</span><span>${dia(r.L.at(-1).f, 1)}</span></div><p class="fine">Cada punto es una lectura, pasada a batería llena.${med.length > 1 ? ' La línea une el valor central de cada mes.' : ''}</p></div>` : '';
  const S = cfg.lect.map((y, i) => [y, i]).filter(([y]) => y.c === cfg.coche).reverse().slice(0, 30);
  return `${T}<p>Con la batería llena haces <b>unos ${n(r.lleno)} km</b>, ${num(r.kwh100)} kWh cada 100 km. ${x}</p>${chart}<details id="lect"><summary>${r.n === 1 ? 'Ver tu lectura' : `Ver tus ${S.length < r.n ? 'últimas ' + S.length : r.n} lecturas`}</summary><ul>${S.map(([y, i]) => `<li><div class="row"><span class="t"><b>${y.k} km con un ${y.p} %</b><small>${dia(y.f, 1)}, ${y.h}. Llena, unos ${n(y.k / y.p * 100)} km</small></span><button class="ib" data-act="unlect" data-n="${i}" aria-label="Borrar la lectura del ${dia(y.f)}">${ic('x')}</button></div></li>`).join('')}</ul></details></section>`;
}
function healthSection() {
  const h = Luz.salud(cfg), T = '<section><h2 class="sec">Salud de la batería</h2>';
  if (!h.tipo) return `${T}<p>Comparo los kWh que entran ahora con los de tus primeras cargas. Necesito al menos 10 cargas de 15 puntos o más, repartidas en dos meses${h.n ? `. Llevas ${h.n}${h.dias ? ` y faltan ${h.dias} días` : ''}` : ''}.</p><div class="part"><i style="width:${Math.min(h.n / 10, 1 - h.dias / 60) * 100}%"></i></div></section>`;
  const p = num(Math.abs(h.p), 0), X = { bien: ['Todo normal', 'Entra la misma energía que al principio.'], baja: [`Entra un ${p} % menos de energía`, 'Para la misma subida de porcentaje entran menos kWh que al principio. Puede ser desgaste de la batería. Si sigue así varios meses, pide que la midan en el taller.'], sube: [`El cargador marca un ${p} % más`, 'Para la misma subida de porcentaje gastas más kWh que al principio. Suele ser el frío. Si pasa también con buen tiempo, revisa el cargador y el enchufe.'] }[h.tipo];
  const v = h.L.map(x => x.v), lo = Math.min(85, ...v) - 2, hi = Math.max(115, ...v) + 2, W = 340, Y = a => 142 - (a - lo) / (hi - lo) * 134, t0 = at(h.L[0].f), t1 = at(h.L.at(-1).f);
  return `${T}<p><b>${X[0]}.</b> ${X[1]}</p><div class="panel narrow"><svg class="g" viewBox="0 0 ${W} 150" role="img" aria-label="Energía de cada carga frente a lo normal: ${esc(X[0])}"><path d="M0 ${Y(100)}H${W}" stroke="var(--mu)" stroke-dasharray="4 5"/>${h.L.map(x => `<circle cx="${(8 + (at(x.f) - t0) / (t1 - t0) * (W - 16)).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="5" fill="var(--s3)" stroke="var(--paper)" stroke-width="2"><title>${dia(x.f, 1)}: ${num(x.v, 0)} % de lo normal</title></circle>`).join('')}</svg><div class="ends"><span>${dia(h.L[0].f)}</span><span>${dia(h.L.at(-1).f)}</span></div><p class="fine">Cada punto es una carga. La línea es lo normal para el porcentaje con el que empezó.</p></div></section>`;
}
function viewReloj(now) {
  const P = Luz.plan(prices, cfg, now), k = uk(), today = parts(now).d, tom = addDays(today, 1), hasTom = !!prices[tom];
  if (!P.ix.days.length) return `<div class="night"><div class="wrap"><h2 class="title">Aún no hay precios</h2><p class="lead">${esc(status || 'Los estoy pidiendo a Red Eléctrica.')}</p></div></div>`;
  if (ui.day === 'man' && !hasTom) ui.day = '24';
  const S = slots(P, now); if (!S.L.some(x => x.t === ui.sel)) ui.sel = null;
  const car = P.items.find(i => i.a.id === 'coche'), sel = S.L.find(x => x.t === ui.sel), cur = P.ix.get(now), known = S.L.filter(x => x.p != null);
  let mid, head;
  if (sel) mid = `<span>${dayWord(sel.t, now)}, ${hm(sel.t)} a ${hm(sel.t + H)}</span><b>${sel.p == null ? '–' : num(sel.p * k * 100, 1)}</b><em>${sel.p == null ? 'sin publicar' : 'céntimos el kWh'}</em>`;
  else if (car && !car.nofit) mid = `<span>${car.cita && car.start <= now ? 'Cargando desde' : `Enchufa ${dayWord(car.start, now)}`}</span><b>${hm(car.start)}</b><em>hasta ${hm(car.end)}</em>`;
  else if (car?.llega != null) mid = `<span>Enchufa</span><b>ya</b><em>cada minuto cuenta</em>`;
  else mid = `<span>Ahora</span><b>${cur == null ? '–' : num(cur * k * 100, 1)}</b><em>céntimos el kWh</em>`;
  if (!car) head = 'Así viene la luz hora a hora';
  else if (car.sobra && cfg.meta?.km) head = `Te llega para hacer ${cfg.meta.km} km`;
  else if (car.sobra) head = `Ya tienes el ${cfg.hasta}\u00a0% que necesitas`;
  else if (car.llega != null) head = `Para ${cuando(cfg.meta.at, now)} solo llegas al ${car.llega}\u00a0%`;
  else if (car.bloq) head = 'No queda ningún otro hueco';
  else if (car.nofit) head = `Cargar ${num(car.a.kwh)} kWh necesita ${num(car.h, 2)} horas y no cabe en tu horario`;
  else head = car.est ? `Carga prevista: ${dayWord(car.start, now)} de ${hm(car.start)} a ${hm(car.end)}` : `Cargar del ${cfg.pct} al ${cfg.hasta}\u00a0% te cuesta ${eur(car.cost)}`;
  const seg = [['24', 'Próximas 24 h'], ['hoy', 'Hoy'], ['man', 'Mañana']].map(([v, t]) => `<button data-act="day" data-v="${v}" aria-pressed="${ui.day === v}" ${(v === 'man' && !hasTom) || (v === 'hoy' && !prices[today]) ? 'disabled' : ''}>${t}</button>`).join('');
  const vs = known.map(x => x.p * k), lo = known.length && known.reduce((a, b) => b.p < a.p ? b : a), hi = known.length && known.reduce((a, b) => b.p > a.p ? b : a);
  const old = P.ix.end <= now, late = !old && !hasTom && parts(now).h * 60 + parts(now).m > 21 * 60;
  const note = old ? `Los últimos precios son del ${dia(P.ix.days.at(-1))}. ${busy ? 'Estoy pidiendo los nuevos.' : 'No consigo traer los nuevos.'}` : late ? 'Red Eléctrica aún no ha dado los precios de mañana. Los pido cada pocos minutos.' : car?.est ? 'Es una estimación con las dos últimas semanas. Se confirma hacia las 20:30, cuando salen los precios de mañana.' : status;
  const setup = !cfg.listo ? `<div class="note"><span>He supuesto un cargador de ${num(cfg.aparatos[0].kw)} kW y que el coche está en casa de ${esc(cfg.aparatos[0].from)} a ${esc(cfg.aparatos[0].to)}${cfg.aparatos[0].finde ? ', y los fines de semana y festivos todo el día' : ''}.</span><button data-act="edit" data-id="coche">Ajustar</button></div>` : '';
  const ideas = Luz.ideas(prices, cfg, now, P);
  return `<div class="night"><div class="wrap face">
    <div class="dial${sel ? ' pick' : ''}">${dialSVG(S, P, now)}<div class="mid" aria-live="polite">${mid}</div></div>
    <div class="seg">${seg}</div>
    <div class="side"><h2>${head}</h2>${car ? pregunta(P, car, now) : ''}
      ${note ? `<p class="note">${esc(note)}</p>` : ''}
      ${car ? battery() + verdict(P, now) : ''}
      ${unit('unit')}
      <div class="trio"><div><span>Ahora</span><b>${cur == null ? '–' : eur(cur * k, ud())}</b></div>${lo ? `<div><span>Mínimo, ${parts(lo.t).h} h</span><b>${eur(lo.p * k, ud())}</b></div><div><span>Máximo, ${parts(hi.t).h} h</span><b>${eur(hi.p * k, ud())}</b></div>` : ''}</div>${ui.raw ? '<p class="hint">Precio del kWh sin impuestos ni bono social. El coste de cargar el coche es siempre lo que pagas tú.</p>' : ''}${setup}</div>
    <div class="key"><span><i style="background:var(--low)"></i>Barata</span><span><i style="background:var(--mid)"></i>Media</span><span><i style="background:var(--high)"></i>Cara</span><span><i style="background:var(--nk);height:5px;width:16px"></i>Carga del coche</span></div>
  </div></div>
  <div class="wrap">${copyNote(now)}<div class="two">${lastCharges()}
  <section><h2 class="sec">Lo que yo haría</h2><p>Propuestas para cargar más barato con los precios publicados.</p><div>${ideas.map(idea).join('') || '<p class="mu">Hoy no hay nada que destacar.</p>'}</div></section></div>
  <details id="horas" ${ui.table ? 'open' : ''}><summary>Ver todas las horas en una lista</summary><ul class="hrs">${S.L.map(x => `<li><i style="background:var(--${x.c || 'ln'})"></i>${hm(x.t)}<b>${x.p == null ? 'sin publicar' : eur(x.p * k, ud())}</b></li>`).join('')}</ul></details>
  <p class="fine">${ui.raw ? 'El coste de la carga parte del' : 'El precio de cada hora es el'} PVPC de Red Eléctrica con impuesto eléctrico (${num(cfg.iee, 2)} %) e IVA (${num(cfg.iva)} %)${cfg.bono ? ` y tu bono social del ${num(cfg.bonoHoy)} %${cfg.ef < cfg.bonoHoy - .05 ? `, que se queda en un ${num(cfg.ef)} % de media porque pasas del límite de kWh` : ''}` : ''}. No incluye la potencia ni el alquiler del contador.</p></div>`;
}

/* ---------- facturas: cuentas ---------- */
const days = b => (Date.parse(b.fin) - Date.parse(b.inicio)) / 864e5, sum = (a, f) => a.reduce((s, x) => s + f(x), 0), ppk = a => sum(a, b => b.importe) / sum(a, b => b.consumo);
const pl = n => n === 1 ? '1 factura' : n + ' facturas';
/* precio por kWh: lo que se paga (impuestos y bono) o el publicado, que es el que enseñan otras apps */
const uk = () => ui.raw ? 1 : Luz.tax(cfg), ud = () => ui.raw ? 5 : 3;
const unit = c => `<div class="seg ${c}" role="group" aria-label="Qué precio enseñar"><button data-act="raw" data-v="0" aria-pressed="${!ui.raw}">Lo que pago</button><button data-act="raw" data-v="1" aria-pressed="${!!ui.raw}">Sin impuestos</button></div>`;
const lastBill = () => bills.at(-1);
function yearAgo(b) { const m = Date.parse(addDays(b.inicio, -365)) + days(b) * 432e5; return bills.find(x => days(x) > 20 && Date.parse(x.inicio) <= m && Date.parse(x.fin) > m); }
function switchSave() {
  /* compara la comercializadora actual con la anterior */
  const now = lastBill()?.proveedor; let i = bills.length; while (i && bills[i - 1].proveedor === now) i--; if (!i) return null;
  const R = bills.slice(i), from = R[0].inicio, was = bills[i - 1].proveedor, O = bills.slice(0, i).filter(b => b.proveedor === was && b.inicio >= addDays(from, -370)); if (sum(R, days) < 60) return null;
  /* mínimos cuadrados: importe = fijo·días + energía·kWh en las facturas anteriores */
  const dd = sum(O, x => days(x) ** 2), kk = sum(O, x => x.consumo ** 2), dk = sum(O, x => days(x) * x.consumo), yd = sum(O, x => days(x) * x.importe), yk = sum(O, x => x.consumo * x.importe), det = dd * kk - dk * dk;
  if (O.length < 6 || !(det > 0)) return null;
  const fijo = (yd * kk - yk * dk) / det, ener = (yk * dd - yd * dk) / det; if (!(fijo > 0 && ener > 0)) return null;
  const had = fijo * sum(R, days) + ener * sum(R, x => x.consumo), paid = sum(R, x => x.importe);
  return { now: prov(now)[0], was: prov(was)[0], fijo, ener, had, paid, eur: had - paid, kwh: sum(R, x => x.consumo) };
}
const idea = i => `<div class="idea"><i class="${/up|ban/.test(i.ic) ? 'w' : ''}">${ic(i.ic)}</i><p><b>${esc(i.t)}</b>${esc(i.x)}</p></div>`;
function billIdeas() {
  const out = [], b = lastBill(); if (!b) return out; const p = yearAgo(b);
  if (p) { const d = (ppk([b]) / ppk([p]) - 1) * 100, c = (b.consumo / days(b)) / (p.consumo / days(p)) * 100 - 100; out.push({ ic: d < 0 ? 'down' : 'up', t: `Pagas el kWh un ${Math.abs(Math.round(d))} % más ${d < 0 ? 'barato' : 'caro'} que hace un año`, x: `Última factura: ${eur(b.importe)} por ${kwh(b.consumo)}. Gastas un ${Math.abs(Math.round(c))} % ${c < 0 ? 'menos' : 'más'} de energía al día que en el mismo periodo del año anterior.` }); }
  const u = Luz.anual(bills), today = parts(Date.now()).d;
  if (cfg.bono && u > cfg.limite) out.push({ ic: 'coin', t: 'Te pasas del límite del bono social', x: `En los últimos 12 meses has gastado ${kwh(u)} y el bono cubre ${kwh(cfg.limite)}. Los ${kwh(u - cfg.limite)} de más se pagan sin descuento.` });
  if (cfg.bono === 42.5 && cfg.bonoHasta && today <= cfg.bonoHasta) out.push({ ic: 'up', t: `Tu 42,5 % de bono acaba el ${dia(cfg.bonoHasta)}`, x: 'Si no lo prorrogan otra vez, vuelve al 35 %. Ese día lo cambio yo en los cálculos. Si hay prórroga, corrígelo en Ajustes.' });
  return out;
}

/* ---------- precios ---------- */
function viewPrecios(now) {
  const D = Object.keys(prices).sort(); if (!D.length) return viewReloj(now);
  const k = uk(), L = D.slice(-30), prof = Array.from({ length: 24 }, (_, h) => mean(L.map(d => prices[d][Math.min(h, prices[d].length - 1)]))), pmin = prof.indexOf(Math.min(...prof)), pmax = prof.indexOf(Math.max(...prof));
  const avg = mean(L.map(d => mean(prices[d]))), months = {}; for (const d of D) (months[d.slice(0, 7)] ??= []).push(mean(prices[d]));
  const M = Object.entries(months).filter(([, a]) => a.length > 4).slice(-13).map(([m, a]) => [m, mean(a) * k, a.length]), mx = Math.max(...M.map(m => m[1]));
  const best3 = [...prof.keys()].sort((a, b) => prof[a] - prof[b]).slice(0, 3).sort((a, b) => a - b), gap = (1 - prof[pmin] / prof[pmax]) * 100;
  const cc = cfg.aparatos[0], h = cc && Luz.dur(cc);
  let car = ''; if (cc && L.length > 13) { let b = 0, w = 0, n = 0; for (const d of L) { const ix = { get: t => prices[d][Math.floor((t - at(d)) / H)] ?? null }; let lo = 1e9, s0 = at(d); for (let i = 0; i + h <= 24; i++) { const c = Luz.cost(ix.get, s0 + i * H, h, cc.kwh); if (c != null) lo = Math.min(lo, c); } const e = Luz.cost(ix.get, at(d, '19:00'), Math.min(h, 4), cc.kwh); if (e != null && lo < 1e9) { b += lo; w += e; n++; } } if (n) car = `<div><span>Cargar bien el coche</span><b>${eur((w - b) / n * Luz.tax(cfg))}</b><small>de ahorro medio por carga frente a enchufarlo a las 19 h</small></div>`; }
  return `<div class="night"><div class="wrap"><h2 class="title">La hora más barata suele ser a la${pmin === 1 ? '' : 's'} ${pmin}</h2><p class="lead">Media de los últimos ${L.length} días. A las ${pmax} la luz cuesta ${gap >= 50 ? num(prof[pmax] / prof[pmin]) + ' veces más' : 'un ' + Math.round((prof[pmax] / prof[pmin] - 1) * 100) + ' % más'}.</p>
  ${unit('unit')}<div class="kp"><div><span>Precio medio</span><b>${eur(avg * k, ud())}</b><small>por kWh, ${L.length} días</small></div><div><span>Horas más baratas</span><b>${best3.map(x => x + ' h').join(', ')}</b><small>de media</small></div>${car}</div></div></div>
  <div class="wrap"><section><h2 class="sec">Los últimos ${L.length} días, hora a hora</h2><p>Cada fila es un día y cada columna una hora. Verde es barata y rojo es cara. Toca una hora para ver su precio.</p><div class="panel"><svg class="g" id="heat" role="img" aria-label="Mapa de precios por día y hora"></svg><div class="ramp"><span>Barata, <span id="r0"></span></span><i></i><span>Cara, <span id="r1"></span></span></div></div></section>
  <div class="two"><section><h2 class="sec">Un día medio</h2><p>Precio de cada hora, ${ui.raw ? 'sin impuestos' : 'con impuestos'}.</p><svg class="g" id="prof" role="img" aria-label="Precio medio por hora"></svg></section>
  <section><h2 class="sec">Mes a mes</h2><p>Precio medio del PVPC, ${ui.raw ? 'sin impuestos' : 'con los impuestos de hoy'}.</p><ul class="bars">${M.map(([m, v, n]) => `<li><span>${MES[+m.slice(5) - 1]} ${m.slice(2, 4)}</span><u style="width:${Math.max(1, v / mx * 100)}%;background:var(--ac)"></u><b>${eur(v, 3)}</b></li>`).join('')}</ul></section></div>
  <section><h2 class="sec">¿Te ofrecen una tarifa fija?</h2><p>Escribe el precio del kWh sin impuestos, tal como viene en la oferta, y lo comparo con el PVPC de los días guardados.</p><div class="panel cmp"><label class="fd" for="fija" style="max-width:260px">Precio de la oferta, €/kWh<input id="fija" inputmode="decimal" placeholder="0,119" value="${esc(ui.fixed)}" autocomplete="off"></label><output id="fout" for="fija"></output></div></section></div>`;
}
function fixedOut() {
  const o = $('#fout'); if (!o) return; const v = parseFloat(String(ui.fixed).replace(',', '.')), D = Object.keys(prices).sort().slice(-365);
  const q = 1 - cfg.ef / 100, bo = cfg.bono ? ' Ya cuento tu bono social en el PVPC. Con una tarifa fija lo perderías, también en la potencia.' : ' Si tienes bono social, ponlo en Ajustes: con una tarifa fija lo perderías.', flat = q * mean(D.map(d => mean(prices[d]))), low = q * mean(D.map(d => mean([...prices[d]].sort((a, b) => a - b).slice(0, 8)))), mix = flat * .5 + low * .5, y = Luz.anual(bills);
  if (!(v > 0 && v < 2)) { o.innerHTML = `Te interesaría solo por debajo de ${eur(mix, 3)}<small>Es lo que pagas en el PVPC si la mitad de tu consumo cae en las 8 horas más baratas. Sin mover nada, el listón sería ${eur(flat, 3)}. ${bo} Datos de ${D.length} días.</small>`; return; }
  const d = v - mix, e = y ? Math.abs(d) * y * Luz.taxes(cfg) : null;
  o.innerHTML = `${d > 0 ? 'Sigue en el PVPC' : 'La oferta sale mejor en energía'}${e ? `: unos ${eur(e, 0)} al año de diferencia` : ''}<small>Tu PVPC saldría a ${eur(mix, 3)} con la mitad del consumo en las 8 horas más baratas, y a ${eur(flat, 3)} sin mover nada. Mira también el precio de la potencia y los servicios añadidos de la oferta.${bo} Datos de ${D.length} días.</small>`;
}

/* ---------- facturas ---------- */
const METR = { importe: ['Euros', v => eur(v, 0)], consumo: ['kWh', v => kwh(v)], precio: ['€/kWh', v => eur(v, 3)] };
function viewFacturas() {
  if (!bills.length) return `<div class="night"><div class="wrap"><h2 class="title">Añade tus facturas de la luz</h2><p class="lead">Con cinco datos de cada una verás cuánto te cuesta el kWh, cómo cambia cada año y si acertaste al cambiar de comercializadora.</p><div class="acts"><button class="btn pri" data-act="bill" data-n="-1">${ic('plus')}Añadir una factura</button><button class="btn" data-act="import">${ic('up2')}Importar una copia</button></div><p class="lead">Se guardan solo en este dispositivo.</p></div></div>`;
  const b = lastBill(), sw = switchSave(), Y = {}; for (const x of bills) (Y[x.fin.slice(0, 4)] ??= []).push(x);
  const val = a => ui.metric === 'precio' ? ppk(a) : sum(a, x => x[ui.metric]), ys = Object.entries(Y), mx = Math.max(...ys.map(([, a]) => val(a)));
  const last12 = bills.filter(x => x.fin > addDays(b.fin, -365)), G = {}; for (const x of bills) (G[x.proveedor] ??= []).push(x);
  const gs = Object.entries(G), gm = Math.max(...gs.map(([, a]) => ppk(a)));
  const head = sw ? sw.eur > 0 ? `${esc(sw.now)} te ha ahorrado unos ${eur(sw.eur, 0)}` : `${esc(sw.now)} te cuesta unos ${eur(-sw.eur, 0)} más` : `Tienes ${pl(bills.length)} de luz`;
  return `<div class="night"><div class="wrap"><h2 class="title">${head}</h2>${sw ? `<p class="lead">Es una estimación. Desde el cambio has pagado ${eur(sw.paid, 0)} por ${kwh(sw.kwh)}. Con lo que cobraba ${esc(sw.was)} en tu último año (unos ${eur(sw.fijo)} al día más ${eur(sw.ener, 3)} por kWh, deducido de sus facturas) habrían sido ${eur(sw.had, 0)}.${cfg.bono ? ' La diferencia incluye tu bono social.' : ''}</p>` : ''}
  <div class="kp"><div><span>Última factura</span><b>${eur(b.importe)}</b><small>${dia(b.inicio)} a ${dia(b.fin, 1)}</small></div><div><span>Consumo</span><b>${kwh(b.consumo)}</b><small>a ${eur(ppk([b]), 3)} el kWh, todo incluido</small></div><div><span>Últimos 12 meses</span><b>${eur(sum(last12, x => x.importe), 0)}</b><small>${kwh(sum(last12, x => x.consumo))}</small></div><div><span>Desde ${b && bills[0].inicio.slice(0, 4)}</span><b>${eur(sum(bills, x => x.importe), 0)}</b><small>${pl(bills.length)}</small></div></div><div class="acts"><button class="btn" data-act="bill" data-n="-1">${ic('plus')}Añadir factura</button></div></div></div>
  <div class="wrap"><section><h2 class="sec">Lo que te ha costado cada kWh</h2><p>Importe total de la factura entre el consumo. Dejo fuera las facturas de menos de 15 días, porque el fijo las distorsiona.</p><div class="panel"><div class="leg">${gs.map(([p]) => `<span><i style="background:${prov(p)[1]}"></i>${esc(prov(p)[0])}</span>`).join('')}</div><svg class="g" id="hist" role="img" aria-label="Precio por kWh de cada factura"></svg></div></section>
  <div class="two"><section><h2 class="sec">Año a año</h2><p>${ys[0][0]} empieza en ${MES[+bills[0].inicio.slice(5, 7) - 1]} y ${ys.at(-1)[0]} llega hasta el ${dia(b.fin)}.</p><div class="seg lite">${Object.entries(METR).map(([m, [t]]) => `<button data-act="metric" data-v="${m}" aria-pressed="${ui.metric === m}">${t}</button>`).join('')}</div><ul class="bars" style="padding-top:12px">${ys.map(([y, a]) => `<li><span>${esc(y)}</span><u style="width:${val(a) / mx * 100}%"></u><b>${METR[ui.metric][1](val(a))}</b></li>`).join('')}</ul></section>
  <section><h2 class="sec">Con cada comercializadora</h2><p>Precio medio por kWh, todo incluido.</p><ul class="bars w">${gs.map(([p, a]) => `<li><span>${esc(prov(p)[0])}<small>${num(sum(a, days) / 30.4, 0)} meses</small></span><u style="width:${ppk(a) / gm * 100}%;background:${prov(p)[1]}"></u><b>${eur(ppk(a), 3)}<small>${eur(sum(a, x => x.importe) / sum(a, days) * 30.4, 0)} al mes</small></b></li>`).join('')}</ul></section></div>
  ${(l => l.length ? `<section><h2 class="sec">Qué dicen tus facturas</h2><div>${l.map(idea).join('')}</div></section>` : '')(billIdeas())}
  <details id="todas"><summary>Ver ${bills.length === 1 ? 'la factura' : `las ${bills.length} facturas`}</summary><p class="fine">Toca una factura para corregirla.</p><div class="scroll"><table><thead><tr><th>Periodo</th><th>Importe</th><th>kWh</th><th>€/kWh</th></tr></thead><tbody>${bills.map((x, n) => [x, n]).reverse().map(([x, n]) => `<tr><td><button class="tb" data-act="bill" data-n="${n}"><i style="background:${prov(x.proveedor)[1]}" title="${esc(prov(x.proveedor)[0])}"></i>${dia(x.inicio)} – ${dia(x.fin)} ${x.fin.slice(2, 4)}</button></td><td>${eur(x.importe)}</td><td>${num(x.consumo, 0)}</td><td>${num(ppk([x]), 3)}</td></tr>`).join('')}</tbody></table></div></details></div>`;
}

/* ---------- gráficas ---------- */
const tipAt = (e, t) => { const d = $('#tip'); d.textContent = t; d.hidden = false; const w = d.offsetWidth, h = d.offsetHeight; d.style.left = Math.max(8, Math.min(innerWidth - w - 8, e.clientX - w / 2)) + 'px'; d.style.top = (e.clientY - h - 16 < 8 ? e.clientY + 18 : e.clientY - h - 16) + 'px'; };
const hideTip = () => { $('#tip').hidden = true; };
function hover(el, f) { el.onpointermove = el.onpointerdown = e => { const r = el.getBoundingClientRect(), t = f(e.clientX - r.left, e.clientY - r.top); t ? tipAt(e, t) : hideTip(); }; el.onpointerleave = hideTip; }
/* escala de precio: verde, ámbar y rojo */
const tone = f => f < .5 ? `color-mix(in oklab,var(--hm) ${Math.round(f * 200)}%,var(--h0))` : `color-mix(in oklab,var(--h1) ${Math.round(f * 200 - 100)}%,var(--hm))`;
function draw() {
  const k = uk(), heat = $('#heat'), prof = $('#prof'), hist = $('#hist');
  if (heat) {
    const L = Object.keys(prices).sort().slice(-30).reverse(), W = heat.clientWidth, x0 = 56, cw = (W - x0) / 24, rh = 17, all = L.flatMap(d => prices[d]).sort((a, b) => a - b), lo = all[Math.floor(all.length * .02)], hi = all[Math.floor(all.length * .98)]; let o = '';
    for (let h = 0; h < 24; h += W < 500 ? 6 : 3) o += `<text x="${x0 + h * cw}" y="11">${h} h</text>`;
    L.forEach((d, r) => { const y = 20 + r * rh, wd = new Date(d + 'T12:00Z').getUTCDay(); if (r % 3 === 0) o += `<text x="0" y="${y + 13}">${dia(d)}</text>`; const n = prices[d].length; prices[d].forEach((p, h) => { const f = Math.min(1, Math.max(0, (p - lo) / (hi - lo || 1))); o += `<rect x="${(x0 + h * (W - x0) / n).toFixed(1)}" y="${y}" width="${((W - x0) / n - 1.5).toFixed(1)}" height="${rh - 1.5}" rx="2" fill="${tone(f)}"/>`; }); });
    heat.style.height = 20 + L.length * rh + 'px'; heat.innerHTML = o; $('#r0').textContent = eur(lo * k, 2); $('#r1').textContent = eur(hi * k, 2);
    hover(heat, (x, y) => { const d = L[Math.floor((y - 20) / rh)]; if (!d || x < x0) return; const i = Math.floor((x - x0) / (W - x0) * prices[d].length), p = prices[d][i]; return p == null ? null : `${dia(d)}, ${hm(at(d) + i * H)}\n${eur(p * k, ud())} el kWh`; });
  }
  if (prof) {
    const L = Object.keys(prices).sort().slice(-30), v = Array.from({ length: 24 }, (_, h) => mean(L.map(d => prices[d][Math.min(h, prices[d].length - 1)])) * k), W = prof.clientWidth, Ht = 210, m = Math.max(...v), lo = v.indexOf(Math.min(...v)), hi = v.indexOf(m), cw = W / 24; let o = `<path d="M0 ${Ht - 24}H${W}" stroke="var(--ln)"/>`;
    v.forEach((p, h) => { const bh = Math.max(2, p / m * (Ht - 52)), y = Ht - 24 - bh; o += `<rect x="${h * cw + 1}" y="${y}" width="${cw - 2}" height="${bh}" rx="${Math.min(4, cw / 3)}" fill="${tone(m > v[lo] ? (p - v[lo]) / (m - v[lo]) : 0)}"/>`; if (h % 6 === 0) o += `<text x="${h * cw}" y="${Ht - 6}">${h} h</text>`; if (h === lo || h === hi) o += `<text x="${Math.min(W - 26, Math.max(26, h * cw + cw / 2))}" y="${y - 7}" text-anchor="middle" style="fill:var(--ink);font-weight:640">${num(p, 3)}</text>`; });
    prof.style.height = Ht + 'px'; prof.innerHTML = o; hover(prof, x => { const h = Math.floor(x / cw); return v[h] == null ? null : `${h} a ${h + 1} h\n${eur(v[h], ud())} el kWh`; });
  }
  if (hist) {
    const B = bills.filter(b => days(b) >= 15); if (B.length < 2) { hist.style.height = '40px'; hist.innerHTML = '<text x="0" y="24">La gráfica empieza con dos facturas.</text>'; return fixedOut(); }
    const W = hist.clientWidth, Ht = 260, t0 = Date.parse(B[0].fin), t1 = Date.parse(B.at(-1).fin), top = .7, X = b => 38 + (Date.parse(b.fin || b) - t0) / (t1 - t0) * (W - 46), m = Math.min(top, Math.max(...B.map(b => ppk([b]))) * 1.08), Yv = p => 12 + (1 - Math.min(p, m) / m) * (Ht - 40); let o = '';
    for (let g = 0; g <= m; g += m > .4 ? .2 : .1) o += `<path d="M38 ${Yv(g)}H${W}" stroke="var(--ln)"/><text x="0" y="${Yv(g) + 4}">${num(g, 1)} €</text>`;
    for (let y = +B[0].fin.slice(0, 4) + 1; y <= +B.at(-1).fin.slice(0, 4); y++) o += `<text x="${X(y + '-01-01')}" y="${Ht - 4}" text-anchor="middle">${W < 480 ? "'" + String(y).slice(2) : y}</text>`;
    let i = 0; while (i < B.length) { let j = i; while (j + 1 < B.length && B[j + 1].proveedor === B[i].proveedor) j++; o += `<path d="M${B.slice(i, Math.min(B.length, j + 2)).map(b => X(b).toFixed(1) + ' ' + Yv(ppk([b])).toFixed(1)).join('L')}" fill="none" stroke="${prov(B[i].proveedor)[1]}" stroke-width="2" stroke-linejoin="round"/>`; i = j + 1; }
    const e = B.at(-1); o += `<circle cx="${X(e)}" cy="${Yv(ppk([e]))}" r="5" fill="${prov(e.proveedor)[1]}" stroke="var(--paper)" stroke-width="2"/><text x="${X(e)}" y="${Yv(ppk([e])) - 13}" text-anchor="end" style="fill:var(--ink);font-weight:650">${eur(ppk([e]), 3)}</text><circle id="hp" r="5" fill="var(--ink)" stroke="var(--paper)" stroke-width="2" visibility="hidden"/>`;
    hist.style.height = Ht + 'px'; hist.innerHTML = o;
    hover(hist, x => { const b = B.reduce((a, c) => Math.abs(X(c) - x) < Math.abs(X(a) - x) ? c : a), p = $('#hp'); p.setAttribute('cx', X(b)); p.setAttribute('cy', Yv(ppk([b]))); p.setAttribute('visibility', 'visible'); return `${prov(b.proveedor)[0]}, ${dia(b.inicio)} a ${dia(b.fin, 1)}\n${eur(ppk([b]), 3)} el kWh\n${eur(b.importe)}, ${kwh(b.consumo)}`; });
  }
  fixedOut();
}

/* ---------- paneles ---------- */
function sheet(title, body, onsave) {
  const el = document.createElement('dialog'); el.className = 'sheet';
  el.innerHTML = `<div class="sh"><h2>${esc(title)}</h2><button class="ib" data-close aria-label="Cerrar">${ic('x')}</button></div><form class="sb" novalidate>${body}<p class="err" role="alert"></p><button class="btn pri">Guardar</button></form>`;
  document.body.append(el); el.showModal(); const bye = () => { document.body.append($('#toast')); el.close(); el.remove(); };
  el.addEventListener('cancel', e => { e.preventDefault(); bye(); }); el.addEventListener('click', e => { if (e.target === el || e.target.closest('[data-close]')) bye(); });
  $('form', el).onsubmit = e => { e.preventDefault(); const er = onsave(id => $('#' + id, el)); if (er) $('.err', el).textContent = er; else { const ok = save(); bye(); render(); if (ok) toast('Guardado'); } };
}
const dec = s => { const t = String(s).trim(); return t === '' ? NaN : Number(t.replace(',', '.')); };
const F = (id, l, v, x = '', s = '') => `<label class="fd" for="${id}">${l}<input id="${id}" value="${esc(v)}" ${x || 'inputmode="decimal"'} autocomplete="off">${s ? `<small>${s}</small>` : ''}</label>`;
/* coche: cuál se carga, su batería y cuándo está en casa */
function carSheet() {
  const a = cfg.aparatos[0], any = a.from === a.to, L = cfg.coches.map(x => ({ ...x })); let cur = L.findIndex(x => x.id === cfg.coche);
  const opts = () => L.map((x, i) => `<option value="${i}" ${i === cur ? 'selected' : ''}>${esc(x.n || 'Coche nuevo')}</option>`).join('') + '<option value="new">Añadir otro coche…</option>';
  sheet('Coche', `<label class="fd" for="c-sel">Coche que cargas<select id="c-sel">${opts()}</select></label>
  <div class="fields">${F('c-n', 'Nombre', '', 'maxlength="30"')}${F('c-neta', 'Batería neta, kWh', '')}${F('c-kw', 'Potencia de carga, kW', '', '', 'Enchufe normal 2,3. Cargador de pared 3,7 o 7,4.')}${F('c-hasta', 'Cargar hasta, %', '', 'inputmode="numeric"')}${F('c-e100', 'kWh cada 100 km', '', '', 'Lo marca el ordenador de a bordo.')}${F('c-l100', 'Litros cada 100 km', '', '', 'Sin batería. Pon 0 si es eléctrico puro.')}</div><button type="button" class="btn" id="c-del">Quitar este coche</button>
  <div class="fields">${F('c-gaso', 'Gasolina, € el litro', num(cfg.gaso, 3), '', cfg.gasf ? `Se pone al día sola: ${esc(cfg.gasf.n)}. Si lo cambias aquí, se queda fijo.` : 'Puede ponerse al día sola desde la pestaña Cargas.')}${(u => F('c-dia', 'Batería al día, %', cfg.dia ?? '', 'inputmode="numeric" placeholder="25"', u?.n ? `Ya lo aprendo de tus cargas: ${num(u.v, 0)} %.` : 'Lo que sueles gastar entre una noche y la siguiente.'))(Luz.uso(cfg))}</div>
  <label class="tog" for="e-any"><span>Siempre en casa<small>Si no, solo busco dentro de su horario</small></span><input type="checkbox" id="e-any" ${any ? 'checked' : ''}></label>
  <div class="fields" id="e-win">${F('e-from', 'Llega a casa', any ? '16:00' : a.from, 'type="time"')}${F('e-to', 'Sale de casa', any ? '07:00' : a.to, 'type="time"')}</div><label class="tog" for="e-finde" id="e-fl"><span>En casa los días libres<small>Fines de semana y festivos nacionales, todo el día</small></span><input type="checkbox" id="e-finde" ${a.finde ? 'checked' : ''}></label>`, g => {
    keep1(); const bad = L.findIndex(x => !x.n || !(x.neta >= 1 && x.neta <= 250) || !(x.kw >= .5 && x.kw <= 22) || !(x.hasta >= 10 && x.hasta <= 100) || !(x.kwh100 >= 5 && x.kwh100 <= 60) || !(x.l100 >= 0 && x.l100 <= 30));
    if (bad >= 0) { const x = L[bad]; cur = bad; show(); return !x.n ? 'Ponle un nombre al coche.' : !(x.neta >= 1 && x.neta <= 250) ? 'Revisa la batería: va de 1 a 250 kWh.' : !(x.kw >= .5 && x.kw <= 22) ? 'Revisa la potencia: va de 0,5 a 22 kW.' : !(x.hasta >= 10 && x.hasta <= 100) ? 'El porcentaje va de 10 a 100.' : !(x.kwh100 >= 5 && x.kwh100 <= 60) ? 'El consumo eléctrico va de 5 a 60 kWh cada 100 km.' : 'El consumo de gasolina va de 0 a 30 litros cada 100 km.'; }
    const ga = dec(g('c-gaso').value), di = g('c-dia').value.trim() ? dec(g('c-dia').value) : null; if (!(ga >= .3 && ga <= 5)) return 'Revisa el precio de la gasolina.'; if (di !== null && !(di >= 1 && di <= 100)) return 'La batería que gastas al día va de 1 a 100.';
    const an = g('e-any').checked, f = g('e-from').value, t = g('e-to').value; if (!an && (!f || !t || f === t)) return 'Pon una hora de llegada y otra de salida distintas.';
    Object.assign(a, { from: an ? '00:00' : f, to: an ? '00:00' : t, finde: g('e-finde').checked }); cfg.coches = L; if (cfg.coche !== L[cur].id) cfg.cita = null; cfg.coche = L[cur].id; cfg.listo = cfg.cons = true; if (Math.abs(ga - cfg.gaso) > 5e-4) { cfg.gaso = ga; cfg.gasf = null; } cfg.dia = di; cfg = Luz.config(cfg, bills);
  });
  const v = id => $('#' + id), keep1 = () => Object.assign(L[cur], { n: v('c-n').value.trim(), neta: dec(v('c-neta').value), kw: dec(v('c-kw').value), hasta: Math.round(dec(v('c-hasta').value)), kwh100: dec(v('c-e100').value), l100: dec(v('c-l100').value) });
  const show = () => { const x = L[cur], n = y => Number.isFinite(y) ? num(y, 2) : ''; v('c-sel').innerHTML = opts(); v('c-n').value = x.n; v('c-neta').value = n(x.neta); v('c-kw').value = n(x.kw); v('c-hasta').value = n(x.hasta); v('c-e100').value = n(x.kwh100); v('c-l100').value = n(x.l100); v('c-del').hidden = L.length < 2; $('small', v('c-e100').parentNode).textContent = cfg.lect.some(y => y.c === x.id) ? `Ahora uso ${num(Luz.consumo(cfg, x))}, aprendido de tus lecturas.` : 'Lo marca el ordenador de a bordo.'; };
  v('c-sel').onchange = e => { const k = e.target.value; keep1(); if (k === 'new') { L.push({ id: 'c' + Date.now(), n: '', neta: NaN, kw: L[cur].kw, hasta: 100, kwh100: 17, l100: 0 }); cur = L.length - 1; } else cur = +k; show(); if (k === 'new') v('c-n').focus(); };
  v('c-del').onclick = () => { if (!confirm(`¿Quitar ${L[cur].n || 'este coche'}?`)) return; L.splice(cur, 1); cur = 0; show(); };
  const sync = () => { v('e-win').hidden = v('e-fl').hidden = v('e-any').checked; }; v('e-any').onchange = sync; sync(); show();
}
/* de dónde sale el precio de la gasolina */
function gasSheet() {
  const o = cfg.gasf; let L = null, turn = 0; const op = (v, t, x) => `<option value="${esc(v)}" ${v === x ? 'selected' : ''}>${esc(t)}</option>`, S = (id, l) => `<label class="fd" for="${id}">${l}<select id="${id}"></select></label>`;
  sheet('Precio de la gasolina', `<label class="fd" for="g-p">Provincia<select id="g-p">${op('', 'Sin elegir, lo pongo yo', o?.p || '')}${PROV.map((n, i) => [String(i + 1).padStart(2, '0'), n]).sort((a, b) => a[1].localeCompare(b[1], 'es')).map(([k, n]) => op(k, n, o?.p)).join('')}</select></label><div id="g-zona" hidden>${S('g-m', 'Municipio')}${S('g-e', 'Gasolinera')}</div>${F('g-v', 'Gasolina 95, € el litro', num(cfg.gaso, 3))}<p class="fine" id="g-s" role="status"></p>`, g => {
    const p = g('g-p').value, v = dec(g('g-v').value); if (p && !L) return 'Espera a que lleguen los precios o elige «Sin elegir, lo pongo yo».'; if (!(v >= .3 && v <= 5)) return 'Revisa el precio: va de 0,30 a 5 €.';
    const m = g('g-m').value, e = g('g-e').value, x = L?.find(y => y.e === e); cfg.gaso = v;
    cfg.gasf = p ? { p, m, e, n: x ? `${x.r || 'Gasolinera'}, ${x.m}` : `media de ${m || PROV[p - 1]}`, f: parts(Date.now()).d } : null; if (p) cfg.cargas.forEach(c => { c.g ||= v; }); cfg = Luz.config(cfg, bills);
  });
  const v = id => $('#' + id), say = t => { v('g-s').textContent = t; }, set = () => { const x = Luz.surtidor(L, { m: v('g-m').value, e: v('g-e').value }); if (x != null) v('g-v').value = num(x, 3); };
  const est = e => { const m = v('g-m').value; v('g-e').innerHTML = op('', m ? 'Media del municipio' : 'Media de la provincia', e) + (m ? L.filter(x => x.m === m).sort((a, b) => a.v - b.v).map(x => op(x.e, `${eur(x.v, 3)} · ${x.r || 'Gasolinera'}, ${x.d}`, e)).join('') : ''); v('g-e').disabled = !m; set(); };
  const load = async (m, e) => {
    const p = v('g-p').value, n = ++turn; L = null; v('g-zona').hidden = true; v('g-v').readOnly = !!p; if (!p) { say('Escribe el precio. No cambiará hasta que lo cambies tú.'); return; }
    say('Leyendo los precios oficiales…'); let R; try { R = await surtidores(p); } catch (x) {} if (n !== turn || !v('g-p')) return;
    if (!R) { v('g-p').value = ''; v('g-v').readOnly = false; say('No he podido leer los precios del Ministerio. Prueba más tarde o escribe el precio tú.'); return; }
    L = R; const M = [...new Set(L.map(x => x.m))].sort((a, b) => a.localeCompare(b, 'es')); v('g-m').innerHTML = op('', 'Toda la provincia', m) + M.map(x => op(x, x, m)).join(''); est(e); v('g-zona').hidden = false; say('Precio oficial del Ministerio. Se pondrá al día cada día, al abrir la app.');
  };
  v('g-p').onchange = () => load('', ''); v('g-m').onchange = () => est(''); v('g-e').onchange = set; load(o?.m || '', o?.e || '');
}
/* lo necesito a tal hora: vale hasta que llega esa hora */
function goalSheet() {
  const m = cfg.meta;
  sheet('Lo necesito a una hora', `<div class="fields">${F('m-pct', 'Batería, %', m ? m.pct : Math.max(80, Math.min(100, cfg.pct + 10)), 'inputmode="numeric"')}${F('m-h', 'A esta hora', m ? hm(m.at) : '07:00', 'type="time"')}</div><p class="fine">Busco las horas más baratas para llegar a tiempo. Vale para la próxima vez que sea esa hora y luego vuelve a tu horario de siempre.</p>`, g => {
    const p = Math.round(dec(g('m-pct').value)), h = g('m-h').value, now = Date.now(); if (!(p >= 1 && p <= 100)) return 'El porcentaje va de 1 a 100.'; if (!h) return 'Pon una hora.'; if (p <= cfg.pct) return `Ya tienes un ${cfg.pct} %. Pon un porcentaje mayor.`;
    let t = at(parts(now).d, h); if (t < now + 9e5) t = at(addDays(parts(now).d, 1), h); cfg.meta = { pct: p, at: t }; cfg.cita = null; cfg = Luz.config(cfg, bills);
  });
}
/* ¿me llega la batería? La respuesta cambia mientras se escribe; al guardar, la carga se ajusta al viaje */
function tripSheet() {
  const m = cfg.meta, a = cfg.aparatos[0];
  sheet('¿Me llega la batería?', `<div class="fields">${F('v-km', 'Kilómetros en total', m?.km ?? '', 'inputmode="numeric" placeholder="40"', 'Ida y vuelta, si no cargas fuera.')}${F('v-h', 'Salgo a las', m ? hm(m.at) : a.from === a.to ? '07:00' : a.to, 'type="time"')}</div><p class="trip" id="v-s" aria-live="polite"></p><p class="fine">Al guardar busco la hora más barata para salir con esa batería. Cuento un 10 % de margen.</p>`, g => {
    const k = Math.round(dec(g('v-km').value)), h = g('v-h').value, now = Date.now(); if (!(k >= 1 && k <= 3000)) return 'Escribe los kilómetros: de 1 a 3000.'; if (!h) return 'Pon una hora.';
    let t = at(parts(now).d, h); if (t < now + 9e5) t = at(addDays(parts(now).d, 1), h); cfg.meta = { km: k, at: t }; cfg.cita = null; cfg = Luz.config(cfg, bills);
  });
  const e = $('#v-km'), say = () => { const k = Math.round(dec(e.value)); $('#v-s').innerHTML = k >= 1 && k <= 3000 ? llega(k) + '.' : `Con un ${cfg.pct} % haces unos <b>${hay()} km</b>.`; }; e.oninput = () => { say(); $('dialog .err').textContent = ''; }; say(); e.focus();
}
/* apuntar los km que marca el coche, con el % que hay puesto */
function setKm(s) {
  const o = leida(), t = s.trim(), c = Luz.elegido(cfg), now = Date.now(); if (t === String(o?.k ?? '')) return;
  const k = Math.round(dec(t)), e = c.neta * cfg.pct / k; if (t) { if (cfg.pct < 10) { toast('Con menos de un 10 % la cuenta no es fiable. Apúntalo con más batería.'); return; } if (!(e >= 5 && e <= 60)) { toast(`Con un ${cfg.pct} % no cuadran esos kilómetros. Revisa los dos números.`); return; } }
  if (o) cfg.lect.splice(cfg.lect.indexOf(o), 1); if (t) cfg.lect.push({ f: parts(now).d, h: hm(now), c: c.id, p: cfg.pct, k });
  cfg = Luz.config(cfg, bills); save(); toast(t ? `Apuntado. Con la batería llena, unos ${num(Luz.viaje(cfg, 1).lleno, 0)} km` : 'Lectura borrada');
}
/* apuntar lo que marcó el cargador: de aquí aprende la estimación */
function chargeSheet(n) {
  const x = cfg.cargas[n], now = Date.now(), car = cfg.coches.find(c => c.id === x?.c) || Luz.elegido(cfg); let s = now;
  if (!x) { const p = cfg.pctAt && Luz.plan(prices, cfg, cfg.pctAt).items.find(i => i.a.id === 'coche' && !i.nofit); s = cfg.cita && cfg.cita.s < now ? cfg.cita.s : p && p.start < now ? p.start : now - Luz.dur(cfg.aparatos[0]) * H; }
  sheet(x ? 'Corregir carga' : 'Apuntar carga', `<p class="mu">${esc(car.n)}, batería de ${num(car.neta)} kWh</p><div class="fields">${F('g-de', 'Empezó al, %', x ? x.de : cfg.pct, 'inputmode="numeric"')}${F('g-a', 'Acabó al, %', x ? x.a : cfg.hasta, 'inputmode="numeric"')}${F('g-f', 'Día que empezó', x ? x.f : parts(s).d, 'type="date"')}${F('g-h', 'Hora a la que empezó', x ? x.h : hm(s), 'type="time"')}</div>${F('g-kwh', 'kWh que marcó el cargador', x ? num(x.kwh, 2) : '', 'inputmode="decimal" placeholder="5"', 'Con el día y la hora calculo lo que te costó.')}${x ? `<button type="button" class="btn" data-act="uncarga" data-n="${n}">Borrar esta carga</button>` : ''}`, g => {
    const de = Math.round(dec(g('g-de').value)), a = Math.round(dec(g('g-a').value)), kwh = dec(g('g-kwh').value), f = g('g-f').value, h = g('g-h').value;
    if (!(de >= 0 && de < 100)) return 'El porcentaje inicial va de 0 a 99.'; if (!(a > de && a <= 100)) return 'El porcentaje final tiene que ser mayor que el inicial.'; if (!f || !h) return 'Pon el día y la hora en que empezó.'; if (at(f, h) > Date.now()) return 'Esa hora aún no ha llegado.';
    const net = car.neta * (a - de) / 100; if (!(kwh > 0)) return 'Escribe los kWh que marcó el cargador.'; if (kwh < net * .5 || kwh > net * 2 + 2) return `Del ${de} al ${a} % caben unos ${num(net)} kWh. Revisa los kWh o los porcentajes.`;
    const y = { f, h, c: car.id, de, a, kwh, eur: pagado(f, h, kwh, car.kw) ?? (x && x.f === f && x.h === h && x.kwh === kwh ? x.eur : null) };
    /* con el precio oficial, cada carga guarda el de su día para que el ahorro de los meses pasados no cambie */
    const pg = x?.g || cfg.gasf && cfg.gaso; if (pg) y.g = pg; if (x) cfg.cargas[n] = y; else { cfg.cargas.push(y); if (cfg.cita && cfg.cita.s < now) cfg.cita = null; } cfg = Luz.config(cfg, bills);
  });
  if (!x) $('#g-kwh').focus();
}
function settingsSheet() {
  sheet('Ajustes', `<div class="fields">${F('s-iva', 'IVA, %', num(cfg.iva, 2))}${F('s-iee', 'Impuesto eléctrico, %', num(cfg.iee, 4))}${F('s-bono', 'Bono social, %', num(cfg.bonoHoy, 2), '', 'Déjalo en 0 si no lo tienes.')}${F('s-lim', 'Límite del bono, kWh al año', num(cfg.limite, 0).replace(/\D/g, ''), '', 'Familia numerosa: 4761.')}</div><p class="fine">Los precios de mañana llegan cada día hacia las 20:30, al abrir la app. Tus cargas, facturas y ajustes se guardan solo en este dispositivo. <span id="s-copia">${lastCopy()}</span></p><div class="acts"><button type="button" class="btn" data-act="export">${ic('down2')}Exportar copia</button><button type="button" class="btn" data-act="import">${ic('up2')}Importar copia</button></div>`, g => {
    const i = dec(g('s-iva').value), e = dec(g('s-iee').value), bn = dec(g('s-bono').value), lm = dec(g('s-lim').value);
    if (!(i >= 0 && i <= 40) || !(e >= 0 && e <= 20)) return 'Revisa los impuestos.'; if (!(bn >= 0 && bn <= 80)) return 'Revisa el bono social.'; if (!(lm >= 1 && lm <= 50000)) return 'Revisa el límite del bono, sin puntos.'; const hoy = parts(Date.now()).d, bh = bn === 42.5 ? (hoy <= Luz.BONO_FIN ? Luz.BONO_FIN : bn !== cfg.bonoHoy ? '' : cfg.bonoHasta) : '';
    Object.assign(cfg, { iva: i, iee: e, bono: bn, limite: lm, bonoHasta: bh }); cfg = Luz.config(cfg, bills);
  });
}

function billSheet(n) {
  const b = bills[n], l = lastBill(), names = [...new Set([...bills.map(x => prov(x.proveedor)[0]), 'Energía XXI', 'Endesa', 'Iberdrola', 'Naturgy', 'Octopus', 'Repsol', 'TotalEnergies'])];
  sheet(b ? 'Corregir factura' : 'Añadir factura', `<div class="fields">${F('b-ini', 'Desde', b?.inicio || l?.fin || '', 'type="date"')}${F('b-fin', 'Hasta', b?.fin || '', 'type="date"')}${F('b-imp', 'Importe total, €', b ? num(b.importe, 2).replace(/\./g, '') : '', 'inputmode="decimal" placeholder="75,15"', 'Con IVA, lo que te cobran.')}${F('b-kwh', 'Consumo, kWh', b ? num(b.consumo, 2).replace(/\./g, '') : '', 'inputmode="decimal" placeholder="418"')}</div>${F('b-pro', 'Comercializadora', b ? prov(b.proveedor)[0] : l ? prov(l.proveedor)[0] : '', 'list="b-list" maxlength="30"')}<datalist id="b-list">${names.map(x => `<option value="${esc(x)}">`).join('')}</datalist>${b ? `<button type="button" class="btn" data-act="unbill" data-n="${n}">Borrar esta factura</button>` : ''}`, g => {
    const name = g('b-pro').value.trim(), x = { inicio: g('b-ini').value, fin: g('b-fin').value, importe: dec(g('b-imp').value), consumo: dec(g('b-kwh').value), proveedor: name === 'Energía XXI' ? 'EnergiaXXI' : name };
    if (!isDay(x.inicio) || !isDay(x.fin) || x.fin <= x.inicio) return 'La fecha final tiene que ser posterior a la inicial.'; if (days(x) > 400) return 'El periodo pasa de un año. Revisa las fechas.';
    if (!(x.importe > 0 && x.importe < 10000)) return 'Revisa el importe.'; if (!(x.consumo > 0 && x.consumo < 50000)) return 'Revisa el consumo.'; if (!name) return 'Escribe la comercializadora.';
    if (bills.some((o, i) => i !== n && o.inicio < x.fin && x.inicio < o.fin)) return 'Ya tienes una factura que coincide con esas fechas.';
    if (b) bills[n] = x; else bills.push(x); bills = cleanBills(bills); cfg = Luz.config(cfg, bills);
  });
}
/* ---------- copias ---------- */
/* luz.copia: { t: cuándo, s: qué datos había }. Solo se recuerda si desde entonces hay cargas o facturas nuevas */
const sello = () => JSON.stringify([bills, cfg.cargas, ...(cfg.lect.length ? [cfg.lect] : [])]), huella = () => { let h = 7; for (const c of sello()) h = h * 31 + c.charCodeAt(0) | 0; return h; };
const copied = () => { LS.set('luz.copia', { t: Date.now(), s: huella() }); const e = $('#s-copia'); if (e) e.textContent = lastCopy(); render(); };
const lastCopy = () => { const c = LS.get('luz.copia'); return c ? `Última copia: ${dia(parts(c.t).d, 1)}.` : 'Todavía no has guardado ninguna copia.'; };
function copyNote(now) {
  const c = LS.get('luz.copia'); if (cfg.cargas.length < 3 && !bills.length || LS.get('luz.luego') > now || c && (now - c.t < 30 * 864e5 || c.s === huella())) return '';
  return `<div class="note own copy"><span><b>Guarda una copia de tus datos</b>${c ? `La última es del ${dia(parts(c.t).d, 1)} y desde entonces hay datos nuevos.` : 'Tus cargas y facturas solo están en este dispositivo. Si borras la app, se pierden.'}</span><div><button data-act="export">Guardar copia</button><button data-act="later">Más tarde</button></div></div>`;
}
async function exportCopy() {
  const file = new File([JSON.stringify({ app: 'luz-de-casa', v: 1, fecha: new Date().toISOString(), bills, cfg }, null, 1)], `luz-de-casa-${parts(Date.now()).d}.json`, { type: 'application/json' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) try { await navigator.share({ files: [file] }); copied(); toast('Copia guardada'); return; } catch (e) { if (e.name === 'AbortError') return; }
  const u = URL.createObjectURL(file), a = Object.assign(document.createElement('a'), { href: u, download: file.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); copied(); toast('Copia guardada');
}
function importCopy() {
  const f = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
  f.onchange = async () => {
    let o; try { o = JSON.parse(await f.files[0].text()); } catch (e) {} const B = cleanBills(o?.bills);
    if (o?.app !== 'luz-de-casa' || !o.cfg) { toast('Ese archivo no es una copia de Luz de casa.'); return; }
    if (bills.length && !confirm(`Se cambiarán tus ${pl(bills.length)} y tus ajustes por los de la copia (${pl(B.length)}).`)) return;
    bills = B; cfg = Luz.config(o.cfg, bills); $$('dialog[open]').forEach(d => { document.body.append($('#toast')); d.close(); d.remove(); }); if (save()) toast(`Copia importada: ${pl(B.length)}`); copied();
  };
  f.click();
}

/* ---------- navegación ---------- */
const NAV = [['reloj', 'Hoy', 'clock'], ['cargas', 'Cargas', 'car'], ['precios', 'Precios', 'grid'], ['facturas', 'Facturas', 'bill']], MODE = { auto: 'automático', light: 'claro', dark: 'oscuro' }, mode = () => document.documentElement.dataset.mode || 'auto';
function chrome() {
  const tc = $('meta[name=theme-color]'); if (tc) tc.content = matchMedia('(prefers-color-scheme:dark)').matches && mode() === 'auto' || mode() === 'dark' ? '#0a1a21' : '#0b6a62';
  $('#top').innerHTML = `<div class="wrap"><h1>Luz de casa</h1><button class="ib" data-act="mode" aria-label="Aspecto ${MODE[mode()]}. Cambiar">${ic({ auto: 'auto', light: 'sun', dark: 'moon' }[mode()])}</button><button class="ib" data-act="settings" aria-label="Ajustes">${ic('gear')}</button></div>`;
  $('#dock').innerHTML = NAV.map(([k, l, i]) => `<button data-act="nav" data-v="${k}" ${ui.view === k ? 'aria-current="page"' : ''}>${ic(i)}<span>${l}</span></button>`).join('');
}
function render() {
  if (drag || !loaded || $('dialog[open]')) return; if (document.activeElement?.id === 'fija') { fixedOut(); return; }
  const open = $$('main details[open]').map(d => d.id), f = document.activeElement?.dataset, now = Date.now(); if (cfg.meta && cfg.meta.at <= now) cfg = Luz.config(cfg, bills);
  $('#view').innerHTML = { reloj: viewReloj, cargas: viewCargas, precios: viewPrecios, facturas: viewFacturas }[ui.view](now);
  open.forEach(id => { const d = document.getElementById(id); if (d) d.open = true; });
  if (f?.act) $$(`main [data-act="${f.act}"]`).find(b => (b.dataset.v || b.dataset.n || b.dataset.id) === (f.v || f.n || f.id))?.focus({ preventScroll: true });
  hideTip(); draw();
}
const coche = () => Luz.plan(prices, cfg, Date.now()).items.find(i => i.a.id === 'coche'), fin = () => { cfg = Luz.config(cfg, bills); save(); render(); };
const ACT = {
  nav: d => { if (location.hash !== '#' + d.v) location.hash = d.v; else route(); }, day: d => { ui.day = d.v; ui.sel = null; render(); }, metric: d => { ui.metric = d.v; render(); }, raw: d => { ui.raw = d.v === '1'; LS.set('luz.neto', ui.raw); render(); },
  mes: d => { ui.mes = d.v; render(); }, meta: () => goalSheet(), viaje: () => tripSheet(), gas: () => gasSheet(), unmeta: () => { cfg.meta = cfg.cita = null; cfg = Luz.config(cfg, bills); save(); render(); },
  va: () => { const i = coche(); if (i && !i.nofit) { cfg.cita = { s: i.start, e: i.end }; fin(); toast('Hora elegida'); $('[data-act=cambiar]')?.focus({ preventScroll: true }); } },
  noVa: () => { const i = coche(); if (i && !i.nofit) { cfg.no.push([i.start, i.end]); fin(); ($('[data-act=noVa]') || $('.ask .btn'))?.focus({ preventScroll: true }); } },
  cambiar: () => { cfg.cita = null; fin(); $('[data-act=noVa]')?.focus({ preventScroll: true }); }, deNuevo: () => { cfg.no = []; cfg.cita = null; fin(); $('[data-act=va]')?.focus({ preventScroll: true }); },
  pct: d => { setPct(cfg.pct + +d.n); save(); render(); }, carga: d => chargeSheet(+d.n),
  uncarga: d => { if (!confirm('¿Borrar esta carga?')) return; cfg.cargas.splice(+d.n, 1); cfg = Luz.config(cfg, bills); save(); $('dialog[open] [data-close]').click(); render(); toast('Carga borrada'); },
  unlect: d => { if (!confirm('¿Borrar esta lectura?')) return; cfg.lect.splice(+d.n, 1); cfg = Luz.config(cfg, bills); save(); render(); toast('Lectura borrada'); },
  edit: () => carSheet(), settings: () => settingsSheet(), bill: d => billSheet(+d.n), export: exportCopy, later: () => { LS.set('luz.luego', Date.now() + 7 * 864e5); render(); }, import: importCopy,
  unbill: d => { const old = bills; if (!confirm('¿Borrar esta factura?')) return; bills = old.filter((_, i) => i !== +d.n); cfg = Luz.config(cfg, bills); save(); $('dialog[open] [data-close]').click(); render(); toast('Factura borrada'); },
  mode: () => { const o = ['auto', 'light', 'dark'], n = o[(o.indexOf(mode()) + 1) % 3]; document.documentElement.dataset.mode = n; try { localStorage.setItem('luz.mode', n); } catch (e) {} chrome(); $('[data-act=mode]').focus(); toast(n === 'auto' ? 'Aspecto automático, como tu dispositivo' : `Aspecto ${MODE[n]}`); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) { ACT[b.dataset.act]?.(b.dataset); return; } const h = e.target.closest('.hr'); if (h) { ui.sel = ui.sel === +h.dataset.t ? null : +h.dataset.t; render(); } });
/* mientras se arrastra solo cambian las cifras; al soltar se recalcula todo */
let drag = false;
const shown = () => { $('#pk').innerHTML = gasto(); $('#pg').innerHTML = viaje(); const k = $('#mk'); k.value = leida()?.k ?? ''; k.placeholder = hay(); };
/* el porcentaje también se escribe: al tocarlo se selecciona y al salir se recalcula. La espera deja que llegue el toque en otro botón */
document.addEventListener('focusin', e => { if (['pv', 'mk'].includes(e.target.id)) { drag = true; e.target.select(); } });
document.addEventListener('focusout', e => { const i = e.target.id; if (i === 'pv' || i === 'mk') { drag = false; if (i === 'mk') { setKm(e.target.value); e.target.value = leida()?.k ?? ''; } else { e.target.value = cfg.pct; save(); } setTimeout(render, 250); } });
document.addEventListener('keydown', e => { if (['pv', 'mk'].includes(e.target.id) && e.key === 'Enter') e.target.blur(); });
document.addEventListener('change', e => { if (e.target.id === 'pct') { drag = false; save(); render(); $('#pct')?.focus({ preventScroll: true }); } });
document.addEventListener('input', e => {
  if (e.target.id === 'pct') { drag = true; setPct(+e.target.value); const t = e.target; t.value = cfg.pct; t.style.setProperty('--p', cfg.pct); t.setAttribute('aria-valuetext', cfg.pct + ' %'); $('#pv').value = cfg.pct; shown(); }
  if (e.target.id === 'pv') { const n = parseInt(e.target.value.replace(/\D/g, ''), 10); if (!Number.isFinite(n)) return; setPct(n); const t = $('#pct'); t.value = cfg.pct; t.style.setProperty('--p', cfg.pct); t.setAttribute('aria-valuetext', cfg.pct + ' %'); shown(); }
  if (e.target.id === 'fija') { ui.fixed = e.target.value; LS.set('luz.fija', ui.fixed); fixedOut(); } });
function route() { const v = location.hash.slice(1); ui.view = NAV.some(n => n[0] === v) ? v : 'reloj'; chrome(); render(); scrollTo(0, 0); }
addEventListener('hashchange', route); addEventListener('scroll', hideTip, { passive: true });
matchMedia('(prefers-color-scheme:dark)').addEventListener?.('change', chrome);
let rw = innerWidth; addEventListener('resize', () => { if (innerWidth !== rw) { rw = innerWidth; draw(); } });
setInterval(() => { if (!$('dialog[open]')) render(); if (!document.hidden) { updateGas(); if (missing(Date.now()).length) update(); } }, 60000); document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (!$('dialog[open]')) render(); updateGas(); if (missing(Date.now()).length) update(); });
addEventListener('online', () => { update(true); gasNext = 0; updateGas(); });
route(); update(true); updateGas();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
