/** Dark enough for white text or an icon on top. */
const COLORS = ['#1264c8', '#0b7f86', '#6d4bc4', '#a8650b', '#23803f', '#a83a86', '#4b5b73', '#b4501e'];

/** The same text always gets the same colour, however the list is filtered or sorted. */
export function colorFor(text: string): string {
  const sum = [...text].reduce((total, letter) => total * 31 + letter.charCodeAt(0), 7) >>> 0;
  return COLORS[sum % COLORS.length];
}

/** "Meera Rao" gives MR. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/);
  return (words[0].charAt(0) + (words.length > 1 ? words[words.length - 1].charAt(0) : '')).toUpperCase();
}
