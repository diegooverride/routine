import { DAYS, endAt, localDateKey, validate, type Day, type Routine } from './routines.ts';

export const AGENDA_VIEWS = [
  {key:'list',label:'Lista'}, {key:'day',label:'Dia'}, {key:'three',label:'3 dias'},
  {key:'week',label:'Semana'}, {key:'month',label:'Mês'},
] as const;
export type AgendaView = (typeof AGENDA_VIEWS)[number]['key'];
export type TemporalView = Exclude<AgendaView,'list'>;
export const SUNDAY_FIRST = [DAYS[6],...DAYS.slice(0,6)];

/** Work at local noon so civil-date navigation is not altered by DST at midnight. */
export function localDay(date:Date):Date {
  return new Date(date.getFullYear(),date.getMonth(),date.getDate(),12,0,0,0);
}
export function addLocalDays(date:Date, amount:number):Date {
  const next=localDay(date); next.setDate(next.getDate()+amount); return next;
}
export function weekStart(date:Date):Date { return addLocalDays(date,-date.getDay()); }
export function monthStart(date:Date):Date { return new Date(date.getFullYear(),date.getMonth(),1,12); }
export function monthGrid(date:Date):Date[] {
  const first=monthStart(date), initial=weekStart(first);
  const length=new Date(first.getFullYear(),first.getMonth()+1,0,12).getDate();
  const cells=Math.ceil((first.getDay()+length)/7)*7;
  return Array.from({length:cells},(_,i)=>addLocalDays(initial,i));
}
export function periodDays(view:TemporalView, anchor:Date):Date[] {
  if(view==='month')return monthGrid(anchor);
  const start=view==='week'?weekStart(anchor):localDay(anchor);
  const length=view==='week'?7:view==='three'?3:1;
  return Array.from({length},(_,i)=>addLocalDays(start,i));
}
export function shiftPeriod(view:TemporalView, anchor:Date, direction:-1|1):Date {
  if(view==='month'){
    const first=new Date(anchor.getFullYear(),anchor.getMonth()+direction,1,12);
    const last=new Date(first.getFullYear(),first.getMonth()+1,0,12).getDate();
    first.setDate(Math.min(anchor.getDate(),last));return first;
  }
  return addLocalDays(anchor,direction*(view==='week'?7:view==='three'?3:1));
}
export function periodLabel(view:TemporalView, anchor:Date):string {
  if(view==='month')return anchor.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
  if(view==='day')return anchor.toLocaleDateString('pt-BR',{day:'numeric',month:'short',year:'numeric'});
  const days=periodDays(view,anchor), first=days[0], last=days[days.length-1];
  const start=first.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',...(first.getFullYear()!==last.getFullYear()?{year:'numeric' as const}:{})});
  return start+' – '+last.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'});
}
function isDateKey(value: string|undefined):value is string {
  if(!value||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const [y,m,d]=value.split('-').map(Number);
  return localDateKey(new Date(y,m-1,d,12))===value;
}
export type Occurrence<T extends Routine=Routine> = { routine:T; start:Date; end:Date; key:string };
/** Calendar previews only, never stored copies or proof of imported events/completion.
 * Legacy routines lacking first-occurrence metadata project from today, not invented past dates.
 */
export function occurrencesOn<T extends Routine>(routines:readonly T[], date:Date, today:Date=new Date()):Occurrence<T>[] {
  const localKey=localDateKey(date), todayKey=localDateKey(today);
  return routines.flatMap(original=>{
    // Historical snapshots are bounded and the latest schedule starts after their cutoff.
    const revision=original.revisions?.find(v=>v.startsOn<=localKey&&v.endsOn>=localKey);
    const r=revision?{...original,...revision,revisions:undefined}:original;
    if(validate(r)||!r.days.includes(date.getDay() as Day))return [];
    const earliest=isDateKey(r.startsOn)?r.startsOn:todayKey;
    if(localKey<earliest)return [];
    const [h,m]=r.time.split(':').map(Number);
    const start=localDay(date);start.setHours(h,m,0,0);
    return [{routine:r,start,end:endAt(start,r.duration),key:r.id+'@'+localKey}];
  }).sort((a,b)=>a.start.getTime()-b.start.getTime()||a.routine.title.localeCompare(b.routine.title,'pt-BR'));
}
export function civilDayOffset(start:Date,end:Date):number {
  const civil=(d:Date)=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());
  return Math.round((civil(end)-civil(start))/86_400_000);
}
