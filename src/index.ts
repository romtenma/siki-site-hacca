// Siki site plugin for 薄荷飴 (ame.hacca.jp): the threads a 5ch BE user started.
//
// A board is one BE base number; its thread list is the site's text log, and each row
// links to the thread on 5ch, which Siki opens with its 5ch support. The plugin has no
// threads of its own. Posting is not supported.
//
//   http(s)://ame.hacca.jp/sasss/log-be2.cgi?i=<BE base number> → board

// Only types come from the SDK, so the bundle holds this file's code alone.
import type { BoardInfo, BoardRef, SiteContext, SitePlugin, SiteRef, ThreadPage, ThreadRow } from '@romtenma/siki-site-plugin-sdk'

const HOST = 'ame.hacca.jp'
const ORIGIN = `https://${HOST}`
const LOG_PATH = '/sasss/log-be2.cgi'
/** The BE profile shows the user's name; update this when 5ch moves to a new domain. */
const BE_ORIGIN = 'https://be.5ch.io'

export const boardUrl = (be: string) => `${ORIGIN}${LOG_PATH}?i=${be}`

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©' }

/** Decodes the character references the log uses in titles. */
export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, ref: string) => {
    if (ref[0] !== '#') return NAMED[ref.toLowerCase()] ?? all
    const code = ref[1] === 'x' || ref[1] === 'X' ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10)
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all
  })
}

const THREAD_URL = /^https?:\/\/([\w.-]+)\/test\/read\.cgi\/(\w+)\/(\d+)\/?$/

/**
 * Reads the text log: one thread per line, tab-separated as
 * BE profile URL, board, date, title, thread URL. A title may itself hold a tab.
 */
export function parseLog(text: string): ThreadRow[] {
  const rows: ThreadRow[] = []
  for (const line of text.split(/\r?\n/)) {
    const fields = line.split('\t')
    if (fields.length < 5) continue
    const m = fields[fields.length - 1].trim().match(THREAD_URL)
    if (!m) continue
    const [, server, board, threadkey] = m
    const title = decodeEntities(fields.slice(3, -1).join(' ')).replace(/\s*\[\d+\]\s*$/, '').trim()
    if (!title) continue
    rows.push({
      threadkey,
      // The board stays in the title as before: the board name column is hidden by default.
      title: `${title} @${board}`,
      resCount: 0,
      createdAt: Number(threadkey) * 1000,
      url: `https://${server}/test/read.cgi/${board}/${threadkey}/`,
      boardName: board,
    })
  }
  return rows
}

/** Board title: the BE user's name, unless it is the default name. */
export function beTitle(be: string, name: string | undefined): string {
  return name && name !== '名無しさん' ? `${name}/be:${be}` : `be:${be}`
}

const plugin: SitePlugin = {
  resolveUrl(url: URL): SiteRef | null {
    if (url.hostname !== HOST || url.pathname !== LOG_PATH) return null
    const be = url.searchParams.get('i')
    return be && /^\d{1,32}$/.test(be) ? { type: 'board', host: HOST, board: be } : null
  },

  buildUrl(ref: SiteRef): string {
    return boardUrl(ref.board)
  },

  async getBoardInfo(ref: BoardRef, ctx: SiteContext): Promise<BoardInfo> {
    let name: string | undefined
    try {
      const res = await ctx.fetch(`${BE_ORIGIN}/user/${ref.board}`)
      const m = res.status === 200 ? res.text.match(/<span id="eName">([\s\S]*?)<\/span>/) : null
      if (m) name = decodeEntities(m[1].replace(/<[^>]*>/g, '')).trim() || undefined
    } catch (e) {
      ctx.log.warn(`BE profile ${ref.board} could not be read`, e)
    }
    return { title: beTitle(ref.board, name) }
  },

  async getThreadList(ref: BoardRef, ctx: SiteContext): Promise<ThreadRow[]> {
    const url = `${boardUrl(ref.board)}&mode=text`
    const res = await ctx.fetch(url, { encoding: 'cp932' })
    if (res.status === 404 || res.text.trim() === 'Not found') throw ctx.errors.notFound(`no log for BE ${ref.board}`)
    if (res.status !== 200) throw new Error(`HTTP ${res.status} for ${url}`)
    return parseLog(res.text)
  },

  async getThread(_ref, _opts, ctx: SiteContext): Promise<ThreadPage> {
    // resolveUrl never returns a thread: every row links to 5ch.
    throw ctx.errors.notFound('薄荷飴 has no threads of its own; open them from the list')
  },
}

export default plugin
