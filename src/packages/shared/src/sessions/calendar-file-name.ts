// What Windows, macOS and Linux do not take in the name of a file
const forbidden = /[\\/:*?"<>|\p{Cc}]+/gu;

export function calendarFileName(title: string): string {
  return `${title.replace(forbidden, ' ').replace(/\s+/g, ' ').trim() || 'session'}.ics`;
}
