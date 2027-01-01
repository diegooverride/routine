import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable,
  SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
  type StyleProp, type ViewStyle, type ScrollViewInstance,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import {
  DEFAULT_DRAFT, DURATION_PRESETS, MAX_DURATION_MINUTES, ROUTINE_PRESETS,
  dayLabel, draftFromPreset, endAt, localDateKey, makeRoutine, nextStart, parseDurationMinutes,
  validate, type Day, type Draft, type Routine, type RoutinePreset,
} from './src/routines';
import { availableCalendars, addRoutineToCalendar, downloadRoutine, type CalendarOption } from './src/calendar';
import { AGENDA_VIEWS, SUNDAY_FIRST, localDay, occurrencesOn, shiftPeriod, type AgendaView } from './src/agenda';
import { AgendaPanel, CalendarCount, PeriodNavigation } from './src/AgendaPanel';
import { CompletionButton, ProgressPanel } from './src/ProgressPanel';
import { TRACKING_KEY, emptyTracking, decodeTracking, ensureTrackingAnchors, effectiveRoutine, isComplete,
  setCompletion, removeRoutineHistory, monthlyStats, type TrackingState } from './src/tracking';

const KEY = 'rotinas:v1';
type Saved = Routine & { eventIds?: string[] };
type RepeatMode = 'weekdays' | 'daily' | 'custom';
const P = { bg:'#F5F8FA', ink:'#051624', muted:'#52636F', line:'#D5E0E5', outline:'#7B909C', green:'#00786D', teal:'#00AA99', soft:'#EDF5F4', white:'#FFFFFF', red:'#9D341F' };
const weekdays: Day[] = [1,2,3,4,5];
const everyday: Day[] = [1,2,3,4,5,6,0];
const logo = require('./assets/brand/rhythmway-icon.png');
const formatTime = (date: Date) => date.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',hour12:false});
const dateLabel = (date: Date) => date.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
const shortDate = (date: Date) => date.toLocaleDateString('pt-BR',{weekday:'short',day:'numeric',month:'short'});
const cap = (value: string) => value.charAt(0).toLocaleUpperCase('pt-BR')+value.slice(1);
const durationLabel = (minutes: number) => minutes < 60 ? minutes+' min' : Math.floor(minutes/60)+'h'+(minutes%60?' '+minutes%60+' min':'');
function repeatModeFor(days: Day[]): RepeatMode {
  return days.length===7 ? 'daily' : days.length===5&&weekdays.every(d=>days.includes(d)) ? 'weekdays' : 'custom';
}

function Chip({label,selected,onPress,accessibleLabel,disabled=false,variant}: {
  label:string;selected?:boolean;onPress:()=>void;accessibleLabel?:string;disabled?:boolean;variant?:'repeat'|'day';
}) {
  const [focused,setFocused]=useState(false);
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibleLabel||label}
    accessibilityState={{...(selected!==undefined?{selected}:{}),disabled}}
    {...(Platform.OS==='web'&&selected!==undefined?{'aria-pressed':selected}:{})} disabled={disabled} onPress={onPress}
    onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)}
    style={({pressed})=>[s.chip,variant==='repeat'&&s.repeatChip,variant==='day'&&s.dayChip,selected&&s.chipOn,selected&&variant==='day'&&s.dayChipOn,focused&&s.focused,pressed&&s.pressed,disabled&&s.disabled]}>
    <Text style={[s.chipText,variant==='repeat'&&s.repeatChipText,variant==='day'&&s.dayChipText,selected&&s.chipTextOn,selected&&variant==='day'&&s.dayChipTextOn]}>{selected&&variant!=='day'?'✓ ':''}{label}</Text>
  </Pressable>;
}
function Button({label,onPress,disabled=false,secondary=false,style}: {
  label:string;onPress:()=>void;disabled?:boolean;secondary?:boolean;style?:StyleProp<ViewStyle>;
}) {
  const [focused,setFocused]=useState(false);
  return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled}
    onPress={onPress} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)}
    style={({pressed})=>[s.button,secondary&&s.buttonSecondary,focused&&s.focused,disabled&&s.disabled,pressed&&s.pressed,style]}>
    <Text style={[s.buttonText,secondary&&s.buttonSecondaryText]}>{label}</Text>
  </Pressable>;
}
function ProgressMark({inverse=false}:{inverse?:boolean}) {
  return <View style={s.progressMark} accessible={false}>
    <View style={[s.progressBar,{height:9,backgroundColor:inverse?'#D8E6E9':P.green}]}/>
    <View style={[s.progressBar,{height:16,backgroundColor:inverse?P.white:P.green}]}/>
    <View style={[s.progressBar,{height:24,backgroundColor:inverse?P.teal:P.green}]}/>
  </View>;
}
function PresetMark({kind}:{kind:RoutinePreset['key']}) {
  if(kind==='movement')return <ProgressMark/>;
  if(kind==='reading')return <View style={s.bookMark} accessible={false}><View style={s.bookSpine}/><View style={s.bookLines}><View style={s.bookLine}/><View style={s.bookLine}/><View style={s.bookLine}/></View></View>;
  return <Text style={s.suggestionGlyph}>Aa</Text>;
}
function Field({label,children}:{label:string;children:React.ReactNode}) {
  return <View style={s.field}><Text style={s.label}>{label}</Text>{children}</View>;
}

export default function App() {
  const [draft,setDraft]=useState<Draft>({...DEFAULT_DRAFT,days:[...DEFAULT_DRAFT.days]});
  const [saved,setSaved]=useState<Saved[]>([]);
  const [tracking,setTracking]=useState<TrackingState>(emptyTracking);
  const [trackingReady,setTrackingReady]=useState(false);
  const [trackingBusy,setTrackingBusy]=useState(false);
  const [trackingError,setTrackingError]=useState('');
  const trackingLock=useRef(false);
  const [repeatMode,setRepeatMode]=useState<RepeatMode>('weekdays');
  const [durationMode,setDurationMode]=useState<'preset'|'custom'>('preset');
  const [customDuration,setCustomDuration]=useState('');
  const [formOpen,setFormOpen]=useState(false);
  const [latestId,setLatestId]=useState('');
  const [detailsFor,setDetailsFor]=useState('');
  const [instructionsFor,setInstructionsFor]=useState('');
  const [ready,setReady]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [formError,setFormError]=useState('');
  const [formNotice,setFormNotice]=useState('');
  const [calendars,setCalendars]=useState<CalendarOption[]>([]);
  const [selected,setSelected]=useState<CalendarOption|null>(null);
  const [removeId,setRemoveId]=useState('');
  const [now,setNow]=useState(()=>new Date());
  const [focusedAction,setFocusedAction]=useState('');
  const [agendaView,setAgendaView]=useState<AgendaView>('list');
  const [agendaAnchor,setAgendaAnchor]=useState(()=>localDay(new Date()));
  const [viewMenuOpen,setViewMenuOpen]=useState(false);
  const routineScrollRef=useRef<ScrollViewInstance>(null);
  const lock=useRef(false);
  const {width,height,fontScale}=useWindowDimensions();
  const [webViewportHeight,setWebViewportHeight]=useState<number|null>(null);
  const availableHeight=webViewportHeight??height;
  const wide=width>=880;
  const roomy=width>=390;
  const compactHeight=availableHeight<700;
  const wrapRepeat=width<330||fontScale>1.2;
  const agendaLabel=AGENDA_VIEWS.find(v=>v.key===agendaView)!.label;
  // Keep the dashboard accessible on short viewports, landscape and large text.
  const fallback=availableHeight<580||width<330||fontScale>1.2;
  const webHeightStyle:ViewStyle|undefined=Platform.OS==='web'?{height:availableHeight,maxHeight:availableHeight,width:'100%'}:undefined;
  useEffect(()=>{
    if(Platform.OS!=='web'||typeof window==='undefined')return;
    const viewport=window.visualViewport;
    const sync=()=>setWebViewportHeight(Math.floor(viewport?.height||window.innerHeight));
    sync();
    window.addEventListener('resize',sync);
    viewport?.addEventListener('resize',sync);
    return ()=>{window.removeEventListener('resize',sync);viewport?.removeEventListener('resize',sync);};
  },[]);

  useEffect(()=>{
    let active=true;
    async function load(){
      let routines:Saved[];
      try{
        const raw=await AsyncStorage.getItem(KEY), parsed=raw===null?[]:JSON.parse(raw);
        if(!Array.isArray(parsed))throw new Error('Rotinas inválidas.');
        routines=parsed;
        if(active)setSaved(routines);
      }catch{
        if(active){setError('Não foi possível ler as rotinas salvas.');setReady(true);}
        return;
      }
      try{
        const previous=decodeTracking(await AsyncStorage.getItem(TRACKING_KEY));
        const anchored=ensureTrackingAnchors(previous,routines,new Date());
        if(anchored!==previous)await AsyncStorage.setItem(TRACKING_KEY,JSON.stringify(anchored));
        if(active){setTracking(anchored);setTrackingReady(true);}
      }catch{
        if(active)setTrackingError('Não foi possível ler o acompanhamento local. Seus dados não foram sobrescritos.');
      }finally{if(active)setReady(true);}
    }
    void load();
    const timer=setInterval(()=>setNow(new Date()),60_000);
    return ()=>{active=false;clearInterval(timer);};
  },[]);

  function change<K extends keyof Draft>(key:K,value:Draft[K]){
    setDraft(current=>({...current,[key]:value}));setFormError('');setFormNotice('');
  }
  function chooseMode(mode:RepeatMode){
    setRepeatMode(mode);
    if(mode==='weekdays')change('days',[...weekdays]);
    if(mode==='daily')change('days',[...everyday]);
  }
  function chooseDuration(minutes:number){
    setDurationMode('preset');setCustomDuration('');change('duration',minutes);
  }
  function chooseCustomDuration(){
    if(durationMode==='custom')return;
    setDurationMode('custom');setCustomDuration(String(draft.duration));setFormError('');
  }
  function openForm(preset?:RoutinePreset){
    if(busy||!ready)return;
    const fresh=preset?draftFromPreset(preset):{...DEFAULT_DRAFT,days:[...DEFAULT_DRAFT.days]};
    setDraft(fresh);setRepeatMode(repeatModeFor(fresh.days));setDurationMode('preset');setCustomDuration('');
    setFormError('');setFormNotice('');setError('');setNotice('');setViewMenuOpen(false);setFormOpen(true);
  }
  function closeForm(){
    if(lock.current)return;
    setFormOpen(false);setFormError('');setFormNotice('');
  }
  function toggle(day:Day){
    change('days',draft.days.includes(day)?draft.days.filter(d=>d!==day):[...draft.days,day]);
  }
  const effectiveDuration = durationMode==='custom'?parseDurationMinutes(customDuration):draft.duration;
  const effectiveDraft:Draft={...draft,duration:effectiveDuration??0};
  async function persist(next:Saved[]){
    await AsyncStorage.setItem(KEY,JSON.stringify(next));setSaved(next);
  }
  async function save(){
    if(lock.current||trackingLock.current||!ready)return;
    if(effectiveDuration===undefined){
      setFormError('Informe uma duração inteira de 1 a '+MAX_DURATION_MINUTES+' minutos.');return;
    }
    const invalid=validate(effectiveDraft);
    if(invalid){setFormError(invalid);return;}
    lock.current=true;setBusy(true);setFormError('');setFormNotice('');setNotice('');setError('');
    try {
      if(Platform.OS!=='web'&&!selected){
        const options=await availableCalendars();setCalendars(options);
        if(!options.length)throw new Error('Nenhuma agenda editável encontrada. Configure Google ou iCloud no celular.');
        setSelected(options.length===1?options[0]:null);
        setFormNotice('Escolha a agenda abaixo e toque em salvar novamente.');return;
      }
      const routine=makeRoutine(effectiveDraft);
      let completed:Saved;
      if(Platform.OS==='web'){
        completed={...routine,exported:false};await persist([completed,...saved]);
        setNotice('Rotina salva neste aparelho. Adicione à sua agenda para receber os lembretes.');
      }else{
        const ids=await addRoutineToCalendar(routine,selected!);
        completed={...routine,eventIds:ids,calendarName:selected!.label};
        try{await persist([completed,...saved]);}
        catch{setSaved([completed,...saved]);setLatestId(completed.id);setFormOpen(false);setNotice('Evento criado na agenda, mas o registro local não pôde ser salvo. Evite criar novamente.');return;}
        setNotice('Rotina adicionada à agenda '+selected!.label+'.');
      }
      setLatestId(completed.id);setRemoveId('');setFormOpen(false);
    }catch(e){setFormError(e instanceof Error?e.message:'Não foi possível adicionar a rotina.');}
    finally{lock.current=false;setBusy(false);}
  }

  async function toggleCompletion(routine:Routine,date:Date){
    if(lock.current||trackingLock.current||!trackingReady)return;
    const complete=isComplete(tracking,routine.id,localDateKey(date));
    const next=setCompletion(tracking,routine,date,!complete,new Date());
    if(next===tracking)return;
    trackingLock.current=true;setTrackingBusy(true);setTrackingError('');
    try{
      await AsyncStorage.setItem(TRACKING_KEY,JSON.stringify(next));setTracking(next);
    }catch{setTrackingError('Não foi possível salvar a conclusão. Tente novamente.');}
    finally{trackingLock.current=false;setTrackingBusy(false);}
  }
  async function removeLocal(id:string,keepHistory:boolean){
    if(lock.current||trackingLock.current||!trackingReady)return;
    const routine=saved.find(r=>r.id===id);if(!routine)return;
    const nextSaved=saved.filter(r=>r.id!==id),nextTracking=removeRoutineHistory(tracking,routine,keepHistory,new Date());
    trackingLock.current=true;setTrackingBusy(true);
    try {
      // Store the requested history first. A failed archive write must never remove the routine.
      await AsyncStorage.setItem(TRACKING_KEY,JSON.stringify(nextTracking));
      try{await AsyncStorage.setItem(KEY,JSON.stringify(nextSaved));}
      catch(error){
        try{await AsyncStorage.setItem(TRACKING_KEY,JSON.stringify(tracking));}
        catch{
          setTrackingReady(false);
          setTrackingError('Não foi possível restaurar o acompanhamento após a falha. Reabra o app antes de tentar novamente.');
        }
        throw error;
      }
      setSaved(nextSaved);setTracking(nextTracking);setRemoveId('');setDetailsFor('');setInstructionsFor('');
      setNotice((keepHistory?'Rotina removida com histórico mantido.':'Rotina e histórico local removidos.')+' Se já importada, exclua a série também na sua agenda.');
    }catch{setError('Não foi possível remover o registro. Confira novamente antes de tentar.');}
    finally{trackingLock.current=false;setTrackingBusy(false);}
  }
  async function exportRoutine(r:Saved){
    if(lock.current||trackingLock.current)return;
    lock.current=true;
    try{
      downloadRoutine(r);
      if(!r.exported)await persist(saved.map(item=>item.id===r.id?{...item,exported:true}:item));
      setDetailsFor(r.id);setInstructionsFor(r.id);
      setNotice('Arquivo preparado. A importação e o lembrete ainda precisam ser confirmados na agenda.');
    }catch{setError('Não foi possível preparar o arquivo. Tente novamente.');}
    finally{lock.current=false;}
  }

  function nextFor(r:Saved):Date|undefined{try{return nextStart(r,now);}catch{return undefined;}}
  const sortedSaved=[...saved].sort((a,b)=>(nextFor(a)?.getTime()??Infinity)-(nextFor(b)?.getTime()??Infinity));
  const projectedRoutines=sortedSaved.map(r=>effectiveRoutine(r,tracking,now));
  const todayRoutines=occurrencesOn(projectedRoutines,now,now).map(o=>o.routine);
  const todayIds=new Set(todayRoutines.map(r=>r.id));
  const otherRoutines=sortedSaved.filter(r=>!todayIds.has(r.id));
  const todayMinutes=todayRoutines.reduce((sum,r)=>sum+r.duration,0);
  const upcoming=sortedSaved.find(r=>nextFor(r));
  const stats=agendaView==='progress'&&trackingReady?monthlyStats(saved,tracking,agendaAnchor,now):null;
  const nextPreview=(()=>{
    try{
      const candidate={...effectiveDraft,title:effectiveDraft.title||'Rotina'};
      if(validate(candidate))return '';
      const date=nextStart(candidate,now), end=endAt(date,candidate.duration);
      return cap(shortDate(date))+' · '+formatTime(date)+'–'+formatTime(end)+(end.getDate()!==date.getDate()?' (+1 dia)':'');
    }catch{return '';}
  })();
  const formatInputTime=(value:string)=>{
    const digits=value.replace(/[^0-9]/g,'').slice(0,4);return digits.length>2?digits.slice(0,2)+':'+digits.slice(2):digits;
  };

  function renderRoutine(r:Saved){
    const next=nextFor(r), end=next?endAt(next,r.duration):undefined;
    const expanded=detailsFor===r.id;
    const latest=r.id===latestId;
    return <View key={r.id} style={[s.routine,latest&&s.routineLatest]}>
      <View style={s.routineSummary}>
        <View style={s.timeRail}>
          <Text style={s.timeBig}>{r.time}</Text>
          {end&&<Text style={s.timeEnd}>até {formatTime(end)}{next&&end.getDate()!==next.getDate()?' +1d':''}</Text>}
          <View style={[s.timeDot,r.calendarName?s.dotLinked:undefined]}/>
        </View>
        <View style={s.routineContent}>
          <Text accessibilityRole="header" style={s.routineTitle}>{r.title}</Text>
          <Text style={s.routineMeta}>{dayLabel(r.days)} · {durationLabel(r.duration)}</Text>
          <Text style={s.routineMeta}>{r.reminder===0?'Lembrete na hora':'Lembrete '+r.reminder+' min antes'}</Text>
          {next&&<Text style={s.routineNext}>Próxima vez: {cap(shortDate(next))} · {formatTime(next)}</Text>}
        </View>
      </View>
      {trackingReady&&todayIds.has(r.id)&&<CompletionButton routine={r} date={now}
        completed={isComplete(tracking,r.id,localDateKey(now))} busy={trackingBusy} onPress={()=>toggleCompletion(r,now)}/>}
      <View style={[s.statusBar,r.calendarName?s.statusLinked:undefined]}>
        <View style={[s.statusDot,r.calendarName?s.dotLinked:undefined]}/>
        <Text style={[s.statusText,r.calendarName?s.statusTextLinked:undefined]}>
          {r.calendarName?'Na agenda: '+r.calendarName:r.exported?'Arquivo preparado · importação não confirmada':'Salva no aparelho · falta adicionar à agenda'}
        </Text>
      </View>
      {Platform.OS==='web'&&<Button label={r.exported?'Baixar .ics novamente':'Adicionar à minha agenda (.ics)'} secondary={r.exported||!latest} onPress={()=>exportRoutine(r)} style={s.exportButton}/>}
      <View style={s.detailRow}>
        <Pressable accessibilityRole="button" accessibilityLabel={(expanded?'Ocultar detalhes de ':'Detalhes e opções de ')+r.title}
          accessibilityState={{expanded}} {...(Platform.OS==='web'?{'aria-expanded':expanded}:{})} onPress={()=>{setDetailsFor(expanded?'':r.id);setRemoveId('');}}
          onFocus={()=>setFocusedAction('details-'+r.id)} onBlur={()=>setFocusedAction('')}
          style={({pressed})=>[s.textButton,focusedAction==='details-'+r.id&&s.textFocused,pressed&&s.pressed]}>
          <Text style={s.textButtonLabel}>{expanded?'Ocultar detalhes':'Detalhes e opções'} {expanded?'⌃':'⌄'}</Text>
        </Pressable>
      </View>
      {expanded&&<View style={s.detailsArea}>
        {Platform.OS==='web'&&<>
          <Chip label={instructionsFor===r.id?'Ocultar instruções':'Como importar'} onPress={()=>setInstructionsFor(instructionsFor===r.id?'':r.id)}/>
          {instructionsFor===r.id&&<View style={s.preview}><Text style={s.helper}>No Google Calendar (computador), abra Configurações → Importar e exportar e selecione o arquivo. No Apple Calendar (Mac), use Arquivo → Importar. Confira dias, horário e lembrete. A importação não é automática.</Text></View>}
        </>}
        <Chip label="Remover do RhythmWay" onPress={()=>setRemoveId(r.id)}/>
        {removeId===r.id&&<View style={s.removePrompt}>
          <Text style={s.helper}>Isso não exclui eventos já criados na sua agenda.</Text>
          <Text style={s.helper}>Manter histórico conserva previsões anteriores e a conclusão de hoje, se registrada. Apagar histórico remove também os registros locais desta rotina.</Text>
          <Chip label="Remover e manter histórico" disabled={trackingBusy||!trackingReady} onPress={()=>removeLocal(r.id,true)}/>
          <Chip label="Remover e apagar histórico" disabled={trackingBusy||!trackingReady} onPress={()=>removeLocal(r.id,false)}/>
          <Chip label="Cancelar remoção" onPress={()=>setRemoveId('')}/>
        </View>}
      </View>}
    </View>;
  }

  function chooseAgenda(view:AgendaView){
    setAgendaView(view);setViewMenuOpen(false);routineScrollRef.current?.scrollTo({y:0,animated:false});
  }
  function navigateAgenda(direction:-1|1){
    if(agendaView==='list')return;
    setAgendaAnchor(current=>shiftPeriod(agendaView==='progress'?'month':agendaView,current,direction));
    routineScrollRef.current?.scrollTo({y:0,animated:false});
  }
  function agendaToday(){
    setAgendaAnchor(localDay(new Date()));routineScrollRef.current?.scrollTo({y:0,animated:false});
  }

  const routineContent=<>
    {notice!==''&&<View style={s.noticeBox}><Text accessibilityRole="alert" style={s.notice}>{notice}</Text></View>}
    {error!==''&&<View style={s.errorBox}><Text accessibilityRole="alert" style={s.error}>{error}</Text></View>}
    {trackingError!==''&&<View style={s.errorBox}><Text accessibilityRole="alert" style={s.error}>{trackingError}</Text></View>}
    {!ready?<View style={s.loading}><ActivityIndicator color={P.green}/><Text style={s.helper}>Carregando suas rotinas...</Text></View>
            :agendaView==='progress'?(stats?<ProgressPanel stats={stats}/>:<View style={s.loading}><Text style={s.helper}>Acompanhamento local indisponível.</Text></View>)
      :agendaView!=='list'?<AgendaPanel view={agendaView} anchor={agendaAnchor} today={now} routines={projectedRoutines} onSelectDate={setAgendaAnchor} narrow={width<340}
        tracking={tracking} trackingReady={trackingReady} trackingBusy={trackingBusy} onToggle={toggleCompletion}/>
      :saved.length===0?<View style={s.emptyCenter} testID="empty-state"><View style={[s.empty,compactHeight&&s.emptyCompact]}>
        <View style={[s.emptyVisual,compactHeight&&s.emptyVisualCompact]}><ProgressMark inverse/></View>
        <Text accessibilityRole="header" style={s.emptyTitle}>Seu primeiro passo começa aqui.</Text>
        <Text style={s.emptyText}>Reserve alguns minutos para você. Escolha uma ideia ou crie sua própria rotina.</Text>
        <View style={s.emptySuggestions}>
          <Text style={s.eyebrow}>EXPERIMENTE UMA IDEIA</Text>
          <View style={s.suggestionRow}>
            {ROUTINE_PRESETS.map(preset=><Pressable key={preset.key} accessibilityRole="button"
              accessibilityLabel={'Usar sugestão: '+preset.label} onPress={()=>openForm(preset)}
              onFocus={()=>setFocusedAction('preset-'+preset.key)} onBlur={()=>setFocusedAction('')}
              style={({pressed})=>[s.suggestion,(!roomy||fallback)&&s.suggestionCompact,focusedAction==='preset-'+preset.key&&s.focused,pressed&&s.pressed]}>
              <View style={s.suggestionIcon}><PresetMark kind={preset.key}/></View>
              <Text style={s.suggestionTitle}>{preset.label}</Text>
              <Text style={s.suggestionMeta}>{durationLabel(preset.duration)}</Text>
            </Pressable>)}
          </View>
        </View>
        <Text style={s.emptyHint}>Sugestões editáveis. Nada é salvo automaticamente.</Text>
      </View></View>:<>
        {todayRoutines.length>0&&<View style={s.routineGroup}>
                  <View style={s.groupHeader}><View style={s.groupMark}/><Text accessibilityRole="header" style={s.groupTitle}>Hoje</Text><Text style={s.groupCount}>{todayRoutines.length} {todayRoutines.length===1?'rotina':'rotinas'}</Text></View>
                  {todayRoutines.map(renderRoutine)}
                </View>}
                {otherRoutines.length>0&&<View style={s.routineGroup}>
                  <View style={s.groupHeader}><View style={[s.groupMark,s.groupMarkOther]}/><Text accessibilityRole="header" style={s.groupTitle}>Próximos dias</Text><Text style={s.groupCount}>{otherRoutines.length} {otherRoutines.length===1?'rotina':'rotinas'}</Text></View>
                  {otherRoutines.map(renderRoutine)}
                </View>}

      </>}
  </>;

  const dashboard=<View style={[s.shell,!fallback&&s.shellFixed]}>
    <View style={s.top} testID="dashboard-header">
      <Image accessibilityLabel="Símbolo RhythmWay" style={s.brandIcon} source={logo}/>
      <View style={s.brandText}><Text style={s.brand}>RhythmWay</Text><Text style={s.slogan}>Find your rhythm. Your way.</Text></View>
      {wide&&<View style={s.tag}><View style={s.tagDot}/><Text style={s.tagText}>SEU TEMPO, SEU RITMO</Text></View>}
    </View>
    {(wide||agendaView==='list')&&<View style={[s.intro,wide&&s.introWide]}>
      <View style={s.introCopy}>
        <Text style={s.eyebrow}>{cap(dateLabel(now))}</Text>
        <Text accessibilityRole="header" style={[s.headline,wide&&s.headlineWide]}>Seu ritmo, hoje.</Text>
        <Text style={s.introText}>Reserve tempo para o que importa.</Text>
      </View>
      {wide&&<Button label="+ Nova rotina" disabled={!ready} onPress={()=>openForm()} style={[s.createButton,s.createButtonWide]}/>}
    </View>}
    <View style={[s.layout,wide&&s.layoutWide,!fallback&&s.layoutFixed,!wide&&agendaView!=='list'&&s.layoutAgenda]}>
      <View style={[s.list,!fallback&&s.listFixed]}>
        <View style={s.listHeading}>
          <Text accessibilityRole="header" style={s.title}>Minhas rotinas</Text>
          <View style={s.headerActions}>
            <Pressable accessibilityRole="button" accessibilityLabel={'Visualização atual: '+agendaLabel}
              accessibilityState={{expanded:viewMenuOpen}} {...(Platform.OS==='web'?{'aria-expanded':viewMenuOpen}:{})}
              testID="routine-view-toggle" onPress={()=>setViewMenuOpen(open=>!open)}
              onFocus={()=>setFocusedAction('view-menu')} onBlur={()=>setFocusedAction('')}
              style={({pressed})=>[s.viewToggle,focusedAction==='view-menu'&&s.focused,pressed&&s.pressed]}>
              <Text style={s.viewToggleText}>{agendaLabel}</Text><View style={[s.toggleChevron,viewMenuOpen&&s.toggleChevronOpen]}/>
            </Pressable>
            <CalendarCount count={saved.length}/>
          </View>
        </View>
        {viewMenuOpen&&<View style={s.viewMenu} testID="routine-view-options">
          {AGENDA_VIEWS.map(view=><Chip key={view.key} label={view.label} selected={view.key===agendaView} onPress={()=>chooseAgenda(view.key)}/>)}
        </View>}
        {agendaView!=='list'&&<PeriodNavigation view={agendaView==='progress'?'month':agendaView} anchor={agendaAnchor}
          onPrevious={()=>navigateAgenda(-1)} onNext={()=>navigateAgenda(1)} onToday={agendaToday}/>}
        {fallback
          ?<View style={s.fallbackContent}>{routineContent}</View>
          :<ScrollView ref={routineScrollRef} testID="routine-scroll" style={s.routineScroll} contentContainerStyle={s.routineScrollContent}
            keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={saved.length>0||agendaView!=='list'}>{routineContent}</ScrollView>}
      </View>
      {wide&&<View style={s.aside}>
            <View style={s.featureCard}>
              <View style={s.featureTop}><View style={s.featureDot}/><Text style={s.featureKicker}>SEU RITMO, SEM PRESSA</Text></View>
              <Text accessibilityRole="header" style={s.featureTitle}>{todayRoutines.length?durationLabel(todayMinutes):'Um dia de cada vez.'}</Text>
              <Text style={s.featureSub}>{todayRoutines.length?'Tempo de atividades planejado para hoje.':'A constância começa com alguns minutos reservados para você.'}</Text>
              {upcoming&&<View style={s.featureNext}><Text style={s.featureKicker}>PRÓXIMA OCORRÊNCIA</Text><Text style={s.featureNextTitle}>{upcoming.title}</Text>
                <Text style={s.featureSub}>{cap(shortDate(nextFor(upcoming)!))} · {formatTime(nextFor(upcoming)!)}</Text>
              </View>}
            </View>
            <View style={s.asideInfo}><Text style={s.asideTitle}>Seu calendário, do seu jeito.</Text>
              <Text style={s.helper}>{Platform.OS==='web'?'Salve sua rotina no app e importe o arquivo .ics na agenda para receber o lembrete.':'Crie eventos recorrentes na agenda configurada no seu celular.'}</Text>
            </View>
          </View>}

    </View>
    <View style={s.footerArea} testID="dashboard-footer">
      {!wide&&<Button label="+ Nova rotina" disabled={!ready} onPress={()=>openForm()} style={s.createButton}/>}
      <View style={s.footer}>
        <Image accessibilityLabel="Símbolo RhythmWay no rodapé" style={s.footerIcon} source={logo}/>
        <Text style={s.footerText}>RHYTHMWAY · V0.7</Text>
        {wide&&<Text style={s.footerCaption}>Tempo para o que importa.</Text>}
      </View>
    </View>
  </View>;

  return <SafeAreaView style={[s.safe,webHeightStyle]}>
    <StatusBar style="dark"/>
    {fallback
      ?<ScrollView testID="dashboard-fallback" contentContainerStyle={[s.page,wide&&s.pageWide]} keyboardShouldPersistTaps="handled">{dashboard}</ScrollView>
      :<View testID="dashboard-viewport" style={[s.page,s.pageFixed,wide&&s.pageWide]}>{dashboard}</View>}
    <Modal accessibilityLabel="Nova rotina" transparent animationType="none" visible={formOpen} onRequestClose={closeForm}>
      <KeyboardAvoidingView style={[s.modalBackdrop,wide&&s.modalBackdropWide,webHeightStyle]} behavior={Platform.OS==='ios'?'padding':undefined}>
        <SafeAreaView testID="routine-editor-sheet" style={[s.modal,wide&&s.modalWide]}>
          {!wide&&<View style={s.sheetHandleArea}><View style={s.sheetHandle}/></View>}
          <View style={s.modalHeader}>
            <View style={s.modalHeaderCopy}><Text style={s.eyebrow}>ORGANIZE SEU TEMPO</Text><Text accessibilityRole="header" style={s.modalTitle}>Nova rotina</Text></View>
            <Pressable accessibilityRole="button" accessibilityLabel="Cancelar criação" accessibilityState={{disabled:busy}} onPress={closeForm} disabled={busy}
              onFocus={()=>setFocusedAction('cancel')} onBlur={()=>setFocusedAction('')}
              style={({pressed})=>[s.cancelButton,focusedAction==='cancel'&&s.textFocused,pressed&&s.pressed]}><Text style={s.cancelText}>Cancelar</Text></Pressable>
          </View>
          <ScrollView testID="routine-editor-scroll" style={s.modalScroll} contentContainerStyle={s.modalBody} keyboardShouldPersistTaps="handled">
            <Text style={s.modalIntro}>Escolha o que fazer, quando fazer e o tempo que você quer reservar.</Text>
            <Field label="Atividade">
              <TextInput accessibilityLabel="Atividade" placeholder="Ex.: Ler um livro" placeholderTextColor="#657786" style={s.input}
                value={draft.title} maxLength={100} onChangeText={v=>change('title',v)} editable={!busy}/>
            </Field>
            <Field label="Repetir">
              <View style={[s.repeatRow,wrapRepeat&&s.repeatRowWrap]} testID="repeat-options">
                <Chip label="Seg–sex" accessibleLabel="Segunda a sexta" variant="repeat" selected={repeatMode==='weekdays'} onPress={()=>chooseMode('weekdays')}/>
                <Chip label="Todos os dias" variant="repeat" selected={repeatMode==='daily'} onPress={()=>chooseMode('daily')}/>
                <Chip label="Dias específicos" variant="repeat" selected={repeatMode==='custom'} onPress={()=>chooseMode('custom')}/>
              </View>
              {repeatMode==='custom'&&<View style={s.weekdayRow} testID="specific-days">{SUNDAY_FIRST.map(d=><Chip key={d.value} label={d.short} accessibleLabel={d.name} variant="day"
                selected={draft.days.includes(d.value)} onPress={()=>toggle(d.value)}/>)}</View>}
            </Field>
            <Field label="Horário (24 horas)">
              <TextInput accessibilityLabel="Horário" style={[s.input,roomy&&s.timeInput]} value={draft.time}
                keyboardType={Platform.OS==='web'?'default':'number-pad'} onChangeText={v=>change('time',formatInputTime(v))} maxLength={5} placeholder="08:00" editable={!busy}/>
            </Field>
            <Field label="Duração">
              <View style={s.row}>{DURATION_PRESETS.map(n=><Chip key={n} label={n+' min'} selected={durationMode==='preset'&&draft.duration===n} onPress={()=>chooseDuration(n)}/>)}
                <Chip label="Outra" selected={durationMode==='custom'} onPress={chooseCustomDuration}/>
              </View>
              {durationMode==='custom'&&<View style={s.customDuration}>
                <Text style={s.subLabel}>Duração personalizada (minutos)</Text>
                <TextInput accessibilityLabel="Duração personalizada (minutos)" value={customDuration}
                  keyboardType={Platform.OS==='web'?'default':'number-pad'} onChangeText={v=>{setCustomDuration(v);setFormError('');setFormNotice('');}}
                  style={[s.input,roomy&&s.timeInput]} placeholder="Ex.: 25" placeholderTextColor="#657786" editable={!busy} maxLength={8}/>
                <Text style={s.helper}>De 1 a {MAX_DURATION_MINUTES} minutos inteiros.</Text>
              </View>}
            </Field>
            <Field label="Lembrete">
              <View style={s.row}>{[0,5,10,15,30].map(n=><Chip key={n} label={n===0?'Na hora':n+' min antes'} selected={draft.reminder===n} onPress={()=>change('reminder',n)}/>)}</View>
            </Field>
            {Platform.OS!=='web'&&calendars.length>0&&<Field label="Agenda de destino">
              <View style={s.row}>{calendars.map(c=><Chip key={c.id} label={c.label} selected={selected?.id===c.id} onPress={()=>setSelected(c)}/>)}</View>
            </Field>}
            {nextPreview!==''&&<View style={s.preview}>
              <Text style={s.eyebrow}>PRIMEIRA OCORRÊNCIA</Text><Text style={s.previewText}>{nextPreview} · {durationLabel(effectiveDraft.duration)}</Text>
            </View>}
            <Text style={s.helper}>{Platform.OS==='web'?'No navegador, salve a atividade localmente e depois baixe o arquivo .ics para importar na agenda.':'Você escolhe a agenda em que o app criará os eventos recorrentes.'}</Text>
          </ScrollView>
          <View testID="routine-editor-footer" style={s.modalFooter}>
            {formError!==''&&<Text accessibilityRole="alert" style={s.error}>{formError}</Text>}
            {formNotice!==''&&<Text accessibilityRole="alert" style={s.notice}>{formNotice}</Text>}
            <Button label={busy?'Salvando…':Platform.OS==='web'?'Salvar rotina':selected?'Salvar na agenda':'Escolher agenda'} onPress={save} disabled={busy||!ready}/>
          </View>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  </SafeAreaView>;
}

const s=StyleSheet.create({
  safe:{flex:1,backgroundColor:P.bg},
  page:{alignItems:'center',paddingHorizontal:16,paddingTop:12,paddingBottom:10},
  pageFixed:{flex:1,minHeight:0},
  pageWide:{paddingHorizontal:32,paddingTop:22,paddingBottom:14},
  shell:{width:'100%',maxWidth:1160},
  shellFixed:{flex:1,minHeight:0},
  top:{flexDirection:'row',alignItems:'center',gap:11},
  brandIcon:{width:40,height:40,borderRadius:10},
  brandText:{flex:1,minWidth:0},
  brand:{color:P.ink,fontSize:22,fontWeight:'800',letterSpacing:-.8},
  slogan:{color:P.muted,fontSize:12,lineHeight:17,marginTop:1},
  tag:{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:P.white,borderColor:P.line,borderWidth:1,borderRadius:30,paddingHorizontal:14,paddingVertical:10},
  tagDot:{width:8,height:8,borderRadius:4,backgroundColor:P.teal},
  tagText:{color:P.green,fontSize:10,fontWeight:'800',letterSpacing:1.2},
  intro:{marginTop:15,marginBottom:17,gap:10},
  introWide:{flexDirection:'row',alignItems:'flex-end',justifyContent:'space-between',marginTop:25,marginBottom:23},
  introCopy:{flex:1,minWidth:0},
  eyebrow:{color:P.green,fontSize:12,fontWeight:'800',letterSpacing:.6},
  headline:{color:P.ink,fontWeight:'900',fontSize:29,lineHeight:34,letterSpacing:-1.1,marginTop:2},
  headlineWide:{fontSize:37,lineHeight:43,letterSpacing:-1.6},
  introText:{color:P.muted,fontSize:14,lineHeight:20,marginTop:3},
  createButton:{minHeight:54},
  createButtonWide:{minWidth:180,paddingHorizontal:24},
  layout:{gap:20},
  layoutFixed:{flex:1,minHeight:0},
  layoutAgenda:{marginTop:14},
  layoutWide:{flexDirection:'row',alignItems:'stretch'},
  list:{flex:1,minWidth:0,gap:8},
  listFixed:{flex:1,minHeight:0},
  routineScroll:{flex:1,minHeight:0},
  routineScrollContent:{flexGrow:1,paddingBottom:2,gap:10},
  fallbackContent:{gap:10,paddingBottom:5},
  listHeading:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:6,marginBottom:2},
  title:{color:P.ink,fontSize:21,fontWeight:'800',letterSpacing:-.6,flexShrink:1},
  headerActions:{flexDirection:'row',alignItems:'center',gap:6,marginLeft:'auto'},
  viewToggle:{minHeight:48,borderWidth:1,borderColor:P.outline,borderRadius:10,backgroundColor:P.white,paddingHorizontal:10,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7},
  viewToggleText:{fontSize:13,fontWeight:'800',color:P.green},
  toggleChevron:{width:7,height:7,borderBottomWidth:1.5,borderRightWidth:1.5,borderColor:P.green,transform:[{rotate:'45deg'}],marginBottom:4},
  toggleChevronOpen:{transform:[{rotate:'225deg'}],marginBottom:0},
  viewMenu:{flexDirection:'row',flexWrap:'wrap',gap:6,padding:8,borderWidth:1,borderColor:P.line,borderRadius:12,backgroundColor:P.white},
  loading:{padding:28,alignItems:'center',gap:8},
  emptyCenter:{flexGrow:1,justifyContent:'center',alignItems:'center'},
  empty:{width:'100%',maxWidth:560,backgroundColor:P.white,borderWidth:1,borderColor:P.line,borderRadius:20,padding:15,alignItems:'center'},
  emptyCompact:{padding:12},
  emptyVisual:{width:44,height:44,borderRadius:13,backgroundColor:P.ink,alignItems:'center',justifyContent:'center',marginBottom:8},
  emptyVisualCompact:{width:38,height:38,borderRadius:11,marginBottom:6},
  progressMark:{width:27,height:24,flexDirection:'row',justifyContent:'center',alignItems:'flex-end',gap:4},
  progressBar:{width:5,borderRadius:2},
  bookMark:{width:21,height:22,borderRadius:3,borderWidth:2,borderColor:P.green,flexDirection:'row',alignItems:'stretch'},
  bookSpine:{width:4,borderRightWidth:1,borderRightColor:P.green},
  bookLines:{flex:1,justifyContent:'center',gap:3,paddingHorizontal:2},
  bookLine:{height:1.5,borderRadius:1,backgroundColor:P.green},
  emptyTitle:{fontSize:22,lineHeight:26,color:P.ink,fontWeight:'800',letterSpacing:-.4,maxWidth:390,textAlign:'center'},
  emptyText:{fontSize:14,lineHeight:20,color:P.muted,marginTop:6,maxWidth:480,textAlign:'center'},
  emptySuggestions:{width:'100%',marginTop:14,gap:7,alignItems:'center'},
  suggestionRow:{flexDirection:'row',flexWrap:'wrap',gap:6,width:'100%',justifyContent:'center'},
  suggestion:{flex:1,minWidth:85,minHeight:83,paddingHorizontal:5,paddingVertical:7,borderRadius:11,borderWidth:1,borderColor:P.outline,backgroundColor:P.bg,alignItems:'center',justifyContent:'center',gap:3},
  suggestionCompact:{minHeight:72,paddingVertical:5},
  suggestionIcon:{width:30,height:30,borderRadius:8,backgroundColor:P.soft,alignItems:'center',justifyContent:'center'},
  suggestionGlyph:{color:P.green,fontWeight:'800',fontSize:18},
  suggestionTitle:{color:P.ink,fontSize:13,lineHeight:17,fontWeight:'800',textAlign:'center'},
  suggestionMeta:{color:P.muted,fontSize:12,lineHeight:16,textAlign:'center'},
  emptyHint:{fontSize:12,lineHeight:17,color:P.muted,marginTop:9,textAlign:'center'},
  routineGroup:{gap:10,marginBottom:6},
  groupHeader:{flexDirection:'row',alignItems:'center',gap:8},
  groupMark:{height:10,width:10,borderRadius:5,backgroundColor:P.green},
  groupMarkOther:{backgroundColor:P.outline},
  groupTitle:{fontSize:17,color:P.ink,fontWeight:'800'},
  groupCount:{fontSize:12,color:P.muted,marginLeft:'auto'},
  routine:{backgroundColor:P.white,borderRadius:17,borderWidth:1,borderColor:P.line,padding:16,gap:11},
  routineLatest:{borderColor:P.green,borderWidth:2,padding:15},
  routineSummary:{flexDirection:'row',alignItems:'flex-start',gap:13},
  timeRail:{width:73,minWidth:73,borderRightWidth:1,borderColor:P.line,paddingRight:8,paddingTop:1,paddingBottom:6,gap:4},
  timeBig:{fontSize:23,lineHeight:28,color:P.ink,fontWeight:'800',fontVariant:['tabular-nums'],letterSpacing:-.5},
  timeEnd:{color:P.muted,fontSize:11,lineHeight:15,fontVariant:['tabular-nums']},
  timeDot:{width:8,height:8,borderRadius:4,backgroundColor:P.outline,marginTop:6},
  dotLinked:{backgroundColor:P.green},
  routineContent:{flex:1,minWidth:0,gap:4},
  routineTitle:{color:P.ink,fontSize:19,lineHeight:23,fontWeight:'800',letterSpacing:-.3},
  routineMeta:{color:P.muted,fontSize:13,lineHeight:18},
  routineNext:{fontSize:13,lineHeight:18,color:P.ink,fontWeight:'600',marginTop:3},
  statusBar:{flexDirection:'row',alignItems:'flex-start',gap:7,padding:10,borderRadius:10,backgroundColor:P.bg},
  statusLinked:{backgroundColor:P.soft},
  statusDot:{width:7,height:7,borderRadius:4,backgroundColor:P.outline,marginTop:5},
  statusText:{color:P.muted,fontSize:12,lineHeight:17,fontWeight:'600',flex:1},
  statusTextLinked:{color:P.green},
  exportButton:{minHeight:49},
  detailRow:{flexDirection:'row',alignItems:'center'},
  textButton:{minHeight:48,justifyContent:'center',paddingHorizontal:5,borderRadius:8,borderWidth:1,borderColor:'transparent'},
  textButtonLabel:{color:P.green,fontSize:13,fontWeight:'700'},
  detailsArea:{gap:8},
  removePrompt:{padding:12,backgroundColor:P.bg,borderRadius:12,gap:8},
  noticeBox:{padding:12,backgroundColor:P.soft,borderRadius:12,borderLeftWidth:3,borderLeftColor:P.green},
  errorBox:{padding:12,backgroundColor:'#FFF5F0',borderRadius:12,borderLeftWidth:3,borderLeftColor:P.red},
  notice:{color:P.green,fontSize:13,lineHeight:20,fontWeight:'600'},
  error:{color:P.red,fontSize:13,lineHeight:20,fontWeight:'600'},
  aside:{width:'31%',maxWidth:340,gap:14,alignSelf:'flex-start'},
  featureCard:{backgroundColor:P.ink,borderRadius:20,padding:22,gap:10},
  featureTop:{flexDirection:'row',gap:7,alignItems:'center'},
  featureDot:{width:8,height:8,borderRadius:4,backgroundColor:P.teal},
  featureKicker:{color:'#5EDDD2',fontSize:10,fontWeight:'800',letterSpacing:.9},
  featureTitle:{color:P.white,fontWeight:'900',fontSize:30,lineHeight:34,letterSpacing:-.9,marginTop:3},
  featureSub:{color:'#D8E6E9',fontSize:14,lineHeight:21},
  featureNext:{borderTopWidth:1,borderTopColor:'#365160',paddingTop:16,marginTop:7,gap:6},
  featureNextTitle:{fontSize:17,lineHeight:22,color:P.white,fontWeight:'800'},
  asideInfo:{backgroundColor:P.white,borderColor:P.line,borderWidth:1,borderRadius:16,padding:17,gap:6},
  asideTitle:{color:P.ink,fontSize:16,fontWeight:'800'},
  footerArea:{borderTopWidth:1,borderColor:P.line,paddingTop:10,marginTop:7,gap:7},
  footer:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'center',gap:7},
  footerIcon:{width:18,height:18,borderRadius:4},
  footerText:{color:P.muted,letterSpacing:.7,fontWeight:'700',fontSize:10},
  footerCaption:{color:P.muted,fontSize:11},
  modalBackdrop:{flex:1,backgroundColor:'rgba(5,22,36,.58)',justifyContent:'flex-end',alignItems:'center'},
  modalBackdropWide:{justifyContent:'center',padding:25},
  modal:{width:'100%',height:'92%',backgroundColor:P.white,borderTopLeftRadius:24,borderTopRightRadius:24,overflow:'hidden'},
  sheetHandleArea:{height:13,alignItems:'center',justifyContent:'flex-end'},
  sheetHandle:{width:38,height:4,borderRadius:2,backgroundColor:P.line},
  modalWide:{width:'100%',maxWidth:620,maxHeight:'94%',height:800,borderRadius:24},
  modalHeader:{paddingHorizontal:20,paddingVertical:17,borderBottomWidth:1,borderColor:P.line,flexDirection:'row',alignItems:'center',gap:12},
  modalHeaderCopy:{flex:1,minWidth:0},
  modalTitle:{color:P.ink,fontWeight:'900',fontSize:29,lineHeight:34,letterSpacing:-.7,marginTop:3},
  cancelButton:{minHeight:48,justifyContent:'center',padding:10,borderRadius:10,borderWidth:1,borderColor:'transparent'},
  cancelText:{color:P.green,fontWeight:'700',fontSize:15},
  modalScroll:{flex:1},
  modalBody:{paddingHorizontal:20,paddingTop:18,paddingBottom:24,gap:19},
  modalIntro:{color:P.muted,fontSize:15,lineHeight:22},
  field:{gap:9},
  label:{fontSize:15,lineHeight:20,fontWeight:'800',color:P.ink},
  subLabel:{fontSize:13,fontWeight:'700',color:P.ink},
  input:{borderWidth:1,borderColor:P.outline,backgroundColor:'#F8FAFC',color:P.ink,borderRadius:12,padding:13,fontSize:16,minHeight:49},
  timeInput:{maxWidth:190,fontVariant:['tabular-nums']},
  row:{flexDirection:'row',flexWrap:'wrap',gap:8},
  repeatRow:{flexDirection:'row',gap:5},
  repeatRowWrap:{flexWrap:'wrap'},
  repeatChip:{flex:1,minWidth:85,paddingHorizontal:5,paddingVertical:5},
  repeatChipText:{fontSize:13,lineHeight:17,textAlign:'center'},
  weekdayRow:{flexDirection:'row',flexWrap:'wrap',gap:2,marginTop:5},
  dayChip:{flex:1,minWidth:44,paddingHorizontal:1,paddingVertical:5,alignItems:'center'},
  dayChipText:{fontSize:12,lineHeight:16,textAlign:'center'},
  dayChipOn:{backgroundColor:P.green,borderColor:P.green},
  dayChipTextOn:{color:P.white,fontWeight:'800'},
  customDuration:{gap:8,marginTop:6},
  chip:{minHeight:48,borderWidth:1,borderColor:P.outline,borderRadius:11,justifyContent:'center',paddingHorizontal:12,paddingVertical:8,backgroundColor:P.white},
  chipOn:{borderColor:P.green,backgroundColor:P.soft},
  chipText:{fontSize:14,color:P.muted,fontWeight:'600'},
  chipTextOn:{color:P.green,fontWeight:'800'},
  button:{minHeight:52,borderRadius:12,borderWidth:2,borderColor:P.green,backgroundColor:P.green,justifyContent:'center',alignItems:'center',paddingHorizontal:15,paddingVertical:10},
  buttonText:{color:P.white,fontWeight:'800',fontSize:15,textAlign:'center'},
  buttonSecondary:{backgroundColor:P.soft,borderColor:P.green},
  buttonSecondaryText:{color:P.green},
  focused:{borderColor:P.ink},
  textFocused:{borderColor:P.green,backgroundColor:P.soft},
  pressed:{opacity:.76},
  disabled:{opacity:.5},
  preview:{padding:13,backgroundColor:P.soft,borderRadius:12,gap:6},
  previewText:{fontSize:14,lineHeight:20,color:P.ink,fontWeight:'700'},
  helper:{color:P.muted,fontSize:13,lineHeight:19},
  modalFooter:{borderTopWidth:1,borderColor:P.line,paddingHorizontal:20,paddingVertical:14,gap:9},
});
