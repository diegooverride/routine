import React,{useState} from 'react';
import {Platform,Pressable,StyleSheet,Text,View} from 'react-native';
import {nextRoutineStart,type Routine} from './routines';

const P={ink:'#051624',muted:'#52636F',line:'#D5E0E5',green:'#00786D',soft:'#EDF5F4',white:'#FFFFFF',red:'#9D341F'};
type Icon='dots'|'edit'|'calendar'|'bell'|'clock'|'trash'|'help';
function IconMark({kind,color=P.green}:{kind:Icon;color?:string}){
  return <View accessible={false} style={s.icon}>
    {kind==='dots'?<View style={s.dots}>{[0,1,2].map(n=><View key={n} style={[s.dot,{backgroundColor:color}]}/>)}</View>
    :kind==='edit'?<View style={[s.pencil,{borderColor:color}]}><View style={[s.pencilTip,{backgroundColor:color}]}/></View>
    :kind==='calendar'?<View style={[s.calendar,{borderColor:color}]}><View style={[s.calendarHeader,{backgroundColor:color}]}/><View style={s.plus}><View style={[s.plusH,{backgroundColor:color}]}/><View style={[s.plusV,{backgroundColor:color}]}/></View></View>
    :kind==='bell'?<><View style={[s.bell,{borderColor:color}]}/><View style={[s.clapper,{backgroundColor:color}]}/></>
    :kind==='clock'?<View style={[s.clock,{borderColor:color}]}><View style={[s.clockHand,{borderColor:color}]}/></View>
    :kind==='trash'?<><View style={[s.trashTop,{backgroundColor:color}]}/><View style={[s.trash,{borderColor:color}]}/></>
    :<View style={[s.clock,{borderColor:color}]}><Text style={[s.help,{color}]}>?</Text></View>}
  </View>;
}
function Row({label,icon,onPress,disabled=false,destructive=false}:{label:string;icon:Icon;onPress?:()=>void;disabled?:boolean;destructive?:boolean}){
  const [focused,setFocused]=useState(false), color=destructive?P.red:onPress?P.green:P.muted;
  const content=<><IconMark kind={icon} color={color}/><Text style={[s.rowText,{color}]}>{label}</Text></>;
  return onPress?<Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
    onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)}
    style={({pressed})=>[s.row,focused&&s.focus,disabled&&s.disabled,pressed&&s.pressed]}>{content}</Pressable>:<View style={[s.row,s.info]}>{content}</View>;
}
type Props={routine:Routine;displayTitle:string;now:Date;disabled:boolean;onEdit:()=>void;onExport:()=>void;onRemove:(keep:boolean)=>void;renderHeader:(trigger:React.ReactNode)=>React.ReactNode;footer?:React.ReactNode};
export function RoutineActions({routine,displayTitle,now,disabled,onEdit,onExport,onRemove,renderHeader,footer}:Props){
  const [open,setOpen]=useState(false),[remove,setRemove]=useState(false),[instructions,setInstructions]=useState(false),[focus,setFocus]=useState(false);
  let next:Date|undefined;try{next=nextRoutineStart(routine,now);}catch{}
  const date=next?.toLocaleDateString('pt-BR',{weekday:'short',day:'numeric',month:'short'})??'';
  const time=next?.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',hour12:false})??'';
  const exportLabel=routine.calendarUpdateNeeded?'Baixar .ics atualizado':routine.exported?'Baixar .ics novamente':'Adicionar à minha agenda (.ics)';
  const trigger=<Pressable accessibilityRole="button" accessibilityLabel={'Opções de '+displayTitle} accessibilityState={{expanded:open}} {...(Platform.OS==='web'?{'aria-expanded':open}:{})}
      onPress={()=>{setOpen(v=>!v);setRemove(false);setInstructions(false);}} onFocus={event=>setFocus(Platform.OS!=='web'||(event.target as unknown as HTMLElement)?.matches?.(':focus-visible')===true)} onBlur={()=>setFocus(false)}
      style={({pressed})=>[s.trigger,focus&&s.focus,pressed&&s.pressed]}><View style={{transform:[{translateY:-5}]}}><IconMark kind="dots"/></View></Pressable>;
  return <View style={s.wrap}>{renderHeader(trigger)}{footer}
    {open&&<View style={s.menu} testID={'routine-options-'+routine.id}>
      <Row icon="edit" label="Editar rotina" disabled={disabled} onPress={onEdit}/>
      {Platform.OS==='web'&&<>
        <Row icon="calendar" label={exportLabel} onPress={()=>{onExport();setInstructions(true);}}/>
        <Row icon="help" label={instructions?'Ocultar instruções':'Como importar'} onPress={()=>setInstructions(v=>!v)}/>
        {instructions&&<Text style={s.helper}>No Google Calendar (computador), abra Configurações → Importar e exportar. No Apple Calendar (Mac), use Arquivo → Importar. Confira os dias, horário e lembrete. A importação não é automática.</Text>}
      </>}
      {routine.calendarUpdateNeeded&&<Text style={s.helper}>A série externa não foi alterada. Atualize ou remova a série antiga antes de importar novamente.</Text>}
      <Row icon="bell" label={routine.reminder===0?'Lembrete na hora':'Lembrete: '+routine.reminder+' min antes'}/>
      {next&&<Row icon="clock" label={'Próxima ocorrência: '+date+' · '+time}/>}
      <View style={s.separator}/>
      <Row icon="trash" label="Remover do RhythmWay" destructive onPress={()=>setRemove(true)}/>
      {remove&&<View style={s.confirm}>
        <Text style={s.helper}>Isso não exclui eventos já criados na sua agenda. Manter histórico conserva as previsões anteriores e a conclusão de hoje, se registrada. Apagar histórico remove os registros locais desta rotina.</Text>
        <Row icon="trash" label="Remover e manter histórico" disabled={disabled} destructive onPress={()=>onRemove(true)}/>
        <Row icon="trash" label="Remover e apagar histórico" disabled={disabled} destructive onPress={()=>onRemove(false)}/>
        <Row icon="dots" label="Cancelar remoção" onPress={()=>setRemove(false)}/>
      </View>}
    </View>}
  </View>;
}
const s=StyleSheet.create({
  wrap:{alignSelf:'stretch',gap:4},trigger:{width:44,height:44,minWidth:44,minHeight:44,flexShrink:0,alignItems:'center',justifyContent:'center',borderRadius:22,borderWidth:2,borderColor:'transparent'},
  triggerText:{fontSize:13,color:P.green,fontWeight:'800'},menu:{borderTopWidth:1,borderColor:P.line,paddingTop:4,gap:2},
  row:{minHeight:48,flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:8,paddingVertical:4,borderRadius:10,borderWidth:2,borderColor:'transparent'},
  info:{minHeight:36,paddingVertical:2},rowText:{flex:1,minWidth:0,fontSize:14,lineHeight:19,fontWeight:'600'},focus:{borderColor:P.ink},disabled:{opacity:.5},pressed:{backgroundColor:P.soft},
  separator:{height:1,backgroundColor:P.line,marginVertical:4},helper:{color:P.muted,fontSize:12,lineHeight:18,paddingHorizontal:8,paddingVertical:4},
  confirm:{borderLeftWidth:3,borderColor:P.red,paddingLeft:6,gap:3},icon:{width:21,height:22,alignItems:'center',justifyContent:'center',flexShrink:0},
  dots:{flexDirection:'row',gap:3},dot:{width:4,height:4,borderRadius:2},pencil:{width:6,height:17,borderWidth:1.5,borderRadius:1,transform:[{rotate:'40deg'}]},pencilTip:{height:3,position:'absolute',bottom:-3,left:0,right:0},
  calendar:{width:19,height:19,borderWidth:1.5,borderRadius:3,padding:2},calendarHeader:{height:2},plus:{flex:1,alignItems:'center',justifyContent:'center'},plusH:{width:8,height:1.5},plusV:{position:'absolute',width:1.5,height:8},
  bell:{width:13,height:15,borderTopLeftRadius:8,borderTopRightRadius:8,borderWidth:1.5},clapper:{width:4,height:2,borderRadius:2},
  clock:{width:19,height:19,borderWidth:1.5,borderRadius:10,alignItems:'center',justifyContent:'center'},clockHand:{width:5,height:7,borderLeftWidth:1.5,borderBottomWidth:1.5,marginLeft:4,marginBottom:4},
  trashTop:{width:16,height:2,marginBottom:2},trash:{width:12,height:14,borderWidth:1.5,borderBottomLeftRadius:3,borderBottomRightRadius:3},help:{fontWeight:'800',fontSize:13},
});
