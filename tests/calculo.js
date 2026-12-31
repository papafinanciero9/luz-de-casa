'use strict';
const L=require('../docs/js/core.js'),A=require('assert');
A.equal(new Date(L.at('2026-12-31')).toISOString(),'2026-12-30T23:00:00.000Z');
A.equal(new Date(L.at('2026-07-01','08:30')).toISOString(),'2026-07-01T06:30:00.000Z');
for(const[d,n]of[['2026-03-29',23],['2026-10-25',25],['2026-06-01',24]])A.equal((L.at(L.addDays(d,1))-L.at(d))/L.H,n);
const base=[90,85,80,70,75,85,110,140,190,170,210,200,190,180,120,110,115,130,230,240,235,220,130,110].map(x=>x/1000);
const pr={'2026-12-30':base,'2026-12-31':base,'2027-01-01':base.map(x=>x*.8)},c=L.config();
const now=L.at('2026-12-31','20:31'),P=L.plan(pr,c,now);
// fuerza bruta del coche
let b=null;for(let s=L.at('2026-12-31','22:00');s+4.25*L.H<=L.at('2027-01-01','08:00');s+=9e5){const v=L.cost(P.ix.get,s,4.25,15);if(!b||v<b.v-1e-9)b={s,v}}
A.equal(P.items[0].start,b.s);A(Math.abs(P.items[0].cost-b.v*L.tax(c))<1e-9);
const am=L.plan({'2026-12-30':base,'2026-12-31':base},c,L.at('2026-12-31','10:00'));A(am.items[0].est);
c.potencia=4.6;const p2=L.plan(pr,c,now).items;for(const x of p2)for(const y of p2)if(x!==y&&x.start<y.end&&x.end>y.start)A(x.kw+y.kw+.3<=4.6);
c.aparatos[0].kwh=100;A(L.plan(pr,c,now).items[0].nofit);A.deepEqual(L.plan({},c,now).items,[]);
// lectura de la respuesta de Red Eléctrica: por horas, por cuartos de hora y con un día incompleto
const day=(d,n,m)=>Array.from({length:n},(_,i)=>({datetime:new Date(L.at(d)+i*m*6e4).toISOString(),value:100+i}));
const j={included:[{type:'PVPC',attributes:{values:[...day('2026-10-25',25,60),...day('2026-06-01',96,15),...day('2026-06-02',10,60)]}}]},r=L.pvpc(j);
A.deepEqual(Object.keys(r).sort(),['2026-06-01','2026-10-25']);A.equal(r['2026-10-25'].length,25);A.equal(r['2026-10-25'][3],.103);A.equal(r['2026-06-01'][0],.1015);A.deepEqual(L.pvpc({}),{});
// ESIOS: coma decimal, día de 25 horas, otro día o incompleto
const E=(d,n)=>({PVPC:Array.from({length:n},(_,i)=>({Dia:d,Hora:String(i),PCB:i?'1'+i+',5':'1.234,56'}))}),e25=L.esios(E('25/10/2026',25),'2026-10-25');
A.equal(e25.length,25);A.equal(e25[0],1.23456);A.equal(e25[2],.0125);A.equal(L.esios(E('25/10/2026',24),'2026-10-25'),null);A.equal(L.esios(E('01/06/2026',24),'2026-06-02'),null);A.equal(L.esios({message:'No hay datos'},'2026-06-01'),null);
// bono social: tope anual de kWh y fecha de fin
const f=[{inicio:'2026-01-01',fin:'2026-12-31',consumo:9522}],k=L.config({bono:42.5,bonoHasta:'2027-01-31',limite:4761},f,L.at('2027-01-31','12:00'));
A.equal(k.ef,21.25);A.equal(L.config({bono:42.5,bonoHasta:'2027-01-31'},[],L.at('2027-02-01','12:00')).bonoHoy,35);A.equal(L.config(null).bono,0);
// el histórico que viene con la app
const h=require('../docs/precios/historico.json');for(const d in h)A.equal(h[d].length,(L.at(L.addDays(d,1))-L.at(d))/L.H,d);
console.log('Cálculo: correcto');
