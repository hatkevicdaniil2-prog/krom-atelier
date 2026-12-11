import { lazy, Suspense, useEffect, useState, type PointerEvent } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Menu, Plus, ShoppingBag, X } from 'lucide-react'
import { byId, cartKey, categories, lineKey, products, restoreCart, rubles, type Category, type Selection } from './catalog'
import { Cart, cartCount, Dialog, ProductDetails, Reserve } from './commerce'
import { useMotion } from './motion'
import { Preview } from './Preview'

const World = lazy(() => import('./World'))
const links = [
  ['archive', 'АРХИВ'], ['metal', 'МЕТАЛЛ'], ['catalog', 'КАТАЛОГ'], ['drop', 'ДРОП 04'], ['faq', 'FAQ'],
]
const faq = [
  ['Что означает проба Ag 925?', 'В сплаве 92,5% серебра. Остальные 7,5% приходятся на лигатуру, которая придаёт металлу прочность. Проба указана на изделии.'],
  ['Сколько занимает ручное литьё?', 'Срок зависит от модели, финиша и загрузки мастерской. Дату готовности согласуем при подтверждении брони.'],
  ['Как осуществляется доставка?', 'Способ, стоимость и срок доставки согласуем при подтверждении брони. Отправляем изделие в жёсткой коробке.'],
  ['Какая гарантия на изделие?', 'Производственные дефекты исправляет мастерская. Условия обслуживания и ухода уточняем при подтверждении заказа.'],
  ['Можно ли подогнать размер?', 'Подгонка зависит от конструкции изделия. Сообщите свой размер при бронировании, и мастер проверит возможность подгонки.'],
]
type Overlay = { kind: 'product'; id: string } | { kind: 'cart' | 'reserve' } | null

function Header({ count, open }: { count: number; open: () => void }) {
  const [menu, setMenu] = useState(false)
  return <header className="site-header">
    <div className="rail header-inner">
      <a className="wordmark" href="#archive" onClick={() => setMenu(false)}>KROM <span>/</span> 925</a>
      <nav className={menu ? 'navigation open' : 'navigation'} id="navigation" aria-label="Разделы сайта">
        {links.map(([id, label]) => <a key={id} href={'#' + id} onClick={() => setMenu(false)}>{label}</a>)}
      </nav>
      <button className="outline header-cart" onClick={() => { setMenu(false); open() }}>
        КОРЗИНА <span className="mono">[{count}]</span>
      </button>
      <button className="icon-btn mobile-menu" onClick={() => setMenu(!menu)} aria-label={menu ? 'Закрыть меню' : 'Открыть меню'} aria-controls="navigation" aria-expanded={menu}>{menu ? <X size={22} /> : <Menu size={22} />}</button>
    </div>
  </header>
}

function Magnet({ open }: { open: () => void }) {
  function move(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect()
    event.currentTarget.style.setProperty('--mag-x', ((event.clientX - left - width / 2) * .14) + 'px')
    event.currentTarget.style.setProperty('--mag-y', ((event.clientY - top - height / 2) * .25) + 'px')
  }
  return <button className="solid magnetic" onClick={open} onPointerMove={move}
    onPointerLeave={event => { event.currentTarget.style.removeProperty('--mag-x'); event.currentTarget.style.removeProperty('--mag-y') }}>
    ЗАБРОНИРОВАТЬ ИЗДЕЛИЕ <ArrowUpRight size={20} />
  </button>
}

function Catalog({ inspect }: { inspect: (id: string) => void }) {
  const [category, setCategory] = useState<Category>('all')
  const visible = category === 'all' ? products : products.filter(item => item.category === category)
  return <section className="catalog section rail" id="catalog">
    <p className="eyebrow ruled mono">02 / КАТАЛОГ ИЗДЕЛИЙ</p>
    <div className="catalog-title">
      <h2 className="display">ОБЪЕКТЫ /<br />ИЗ СЕРЕБРА</h2>
      <span className="catalog-count mono" aria-live="polite">{String(visible.length).padStart(2, '0')} / {String(products.length).padStart(2, '0')}</span>
    </div>
    <div className="filters mono" role="group" aria-label="Категории изделий">
      {categories.map(([id, label]) => <button key={id} aria-pressed={category === id} onClick={() => setCategory(id)}>{label}</button>)}
    </div>
    <div className="product-grid">
      {visible.map(item => <article className="product-card" key={item.id}>
        <div className="product-media">
          <Preview id={item.id} onActivate={() => inspect(item.id)} />
          <span className="product-open" aria-hidden="true"><ArrowUpRight size={17} /></span>
        </div>
        <button className="product-caption" onClick={() => inspect(item.id)} aria-label={item.name}>
          <h3>{item.name}</h3>
          <div className="mono"><span>AG 925 / {item.weight} Г</span><span>{rubles(item.price)}</span></div>
        </button>
      </article>)}
    </div>
  </section>
}

function Atelier() {
  useMotion()
  const [cart, setCart] = useState(restoreCart)
  const [overlay, setOverlay] = useState<Overlay>(null)
  const count = cartCount(cart)
  const close = () => setOverlay(null)
  const reserve = () => setOverlay({ kind: 'reserve' })
  const openCart = () => setOverlay({ kind: 'cart' })

  useEffect(() => {
    try { localStorage.setItem(cartKey, JSON.stringify(cart)) } catch { /* Cart remains available in memory. */ }
  }, [cart])

  function add(selection: Selection) {
    const key = lineKey(selection)
    setCart(current => current.some(line => lineKey(line) === key)
      ? current.map(line => lineKey(line) === key ? { ...line, quantity: line.quantity + 1 } : line)
      : [...current, { ...selection, quantity: 1 }])
    openCart()
  }

  function change(key: string, delta: number) {
    setCart(current => current.flatMap(line => {
      if (lineKey(line) !== key) return [line]
      return line.quantity + delta > 0 ? [{ ...line, quantity: line.quantity + delta }] : []
    }))
  }

  return <>
    <a className="skip" href="#archive">К содержанию</a>
    <Suspense fallback={null}><World /></Suspense>
    <Header count={count} open={openCart} />
    <main>
      <section id="archive" className="hero rail">
        <div className="hero-content">
          <h1 className="display tracking-tighter">ТЯЖЕЛОЕ<br />СЕРЕБРО <span className="slash">/</span><br />АРХИТЕКТУРА<br />ФОРМЫ</h1>
          <p className="hero-copy mono">Ручное литье. Стерлинговое серебро 925 пробы. Лимитированные серии без повторов.</p>
          <a className="solid" href="#catalog">КАТАЛОГ <ArrowRight size={21} /></a>
        </div>
        <div className="hero-bottom">
          <a className="down mono" href="#metal">ПРОКРУТИТЬ <ArrowDown size={18} /></a>
          <span className="hero-mark mono" aria-hidden="true">KROM / ATELIER<br />AG 925</span>
        </div>
      </section>
      <section id="metal" className="section metal rail">
        <div>
          <p className="eyebrow ruled mono">01 / СПЛАВ AG 925</p>
          <h2 className="display">МЕТАЛЛ /<br />С ХАРАКТЕРОМ</h2>
          <p className="section-copy mono">Сплав серебра, рассчитанный на вес, прочность и точную геометрию формы.</p>
        </div>
        <div className="alloy-grid">
          {[
            ['СЕРЕБРО / 925', '92,5% чистого серебра. Лигатура придаёт металлу прочность и помогает сохранять форму.'],
            ['ПОЛИРОВКА', 'Каждую грань доводим вручную до зеркального блеска.'],
            ['ЧЕРНЕНИЕ', 'Оксидируем углубления, чтобы подчеркнуть рельеф и оставить выступы светлыми.'],
          ].map(([label, info]) => <article key={label} className="alloy-panel backdrop-blur-md border-white/10">
            <h3>{label}</h3><p className="mono">{info}</p>
          </article>)}
        </div>
      </section>
      <Catalog inspect={id => setOverlay({ kind: 'product', id })} />
      <section className="drop section rail" id="drop">
        <h2 className="display">ДРОП 04</h2>
        <p className="eyebrow ruled mono">ДОСТУП ПО ЗАПРОСУ</p>
        <Magnet open={reserve} />
      </section>
      <section className="faq section rail" id="faq">
        <p className="eyebrow ruled mono">03 / FAQ — ПРОТОКОЛ ЗАКАЗА</p>
        <div className="faq-columns">
          <div className="faq-title"><h2 className="display">ПРОТОКОЛ /<br />ЗАКАЗА</h2><Preview id="hex" /></div>
          <div className="faq-list">
            {faq.map(([question, answer], i) => <details key={question} name="order-protocol">
              <summary><span className="mono">{String(i + 1).padStart(2, '0')}</span><strong>{question}</strong><Plus size={21} /></summary>
              <p>{answer}</p>
            </details>)}
          </div>
        </div>
      </section>
    </main>
    <footer className="rail footer">
      <a className="wordmark" href="#archive">KROM / ATELIER</a>
      <a className="mono down" href="#archive">НАВЕРХ <ArrowUpRight size={16} /></a>
    </footer>
    <div className="mobile-bar">
      <button className="solid" onClick={reserve}>ЗАБРОНИРОВАТЬ <ArrowUpRight size={17} /></button>
      <button className="outline" aria-label={'Корзина, изделий: ' + count} onClick={openCart}><ShoppingBag size={17} /> <span className="mono">{count}</span></button>
    </div>
    {overlay?.kind === 'product' && <Dialog kind="product-dialog" close={close} label="Детали изделия"><ProductDetails product={byId.get(overlay.id)!} add={add} /></Dialog>}
    {overlay?.kind === 'cart' && <Dialog kind="cart-dialog" close={close} label="Корзина"><Cart cart={cart} change={change} close={close} reserve={reserve} /></Dialog>}
    {overlay?.kind === 'reserve' && <Dialog kind="reserve-dialog" close={close} label="Бронирование"><Reserve cart={cart} /></Dialog>}
  </>
}

function Missing() {
  useEffect(() => { document.title = '404 / Архив не найден — KROM' }, [])
  return <main className="missing rail">
    <a className="wordmark" href={import.meta.env.BASE_URL}>KROM / 925</a>
    <div>
      <p className="mono eyebrow ruled">KROM / ATELIER</p>
      <h1 className="display">404 / АРХИВ<br />НЕ НАЙДЕН</h1>
      <a className="solid" href={import.meta.env.BASE_URL}><ArrowLeft size={17} /> НА ГЛАВНУЮ</a>
    </div>
  </main>
}

export default function App() {
  return window.location.pathname === import.meta.env.BASE_URL ? <Atelier /> : <Missing />
}
