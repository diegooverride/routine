import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable,
  SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
  type StyleProp, type ViewStyle,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import {
  DAYS, DEFAULT_DRAFT, DURATION_PRESETS, MAX_DURATION_MINUTES, ROUTINE_PRESETS,
  dayLabel, draftFromPreset, endAt, makeRoutine, nextStart, parseDurationMinutes,
  validate, type Day, type Draft, type Routine, type RoutinePreset,
} from './src/routines';
import { availableCalendars, addRoutineToCalendar, downloadRoutine, type CalendarOption } from './src/calendar';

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

function Chip({label,selected,onPress,accessibleLabel,disabled=false}: {
  label:string;selected?:boolean;onPress:()=>void;accessibleLabel?:string;disabled?:boolean;
}) {
  const [focused,setFocused]=useState(false);
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibleLabel||label}
    accessibilityState={{...(selected!==undefined?{selected}:{}),disabled}}
    {...(Platform.OS==='web'&&selected!==undefined?{'aria-pressed':selected}:{})} disabled={disabled} onPress={onPress}
    onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)}
    style={({pressed})=>[s.chip,selected&&s.chipOn,focused&&s.focused,pressed&&s.pressed,disabled&&s.disabled]}>
    <Text style={[s.chipText, selected&&s.chipTextOn]}>{selected?'✓ ':''}{label}</Text>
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
  const lock=useRef(false);
  const {width}=useWindowDimensions();
  const wide=width>=880;
  const roomy=width>=390;

  useEffect(()=>{
    let active=true;
    AsyncStorage.getItem(KEY).then(raw=>{
      if(active&&raw){const parsed=JSON.parse(raw);if(Array.isArray(parsed))setSaved(parsed);}
    }).catch(()=>{if(active)setError('Não foi possível ler as rotinas salvas.');})
      .finally(()=>{if(active)setReady(true);});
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
    setFormError('');setFormNotice('');setError('');setNotice('');setFormOpen(true);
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
    if(lock.current||!ready)return;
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

  async function removeLocal(id:string){
    try {
      await persist(saved.filter(r=>r.id!==id));setRemoveId('');setDetailsFor('');setInstructionsFor('');
      setNotice('Registro removido do app. Se já importado, exclua a série também na sua agenda.');
    }catch{setError('Não foi possível remover o registro.');}
  }
  async function exportRoutine(r:Saved){
    try{
      downloadRoutine(r);
      if(!r.exported)await persist(saved.map(item=>item.id===r.id?{...item,exported:true}:item));
      setDetailsFor(r.id);setInstructionsFor(r.id);
      setNotice('Arquivo preparado. A importação e o lembrete ainda precisam ser confirmados na agenda.');
    }catch{setError('Não foi possível preparar o arquivo. Tente novamente.');}
  }

  function nextFor(r:Saved):Date|undefined{try{return nextStart(r,now);}catch{return undefined;}}
  const sortedSaved=[...saved].sort((a,b)=>(nextFor(a)?.getTime()??Infinity)-(nextFor(b)?.getTime()??Infinity));
  const todayRoutines=sortedSaved.filter(r=>r.days.includes(now.getDay() as Day)).sort((a,b)=>a.time.localeCompare(b.time));
  const otherRoutines=sortedSaved.filter(r=>!r.days.includes(now.getDay() as Day));
  const todayMinutes=todayRoutines.reduce((sum,r)=>sum+r.duration,0);
  const upcoming=sortedSaved.find(r=>nextFor(r));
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
        {removeId===r.id&&<View style={s.removePrompt}><Text style={s.helper}>Isso não exclui eventos já criados na sua agenda.</Text>
          <View style={s.row}><Chip label="Cancelar remoção" onPress={()=>setRemoveId('')}/><Chip label="Confirmar remoção" onPress={()=>removeLocal(r.id)}/></View>
        </View>}
      </View>}
    </View>;
  }

  return <SafeAreaView style={s.safe}>
    <StatusBar style="dark"/>
    <ScrollView contentContainerStyle={[s.page,wide&&s.pageWide]} keyboardShouldPersistTaps="handled">
      <View style={s.shell}>
        <View style={s.top}>
          <Image accessibilityLabel="Símbolo RhythmWay" style={s.brandIcon} source={logo}/>
          <View style={s.brandText}><Text style={s.brand}>RhythmWay</Text><Text style={s.slogan}>Find your rhythm. Your way.</Text></View>
          {wide&&<View style={s.tag}><View style={s.tagDot}/><Text style={s.tagText}>SEU TEMPO, SEU RITMO</Text></View>}
        </View>
        <View style={[s.intro,wide&&s.introWide]}>
          <View style={s.introCopy}>
            <Text style={s.eyebrow}>{cap(dateLabel(now))}</Text>
            <Text accessibilityRole="header" style={[s.headline,wide&&s.headlineWide]}>Seu ritmo, hoje.</Text>
            <Text style={s.introText}>Reserve tempo para o que importa.</Text>
          </View>
          <Button label="+ Nova rotina" disabled={!ready} onPress={()=>openForm()} style={[s.createButton,wide&&s.createButtonWide]}/>
        </View>

        <View style={[s.layout,wide&&s.layoutWide]}>
          <View style={s.list}>
            <View style={s.listHeading}>
              <Text accessibilityRole="header" style={s.title}>Minhas rotinas</Text>
              <View style={s.countBadge}><Text style={s.count}>{saved.length}</Text></View>
            </View>
            {notice!==''&&<View style={s.noticeBox}><Text accessibilityRole="alert" style={s.notice}>{notice}</Text></View>}
            {error!==''&&<View style={s.errorBox}><Text accessibilityRole="alert" style={s.error}>{error}</Text></View>}
            {!ready?<View style={s.loading}><ActivityIndicator color={P.green}/><Text style={s.helper}>Carregando suas rotinas...</Text></View>
              :saved.length===0?<View style={s.empty}>
                <View style={s.emptyVisual}><ProgressMark inverse/></View>
                <Text accessibilityRole="header" style={s.emptyTitle}>Seu primeiro passo começa aqui.</Text>
                <Text style={s.emptyText}>Reserve alguns minutos para você. Escolha uma sugestão ou crie a sua própria rotina.</Text>
                <View style={s.emptySuggestions}>
                  <Text style={s.eyebrow}>EXPERIMENTE UMA IDEIA</Text>
                  {ROUTINE_PRESETS.map(preset=><Pressable key={preset.key} accessibilityRole="button"
                    accessibilityLabel={'Usar sugestão: '+preset.label} onPress={()=>openForm(preset)}
                    onFocus={()=>setFocusedAction('preset-'+preset.key)} onBlur={()=>setFocusedAction('')}
                    style={({pressed})=>[s.suggestion,focusedAction==='preset-'+preset.key&&s.focused,pressed&&s.pressed]}>
                    <View style={s.suggestionIcon}><PresetMark kind={preset.key}/></View>
                    <View style={s.suggestionText}><Text style={s.suggestionTitle}>{preset.label}</Text><Text style={s.suggestionMeta}>{preset.description}</Text></View>
                    <Text style={s.suggestionArrow}>+</Text>
                  </Pressable>)}
                </View>
                <Text style={s.emptyHint}>As sugestões são editáveis. Nada é salvo automaticamente.</Text>
              </View>:<>
                {todayRoutines.length>0&&<View style={s.routineGroup}>
                  <View style={s.groupHeader}><View style={s.groupMark}/><Text accessibilityRole="header" style={s.groupTitle}>Hoje</Text><Text style={s.groupCount}>{todayRoutines.length} {todayRoutines.length===1?'rotina':'rotinas'}</Text></View>
                  {todayRoutines.map(renderRoutine)}
                </View>}
                {otherRoutines.length>0&&<View style={s.routineGroup}>
                  <View style={s.groupHeader}><View style={[s.groupMark,s.groupMarkOther]}/><Text accessibilityRole="header" style={s.groupTitle}>Próximos dias</Text><Text style={s.groupCount}>{otherRoutines.length} {otherRoutines.length===1?'rotina':'rotinas'}</Text></View>
                  {otherRoutines.map(renderRoutine)}
                </View>}
              </>}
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
        <View style={s.footer}>
          <Image accessibilityLabel="Símbolo RhythmWay no rodapé" style={s.footerIcon} source={logo}/>
          <Text style={s.footerText}>RHYTHMWAY · V0.4</Text>
          <Text style={s.footerCaption}>Tempo para o que importa.</Text>
        </View>
      </View>
    </ScrollView>
    <Modal accessibilityLabel="Nova rotina" transparent animationType="none" visible={formOpen} onRequestClose={closeForm}>
      <KeyboardAvoidingView style={[s.modalBackdrop,wide&&s.modalBackdropWide]} behavior={Platform.OS==='ios'?'padding':undefined}>
        <SafeAreaView style={[s.modal,wide&&s.modalWide]}>
          <View style={s.modalHeader}>
            <View style={s.modalHeaderCopy}><Text style={s.eyebrow}>ORGANIZE SEU TEMPO</Text><Text accessibilityRole="header" style={s.modalTitle}>Nova rotina</Text></View>
            <Pressable accessibilityRole="button" accessibilityLabel="Cancelar criação" accessibilityState={{disabled:busy}} onPress={closeForm} disabled={busy}
              onFocus={()=>setFocusedAction('cancel')} onBlur={()=>setFocusedAction('')}
              style={({pressed})=>[s.cancelButton,focusedAction==='cancel'&&s.textFocused,pressed&&s.pressed]}><Text style={s.cancelText}>Cancelar</Text></Pressable>
          </View>
          <ScrollView style={s.modalScroll} contentContainerStyle={s.modalBody} keyboardShouldPersistTaps="handled">
            <Text style={s.modalIntro}>Escolha o que fazer, quando fazer e o tempo que você quer reservar.</Text>
            <Field label="Atividade">
              <TextInput accessibilityLabel="Atividade" placeholder="Ex.: Ler um livro" placeholderTextColor="#657786" style={s.input}
                value={draft.title} maxLength={100} onChangeText={v=>change('title',v)} editable={!busy}/>
            </Field>
            <Field label="Repetir">
              <View style={s.row}>
                <Chip label="Segunda a sexta" selected={repeatMode==='weekdays'} onPress={()=>chooseMode('weekdays')}/>
                <Chip label="Todos os dias" selected={repeatMode==='daily'} onPress={()=>chooseMode('daily')}/>
                <Chip label="Dias específicos" selected={repeatMode==='custom'} onPress={()=>chooseMode('custom')}/>
              </View>
              {repeatMode==='custom'&&<View style={[s.row,s.weekdayRow]}>{DAYS.map(d=><Chip key={d.value} label={d.short} accessibleLabel={d.name}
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
          <View style={s.modalFooter}>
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
  page:{alignItems:'center',paddingHorizontal:18,paddingTop:20,paddingBottom:32},
  pageWide:{paddingHorizontal:32,paddingTop:30},
  shell:{width:'100%',maxWidth:1160},
  top:{flexDirection:'row',alignItems:'center',gap:11},
  brandIcon:{width:46,height:46,borderRadius:12},
  brandText:{flex:1,minWidth:0},
  brand:{color:P.ink,fontSize:24,fontWeight:'800',letterSpacing:-.8},
  slogan:{color:P.muted,fontSize:12,lineHeight:17,marginTop:1},
  tag:{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:P.white,borderColor:P.line,borderWidth:1,borderRadius:30,paddingHorizontal:14,paddingVertical:10},
  tagDot:{width:8,height:8,borderRadius:4,backgroundColor:P.teal},
  tagText:{color:P.green,fontSize:10,fontWeight:'800',letterSpacing:1.2},
  intro:{marginTop:24,marginBottom:22,gap:14},
  introWide:{flexDirection:'row',alignItems:'flex-end',justifyContent:'space-between',marginTop:42,marginBottom:34},
  introCopy:{flex:1,minWidth:0},
  eyebrow:{color:P.green,fontSize:12,fontWeight:'800',letterSpacing:.6},
  headline:{color:P.ink,fontWeight:'900',fontSize:34,lineHeight:39,letterSpacing:-1.4,marginTop:5},
  headlineWide:{fontSize:43,lineHeight:50,letterSpacing:-1.8},
  introText:{color:P.muted,fontSize:15,lineHeight:22,marginTop:5},
  createButton:{minHeight:54},
  createButtonWide:{minWidth:180,paddingHorizontal:24},
  layout:{gap:24},
  layoutWide:{flexDirection:'row',alignItems:'flex-start'},
  list:{flex:1,minWidth:0,gap:14},
  listHeading:{flexDirection:'row',alignItems:'center',gap:10,marginBottom:2},
  title:{color:P.ink,fontSize:25,fontWeight:'800',letterSpacing:-.7},
  countBadge:{minWidth:32,height:30,paddingHorizontal:10,borderRadius:15,backgroundColor:P.soft,alignItems:'center',justifyContent:'center'},
  count:{color:P.green,fontWeight:'800',fontSize:14},
  loading:{padding:28,alignItems:'center',gap:8},
  empty:{backgroundColor:P.white,borderWidth:1,borderColor:P.line,borderRadius:20,padding:20},
  emptyVisual:{width:54,height:54,borderRadius:16,backgroundColor:P.ink,alignItems:'center',justifyContent:'center',marginBottom:16},
  progressMark:{width:27,height:24,flexDirection:'row',justifyContent:'center',alignItems:'flex-end',gap:4},
  progressBar:{width:5,borderRadius:2},
  bookMark:{width:21,height:22,borderRadius:3,borderWidth:2,borderColor:P.green,flexDirection:'row',alignItems:'stretch'},
  bookSpine:{width:4,borderRightWidth:1,borderRightColor:P.green},
  bookLines:{flex:1,justifyContent:'center',gap:3,paddingHorizontal:2},
  bookLine:{height:1.5,borderRadius:1,backgroundColor:P.green},
  emptyTitle:{fontSize:23,lineHeight:28,color:P.ink,fontWeight:'800',letterSpacing:-.5,maxWidth:390},
  emptyText:{fontSize:15,lineHeight:22,color:P.muted,marginTop:8,maxWidth:480},
  emptySuggestions:{marginTop:25,gap:9},
  suggestion:{flexDirection:'row',alignItems:'center',gap:12,minHeight:68,padding:10,borderRadius:13,borderWidth:1,borderColor:P.outline,backgroundColor:P.bg},
  suggestionIcon:{width:40,height:40,borderRadius:10,backgroundColor:P.soft,alignItems:'center',justifyContent:'center'},
  suggestionGlyph:{color:P.green,fontWeight:'800',fontSize:22},
  suggestionText:{flex:1,minWidth:0,gap:4},
  suggestionTitle:{color:P.ink,fontSize:16,fontWeight:'800'},
  suggestionMeta:{color:P.muted,fontSize:13,lineHeight:18},
  suggestionArrow:{color:P.green,fontSize:23,fontWeight:'700',marginHorizontal:4},
  emptyHint:{fontSize:12,lineHeight:18,color:P.muted,marginTop:14},
  routineGroup:{gap:12,marginBottom:12},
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
  aside:{width:'31%',maxWidth:340,gap:14},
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
  footer:{borderTopWidth:1,borderColor:P.line,marginTop:26,paddingTop:20,flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'center',gap:8},
  footerIcon:{width:21,height:21,borderRadius:5},
  footerText:{color:P.muted,letterSpacing:.7,fontWeight:'700',fontSize:10},
  footerCaption:{color:P.muted,fontSize:11},
  modalBackdrop:{flex:1,backgroundColor:'rgba(5,22,36,.58)',justifyContent:'flex-end',alignItems:'center'},
  modalBackdropWide:{justifyContent:'center',padding:25},
  modal:{width:'100%',height:'94%',backgroundColor:P.white,borderTopLeftRadius:24,borderTopRightRadius:24,overflow:'hidden'},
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
  weekdayRow:{marginTop:5},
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
