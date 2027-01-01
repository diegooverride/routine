import React,{useState} from 'react';
import {Platform,Pressable,StyleSheet,Text,View,type StyleProp,type ViewStyle} from 'react-native';
import {localDateKey,type Routine} from './routines';
import {progressTip,type MonthlyStats,type TrackingState} from './tracking';

import {CHART_MODES,CHART_COLORS,chartSpec,trendPoints,trendSegments,type ChartMode,type ChartSpec} from './chartData';
import {downloadChart} from './chartExport';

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

function TrendPlot({spec}:{spec:ChartSpec}){
  const [width,setWidth]=useState(0),height=112;
  const points=trendPoints(spec.rows,width,height),segments=trendSegments(points);
  return <View style={s.visualArea} testID="trend-line-plot">
    <View accessible={false} style={s.plotValues}>{spec.rows.map(row=><Text key={row.key} style={s.plotValue}>{row.value}</Text>)}</View>
    <View style={s.plotRow}>
      <View accessible={false} style={s.axisLabels}>{['100%','50%','0%'].map(label=><Text key={label} style={s.axisLabel}>{label}</Text>)}</View>
      <View accessible={false} onLayout={e=>setWidth(e.nativeEvent.layout.width)} style={[s.trendPlot,{height}]}>
        {[0,50,100].map(value=><View key={value} style={[s.gridLine,{top:height*(1-value/100)}]}/>)}
        {width>0&&segments.map((line,i)=>{const dx=line.x2-line.x1,dy=line.y2-line.y1,length=Math.hypot(dx,dy);return <View key={i} testID="trend-line-segment" style={[s.trendSegment,{width:length,left:(line.x1+line.x2-length)/2,top:(line.y1+line.y2)/2,transform:[{rotate:(Math.atan2(dy,dx)*180/Math.PI)+'deg'}]}]}/>;})}
        {width>0&&points.map((point,i)=>point.y!==null?<View key={i} testID="trend-line-point" style={[s.trendDot,{left:point.x-6,top:point.y-6}]}/>:null)}
      </View>
    </View>
    <View accessible={false} style={s.plotLabels}>{spec.rows.map(row=><Text key={row.key} style={s.plotLabel}>{row.label.replace(' · parcial','*')}</Text>)}</View>
  </View>;
}
function WeeklyPlot({spec}:{spec:ChartSpec}){
  return <View style={s.visualArea}>
    <View style={s.plotRow}><View accessible={false} style={s.weekAxis}>{['100%','50%','0%'].map(label=><Text key={label} style={s.axisLabel}>{label}</Text>)}</View>
      <View accessible={false} style={s.columns}>
        <View style={s.weekGrid}>{[0,50,100].map(value=><View key={value} style={[s.gridLine,{top:110*(1-value/100)}]}/>)}</View>
        {spec.rows.map(row=><View key={row.key} style={s.column}>
          <Text style={s.columnValue}>{row.value.replace(' feitas','')}</Text>
          <View style={[s.columnTrack,!row.denominator&&{backgroundColor:'transparent'}]}>{row.denominator>0&&row.parts.filter(part=>part.count>0).map((part,i)=><View key={i} style={{height:(part.count/row.denominator*100+'%') as `${number}%`,backgroundColor:part.color}}/>)}</View>
          <Text style={s.columnLabel}>{row.label.replace(' · parcial','*')}</Text>
        </View>)}
      </View>
    </View>
  </View>;
}
function Charts({stats,routines,tracking,month,now}:{stats:MonthlyStats;routines:readonly Routine[];tracking:TrackingState;month:Date;now:Date}){
  const [mode,setMode]=useState<ChartMode>('distribution'),[exportMessage,setExportMessage]=useState('');
  const spec=chartSpec(mode,stats,routines,tracking,month,now);
  const isDistribution=mode==='distribution';
  return <View style={s.chart} testID="progress-charts">
    <View style={s.chartTop}><Text accessibilityRole="header" style={s.chartTitle}>Gráficos do progresso</Text>
      {Platform.OS==='web'&&<Pressable accessibilityRole="button" accessibilityLabel="Exportar gráfico como PNG" onPress={()=>{try{downloadChart(spec);setExportMessage('Imagem preparada para download.');}catch{setExportMessage('Não foi possível gerar a imagem. Tente novamente.');}}}
        style={({pressed})=>[s.export,pressed&&s.pressed]}><View style={s.downloadIcon}><View style={s.downloadArrow}/><View style={s.downloadTray}/></View><Text style={s.exportText}>Baixar imagem</Text></Pressable>}
    </View>
    <View testID="chart-tabs" style={s.chartTabs}>{CHART_MODES.map(tab=><Pressable key={tab.key} accessibilityRole="button" accessibilityLabel={tab.label} accessibilityState={{selected:mode===tab.key}} {...(Platform.OS==='web'?{'aria-pressed':mode===tab.key}:{})}
      onPress={()=>{setMode(tab.key);setExportMessage('');}} style={({pressed})=>[s.chartTab,mode===tab.key&&s.chartTabSelected,pressed&&s.pressed]}><Text style={[s.chartTabText,mode===tab.key&&s.chartTabTextSelected]}>{tab.label}</Text></Pressable>)}</View>
    {exportMessage!==''&&<Text accessibilityRole="alert" style={s.helper}>{exportMessage}</Text>}
    {Platform.OS!=='web'&&<Text style={s.helper}>A exportação de imagem está disponível na versão web.</Text>}
    <View testID={mode==='weeks'?'weekly-progress-chart':mode==='trend'?'monthly-trend-chart':'distribution-chart'} style={s.chartBody}>
      <Text accessibilityRole="header" style={s.chartTitle}>{spec.title}</Text>
      <View style={s.legend}>{spec.legend.map(item=><View key={item.label} style={s.legendItem}><View style={[s.legendDot,{backgroundColor:item.color}]}/><Text style={s.helper}>{item.label}{item.count!==undefined?' · '+item.count:''}</Text></View>)}</View>
      {isDistribution?spec.rows.map(row=><View key={row.key} style={s.chartRow}>
        <View style={s.chartRowHead}><Text style={s.chartLabel}>{row.label}</Text><Text style={s.chartCount}>{row.value}</Text></View>
        <View accessible={false} style={[s.stack,s.distributionRail]}>{row.denominator>0&&row.parts.filter(p=>p.count>0).map((part,i)=><View key={i} style={{flex:part.count,backgroundColor:part.color}}/>)}</View>
        <Text style={s.chartNote}>{row.note}</Text>
      </View>):<>
        {mode==='trend'?<TrendPlot spec={spec}/>:<WeeklyPlot spec={spec}/>}
        {spec.rows.some(row=>row.label.includes('parcial'))&&<Text style={s.chartNote}>* Período atual, até agora.</Text>}
        {spec.rows.map(row=><View key={row.key} testID={row.key} style={s.chartRow}>
          <View style={s.chartRowHead}><Text style={s.chartLabel}>{row.label}</Text><Text style={s.chartCount}>{row.value}</Text></View>
          <Text style={s.chartNote}>{row.note}</Text>
        </View>)}
      </>}
      <Text style={s.helper}>{spec.description}</Text>
    </View>
  </View>;
}

export function ProgressPanel({stats,routines=[],tracking,month,now}:{stats:MonthlyStats;routines?:readonly Routine[];tracking:TrackingState;month:Date;now:Date}){
  const tip=progressTip(stats,routines),[dismissed,setDismissed]=useState('');
  const rate=stats.successRate;
  return <View style={s.panel}>
    <View style={s.hero}>
      <View style={s.heroLine}><Text testID="progress-rate" style={s.rate}>{rate===null?'—':rate+'%'}</Text><View style={s.heroCopy}>
        <Text accessibilityRole="header" style={s.heroTitle}>Concluídas até agora</Text>
        <Text style={s.heroSub}>{stats.due?stats.completed+' de '+stats.due+' ocorrências':'Ainda sem ocorrências até agora'}</Text>
      </View></View>
      {rate!==null&&<View accessibilityRole="progressbar" accessibilityLabel="Taxa registrada" accessibilityValue={{min:0,max:100,now:rate}} style={s.rail}>
        <View style={[s.fill,{width:(rate+'%') as `${number}%`}]}/>
      </View>}
      <Text style={s.heroNote}>Horários futuros não entram na taxa, salvo os já marcados como feitos.</Text>
    </View>
    {stats.planned>0?<View style={s.metrics}>
      <View style={s.metricRow}>
        <Metric label="Concluídas" value={stats.completed} id="progress-completed" accent divider/>
        <Metric label="Em aberto" value={stats.open} id="progress-open" divider/>
        <Metric label="Sem registro" value={stats.unrecorded} id="progress-unrecorded"/>
      </View>
      <View style={[s.metricRow,s.metricRowDivider]}>
        <Metric label="Rotinas" value={stats.plannedRoutines} id="progress-planned-routines" divider/>
        <Metric label="Planejadas" value={stats.planned} id="progress-planned" divider/>
        <Metric label="Futuras" value={stats.future} id="progress-future"/>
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
    <Charts stats={stats} routines={routines} tracking={tracking} month={month} now={now}/>
    {stats.planned>0&&<Text style={s.helper}>Em aberto: atividades de hoje ou ainda em andamento. Sem registro não significa falha: é uma previsão encerrada sem marcação.</Text>}
    {stats.archivedRoutines>0&&<Text style={s.helper}>O histórico de {stats.archivedRoutines} {stats.archivedRoutines===1?'rotina removida está':'rotinas removidas está'} incluído neste mês.</Text>}
    <Text style={s.helper}>O acompanhamento fica neste aparelho. Não há sincronização, análise externa ou confirmação automática de conclusão.</Text>
  </View>;
}
const s=StyleSheet.create({
  check:{width:44,height:44,minWidth:44,minHeight:44,flexShrink:0,borderWidth:2,borderColor:'transparent',borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:'transparent'},
  checkDone:{},
  checkBox:{width:24,height:24,borderWidth:1.5,borderRadius:6,borderColor:P.green,alignItems:'center',justifyContent:'center'},
  checkedBox:{backgroundColor:P.green},
  checkMark:{width:8,height:14,borderRightWidth:2.5,borderBottomWidth:2.5,borderColor:P.white,transform:[{rotate:'45deg'}],marginBottom:3},
  checkText:{fontSize:13,lineHeight:18,color:P.green,fontWeight:'700',textAlign:'center',flexShrink:1},
  checkTextDone:{fontWeight:'800'},
  focus:{borderColor:P.ink,borderWidth:2},
  disabled:{opacity:.5},
  pressed:{opacity:.75},
  panel:{gap:10,paddingBottom:8},
  hero:{borderRadius:16,backgroundColor:P.white,borderWidth:1,borderColor:P.line,padding:12,gap:6},heroLine:{flexDirection:'row',alignItems:'center',gap:12},heroCopy:{flex:1,minWidth:0},
  heroKicker:{fontSize:11,lineHeight:16,color:'#68E0D2',fontWeight:'800',letterSpacing:.9},
  heroTitle:{fontSize:15,lineHeight:20,color:P.ink,fontWeight:'800'},
  rate:{color:P.green,fontSize:34,lineHeight:40,fontWeight:'900',letterSpacing:-1.5,fontVariant:['tabular-nums']},
  rail:{height:7,borderRadius:6,backgroundColor:'#DDE8EA',overflow:'hidden'},
  fill:{height:'100%',borderRadius:6,backgroundColor:P.teal},
  heroSub:{fontSize:13,lineHeight:18,color:P.ink,fontWeight:'600'},
  heroNote:{fontSize:12,lineHeight:17,color:P.muted},
  metrics:{borderWidth:1,borderColor:P.line,borderRadius:14,backgroundColor:P.white,overflow:'hidden'},
  metricRow:{flexDirection:'row',alignItems:'stretch'},
  metricRowDivider:{borderTopWidth:1,borderColor:P.line},
  metric:{flex:1,minWidth:0,minHeight:54,padding:8,gap:2},
  metricDivider:{borderRightWidth:1,borderColor:P.line},
  metricAccent:{backgroundColor:P.soft},
  metricValue:{color:P.ink,fontSize:21,lineHeight:25,fontWeight:'900',fontVariant:['tabular-nums']},
  metricValueAccent:{color:P.green},
  metricLabel:{fontSize:12,lineHeight:16,color:P.muted,fontWeight:'600'},
  helper:{fontSize:12,lineHeight:18,color:P.muted},
  chart:{backgroundColor:P.white,borderRadius:16,borderWidth:1,borderColor:P.line,padding:14,gap:9},
  chartTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:4},
  export:{minHeight:44,flexDirection:'row',alignItems:'center',gap:7,paddingHorizontal:6},
  exportText:{fontSize:12,fontWeight:'800',color:P.green},
  downloadIcon:{width:18,height:18,alignItems:'center',justifyContent:'center'},
  downloadArrow:{width:9,height:9,borderBottomWidth:2,borderRightWidth:2,borderColor:P.green,transform:[{rotate:'45deg'}],marginBottom:3},
  downloadTray:{width:15,height:4,borderBottomWidth:1.5,borderLeftWidth:1.5,borderRightWidth:1.5,borderColor:P.green},
  chartTabs:{flexDirection:'row',flexWrap:'wrap',backgroundColor:P.soft,borderRadius:22,padding:3,gap:2},
  chartTab:{minHeight:44,flex:1,minWidth:80,alignItems:'center',justifyContent:'center',borderRadius:20,paddingHorizontal:4},
  chartTabSelected:{backgroundColor:P.ink},
  chartTabText:{fontSize:12,fontWeight:'700',color:P.green},
  chartTabTextSelected:{color:P.white},
  chartBody:{gap:9},
  visualArea:{borderRadius:16,backgroundColor:'#F5FAF9',padding:8,gap:7},
  plotRow:{flexDirection:'row',alignItems:'flex-start',gap:4},
  axisLabels:{width:34,height:112,justifyContent:'space-between',alignItems:'flex-start'},
  weekAxis:{width:34,height:110,marginTop:26,justifyContent:'space-between'},
  axisLabel:{fontSize:10,color:P.muted},
  trendPlot:{flex:1,position:'relative',minWidth:0},
  gridLine:{position:'absolute',left:0,right:0,height:1,backgroundColor:'#DDE8EA'},
  trendSegment:{position:'absolute',height:3,borderRadius:2,backgroundColor:P.green},
  trendDot:{position:'absolute',width:12,height:12,borderRadius:6,backgroundColor:P.green,borderWidth:2,borderColor:'#FFFFFF'},
  plotValues:{flexDirection:'row',paddingLeft:38},
  plotValue:{flex:1,textAlign:'center',fontSize:13,fontWeight:'800',color:P.green},
  plotLabels:{flexDirection:'row',paddingLeft:38},
  plotLabel:{flex:1,textAlign:'center',fontSize:10,color:P.muted},
  columns:{flex:1,height:164,flexDirection:'row',gap:4,alignItems:'flex-end',paddingTop:4,position:'relative'},
  weekGrid:{position:'absolute',top:26,left:0,right:0,height:110},
  column:{flex:1,minWidth:0,alignItems:'center',gap:4},
  columnTrack:{height:110,width:'70%',maxWidth:36,backgroundColor:CHART_COLORS.empty,flexDirection:'column-reverse',overflow:'hidden',borderRadius:9},
  columnValue:{height:18,fontSize:11,fontWeight:'800',color:P.green,textAlign:'center'},
  columnLabel:{fontSize:10,color:P.muted,textAlign:'center',height:24},
  distributionRail:{height:29,borderRadius:16},
  chartTitle:{fontSize:16,lineHeight:22,fontWeight:'800',color:P.ink},
  legend:{flexDirection:'row',flexWrap:'wrap',gap:6},
  legendItem:{flexDirection:'row',alignItems:'center',gap:5,backgroundColor:'#F5F8FA',paddingHorizontal:8,paddingVertical:3,borderRadius:12},
  legendDot:{width:10,height:10,borderRadius:3},
  chartRow:{gap:3,paddingVertical:7,borderBottomWidth:1,borderColor:'#E9F0F1'},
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
