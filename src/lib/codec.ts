export type Kind = 'video' | 'audio'
const VIDEO = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4']
const AUDIO = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4']
export function pickMime(kind: Kind, isSupported: (t: string) => boolean, lighterCpu = false): string | undefined {
  let list = kind === 'video' ? [...VIDEO] : [...AUDIO]
  if (kind === 'video' && lighterCpu) list = [list[1] as string, list[0] as string, ...list.slice(2)]
  return list.find(isSupported)
}
export function extensionFor(mime: string): string {
  const m = mime.toLowerCase()
  if (m.startsWith('audio/mp4')) return 'm4a'
  if (m.includes('mp4')) return 'mp4'
  if (m.includes('ogg')) return 'ogg'
  return 'webm'
}
