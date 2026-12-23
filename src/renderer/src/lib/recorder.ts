import { BRAND } from '@shared/brand'

/**
 * Microphone recording service (MediaRecorder + Web Audio analyser).
 * Kept outside React so components only render state.
 */

export type MicErrorCode = 'permission' | 'no-device' | 'busy' | 'unsupported' | 'unknown'

export class MicError extends Error {
  constructor(public readonly code: MicErrorCode, cause?: unknown) {
    super(code)
    this.cause = cause
  }
}

/** Participant-facing messages in Egyptian Arabic. Never show raw errors. */
export const MIC_MESSAGES: Record<MicErrorCode, string> = {
  permission: `المايك مقفول. اطلب من حد من ال${BRAND.team} يفتح صلاحية المايك للبرنامج من إعدادات الويندوز.`,
  'no-device': 'مش لاقيين مايك متوصل. اتأكد إن المايك متركب وجرب تاني.',
  busy: 'المايك مشغول مع برنامج تاني. اقفل البرنامج ده وجرب تاني.',
  unsupported: 'التسجيل مش شغال على الجهاز ده. ممكن تكتب إجابتك بدل ما تسجلها.',
  unknown: `حصلت مشكلة صغيرة في التسجيل. جرب تاني، ولو فضلت كلم حد من ال${BRAND.team}.`
}

function toMicError(e: unknown): MicError {
  const name = e instanceof DOMException ? e.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return new MicError('permission', e)
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return new MicError('no-device', e)
  if (name === 'NotReadableError' || name === 'AbortError') return new MicError('busy', e)
  return new MicError('unknown', e)
}

export async function listMicrophones(): Promise<MediaDeviceInfo[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return []
  const devices = await navigator.mediaDevices.enumerateDevices()
  return devices.filter((d) => d.kind === 'audioinput')
}

const PREFERRED_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']

export class AudioRecorder {
  private stream: MediaStream | null = null
  private recorder: MediaRecorder | null = null
  private chunks: Blob[] = []
  private audioCtx: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private data: Uint8Array<ArrayBuffer> | null = null
  private startedAt = 0
  mimeType = 'audio/webm'

  get recording(): boolean {
    return this.recorder?.state === 'recording'
  }

  async start(deviceId?: string): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new MicError('unsupported')
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      })
    } catch (e) {
      // A saved device may have been unplugged: retry with the default microphone.
      if (deviceId && e instanceof DOMException && e.name === 'OverconstrainedError') return this.start()
      throw toMicError(e)
    }
    this.mimeType = PREFERRED_TYPES.find((t) => MediaRecorder.isTypeSupported(t)) ?? ''
    this.recorder = new MediaRecorder(this.stream, this.mimeType ? { mimeType: this.mimeType } : undefined)
    this.chunks = []
    this.recorder.ondataavailable = (e) => e.data.size && this.chunks.push(e.data)
    this.recorder.start(250)
    this.startedAt = performance.now()

    this.audioCtx = new AudioContext()
    const src = this.audioCtx.createMediaStreamSource(this.stream)
    this.analyser = this.audioCtx.createAnalyser()
    this.analyser.fftSize = 256
    this.analyser.smoothingTimeConstant = 0.75
    src.connect(this.analyser)
    this.data = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount))
  }

  /** Frequency levels 0..1 for the waveform. */
  levels(bars: number): number[] {
    if (!this.analyser || !this.data) return Array(bars).fill(0)
    this.analyser.getByteFrequencyData(this.data)
    const usable = Math.floor(this.data.length * 0.7)
    const step = usable / bars
    return Array.from({ length: bars }, (_, i) => {
      let sum = 0
      for (let j = Math.floor(i * step); j < Math.floor((i + 1) * step); j++) sum += this.data![j]
      return Math.min(1, sum / Math.max(1, step) / 200)
    })
  }

  /** Everything recorded so far, for the live text. */
  soFar(): Blob {
    return new Blob(this.chunks, { type: this.mimeType || 'audio/webm' })
  }

  elapsed(): number {
    return this.recording ? (performance.now() - this.startedAt) / 1000 : 0
  }

  async stop(): Promise<{ blob: Blob; seconds: number }> {
    const rec = this.recorder
    if (!rec) throw new MicError('unknown')
    const seconds = this.elapsed()
    const done = new Promise<void>((resolve) => (rec.onstop = () => resolve()))
    if (rec.state !== 'inactive') rec.stop()
    await done
    const blob = new Blob(this.chunks, { type: this.mimeType || 'audio/webm' })
    this.cleanup()
    if (blob.size === 0) throw new MicError('unknown')
    return { blob, seconds }
  }

  cleanup(): void {
    this.stream?.getTracks().forEach((t) => t.stop())
    this.audioCtx?.close().catch(() => {})
    this.stream = null
    this.audioCtx = null
    this.analyser = null
    this.recorder = null
  }
}

export const formatTime = (s: number): string => {
  const m = Math.floor(s / 60)
  return `${String(m).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}
