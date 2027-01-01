import React,{useState} from 'react';
import {Platform,Pressable,StyleSheet,Text,View,type StyleProp,type ViewStyle} from 'react-native';
import {localDateKey,type Routine} from './routines';
import {progressTip,weeklyProgress,monthlyTrend,type MonthlyStats,type TrackingState} from './tracking';

const P={ink:'#051624',muted:'#52636F',line:'#D5E0E5',outline:'#7B909C',green:'#00786D',teal:'#00AA99',soft:'#EDF5F4',white:'#FFFFFF',bg:'#F5F8FA'};
const fullDate=(d:Date)=>d.toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'});

export function CompletionButton({routine,date,completed,busy,onPress,style}:{
  routine:Routine;date:Date;completed:boolean;busy:boolean;onPress:()=>void;style?:StyleProp<ViewStyle>;
}){
  const [focus,setFocus]=useState(false);
  return <Pressable accessibilityRole="button"
    accessibilityLabel={(completed?'Desfazer conclusão de ':'Marcar como feita: ')+routine.title+' em '+fullDate(date)}
    accessibilityState={{selected:completed,disabled:busy}} {...(Platform.OS==='web'?{'aria-pressed':completed}:{})}
    testID={'completion-'+routine.id+'-'+localDateKey(date)}
    disabled={busy} onPress={onPress} onFocus={event=>setFocus(Platform.OS!=='web'||(event.target as unknown as HTMLElement)?.matches?.(':focus-visible')===true)} onBlur={()=>setFocus(false)}
    style={({pressed})=>[s.check,completed&&s.checkDone,focus&&s.focus,busy&&s.disabled,pressed&&s.pressed,style]}>
    <View style={[s.checkBox,completed&&s.checkedBox]}>{completed&&<View style={s.checkMark}/>}</View>

  </Pressable>;
}

function Metric({label,value,id,accent=false,divider=false}:{label:string;value:number;id:string;accent?:boolean;divider?:boolean}){
  return <View style={[s.metric,divider&&s.metricDivider,accent&&s.metricAccent]}>
    <Text testID={id} style={[s.metricValue,accent&&s.metricValueAccent]}>{value}</Text>
    <Text style={s.metricLabel}>{label}</Text>
  </View>;
}

function StatusLegend(){
  return <View style={s.legend}>{[{label:'Feitas',color:P.green},{label:'Em aberto',color:'#976418'},{label:'Sem registro',color:'#738693'}].map(item=><View key={item.label} style={s.legendItem}><View style={[s.legendDot,{backgroundColor:item.color}]}/><Text style={s.helper}>{item.label}</Text></View>)}</View>;
}
function Charts({routines,tracking,month,now}:{routines:readonly Routine[];tracking:TrackingState;month:Date;now:Date}){
  const weeks=weeklyProgress(routines,tracking,month,now),trend=monthlyTrend(routines,tracking,month,now);
  return <>
    <View style={s.chart} testID="weekly-progress-chart">
      <Text accessibilityRole="header" style={s.chartTitle}>Seu ritmo por semana</Text>
      <Text style={s.helper}>Ocorrências previstas até agora, por semana do mês. A largura representa 100% de cada semana com dados.</Text>
      <StatusLegend/>
      {weeks.map(week=>{
        const {stats}=week;
        return <View key={week.start} testID={'week-'+week.start} style={s.chartRow}>
          <View style={s.chartRowHead}><Text style={s.chartLabel}>{week.label}{week.partial?' · parcial':''}</Text><Text style={s.chartCount}>{stats.due?stats.completed+'/'+stats.due+' feitas':'—'}</Text></View>
          {stats.due>0?<View accessible={false} style={s.stack}>{[{count:stats.completed,color:P.green},{count:stats.open,color:'#976418'},{count:stats.unrecorded,color:'#738693'}].filter(part=>part.count>0).map((part,i)=><View key={i} style={{flex:part.count,backgroundColor:part.color}}/>)}</View>:<View accessible={false} style={[s.stack,s.emptyStack]}/>}
          <Text style={s.chartNote}>{stats.due?stats.completed+' feitas · '+stats.open+' em aberto · '+stats.unrecorded+' sem registro':'Sem ocorrências até agora'}{stats.future?' · '+stats.future+' futuras':''}</Text>
        </View>;
      })}
    </View>
    <View style={s.chart} testID="monthly-trend-chart">
      <Text accessibilityRole="header" style={s.chartTitle}>Evolução em 3 meses</Text>
      <Text style={s.helper}>Percentual registrado como feito. Meses sem ocorrências até agora ficam sem taxa.</Text>
      {trend.map(({month:monthKey,label,partial,stats})=><View key={monthKey} testID={'trend-'+monthKey} style={s.chartRow}>
        <View style={s.chartRowHead}><Text style={s.chartLabel}>{label}{partial?' · parcial':''}</Text><Text style={s.chartCount}>{stats.successRate===null?'—':stats.successRate+'%'}</Text></View>
        <View accessible={false} style={[s.stack,s.trendRail]}>{stats.successRate!==null&&<View style={{width:(stats.completed/stats.due*100+'%') as `${number}%`,backgroundColor:P.green}}/>}</View>
        <Text style={s.chartNote}>{stats.due?stats.completed+' de '+stats.due+' ocorrências até agora':'Sem ocorrências até agora'}</Text>
      </View>)}
    </View>
  </>;
}

export function ProgressPanel({stats,routines=[],tracking,month,now}:{stats:MonthlyStats;routines?:readonly Routine[];tracking:TrackingState;month:Date;now:Date}){
  const tip=progressTip(stats,routines),[dismissed,setDismissed]=useState('');
  const rate=stats.successRate;
  return <View style={s.panel}>
    <View style={s.hero}>
      <Text style={s.heroKicker}>SEU RITMO NESTE MÊS</Text>
      <Text accessibilityRole="header" style={s.heroTitle}>Concluídas até agora</Text>
      <Text testID="progress-rate" style={s.rate}>{rate===null?'—':rate+'%'}</Text>
      {rate!==null&&<View accessibilityRole="progressbar" accessibilityLabel="Taxa registrada" accessibilityValue={{min:0,max:100,now:rate}} style={s.rail}>
        <View style={[s.fill,{width:(rate+'%') as `${number}%`}]}/>
      </View>}
      <Text style={s.heroSub}>{stats.due?stats.completed+' de '+stats.due+' ocorrências até agora registradas como feitas.':'Ainda não há ocorrências previstas até agora.'}</Text>
      <Text style={s.heroNote}>Taxa parcial: horários futuros não entram, salvo os já registrados como feitos.</Text>
    </View>
    {stats.planned>0?<View style={s.metrics}>
      <View style={s.metricRow}>
        <Metric label="Rotinas distintas previstas" value={stats.plannedRoutines} id="progress-planned-routines" divider/>
        <Metric label="Ocorrências planejadas" value={stats.planned} id="progress-planned"/>
      </View>
      <View style={[s.metricRow,s.metricRowDivider]}>
        <Metric label="Concluídas" value={stats.completed} id="progress-completed" accent divider/>
        <Metric label="Em aberto" value={stats.open} id="progress-open"/>
      </View>
      <View style={[s.metricRow,s.metricRowDivider]}>
        <Metric label="Sem registro em dias encerrados" value={stats.unrecorded} id="progress-unrecorded" divider/>
        <Metric label="Ainda programadas" value={stats.future} id="progress-future"/>
      </View>
    </View>:<View style={s.tip}>
      <Text accessibilityRole="header" style={s.tipTitle}>Seu progresso começa com a primeira rotina.</Text>
      <Text style={s.helper}>Nenhuma rotina prevista neste mês.</Text>
    </View>}
    {dismissed!==tip&&<View style={s.tip}>
      <View style={s.tipTop}><Text style={s.tipTitle}>Uma ideia para seu ritmo</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Dispensar dica" onPress={()=>setDismissed(tip)} style={({pressed})=>[s.dismiss,pressed&&s.pressed]}>
          <Text style={s.dismissText}>Dispensar</Text>
        </Pressable>
      </View>
      <Text style={s.tipText}>{tip}</Text>
      <Text style={s.helper}>Sugestão local, não altera a sua rotina.</Text>
    </View>}
    <Charts routines={routines} tracking={tracking} month={month} now={now}/>
    {stats.planned>0&&<Text style={s.helper}>Em aberto: atividades de hoje ou ainda em andamento. Sem registro não significa falha: é uma previsão encerrada sem marcação.</Text>}
    {stats.archivedRoutines>0&&<Text style={s.helper}>O histórico de {stats.archivedRoutines} {stats.archivedRoutines===1?'rotina removida está':'rotinas removidas está'} incluído neste mês.</Text>}
    <Text style={s.helper}>O acompanhamento fica neste aparelho. Não há sincronização, análise externa ou confirmação automática de conclusão.</Text>
  </View>;
}
const s=StyleSheet.create({
  check:{width:48,height:48,minWidth:48,minHeight:48,flexShrink:0,borderWidth:2,borderColor:'transparent',borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:'transparent'},
  checkDone:{},
  checkBox:{width:26,height:26,borderWidth:1.5,borderRadius:6,borderColor:P.green,alignItems:'center',justifyContent:'center'},
  checkedBox:{backgroundColor:P.green},
  checkMark:{width:8,height:14,borderRightWidth:2.5,borderBottomWidth:2.5,borderColor:P.white,transform:[{rotate:'45deg'}],marginBottom:3},
  checkText:{fontSize:13,lineHeight:18,color:P.green,fontWeight:'700',textAlign:'center',flexShrink:1},
  checkTextDone:{fontWeight:'800'},
  focus:{borderColor:P.ink,borderWidth:2},
  disabled:{opacity:.5},
  pressed:{opacity:.75},
  panel:{gap:10,paddingBottom:8},
  hero:{borderRadius:16,backgroundColor:P.ink,padding:14,gap:4},
  heroKicker:{fontSize:11,lineHeight:16,color:'#68E0D2',fontWeight:'800',letterSpacing:.9},
  heroTitle:{fontSize:17,lineHeight:22,color:P.white,fontWeight:'800'},
  rate:{color:P.white,fontSize:36,lineHeight:42,fontWeight:'900',letterSpacing:-1.5,fontVariant:['tabular-nums']},
  rail:{height:9,borderRadius:6,backgroundColor:'#365160',overflow:'hidden'},
  fill:{height:'100%',borderRadius:6,backgroundColor:P.teal},
  heroSub:{fontSize:14,lineHeight:20,color:P.white,fontWeight:'600'},
  heroNote:{fontSize:12,lineHeight:17,color:'#D8E6E9'},
  metrics:{borderWidth:1,borderColor:P.line,borderRadius:14,backgroundColor:P.white,overflow:'hidden'},
  metricRow:{flexDirection:'row',alignItems:'stretch'},
  metricRowDivider:{borderTopWidth:1,borderColor:P.line},
  metric:{flex:1,minWidth:0,minHeight:58,padding:9,gap:3},
  metricDivider:{borderRightWidth:1,borderColor:P.line},
  metricAccent:{backgroundColor:P.soft},
  metricValue:{color:P.ink,fontSize:23,lineHeight:27,fontWeight:'900',fontVariant:['tabular-nums']},
  metricValueAccent:{color:P.green},
  metricLabel:{fontSize:12,lineHeight:16,color:P.muted,fontWeight:'600'},
  helper:{fontSize:12,lineHeight:18,color:P.muted},
  chart:{backgroundColor:P.white,borderRadius:16,borderWidth:1,borderColor:P.line,padding:14,gap:9},
  chartTitle:{fontSize:16,lineHeight:22,fontWeight:'800',color:P.ink},
  legend:{flexDirection:'row',flexWrap:'wrap',gap:10},
  legendItem:{flexDirection:'row',alignItems:'center',gap:5},
  legendDot:{width:10,height:10,borderRadius:3},
  chartRow:{gap:4,paddingVertical:5},
  chartRowHead:{flexDirection:'row',justifyContent:'space-between',gap:6},
  chartLabel:{fontSize:13,fontWeight:'700',color:P.ink,flexShrink:1},
  chartCount:{fontSize:13,fontWeight:'800',color:P.green,fontVariant:['tabular-nums']},
  stack:{height:12,borderRadius:6,overflow:'hidden',flexDirection:'row',backgroundColor:P.soft},
  emptyStack:{backgroundColor:'#E3EBED'},
  trendRail:{backgroundColor:'#E3EBED'},
  chartNote:{fontSize:12,lineHeight:17,color:P.muted},
  tip:{padding:12,borderWidth:1,borderColor:P.line,borderRadius:14,backgroundColor:P.white,gap:7},
  tipTop:{flexDirection:'row',alignItems:'center',gap:8},
  tipTitle:{fontSize:15,lineHeight:20,color:P.ink,fontWeight:'800',flex:1,minWidth:0},
  dismiss:{minHeight:48,paddingHorizontal:7,justifyContent:'center'},
  dismissText:{color:P.green,fontSize:12,fontWeight:'700'},
  tipText:{fontSize:14,lineHeight:20,color:P.ink},
});
