import React, {useEffect,useRef,useState} from 'react';
import {ActivityIndicator, Image, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { DAYS, DEFAULT_DRAFT, dayLabel, endAt, makeRoutine, nextStart, validate, type Day, type Draft, type Routine } from './src/routines';
import { availableCalendars, addRoutineToCalendar, downloadRoutine, type CalendarOption } from './src/calendar';

const KEY='rotinas:v1';
type Saved = Routine & { eventIds?: string[] };
const P = {bg:'#F5F8FA',ink:'#051624',muted:'#52636F',line:'#D5E0E5',green:'#00786D',teal:'#00AA99',soft:'#EDF5F4',white:'#FFFFFF',red:'#9D341F'};
const weekdays: Day[]=[1,2,3,4,5];
const everyday: Day[]=[1,2,3,4,5,6,0];
type RepeatMode='weekdays'|'daily'|'custom';
const formatTime=(date:Date)=>date.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',hour12:false});
function Chip({label,selected,onPress,accessibleLabel}:{label:string;selected?:boolean;onPress:()=>void;accessibleLabel?:string}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibleLabel||label} accessibilityState={{selected:!!selected}} onPress={onPress} style={({pressed})=>[s.chip,selected&&s.chipOn,pressed&&s.pressed]}><Text style={[s.chipText,selected&&s.chipTextOn]}>{selected?'✓ ':''}{label}</Text></Pressable>
}
function Button({label,onPress,disabled=false,secondary=false}:{label:string;onPress:()=>void;disabled?:boolean;secondary?:boolean}) {
  return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>[s.button,secondary&&s.buttonSecondary,disabled&&s.disabled,pressed&&s.pressed]}><Text style={[s.buttonText,secondary&&s.buttonSecondaryText]}>{label}</Text></Pressable>
}
export default function App() {
  const [draft,setDraft]=useState<Draft>({...DEFAULT_DRAFT});
  const [saved,setSaved]=useState<Saved[]>([]);
  const [repeatMode,setRepeatMode]=useState<RepeatMode>('weekdays');
  const [formOpen,setFormOpen]=useState(true);
  const [latestId,setLatestId]=useState('');
  const [instructionsFor,setInstructionsFor]=useState('');
  const [ready,setReady]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [calendars,setCalendars]=useState<CalendarOption[]>([]);
  const [selected,setSelected]=useState<CalendarOption|null>(null);
  const [removeId,setRemoveId]=useState('');
  const lock=useRef(false);
  const wide=useWindowDimensions().width>=880;
  useEffect(()=>{let active=true;AsyncStorage.getItem(KEY).then(raw=>{if(active&&raw) {const parsed=JSON.parse(raw);if(Array.isArray(parsed)){setSaved(parsed);if(parsed.length)setFormOpen(false);}}}).catch(()=>{if(active)setError('Não foi possível ler as rotinas salvas.');}).finally(()=>{if(active)setReady(true)});return()=>{active=false}},[]);
  function change<K extends keyof Draft>(key:K,value:Draft[K]){setDraft(current=>({...current,[key]:value}));setError('');setNotice('');}
  function chooseMode(mode:RepeatMode){setRepeatMode(mode);if(mode==='weekdays')change('days',weekdays);if(mode==='daily')change('days',everyday);}
  function resetDraft(){setDraft({...DEFAULT_DRAFT});setRepeatMode('weekdays');}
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
        completed={...routine,exported:false};
        await persist([completed,...saved]);
        setLatestId(completed.id);
        setNotice('Rotina salva neste aparelho. Adicione à sua agenda para receber os lembretes.');
      } else {
        const ids=await addRoutineToCalendar(routine,selected!);
        completed={...routine,eventIds:ids,calendarName:selected!.label};
        try { await persist([completed,...saved]); }
        catch {setSaved([completed,...saved]);resetDraft();setFormOpen(false);setNotice('Evento criado na agenda, mas o registro local não pôde ser salvo. Evite criar novamente.');return;}
        setNotice('Rotina adicionada à agenda '+selected!.label+'.');
      }
      resetDraft();setRemoveId('');setFormOpen(false);
    }catch(e){setError(e instanceof Error?e.message:'Não foi possível adicionar a rotina.');}
    finally{lock.current=false;setBusy(false);}
  }
  async function removeLocal(id:string){try{await persist(saved.filter(r=>r.id!==id));setRemoveId('');setNotice('Registro removido do app. Se já importado, exclua a série também na sua agenda.');}catch{setError('Não foi possível remover o registro.');}}
  async function exportRoutine(r:Saved){try{downloadRoutine(r); if(!r.exported)await persist(saved.map(item=>item.id===r.id?{...item,exported:true}:item));setInstructionsFor(r.id);setNotice('Arquivo preparado. A importação e o lembrete ainda precisam ser confirmados na agenda.');}catch{setError('Não foi possível preparar o arquivo. Tente novamente.');}}
  const next=(()=>{try{if(validate({...draft,title:draft.title||'Rotina'}))return '';const date=nextStart({...draft,title:draft.title||'Rotina'});return date.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'short'})+', '+formatTime(date)+'–'+formatTime(endAt(date,draft.duration));}catch{return ''}})();
  const sortedSaved=[...saved].sort((a,b)=>{try{return nextStart(a).getTime()-nextStart(b).getTime()}catch{return 0}});
  const nextLabel=(r:Saved)=>{try{const date=nextStart(r);return date.toLocaleDateString('pt-BR',{weekday:'short',day:'numeric',month:'short'})+' · '+formatTime(date);}catch{return 'Horário indisponível'}};
  const formatInputTime=(v:string)=>{const digits=v.replace(/[^0-9]/g,'').slice(0,4);return digits.length>2?digits.slice(0,2)+':'+digits.slice(2):digits;};
  return <SafeAreaView style={s.safe}><StatusBar style="dark"/><ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
    <View style={s.shell}>
      <View style={s.top}><Image accessibilityLabel="Símbolo RhythmWay" style={s.brandIcon} source={require('./assets/brand/rhythmway-icon.png')}/><View style={s.brandText}><Text style={s.brand}>RhythmWay</Text><Text style={s.slogan}>Find your rhythm. Your way.</Text></View>{wide&&<View style={s.tag}><Text style={s.tagText}>SEU RITMO</Text></View>}</View>
      <View style={s.hero}><Text style={s.kicker}>UM DIA DE CADA VEZ</Text><Text style={s.heroTitle}>{'Pequenas ações,\ngrandes hábitos.'}</Text><Text style={s.heroSub}>Organize sua semana em poucos toques. Adicione as rotinas à agenda para receber lembretes.</Text></View>
      <View style={[s.columns,wide&&s.columnsWide]}>
        {formOpen&&<View style={[s.card,wide&&{flex:1.35}]}>
          <Text style={s.sectionNumber}>01 / NOVA ROTINA</Text><Text style={s.title}>O que você quer fazer?</Text>
          <Text style={s.label}>Atividade</Text><TextInput accessibilityLabel="Atividade" placeholder="Ex.: Ler um livro" placeholderTextColor="#657786" style={s.input} value={draft.title} maxLength={100} onChangeText={v=>change('title',v)} />
          <Text style={s.label}>Repetir</Text><View style={s.row}><Chip label="Segunda a sexta" selected={repeatMode==='weekdays'} onPress={()=>chooseMode('weekdays')}/><Chip label="Todos os dias" selected={repeatMode==='daily'} onPress={()=>chooseMode('daily')}/><Chip label="Dias específicos" selected={repeatMode==='custom'} onPress={()=>chooseMode('custom')}/></View>
          {repeatMode==='custom'&&<View style={[s.row,{marginTop:8}]}>{DAYS.map(d=><Chip key={d.value} label={d.short} accessibleLabel={d.name} selected={draft.days.includes(d.value)} onPress={()=>toggle(d.value)}/>)}</View>}
          <Text style={s.label}>Horário (24 horas)</Text><TextInput accessibilityLabel="Horário" style={s.input} value={draft.time} keyboardType={Platform.OS==='web'?'default':'number-pad'} onChangeText={v=>change('time',formatInputTime(v))} maxLength={5} placeholder="08:00"/>
          <Text style={s.label}>Duração</Text><View style={s.row}>{[10,15,30,45,60].map(n=><Chip key={n} label={n+' min'} selected={draft.duration===n} onPress={()=>change('duration',n)}/>)}</View>
          <Text style={s.label}>Lembrete</Text><View style={s.row}>{[0,5,10,15,30].map(n=><Chip key={n} label={n===0?'Na hora':n+' min antes'} selected={draft.reminder===n} onPress={()=>change('reminder',n)}/>)}</View>
          {Platform.OS!=='web'&&calendars.length>0&&<><Text style={s.label}>Agenda de destino</Text><View style={s.row}>{calendars.map(c=><Chip key={c.id} label={c.label} selected={selected?.id===c.id} onPress={()=>setSelected(c)}/>)}</View></>}
          {next!==''&&<View style={s.preview}><Text style={s.previewTitle}>PRIMEIRA OCORRÊNCIA</Text><Text style={s.previewText}>{dayLabel(draft.days)} · {next} · {draft.duration} min</Text></View>}
          {error!==''&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
          {notice!==''&&<Text accessibilityRole="alert" style={s.notice}>{notice}</Text>}
          <Button label={busy?'Salvando…':Platform.OS==='web'?'Salvar rotina':selected?'Salvar na agenda':'Escolher agenda'} onPress={save} disabled={busy||!ready}/>
          <Text style={s.help}>{Platform.OS==='web'?'No navegador, salve a atividade localmente e depois baixe o arquivo .ics para importar na agenda.':'O app solicitará acesso à agenda para criar eventos recorrentes. Você escolhe onde salvar.'}</Text>
        </View>}
        <View style={[s.listCard,wide&&{flex:1}]}>
          <Text style={s.sectionNumber}>02 / SUA SEMANA</Text><Text style={s.title}>Minhas rotinas <Text style={s.count}>({saved.length})</Text></Text>{!formOpen&&<Button label="+ Nova rotina" onPress={()=>{setFormOpen(true);setNotice('');setError('');}}/>}{!formOpen&&notice!==''&&<Text accessibilityRole="alert" style={s.notice}>{notice}</Text>}{!formOpen&&error!==''&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
          {!ready?<ActivityIndicator color={P.green}/>:saved.length===0?<View style={s.empty}><Text style={s.emptyIcon}>◷</Text><Text style={s.emptyTitle}>Um começo tranquilo.</Text><Text style={s.emptyText}>Suas atividades recorrentes aparecem aqui assim que você as adiciona.</Text></View>:sortedSaved.map(r=><View key={r.id} style={s.routine}>
            <View style={s.routineTop}><Text style={s.routineTitle}>{r.title}</Text></View><Text style={s.routineMeta}>{dayLabel(r.days)} · {r.time} · {r.duration} min</Text><Text style={s.routineMeta}>{r.reminder===0?'Lembrete na hora':'Lembrete '+r.reminder+' min antes'}</Text>
            <Text style={s.routineMeta}>Próxima vez: {nextLabel(r)}</Text>
            <Text style={s.routineStatus}>{r.calendarName?'Na agenda: '+r.calendarName:r.exported?'Arquivo preparado · importação não confirmada':'Salva no aparelho · falta adicionar à agenda'}</Text>
            {Platform.OS==='web'&&<View style={{marginBottom:8}}><Button label={r.exported?'Baixar .ics novamente':'Adicionar à minha agenda (.ics)'} secondary={r.id!==latestId} onPress={()=>exportRoutine(r)}/><Chip label={instructionsFor===r.id?'Ocultar instruções':'Como importar'} onPress={()=>setInstructionsFor(instructionsFor===r.id?'':r.id)}/>{instructionsFor===r.id&&<View style={s.preview}><Text style={s.help}>No Google Calendar (computador), abra Configurações → Importar e exportar e selecione o arquivo. No Apple Calendar (Mac), use Arquivo → Importar. Confira dias, horário e lembrete. A importação não é automática.</Text></View>}</View>}
            <Chip label="Remover do RhythmWay" onPress={()=>setRemoveId(r.id)}/>
            {removeId===r.id&&<View style={{marginTop:8}}><Text style={s.help}>Isso não exclui eventos já criados na sua agenda.</Text><View style={s.row}><Chip label="Cancelar" onPress={()=>setRemoveId('')}/><Chip label="Confirmar remoção" onPress={()=>removeLocal(r.id)}/></View></View>}
          </View>)}
          <Text style={s.foot}>Sem conta, sem ranking, sem pressão. Apenas tempo para o que importa.</Text>
        </View>
      </View>
      <View style={s.footer}><Image accessibilityLabel="Símbolo RhythmWay no rodapé" style={s.footerIcon} source={require('./assets/brand/rhythmway-icon.png')}/><Text style={s.footerText}>RHYTHMWAY • V0.3</Text></View>
    </View>
  </ScrollView></SafeAreaView>
}
const s=StyleSheet.create({
  safe:{flex:1,backgroundColor:P.bg},page:{alignItems:'center',paddingHorizontal:18,paddingTop:24,paddingBottom:40},shell:{width:'100%',maxWidth:980},
  top:{flexDirection:'row',alignItems:'center',gap:12},brandIcon:{width:48,height:48,borderRadius:12},brandText:{flex:1,minWidth:0},brand:{color:P.ink,fontSize:25,fontWeight:'800',letterSpacing:-.9},slogan:{color:P.muted,fontSize:12,lineHeight:17,marginTop:1},tag:{marginLeft:'auto',borderColor:P.line,borderWidth:1,borderRadius:30,paddingHorizontal:12,paddingVertical:7},tagText:{color:P.green,fontSize:10,fontWeight:'800',letterSpacing:1.5},
  hero:{marginTop:24,marginBottom:24,backgroundColor:P.ink,borderRadius:23,padding:24},kicker:{color:'#5EDDD2',fontSize:11,letterSpacing:2,fontWeight:'800'},heroTitle:{fontWeight:'900',fontSize:34,lineHeight:39,letterSpacing:-1.6,color:P.white,marginTop:9},heroSub:{fontSize:15,color:'#D8E6E9',lineHeight:22,marginTop:10,maxWidth:480},
  columns:{gap:16},columnsWide:{flexDirection:'row',alignItems:'flex-start'},card:{flexShrink:0,borderRadius:22,backgroundColor:P.white,padding:20,borderColor:P.line,borderWidth:1},listCard:{flexShrink:0,borderRadius:22,backgroundColor:P.white,padding:20,borderColor:P.line,borderWidth:1},sectionNumber:{color:P.green,fontSize:10,fontWeight:'800',letterSpacing:1.6},title:{color:P.ink,fontSize:23,fontWeight:'800',letterSpacing:-.7,marginTop:7,marginBottom:16},count:{color:P.muted,fontSize:16},
  label:{fontSize:13,fontWeight:'700',color:P.ink,marginTop:14,marginBottom:8},input:{borderWidth:1,borderColor:P.line,backgroundColor:'#F8FAFC',color:P.ink,borderRadius:12,padding:13,fontSize:16,minHeight:49},row:{flexDirection:'row',flexWrap:'wrap',gap:7},chip:{minHeight:48,borderWidth:1,borderColor:P.line,borderRadius:10,justifyContent:'center',paddingHorizontal:11,paddingVertical:8},chipOn:{borderColor:P.green,backgroundColor:P.soft},chipText:{fontSize:14,color:P.muted,fontWeight:'600'},chipTextOn:{color:P.green,fontWeight:'800'},button:{marginTop:16,minHeight:52,borderRadius:13,backgroundColor:P.green,justifyContent:'center',alignItems:'center',padding:12},buttonText:{color:P.white,fontWeight:'800',fontSize:15,textAlign:'center'},buttonSecondary:{backgroundColor:P.soft},buttonSecondaryText:{color:P.green},pressed:{opacity:.75},disabled:{opacity:.5},preview:{marginTop:18,padding:13,backgroundColor:P.soft,borderRadius:12},previewTitle:{fontSize:10,fontWeight:'800',letterSpacing:1,color:P.green},previewText:{marginTop:4,fontSize:13,color:P.ink,fontWeight:'600'},error:{color:P.red,marginTop:12,fontSize:13},notice:{color:P.green,marginTop:12,fontSize:13,lineHeight:20},help:{color:P.muted,fontSize:12,lineHeight:18,marginTop:10},
  empty:{alignItems:'center',paddingVertical:32,paddingHorizontal:16,backgroundColor:'#F5F8FA',borderRadius:16},emptyIcon:{color:P.green,fontSize:44},emptyTitle:{color:P.ink,fontWeight:'800',fontSize:17,marginTop:12},emptyText:{textAlign:'center',fontSize:13,color:P.muted,lineHeight:20,marginTop:6},routine:{borderTopWidth:1,borderColor:P.line,paddingTop:15,paddingBottom:15},routineTop:{flexDirection:'row',alignItems:'center',gap:7},dot:{width:8,height:8,borderRadius:4,backgroundColor:P.green},routineTitle:{color:P.ink,fontSize:17,fontWeight:'800',flex:1},routineMeta:{color:P.muted,fontSize:13,marginTop:5},routineStatus:{fontSize:11,color:P.green,fontWeight:'700',marginTop:8,marginBottom:8},foot:{fontSize:12,color:P.muted,lineHeight:18,marginTop:18},footer:{marginTop:26,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},footerIcon:{width:20,height:20,borderRadius:5},footerText:{color:P.muted,letterSpacing:1,fontSize:10},
});
