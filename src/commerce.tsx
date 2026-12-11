import { useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowDownToLine, ArrowUpRight, Minus, Plus, X } from 'lucide-react'
import { byId, finishes, lineKey, options, products, rubles, type CartLine, type Finish, type Product, type Selection } from './catalog'
import { Preview } from './Preview'

export function Dialog({ kind, close, label, children }: { kind: string; close: () => void; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const previouslyFocused = document.activeElement
    node.showModal()
    document.documentElement.classList.add('dialog-open')
    return () => {
      node.close()
      document.documentElement.classList.remove('dialog-open')
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) previouslyFocused.focus({ preventScroll: true })
      else document.querySelector<HTMLButtonElement>('.header-cart')?.focus({ preventScroll: true })
    }
  }, [])

  return <dialog ref={ref} className={'dialog ' + kind} aria-label={label} data-lenis-prevent
    onCancel={event => { event.preventDefault(); close() }}
    onClick={event => { if (event.target === event.currentTarget) close() }}>
    <div className="dialog-content">
      <button type="button" className="icon-btn dialog-close" onClick={close} aria-label="Закрыть" autoFocus><X size={21} /></button>
      {children}
    </div>
  </dialog>
}

export function ProductDetails({ product, add }: { product: Product; add: (selection: Selection) => void }) {
  const sizes: string[] = options[product.category]
  const [size, setSize] = useState(sizes[0] ?? '')
  const [finish, setFinish] = useState<Finish>(finishes[0])
  const [family, ...code] = product.name.split(' ')

  return <div className="product-detail">
    <Preview id={product.id} finish={finish} detail />
    <div className="product-info">
      <p className="mono eyebrow">AG 925 / {product.weight} Г</p>
      <h2>{family} <span className="whitespace-nowrap">{code.join(' ')}</span></h2>
      <p className="muted">{product.description}</p>
      {sizes.length > 0 && <fieldset className="variant">
        <legend>{product.category === 'rings' ? 'Размер кольца' : 'Длина цепи'}</legend>
        {sizes.map(value => <label key={value}><input type="radio" name="size" value={value} checked={size === value} onChange={() => setSize(value)} /><span>{value}</span></label>)}
      </fieldset>}
      <fieldset className="variant">
        <legend>Финиш</legend>
        {finishes.map(value => <label key={value}><input type="radio" name="finish" value={value} checked={finish === value} onChange={() => setFinish(value)} /><span>{value}</span></label>)}
      </fieldset>
      <button className="solid full" onClick={() => add({ productId: product.id, size, finish })}>В КОРЗИНУ <span className="mono">{rubles(product.price)}</span></button>
    </div>
  </div>
}

export const cartTotal = (cart: CartLine[]) => cart.reduce((total, line) => total + (byId.get(line.productId)?.price ?? 0) * line.quantity, 0)
export const cartCount = (cart: CartLine[]) => cart.reduce((total, line) => total + line.quantity, 0)

export function Cart({ cart, change, reserve, close }: { cart: CartLine[]; change: (key: string, delta: number) => void; reserve: () => void; close: () => void }) {
  return <div className="cart-inner">
    <h2>КОРЗИНА <sup className="mono">{cartCount(cart)}</sup></h2>
    {cart.length === 0 ? <div className="cart-empty">
      <p>Корзина пуста.</p>
      <a href="#catalog" className="solid" onClick={close}>В КАТАЛОГ <ArrowUpRight size={17} /></a>
    </div> : <>
      <div className="cart-lines">
        {cart.map(line => {
          const key = lineKey(line)
          const product = byId.get(line.productId)!
          return <article className="cart-line" key={key}>
            <div className="line-top"><strong>{product.name}</strong><span className="mono">{rubles(product.price * line.quantity)}</span></div>
            <p className="muted">{[line.size, line.finish].filter(Boolean).join(' / ')}</p>
            <div className="quantity">
              <button className="icon-btn" onClick={() => change(key, -1)} aria-label={'Уменьшить количество ' + product.name}><Minus size={16} /></button>
              <span className="mono">{line.quantity}</span>
              <button className="icon-btn" onClick={() => change(key, 1)} aria-label={'Увеличить количество ' + product.name}><Plus size={16} /></button>
            </div>
          </article>
        })}
      </div>
      <div className="cart-bottom">
        <div className="line-top mono"><span>ИТОГО</span><strong>{rubles(cartTotal(cart))}</strong></div>
        <button className="solid full" onClick={reserve}>ЗАБРОНИРОВАТЬ <ArrowUpRight size={17} /></button>
      </div>
    </>}
  </div>
}

interface RequestSummary { name: string; contact: string; items: CartLine[] }
const cloudflareEndpoint = '/api/order'
const endpoint = import.meta.env.VITE_RESERVATION_ENDPOINT?.trim() || (import.meta.env.PROD ? cloudflareEndpoint : '')

export function Reserve({ cart }: { cart: CartLine[] }) {
  const [summary, setSummary] = useState<RequestSummary | null>(null)
  const [status, setStatus] = useState<'idle' | 'pending' | 'failed'>('idle')
  const [selected, setSelected] = useState('')
  const product = byId.get(selected)
  const variants = product ? options[product.category] : []

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const request = {
      name: String(form.get('name') ?? '').trim(),
      contact: String(form.get('contact') ?? '').trim(),
      items: cart.length ? cart : product ? [{
        productId: product.id,
        size: String(form.get('size') ?? ''),
        finish: form.get('finish') === finishes[1] ? finishes[1] : finishes[0],
        quantity: 1,
      }] : [],
    }
    if (!request.name || !request.contact || !request.items.length) { setStatus('failed'); return }
    if (!endpoint) { setSummary(request); return }
    setStatus('pending')
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request),
        signal: AbortSignal.timeout(15000),
      })
      if (!response.ok) throw new Error('Reservation request failed')
      if (endpoint === cloudflareEndpoint && (await response.json()).ok !== true) throw new Error('Order was not delivered')
      setSummary(request)
      setStatus('idle')
    } catch { setStatus('failed') }
  }

  function download() {
    if (!summary) return
    const lines = summary.items.map(item => [
      byId.get(item.productId)?.name, item.size, item.finish, '× ' + item.quantity,
    ].filter(Boolean).join(' / '))
    const text = ['KROM / ATELIER — ЗАПРОС НА БРОНИРОВАНИЕ', summary.name, summary.contact, '', ...lines].join('\n')
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'krom-reservation.txt'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <div className="reservation">
    <p className="eyebrow mono">ДРОП 04 / БРОНИРОВАНИЕ</p>
    <h2>ЗАПРОС В АТЕЛЬЕ</h2>
    {summary ? <div role="status" className="reservation-status">
      <p>{endpoint ? 'Запрос отправлен. Ателье свяжется с вами по указанному контакту.' : 'Запрос подготовлен. Скачайте его, чтобы передать в ателье.'}</p>
      {!endpoint && <button className="solid full" onClick={download}>СКАЧАТЬ ЗАПРОС <ArrowDownToLine size={17} /></button>}
    </div> : <form onSubmit={submit}>
      {cart.length ? <p className="muted">Изделий в запросе: {cartCount(cart)} · {rubles(cartTotal(cart))}</p> : <>
        <div className="reserve-field">
          <label htmlFor="reserve-product">Изделие</label>
          <select id="reserve-product" name="product" required value={selected} onChange={event => setSelected(event.target.value)}>
            <option value="" disabled>Выберите из каталога</option>
            {products.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select>
        </div>
        {product && <div className="reserve-variants" key={product.id}>
          {variants.length > 0 && <div className="reserve-field">
            <label htmlFor="reserve-size">{product.category === 'rings' ? 'Размер кольца' : 'Длина цепи'}</label>
            <select id="reserve-size" name="size" required defaultValue="">
              <option value="" disabled>Выберите</option>
              {variants.map(value => <option key={value}>{value}</option>)}
            </select>
          </div>}
          <div className="reserve-field">
            <label htmlFor="reserve-finish">Финиш</label>
            <select id="reserve-finish" name="finish">{finishes.map(value => <option key={value}>{value}</option>)}</select>
          </div>
        </div>}
      </>}
      <label>Имя<input name="name" autoComplete="name" required maxLength={100} /></label>
      <label>Email или Telegram<input name="contact" autoComplete="off" required maxLength={150} /></label>
      {status === 'failed' && <p role="alert">Не удалось отправить заявку. Проверьте поля или попробуйте ещё раз чуть позже.</p>}
      <button className="solid full" disabled={status === 'pending'}>{status === 'pending' ? 'ОТПРАВЛЯЕМ…' : endpoint ? 'ОТПРАВИТЬ ЗАПРОС' : 'ПОДГОТОВИТЬ ЗАПРОС'} <ArrowUpRight size={17} /></button>
    </form>}
  </div>
}
