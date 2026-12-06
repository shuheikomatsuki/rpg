import { minutesPerDay } from './state.ts';

const duskStart = 17 * 60;
const nightStart = 19 * 60;
const dawnStart = 5 * 60;
const dayStart = 7 * 60;

export function nightFactor(minutes: number): number {
  const m = ((minutes % minutesPerDay) + minutesPerDay) % minutesPerDay;
  if (m >= dayStart && m < duskStart) return 0;
  if (m >= duskStart && m < nightStart) return (m - duskStart) / (nightStart - duskStart);
  if (m >= dawnStart && m < dayStart) return 1 - (m - dawnStart) / (dayStart - dawnStart);
  return 1;
}

export function formatClock(minutes: number): string {
  const m = Math.floor(((minutes % minutesPerDay) + minutesPerDay) % minutesPerDay);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
