export type Status = 'idle' | 'requesting' | 'ready' | 'recording' | 'paused' | 'stopping' | 'saved' | 'error'
export type Action = 'request' | 'ready' | 'start' | 'pause' | 'resume' | 'stop' | 'saved' | 'fail' | 'reset'
const T: Record<Status, Partial<Record<Action, Status>>> = {
  idle: { request: 'requesting', start: 'recording', fail: 'error' },
  requesting: { ready: 'ready', fail: 'error', reset: 'idle' },
  ready: { start: 'recording', request: 'requesting', reset: 'idle', fail: 'error' },
  recording: { pause: 'paused', stop: 'stopping', fail: 'error' },
  paused: { resume: 'recording', stop: 'stopping', fail: 'error' },
  stopping: { saved: 'saved', fail: 'error' },
  saved: { reset: 'idle' },
  error: { reset: 'idle', request: 'requesting' },
}
export function next(s: Status, a: Action): Status { return T[s][a] ?? s }
