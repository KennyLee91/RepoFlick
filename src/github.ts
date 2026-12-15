export interface Feed { label: string; repos: string[] }
export interface Media { url: string; kind: 'video' | 'gif' | 'image' }
export interface Info { description: string; media: Media[]; stars: string; language: string }

const root = 'https://github.com/'
const reserved = /^(?:topics|orgs|users|settings|marketplace|collections|sponsors|features|trending|search|explore|apps|site|about|contact|login|notifications|codespaces|actions|security|account|events|enterprise|customer-stories|readme|resources|new)$/i

function repository(link: string) {
  try {
    const url = new URL(link, location.href)
    const parts = url.pathname.match(/^\/([a-z\d-]+)\/([a-z\d._-]+)\/?$/i)
    if (url.origin !== location.origin || !parts || reserved.test(parts[1])) return
    return parts[1] + '/' + parts[2].replace(/\.git$/i, '')
  } catch { return }
}

export function discover(firstOnly = false): Feed | undefined {
  const path = location.pathname
  const current = repository(location.href)
  let selector: string, label: string
  if (/^\/trending(\/|$)/.test(path) && !path.startsWith('/trending/developers')) {
    selector = 'article.Box-row h2 a[href]'
    label = 'Trending'
  } else if (path === '/search' && (new URLSearchParams(location.search).get('type') || 'repositories').toLowerCase() === 'repositories') {
    selector = '[data-testid="results-list"] h3 a[href]'
    label = 'Search'
  } else if (current && /awesome/i.test(current.split('/')[1])) {
    selector = 'article.markdown-body :is(li,td,p) a[href]'
    label = current.split('/')[1]
  } else return
  const items = new Map<string,string>()
  for (const a of document.querySelectorAll(selector)) {
    const name = repository(a.getAttribute('href')!)
    if (name && name.toLowerCase() !== current?.toLowerCase() && !items.has(name.toLowerCase())) {
      items.set(name.toLowerCase(),name)
      if (firstOnly) break
    }
  }
  if (items.size) return { label, repos: [...items.values()] }
}

// Use the rendered README to handle Markdown, HTML, and GitHub attachments alike.
// Only GitHub media endpoints are allowed. Never insert remote markup into the page.
function mediaURL(value: string, repo: string) {
  try {
    const url = new URL(value, root + repo + '/')
    if (url.protocol !== 'https:' || url.port || url.username || url.password) return
    if (url.hostname === 'github.com') {
      const raw = url.pathname.match(/^\/([\w.-]+\/[\w.-]+)\/(?:raw|blob)\/(.+)$/)
      if (raw) return 'https://raw.githubusercontent.com/' + raw[1] + '/' + raw[2]
      if (!/^\/user-attachments\/assets\/[\da-f-]+$/i.test(url.pathname)) return
    } else if (!/^(?:raw|user-images|camo|private-user-images|github-production-user-asset-[\w-]+)\.githubusercontent\.com$/.test(url.hostname)) return
    return url.href
  } catch { return }
}

function extract(article: Element, repo: string) {
  const candidates = new Map<string, Media & {score: number}>()
  for (const node of article.querySelectorAll('video[src], video source[src], img[src], a[href]')) {
    const link = node.tagName === 'A'
    const src = node.getAttribute(link ? 'href' : 'src')!
    const canonical = node.getAttribute('data-canonical-src') || src
    const alt = node.getAttribute('alt') || ''
    const hint = (canonical.split('?')[0].split('/').pop() + ' ' + alt).toLowerCase()
    const width = parseInt(node.getAttribute('width') || '')
    const height = parseInt(node.getAttribute('height') || '')
    if (/shields\.io|badgen\.net|\/badges?\/|\.svg(?:[?#]|$)|github-readme-stats|star-history/i.test(canonical) ||
        /badge|logo|avatar|icon\b|sponsor|contributors|build status|coverage|donate|button|banner|qr.code/.test(hint) ||
        (width < 180 && !node.getAttribute('width')?.includes('%')) || height < 96) continue
    const video = !!node.closest('video') || /\.(mp4|mov|webm)([?#]|$)/i.test(canonical)
    if (link && !video) continue
    const url = mediaURL(src, repo)
    if (!url || candidates.has(url)) continue
    const gif = /\.gif([?#]|$)/i.test(canonical)
    const score = (video ? 90 : gif ? 55 : 0) + (/demo|preview|screenshot|showcase|example|演示|截图/.test(hint) ? 28 : 0)
      + (width >= 600 ? 8 : 0) - (node.closest('table') ? 4 : 0)
    candidates.set(url, {url, kind: video ? 'video' : gif ? 'gif' : 'image', score})
  }
  return [...candidates.values()].sort((a,b) => b.score - a.score).slice(0,10)
}

export function parse(html: string, repo: string): Info {
  const template = document.createElement('template')
  template.innerHTML = html
  const fragment = template.content
  const article = fragment.querySelector('article.markdown-body')
  const meta = (key: string) => fragment.querySelector('meta[property="' + key + '"]')?.getAttribute('content')
  const description = (meta('og:description') || article?.querySelector('p')?.textContent || '')
    .replace(/\s*Contribute to [\w.-]+\/[\w.-]+ development by creating an account on GitHub\.?$/i,'')
    .replace(/\s*[-·]\s*(?:GitHub\s*[-·]\s*)?[\w.-]+\/[\w.-]+(?:\s*:.*)?$/i,'').trim().slice(0,320)
  const embedded = fragment.querySelector('script[data-target="react-app.embeddedData"]')?.textContent
  const total = embedded?.match(/"stargazerCount":(\d+)/)?.[1]
  const stars = total ? Number(total).toLocaleString('en-US') :
    fragment.querySelector('#repo-stars-counter-star, a[href$="/stargazers"] strong')?.textContent?.trim() || ''
  const language = fragment.querySelector('a[href*="?language="] span.color-fg-default')?.textContent?.trim() || ''
  return {description, stars, language, media: article ? extract(article, repo) : []}
}

// Keep only parsed metadata in memory. Don't read the user's private repositories.
const cache = new Map<string, {at: number; info: Info}>()
let backoff = 0
export class Limited extends Error {
  constructor() {
    super('Try again in ' + Math.max(1,Math.ceil((backoff - Date.now())/1000)) + ' seconds.')
  }
}
export async function getInfo(repo: string, signal: AbortSignal): Promise<Info> {
  const saved = cache.get(repo)
  if (saved && Date.now() - saved.at < 15 * 60_000) return saved.info
  if (Date.now() < backoff) throw new Limited()
  const response = await fetch(root + repo, {credentials:'omit', referrerPolicy:'no-referrer',
    signal: AbortSignal.any([signal, AbortSignal.timeout(14000)])})
  if (response.status === 429 || response.status === 403) {
    const after = response.headers.get('Retry-After') || ''
    const retryAt = /^\d+$/.test(after) ? Date.now()+Number(after)*1000 : Date.parse(after)
    backoff = Math.max(backoff, Date.now()+60000, Number.isFinite(retryAt) ? retryAt : 0)
    throw new Limited()
  }
  if (!response.ok) throw new Error('HTTP ' + response.status)
  const info = parse(await response.text(), repo)
  cache.set(repo, {at:Date.now(), info})
  if (cache.size > 100) cache.delete(cache.keys().next().value!)
  return info
}
