import {discover, getInfo, Limited, type Feed, type Info, type Media} from './github'
import {icon} from './icons'
import html from './player.html'
import css from './style.css'

const host = document.createElement('div')
host.id = 'repoflick-extension'
const root = host.attachShadow({mode:'open'})
root.innerHTML = '<style>' + css + '</style>' + html
const el = (id:string) => root.getElementById(id)!
const button = (id:string) => el(id) as HTMLButtonElement
const dialog = el('player') as HTMLDialogElement
const link = el('repo') as HTMLAnchorElement
const nav = root.querySelector('nav')!
const query = el('query') as HTMLInputElement
const screen = el('screen')
const pad = (n:number) => String(n).padStart(2,'0')
for (const item of root.querySelectorAll<HTMLElement>('[data-icon]')) item.innerHTML = icon(item.dataset.icon!)

let feed: Feed | undefined
let stored: string[] = []
let queue: string[] = []
let at = 0, lastList = 0, mediaIndex = 0
let savedView = false, blind = false, revealed = false
let info: Info | undefined
let request: AbortController | undefined
let pending: {repo:string; controller:AbortController; promise:Promise<Info>} | undefined
let preloadTimer = 0, mediaTimer = 0
let player: HTMLVideoElement | HTMLImageElement | undefined
let freeze: HTMLCanvasElement | undefined
const current = () => queue[at]
const hidden = () => blind && !revealed

function clearMedia() {
  clearTimeout(mediaTimer)
  const prev = player
  player = undefined
  freeze = undefined
  if (prev instanceof HTMLVideoElement) {
    prev.pause()
    prev.removeAttribute('src')
    prev.load()
  } else prev?.removeAttribute('src')
  screen.replaceChildren()
  el('pause').hidden = true
  el('gallery').hidden = true
  el('kind').textContent = ''
}

function message(title:string, detail = '', retry = false) {
  el('message').hidden = false
  el('message').querySelector('strong')!.textContent = title
  el('message').querySelector('span')!.textContent = detail
  el('retry').hidden = !retry
}

function pauseIcon(paused:boolean) {
  el('pause').innerHTML = icon(paused ? 'play' : 'pause')
}

function togglePause() {
  if (player instanceof HTMLVideoElement) {
    if (player.paused) void player.play().catch(() => pauseIcon(true))
    else player.pause()
  } else if (player && !el('pause').hidden) {
    if (freeze) {
      freeze.remove()
      freeze = undefined
      player.hidden = false
    } else {
      freeze = document.createElement('canvas')
      freeze.width = Math.min(player.naturalWidth, 2560)
      freeze.height = Math.round(freeze.width * player.naturalHeight / player.naturalWidth)
      freeze.getContext('2d')!.drawImage(player,0,0,freeze.width,freeze.height)
      screen.append(freeze)
      player.hidden = true
    }
    pauseIcon(!!freeze)
  }
}

function showMedia(index:number, direction=1) {
  clearMedia()
  const assets = info!.media
  if (!assets.length) {
    message('No playable demo', 'No usable video, GIF or screenshot in this README. Press ↓ for the next project.')
    return
  }
  mediaIndex = (index + assets.length) % assets.length
  const asset: Media = assets[mediaIndex]
  const item = asset.kind === 'video' ? document.createElement('video') : new Image()
  player = item
  message('Loading demo…')
  const failed = () => {
    if (player !== item) return
    assets.splice(mediaIndex,1)
    showMedia(mediaIndex + (direction < 0 ? -1 : 0), direction)
  }
  const ready = () => {
    if (player !== item) return
    clearTimeout(mediaTimer)
    el('message').hidden = true
    el('pause').hidden = asset.kind === 'image'
    el('kind').textContent = asset.kind === 'image' ? 'Screenshot' : asset.kind
    el('gallery').hidden = assets.length < 2
    el('position').textContent = (mediaIndex+1) + ' / ' + assets.length
    pauseIcon(item instanceof HTMLVideoElement && item.paused)
  }
  if (item instanceof HTMLVideoElement) {
    item.muted = item.loop = item.playsInline = true
    item.onloadeddata = ready
    item.onplay = () => { if (player === item) pauseIcon(false) }
    item.onpause = () => { if (player === item) pauseIcon(true) }
  } else {
    item.referrerPolicy = 'no-referrer'
    item.alt = 'Project demo'
    item.onload = () => {
      const ratio = item.naturalWidth / item.naturalHeight
      if (item.naturalWidth < 200 || item.naturalHeight < 100 || ratio > 5 || ratio < .22) failed()
      else ready()
    }
  }
  item.onerror = failed
  mediaTimer = window.setTimeout(failed, 16000)
  screen.append(item)
  item.src = asset.url
  if (item instanceof HTMLVideoElement) void item.play().catch(() => { if (item === player) pauseIcon(true) })
}

function renderDetails() {
  const repo = current()
  const [owner,name] = repo.split('/')
  const secret = hidden()
  el('meta').textContent = secret ? 'BLIND MODE' : [owner,info?.language,info?.stars && '★ ' + info.stars].filter(Boolean).join('   ·   ')
  el('name').textContent = secret ? 'Project ' + pad(at+1) : name
  el('description').textContent = secret ? 'Make your pick, then reveal the repository.' : info?.description || ''
  el('reveal').hidden = !secret
  link.hidden = secret
  if (secret) link.removeAttribute('href')
  else link.href = 'https://github.com/' + repo
  const saved = isSaved(repo)
  el('save').setAttribute('aria-pressed',String(saved))
  el('save').querySelector('span')!.textContent = saved ? 'Saved' : 'Save'
  el('save').querySelector('i')!.innerHTML = icon(saved ? 'saved' : 'save')
  el('blind').setAttribute('aria-pressed',String(blind))
}

const isSaved = (repo:string) => stored.some(s => s.toLowerCase() === repo.toLowerCase())

function refreshSavedCount() {
  el('saved').querySelector('span')!.textContent = String(stored.length)
  button('saved').disabled = !stored.length
}

function filterRows() {
  const term = query.value.trim().toLowerCase()
  let count = 0
  for (const row of nav.querySelectorAll('button')) {
    row.hidden = !queue[Number(row.dataset.index)].toLowerCase().includes(term)
    if (!row.hidden) count++
  }
  el('matches').textContent = term ? (count ? String(count) : 'No matches') : ''
  if (!term) nav.querySelector('.active')?.scrollIntoView({block:'nearest'})
}
query.oninput = filterRows

function renderQueue() {
  el('filter').hidden = blind
  query.value = ''
  el('matches').textContent = ''
  el('list').querySelector('span')!.textContent = String(feed!.repos.length)
  refreshSavedCount()
  el('list').classList.toggle('active', !savedView)
  el('saved').classList.toggle('active', savedView)
  const rows = document.createDocumentFragment()
  const bookmarks = new Set(stored.map(s => s.toLowerCase()))
  queue.forEach((repo,i) => {
    const row = document.createElement('button')
    row.dataset.index = String(i)
    row.innerHTML = '<span class="index"></span><div><b></b><small></small></div>'
    const [owner,name] = repo.split('/')
    row.querySelector('b')!.textContent = blind ? 'Project ' + pad(i+1) : name
    row.querySelector('small')!.textContent = blind ? 'Hidden' : owner
    row.querySelector('.index')!.textContent = pad(i+1)
    if (bookmarks.has(repo.toLowerCase())) row.insertAdjacentHTML('beforeend', '<i>'+icon('saved')+'</i>')
    rows.append(row)
  })
  nav.replaceChildren(rows)
  focusRow()
}

function focusRow() {
  const old = nav.querySelector<HTMLElement>('.active')
  if (old) {
    old.classList.remove('active')
    old.querySelector('.index')!.textContent = pad(Number(old.dataset.index)+1)
  }
  const row = nav.children[at]
  row.classList.add('active')
  row.querySelector('.index')!.textContent = '▶'
  row.scrollIntoView({block:'nearest'})
  button('prev').disabled = !at
  button('next').disabled = at === queue.length-1
  el('count').textContent = pad(at+1) + ' / ' + pad(queue.length)
}

function cancel() {
  request?.abort()
  clearTimeout(preloadTimer)
  clearMedia()
}

function load(repo:string) {
  const controller = new AbortController()
  return {repo,controller,promise:getInfo(repo,controller.signal)}
}

async function select(index:number) {
  if (!dialog.open || index < 0 || index >= queue.length) return
  cancel()
  at = index
  if (query.value) {
    query.value = ''
    filterRows()
    el('expand').focus({preventScroll:true})
  }
  if (!savedView) lastList = at
  info = undefined
  revealed = false
  focusRow()
  renderDetails()
  message('Reading README…')
  const repo = current()
  if (pending?.repo !== repo) pending?.controller.abort()
  const task = pending?.repo === repo ? pending : load(repo)
  pending = undefined
  request = task.controller
  try {
    const result = await task.promise
    if (task.controller.signal.aborted) return
    info = {...result, media:result.media.slice()}
    renderDetails()
    showMedia(0)
    const next = queue[at+1]
    if (next) preloadTimer = window.setTimeout(() => {
      pending = load(next)
      void pending.promise.catch(() => {})
    }, 850)
  } catch (error) {
    if (task.controller.signal.aborted) return
    message(error instanceof Limited ? 'GitHub rate limit reached' : 'Could not load this project',
      error instanceof Limited ? error.message : 'Check your connection or choose another public project.',true)
  }
}

function switchQueue(saved:boolean, index=0) {
  savedView = saved && stored.length > 0
  queue = (savedView ? stored : feed!.repos).slice()
  at = Math.min(index,queue.length-1)
  renderQueue()
  void select(at)
}

async function bookmarksLocal(): Promise<string[]> {
  const {bookmarks} = await chrome.storage.local.get('bookmarks')
  return Array.isArray(bookmarks) ? bookmarks.filter(s => typeof s === 'string' && /^[\w-]+\/[\w.-]+$/.test(s)) : []
}

async function save() {
  if (button('save').disabled) return
  button('save').disabled = true
  const repo = current()
  try {
    const bookmarks = await bookmarksLocal()
    const other = bookmarks.filter(x => x.toLowerCase() !== repo.toLowerCase())
    const next = other.length < bookmarks.length ? other : [repo,...bookmarks]
    await chrome.storage.local.set({bookmarks:next})
    stored = next
    if (!dialog.open) return
    if (savedView) switchQueue(!!stored.length, stored.length ? at : lastList)
    else {
      refreshSavedCount()
      const row = nav.children[queue.indexOf(repo)]
      row?.querySelector('i')?.remove()
      if (isSaved(repo)) row?.insertAdjacentHTML('beforeend','<i>'+icon('saved')+'</i>')
      renderDetails()
    }
  } catch { el('description').textContent = 'Unable to save locally. Reload the page and try again.' }
  finally { button('save').disabled = false }
}

el('launch').onclick = async () => {
  if (dialog.open || button('launch').disabled) return
  button('launch').disabled = true
  try { stored = await bookmarksLocal() }
  catch { stored = [] }
  finally { button('launch').disabled = false }
  feed = discover()
  if (!feed || !host.isConnected) return
  tabbing = false
  delta = lastWheel = 0
  el('source').textContent = feed.label
  dialog.showModal()
  switchQueue(false)
  el('close').focus({preventScroll:true})
}
dialog.onclose = () => {
  if (dialog.open) return
  cancel()
  pending?.controller.abort()
  pending = undefined
  dialog.classList.remove('wide')
  nav.replaceChildren()
}
el('close').onclick = () => dialog.close()
el('list').onclick = () => switchQueue(false,lastList)
el('saved').onclick = () => switchQueue(true)
el('retry').onclick = () => void select(at)
el('reveal').onclick = () => { revealed = true; renderDetails() }
el('blind').onclick = () => { blind = !blind; revealed = false; renderQueue(); renderDetails() }
el('save').onclick = () => void save()
el('expand').onclick = () => {
  dialog.classList.toggle('wide')
  el('expand').focus({preventScroll:true})
}
dialog.oncancel = event => {
  if (dialog.classList.contains('wide')) {
    event.preventDefault()
    el('expand').click()
  }
}
el('prev').onclick = () => void select(at-1)
el('next').onclick = () => void select(at+1)
el('left').onclick = () => { if (info?.media.length) showMedia(mediaIndex-1,-1) }
el('right').onclick = () => { if (info?.media.length) showMedia(mediaIndex+1) }
el('pause').onclick = screen.onclick = togglePause
nav.onclick = event => {
  const row = (event.target as Element).closest('button')
  if (row) void select(Number(row.dataset.index))
}

const shortcuts: Record<string,string> = {
  ArrowDown:'next', ArrowUp:'prev', ArrowLeft:'left', ArrowRight:'right',
  ' ':'pause', s:'save', f:'expand'
}
// Preserve native button activation when navigating with Tab.
let tabbing = false
dialog.addEventListener('pointerdown', () => { tabbing = false })
window.addEventListener('keydown',event => {
  if (dialog.open && event.key === 'Tab') tabbing = true
  if (!dialog.open || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.isComposing) return
  const key = event.key
  if (root.activeElement === query) {
    event.stopPropagation()
    if (key === 'Enter') {
      tabbing = false
      event.preventDefault()
      nav.querySelector<HTMLButtonElement>('button:not([hidden])')?.click()
    } else if (key === 'Escape') {
      event.preventDefault()
      query.value = ''
      filterRows()
      el('expand').focus({preventScroll:true})
    }
    return
  }
  if (tabbing && (key === 'Enter' || key === ' ') && root.activeElement?.matches('button,a')) {
    event.stopPropagation()
    return
  }
  if (key === '/' && !blind && query.offsetWidth) {
    event.stopPropagation()
    event.preventDefault()
    query.focus()
    return
  }
  const id = key === 'Enter' ? (hidden() ? 'reveal' : 'repo') : shortcuts[key]
  if (!id) return
  tabbing = false
  event.preventDefault()
  event.stopPropagation()
  if (!event.repeat && !el(id).hidden) el(id).click()
},true)
let lastWheel = 0, delta = 0
dialog.addEventListener('wheel', event => {
  if (event.ctrlKey || nav.contains(event.target as Node)) return
  event.preventDefault()
  const now = performance.now()
  if (now - lastWheel < 420) return
  delta += event.deltaY * (event.deltaMode ? 30 : 1)
  if (Math.abs(delta) < 40) return
  void select(at + Math.sign(delta))
  lastWheel = now
  delta = 0
}, {passive:false})

let url = location.href, refresh = 0
function sync() {
  if (url !== location.href) {
    dialog.close()
    url = location.href
  }
  if (!host.isConnected && document.body) {
    document.body.append(host)
  }
  if (!dialog.open) el('launch').hidden = !discover(true)
}
function schedule() {
  clearTimeout(refresh)
  refresh = window.setTimeout(sync,180)
}
document.addEventListener('turbo:load',schedule)
document.addEventListener('turbo:before-cache',() => { dialog.close(); host.remove() })
new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true})
sync()
