import React,{useState} from 'react';
import {Platform,Pressable,StyleSheet,Text,View,type StyleProp,type ViewStyle} from 'react-native';
import {localDateKey,type Routine} from './routines';
import {progressTip,type MonthlyStats} from './tracking';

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
    disabled={busy} onPress={onPress} onFocus={()=>setFocus(true)} onBlur={()=>setFocus(false)}
    style={({pressed})=>[s.check,completed&&s.checkDone,focus&&s.focus,busy&&s.disabled,pressed&&s.pressed,style]}>
    <View style={[s.checkBox,completed&&s.checkedBox]}>{completed&&<Text style={s.checkMark}>✓</Text>}</View>
    <Text style={[s.checkText,completed&&s.checkTextDone]}>{completed?'Concluída · Desfazer':'Marcar como feita'}</Text>
  </Pressable>;
}

function Metric({label,value,id,accent=false,divider=false}:{label:string;value:number;id:string;accent?:boolean;divider?:boolean}){
  return <View style={[s.metric,divider&&s.metricDivider,accent&&s.metricAccent]}>
    <Text testID={id} style={[s.metricValue,accent&&s.metricValueAccent]}>{value}</Text>
    <Text style={s.metricLabel}>{label}</Text>
  </View>;
}

export function ProgressPanel({stats,routines=[]}:{stats:MonthlyStats;routines?:readonly Routine[]}){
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
    {stats.planned>0&&<Text style={s.helper}>Em aberto: atividades de hoje ou ainda em andamento. Sem registro não significa falha: é uma previsão encerrada sem marcação.</Text>}
    {stats.archivedRoutines>0&&<Text style={s.helper}>O histórico de {stats.archivedRoutines} {stats.archivedRoutines===1?'rotina removida está':'rotinas removidas está'} incluído neste mês.</Text>}
    <Text style={s.helper}>O acompanhamento fica neste aparelho. Não há sincronização, análise externa ou confirmação automática de conclusão.</Text>
  </View>;
}
const s=StyleSheet.create({
  check:{minHeight:48,borderWidth:1,borderColor:P.green,borderRadius:10,flexDirection:'row',alignItems:'center',justifyContent:'center',paddingVertical:5,paddingHorizontal:10,gap:8,backgroundColor:P.white},
  checkDone:{backgroundColor:P.soft},
  checkBox:{width:21,height:21,borderWidth:1.5,borderRadius:6,borderColor:P.green,alignItems:'center',justifyContent:'center'},
  checkedBox:{backgroundColor:P.green},
  checkMark:{color:P.white,fontWeight:'800',fontSize:15,lineHeight:18},
  checkText:{fontSize:13,lineHeight:18,color:P.green,fontWeight:'700',textAlign:'center',flexShrink:1},
  checkTextDone:{fontWeight:'800'},
  focus:{borderColor:P.ink,borderWidth:2,paddingVertical:4,paddingHorizontal:9},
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
  tip:{padding:12,borderWidth:1,borderColor:P.line,borderRadius:14,backgroundColor:P.white,gap:7},
  tipTop:{flexDirection:'row',alignItems:'center',gap:8},
  tipTitle:{fontSize:15,lineHeight:20,color:P.ink,fontWeight:'800',flex:1,minWidth:0},
  dismiss:{minHeight:48,paddingHorizontal:7,justifyContent:'center'},
  dismissText:{color:P.green,fontSize:12,fontWeight:'700'},
  tipText:{fontSize:14,lineHeight:20,color:P.ink},
});
