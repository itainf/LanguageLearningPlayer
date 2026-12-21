import Dexie, { type Table } from 'dexie'
import { shallowRef } from 'vue'

export interface Word {
  word: string
  phonetic: string
  meaning: string
  note: string
  source: string
  sentence: string
  mastered: boolean
  created: number
}

export const db = new Dexie('language-player-vocabulary') as Dexie & { words: Table<Word, string> }
db.version(1).stores({ words: 'word,created,mastered' })
export const savedWords = shallowRef(new Set<string>())

export function speakEnglish(word: string, onError: () => void) {
  const voices = window.speechSynthesis.getVoices().filter(v => /^en[-_]/i.test(v.lang))
  const utterance = new SpeechSynthesisUtterance(word)
  utterance.lang = 'en-GB'
  utterance.voice = voices.find(v => v.lang === 'en-GB') || voices[0] || null
  utterance.rate = .85
  utterance.onerror = onError
  window.speechSynthesis.speak(utterance)
  return utterance
}
