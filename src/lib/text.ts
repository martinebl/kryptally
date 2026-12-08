/** "1 row", "3 rows"; `many` for irregular plurals. */
export const plural = (n: number, word: string, many = `${word}s`): string => `${n} ${n === 1 ? word : many}`;

/** True for undefined, empty, or only whitespace. */
export const isBlank = (s: string | undefined): boolean => (s ?? '').trim() === '';
