import { byId, finishes, options, rubles } from '../../src/catalog'

interface Env {
  TELEGRAM_BOT_TOKEN?: string
  TELEGRAM_CHAT_ID?: string
}

const maxBodyBytes = 12 * 1024

function reply(status: number, error?: string, headers?: Record<string, string>) {
  return Response.json(error ? { ok: false, error } : { ok: true }, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  })
}

async function parseBody(request: Request): Promise<unknown> {
  if (!request.body) return null
  const reader = request.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0
  let text = ''

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) return JSON.parse(text + decoder.decode())
      bytes += value.byteLength
      if (bytes > maxBodyBytes) {
        await reader.cancel().catch(() => undefined)
        throw new RangeError('Body exceeds the request limit')
      }
      text += decoder.decode(value, { stream: true })
    }
  } finally {
    reader.releaseLock()
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function singleLine(value: unknown, limit: number) {
  if (typeof value !== 'string' || value.length > limit) return ''
  return value.trim().replace(/\s+/gu, ' ')
}

function orderText(value: unknown) {
  if (!record(value) || !Array.isArray(value.items) || value.items.length < 1 || value.items.length > 20) return null
  const name = singleLine(value.name, 100)
  const contact = singleLine(value.contact, 150)
  if (!name || !contact) return null

  const lines: string[] = []
  let total = 0
  for (const item of value.items) {
    if (!record(item)) return null
    const { productId, size, finish, quantity } = item
    const product = typeof productId === 'string' ? byId.get(productId) : undefined
    if (!product || typeof size !== 'string' || !finishes.some(option => option === finish) ||
      typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) return null

    const sizes = options[product.category]
    if (sizes.length ? !sizes.includes(size) : size !== '') return null
    const price = product.price * quantity
    total += price
    lines.push([product.name, size, finish, `× ${quantity}`, rubles(price)].filter(Boolean).join(' / '))
  }

  return ['KROM / ATELIER — НОВАЯ ЗАЯВКА', `Имя: ${name}`, `Контакт: ${contact}`,
    '', ...lines, '', `Итого: ${rubles(total)}`].join('\n')
}

export async function onRequest({ request, env }: { request: Request; env: Env }) {
  if (request.method !== 'POST') return reply(405, 'method_not_allowed', { Allow: 'POST' })
  const origin = request.headers.get('Origin')
  if (origin && origin !== new URL(request.url).origin) return reply(403, 'invalid_origin')
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return reply(415, 'expected_json')
  }
  if (Number(request.headers.get('Content-Length')) > maxBodyBytes) return reply(413, 'request_too_large')

  let body: unknown
  try {
    body = await parseBody(request)
  } catch (error) {
    return error instanceof RangeError ? reply(413, 'request_too_large') : reply(400, 'invalid_json')
  }
  const text = orderText(body)
  if (!text) return reply(400, 'invalid_order')

  const token = env.TELEGRAM_BOT_TOKEN?.trim()
  const chatId = env.TELEGRAM_CHAT_ID?.trim()
  if (!token || !/^\d+:[A-Za-z0-9_-]+$/.test(token) || !chatId) return reply(503, 'orders_unavailable')

  try {
    const result = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, link_preview_options: { is_disabled: true } }),
      signal: AbortSignal.timeout(8000),
    })
    if (result.ok && (await result.json() as { ok?: boolean }).ok === true) return reply(200)
  } catch {
    // Keep bot credentials and upstream errors out of the public response.
  }
  return reply(502, 'delivery_failed')
}
