'use strict';
/* Luz o gasolina, hora límite, cargar hoy o esperar, resumen del mes y salud de la batería, con cargas ficticias.
   node tests/cargas.js [carpeta para capturas] */
const { chromium } = require('playwright'), fs = require('fs'), http = require('http'), path = require('path'), A = require('assert'), L = require('../docs/js/core.js');
const root = path.join(__dirname, '../docs'), out = process.argv[2], TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const all = JSON.parse(fs.readFileSync(path.join(root, 'precios/historico.json'))), days = Object.keys(all).sort(), tomorrow = days.at(-1), today = L.addDays(tomorrow, -1);
const cargas = [], ix = L.index(all); for (let k = 90; k >= 2; k -= 3) { const de = [25, 40, 55][k % 9 / 3], f = L.addDays(today, -k), kwh = +(18.3 * (100 - de) / 100 * (1.14 + .03 * Math.sin(k))).toFixed(1), c = L.cost(ix.get, L.at(f, '03:00'), kwh / 3.7, kwh); cargas.push({ f, h: '03:00', c: 'ebro-s800', de, a: 100, kwh, eur: c == null ? null : +(c * 1.27).toFixed(3) }); }
const bills = [{ inicio: L.addDays(today, -45), fin: L.addDays(today, -14), proveedor: 'EnergiaXXI', importe: 62, consumo: 400 }];
(async () => {
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], f = path.join(root, u === '/' ? 'index.html' : u); if (fs.existsSync(f)) r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/json' }).end(fs.readFileSync(f)); else r.writeHead(404).end(); }).listen(8125);
  const b = await chromium.launch(), url = 'http://localhost:8125/', errs = [];
  const open = async (w, dark, data) => { const c = await b.newContext({ viewport: { width: w, height: 844 }, colorScheme: dark ? 'dark' : 'light', deviceScaleFactor: 2, serviceWorkers: 'block' }), p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); await c.route(/ree\.es/, r => r.fulfill({ status: 403, body: '' })); let gas = 1.5, n = 0, off = false; p.gas = (v, o) => { gas = v; off = !!o; }; p.gasN = () => n;
    await c.route('https://energia.serviciosmin.gob.es/**', r => { n++; if (off) return r.abort(); A.match(r.request().url(), /FiltroProvinciaProducto\/50\/1$/); const E = (i, m, v, t = 'P') => ({ IDEESS: i, Municipio: m, 'Rótulo': 'MARCA ' + i, 'Dirección': 'CALLE ' + i, PrecioProducto: v.toFixed(3).replace('.', ','), 'Tipo Venta': t }); r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { ListaEESSPrecio: [E('1', 'Zaragoza', gas), E('2', 'Zaragoza', gas + .1), E('3', 'Utebo', gas - .1), E('4', 'Utebo', .9, 'R'), { ...E('5', 'Utebo', 1), PrecioProducto: '' }], ResultadoConsulta: 'OK' } }); });
    await p.addInitScript(([d, t]) => { if (d && !localStorage.getItem('luz.casa')) { localStorage.setItem('luz.casa', JSON.stringify(d)); localStorage.setItem('luz.precios', JSON.stringify(t)); } }, [data, all]); await p.clock.setFixedTime(L.at(today, '20:31')); await p.goto(url); await p.waitForSelector('.dial'); return p; };
  const shot = async (p, n, full = true) => { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); A(o <= 0, `${n} se sale ${o} px`); if (out) await p.screenshot({ path: path.join(out, n + '.png'), fullPage: full }); }, ok = p => p.click('dialog .btn.pri'), err = p => p.textContent('.err');
  /* móvil recién estrenado */
  const nuevo = async () => {
    const p = await open(390, 0); A.match(await p.textContent('#pg'), /unos 81 km\. Con gasolina serían 9,37 €/); await shot(p, 'c-hoy-nuevo');
    await p.click('.ver button'); A.equal(await p.inputValue('#c-e100'), '18'); await p.fill('#c-l100', '40'); await ok(p); A.match(await err(p), /gasolina va de 0 a 30/); await p.fill('#c-l100', '7,5'); await p.fill('#c-gaso', '1,6'); await p.fill('#c-dia', '15'); await p.waitForTimeout(450); await shot(p, 'c-coche', false); await ok(p); await p.waitForSelector('dialog', { state: 'detached' });
    A.match(await p.textContent('#pg'), /9,76 €/); A.match(await p.textContent('.ver'), /no aguantas otro día/);
    await p.locator('#pct').fill('90'); await p.waitForFunction(() => /Tienes batería|Mejor espera/.test(document.querySelector('.ver').textContent));
    /* la lista de horas se lee hacia abajo: primero toda la columna izquierda y luego la derecha */
    await p.click('#horas summary'); const q = await p.$$eval('.hrs li', L => L.map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; })), m = q.length / 2; A.equal(q.length, 24); A(q.every(([x, y], i) => x === q[i < m ? 0 : m][0] && y === q[i % m][1]) && q[m][0] > q[0][0], JSON.stringify(q)); if (out) await p.locator('#horas').screenshot({ path: path.join(out, 'c-horas.png') }); await p.click('#horas summary');
    /* escribir el porcentaje: selecciona, corrige, aguanta vacío y topes, y no se pierde el toque en otro botón */
    await p.click('#pv'); await p.keyboard.type('47'); A.equal(await p.inputValue('#pct'), '47'); await p.waitForTimeout(350); await shot(p, 'c-escribir', false); await p.keyboard.press('Enter'); await p.waitForSelector('h2:has-text("Cargar del 47")');
    await p.click('#pv'); await p.keyboard.press('Backspace'); await p.click('[data-act=carga]'); await p.waitForSelector('#g-de'); A.equal(await p.inputValue('#g-de'), '47'); await p.click('dialog [data-close]'); await p.waitForFunction(() => document.querySelector('#pv').value === '47');
    await p.fill('#pv', '100'); await p.keyboard.press('Enter'); await p.waitForFunction(() => document.querySelector('#pv').value === '99'); await p.reload(); await p.waitForSelector('#pv'); A.equal(await p.inputValue('#pv'), '99');
    /* hora límite */
    await p.locator('#pct').fill('20'); await p.click('[data-act=meta]'); await p.fill('#m-pct', '10'); await ok(p); A.match(await err(p), /Ya tienes un 20/); await p.fill('#m-pct', '80'); await p.waitForTimeout(450); await shot(p, 'c-meta', false); await ok(p); await p.waitForSelector('dialog', { state: 'detached' });
    A.match(await p.textContent('.batt'), /80 % para las 07:00 de mañana/); A.match(await p.textContent('.side h2'), /del 20 al 80/); A.equal(await p.locator('.ver').count(), 0); const [a, z] = (await p.textContent('.mid')).match(/\d\d:\d\d/g); A(z <= '07:00', a + ' ' + z); await p.waitForTimeout(1800); await shot(p, 'c-hoy-meta');
    await p.locator('#pct').fill('85'); await p.waitForSelector('h2:has-text("Ya tienes el 80")'); await p.locator('#pct').fill('0'); await p.click('[data-act=meta]'); await p.fill('#m-pct', '100'); await p.fill('#m-h', '22:30'); await ok(p); await p.waitForSelector('h2:has-text("solo llegas al")');
    await p.reload(); await p.waitForSelector('h2:has-text("solo llegas al")'); await p.click('[data-act=unmeta]'); await p.waitForSelector('.ver');
    await p.goto(url + '#cargas'); await p.waitForSelector('text=Apunta tu primera carga'); await shot(p, 'c-cargas-vacio');
  };
  /* gasolina oficial: falla, media, gasolinera, puesta al día y vuelta a mano */
  const gasolina = async () => {
    const p = await open(390, 0, { v: 1, bills, cfg: { cargas } }), G = () => p.evaluate(() => JSON.parse(localStorage.getItem('luz.casa')).cfg), txt = (id, re) => p.waitForFunction(([i, r]) => new RegExp(r).test(document.querySelector(i)?.textContent || ''), [id, re]); await p.goto(url + '#cargas');
    p.gas(1.5, 1); await p.click('[data-act=gas]'); await p.selectOption('#g-p', '50'); await txt('#g-s', 'No he podido'); A.equal(await p.inputValue('#g-p'), '');
    p.gas(1.5); await p.selectOption('#g-p', '50'); await txt('#g-s', 'Precio oficial'); A.equal(await p.inputValue('#g-v'), '1,5'); await p.selectOption('#g-m', 'Zaragoza'); A.equal(await p.inputValue('#g-v'), '1,55'); await p.selectOption('#g-e', '2'); A.equal(await p.inputValue('#g-v'), '1,6'); await p.waitForTimeout(450); await shot(p, 'c-gas', false); await ok(p);
    await txt('main', 'MARCA 2, Zaragoza'); let o = await G(); A.equal(o.gaso, 1.6); A.equal(o.gasf.e, '2'); const n = p.gasN(); await p.reload(); await p.waitForSelector('.mnav'); await p.waitForTimeout(200); A.equal(p.gasN(), n, 'una vez al día'); await shot(p, 'c-gas-cargas');
    p.gas(1.7); await p.clock.setFixedTime(L.at(tomorrow, '09:00')); await p.reload(); await p.waitForFunction(() => JSON.parse(localStorage.getItem('luz.casa')).cfg.gaso === 1.8); o = await G(); A.equal(o.gasf.f, tomorrow); A(o.cargas.every(x => x.g === 1.6), 'las cargas pasadas conservan su precio');
    await p.goto(url + '#reloj'); await p.click('.batt [data-act=edit]'); await p.fill('#c-gaso', '1,3'); await ok(p); await p.waitForSelector('dialog', { state: 'detached' }); o = await G(); A.equal(o.gaso, 1.3); A.equal(o.gasf, null);
  };
  /* recordatorio de copia: sin copia avisa, se aplaza, se guarda y solo vuelve al mes si hay datos nuevos */
  const copia = async () => {
    const p = await open(390, 1, { v: 1, bills, cfg: { cargas } }), N = () => p.locator('.copy').count(), go = async d => { await p.clock.setFixedTime(L.at(L.addDays(today, d), '12:00')); await p.reload(); await p.waitForSelector('.dial'); };
    A.equal(await N(), 1); await p.locator('.copy').scrollIntoViewIfNeeded(); await shot(p, 'c-copia'); await p.click('[data-act=later]'); A.equal(await N(), 0); await go(8); A.equal(await N(), 1);
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('.copy [data-act=export]')]); A.equal(JSON.parse(fs.readFileSync(await d.path())).cfg.cargas.length, cargas.length); await p.waitForFunction(() => !document.querySelector('.copy'));
    await go(45); A.equal(await N(), 0, 'sin datos nuevos no avisa'); await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('luz.casa')); o.cfg.cargas.pop(); localStorage.setItem('luz.casa', JSON.stringify(o)); }); await go(45); A.equal(await N(), 1); await go(20); A.equal(await N(), 0);
    await p.click('[data-act=settings]'); A.match(await p.textContent('#s-copia'), /Última copia: \d/);
  };
  /* tres meses de cargas */
  const lleno = async (w, dark, n) => {
    const p = await open(w, dark, { v: 1, bills, cfg: { cargas, pct: 70 } }); A.match(await p.textContent('.ver'), /Gastas un \d+ % al día|Tienes batería/); await shot(p, n + '-hoy'); await p.click('#dock [data-v=cargas]'); await p.waitForSelector('.mnav');
    const t = await p.textContent('main'); for (const x of [/Ahorro en gasolina/, /frente a enchufar al llegar/, /Mes a mes/, /el coche fue el \d+ %/, /Todo normal/, /Cada 100 km eléctricos te ahorran/, /He supuesto 18 kWh y 8 litros/]) A.match(t, x);
    const M = today.slice(0, 7), o = L.mes(L.config({ cargas }), ix, M); A((await p.textContent('.title')).startsWith(o.eur.toFixed(2).replace('.', ',')), 'total del mes'); await shot(p, n + '-cargas');
    const m = await p.textContent('.mnav b'); await p.click('[aria-label="Mes anterior"]'); A.notEqual(await p.textContent('.mnav b'), m); await p.click('[aria-label="Mes siguiente"]'); A.equal(await p.textContent('.mnav b'), m);
  };
  /* lo que marca el coche: aprende, corrige, rechaza lo imposible y responde si llega */
  const autonomia = async () => {
    const p = await open(390, 1), G = () => p.evaluate(() => JSON.parse(localStorage.getItem('luz.casa')).cfg), has = (s, re) => p.waitForFunction(([i, r]) => new RegExp(r).test(document.querySelector(i)?.textContent || ''), [s, re]);
    await p.goto(url + '#cargas'); await has('#auto', 'unos 102 km'); await p.click('#auto .btn'); await p.waitForSelector('#mk');
    await p.click('#pv'); await p.keyboard.type('68'); await p.click('#mk'); await p.waitForTimeout(400); A.equal(await p.evaluate(() => document.activeElement.id), 'mk', 'pasar de un campo a otro no pierde el foco');
    await p.keyboard.type('640'); await p.keyboard.press('Enter'); await has('#toast', 'no cuadran'); A.equal((await G()).lect.length, 0);
    await p.fill('#mk', '64'); await p.keyboard.press('Enter'); await has('#toast', 'unos 94 km'); await p.waitForTimeout(350); A.equal(await p.inputValue('#mk'), '64'); let o = await G(); A.equal(o.lect.length, 1); A.equal(o.lect[0].p, 68); A.match(await p.textContent('#pg'), /unos 30 km/); await shot(p, 'c-km');
    await p.fill('#mk', '66'); await p.keyboard.press('Enter'); await p.waitForTimeout(350); o = await G(); A.equal(o.lect.length, 1, 'corregir no duplica'); A.equal(o.lect[0].k, 66); await p.fill('#mk', '64'); await p.keyboard.press('Enter'); await p.waitForTimeout(350);
    await p.locator('#pct').fill('50'); await p.waitForFunction(() => document.querySelector('#mk').value === '' && document.querySelector('#mk').placeholder === '47'); await p.locator('#pct').fill('68'); await p.waitForFunction(() => document.querySelector('#mk').value === '64');
    await p.click('[data-act=viaje]'); await ok(p); A.match(await err(p), /Escribe los kilómetros/); await p.fill('#v-km', '40'); A.match(await p.textContent('#v-s'), /Te llega y te sobran unos 24 km/); await p.fill('#v-km', '60'); A.match(await p.textContent('#v-s'), /muy justo.*74\s%/); await p.fill('#v-km', '120'); A.match(await p.textContent('#v-s'), /Los otros 26, con gasolina: unos 2,98 €/); await p.fill('#v-km', '80'); A.match(await p.textContent('#v-s'), /Te faltan unos 16 km.*95\s%/); await p.waitForTimeout(450); await shot(p, 'c-viaje', false); await ok(p);
    await p.waitForSelector('h2:has-text("Cargar del 68 al 95")'); A.match(await p.textContent('.batt'), /80 km para las 07:00/); await p.click('.bf [data-act=viaje]:has-text("Cambiar")'); await p.fill('#v-km', '40'); await ok(p); await p.waitForSelector('h2:has-text("Te llega para hacer 40 km")'); await p.waitForTimeout(450); await shot(p, 'c-viaje-ok'); await p.click('[data-act=unmeta]'); await p.waitForSelector('h2:has-text("al 100")');
    await p.click('.batt [data-act=edit]'); A.match(await p.textContent('dialog'), /Ahora uso 19,4/); await p.click('dialog [data-close]'); await p.goto(url + '#cargas'); await has('#auto', 'unos 94 km.*19,4 kWh'); await shot(p, 'c-auto-1'); await p.click('#lect summary'); await p.click('[data-act=unlect]'); await has('#auto', 'unos 102 km'); A.equal((await G()).lect.length, 0);
  };
  /* un año largo de lecturas */
  const anual = async (w, dark, n) => {
    const lect = []; for (let k = 400; k >= 1; k -= 6) { const f = L.addDays(today, -k), m = (+f.slice(5, 7) + f.slice(8) / 31 - 1.5) / 12, v = 105 - 11 * Math.cos(m * 2 * Math.PI) + 3 * Math.sin(k * 7), p = 45 + k * 13 % 50; lect.push({ f, h: '18:30', c: 'ebro-s800', p, k: Math.round(v * p / 100) }); }
    const p = await open(w, dark, { v: 1, bills, cfg: { cargas, lect } }); await p.goto(url + '#cargas'); await p.waitForSelector('#auto svg.g path[stroke-linecap]'); A.match(await p.textContent('#auto'), /Igual que hace un año|más que hace|menos que hace/); A.equal(await p.locator('#auto circle').count(), lect.length); await p.click('#lect summary'); A.equal(await p.locator('#lect li').count(), 30); await p.click('#lect summary'); await shot(p, n); await p.locator('#auto').screenshot(out ? { path: path.join(out, n + '-zoom.png') } : {});
  };
  await Promise.all([autonomia(), anual(390, 0, 'c-auto'), anual(1200, 1, 'd-auto'), nuevo(), gasolina(), copia(), lleno(390, 0, 'c'), lleno(1200, 1, 'd')]);
  A.deepEqual(errs, []); await b.close(); srv.close(); console.log('Cargas: correcto');
})().catch(e => { console.error(e); process.exit(1); });
