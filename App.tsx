import React, {useEffect,useRef,useState} from 'react';
import {ActivityIndicator, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { DAYS, DEFAULT_DRAFT, dayLabel, makeRoutine, nextStart, validate, type Day, type Draft, type Routine } from './src/routines';
import { availableCalendars, addRoutineToCalendar, downloadRoutine, type CalendarOption } from './src/calendar';

const KEY='rotinas:v1';
type Saved = Routine & { eventIds?: string[] };
const P = {bg:'#F4F5F0',ink:'#17251F',muted:'#53655B',line:'#DBE3DB',green:'#1B674D',soft:'#E8F1EB',white:'#FFFFFF',red:'#9D341F'};
const presets = [{label:'Seg a sex',days:[1,2,3,4,5] as Day[]},{label:'Seg, qua, sex',days:[1,3,5] as Day[]},{label:'Todos os dias',days:[1,2,3,4,5,6,0] as Day[]}];
function Chip({label,selected,onPress}:{label:string;selected?:boolean;onPress:()=>void}) {
  return <Pressable accessibilityRole="button" accessibilityState={{selected:!!selected}} onPress={onPress} style={({pressed})=>[s.chip,selected&&s.chipOn,pressed&&s.pressed]}><Text style={[s.chipText,selected&&s.chipTextOn]}>{label}</Text></Pressable>
}
function Button({label,onPress,disabled=false,secondary=false}:{label:string;onPress:()=>void;disabled?:boolean;secondary?:boolean}) {
  return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>[s.button,secondary&&s.buttonSecondary,disabled&&s.disabled,pressed&&s.pressed]}><Text style={[s.buttonText,secondary&&s.buttonSecondaryText]}>{label}</Text></Pressable>
}
export default function App() {
  const [draft,setDraft]=useState<Draft>({...DEFAULT_DRAFT});
  const [saved,setSaved]=useState<Saved[]>([]);
  const [ready,setReady]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [calendars,setCalendars]=useState<CalendarOption[]>([]);
  const [selected,setSelected]=useState<CalendarOption|null>(null);
  const [removeId,setRemoveId]=useState('');
  const lock=useRef(false);
  const wide=useWindowDimensions().width>=880;
  useEffect(()=>{let active=true;AsyncStorage.getItem(KEY).then(raw=>{if(active&&raw) {const parsed=JSON.parse(raw);if(Array.isArray(parsed))setSaved(parsed);}}).catch(()=>{if(active)setError('Não foi possível ler as rotinas salvas.');}).finally(()=>{if(active)setReady(true)});return()=>{active=false}},[]);
  function change<K extends keyof Draft>(key:K,value:Draft[K]){setDraft(current=>({...current,[key]:value}));setError('');setNotice('');}
  function toggle(day:Day){change('days',draft.days.includes(day)?draft.days.filter(d=>d!==day):[...draft.days,day]);}
  async function persist(next:Saved[]){await AsyncStorage.setItem(KEY,JSON.stringify(next));setSaved(next);}
  async function save(){
    if(lock.current||!ready)return; const invalid=validate(draft);
    if(invalid){setError(invalid);return;}
    lock.current=true;setBusy(true);setError('');setNotice('');
    try{
      if(Platform.OS!=='web'&&!selected){
        const options=await availableCalendars();setCalendars(options);
        if(!options.length)throw new Error('Nenhuma agenda editável encontrada. Configure Google ou iCloud no celular.');
        setSelected(options.length===1?options[0]:null);
        setNotice('Escolha a agenda abaixo e toque em salvar novamente.');
        return;
      }
      const routine=makeRoutine(draft);
      let completed:Saved;
      if(Platform.OS==='web'){
        completed={...routine,exported:true};
        await persist([completed,...saved]);
        try { downloadRoutine(completed); setNotice('Rotina salva! Importe o arquivo .ics na sua agenda para ativar a repetição e o lembrete.'); }
        catch {setNotice('Rotina salva. Use “Baixar .ics” para exportar novamente.');}
      } else {
        const ids=await addRoutineToCalendar(routine,selected!);
        completed={...routine,eventIds:ids,calendarName:selected!.label};
        try { await persist([completed,...saved]); }
        catch {setSaved([completed,...saved]);setNotice('Evento criado na agenda, mas o registro local não pôde ser salvo. Evite criar novamente.');return;}
        setNotice('Rotina adicionada à agenda '+selected!.label+'.');
      }
      setDraft({...DEFAULT_DRAFT});setRemoveId('');
    }catch(e){setError(e instanceof Error?e.message:'Não foi possível adicionar a rotina.');}
    finally{lock.current=false;setBusy(false);}
  }
  async function removeLocal(id:string){try{await persist(saved.filter(r=>r.id!==id));setRemoveId('');setNotice('Registro removido do app. Se já importado, exclua a série também na sua agenda.');}catch{setError('Não foi possível remover o registro.');}}
  const next=(()=>{try{if(validate({...draft,title:draft.title||'Rotina'}))return '';return nextStart({...draft,title:draft.title||'Rotina'}).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'short'});}catch{return ''}})();
  return <SafeAreaView style={s.safe}><StatusBar style="dark"/><ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
    <View style={s.shell}>
      <View style={s.top}><View style={s.brandIcon}><Text style={s.brandMark}>✓</Text></View><Text style={s.brand}>rotinas.</Text><View style={s.tag}><Text style={s.tagText}>SEU RITMO</Text></View></View>
      <View style={s.hero}><Text style={s.kicker}>UM DIA DE CADA VEZ</Text><Text style={s.heroTitle}>{'Pequenas ações,\ngrandes hábitos.'}</Text><Text style={s.heroSub}>Organize sua semana em poucos toques. Sua agenda cuida dos lembretes.</Text></View>
      <View style={[s.columns,wide&&s.columnsWide]}>
        <View style={[s.card,wide&&{flex:1.35}]}>
          <Text style={s.sectionNumber}>01 / NOVA ROTINA</Text><Text style={s.title}>O que você quer fazer?</Text>
          <Text style={s.label}>Atividade</Text><TextInput accessibilityLabel="Atividade" placeholder="Ex.: Ler um livro" placeholderTextColor="#829086" style={s.input} value={draft.title} maxLength={100} onChangeText={v=>change('title',v)} />
          <Text style={s.label}>Repetir</Text><View style={s.row}>{presets.map(p=><Chip key={p.label} label={p.label} selected={p.days.length===draft.days.length&&p.days.every(d=>draft.days.includes(d))} onPress={()=>change('days',p.days)}/>)}</View>
          <View style={[s.row,{marginTop:8}]}>{DAYS.map(d=><Chip key={d.value} label={d.short} selected={draft.days.includes(d.value)} onPress={()=>toggle(d.value)}/>)}</View>
          <Text style={s.label}>Horário (24 horas)</Text><TextInput accessibilityLabel="Horário" style={s.input} value={draft.time} onChangeText={v=>change('time',v)} maxLength={5} placeholder="08:00"/>
          <Text style={s.label}>Duração</Text><View style={s.row}>{[10,15,30,45,60].map(n=><Chip key={n} label={n+' min'} selected={draft.duration===n} onPress={()=>change('duration',n)}/>)}</View>
          <Text style={s.label}>Lembrete</Text><View style={s.row}>{[0,5,10,15,30].map(n=><Chip key={n} label={n===0?'Na hora':n+' min antes'} selected={draft.reminder===n} onPress={()=>change('reminder',n)}/>)}</View>
          {Platform.OS!=='web'&&calendars.length>0&&<><Text style={s.label}>Agenda de destino</Text><View style={s.row}>{calendars.map(c=><Chip key={c.id} label={c.label} selected={selected?.id===c.id} onPress={()=>setSelected(c)}/>)}</View></>}
          {next!==''&&<View style={s.preview}><Text style={s.previewTitle}>PRÓXIMA VEZ</Text><Text style={s.previewText}>{next} às {draft.time} · {draft.duration} min</Text></View>}
          {error!==''&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
          {notice!==''&&<Text accessibilityRole="alert" style={s.notice}>{notice}</Text>}
          <Button label={busy?'Salvando…':Platform.OS==='web'?'Salvar e baixar para agenda':selected?'Salvar na agenda':'Escolher agenda e salvar'} onPress={save} disabled={busy||!ready}/>
          <Text style={s.help}>{Platform.OS==='web'?'No navegador, importe o arquivo .ics no Google Calendar ou Apple Calendar. Confira o lembrete após importar.':'O lembrete fica no calendário escolhido no celular. O app não precisa ficar aberto.'}</Text>
        </View>
        <View style={[s.listCard,wide&&{flex:1}]}>
          <Text style={s.sectionNumber}>02 / SUA SEMANA</Text><Text style={s.title}>Minhas rotinas <Text style={s.count}>({saved.length})</Text></Text>
          {!ready?<ActivityIndicator color={P.green}/>:saved.length===0?<View style={s.empty}><Text style={s.emptyIcon}>◷</Text><Text style={s.emptyTitle}>Um começo tranquilo.</Text><Text style={s.emptyText}>Suas atividades recorrentes aparecem aqui assim que você as adiciona.</Text></View>:saved.map(r=><View key={r.id} style={s.routine}>
            <View style={s.routineTop}><View style={s.dot}/><Text style={s.routineTitle}>{r.title}</Text></View><Text style={s.routineMeta}>{dayLabel(r.days)} · {r.time} · {r.duration} min</Text><Text style={s.routineMeta}>{r.reminder===0?'Lembrete na hora':'Lembrete '+r.reminder+' min antes'}</Text>
            <Text style={s.routineStatus}>{r.calendarName?'Na agenda: '+r.calendarName:'Arquivo .ics preparado · importação manual'}</Text>
            <View style={s.row}>{Platform.OS==='web'&&<Chip label="Baixar .ics" onPress={()=>downloadRoutine(r)}/>}<Chip label="Remover registro" onPress={()=>setRemoveId(r.id)}/></View>
            {removeId===r.id&&<View style={{marginTop:8}}><Text style={s.help}>Isso não exclui eventos já criados na sua agenda.</Text><View style={s.row}><Chip label="Cancelar" onPress={()=>setRemoveId('')}/><Chip label="Confirmar remoção" onPress={()=>removeLocal(r.id)}/></View></View>}
          </View>)}
          <Text style={s.foot}>Sem conta, sem ranking, sem pressão. Apenas tempo para o que importa.</Text>
        </View>
      </View>
      <Text style={s.footer}>ROTINAS • V0.1</Text>
    </View>
  </ScrollView></SafeAreaView>
}
const s=StyleSheet.create({
  safe:{flex:1,backgroundColor:P.bg},page:{alignItems:'center',paddingHorizontal:18,paddingTop:24,paddingBottom:40},shell:{width:'100%',maxWidth:980},
  top:{flexDirection:'row',alignItems:'center',gap:8},brandIcon:{width:36,height:36,borderRadius:12,backgroundColor:P.green,alignItems:'center',justifyContent:'center'},brandMark:{color:P.white,fontSize:23,fontWeight:'800'},brand:{color:P.ink,fontSize:25,fontWeight:'800',letterSpacing:-1},tag:{marginLeft:'auto',borderColor:P.line,borderWidth:1,borderRadius:30,paddingHorizontal:12,paddingVertical:7},tagText:{color:P.green,fontSize:10,fontWeight:'800',letterSpacing:1.5},
  hero:{marginTop:35,marginBottom:24},kicker:{color:P.green,fontSize:11,letterSpacing:2,fontWeight:'800'},heroTitle:{fontWeight:'900',fontSize:37,lineHeight:42,letterSpacing:-1.7,color:P.ink,marginTop:9},heroSub:{fontSize:15,color:P.muted,lineHeight:22,marginTop:10,maxWidth:480},
  columns:{gap:16},columnsWide:{flexDirection:'row',alignItems:'flex-start'},card:{flexShrink:0,borderRadius:22,backgroundColor:P.white,padding:20,borderColor:P.line,borderWidth:1},listCard:{flexShrink:0,borderRadius:22,backgroundColor:P.white,padding:20,borderColor:P.line,borderWidth:1},sectionNumber:{color:P.green,fontSize:10,fontWeight:'800',letterSpacing:1.6},title:{color:P.ink,fontSize:23,fontWeight:'800',letterSpacing:-.7,marginTop:7,marginBottom:16},count:{color:P.muted,fontSize:16},
  label:{fontSize:13,fontWeight:'700',color:P.ink,marginTop:14,marginBottom:8},input:{borderWidth:1,borderColor:P.line,backgroundColor:'#FAFBF8',color:P.ink,borderRadius:12,padding:13,fontSize:16,minHeight:49},row:{flexDirection:'row',flexWrap:'wrap',gap:7},chip:{minHeight:38,borderWidth:1,borderColor:P.line,borderRadius:10,justifyContent:'center',paddingHorizontal:11,paddingVertical:8},chipOn:{borderColor:P.green,backgroundColor:P.soft},chipText:{fontSize:13,color:P.muted,fontWeight:'600'},chipTextOn:{color:P.green,fontWeight:'800'},button:{marginTop:16,minHeight:52,borderRadius:13,backgroundColor:P.green,justifyContent:'center',alignItems:'center',padding:12},buttonText:{color:P.white,fontWeight:'800',fontSize:15,textAlign:'center'},buttonSecondary:{backgroundColor:P.soft},buttonSecondaryText:{color:P.green},pressed:{opacity:.75},disabled:{opacity:.5},preview:{marginTop:18,padding:13,backgroundColor:P.soft,borderRadius:12},previewTitle:{fontSize:10,fontWeight:'800',letterSpacing:1,color:P.green},previewText:{marginTop:4,fontSize:13,color:P.ink,fontWeight:'600'},error:{color:P.red,marginTop:12,fontSize:13},notice:{color:P.green,marginTop:12,fontSize:13,lineHeight:20},help:{color:P.muted,fontSize:12,lineHeight:18,marginTop:10},
  empty:{alignItems:'center',paddingVertical:32,paddingHorizontal:16,backgroundColor:'#F8FAF6',borderRadius:16},emptyIcon:{color:P.green,fontSize:44},emptyTitle:{color:P.ink,fontWeight:'800',fontSize:17,marginTop:12},emptyText:{textAlign:'center',fontSize:13,color:P.muted,lineHeight:20,marginTop:6},routine:{borderTopWidth:1,borderColor:P.line,paddingTop:15,paddingBottom:15},routineTop:{flexDirection:'row',alignItems:'center',gap:7},dot:{width:8,height:8,borderRadius:4,backgroundColor:P.green},routineTitle:{color:P.ink,fontSize:17,fontWeight:'800',flex:1},routineMeta:{color:P.muted,fontSize:13,marginTop:5},routineStatus:{fontSize:11,color:P.green,fontWeight:'700',marginTop:8,marginBottom:8},foot:{fontSize:12,color:P.muted,lineHeight:18,marginTop:18},footer:{marginTop:26,textAlign:'center',color:P.muted,letterSpacing:1,fontSize:10},
});
