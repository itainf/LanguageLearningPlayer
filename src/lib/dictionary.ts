export interface DictionaryEntry { word: string; phonetic: string; meaning: string }
export function dictionaryKey(word: string) { return word.length > 1 && /^[a-z]$/.test(word[1]!) ? word.slice(0, 2) : word[0] + '_' }
export function cleanLookupWord(word: string) { return word.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/^[^a-z]+|[^a-z]+$/g, '') }
const shards = new Map<string, Promise<Record<string, [string, string]>>>()
export async function lookupLocal(input: string): Promise<DictionaryEntry | null> {
  const word = cleanLookupWord(input)
  if (!/^[a-z][a-z' -]{0,99}$/.test(word)) throw Error('请输入英文单词。')
  const key = dictionaryKey(word)
  if (!shards.has(key)) shards.set(key, fetch(`/dictionary/${key}.json`).then(async response => { if (!response.ok) throw Error('本地词库读取失败'); return response.json() }).catch(e => { shards.delete(key); throw e }))
  const entries = await shards.get(key)!
  const value = Object.hasOwn(entries, word) ? entries[word] : undefined
  return value ? { word, phonetic: value[0], meaning: value[1] } : null
}
