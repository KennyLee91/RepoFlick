import {chromium} from 'playwright-core'
import {resolve} from 'node:path'

export async function start() {
  const extension = resolve('dist')
  const context = await chromium.launchPersistentContext('', {
    channel: process.env.BROWSER_CHANNEL || (process.platform === 'win32' ? 'msedge' : 'chromium'),
    headless:true,
    args:['--disable-extensions-except='+extension, '--load-extension='+extension],
    viewport: {width:1440,height:900},
    locale:'en-US'
  })
  const page = context.pages()[0] || await context.newPage()
  page.on('pageerror', err => console.log('Page error',err.message))
  page.on('console', msg => {
    if (msg.location().url.startsWith('chrome-extension://')) console.log(msg.type(),msg.text())
  })
  page.setDefaultTimeout(13000)
  return {context,page,ui:page.locator('#repoflick-extension')}
}
