import React, {useState} from 'react';
import {Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions} from 'react-native';
import {civilDayOffset, occurrencesOn, periodDays, periodLabel, SUNDAY_FIRST, type Occurrence, type TemporalView} from './agenda';
import {localDateKey,type Routine} from './routines';
import {isComplete,type TrackingState} from './tracking';
import {CompletionButton} from './ProgressPanel';

const P={ink:'#051624',muted:'#52636F',line:'#D5E0E5',outline:'#7B909C',green:'#00786D',soft:'#EDF5F4',white:'#FFFFFF',bg:'#F5F8FA'};
const cap=(v:string)=>v.charAt(0).toLocaleUpperCase('pt-BR')+v.slice(1);
const time=(date:Date)=>date.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',hour12:false});
const fullDate=(date:Date)=>date.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const dayHeading=(date:Date)=>cap(date.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'}));
const countText=(n:number)=>n+' '+(n===1?'ocorrência prevista':'ocorrências previstas');

export function CalendarCount({count}:{count:number}){
  return <View accessible accessibilityLabel={count+' '+(count===1?'rotina cadastrada':'rotinas cadastradas')} style={s.countBadge}>
    <View style={s.calendarIcon} accessible={false}>
      <View style={s.calendarTabs}><View style={s.calendarTab}/><View style={s.calendarTab}/></View>
      <View style={s.calendarIconLine}/>
      <View style={s.calendarDots}><View style={s.calendarDot}/><View style={s.calendarDot}/><View style={s.calendarDot}/></View>
    </View>
    <Text style={s.count}>{count}</Text>
  </View>;
}

function NavButton({label,accessibilityLabel,onPress}:{label:string;accessibilityLabel:string;onPress:()=>void}){
  const [focus,setFocus]=useState(false);
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress}
    onFocus={()=>setFocus(true)} onBlur={()=>setFocus(false)}
    style={({pressed})=>[s.navButton,focus&&s.focus,pressed&&s.pressed]}>
    <Text style={[s.navText,label.length===1&&s.navArrow]}>{label}</Text>
  </Pressable>;
}

export function PeriodNavigation({view,anchor,onPrevious,onNext,onToday,currentLabel='Hoje'}:{
  view:TemporalView;anchor:Date;onPrevious:()=>void;onNext:()=>void;onToday:()=>void;currentLabel?:'Hoje'|'Este mês';
}){
  return <View style={s.nav} testID="calendar-navigation">
    <NavButton label="‹" accessibilityLabel="Período anterior" onPress={onPrevious}/>
    <Text accessibilityRole="header" accessibilityLiveRegion="polite" testID="calendar-period" style={s.period}>{cap(periodLabel(view,anchor))}</Text>
    <NavButton label="›" accessibilityLabel="Próximo período" onPress={onNext}/>
    <NavButton label={currentLabel} accessibilityLabel={currentLabel==='Hoje'?'Ir para hoje':'Ir para este mês'} onPress={onToday}/>
  </View>;
}

type CompletionProps={tracking:TrackingState;trackingReady:boolean;trackingBusy:boolean;today:Date;onToggle:(routine:Routine,date:Date)=>void;onEdit:(id:string)=>void;onRemove:(id:string)=>void};
function OccurrenceCard({item,tracking,trackingReady,trackingBusy,today,onToggle,onEdit,onRemove}:{item:Occurrence}&CompletionProps){
  const [options,setOptions]=useState(false);
  const {fontScale}=useWindowDimensions();
  const checkable=trackingReady&&localDateKey(item.start)<=localDateKey(today);
  const complete=isComplete(tracking,item.routine.id,localDateKey(item.start));
  const offset=civilDayOffset(item.start,item.end);
  return <View style={s.occurrence} testID="agenda-occurrence">
    <View style={[s.occTime,fontScale>1.2&&{width:Math.ceil(92*fontScale)}]}><Text testID="agenda-start-time" numberOfLines={1} style={s.startTime}>{time(item.start)}</Text>
      <Text testID="agenda-end-time" numberOfLines={1} style={s.endTime}>até {time(item.end)}</Text>{offset>0&&<Text style={s.endTime}>+{offset} {offset===1?'dia':'dias'}</Text>}
    </View>
    <View style={s.occContent}>
      <Text accessibilityRole="header" style={s.occTitle}>{item.routine.title}</Text>
      <Text style={s.occDetails}>{item.routine.duration} min · {item.routine.reminder===0?'lembrete na hora':'lembrete '+item.routine.reminder+' min antes'}</Text>
      {!checkable&&<View style={s.occBadge}><View style={s.occDot}/><Text style={s.occStatus}>{complete?'Concluída':'Prevista'}</Text></View>}
      <Pressable accessibilityRole="button" accessibilityLabel={'Opções de '+item.routine.title} accessibilityState={{expanded:options}}
        onPress={()=>setOptions(v=>!v)} style={({pressed})=>[s.occOption,pressed&&s.pressed]}><Text style={s.occStatus}>{options?'Ocultar opções':'Opções ···'}</Text></Pressable>
      {options&&<View style={s.occActions}>
        <Pressable accessibilityRole="button" accessibilityLabel="Editar rotina (todas as próximas ocorrências)" onPress={()=>{setOptions(false);onEdit(item.routine.id);}} style={({pressed})=>[s.occOption,pressed&&s.pressed]}><Text style={s.occStatus}>Editar rotina</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Excluir rotina" onPress={()=>{setOptions(false);onRemove(item.routine.id);}} style={({pressed})=>[s.occOption,pressed&&s.pressed]}><Text style={s.occStatus}>Excluir rotina</Text></Pressable>
      </View>}
    </View>
    {checkable&&<CompletionButton routine={item.routine} date={item.start} completed={complete} busy={trackingBusy} onPress={()=>onToggle(item.routine,item.start)}/>}
  </View>;
}

function DayGroup({date,today,items,tracking,trackingReady,trackingBusy,onToggle,onEdit,onRemove}:{date:Date;items:Occurrence[]}&CompletionProps){
  const isToday=localDateKey(date)===localDateKey(today);
  const past=localDateKey(date)<localDateKey(today);
  return <View style={s.dayGroup} testID="agenda-day">
    <View style={s.dayHeader}>
      <View style={[s.dayMark,isToday&&s.dayMarkToday]}/>
      <Text accessibilityRole="header" style={s.dayTitle}>{dayHeading(date)}{isToday?' · Hoje':''}</Text>
      <Text style={s.dayCount}>{items.length} {items.length===1?'atividade':'atividades'}</Text>
    </View>
    {items.length?items.map(item=><OccurrenceCard key={item.key} item={item} today={today} tracking={tracking} trackingReady={trackingReady} trackingBusy={trackingBusy} onToggle={onToggle} onEdit={onEdit} onRemove={onRemove}/>)
      :<View style={s.emptyDay}><Text style={s.emptyDayText}>{past?'Sem projeções registradas nesta data.':'Nenhuma rotina prevista neste dia.'}</Text></View>}
  </View>;
}

function MonthCell({date,anchor,today,count,onPress}:{date:Date;anchor:Date;today:Date;count:number;onPress:()=>void}){
  const [focus,setFocus]=useState(false);
  const selected=localDateKey(date)===localDateKey(anchor);
  const isToday=localDateKey(date)===localDateKey(today);
  const outside=date.getMonth()!==anchor.getMonth()||date.getFullYear()!==anchor.getFullYear();
  return <Pressable accessibilityRole="button" accessibilityLabel={fullDate(date)+', '+countText(count)+(isToday?', hoje':'')}
    accessibilityState={{selected}} {...(Platform.OS==='web'?{'aria-pressed':selected,...(isToday?{'aria-current':'date'}:{})}:{})}
    onPress={onPress} onFocus={()=>setFocus(true)} onBlur={()=>setFocus(false)} testID={'calendar-date-'+localDateKey(date)}
    style={({pressed})=>[s.monthCell,isToday&&s.todayCell,selected&&s.selectedCell,focus&&s.cellFocus,pressed&&s.pressed]}>
    <Text style={[s.monthNumber,outside&&s.outsideNumber,selected&&s.selectedNumber]}>{date.getDate()}</Text>
    {count>0?<View style={s.markerRow}><View style={[s.marker,selected&&s.markerSelected]}/><Text style={[s.markerNumber,selected&&s.selectedNumber]}>{count}</Text></View>
      :isToday?<Text style={[s.todayText,selected&&s.selectedNumber]}>Hoje</Text>:<View style={s.markerSpacer}/>}
  </Pressable>;
}

export function AgendaPanel({view,anchor,today,routines,onSelectDate,narrow,tracking,trackingReady,trackingBusy,onToggle,onEdit,onRemove}:{
  view:TemporalView;anchor:Date;routines:Routine[];onSelectDate:(date:Date)=>void;narrow:boolean;
}&CompletionProps){
  const dates=periodDays(view,anchor);
  const days=dates.map(date=>({date,items:occurrencesOn(routines,date,today)}));
  const selectedItems=occurrencesOn(routines,anchor,today);
  const month=view==='month';
  const total=month?selectedItems.length:days.reduce((n,d)=>n+d.items.length,0);
  const grid=<View style={[s.monthGrid,narrow&&s.monthGridNarrow]} testID="month-grid">
    <View style={s.monthWeekRow}>{SUNDAY_FIRST.map(d=><View key={d.value} style={s.weekLabel}><Text style={s.weekLabelText}>{d.short}</Text></View>)}</View>
    {Array.from({length:days.length/7},(_,row)=><View key={row} style={s.monthWeekRow}>
      {days.slice(row*7,row*7+7).map(({date,items})=><MonthCell key={localDateKey(date)} date={date} anchor={anchor} today={today} count={items.length} onPress={()=>onSelectDate(date)}/>)}
    </View>)}
  </View>;
  return <View style={s.panel}>
    <View style={s.summary}>
      <Text style={s.summaryTitle}>{month?'Agenda do mês':'Agenda prevista'}</Text>
      <Text style={s.summaryText}>{month?'Selecione uma data para ver suas rotinas.':countText(total)+' no período.'}</Text>
    </View>
    {month&&<>{narrow?<ScrollView horizontal showsHorizontalScrollIndicator>{grid}</ScrollView>:grid}</>}
    {routines.length===0?<View style={s.noRoutines}><Text style={s.noRoutinesTitle}>Nenhuma rotina cadastrada.</Text><Text style={s.summaryText}>Use Nova rotina para reservar seu primeiro horário.</Text></View>:month
      ?<View style={s.selectedDay} accessibilityLiveRegion="polite"><DayGroup date={anchor} today={today} items={selectedItems} tracking={tracking} trackingReady={trackingReady} trackingBusy={trackingBusy} onToggle={onToggle} onEdit={onEdit} onRemove={onRemove}/></View>
      :days.map(({date,items})=><DayGroup key={localDateKey(date)} date={date} today={today} items={items} tracking={tracking} trackingReady={trackingReady} trackingBusy={trackingBusy} onToggle={onToggle} onEdit={onEdit} onRemove={onRemove}/>)}
    <Text style={s.disclaimer}>Projeções das suas regras locais; conclusões são registradas manualmente. Não confirmamos importação na agenda. Editar e excluir afetam as próximas ocorrências da rotina.</Text>
  </View>;
}

const s=StyleSheet.create({
  countBadge:{minWidth:58,height:34,borderRadius:11,paddingHorizontal:8,backgroundColor:P.soft,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},
  count:{color:P.green,fontWeight:'800',fontSize:14,fontVariant:['tabular-nums']},
  calendarIcon:{width:17,height:17,borderWidth:1.5,borderColor:P.green,borderRadius:3,marginTop:2},
  calendarTabs:{position:'absolute',top:-4,left:2,right:2,flexDirection:'row',justifyContent:'space-between'},
  calendarTab:{width:2.5,height:6,backgroundColor:P.green,borderRadius:1},
  calendarIconLine:{height:1.5,marginTop:4,backgroundColor:P.green},
  calendarDots:{flexDirection:'row',gap:1.5,alignItems:'center',justifyContent:'center',marginTop:3},
  calendarDot:{width:2.5,height:2.5,backgroundColor:P.green,borderRadius:1},
  nav:{flexDirection:'row',alignItems:'center',gap:5,marginBottom:5},
  navButton:{minWidth:44,minHeight:48,borderWidth:1,borderColor:P.outline,borderRadius:10,backgroundColor:P.white,alignItems:'center',justifyContent:'center',paddingHorizontal:8},
  navText:{color:P.green,fontSize:13,fontWeight:'800'},
  navArrow:{fontSize:25,lineHeight:30},
  focus:{borderColor:P.ink},
  pressed:{opacity:.72},
  period:{flex:1,minWidth:0,color:P.ink,fontSize:14,lineHeight:18,fontWeight:'800',textAlign:'center'},
  panel:{gap:10,paddingBottom:6},
  summary:{gap:3},
  summaryTitle:{fontSize:16,fontWeight:'800',color:P.ink},
  summaryText:{fontSize:13,lineHeight:19,color:P.muted},
  dayGroup:{gap:7},
  dayHeader:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:6,marginTop:5},
  dayMark:{width:7,height:7,borderRadius:4,backgroundColor:P.outline},
  dayMarkToday:{backgroundColor:P.green},
  dayTitle:{fontSize:15,lineHeight:20,color:P.ink,fontWeight:'800',flex:1,minWidth:0},
  dayCount:{fontSize:12,color:P.muted},
  emptyDay:{borderWidth:1,borderColor:P.line,borderRadius:11,paddingHorizontal:11,paddingVertical:10,backgroundColor:P.white},
  emptyDayText:{fontSize:13,lineHeight:18,color:P.muted},
  occurrence:{flexDirection:'row',alignItems:'flex-start',gap:8,flexWrap:'wrap',borderWidth:1,borderColor:P.line,borderRadius:14,padding:12,backgroundColor:P.white},
  occTime:{width:92,minWidth:92,flexShrink:0,borderRightWidth:1,borderColor:P.line,paddingRight:7,gap:4},
  startTime:{fontSize:22,flexShrink:0,color:P.ink,fontWeight:'800',letterSpacing:-.4,fontVariant:['tabular-nums']},
  endTime:{fontSize:12,flexShrink:0,lineHeight:17,color:P.muted,fontVariant:['tabular-nums']},
  occContent:{flex:1,minWidth:0,gap:4},
  occOption:{minHeight:44,justifyContent:'center',alignSelf:'flex-start',paddingHorizontal:8},
  occActions:{flexDirection:'row',flexWrap:'wrap',gap:4},
  occTitle:{fontWeight:'800',fontSize:17,lineHeight:21,color:P.ink},
  occDetails:{fontSize:13,lineHeight:18,color:P.muted},
  occBadge:{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:7,paddingVertical:4,borderRadius:8,backgroundColor:P.soft},
  occDot:{width:6,height:6,borderRadius:3,backgroundColor:P.green},
  occStatus:{color:P.green,fontSize:12,fontWeight:'700'},
  monthGrid:{width:'100%',borderRadius:12,backgroundColor:P.white,paddingVertical:5},
  monthGridNarrow:{width:308},
  monthWeekRow:{flexDirection:'row',alignItems:'stretch'},
  weekLabel:{flex:1,alignItems:'center',paddingVertical:5},
  weekLabelText:{fontSize:11,fontWeight:'700',color:P.muted},
  monthCell:{flex:1,minWidth:0,minHeight:46,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'transparent',borderRadius:8,gap:3,paddingVertical:3},
  todayCell:{borderColor:P.green,borderWidth:1.5},
  selectedCell:{backgroundColor:P.green,borderColor:P.green},
  cellFocus:{borderColor:P.ink,borderWidth:2},
  monthNumber:{fontSize:14,fontWeight:'800',color:P.ink,fontVariant:['tabular-nums']},
  outsideNumber:{color:P.muted,fontWeight:'600'},
  selectedNumber:{color:P.white},
  markerRow:{height:13,flexDirection:'row',alignItems:'center',gap:3},
  marker:{width:6,height:6,borderRadius:3,backgroundColor:P.green},
  markerSelected:{backgroundColor:P.white},
  markerNumber:{fontSize:10,lineHeight:13,color:P.green,fontWeight:'800'},
  markerSpacer:{height:13},
  todayText:{fontSize:9,lineHeight:13,color:P.green,fontWeight:'700'},
  selectedDay:{gap:7},
  noRoutines:{borderWidth:1,borderColor:P.line,borderRadius:12,padding:12,backgroundColor:P.white,gap:5},
  noRoutinesTitle:{fontSize:15,fontWeight:'800',color:P.ink},
  disclaimer:{fontSize:12,lineHeight:17,color:P.muted,paddingVertical:3},
});
