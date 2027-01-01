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
  const open = async (w, dark, data) => { const c = await b.newContext({ viewport: { width: w, height: 844 }, colorScheme: dark ? 'dark' : 'light', deviceScaleFactor: 2, serviceWorkers: 'block' }), p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); await c.route(/ree\.es/, r => r.fulfill({ status: 403, body: '' })); await p.addInitScript(([d, t]) => { if (d && !localStorage.getItem('luz.casa')) { localStorage.setItem('luz.casa', JSON.stringify(d)); localStorage.setItem('luz.precios', JSON.stringify(t)); } }, [data, all]); await p.clock.setFixedTime(L.at(today, '20:31')); await p.goto(url); await p.waitForSelector('.dial'); return p; };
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
  /* tres meses de cargas */
  const lleno = async (w, dark, n) => {
    const p = await open(w, dark, { v: 1, bills, cfg: { cargas, pct: 70 } }); A.match(await p.textContent('.ver'), /Gastas un \d+ % al día|Tienes batería/); await shot(p, n + '-hoy'); await p.click('#dock [data-v=cargas]'); await p.waitForSelector('.mnav');
    const t = await p.textContent('main'); for (const x of [/Ahorro en gasolina/, /frente a enchufar al llegar/, /Mes a mes/, /el coche fue el \d+ %/, /Todo normal/, /Cada 100 km eléctricos te ahorran/, /He supuesto 18 kWh y 8 litros/]) A.match(t, x);
    const M = today.slice(0, 7), o = L.mes(L.config({ cargas }), ix, M); A((await p.textContent('.title')).startsWith(o.eur.toFixed(2).replace('.', ',')), 'total del mes'); await shot(p, n + '-cargas');
    const m = await p.textContent('.mnav b'); await p.click('[aria-label="Mes anterior"]'); A.notEqual(await p.textContent('.mnav b'), m); await p.click('[aria-label="Mes siguiente"]'); A.equal(await p.textContent('.mnav b'), m);
  };
  await Promise.all([nuevo(), lleno(390, 0, 'c'), lleno(1200, 1, 'd')]);
  A.deepEqual(errs, []); await b.close(); srv.close(); console.log('Cargas: correcto');
})().catch(e => { console.error(e); process.exit(1); });
