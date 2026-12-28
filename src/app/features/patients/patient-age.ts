const pad = (value: number): string => String(value).padStart(2, '0');

/** A calendar day as the API and a date field write it: "1990-05-17". */
export const isoDate = (day: Date): string => `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;

/** Completed years on that day; a birthday counts from the day itself. */
export function yearsOld(dateOfBirth: string, today = new Date()): number {
  const [year, month, day] = dateOfBirth.split('-').map(Number);
  const hadBirthday = today.getMonth() + 1 > month || (today.getMonth() + 1 === month && today.getDate() >= day);
  return today.getFullYear() - year - (hadBirthday ? 0 : 1);
}

/** "45 years", and for small children "14 months" or "12 days". */
export function ageOf(dateOfBirth: string, today = new Date()): string {
  const amount = (value: number, unit: string): string => `${value} ${unit}${value === 1 ? '' : 's'}`;
  const years = yearsOld(dateOfBirth, today);
  if (years >= 2) return amount(years, 'year');

  const [year, month, day] = dateOfBirth.split('-').map(Number);
  const months = (today.getFullYear() - year) * 12 + today.getMonth() + 1 - month - (today.getDate() >= day ? 0 : 1);
  if (months >= 1) return amount(months, 'month');
  // UTC on both sides, so a change of clock can't make a day shorter
  const days = (Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - Date.UTC(year, month - 1, day)) / 86_400_000;
  return amount(Math.max(0, days), 'day');
}

/** The date of birth to keep for someone who only knows their age. */
export function bornYearsAgo(years: number, today = new Date()): string {
  const day = new Date(today.getFullYear() - years, today.getMonth(), today.getDate());
  // 29 February has no match in most years; 1 March would make them a year too young
  if (day.getMonth() !== today.getMonth()) day.setDate(0);
  return isoDate(day);
}
