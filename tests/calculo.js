'use strict';
const L=require('../docs/js/core.js'),A=require('assert');
A.equal(new Date(L.at('2026-12-31')).toISOString(),'2026-12-30T23:00:00.000Z');
A.equal(new Date(L.at('2026-07-01','08:30')).toISOString(),'2026-07-01T06:30:00.000Z');
for(const[d,n]of[['2026-03-29',23],['2026-10-25',25],['2026-06-01',24]])A.equal((L.at(L.addDays(d,1))-L.at(d))/L.H,n);
const base=[90,85,80,70,75,85,110,140,190,170,210,200,190,180,120,110,115,130,230,240,235,220,130,110].map(x=>x/1000);
const pr={'2026-12-30':base,'2026-12-31':base,'2027-01-01':base.map(x=>x*.8)},c=L.config();c.aparatos[0].kwh=15;
const now=L.at('2026-12-31','20:31'),P=L.plan(pr,c,now);
// fuerza bruta del coche
let b=null;for(let s=L.at('2026-12-31','20:45');s+4.25*L.H<=L.at('2027-01-02');s+=9e5){const v=L.cost(P.ix.get,s,4.25,15);if(!b||v<b.v-1e-9)b={s,v}}
A.equal(P.items[0].start,b.s);A(Math.abs(P.items[0].cost-b.v*L.tax(c))<1e-9);
const am=L.plan({'2026-12-30':base,'2026-12-31':base},c,L.at('2026-12-31','10:00'));A(am.items[0].est);
A.equal(P.items.length,1);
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
{const car=o=>L.config(o).aparatos[0],C=(x=>(x.aparatos[0].kwh=15,x))(L.config()),P1=n=>Object.fromEntries(Array.from({length:12},(_,i)=>L.addDays(n,-i)).map(d=>[d,base.map((p,h)=>h>10&&h<16?p*.2:p)]));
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
// del % de batería a los kWh del cargador, y lo que aprende de cada carga
{const near=(a,b,e,m)=>A(Math.abs(a-b)<=e,(m||'')+' '+a),k=(cargas,pct)=>L.config({pct,cargas}).aparatos[0].kwh,ch=(de,kwh,d='01')=>({f:'2027-01-'+d,h:'03:00',c:'ebro-s800',de,a:100,kwh});
const d=L.config();A.equal(L.elegido(d).neta,18.3);near(k([],80),18.3*.2*1.12,.01,'sin datos');near(k([],0),20.5,.01);
near(k([ch(80,5)],80),5,.05,'una carga igual manda');A(k([ch(80,5)],20)>k([],20)&&k([ch(80,5)],20)<18.3*.8*1.25,'y corrige poco lo lejano');
near(k([...Array.from({length:20},(_,i)=>ch(20,16.4,String(i+1).padStart(2,'0'))),ch(80,5)],80),5,.05,'muchas lejanas no la tapan');near(k([ch(50,10),ch(50,11,'02')],50),10.5,.1,'media');
const o=L.config({aparatos:[{id:'coche',kw:4.6,kwh:15,from:'22:00',to:'08:00'}]});A.equal(o.coches[0].kw,4.6);A.equal(o.aparatos[0].kw,4.6);A.equal(o.aparatos[0].from,'16:00');
const n=L.config({coches:[...o.coches,{id:'x',n:'Nuevo',neta:60,kw:7.4,hasta:80}],coche:'x',pct:90,cargas:[ch(80,5)]});A.equal(n.pct,79);A.equal(n.aparatos[0].kw,7.4);near(n.aparatos[0].kwh,60*.01*1.12,.01,'no mezcla coches');
A.equal(L.config({cargas:[{f:'x'},null,{...ch(80,5),a:70},ch(10,-1)]}).cargas.length,0);A.deepEqual(L.config(JSON.parse(JSON.stringify(n))).coches,n.coches);}
// las copias con electrodomésticos se quedan solo con el coche, aunque estuviera apagado o no fuera el primero
{const o=L.config({potencia:4.6,aparatos:[{id:'lavadora',n:'Lavadora',kwh:.9,h:2,kw:2,from:'08:00',to:'22:00',on:true},{id:'coche',kw:7.4,from:'20:00',to:'08:00',finde:false,on:false}]});
A.deepEqual(o.aparatos.map(a=>[a.id,a.kw,a.from,a.to,a.finde]),[['coche',7.4,'20:00','08:00',false]]);A.equal(L.config({aparatos:[{id:'secadora'}]}).aparatos[0].from,'16:00');
A.equal(L.aviso(pr,L.config(),now).split('\n').filter(x=>/^\S+: /.test(x)).length,1);
// subir o bajar mañana solo se dice si concuerda con la hora elegida
for(const f of[.7,1.4]){const q={...pr,'2027-01-01':base.map(x=>x*f)},Q=L.plan(q,L.config(),now),d=L.parts(Q.items[0].start).d;for(const x of L.ideas(q,L.config(),now,Q))if(/sube|baja un/.test(x.t))A.equal(d,/sube/.test(x.t)?'2026-12-31':'2027-01-01');}}
console.log('Cálculo: correcto');
