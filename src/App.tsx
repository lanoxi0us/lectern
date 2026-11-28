import { useEffect, useMemo, useState } from 'react'
import { Disc, Mic, MicOff, MonitorUp } from 'lucide-react'
import { APP_NAME } from './config'
import { useRecorder, type Mode } from './useRecorder'
import { buildFilename } from './lib/filename'
import { formatTime } from './lib/time'
import { notesMarkdown, notesText, type Note } from './lib/notesExport'
const download = (blob: Blob, name: string) => {
  const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10_000)
}
function Meter({ v, label }: { v: number; label: string }) {
  return <label className="mono" style={{ fontSize: 12, display: 'flex', gap: 8, alignItems: 'center' }}>{label}<span className="meter" role="meter" aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={label}><i style={{ transform: `scaleX(${v})` }} /></span></label>
}
export default function App() {
  const R = useRecorder()
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState<Note[]>([])
  const [draft, setDraft] = useState('')
  const live = R.status === 'recording' || R.status === 'paused'
  const ms = R.elapsed()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (!e.altKey || e.repeat) return; if (e.code === 'KeyM') { e.preventDefault(); R.toggleMic() } if (e.code === 'KeyP' && live) { e.preventDefault(); if (R.status === 'paused') R.resume(); else R.pause() } }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  })
  useEffect(() => {
    document.title = live ? `REC ${formatTime(ms)} - ${title || APP_NAME}` : APP_NAME
    document.querySelector<HTMLLinkElement>('link[rel=icon]')?.setAttribute('href', live ? '/favicon-rec.svg' : '/favicon.svg')
  }, [live, title, Math.floor(ms / 1000)]) // eslint-disable-line
  const name = useMemo(() => R.result ? buildFilename(title, R.result.ext, new Date()) : '', [R.result, title])
  const addNote = () => { const t = draft.trim().slice(0, 500); if (!t || !live) return; setNotes((n) => [...n, { id: crypto.randomUUID(), atMs: R.elapsed(), text: t }]); setDraft('') }
  const exportNotes = (md: boolean) => {
    const meta = { title: title || 'Recording', date: new Date().toLocaleString(), durationMs: R.result?.durationMs ?? 0, file: name }
    download(new Blob([md ? notesMarkdown(meta, notes) : notesText(meta, notes)], { type: 'text/plain' }), name.replace(/\.\w+$/, `-notes.${md ? 'md' : 'txt'}`))
  }
  const needsSelect = R.status === 'idle' && R.mode !== 'mic' || R.status === 'error'
  return <>
    <header><Disc size={20} strokeWidth={1.5} />{APP_NAME}<span className="mono" style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--muted)', fontWeight: 400 }}>{window.isSecureContext ? 'HTTPS' : 'Not secure'}</span></header>
    <main>
      <section aria-label="Recorder">
        <div className="mon">
          <video ref={R.video} muted playsInline autoPlay hidden={!(R.status === 'ready' || live) || R.mode === 'audio' || R.mode === 'mic'} />
          {!(live || R.status === 'ready') && <div style={{ textAlign: 'center' }}><MonitorUp size={32} strokeWidth={1.5} /><p>{R.mode === 'mic' ? 'Microphone only: no screen needed.' : 'Select a screen, window or tab to preview it here.'}</p></div>}
          {live && <span className="mono" style={{ position: 'absolute', top: 8, right: 8, background: '#fff', border: '1px solid var(--line)', padding: '2px 8px', borderRadius: 6, color: 'var(--ink)' }}>{R.status === 'paused' ? 'PAUSED' : <><i className="dot" /> REC</>} {formatTime(ms)}</span>}
        </div>
        {R.error && <div className="warn" role="alert">{R.error}</div>}
        {R.noSysAudio && R.status === 'ready' && <div className="warn" role="status">No system audio is being shared. The recording will contain only your microphone. <button onClick={() => void R.select()}>Re-select with Audio</button></div>}
        {R.status === 'saved' && R.result ? <div className="bar"><b className="mono">{name}</b><span className="mono">{formatTime(R.result.durationMs)} / {(R.result.blob.size / 1e6).toFixed(1)} MB</span>
          <button onClick={() => download(R.result!.blob, name)}>Download</button><button onClick={() => exportNotes(true)}>Export notes (.md)</button><button className="p" onClick={() => { setNotes([]); R.reset() }}>New Recording</button></div>
        : <div className="bar">
          <select aria-label="Mode" value={R.mode} disabled={live || R.status === 'stopping'} onChange={(e) => R.setMode(e.target.value as Mode)}><option value="1080">1080p 30fps</option><option value="720">720p 30fps</option><option value="audio">Audio Only</option><option value="mic">Microphone only</option></select>
          <button role="switch" aria-checked={R.micOn} onClick={R.toggleMic} aria-label="Microphone">{R.micOn ? <Mic size={16} strokeWidth={1.5} /> : <MicOff size={16} strokeWidth={1.5} />}</button>
          <Meter v={R.micOn ? R.levels.mic : 0} label="Mic" />{R.mode !== 'mic' && <Meter v={R.levels.sys} label="System" />}
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
            {(needsSelect || R.status === 'ready') && R.mode !== 'mic' && <button className={needsSelect ? 'p' : ''} onClick={() => void R.select()}>{R.status === 'ready' ? 'Change Source' : 'Select Screen'}</button>}
            {(R.status === 'ready' || (R.mode === 'mic' && R.status === 'idle')) && <button className="p" onClick={() => void (R.status === 'idle' ? R.select().then(R.start) : R.start())}>Start Recording</button>}
            {live && <button onClick={R.status === 'paused' ? R.resume : R.pause}>{R.status === 'paused' ? 'Resume' : 'Pause'}</button>}
            {live && <button className="d" onClick={R.stop}>Stop &amp; Save</button>}
            {R.status === 'stopping' && <span>Finalizing file...</span>}
          </span></div>}
      </section>
      <aside className="panel" aria-label="Session">
        <label>Lecture Title<input style={{ width: '100%' }} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. CS204 Lecture" /></label>
        <span className="mono" style={{ fontSize: 12, color: 'var(--muted)' }}>{buildFilename(title, 'webm', new Date())}</span>
        <input aria-label="Note" value={draft} disabled={!live} placeholder={live ? 'Add a note at the current time (Enter)' : 'Notes start when recording starts'} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && !e.repeat) addNote() }} />
        <ul className="notes">{notes.map((n) => <li key={n.id}><span className="mono">[{formatTime(n.atMs)}]</span> {n.text} <button aria-label="Delete note" style={{ minHeight: 24, border: 0 }} onClick={() => setNotes((l) => l.filter((x) => x.id !== n.id))}>x</button></li>)}</ul>
        <button disabled={!notes.length || !R.result} onClick={() => exportNotes(true)}>Export notes (.md)</button>
        <p style={{ fontSize: 12, color: 'var(--muted)', margin: 0 }}>Alt+M mute, Alt+P pause. Everything stays in your browser; nothing is uploaded. Tell participants you are recording.</p>
      </aside>
    </main></>
}
