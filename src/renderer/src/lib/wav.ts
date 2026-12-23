const RATE = 16000

/** The part of a WAV made by toWav from `from` seconds on. */
export function wavFrom(wav: ArrayBuffer, from: number): ArrayBuffer {
  const body = new Uint8Array(wav, Math.min(wav.byteLength, 44 + Math.floor(from * RATE) * 2))
  const out = new Uint8Array(44 + body.length)
  out.set(new Uint8Array(wav, 0, 44))
  out.set(body, 44)
  const head = new DataView(out.buffer)
  head.setUint32(4, 36 + body.length, true)
  head.setUint32(40, body.length, true)
  return out.buffer
}

/** Turns any recording into the 16 kHz mono WAV that Whisper expects. */
export async function toWav(recording: Blob): Promise<ArrayBuffer> {
  const ctx = new OfflineAudioContext(1, RATE, RATE)
  const audio = await ctx.decodeAudioData(await recording.arrayBuffer()) // resampled to 16 kHz
  const out = new DataView(new ArrayBuffer(44 + audio.length * 2))
  const text = (at: number, s: string): void => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)))
  text(0, 'RIFF')
  out.setUint32(4, 36 + audio.length * 2, true)
  text(8, 'WAVEfmt ')
  out.setUint32(16, 16, true)
  out.setUint16(20, 1, true)
  out.setUint16(22, 1, true)
  out.setUint32(24, RATE, true)
  out.setUint32(28, RATE * 2, true)
  out.setUint16(32, 2, true)
  out.setUint16(34, 16, true)
  text(36, 'data')
  out.setUint32(40, audio.length * 2, true)
  const chans = Array.from({ length: audio.numberOfChannels }, (_, c) => audio.getChannelData(c))
  for (let i = 0; i < audio.length; i++) {
    const v = chans.reduce((sum, c) => sum + c[i], 0) / chans.length
    out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 0x7fff, true)
  }
  return out.buffer as ArrayBuffer
}
