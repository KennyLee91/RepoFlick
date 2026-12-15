import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {start} from './browser.mjs'

mkdirSync('test/output',{recursive:true})
const {context,page,ui} = await start()
const $ = selector => ui.locator(selector)
const key = k => page.keyboard.press(k)
const visit = path => page.goto('https://github.com/'+path,{waitUntil:'domcontentloaded',timeout:35000})
async function launch() {
  await $('#launch').click()
  await $('#player[open]').waitFor()
}
async function checkMedia() {
  await $('#message').waitFor({state:'hidden',timeout:25000})
  return $('#kind').textContent()
}
const check = async (selector,txt) => {
  await $(selector).filter({hasText:txt}).first().waitFor()
}
async function live() {
  for (const path of ['trending','search?q=terminal&type=repositories','rothgar/awesome-tuis']) {
    await visit(path)
    await launch()
    console.log(path, await $('nav button').count(), await $('#name').textContent())
    assert.ok(await $('nav button').count() > 1)
    if (path.startsWith('rothgar')) {
      const choose = async name => {
        await $('#query').fill(name)
        await $('nav b').filter({hasText:new RegExp('^'+name+'$','i')}).first().click()
        await check('#name',new RegExp('^'+name+'$','i'))
        await page.mouse.move(1,1)
      }
      await choose('lazygit')
      assert.equal(await checkMedia(),'video')
      await page.waitForFunction(()=>document.querySelector('#repoflick-extension').shadowRoot.querySelector('video')?.currentTime > 0.5)
      await key('Space')
      assert.ok(await $('video').evaluate(v=>v.paused))
      await key('Space')
      await page.screenshot({path:'test/output/lazygit.png'})
      await choose('btop')
      console.log('btop',await checkMedia(),await $('#meta').textContent())
      await page.screenshot({path:'test/output/btop.png'})
    }
    await key('Escape')
    await $('#player').waitFor({state:'hidden'})
  }
}

async function fixtures() {
  const visited = []
  const poster = Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==','base64')
  const src = 'https://raw.githubusercontent.com/user/repo/main/'
  await page.route('**/*',async route => {
    const url = new URL(route.request().url())
    visited.push(url.href)
    const reply = body => route.fulfill({contentType:'text/html',body})
    if (url.hostname === 'raw.githubusercontent.com') {
      if (url.pathname.endsWith('broken.gif')) return route.fulfill({status:404})
      if (url.pathname.endsWith('small.png')) return route.fulfill({contentType:'image/gif',body:poster})
      return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"/>'})
    }
    if (url.pathname === '/org/awesome-apps') return reply(
      '<article class="markdown-body"><ul><li>'+
      ['/a/first','/a/first#readme','/A/FIRST','/topics/cli','/b/empty','https://other.invalid/a/x','/wrong/long/tree/foo','/c/last','/d/offline'].map(r=>'<a href="'+r+'">repo</a>').join('') +
      '</li></ul></article>')
    if (url.pathname === '/a/first') return reply(
      '<meta property="og:description" content="Amazing demo"><article class="markdown-body">'+
      '<img src="'+src+'badge.gif"><img src="https://example.invalid/demo.gif"><img src="'+src+'logo.gif">'+
      '<img src="'+src+'broken.gif"><img src="'+src+'small.png"><img src="'+src+'preview.gif"><img src="/a/first/raw/main/screenshot.png">'+
      '</article>')
    if (url.pathname === '/b/empty') return reply('<article class="markdown-body"><p>No media here</p></article>')
    if (url.pathname === '/c/last') return reply('<article class="markdown-body"><img src="'+src+'preview.png"></article>')
    if (url.pathname === '/d/offline') return route.fulfill({status:404})
    if (url.pathname === '/trending') return reply(
      '<article class="Box-row"><h2><a href="/x/limited">one</a></h2></article>'+
      '<article class="Box-row"><h2><a href="/x/another">two</a></h2></article>')
    if (url.pathname === '/x/limited') return route.fulfill({status:429,headers:{'Retry-After':'180'}})
    return reply('<p>unrelated page</p>')
  })
  await visit('org/awesome-apps')
  await launch()
  assert.equal(await $('nav button').count(),4)
  assert.equal(await checkMedia(),'gif')
  assert.equal(await $('#description').textContent(),'Amazing demo')
  assert.ok(!visited.some(url=>/example.invalid|badge|logo/.test(url)))
  await key('Space')
  await $('canvas').waitFor()
  await key('Space')
  assert.equal(await $('canvas').count(),0)
  await key('ArrowRight')
  assert.equal(await checkMedia(),'Screenshot')
  await key('ArrowRight')
  assert.equal(await checkMedia(),'gif')
  assert.equal(await $('#position').textContent(),'1 / 2')
  await key('/')
  await page.keyboard.type('missing')
  await check('#matches','No matches')
  await $('#query').fill('c/last')
  await key('Enter')
  await check('#name','last')
  await checkMedia()
  await $('nav button').first().click()
  await check('#name','first')
  const firstRow = await $('nav button').first().elementHandle()
  await key('s')
  await check('#save','Saved')
  assert.ok(await firstRow.evaluate(row=>row.isConnected && !!row.querySelector('i')))
  await $('#blind').click()
  assert.equal(await $('#query').isVisible(),false)
  assert.equal(await $('#name').textContent(),'Project 01')
  assert.equal(await $('#repo').getAttribute('href'),null)
  await key('Enter')
  assert.equal(await $('#repo').getAttribute('href'),'https://github.com/a/first')
  await $('#blind').click()
  await key('ArrowDown')
  await check('#message','No playable demo')
  await page.mouse.move(300,300)
  await page.mouse.wheel(0,200)
  await check('#name','last')
  await checkMedia()
  await key('f')
  await $('#player.wide').waitFor()
  await key('Escape')
  await $('#player[open]:not(.wide)').waitFor()
  await key('ArrowDown')
  await check('#message','Could not load')
  await key('ArrowUp')
  await key('ArrowUp')
  await key('ArrowDown')
  await check('#name','last')
  await checkMedia()
  await page.setViewportSize({width:390,height:740})
  assert.ok((await $('#screen').boundingBox()).height>200)
  await key('Escape')
  await page.reload()
  await launch()
  await $('#saved').click()
  await check('#name','first')
  await key('s')
  await check('#saved','0')
  await key('Escape')
  await visit('trending')
  await launch()
  await check('#message','GitHub rate limit reached')
  await check('#message',/1[78]\d seconds/)
  await key('ArrowDown')
  await check('#name','another')
  await check('#message','GitHub rate limit reached')
  assert.ok(!visited.some(u=>u.endsWith('/x/another')))
  await $('#blind').focus()
  await key('Tab')
  assert.equal(await $('#close').evaluate(b=>b.matches(':focus')),true)
  await key('Enter')
  await $('#player').waitFor({state:'hidden'})
  assert.equal(context.pages().length,1)
  await visit('org/plain')
  await ui.waitFor({state:'attached'})
  assert.equal(await $('#launch').isVisible(),false)
  console.log('Fixture checks passed')
}

try {
  await fixtures()
  if (process.argv.includes('--live')) {
    await page.unrouteAll()
    await page.setViewportSize({width:1440,height:900})
    await live()
  }
} catch (err) {
  console.error((await $('#player').innerText({timeout:1000}).catch(()=>''))?.slice(0,380))
  await page.screenshot({path:'test/output/failure.png'})
  throw err
} finally {
  await context.close()
}
