import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

import { createTestContext, readManifest, runResolveUrl, runThreadList } from '@romtenma/siki-site-plugin-sdk/testing'
import plugin from '../src/index'

// The fixtures are small hand-written files in the shape the sites serve: the text log of
// ame.hacca.jp (tab-separated, Shift_JIS on the site) and a 5ch BE profile page.
const fixture = (name: string) => readFileSync(join(__dirname, 'fixtures', name), 'utf8')
const { manifest } = readManifest(join(__dirname, '..'))
const domains = manifest?.domains ?? []

const BE = '123456789'
const BOARD = `https://ame.hacca.jp/sasss/log-be2.cgi?i=${BE}`
const LOG = `${BOARD}&mode=text`
const PROFILE = `https://be.5ch.io/user/${BE}`
const board = { type: 'board', host: 'ame.hacca.jp', board: BE } as const

test('package.json is a valid manifest', () => {
  assert.deepEqual(readManifest(join(__dirname, '..')).errors, [])
  assert.deepEqual(domains, ['ame.hacca.jp'])
})

test('log URLs resolve to a board without a request', async () => {
  const c = createTestContext()
  const resolve = async (url: string) => {
    const { ref, error } = await runResolveUrl(plugin, url, c, domains)
    assert.equal(error, undefined, url)
    return ref
  }
  assert.deepEqual(await resolve(BOARD), board)
  assert.deepEqual(await resolve(`http://ame.hacca.jp/sasss/log-be2.cgi?i=${BE}`), board)
  assert.deepEqual(await resolve(`${BOARD}&mode=text`), board)
  assert.equal(await resolve('http://ame.hacca.jp/'), null)
  assert.equal(await resolve('http://ame.hacca.jp/sasss/log-be2.cgi'), null)
  assert.equal(await resolve('http://ame.hacca.jp/sasss/log-be2.cgi?i=abc'), null)
  assert.equal(await resolve('http://ame.hacca.jp/sasss/other.cgi?i=1'), null)
  assert.equal(await resolve(`https://example.com/sasss/log-be2.cgi?i=${BE}`), null)
  assert.deepEqual(c.requests, [])
})

test('buildUrl gives the log page', () => {
  assert.equal(plugin.buildUrl(board), BOARD)
})

test('the thread list links each row to its thread on 5ch', async () => {
  const c = createTestContext({ routes: { [LOG]: fixture('log.txt') } })
  const { rows, text, warnings } = await runThreadList(plugin, board, c)
  assert.deepEqual(warnings, [])
  assert.deepEqual(c.requests.map(r => [r.url, r.init.encoding]), [[LOG, 'cp932']])
  assert.deepEqual(rows, [
    {
      threadkey: '1797056058', title: '【悲報】テスト & "引用" 😭 @poverty', resCount: 0, createdAt: 1797056058000,
      url: 'https://greta.5ch.io/test/read.cgi/poverty/1797056058/', boardName: 'poverty',
    },
    {
      threadkey: '1577335355', title: '途中にタブがある @poverty', resCount: 0, createdAt: 1577335355000,
      url: 'https://leia.5ch.net/test/read.cgi/poverty/1577335355/', boardName: 'poverty',
    },
    {
      threadkey: '1796941767', title: '<速報> 別の板 @news', resCount: 0, createdAt: 1796941767000,
      url: 'https://asahi.5ch.io/test/read.cgi/news/1796941767/', boardName: 'news',
    },
  ])
  assert.equal(text.split('\n')[2], '1796941767<>&lt;速報&gt; 別の板 @news (0)<>1796941767000<><><>https://asahi.5ch.io/test/read.cgi/news/1796941767/<><>news')
})

test('an unknown BE number is not found', async () => {
  const c = createTestContext({ routes: { [LOG]: 'Not found\n' } })
  await assert.rejects(plugin.getThreadList(board, c), (e: any) => e.code === 'not_found')
})

test('board info names the BE user unless the name is the default one', async () => {
  const info = (route: string | undefined) => plugin.getBoardInfo!(board, createTestContext({ routes: route ? { [PROFILE]: route } : {} }))
  assert.deepEqual(await info(fixture('profile.html')), { title: `テスト&ユーザー/be:${BE}` })
  assert.deepEqual(await info(fixture('profile-noname.html')), { title: `be:${BE}` })
  assert.deepEqual(await info(undefined), { title: `be:${BE}` })
})

test('there are no threads of its own', async () => {
  const thread = { type: 'thread', host: 'ame.hacca.jp', board: BE, threadkey: '1' } as const
  await assert.rejects(plugin.getThread(thread, { knownCount: 0, retry: false }, createTestContext()), (e: any) => e.code === 'not_found')
})
