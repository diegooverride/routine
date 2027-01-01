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
export type Routine = Draft & { id: string; calendarEventId?: string; calendarName?: string; exported?: boolean };
export const DEFAULT_DRAFT: Draft = { title: '', days: [1,2,3,4,5], time: '08:00', duration: 30, reminder: 5 };

export function validate(draft: Draft): string | undefined {
  if (!draft.title.trim()) return 'Dê um nome para a atividade.';
  if (draft.title.trim().length > 100) return 'Use até 100 caracteres no nome.';
  if (!draft.days.length || draft.days.some(day => !DAYS.some(d => d.value === day))) return 'Escolha pelo menos um dia válido.';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.time)) return 'Informe um horário válido no formato HH:MM.';
  if (!Number.isInteger(draft.duration) || draft.duration < 1 || draft.duration > 1440) return 'Escolha uma duração válida.';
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
export function endAt(start: Date, duration: number): Date { return new Date(start.getTime() + duration * 60_000); }
export function dayLabel(days: Day[]): string {
  if (days.length === 7) return 'Todos os dias';
  if (days.length === 5 && [1,2,3,4,5].every(d=>days.includes(d as Day))) return 'Segunda a sexta';
  return DAYS.filter(d=>days.includes(d.value)).map(d=>d.short).join(' · ');
}
export function makeRoutine(draft: Draft): Routine {
  return { ...draft, title: draft.title.trim(), days: DAYS.filter(d=>draft.days.includes(d.value)).map(d=>d.value), id: cryptoId() };
}
function cryptoId(): string {
  return typeof globalThis.crypto?.randomUUID === 'function' ? globalThis.crypto.randomUUID() : Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
}
const pad = (n:number) => String(n).padStart(2,'0');
function localStamp(d:Date):string { return d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+'T'+pad(d.getHours())+pad(d.getMinutes())+pad(d.getSeconds()); }
const escapeText = (v:string) => v.replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
export function makeIcs(routine: Routine, now = new Date()):string {
  const start = nextStart(routine,now);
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
