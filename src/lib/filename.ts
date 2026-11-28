const RESERVED = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i
export function sanitizeTitle(raw: string): string {
  let t = raw.trim().replace(/\s+/g, '-').replace(/[\\/:*?"<>|]/g, '')
  t = t.split('').filter((c) => c.charCodeAt(0) >= 32).join('')
  t = t.replace(/-+/g, '-').replace(/^[.-]+|[.-]+$/g, '').slice(0, 80).replace(/^[.-]+|[.-]+$/g, '')
  if (!t) return 'Recording'
  return RESERVED.test(t) ? `${t}-file` : t
}
export function localDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
export function buildFilename(title: string, ext: string, now: Date, collide = false): string {
  const p = (n: number) => String(n).padStart(2, '0')
  const suffix = collide ? `-${p(now.getHours())}${p(now.getMinutes())}` : ''
  return `${sanitizeTitle(title)}-${localDate(now)}${suffix}.${ext}`
}
