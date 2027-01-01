import {localDateKey,type Routine} from './routines.ts';
import {weeklyProgress,monthlyTrend,type MonthlyStats,type TrackingState} from './tracking.ts';
export type ChartMode='distribution'|'weeks'|'trend';
export const CHART_MODES=[{key:'distribution',label:'Distribuição'},{key:'weeks',label:'Semanas'},{key:'trend',label:'Evolução'}] as const;
export const CHART_COLORS={completed:'#00786D',open:'#976418',unrecorded:'#738693',future:'#CBD8DD',empty:'#E3EBED'};
export type ChartRow={key:string;label:string;value:string;note:string;parts:{count:number;color:string}[];denominator:number};
export type ChartSpec={mode:ChartMode;title:string;period:string;fileMonth:string;description:string;legend:{label:string;color:string;count?:number}[];rows:ChartRow[]};
function parts(stats:MonthlyStats,includeFuture=false){
  return [{count:stats.completed,color:CHART_COLORS.completed},{count:stats.open,color:CHART_COLORS.open},{count:stats.unrecorded,color:CHART_COLORS.unrecorded},...(includeFuture?[{count:stats.future,color:CHART_COLORS.future}]:[])];
}
export function chartSpec(mode:ChartMode,stats:MonthlyStats,routines:readonly Routine[],tracking:TrackingState,month:Date,now:Date):ChartSpec {
  const period=month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'}),fileMonth=localDateKey(month).slice(0,7);
  const legend=[{label:'Feitas',color:CHART_COLORS.completed},{label:'Em aberto',color:CHART_COLORS.open},{label:'Sem registro',color:CHART_COLORS.unrecorded}];
  if(mode==='distribution')return {mode,title:'Distribuição do mês',period,fileMonth,
    description:'Composição das ocorrências planejadas no mês. Futuras não entram na taxa de conclusão.',
    legend:[{...legend[0],count:stats.completed},{...legend[1],count:stats.open},{...legend[2],count:stats.unrecorded},{label:'Futuras',color:CHART_COLORS.future,count:stats.future}],
    rows:[{key:'distribution-total',label:'Planejadas no mês',value:stats.planned?String(stats.planned):'—',note:stats.planned?stats.completed+' feitas · '+stats.open+' em aberto · '+stats.unrecorded+' sem registro · '+stats.future+' futuras':'Nenhuma ocorrência planejada.',parts:parts(stats,true),denominator:stats.planned}]};
  if(mode==='weeks')return {mode,title:'Seu ritmo por semana',period,fileMonth,
    description:'Cada coluna representa 100% das ocorrências previstas até agora na semana. Futuras aparecem apenas nas notas.',
    legend,rows:weeklyProgress(routines,tracking,month,now).map(w=>({key:'week-'+w.start,label:w.label+(w.partial?' · parcial':''),value:w.stats.due?w.stats.completed+'/'+w.stats.due+' feitas':'—',
      note:(w.stats.due?w.stats.completed+' feitas · '+w.stats.open+' em aberto · '+w.stats.unrecorded+' sem registro':'Sem ocorrências até agora')+(w.stats.future?' · '+w.stats.future+' futuras':''),parts:parts(w.stats),denominator:w.stats.due}))};
  return {mode,title:'Evolução em 3 meses',period,fileMonth,
    description:'Percentual registrado como feito, entre as ocorrências previstas até agora. Sem denominador, não há taxa.',
    legend:[{label:'Concluídas até agora',color:CHART_COLORS.completed}],
    rows:monthlyTrend(routines,tracking,month,now).map(w=>({key:'trend-'+w.month,label:w.label+(w.partial?' · parcial':''),value:w.stats.successRate===null?'—':w.stats.successRate+'%',
      note:w.stats.due?w.stats.completed+' de '+w.stats.due+' ocorrências até agora':'Sem ocorrências até agora',
      parts:[{count:w.stats.completed,color:CHART_COLORS.completed}],denominator:w.stats.due}))};
}
