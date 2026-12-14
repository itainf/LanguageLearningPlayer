import { remoteUrl } from './remote'

export interface Source { name: string; url: string }
export interface SourceSettings { sources: Source[]; defaultUrl: string; lastUrl: string }

export function normalizeSource(source: Source): Source {
  if (!source || typeof source.name !== 'string' || !source.name.trim() || source.name.length > 80)
    throw new Error('请填写教材源名称，最多 80 个字符。')
  const url = new URL(remoteUrl(source.url))
  url.hash = ''
  return { name: source.name.trim(), url: url.href }
}

export function sourceSettings(data: SourceSettings | { sources: (Source & { default?: boolean })[] }): SourceSettings {
  if (!Array.isArray(data?.sources)) throw new Error('教材源配置格式无效。')
  const sources = data.sources.map(normalizeSource)
  const urls = new Set(sources.map(s => s.url))
  if (urls.size !== sources.length) throw new Error('教材源地址已存在。')
  const preset = data.sources.findIndex(s => 'default' in s && s.default === true)
  const defaultUrl = 'defaultUrl' in data && urls.has(data.defaultUrl) ? data.defaultUrl : sources[preset]?.url ?? sources[0]?.url ?? ''
  const lastUrl = 'lastUrl' in data && urls.has(data.lastUrl) ? data.lastUrl : defaultUrl
  return { sources, defaultUrl, lastUrl }
}
