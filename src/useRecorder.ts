import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import fixWebmDuration from 'webm-fix-duration'
import { extensionFor, pickMime } from './lib/codec'
import { next, type Action, type Status } from './lib/recorderState'
export type Mode = '1080' | '720' | 'audio' | 'mic'
export interface Result { blob: Blob; ext: string; durationMs: number }
const VBPS: Record<Mode, number> = { '1080': 5_000_000, '720': 2_500_000, audio: 0, mic: 0 }
export function useRecorder() {
  const [status, dispatch] = useReducer(next, 'idle' as Status)
  const [mode, setMode] = useState<Mode>('1080')
  const [micOn, setMicOn] = useState(true)
  const [error, setError] = useState('')
  const [noSysAudio, setNoSysAudio] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [levels, setLevels] = useState({ sys: 0, mic: 0 })
  const [, tick] = useState(0)
  const video = useRef<HTMLVideoElement | null>(null)
  const r = useRef({ display: null as MediaStream | null, mic: null as MediaStream | null, ctx: null as AudioContext | null, micGain: null as GainNode | null,
    rec: null as MediaRecorder | null, chunks: [] as Blob[], acc: 0, seg: 0, running: false, raf: 0, sysA: null as AnalyserNode | null, micA: null as AnalyserNode | null, wake: null as WakeLockSentinel | null })
  const send = useCallback((a: Action) => dispatch(a), [])
  const elapsed = () => r.current.acc + (r.current.running ? performance.now() - r.current.seg : 0)
  const rms = (a: AnalyserNode | null) => { if (!a) return 0; const b = new Float32Array(a.fftSize); a.getFloatTimeDomainData(b); let s = 0; for (const v of b) s += v * v; return Math.min(1, Math.sqrt(s / b.length) * 4) }
  const teardown = useCallback(() => {
    const c = r.current
    cancelAnimationFrame(c.raf)
    for (const s of [c.display, c.mic]) s?.getTracks().forEach((t) => t.stop())
    void c.ctx?.close(); void c.wake?.release()
    Object.assign(c, { display: null, mic: null, ctx: null, micGain: null, sysA: null, micA: null, wake: null, running: false })
    if (video.current) video.current.srcObject = null
  }, [])
  useEffect(() => { const t = window.setInterval(() => tick((n) => n + 1), 250); return () => { window.clearInterval(t); teardown() } }, [teardown])
  useEffect(() => {
    if (status !== 'recording' && status !== 'paused') return
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [status])
  const loop = useCallback(() => { setLevels({ sys: rms(r.current.sysA), mic: rms(r.current.micA) }); r.current.raf = requestAnimationFrame(loop) }, [])
  const build = useCallback(async () => {
    const c = r.current
    const ctx = new AudioContext({ latencyHint: 'interactive' }); c.ctx = ctx
    const dest = ctx.createMediaStreamDestination()
    const mixer = ctx.createGain(); mixer.connect(dest)
    const da = c.display?.getAudioTracks() ?? []
    if (da.length) { const s = ctx.createMediaStreamSource(new MediaStream(da)); c.sysA = ctx.createAnalyser(); s.connect(c.sysA); s.connect(mixer) }
    if (c.mic) { const s = ctx.createMediaStreamSource(c.mic); c.micGain = ctx.createGain(); c.micA = ctx.createAnalyser(); s.connect(c.micGain); c.micGain.connect(c.micA); c.micGain.connect(mixer) }
    return dest.stream
  }, [])
  const getMic = useCallback(async () => {
    try { r.current.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }, video: false }); return true }
    catch { setError('Microphone access was denied or unavailable. Check the site permission and try again.'); return false }
  }, [])
  const select = useCallback(async () => {
    setError(''); setNoSysAudio(false); send('request'); teardown()
    try {
      if (mode === 'mic') { if (!(await getMic())) { send('fail'); return } }
      else {
        const [w, h] = mode === '720' ? [1280, 720] : [1920, 1080]
        const opts = { video: { frameRate: { ideal: 30, max: 30 }, width: { ideal: w, max: w }, height: { ideal: h, max: h } }, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, systemAudio: 'include', selfBrowserSurface: 'exclude' }
        let s: MediaStream
        try { s = await navigator.mediaDevices.getDisplayMedia(opts) } catch (e) { if (e instanceof TypeError) s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true }); else throw e }
        if (mode === 'audio') s.getVideoTracks().forEach((t) => { t.stop(); s.removeTrack(t) })
        r.current.display = s
        if (!s.getAudioTracks().length) setNoSysAudio(true)
        if (video.current && mode !== 'audio') video.current.srcObject = s
        s.getVideoTracks()[0]?.addEventListener('ended', () => { if (r.current.rec?.state !== 'inactive' && r.current.rec) r.current.rec.stop(); else teardown() })
        if (micOn) await getMic()
      }
      r.current.raf = requestAnimationFrame(loop); send('ready')
    } catch (e) {
      send('fail'); teardown()
      setError(e instanceof DOMException && e.name === 'NotAllowedError' ? 'Selection was cancelled. Choose a source to continue.' : 'Capture could not start. Try again or use another browser.')
    }
  }, [mode, micOn, getMic, loop, send, teardown])
  const start = useCallback(async () => {
    const c = r.current
    try {
      const audio = await build(); void c.ctx?.resume()
      const vt = c.display?.getVideoTracks() ?? []
      const kind = vt.length ? 'video' : 'audio'
      if (kind === 'audio' && !c.sysA && !c.micA) { setError('No audio source is active. Enable the microphone or share audio.'); return }
      const mimeType = pickMime(kind, (t) => MediaRecorder.isTypeSupported(t))
      const rec = new MediaRecorder(new MediaStream([...vt, ...audio.getAudioTracks()]), { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: VBPS[mode] || undefined, audioBitsPerSecond: 128_000 })
      c.chunks = []; c.acc = 0
      rec.ondataavailable = (e) => { if (e.data.size) c.chunks.push(e.data) }
      rec.onstop = async () => {
        if (c.running) { c.acc += performance.now() - c.seg; c.running = false }
        const d = c.acc; const type = rec.mimeType || mimeType || 'video/webm'
        let blob = new Blob(c.chunks, { type })
        if (type.includes('webm') && blob.size <= 1.5e9) { try { blob = await fixWebmDuration(blob, d, { logger: false }) } catch { /* keep original */ } }
        setResult({ blob, ext: extensionFor(type), durationMs: d }); teardown(); send('saved')
      }
      c.rec = rec; rec.start(1000); c.seg = performance.now(); c.running = true; send('start')
      try { c.wake = (await navigator.wakeLock?.request('screen')) ?? null } catch { /* unsupported */ }
    } catch { setError('Recording could not start in this browser.'); send('fail') }
  }, [build, mode, send, teardown])
  const pause = useCallback(() => { const c = r.current; if (c.rec?.state === 'recording') { c.rec.pause(); c.acc += performance.now() - c.seg; c.running = false; send('pause') } }, [send])
  const resume = useCallback(() => { const c = r.current; if (c.rec?.state === 'paused') { c.rec.resume(); c.seg = performance.now(); c.running = true; send('resume') } }, [send])
  const stop = useCallback(() => { const c = r.current; if (c.rec && c.rec.state !== 'inactive') { send('stop'); c.rec.stop() } }, [send])
  const toggleMic = useCallback(() => {
    setMicOn((v) => { const n = !v; const c = r.current; if (c.ctx && c.micGain) c.micGain.gain.setTargetAtTime(n ? 1 : 0, c.ctx.currentTime, 0.015); return n })
  }, [])
  const reset = useCallback(() => { setResult(null); setError(''); send('reset') }, [send])
  return { status, mode, setMode, micOn, toggleMic, error, noSysAudio, result, levels, video, elapsed, select, start, pause, resume, stop, reset }
}
