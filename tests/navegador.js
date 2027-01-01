'use strict';
/* Recorre la app en Chromium con Red Eléctrica simulada y datos ficticios.
   node tests/navegador.js [carpeta para capturas] [copia que importar] */
const { chromium } = require('playwright'), fs = require('fs'), http = require('http'), path = require('path'), A = require('assert'), L = require('../docs/js/core.js');
const root = path.join(__dirname, '../docs'), out = process.argv[2], TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const all = JSON.parse(fs.readFileSync(path.join(root, 'precios/historico.json'))), days = Object.keys(all).sort(), tomorrow = days.at(-1), today = L.addDays(tomorrow, -1), old = Object.fromEntries(days.slice(0, -3).map(d => [d, all[d]]));
const ree = (a, b) => ({ included: [{ type: 'PVPC', attributes: { values: days.filter(d => d >= a && d <= b).flatMap(d => all[d].map((p, i) => ({ datetime: new Date(L.at(d) + i * L.H).toISOString(), value: p * 1000 }))) } }] });
const copy = process.argv[3] || path.join(require('os').tmpdir(), 'copia-ficticia.json');
if (!process.argv[3]) { const bills = []; let d = '2025-08-20'; for (let i = 0; i < 16; i++) { const e = L.addDays(d, 30); bills.push({ inicio: d, fin: e, proveedor: i < 10 ? 'Octopus' : 'EnergiaXXI', importe: +(60 + 9 * Math.sin(i)).toFixed(2), consumo: 300 + 40 * (i % 4) }); d = e; } fs.writeFileSync(copy, JSON.stringify({ app: 'luz-de-casa', v: 1, bills, cfg: {} })); }
(async () => {
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], f = path.join(root, u === '/' ? 'index.html' : u); if (u === '/precios/historico.json') r.writeHead(200, { 'content-type': TYPES['.json'] }).end(JSON.stringify(old)); else if (fs.existsSync(f)) r.writeHead(200, { 'content-type': TYPES[path.extname(f)] }).end(fs.readFileSync(f)); else r.writeHead(404).end(); }).listen(8124);
  const b = await chromium.launch(), url = 'http://localhost:8124/', errs = [];
  const open = async (w, h, dark) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, colorScheme: dark ? 'dark' : 'light', deviceScaleFactor: 2, timezoneId: 'Atlantic/Canary' }), p = await c.newPage(); p.setDefaultTimeout(8000); let down = false, down2 = false, calls = 0, calls2 = 0;
    p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await c.route('https://apidatos.ree.es/**', r => { calls++; if (down) return r.fulfill({ status: 403, body: '' }); const q = new URL(r.request().url()).searchParams; r.fulfill({ json: ree(q.get('start_date').slice(0, 10), q.get('end_date').slice(0, 10)), headers: { 'access-control-allow-origin': '*' } }); });
    await c.route('https://api.esios.ree.es/**', r => { calls2++; if (down2) return r.fulfill({ status: 403, body: '' }); const d = new URL(r.request().url()).searchParams.get('date'); r.fulfill({ json: { PVPC: all[d].map(x => ({ Dia: d.split('-').reverse().join('/'), PCB: (x * 1000).toFixed(2).replace('.', ',') })) }, headers: { 'access-control-allow-origin': '*' } }); });
    await p.clock.setFixedTime(L.at(today, '20:31')); return { c, p, calls: () => calls, down: (v, w = v) => { down = v; down2 = w; }, calls2: () => calls2 };
  };
  const shot = async (p, n) => { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); A(o <= 0, `${n} se sale ${o} px`); if (out) await p.screenshot({ path: path.join(out, n + '.png'), fullPage: true }); };

  const o1 = await open(390, 844, 0), { c, p, calls } = o1;
  await p.goto(url); await p.waitForSelector('.dial'); await p.waitForFunction(d => JSON.parse(localStorage.getItem('luz.precios') || '{}')[d], tomorrow);
  A.equal(calls(), 1, 'una sola petición para los días que faltan'); await p.waitForTimeout(300); A.equal(o1.calls2(), 0, 'ESIOS solo si hace falta'); A.equal(await p.locator('[data-act=day][data-v=man]').isEnabled(), true);
  A.match(await p.textContent('.mid'), /Enchufa mañana\d\d:\d\d/); await shot(p, 'm-inicio');
  await p.goto(url + '#facturas'); await p.waitForSelector('text=Añade tus facturas'); await shot(p, 'm-vacio');
  // una factura a mano: errores, alta, corrección y borrado
  await p.click('[data-act=bill]'); await p.click('dialog .btn.pri'); A.match(await p.textContent('.err'), /fecha/); await p.fill('#b-ini', '2026-10-20'); await p.fill('#b-fin', '2026-11-20'); await p.fill('#b-imp', '60,06'); await p.fill('#b-kwh', '413'); await p.fill('#b-pro', 'Energía XXI'); if (out) await p.screenshot({ path: path.join(out, 'm-alta.png') }); await p.click('dialog .btn.pri');
  await p.waitForSelector('text=Tienes 1 factura de luz'); await p.click('[data-act=bill]'); A.equal(await p.inputValue('#b-ini'), '2026-11-20'); await p.fill('#b-ini', '2026-11-01'); await p.fill('#b-fin', '2026-12-01'); await p.fill('#b-imp', '1'); await p.fill('#b-kwh', '1'); await p.click('dialog .btn.pri'); A.match(await p.textContent('.err'), /coincide/); await p.click('dialog [data-close]');
  await p.click('#todas summary'); await p.click('.tb'); A.equal(await p.inputValue('#b-imp'), '60,06'); await p.click('[data-act=unbill]'); await p.waitForSelector('text=Añade tus facturas');
  // copia: importar, recargar y exportar
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act=import]')]); await fc.setFiles(copy); await p.waitForSelector('#hist text'); await p.reload(); await p.waitForSelector('#hist text');
  await p.waitForTimeout(300); await shot(p, 'm-facturas'); await p.click('[data-act=settings]'); await p.waitForTimeout(500); if (out) await p.screenshot({ path: path.join(out, 'm-ajustes.png') });
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=export]')]), o = JSON.parse(fs.readFileSync(await dl.path())); A.equal(o.bills.length, JSON.parse(fs.readFileSync(copy)).bills.length); await p.click('dialog [data-close]');
  await p.goto(url + '#precios'); await p.waitForSelector('#heat rect'); await shot(p, 'm-precios'); await p.goto(url + '#reloj'); await p.waitForSelector('.dial'); await shot(p, 'm-reloj');
  A(!/€/.test(await p.textContent('.two ul')), 'los aparatos enseñan la hora, no el coste'); A.match(await p.textContent('.row .a b'), /^\d\d:\d\d a \d\d:\d\d$/);
  // horario del coche
  await p.click('.row[data-id=coche]'); A.equal(await p.inputValue('#e-from'), '16:00'); A.equal(await p.inputValue('#e-to'), '07:00'); A(await p.isChecked('#e-finde')); await p.waitForTimeout(500); if (out) await p.screenshot({ path: path.join(out, 'm-coche.png') }); await p.click('dialog [data-close]');
  // precio publicado, sin impuestos: cambia el kWh y no lo que cuesta la carga
  const cost = await p.textContent('.side h2'); await p.click('[data-act=raw][data-v="1"]'); A.equal(await p.textContent('.side h2'), cost); const cinco = all[today][20].toFixed(5).replace('.', ',');
  A((await p.textContent('.trio b')).startsWith(cinco), 'cinco decimales'); await p.waitForTimeout(100); await shot(p, 'm-neto'); await p.reload(); await p.waitForSelector('.trio'); A((await p.textContent('.trio b')).startsWith(cinco), 'se recuerda');
  await p.goto(url + '#precios'); await p.waitForSelector('#heat rect'); await shot(p, 'm-neto-precios'); await p.click('[data-act=raw][data-v="0"]'); await p.goto(url + '#reloj'); await p.waitForSelector('.trio'); A(!(await p.textContent('.trio b')).startsWith(cinco));
  // % de batería, otro coche y cargas apuntadas
  const kw = async () => parseFloat((await p.textContent('#pk b')).replace(',', '.')), pct = async v => { await p.locator('#pct').fill(String(v)); await p.waitForFunction(v => document.querySelector('#pv').textContent === v + ' %', v); };
  await pct(80); A.equal(await kw(), 4.1); A.match(await p.textContent('.side h2'), /del 80 al 100\s%/); await p.click('[data-act=pct][data-n="1"]'); A.equal(await p.textContent('#pv'), '81 %'); await pct(80);
  await p.click('[data-act=carga]'); await p.click('dialog .btn.pri'); A.match(await p.textContent('.err'), /kWh/); await p.fill('#g-kwh', '50'); await p.click('dialog .btn.pri'); A.match(await p.textContent('.err'), /caben unos 3,7/); await p.fill('#g-kwh', '5'); await p.fill('#g-f', today); await p.fill('#g-h', '03:00'); await p.waitForTimeout(450); if (out) await p.screenshot({ path: path.join(out, 'm-carga.png') }); await p.click('dialog .btn.pri');
  await p.waitForSelector('h2:text-is("Tus cargas")'); A.equal(await kw(), 5); A.match(await p.textContent('[data-act=carga].row .a'), /5 kWh\d,\d\d €/); await p.waitForTimeout(100); await shot(p, 'm-bateria');
  await p.reload(); await p.waitForSelector('.dial'); A.equal(await p.textContent('#pv'), '80 %'); A.equal(await kw(), 5);
  await p.click('.bh button'); await p.selectOption('#c-sel', 'new'); await p.click('dialog .btn.pri'); A.match(await p.textContent('.err'), /nombre/); await p.fill('#c-n', 'Coche de prueba'); await p.fill('#c-neta', '60'); await p.fill('#c-kw', '7,4'); await p.fill('#c-hasta', '80'); await p.waitForTimeout(300); if (out) await p.screenshot({ path: path.join(out, 'm-coches.png') }); await p.click('dialog .btn.pri');
  A.equal(await p.textContent('.bh button'), 'Coche de prueba'); await pct(20); A.equal(await kw(), 40.3); await p.click('.bh button'); await p.selectOption('#c-sel', '0'); A.equal(await p.inputValue('#c-neta'), '18,3'); await p.click('dialog .btn.pri');
  await p.click('[data-act=carga].row'); await p.click('[data-act=uncarga]'); A.equal(await p.locator('h2:text-is("Tus cargas")').count(), 0); await pct(80); A.equal(await kw(), 4.1);
  // sin conexión, con lo guardado por el service worker
  await p.evaluate(() => navigator.serviceWorker.ready); srv.close(); srv.closeAllConnections(); await c.setOffline(true); await p.reload(); await p.waitForSelector('.dial'); srv.listen(8124);

  const d = await open(1200, 900, 1); d.down(true); await d.p.goto(url); await d.p.waitForSelector('.dial', { timeout: 3000 }); await d.p.waitForSelector('text=No consigo traer los nuevos', { timeout: 20000 }); await shot(d.p, 'd-sin-ree');
  d.down(false); await d.p.evaluate(() => dispatchEvent(new Event('online'))); await d.p.waitForFunction(k => JSON.parse(localStorage.getItem('luz.precios'))[k], tomorrow); await d.p.waitForTimeout(300); await shot(d.p, 'd-reloj'); A.equal(await d.p.evaluate(() => getComputedStyle(document.querySelector('.side')).gridTemplateColumns.split(' ').length), 1, 'panel en una columna');
  // con el primer servidor caído, los precios llegan por ESIOS sin avisos de error
  const e = await open(390, 844, 0); e.down(true, false); await e.p.goto(url); await e.p.waitForFunction(k => { const o = JSON.parse(localStorage.getItem('luz.precios') || '{}'); return k.every(d => o[d]); }, days.slice(-3)); await e.p.waitForTimeout(200);
  A.equal(e.calls2(), 3); A.equal(await e.p.locator('text=/no responde|No consigo/').count(), 0); A.equal(await e.p.locator('[data-act=day][data-v=man]').isEnabled(), true); A.deepEqual(await e.p.evaluate(k => JSON.parse(localStorage.getItem('luz.precios'))[k], tomorrow), all[tomorrow]);
  if (out) { await d.p.setViewportSize({ width: 390, height: 844 }); await d.p.goto(url + '#precios'); await d.p.waitForSelector('#heat rect'); await d.p.waitForTimeout(200); await shot(d.p, 'n-precios'); }
  // claro y oscuro se distinguen también en la cabecera y el reloj, y cada texto se lee
  const look = q => q.evaluate(() => { const lum = c => { const [r, g, b] = c.match(/[\d.]+/g).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }, css = (q, p) => lum(getComputedStyle(document.querySelector(q))[p]), rel = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05), n = css('.night', 'backgroundColor'); return { n, t: rel(n, css('.side h2', 'color')), m: rel(n, css('.trio span', 'color')) }; });
  await e.p.click('[data-act=mode]'); const day = await look(e.p); await e.p.click('[data-act=mode]'); const dark = await look(e.p); A(day.n > .7 && dark.n < .02, 'fondos'); A(day.t > 7 && dark.t > 7 && day.m > 4.5 && dark.m > 4.5, 'contraste'); A.equal(await e.p.getAttribute('meta[name=theme-color]', 'content'), '#0a1a21');
  A.deepEqual(errs, []); await b.close(); srv.close(); console.log('Navegador: correcto');
})().catch(e => { console.error(e); process.exit(1); });
