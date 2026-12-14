import { expect, it } from 'vitest'
import { encodePcmWav, protectSentenceStarts, protectSentenceBounds } from '../src/lib/pcmAudio'

it('preserves sample count, sample rate and stereo sample positions when encoding WAV', async () => {
  const channels = [new Float32Array([0, .5, -.5, 1]), new Float32Array([1, -.5, .5, 0])]
  const blob = encodePcmWav({ length: 4, sampleRate: 48000, numberOfChannels: 2, getChannelData: i => channels[i]! })
  const view = new DataView(await blob.arrayBuffer())
  expect(blob.type).toBe('audio/wav')
  expect(view.getUint32(24, true)).toBe(48000)
  expect(view.getUint32(40, true)).toBe(16)
  expect(view.getInt16(44, true)).toBe(0)
  expect(view.getInt16(46, true)).toBe(32767)
  expect(view.getInt16(48, true)).toBe(16384)
  expect(view.getInt16(50, true)).toBe(-16384)
})

it('uses the preceding pause to protect a delayed first word and keeps markers already in silence', () => {
  const samples = new Float32Array(4000)
  samples.fill(.2, 1000, 1500)
  samples.fill(.2, 2500, 3500)
  const audio = { length: samples.length, sampleRate: 1000, numberOfChannels: 1, getChannelData: () => samples }
  expect(protectSentenceStarts(audio, [.9, 2.7, 3.8])).toEqual([.9, 2.48, 3.8])
})

it('ends the previous sentence inside silence rather than near the next voice onset', () => {
  const samples = new Float32Array(4000)
  samples.fill(.2, 200, 1000)
  samples.fill(.2, 2500, 3500)
  const audio = { length: samples.length, sampleRate: 1000, numberOfChannels: 1, getChannelData: () => samples }
  const bounds = protectSentenceBounds(audio, [0, 2.7])
  expect(bounds.starts).toEqual([0, 2.48])
  expect(bounds.ends[0]).toBeCloseTo(1.74)
  expect(bounds.ends[0]).toBeLessThan(bounds.starts[1]! - .5)
})
