import {addLocalDays,monthStart,occurrencesOn} from './agenda.ts';
import {localDateKey,nextRoutineStart,validate,type Draft,type Routine,type ScheduleRevision} from './routines.ts';
import {adviceInputFromStats,localAdvice} from './advice.ts';

export const TRACKING_KEY='rotinas:tracking:v1';
export type ArchivedRoutine={routine:Routine;endsOn:string;removedOn:string};
export type TrackingState={version:1;anchors:Record<string,string>;completed:Record<string,true>;archives:ArchivedRoutine[]};
export const emptyTracking=():TrackingState=>({version:1,anchors:{},completed:{},archives:[]});
function validDateKey(v:unknown):v is string {
  if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
  const [y,m,d]=v.split('-').map(Number);return localDateKey(new Date(y,m-1,d,12))===v;
}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function decodeTracking(raw:string|null):TrackingState{
  if(raw===null)return emptyTracking();
  const parsed:unknown=JSON.parse(raw);
  if(!object(parsed)||parsed.version!==1||!object(parsed.anchors)||!object(parsed.completed)||!Array.isArray(parsed.archives))throw new Error('Histórico local inválido.');
  if(Object.values(parsed.anchors).some(v=>!validDateKey(v))||Object.values(parsed.completed).some(v=>v!==true))throw new Error('Histórico local inválido.');
  for(const a of parsed.archives){
    if(!object(a)||!object(a.routine)||typeof a.routine.id!=='string'||typeof a.routine.title!=='string'||!Array.isArray(a.routine.days)
      ||!validDateKey(a.routine.startsOn)||!validDateKey(a.endsOn)||!validDateKey(a.removedOn)||validate(a.routine as Routine))throw new Error('Histórico local inválido.');
  }
  return parsed as TrackingState;
}

/** Keep a stable, explicitly local tracking start for older records lacking DTSTART metadata.
 * This is not a claim about when the routine was originally created.
 */
export function ensureTrackingAnchors(state:TrackingState,routines:readonly Routine[],today:Date):TrackingState{
  const anchors={...state.anchors};let changed=false;
  for(const r of routines){
    if(!validDateKey(r.startsOn)&&!validDateKey(anchors[r.id])){
      // On interruption between history and routine writes the active record may coexist
      // with its archived snapshot. Recover the known tracking anchor, never duplicate it.
      const backup=state.archives.find(a=>a.routine.id===r.id)?.routine.startsOn;
      anchors[r.id]=validDateKey(backup)?backup:localDateKey(today);changed=true;
    }
  }
  return changed?{...state,anchors}:state;
}
export function effectiveRoutine<T extends Routine>(routine:T,state:TrackingState,today:Date):T{
  if(validDateKey(routine.startsOn))return routine;
  return {...routine,startsOn:validDateKey(state.anchors[routine.id])?state.anchors[routine.id]:localDateKey(today)};
}
function checkKey(id:string,date:string):string{return encodeURIComponent(id)+'@'+date;}
export function isComplete(state:TrackingState,id:string,date:string):boolean{return state.completed[checkKey(id,date)]===true;}
export function canComplete(routine:Routine,state:TrackingState,date:Date,now:Date):boolean{
  if(localDateKey(date)>localDateKey(now))return false;
  return occurrencesOn([effectiveRoutine(routine,state,now)],date,now).length===1;
}
/** Idempotent explicit set/unset. Never invent an occurrence or allow future civil dates. */
export function setCompletion(state:TrackingState,routine:Routine,date:Date,complete:boolean,now:Date):TrackingState{
  if(!canComplete(routine,state,date,now))return state;
  const k=checkKey(routine.id,localDateKey(date));
  if((state.completed[k]===true)===complete)return state;
  const completed={...state.completed};
  if(complete)completed[k]=true;else delete completed[k];
  return {...state,completed};
}

/** Removing a routine is local. Keep previous planned dates and today's explicitly completed
 * occurrence, but stop all future plans and don't penalize an unfinished day of removal.
 */
export function removeRoutineHistory(state:TrackingState,routine:Routine,keep:boolean,now:Date):TrackingState{
  const {id}=routine,today=localDateKey(now),existing=effectiveRoutine(routine,state,now);
  const anchors={...state.anchors};delete anchors[id];
  const archives=state.archives.filter(a=>a.routine.id!==id);
  if(keep){
    const endsOn=isComplete(state,id,today)?today:localDateKey(addLocalDays(now,-1));
    // Retain only what recurring historical counts need, not calendar event identifiers.
    const snapshot:Routine={id,title:existing.title,days:[...existing.days],time:existing.time,duration:existing.duration,reminder:existing.reminder,startsOn:existing.startsOn,revisions:existing.revisions};
    if((validDateKey(snapshot.startsOn)&&snapshot.startsOn<=endsOn)||snapshot.revisions?.some(r=>r.startsOn<=endsOn))archives.push({routine:snapshot,endsOn,removedOn:today});
    return {...state,anchors,archives};
  }
  const prefix=encodeURIComponent(id)+'@';
  const completed=Object.fromEntries(Object.entries(state.completed).filter(([k])=>!k.startsWith(prefix))) as Record<string,true>;
  return {...state,anchors,archives,completed};
}

/** Single-record edit keeps prior schedule snapshots and stable logical ID/check-ins.
 * Today's occurrence is preserved if it started or was explicitly completed.
 */
export function reviseRoutine<T extends Routine>(routine:T,draft:Draft,state:TrackingState,now:Date):T {
  const invalid=validate(draft);if(invalid)throw new Error(invalid);
  const previous=effectiveRoutine(routine,state,now),today=localDateKey(now);
  const same=previous.title===draft.title.trim()&&previous.time===draft.time&&previous.duration===draft.duration
    &&previous.reminder===draft.reminder&&previous.days.length===draft.days.length&&previous.days.every(d=>draft.days.includes(d));
  if(same)return routine;
  const occurrence=occurrencesOn([previous],now,now)[0];
  const keepToday=!!occurrence&&(occurrence.start<=now||isComplete(state,routine.id,today));
  const cutoff=keepToday?today:localDateKey(addLocalDays(now,-1));
  const revisions:ScheduleRevision[]=[...(previous.revisions??[])];
  if(previous.startsOn&&previous.startsOn<=cutoff){
    revisions.push({title:previous.title,days:[...previous.days],time:previous.time,duration:previous.duration,reminder:previous.reminder,startsOn:previous.startsOn,endsOn:cutoff});
  }
  const lower=keepToday?new Date(now.getFullYear(),now.getMonth(),now.getDate()+1,0,0,0,-1):now;
  const fresh={...routine,...draft,title:draft.title.trim(),days:[...draft.days],startsOn:undefined,revisions,
    exported:false,calendarUpdateNeeded:!!(routine.calendarUpdateNeeded||routine.exported||routine.calendarName||routine.calendarEventId)};
  return {...fresh,startsOn:localDateKey(nextRoutineStart(fresh,lower))} as T;
}
export type MonthlyStats={
  plannedRoutines:number;planned:number;completed:number;open:number;unrecorded:number;future:number;
  due:number;successRate:number|null;archivedRoutines:number;
};
function rangeStats(routines:readonly Routine[],state:TrackingState,first:Date,length:number,now:Date):MonthlyStats{
  const activeIds=new Set(routines.map(r=>r.id));
  const active=routines.map(r=>({routine:effectiveRoutine(r,state,now),archived:false as const,endsOn:undefined}));
  const archived=state.archives.filter(a=>!activeIds.has(a.routine.id)).map(a=>({...a,archived:true as const}));
  const records=[...active,...archived];
  const today=localDateKey(now),plannedIds=new Set<string>(),archiveIds=new Set<string>();
  let planned=0,completed=0,open=0,unrecorded=0,future=0;
  for(let i=0;i<length;i++){
    const date=addLocalDays(first,i),key=localDateKey(date);
    for(const rec of records){
      if(rec.endsOn&&key>rec.endsOn)continue;
      const item=occurrencesOn([rec.routine],date,now)[0];
      if(!item)continue;
      planned++;plannedIds.add(rec.routine.id);if(rec.archived)archiveIds.add(rec.routine.id);
      if(key<=today&&isComplete(state,rec.routine.id,key)){completed++;continue;}
      if(item.start>now){future++;continue;}
      // A late activity may extend beyond midnight. Wait until both the day and the
      // planned occurrence ended before classifying it as lacking a check-in.
      if(key===today||item.end>now){open++;continue;}
      unrecorded++;
    }
  }
  const due=completed+open+unrecorded;
  return {plannedRoutines:plannedIds.size,planned,completed,open,unrecorded,future,due,successRate:due?Math.round(completed/due*100):null,archivedRoutines:archiveIds.size};
}
export function monthlyStats(routines:readonly Routine[],state:TrackingState,month:Date,now:Date):MonthlyStats{
  const first=monthStart(month),length=new Date(first.getFullYear(),first.getMonth()+1,0,12).getDate();
  return rangeStats(routines,state,first,length,now);
}
export type WeeklyProgress={start:string;end:string;label:string;partial:boolean;stats:MonthlyStats};
export type MonthlyTrend={month:string;label:string;partial:boolean;stats:MonthlyStats};
export function weeklyProgress(routines:readonly Routine[],state:TrackingState,month:Date,now:Date):WeeklyProgress[]{
  const first=monthStart(month),length=new Date(first.getFullYear(),first.getMonth()+1,0,12).getDate(),weeks:WeeklyProgress[]=[];
  const nowKey=localDateKey(now);
  for(let i=0;i<length;){
    const start=addLocalDays(first,i),count=Math.min(7-start.getDay(),length-i),end=addLocalDays(start,count-1);
    const startKey=localDateKey(start),endKey=localDateKey(end);
    weeks.push({start:startKey,end:endKey,label:String(start.getDate()).padStart(2,'0')+'–'+String(end.getDate()).padStart(2,'0'),
      partial:startKey<=nowKey&&endKey>=nowKey,stats:rangeStats(routines,state,start,count,now)});
    i+=count;
  }
  return weeks;
}
export function monthlyTrend(routines:readonly Routine[],state:TrackingState,month:Date,now:Date):MonthlyTrend[]{
  return [-2,-1,0].map(offset=>{
    const d=new Date(month.getFullYear(),month.getMonth()+offset,1,12),key=localDateKey(d).slice(0,7),current=localDateKey(now).slice(0,7);
    return {month:key,label:d.toLocaleDateString('pt-BR',{month:'short',year:'2-digit'}),partial:key===current,stats:monthlyStats(routines,state,d,now)};
  });
}
/** Conservative exact-match categories stay entirely on device, never in provider payloads. */
export function progressTip(stats:MonthlyStats,routines:readonly Routine[]=[]):string{
  const base=localAdvice(adviceInputFromStats(stats));
  if(base.kind==='celebrate'||!stats.planned)return base.message;
  for(const routine of routines){
    const title=routine.title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
    if(/^(leitura|ler|ler (um )?livro|leitura diaria)$/.test(title))return 'Experimente ler algumas páginas depois de um momento que já faz parte do seu dia, como o café. Ajuste o horário se precisar.';
    if(/^(duolingo|praticar duolingo|idiomas|estudar ingles|praticar ingles)$/.test(title))return 'Se encaixar no seu dia, experimente alguns minutos de idioma logo após uma atividade cotidiana. O horário é uma escolha sua.';
    if(/^(caminhada|caminhar|movimento|fazer exercicios|exercicio|exercicios)$/.test(title))return 'Escolha um horário que caiba no seu dia e uma duração confortável para começar. Você pode ajustar sua rotina aos poucos.';
  }
  return base.message;
}
