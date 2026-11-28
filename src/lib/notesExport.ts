import { formatTime } from './time'
export interface Note { id: string; atMs: number; text: string }
export interface ExportMeta { title: string; date: string; durationMs: number; file: string }
const sorted = (n: Note[]) => [...n].sort((a, b) => a.atMs - b.atMs)
export function notesMarkdown(m: ExportMeta, notes: Note[]): string {
  const lines = sorted(notes).map((n) => `- [${formatTime(n.atMs)}] ${n.text}`)
  return `# ${m.title}\n\n- Date: ${m.date}\n- Duration: ${formatTime(m.durationMs)}\n- Recording file: ${m.file}\n\n## Notes\n\n${lines.join('\n')}\n`
}
export function notesText(m: ExportMeta, notes: Note[]): string {
  const lines = sorted(notes).map((n) => `[${formatTime(n.atMs)}] ${n.text}`)
  return `${m.title}\nDate: ${m.date}\nDuration: ${formatTime(m.durationMs)}\nRecording file: ${m.file}\n\nNotes\n\n${lines.join('\n')}\n`
}
