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
// luz o gasolina
{const near=(x,y,e,m)=>A(Math.abs(x-y)<=e,(m||'')+' '+x),ch=(f,de,kwh,o={})=>({f,h:'03:00',c:'ebro-s800',de,a:100,kwh,eur:.5,...o});
const c=L.config({pct:20}),car=L.elegido(c);near(L.km(c,car,20,100),18.3*.8/18*100,1e-9);near(L.gasolina(c,car,20,100),L.km(c,car,20,100)*.08*1.44,1e-9);near(L.tope(c),8*1.44/(18*L.factor(c)),1e-9);near(L.factor(c),1.12,.001);
A.equal(L.tope(L.config({coches:[{id:'z',n:'Z',neta:60,kw:7}]})),Infinity,'un eléctrico puro no compara');
const caro=Object.fromEntries(Object.entries(pr).map(([d,p])=>[d,p.map(x=>x*12)]));A(L.ideas(caro,c,now).some(x=>/mejor la gasolina/.test(x.t)));A(!L.ideas(pr,c,now).some(x=>/mejor la gasolina/.test(x.t)));
// hora límite: dentro del plazo, el más barato por fuerza bruta; si no llega, hasta dónde; y caduca
const M=L.at('2027-01-01','07:00'),q=L.config({pct:20,meta:{pct:80,at:M}},[],now),i=L.plan(pr,q,now).items[0];A.equal(q.hasta,80);near(q.aparatos[0].kwh,18.3*.6*1.12,.02);A(i.end<=M&&i.start>=now);
let b=null;for(let s=L.at('2026-12-31','20:45');s+i.h*L.H<=M;s+=9e5){const v=L.cost(L.index(pr).get,s,i.h,q.aparatos[0].kwh);if(!b||v<b.v-1e-9)b={s,v}}A.equal(i.start,b.s);
const e=L.plan(pr,L.config({pct:20,meta:{pct:100,at:L.at('2026-12-31','22:31')}},[],now),now).items[0];A(e.nofit);A(e.llega>50&&e.llega<56,'llega '+e.llega);
A.equal(L.config({meta:{pct:80,at:now-1}},[],now).meta,null);A.equal(L.plan(pr,L.config({pct:85,meta:{pct:80,at:M}},[],now),now).items[0].sobra,true);
const lab=L.at('2027-01-04','14:00'),pl={'2027-01-03':base,'2027-01-04':base,'2027-01-05':base},z=L.plan(pl,L.config({pct:60,meta:{pct:80,at:L.at('2027-01-05','07:00')}},[],lab),lab).items[0];A(z.start>=L.at('2027-01-04','16:00'),'en casa desde las 16');
// gasto diario aprendido, y esperar solo si la batería aguanta y compensa
const u=L.uso(L.config({dia:50,cargas:[ch('2026-12-01',60,8),ch('2026-12-03',60,8),ch('2026-12-05',60,8),ch('2026-12-07',60,8)]}));near(u.v,20,.01);A.equal(u.n,3);A.equal(L.uso(L.config()),null);A.equal(L.uso(L.config({dia:15})).v,15);
const wk=Object.fromEntries(Array.from({length:15},(_,k)=>L.addDays('2027-01-15',-k)).map(d=>[d,base.map(p=>[0,6].includes(new Date(d+'T12:00Z').getUTCDay())?p*.3:p)])),vi=L.at('2027-01-14','20:31'),ev=o=>{const c=L.config(o,[],vi);return L.espera(L.plan(wk,c,vi),c,vi)};
const w=ev({pct:60,dia:15});A(w.esperar,'espera al sábado');A(L.parts(w.i.start).d>='2027-01-16');A(w.queda>=10&&w.ahorro>.15&&w.i.est);A.equal(ev({pct:20,dia:15}).esperar,false);A.equal(ev({pct:20,dia:15}).dias,0);A.equal(ev({pct:60}).falta,true);A.equal(ev({pct:60,dia:15,meta:{pct:80,at:vi+9e6*4}}),null);
// resumen del mes, parte de la factura y salud
const R=L.config({cargas:[ch('2026-12-31',20,16),ch('2026-12-30',80,5,{eur:null}),ch('2027-01-01',50,10)]}),x=L.index({...pr,'2026-12-29':base}),m=L.mes(R,x,'2026-12');A.equal(m.n,2);near(m.kwh,21,1e-9);near(m.eur,.5,1e-9);near(m.pag,16,1e-9);near(m.km,L.km(c,car,20,100)+L.km(c,car,80,100),1e-9);near(m.gas,L.gasolina(R,car,20,100)-.5,1e-9);
const g=(d,h)=>L.cost(x.get,L.at(d,h),16/3.7,16);near(m.llegar,.5*(g('2026-12-30','16:00')/g('2026-12-31','03:00')-1),1e-9);
A.equal(L.cuota(R,[{inicio:'2026-11-20',fin:'2026-12-20',consumo:400}]),null);near(L.cuota(R,[{inicio:'2026-12-28',fin:'2027-01-20',consumo:100}]).p,31,1e-9);
const hs=(k,n=20)=>L.salud(L.config({cargas:Array.from({length:n},(_,i)=>{const de=i%2?80:30;return ch(L.addDays('2026-03-01',i*9),de,18.3*(100-de)/100*(de===80?1.37:1.12)*(1+k*i/n))})}));
A.equal(hs(0).tipo,'bien');near(hs(0).p,0,1);A.equal(hs(-.2).tipo,'baja');A.equal(hs(.2).tipo,'sube');A.equal(hs(0,4).faltan,6);}
/* autonomía aprendida y viajes */
{const near=(a,b,e)=>A(Math.abs(a-b)<=e,a+' y '+b),le=(f,p,k,o={})=>({f,h:'18:41',c:'ebro-s800',p,k,...o}),K=(l,o={})=>L.config({lect:l,...o}),e=c=>L.consumo(c,L.elegido(c));
near(e(K([])),18,1e-9);const c=K([le('2027-01-01',68,64)],{pct:68});near(e(c),18.3*68/64,1e-9);near(L.viaje(c,40).lleno,94.118,.01);near(L.km(c,L.elegido(c),0,68),64,1e-9);
const v=L.viaje(c,40);near(v.hay,64,1e-9);near(v.sobra,24,1e-9);A.equal(v.pct,53);near(L.viaje(c,120).fuera,25.88,.01);A.equal(L.viaje(c,120).pct,100);
/* lo reciente manda; un mes pasado usa sus lecturas; otro coche y lecturas imposibles no cuentan */
const y=K([le('2026-07-01',100,120),le('2026-07-03',50,60),le('2027-01-01',100,90)]);near(L.viaje(y,1).lleno,90,.5);near(L.km(y,L.elegido(y),0,100,'2026-07-02'),120,.5);
A.equal(K([le('2027-01-01',5,4),le('2027-01-01',101,90),le('x',50,40),le('2027-01-01',50,0),null]).lect.length,0);near(e(K([le('2027-01-01',50,90,{c:'otro'})])),18,1e-9);
/* el viaje guardado recalcula el % si cambia la autonomía, y con batería de sobra no hay carga */
const M={km:40,at:L.at('2027-01-02','07:00')},n=L.at('2027-01-01','20:31');A.equal(L.config({meta:M,pct:20},[],n).hasta,Math.ceil(40*18/18.3+10));A.equal(L.config({meta:M,pct:20,lect:c.lect},[],n).hasta,53);A(L.config({meta:M,pct:68,lect:c.lect},[],n).aparatos[0].sobra);A.equal(L.config(JSON.parse(JSON.stringify(L.config({meta:M},[],n))),[],n).meta.km,40);
const S=(a,k)=>Array.from({length:5},(_,i)=>le(L.addDays(a,i*3),80,k*.8)),r=L.rango(K([...S('2026-01-02',100),...S('2026-07-02',115),...S('2027-01-02',88)]));near(r.anyo,-12,1);A.equal(r.peor.m,'2027-01');A.equal(r.mejor.m,'2026-07');A.equal(r.M.length,3);A.equal(L.rango(K([])).n,0);}
/* ¿te va bien? cada no descarta ese rato y propone el siguiente más barato; el sí lo deja fijo */
{const near=(a,b,e)=>A(Math.abs(a-b)<=e,a+' y '+b),H=L.H,d=['2027-01-01','2027-01-02','2027-01-03','2027-01-04','2027-01-05'],now=L.at(d[0],'20:31'),pr={};d.slice(0,2).forEach(x=>pr[x]=Array.from({length:24},(_,h)=>.1+.05*Math.abs(h-13)/13));
const P=(o,t=now)=>L.plan(pr,L.config(o,[],t),t).items[0];let no=[],ant=0;const vistos=[];
for(let k=0;k<12;k++){const i=P({pct:60,no});A(!i.nofit);A(no.every(([a,b])=>i.end<=a||i.start>=b),'no repite');if(!i.est){A(i.cost>=ant-1e-9,'cada vez más cara');ant=i.cost;}vistos.push(i.start);no=[...no,[i.start,i.end]];}
A.equal(new Set(vistos).size,12);A.equal(L.hm(vistos[0]).slice(0,2),'12');A(vistos.some(t=>t>=L.at(d[2])),'pasa al día siguiente');
const c=P({pct:60,cita:{s:L.at(d[1],'09:00'),e:L.at(d[1],'11:15')}});A(c.cita&&!c.est);A.equal(L.hm(c.start),'09:00');near(c.cost,L.cost(L.index(pr).get,c.start,c.h,c.a.kwh)*L.tax(L.config({})),1e-9);
A.equal(P({pct:60,cita:{s:now-3*H,e:now-H}}).cita,undefined,'caduca');A(P({pct:60,cita:{s:now-H,e:now+H}}).cita,'en marcha');A.equal(L.config({cita:{s:now-60*H,e:now-50*H}},[],now).cita,null);A.equal(L.config({no:[[now-2*H,now-H],[3],null,['a',1]]},[],now).no.length,0);
const M={pct:80,at:L.at(d[1],'07:00')};A.equal(P({pct:60,meta:M,no:[[now-H,M.at]]}).bloq,true);const m=P({pct:60,meta:M,no:[[L.at(d[1],'04:00'),M.at]]});A(m.end<=L.at(d[1],'04:00'));
const any={aparatos:[{id:'coche',kw:3.7,from:'00:00',to:'00:00'}],pct:60},q=P(any);A(P({...any,no:[[q.start,q.end]]}).start!==q.start);A.equal(P({...any,no:[[now-H,now+72*H]]}).bloq,true);
A.equal(L.espera({items:[c]},L.config({pct:60,dia:10}),now),null);A(!L.ideas(pr,L.config({pct:60,cita:{s:c.start,e:c.end}},[],now),now).some(x=>/fuera de tu horario|Partir|espera/.test(x.t+x.x)));}
console.log('Cálculo: correcto');
