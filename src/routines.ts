export const DAYS = [
  { value: 1, short: 'Seg', name: 'Segunda', ics: 'MO' },
  { value: 2, short: 'Ter', name: 'Terça', ics: 'TU' },
  { value: 3, short: 'Qua', name: 'Quarta', ics: 'WE' },
  { value: 4, short: 'Qui', name: 'Quinta', ics: 'TH' },
  { value: 5, short: 'Sex', name: 'Sexta', ics: 'FR' },
  { value: 6, short: 'Sáb', name: 'Sábado', ics: 'SA' },
  { value: 0, short: 'Dom', name: 'Domingo', ics: 'SU' },
] as const;
export type Day = (typeof DAYS)[number]['value'];
export type Draft = { title: string; days: Day[]; time: string; duration: number; reminder: number };
export type ScheduleRevision = Draft & {startsOn:string;endsOn:string};
export type Routine = Draft & { revisions?:ScheduleRevision[]; calendarUpdateNeeded?:boolean; id: string; calendarEventId?: string; calendarName?: string; exported?: boolean; startsOn?: string };
export const DEFAULT_DRAFT: Draft = { title: '', days: [1,2,3,4,5], time: '08:00', duration: 30, reminder: 5 };
export const DURATION_PRESETS = [10, 15, 20, 30, 45, 60] as const;
export const MAX_DURATION_MINUTES = 1440;

/** Accepts only whole positive minutes within the limit for saved routines. */
export function parseDurationMinutes(value: string): number | undefined {
  const raw = value.trim();
  if (!/^\d+$/.test(raw)) return undefined;
  const minutes = Number(raw);
  return Number.isInteger(minutes) && minutes >= 1 && minutes <= MAX_DURATION_MINUTES ? minutes : undefined;
}

export type RoutinePreset = { key: 'reading' | 'movement' | 'language'; label: string; description: string; title: string; duration: number; days: Day[]; time: string };
export const ROUTINE_PRESETS: RoutinePreset[] = [
  { key: 'reading', label: 'Leitura', description: '30 min · segunda a sexta', title: 'Ler um livro', duration: 30, days: [1,2,3,4,5], time: '08:00' },
  { key: 'movement', label: 'Movimento', description: '20 min · seg, qua e sex', title: 'Fazer exercícios', duration: 20, days: [1,3,5], time: '07:00' },
  { key: 'language', label: 'Idiomas', description: '15 min · todos os dias', title: 'Praticar Duolingo', duration: 15, days: [1,2,3,4,5,6,0], time: '19:00' },
];

export function draftFromPreset(preset: RoutinePreset): Draft {
  return { ...DEFAULT_DRAFT, title: preset.title, duration: preset.duration, days: [...preset.days], time: preset.time };
}


export function validate(draft: Draft): string | undefined {
  if (!draft.title.trim()) return 'Dê um nome para a atividade.';
  if (draft.title.trim().length > 100) return 'Use até 100 caracteres no nome.';
  if (!draft.days.length || draft.days.some(day => !DAYS.some(d => d.value === day))) return 'Escolha pelo menos um dia válido.';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.time)) return 'Informe um horário válido no formato HH:MM.';
  if (!Number.isInteger(draft.duration) || draft.duration < 1 || draft.duration > MAX_DURATION_MINUTES) return 'Escolha uma duração válida.';
  if (!Number.isInteger(draft.reminder) || draft.reminder < 0 || draft.reminder > 1440) return 'Escolha um lembrete válido.';
}
export function nextStart(draft: Draft, now = new Date()): Date {
  const error = validate(draft); if (error) throw new Error(error);
  const [hour, minute] = draft.time.split(':').map(Number);
  for (let i=0; i<=7; i++) {
    const date = new Date(now);
    date.setDate(now.getDate() + i);
    date.setHours(hour, minute, 0, 0);
    if (draft.days.includes(date.getDay() as Day) && date > now) return date;
  }
  throw new Error('Não foi possível calcular a próxima rotina.');
}
/** Active schedule only; never export a revised series before its effective date. */
export function nextRoutineStart(routine:Routine,now=new Date()):Date {
  const start=routine.startsOn;
  if(start&&start>localDateKey(now)){
    const [y,m,d]=start.split('-').map(Number);
    const lower=new Date(y,m-1,d,0,0,0,0);
    return nextStart(routine,new Date(lower.getTime()-1));
  }
  return nextStart(routine,now);
}
export function endAt(start: Date, duration: number): Date { return new Date(start.getTime() + duration * 60_000); }
export function dayLabel(days: Day[]): string {
  if (days.length === 7) return 'Todos os dias';
  if (days.length === 5 && [1,2,3,4,5].every(d=>days.includes(d as Day))) return 'Segunda a sexta';
  return DAYS.filter(d=>days.includes(d.value)).map(d=>d.short).join(' · ');
}
export function localDateKey(date:Date):string {
  return String(date.getFullYear()).padStart(4,'0')+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
}
export function makeRoutine(draft: Draft, now=new Date()): Routine {
  return { ...draft, title: draft.title.trim(), days: DAYS.filter(d=>draft.days.includes(d.value)).map(d=>d.value), id: cryptoId(), startsOn:localDateKey(nextStart(draft,now)) };
}
function cryptoId(): string {
  return typeof globalThis.crypto?.randomUUID === 'function' ? globalThis.crypto.randomUUID() : Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
}
const pad = (n:number) => String(n).padStart(2,'0');
function localStamp(d:Date):string { return d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+'T'+pad(d.getHours())+pad(d.getMinutes())+pad(d.getSeconds()); }
const escapeText = (v:string) => v.replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
export function makeIcs(routine: Routine, now = new Date()):string {
  const start = nextRoutineStart(routine,now);
  const rule = DAYS.filter(d=>routine.days.includes(d.value)).map(d=>d.ics).join(',');
  const alarm = routine.reminder === 0 ? 'PT0M' : '-PT'+routine.reminder+'M';
  const lines = [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Rotinas//PT-BR','CALSCALE:GREGORIAN','METHOD:PUBLISH',
    'BEGIN:VEVENT','UID:'+routine.id+'@rotinas.local',
    'DTSTAMP:'+now.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z'),
    'DTSTART:'+localStamp(start),'DTEND:'+localStamp(endAt(start,routine.duration)),
    'SUMMARY:'+escapeText(routine.title),
    'RRULE:FREQ=WEEKLY;BYDAY='+rule,
    'BEGIN:VALARM','TRIGGER:'+alarm,'ACTION:DISPLAY','DESCRIPTION:'+escapeText(routine.title),'END:VALARM',
    'END:VEVENT','END:VCALENDAR',
  ];
  // Fold lines at 75 UTF-8 octets, as required by iCalendar.
  return lines.map(line => {
    let out = '', count = 0;
    for (const c of line) {
      const bytes = c.codePointAt(0)! <= 0x7f ? 1 : c.codePointAt(0)! <= 0x7ff ? 2 : c.codePointAt(0)! <= 0xffff ? 3 : 4;
      if (count+bytes > 75) { out+='\r\n '; count=1; }
      out+=c; count+=bytes;
    }
    return out;
  }).join('\r\n')+'\r\n';
}
