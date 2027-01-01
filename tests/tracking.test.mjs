import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chartSpec,trendPoints,trendSegments} from '../src/chartData.ts';
import {occurrencesOn} from '../src/agenda.ts';
import {makeIcs,nextRoutineStart} from '../src/routines.ts';
import {emptyTracking,decodeTracking,ensureTrackingAnchors,effectiveRoutine,isComplete,canComplete,setCompletion,removeRoutineHistory,monthlyStats,progressTip,reviseRoutine,weeklyProgress,monthlyTrend} from '../src/tracking.ts';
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

test('edição mantém check-ins e horários históricos, muda apenas previsões futuras',()=>{
  const now=day(2027,1,3,10),state=setCompletion(emptyTracking(),daily,now,true,now);
  const revised=reviseRoutine({...daily,exported:true},{title:'Leitura nova',days:[1,3,5],time:'09:30',duration:25,reminder:10},state,now);
  assert.equal(revised.id,daily.id);assert.equal(revised.startsOn,'2027-01-04');assert.equal(revised.revisions.length,1);
  assert.equal(revised.exported,false);assert.equal(revised.calendarUpdateNeeded,true);
  assert.equal(occurrencesOn([revised],now,now)[0].routine.title,'Ler');
  assert.equal(occurrencesOn([revised],day(2027,1,4),now)[0].routine.title,'Leitura nova');
  assert.equal(isComplete(state,revised.id,'2027-01-03'),true);
  const stats=monthlyStats([revised],state,now,now);
  assert.equal(stats.planned,15);assert.equal(stats.completed,1);assert.equal(stats.unrecorded,2);assert.equal(stats.plannedRoutines,1);
  const again=reviseRoutine(revised,{title:'Leitura final',days:[0,1,2,3,4,5,6],time:'12:00',duration:30,reminder:5},state,now);
  assert.equal(again.revisions.length,1);assert.equal(again.startsOn,'2027-01-04');
  assert.match(makeIcs(again,now),/DTSTART:20270104T120000/);
  const history=removeRoutineHistory(state,again,true,now);
  assert.equal(monthlyStats([],history,now,now).planned,3);
  assert.equal(monthlyStats([],history,now,now).completed,1);
  assert.equal(monthlyStats([],removeRoutineHistory(history,again,false,now),now,now).planned,0);
});
test('edição antes do primeiro horário pode valer hoje, não cria passado e é reversível só pelo editor',()=>{
  const now=day(2027,1,3,6),state=emptyTracking();
  const revised=reviseRoutine(daily,{title:'Ler',days:[0,1,2,3,4,5,6],time:'09:00',duration:30,reminder:5},state,now);
  assert.equal(revised.startsOn,'2027-01-03');assert.equal(revised.revisions[0].endsOn,'2027-01-02');
  assert.equal(occurrencesOn([revised],day(2027,1,2),now)[0].routine.time,'08:00');
  assert.equal(occurrencesOn([revised],now,now)[0].routine.time,'09:00');
  assert.equal(reviseRoutine(revised,revised,state,now),revised);
  const legacy=ensureTrackingAnchors(state,[{...daily,startsOn:undefined}],now);
  const old=reviseRoutine({...daily,startsOn:undefined},{...daily,title:'Novo'},legacy,now);
  assert.equal(old.revisions.length,0);assert.equal(occurrencesOn([old],day(2027,1,2),now).length,0);
});
test('dicas contextuais só reconhecem títulos simples e não inferem categorias sensíveis',()=>{
  const now=day(2027,1,3),stats=monthlyStats([daily],emptyTracking(),now,now);
  assert.match(progressTip(stats,[{...daily,title:'Ler um livro'}]),/páginas/);
  assert.match(progressTip(stats,[{...daily,title:'Duolingo'}]),/idioma/);
  assert.equal(progressTip(stats,[{...daily,title:'Leitura sobre medicação'}]),progressTip(stats));
});

test('gráficos semanais somam exatamente os totais mensais e não tratam futuro como falha',()=>{
  const now=day(2027,1,3,10),state=setCompletion(emptyTracking(),daily,now,true,now);
  const revised=reviseRoutine(daily,{...daily,title:'Ler depois',days:[1,3,5]},state,now);
  const weeks=weeklyProgress([revised,late],state,now,now),month=monthlyStats([revised,late],state,now,now);
  assert.equal(weeks[0].label,'01–02');assert.equal(weeks[1].label,'03–09');assert.equal(weeks[1].partial,true);
  for(const field of ['planned','due','completed','open','unrecorded','future'])assert.equal(weeks.reduce((sum,w)=>sum+w.stats[field],0),month[field]);
  assert.ok(weeks.slice(2).every(w=>w.stats.due===0&&w.stats.successRate===null));
  const trend=monthlyTrend([revised,late],state,now,now);
  assert.deepEqual(trend.map(t=>t.month),['2026-11','2026-12','2027-01']);
  assert.equal(trend[0].stats.successRate,null);assert.equal(trend[1].stats.successRate,null);
  assert.deepEqual(trend[2].stats,month);assert.equal(trend[2].partial,true);
  const archived=removeRoutineHistory(state,revised,true,now);
  const history=weeklyProgress([],archived,now,now);
  assert.equal(history.reduce((n,w)=>n+w.stats.completed,0),1);
  assert.equal(history.reduce((n,w)=>n+w.stats.planned,0),3);
});
test('gráficos respeitam fevereiro bissexto, legado, dias overnight e meses sem dados',()=>{
  const leap=day(2024,2,29),state=emptyTracking(),routine={...daily,startsOn:'2024-02-01'};
  const weeks=weeklyProgress([routine],state,leap,leap);
  assert.equal(weeks.at(-1).end,'2024-02-29');assert.equal(weeks.reduce((n,w)=>n+w.stats.planned,0),29);
  const now=day(2027,3,14,0,30),overnight={...late,time:'23:30',duration:180,startsOn:'2027-03-13'};
  assert.equal(weeklyProgress([overnight],state,now,now).reduce((n,w)=>n+w.stats.open,0),1);
  const anchor=ensureTrackingAnchors(state,[{...daily,startsOn:undefined}],now);
  const trend=monthlyTrend([{...daily,startsOn:undefined}],anchor,now,now);
  assert.equal(trend[0].stats.planned,0);assert.equal(trend[1].stats.planned,0);assert.equal(trend[2].stats.planned,18);
  assert.ok(weeklyProgress([],state,now,now).every(w=>w.stats.successRate===null));
});

test('modelos de exportação e visualização têm os mesmos dados agregados, sem título ou ID de rotina',()=>{
  const now=day(2027,1,3,10),routine={...daily,id:'private-id',title:'private-title'},state=setCompletion(emptyTracking(),routine,now,true,now);
  const stats=monthlyStats([routine],state,now,now);
  const distribution=chartSpec('distribution',stats,[routine],state,now,now);
  assert.equal(distribution.rows[0].denominator,31);
  assert.deepEqual(distribution.rows[0].parts.map(p=>p.count),[1,0,2,28]);
  assert.equal(distribution.legend.reduce((n,p)=>n+p.count,0),31);
  const weeks=chartSpec('weeks',stats,[routine],state,now,now);
  assert.equal(weeks.rows.reduce((n,w)=>n+w.denominator,0),3);
  const trend=chartSpec('trend',stats,[routine],state,now,now);
  assert.equal(trend.rows[0].value,'—');assert.equal(trend.rows[2].value,'33%');
  for(const spec of [distribution,weeks,trend]){assert.equal(spec.fileMonth,'2027-01');assert.ok(!JSON.stringify(spec).includes('private-title'));assert.ok(!JSON.stringify(spec).includes('private-id'));}
  const empty=monthlyStats([],emptyTracking(),now,now);
  assert.equal(chartSpec('distribution',empty,[],emptyTracking(),now,now).rows[0].value,'—');
  assert.equal(chartSpec('trend',empty,[],emptyTracking(),now,now).rows[2].value,'—');
});

test('evolução usa coordenadas proporcionais, zero verdadeiro e lacunas sem linhas inventadas',()=>{
  const now=day(2027,1,3,10),r={...daily,startsOn:'2026-11-01'};
  const state=setCompletion(emptyTracking(),r,now,true,now);
  const spec=chartSpec('trend',monthlyStats([r],state,now,now),[r],state,now,now);
  const points=trendPoints(spec.rows,300,100);
  assert.deepEqual(points.slice(0,2),[{x:50,y:100},{x:150,y:100}]);
  assert.equal(points[2].x,250);assert.ok(Math.abs(points[2].y-100*2/3)<1e-9);
  assert.equal(trendSegments(points).length,2);
  const gap=spec.rows.map((row,i)=>i===1?{...row,denominator:0}:row);
  const gapPoints=trendPoints(gap,300,100);
  assert.equal(gapPoints[1].y,null);assert.equal(trendSegments(gapPoints).length,0);
  const empty=chartSpec('trend',monthlyStats([],emptyTracking(),now,now),[],emptyTracking(),now,now);
  assert.ok(trendPoints(empty.rows,300,100).every(p=>p.y===null));assert.equal(trendSegments(trendPoints(empty.rows,300,100)).length,0);
});
