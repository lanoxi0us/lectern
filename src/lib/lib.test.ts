import { describe, expect, it } from 'vitest'
import { pickMime, extensionFor } from './codec'
import { buildFilename, sanitizeTitle } from './filename'
import { formatTime } from './time'
import { notesMarkdown } from './notesExport'
import { next } from './recorderState'
describe('codec', () => {
  it('prefers vp9, then vp8 when lighter', () => {
    expect(pickMime('video', () => true)).toBe('video/webm;codecs=vp9,opus')
    expect(pickMime('video', () => true, true)).toBe('video/webm;codecs=vp8,opus')
    expect(pickMime('video', (t) => t === 'video/mp4')).toBe('video/mp4')
    expect(pickMime('audio', () => false)).toBeUndefined()
    expect(extensionFor('audio/mp4')).toBe('m4a')
  })
})
describe('filename', () => {
  it('sanitizes and dates locally', () => {
    expect(sanitizeTitle('CS204: Lecture?')).toBe('CS204-Lecture')
    expect(sanitizeTitle('')).toBe('Recording')
    expect(sanitizeTitle('con')).toBe('con-file')
    expect(buildFilename('A', 'webm', new Date(2026, 10, 28, 23, 59))).toBe('A-2026-11-28.webm')
    expect(buildFilename('A', 'webm', new Date(2026, 10, 28, 14, 30), true)).toBe('A-2026-11-28-1430.webm')
  })
})
describe('time', () => { it('formats', () => { expect(formatTime(0)).toBe('00:00:00'); expect(formatTime(3600000)).toBe('01:00:00'); expect(formatTime(360000000)).toBe('100:00:00') }) })
describe('notes', () => {
  it('exports md', () => {
    const out = notesMarkdown({ title: 'T', date: 'D', durationMs: 1000, file: 'f.webm' }, [{ id: '1', atMs: 5000, text: 'x' }])
    expect(out).toContain('- [00:00:05] x')
  })
})
describe('state', () => { it('ignores illegal', () => { expect(next('idle', 'stop')).toBe('idle'); expect(next('stopping', 'stop')).toBe('stopping'); expect(next('recording', 'pause')).toBe('paused') }) })
