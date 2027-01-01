import {test} from 'node:test';
import assert from 'node:assert/strict';
import {localDateKey,makeRoutine} from '../src/routines.ts';
// Node's strip-types runner must resolve the extension on this source import.
import {SUNDAY_FIRST,addLocalDays,weekStart,monthGrid,periodDays,shiftPeriod,occurrencesOn,civilDayOffset} from '../src/agenda.ts';
const date=(y,m,d)=>new Date(y,m-1,d,12);
const key=localDateKey;
const base={id:'a',title:'Ler',days:[1,2,3,4,5],time:'08:00',duration:30,reminder:5};
test('semana inicia domingo, três dias e navegação anual preservam datas civis',()=>{
  assert.deepEqual(SUNDAY_FIRST.map(d=>d.value),[0,1,2,3,4,5,6]);
  assert.equal(key(weekStart(date(2027,1,1))),'2026-12-27');
  assert.deepEqual(periodDays('three',date(2026,12,31)).map(key),['2026-12-31','2027-01-01','2027-01-02']);
  assert.equal(key(shiftPeriod('day',date(2026,12,31),1)),'2027-01-01');
  assert.equal(key(shiftPeriod('week',date(2027,1,1),1)),'2027-01-08');
  assert.equal(key(addLocalDays(date(2024,2,28),1)),'2024-02-29');
});
test('grade mensal inclui vizinhos, bissexto e mês de seis linhas; navegação limita dia',()=>{
  const grid=monthGrid(date(2027,1,1));
  assert.equal(grid[0].getDay(),0);assert.equal(grid.at(-1).getDay(),6);
  assert.equal(grid[0].getFullYear(),2026);
  assert.ok(monthGrid(date(2024,2,1)).some(d=>key(d)==='2024-02-29'));
  assert.equal(monthGrid(date(2027,5,1)).length,42);
  assert.equal(key(shiftPeriod('month',date(2024,1,31),1)),'2024-02-29');
  assert.equal(key(shiftPeriod('month',date(2026,12,31),1)),'2027-01-31');
});
test('ocorrências reais respeitam início, dias especiais e ordem sem duplicar registros',()=>{
  const daily={...base,id:'b',title:'Idiomas',days:[0,1,2,3,4,5,6],time:'07:00',startsOn:'2027-01-01'};
  const weekend={...base,id:'c',title:'Caminhar',days:[0,6],time:'09:00',startsOn:'2027-01-02'};
  const late={...base,id:'d',title:'Escrever',startsOn:'2027-01-04',time:'22:30',duration:105};
  const all=[base,daily,weekend,late], today=date(2027,1,1);
  assert.equal(occurrencesOn(all,date(2026,12,31),today).length,0);
  assert.deepEqual(occurrencesOn(all,date(2027,1,1),today).map(o=>o.routine.id),['b','a']);
  assert.deepEqual(occurrencesOn(all,date(2027,1,2),today).map(o=>o.routine.id),['b','c']);
  assert.deepEqual(occurrencesOn(all,date(2027,1,3),today).map(o=>o.routine.id),['b','c']);
  const mon=occurrencesOn(all,date(2027,1,4),today);
  assert.deepEqual(mon.map(o=>o.routine.id),['b','a','d']);
  assert.equal(mon[2].key,'d@2027-01-04');
  assert.equal(civilDayOffset(mon[2].start,mon[2].end),1);
  assert.equal(mon[2].end.getHours(),0);assert.equal(mon[2].end.getMinutes(),15);
  assert.equal(all.length,4);
});
test('nova rotina guarda primeira ocorrência futura; legado não ganha passado inventado',()=>{
  const draft={title:'Domingo',days:[0],time:'09:00',duration:30,reminder:5};
  const created=makeRoutine(draft,new Date(2027,0,3,10));
  assert.equal(created.startsOn,'2027-01-10');
  assert.equal(occurrencesOn([created],date(2027,1,3),date(2027,1,3)).length,0);
  assert.equal(occurrencesOn([created],date(2027,1,10),date(2027,1,3)).length,1);
  assert.equal(occurrencesOn([base],date(2026,12,31),date(2027,1,1)).length,0);
});
