import {localDateKey,type Routine} from './routines.ts';
import {weeklyProgress,monthlyTrend,type MonthlyStats,type TrackingState} from './tracking.ts';
export type ChartMode='distribution'|'weeks'|'trend';
export const CHART_MODES=[{key:'distribution',label:'Distribuição'},{key:'weeks',label:'Semanas'},{key:'trend',label:'Evolução'}] as const;
export const CHART_COLORS={completed:'#00786D',open:'#B07B32',unrecorded:'#7B929E',future:'#D6E4E7',empty:'#EDF3F4'};
export type ChartRow={key:string;label:string;value:string;note:string;parts:{count:number;color:string}[];denominator:number};
export type ChartSpec={mode:ChartMode;title:string;period:string;fileMonth:string;description:string;legend:{label:string;color:string;count?:number}[];rows:ChartRow[]};
function parts(stats:MonthlyStats,includeFuture=false){
  return [{count:stats.completed,color:CHART_COLORS.completed},{count:stats.open,color:CHART_COLORS.open},{count:stats.unrecorded,color:CHART_COLORS.unrecorded},...(includeFuture?[{count:stats.future,color:CHART_COLORS.future}]:[])];
}
export function chartSpec(mode:ChartMode,stats:MonthlyStats,routines:readonly Routine[],tracking:TrackingState,month:Date,now:Date):ChartSpec {
  const period=month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'}),fileMonth=localDateKey(month).slice(0,7);
  const legend=[{label:'Feitas',color:CHART_COLORS.completed},{label:'Em aberto',color:CHART_COLORS.open},{label:'Sem registro',color:CHART_COLORS.unrecorded}];
  if(mode==='distribution')return {mode,title:'Distribuição do mês',period,fileMonth,
    description:'Veja como estão os momentos que você planejou neste mês. Os futuros ficam fora da taxa de conclusão.',
    legend:[{...legend[0],count:stats.completed},{...legend[1],count:stats.open},{...legend[2],count:stats.unrecorded},{label:'Futuras',color:CHART_COLORS.future,count:stats.future}],
    rows:[{key:'distribution-total',label:'Planejadas no mês',value:stats.planned?String(stats.planned):'—',note:stats.planned?stats.completed+' feitas · '+stats.open+' em aberto · '+stats.unrecorded+' sem registro · '+stats.future+' futuras':'Nenhuma ocorrência planejada.',parts:parts(stats,true),denominator:stats.planned}]};
  if(mode==='weeks')return {mode,title:'Seu ritmo a cada semana',period,fileMonth,
    description:'Cada semana conta. As colunas mostram os momentos previstos até agora; as futuras ficam nas notas.',
    legend,rows:weeklyProgress(routines,tracking,month,now).map(w=>({key:'week-'+w.start,label:w.label+(w.partial?' · parcial':''),value:w.stats.due?w.stats.completed+'/'+w.stats.due+' feitas':'—',
      note:(w.stats.due?w.stats.completed+' feitas · '+w.stats.open+' em aberto · '+w.stats.unrecorded+' sem registro':'Sem ocorrências até agora')+(w.stats.future?' · '+w.stats.future+' futuras':''),parts:parts(w.stats),denominator:w.stats.due}))};
  return {mode,title:'Evolução em 3 meses',period,fileMonth,
    description:'Veja como seu ritmo mudou em três meses. Cada ponto é a taxa de conclusão até agora; — indica que ainda não há taxa.',
    legend:[{label:'Concluídas até agora',color:CHART_COLORS.completed}],
    rows:monthlyTrend(routines,tracking,month,now).map(w=>({key:'trend-'+w.month,label:w.label+(w.partial?' · parcial':''),value:w.stats.successRate===null?'—':w.stats.successRate+'%',
      note:w.stats.due?w.stats.completed+' de '+w.stats.due+' ocorrências até agora':'Sem ocorrências até agora',
      parts:[{count:w.stats.completed,color:CHART_COLORS.completed}],denominator:w.stats.due}))};
}

/** Exact normalized coordinates shared by the on-screen trend and its PNG. Null never becomes zero. */
export function trendPoints(rows:readonly ChartRow[],width:number,height:number){
  return rows.map((row,index)=>({x:width*(index+.5)/rows.length,y:row.denominator?height*(1-(row.parts[0]?.count??0)/row.denominator):null}));
}
export function trendSegments(points:ReturnType<typeof trendPoints>){
  return points.slice(1).flatMap((point,i)=>{const previous=points[i];return point.y!==null&&previous.y!==null?[{x1:previous.x,y1:previous.y,x2:point.x,y2:point.y}]:[];});
}
