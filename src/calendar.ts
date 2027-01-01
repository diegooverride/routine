import { Platform } from 'react-native';
import * as Calendar from 'expo-calendar';
import { endAt, makeIcs, nextStart, type Routine, type Day } from './routines';

export type CalendarOption = { id: string; label: string };
export async function availableCalendars(): Promise<CalendarOption[]> {
  if (Platform.OS === 'web') return [];
  const permission = await Calendar.requestCalendarPermissions();
  if (!permission.granted) throw new Error('Permita o acesso à agenda nas configurações do celular para adicionar a rotina.');
  const calendars = await Calendar.getCalendars(Calendar.EntityTypes.EVENT);
  return calendars.filter(c => c.allowsModifications).map(c => ({
    id: c.id,
    label: [c.title, c.ownerAccount || c.source?.name].filter(Boolean).join(' · '),
  }));
}
export function downloadRoutine(routine: Routine): void {
  if (Platform.OS !== 'web') throw new Error('Use a agenda do seu celular.');
  const blob = new Blob([makeIcs(routine)], { type: 'text/calendar;charset=utf-8' });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = 'rotina-'+routine.title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'').toLowerCase()+'.ics';
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(()=>URL.revokeObjectURL(href), 10_000);
}
export async function addRoutineToCalendar(routine: Routine, option: CalendarOption): Promise<string[]> {
  if (Platform.OS === 'web') throw new Error('No navegador, baixe o arquivo de calendário.');
  const target = await Calendar.ExpoCalendar.get(option.id);
  const created: string[] = [];
  const now = new Date();
  // Android's calendar bridge doesn't support the iOS daysOfTheWeek field.
  // A distinct weekly series for each selected weekday preserves the schedule.
  const groups: Day[][] = Platform.OS === 'android' && routine.days.length !== 7
    ? routine.days.map(day=>[day]) : [routine.days];
  try {
    for (const days of groups) {
      const startDate = nextStart({...routine,days},now);
      const isDaily = days.length === 7;
      const event = await target.createEvent({
        title: routine.title,
        startDate,
        endDate: endAt(startDate, routine.duration),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        alarms: [{relativeOffset: -routine.reminder, method: Calendar.AlarmMethod.ALERT}],
        recurrenceRule: {
          frequency: isDaily ? Calendar.Frequency.DAILY : Calendar.Frequency.WEEKLY,
          interval: 1,
          ...(Platform.OS === 'ios' && !isDaily ? {daysOfTheWeek: days.map(d=>({dayOfTheWeek: (d+1) as Calendar.DayOfTheWeek}))} : {}),
        },
      });
      created.push(event.id);
    }
    return created;
  } catch (error) {
    // Attempt rollback to prevent duplicate or partial schedules on retry.
    const rollback = await Promise.allSettled(created.map(async id=>(await Calendar.ExpoCalendarEvent.get(id)).delete()));
    if (rollback.some(result=>result.status==='rejected')) throw new Error('Falha parcial. Confira sua agenda antes de tentar novamente para evitar duplicatas.');
    throw error;
  }
}
