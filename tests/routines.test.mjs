import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validate,nextStart,endAt,makeIcs,dayLabel,makeRoutine,parseDurationMinutes,ROUTINE_PRESETS,draftFromPreset} from '../src/routines.ts';
const base={title:'Ler, estudar; café',days:[1,3,5],time:'08:00',duration:30,reminder:5};
test('rejeita dados inválidos',()=>{for(const invalid of [{title:''},{days:[]},{time:'24:00'},{duration:0},{reminder:-1}])assert.ok(validate({...base,...invalid}));assert.equal(validate(base),undefined);});
test('segunda, quarta e sexta, sem criar série no passado',()=>{let n=nextStart(base,new Date(2027,0,1,9));assert.equal(n.getDay(),1);assert.equal(n.getHours(),8);assert.equal(endAt(n,30).getMinutes(),30);});
test('atividade diária ou mesmo dia',()=>{assert.equal(nextStart({...base,days:[0,1,2,3,4,5,6]},new Date(2027,0,1,7)).getDate(),1);assert.equal(nextStart({...base,days:[0,1,2,3,4,5,6]},new Date(2027,0,1,9)).getDate(),2);});
test('arquivo calendário contém regra, alarme e caracteres escapados',()=>{const s=makeIcs(makeRoutine(base),new Date(2027,0,1,9));assert.match(s,/DTSTART:20270104T080000/);assert.match(s,/DTEND:20270104T083000/);assert.match(s,/RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR/);assert.match(s,/TRIGGER:-PT5M/);assert.match(s,/SUMMARY:Ler\\, estudar\\; café/);assert.ok(s.endsWith('END:VCALENDAR\r\n'));});
test('rótulos e todos os dias',()=>{assert.equal(dayLabel([1,2,3,4,5]),'Segunda a sexta');assert.equal(dayLabel([0,1,2,3,4,5,6]),'Todos os dias');assert.equal(dayLabel([1,3,5]),'Seg · Qua · Sex');});

test('duração personalizada aceita apenas minutos inteiros de 1 a 1440',()=>{
  for (const invalid of ['', '0', '-10', '2.5', '1441', '1e2', 'dez', 'Infinity']) assert.equal(parseDurationMinutes(invalid),undefined);
  for (const [raw,expected] of [['1',1],['37',37],['1440',1440],[' 20 ',20]]) assert.equal(parseDurationMinutes(raw),expected);
  const draft={...base,duration:parseDurationMinutes('37')};
  assert.equal(validate(draft),undefined);
  assert.match(makeIcs(makeRoutine(draft),new Date(2027,0,1,9)),/DTEND:20270104T083700/);
});
test('presets são rascunhos editáveis e não modificam a origem',()=>{
  assert.deepEqual(ROUTINE_PRESETS.map(p=>p.duration),[30,20,15]);
  for (const preset of ROUTINE_PRESETS) { const draft=draftFromPreset(preset); assert.equal(validate(draft),undefined); assert.equal(draft.duration,preset.duration); draft.days.push(0); assert.notEqual(draft.days.length,preset.days.length); assert.equal('id' in draft,false); }
});
