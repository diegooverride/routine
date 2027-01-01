import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyTracking,decodeTracking,ensureTrackingAnchors,effectiveRoutine,isComplete,canComplete,setCompletion,removeRoutineHistory,monthlyStats,progressTip} from '../src/tracking.ts';
const day=(y,m,d,h=12,min=0)=>new Date(y,m-1,d,h,min);
const daily={id:'daily',title:'Ler',days:[0,1,2,3,4,5,6],time:'08:00',duration:30,reminder:5,startsOn:'2027-01-01'};
const late={...daily,id:'late',title:'Estudar',time:'22:30',duration:120};
test('marcar/desfazer é idempotente, por ID e data; nunca futuro ou data não prevista',()=>{
  const now=day(2027,1,3,10),state=emptyTracking();
  const marked=setCompletion(state,daily,day(2027,1,2),true,now);
  assert.equal(isComplete(marked,daily.id,'2027-01-02'),true);
  assert.equal(setCompletion(marked,daily,day(2027,1,2),true,now),marked);
  assert.equal(isComplete(marked,daily.id,'2027-01-03'),false);
  assert.equal(setCompletion(marked,daily,day(2027,1,4),true,now),marked);
  assert.equal(setCompletion(marked,{...daily,days:[1]},day(2027,1,3),true,now),marked);
  const restored=decodeTracking(JSON.stringify(marked));
  const undone=setCompletion(restored,daily,day(2027,1,2),false,now);
  assert.equal(isComplete(undone,daily.id,'2027-01-02'),false);
  assert.equal(setCompletion(undone,daily,day(2027,1,2),false,now),undone);
});
test('mês conta planejadas e até agora, separa sem registro, aberto e futuras',()=>{
  const now=day(2027,1,3,10);
  let state=setCompletion(emptyTracking(),daily,day(2027,1,1),true,now);
  state=setCompletion(state,late,day(2027,1,3),true,now); // conclusão antecipada hoje
  assert.deepEqual(monthlyStats([daily,late],state,now,now),{
    plannedRoutines:2,planned:62,completed:2,open:1,unrecorded:3,future:56,due:6,successRate:33,archivedRoutines:0
  });
  const untouched=monthlyStats([late],emptyTracking(),now,day(2027,1,1,9));
  assert.equal(untouched.due,0);assert.equal(untouched.successRate,null);assert.equal(untouched.future,31);
});
test('aguarda fim do dia e da rotina que atravessa a meia-noite',()=>{
  const state=emptyTracking(),now=day(2027,1,2,0,10),m=monthlyStats([late],state,now,now);
  assert.equal(m.open,1);assert.equal(m.unrecorded,0);assert.equal(m.future,30);
  const after=monthlyStats([late],state,now,day(2027,1,2,1,0));
  assert.equal(after.open,0);assert.equal(after.unrecorded,1);
});
test('legado recebe âncora estável no primeiro uso, não inventa passado',()=>{
  const legacy={...daily,startsOn:undefined};
  const state=ensureTrackingAnchors(emptyTracking(),[legacy],day(2027,1,10));
  const unchanged=ensureTrackingAnchors(state,[legacy],day(2027,1,15));
  assert.equal(unchanged,state);assert.equal(effectiveRoutine(legacy,state,day(2027,1,15)).startsOn,'2027-01-10');
  assert.equal(canComplete(legacy,state,day(2027,1,9),day(2027,1,15)),false);
  const stats=monthlyStats([legacy],state,day(2027,1,15),day(2027,1,15));
  assert.equal(stats.planned,22);assert.equal(stats.unrecorded,5);assert.equal(stats.open,1);
});
test('histórico removido mantém só passado e hoje concluído, sem contar futuras',()=>{
  const now=day(2027,1,3,10);
  let state=setCompletion(emptyTracking(),daily,day(2027,1,1),true,now);
  const archived=removeRoutineHistory(state,daily,true,now);
  const stats=monthlyStats([],archived,now,now);assert.equal(stats.planned,2);assert.equal(stats.completed,1);assert.equal(stats.unrecorded,1);assert.equal(stats.future,0);assert.equal(stats.archivedRoutines,1);
  state=setCompletion(state,daily,day(2027,1,3),true,now);
  const withToday=removeRoutineHistory(state,daily,true,now);
  assert.equal(monthlyStats([],withToday,now,now).planned,3);
  assert.equal(monthlyStats([],withToday,now,now).completed,2);
  const erased=removeRoutineHistory(withToday,daily,false,now);
  assert.equal(monthlyStats([],erased,now,now).planned,0);assert.equal(Object.keys(erased.completed).length,0);
});
test('bissexto, mês futuro, mês vazio e meses anteriores têm denominador correto',()=>{
  const leap={...daily,startsOn:'2024-02-01'};
  assert.equal(monthlyStats([leap],emptyTracking(),day(2024,2,1),day(2024,3,1)).planned,29);
  assert.equal(monthlyStats([leap],emptyTracking(),day(2024,2,1),day(2024,3,1)).unrecorded,29);
  const future=monthlyStats([daily],emptyTracking(),day(2027,2,1),day(2027,1,2));
  assert.equal(future.future,28);assert.equal(future.successRate,null);
  const zero=monthlyStats([],emptyTracking(),day(2027,1,1),day(2027,1,1));
  assert.equal(zero.planned,0);assert.equal(zero.successRate,null);assert.ok(progressTip(zero).length>0);
});

test('datas locais em transição de horário mantêm o dia civil e deixam overnight aberto',()=>{
  const routine={...late,time:'23:30',duration:180,startsOn:'2027-03-13'};
  const during=monthlyStats([routine],emptyTracking(),day(2027,3,14),day(2027,3,14,0,30));
  assert.equal(during.open,1);assert.equal(during.unrecorded,0);
  const ended=monthlyStats([routine],emptyTracking(),day(2027,3,14),day(2027,3,14,5));
  assert.equal(ended.open,0);assert.equal(ended.unrecorded,1);
});
test('dados locais inválidos não são silenciosamente convertidos em histórico vazio',()=>{
  assert.throws(()=>decodeTracking('{"version":1,"anchors":{"broken":"2027-02-30"},"completed":{},"archives":[]}'));
  assert.throws(()=>decodeTracking('{"version":1,"anchors":{},"completed":{"x":false},"archives":[]}'));
});

test('snapshot de remoção interrompida recupera âncora e não duplica progresso ativo',()=>{
  const legacy={...daily,startsOn:undefined};
  const now=day(2027,1,5),state=ensureTrackingAnchors(emptyTracking(),[legacy],day(2027,1,1));
  const interrupted=removeRoutineHistory(state,legacy,true,now);
  const repaired=ensureTrackingAnchors(interrupted,[legacy],now);
  assert.equal(repaired.anchors[legacy.id],'2027-01-01');
  const stats=monthlyStats([legacy],repaired,now,now);
  assert.equal(stats.planned,31);assert.equal(stats.plannedRoutines,1);assert.equal(stats.archivedRoutines,0);
});
