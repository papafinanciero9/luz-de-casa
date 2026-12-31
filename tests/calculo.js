'use strict';
const L=require('../docs/js/core.js'),A=require('assert');
A.equal(new Date(L.at('2026-12-31')).toISOString(),'2026-12-30T23:00:00.000Z');
A.equal(new Date(L.at('2026-07-01','08:30')).toISOString(),'2026-07-01T06:30:00.000Z');
for(const[d,n]of[['2026-03-29',23],['2026-10-25',25],['2026-06-01',24]])A.equal((L.at(L.addDays(d,1))-L.at(d))/L.H,n);
const base=[90,85,80,70,75,85,110,140,190,170,210,200,190,180,120,110,115,130,230,240,235,220,130,110].map(x=>x/1000);
const pr={'2026-12-30':base,'2026-12-31':base,'2027-01-01':base.map(x=>x*.8)},c=L.config();
const now=L.at('2026-12-31','20:31'),P=L.plan(pr,c,now);
// fuerza bruta del coche
let b=null;for(let s=L.at('2026-12-31','20:45');s+4.25*L.H<=L.at('2027-01-02');s+=9e5){const v=L.cost(P.ix.get,s,4.25,15);if(!b||v<b.v-1e-9)b={s,v}}
A.equal(P.items[0].start,b.s);A(Math.abs(P.items[0].cost-b.v*L.tax(c))<1e-9);
const am=L.plan({'2026-12-30':base,'2026-12-31':base},c,L.at('2026-12-31','10:00'));A(am.items[0].est);
c.potencia=4.6;const p2=L.plan(pr,c,now).items;for(const x of p2)for(const y of p2)if(x!==y&&x.start<y.end&&x.end>y.start)A(x.kw+y.kw+.3<=4.6);
c.aparatos[0].finde=false;c.aparatos[0].kwh=100;A(L.plan(pr,c,now).items[0].nofit);A.deepEqual(L.plan({},c,now).items,[]);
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
// horario del coche: entre semana de 16 a 7 y el fin de semana entero (el 2 de enero de 2027 es sábado)
{const car=o=>L.config(o).aparatos[0],C=L.config(),P1=n=>Object.fromEntries(Array.from({length:12},(_,i)=>L.addDays(n,-i)).map(d=>[d,base.map((p,h)=>h>10&&h<16?p*.2:p)]));
const go=(last,d,h)=>L.plan(P1(last),C,L.at(d,h)).items[0],when=i=>L.parts(i.start).d+' '+L.hm(i.start);
let i=go('2027-01-02','2027-01-01','20:31');A(when(i)>='2027-01-02 07:00'&&when(i)<'2027-01-02 16:00','viernes noche: sábado a mediodía, '+when(i));A.equal(i.est,false);
i=go('2027-01-04','2027-01-03','20:31');A(i.end<=L.at('2027-01-04','07:00'),'domingo noche: antes del lunes a las 7');A.equal(i.est,false);
i=go('2027-01-12','2027-01-11','20:31');A(i.start>=L.at('2027-01-11','20:31')&&i.end<=L.at('2027-01-12','07:00'));
i=go('2027-01-04','2027-01-04','08:00');A(i.start>=L.at('2027-01-04','16:00')&&i.end<=L.at('2027-01-05','07:00'),'lunes por la mañana: desde las 16');
i=go('2027-01-02','2027-01-02','09:00');A.equal(L.parts(i.start).d,'2027-01-02');A.equal(i.est,false);
A.deepEqual([car({aparatos:[{id:'coche',from:'22:00',to:'08:00'}]}).from,car({aparatos:[{id:'coche',from:'22:00',to:'08:00',finde:false}]}).from,car({aparatos:[{id:'coche',from:'20:00',to:'08:00'}]}).from],['16:00','22:00','20:00']);
// festivos nacionales: fijos y Viernes Santo
for(const d of['2027-01-01','2027-01-06','2026-04-03','2027-03-26','2028-04-14','2029-03-30','2027-05-01','2027-10-12','2027-12-08','2027-12-25'])A(L.festivo(d),d);
for(const d of['2027-01-07','2027-03-25','2027-03-29','2027-03-19','2026-12-24'])A(!L.festivo(d),d);
i=go('2027-01-06','2027-01-05','20:31');A(when(i)>='2027-01-06 07:00','víspera de Reyes: a mediodía del 6');A.equal(i.est,false);
i=go('2027-01-07','2027-01-06','20:31');A(i.end<=L.at('2027-01-07','07:00'),'noche de Reyes: antes de las 7');
// fin de semana con cambio de hora
i=L.plan(Object.fromEntries(Array.from({length:8},(_,k)=>L.addDays('2026-10-25',-k)).map(d=>[d,Array.from({length:d==='2026-10-25'?25:24},(_,h)=>.1+h/1000)])),C,L.at('2026-10-24','20:31')).items[0];A(i.start>=L.at('2026-10-24','20:31'));A.equal(i.end-i.start,4.25*L.H);}
console.log('Cálculo: correcto');
