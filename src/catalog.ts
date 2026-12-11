export const categories = [
  ['all', 'ВСЕ'], ['rings', 'КОЛЬЦА'], ['chains', 'ЦЕПИ'], ['bracelets', 'БРАСЛЕТЫ'], ['pendants', 'ПОДВЕСЫ'],
] as const

export type Category = typeof categories[number][0]

export interface Product {
  id: string
  category: Exclude<Category, 'all'>
  name: string
  weight: number
  price: number
  description: string
}

export const products: Product[] = [
  { id: 'signet', category: 'rings', name: 'SIGNET MONOLITH-01', weight: 38, price: 24000, description: 'Массивная печатка с плоской зеркальной гранью и широкими плечами.' },
  { id: 'orbit', category: 'rings', name: 'DOUBLE ORBIT-02', weight: 26, price: 19500, description: 'Два сцепленных кольца. Внутренние поверхности оттенены чернением.' },
  { id: 'hex', category: 'rings', name: 'HEXAGON RAW-03', weight: 31, price: 21000, description: 'Шестигранный перстень с фактурой ручной ковки на внешних гранях.' },
  { id: 'anchor', category: 'chains', name: 'HEAVY ANCHOR-01', weight: 140, price: 68000, description: 'Тяжёлое якорное плетение с объёмными звеньями и карабином-замком.' },
  { id: 'blade', category: 'chains', name: 'BLADE LINK-02', weight: 92, price: 49000, description: 'Плоские огранённые звенья с зеркальной полировкой.' },
  { id: 'cuff', category: 'bracelets', name: 'AXIS CUFF-01', weight: 78, price: 36000, description: 'Жёсткий незамкнутый кафф с плоскими торцами и гравировкой пробы.' },
  { id: 'lock', category: 'bracelets', name: 'CHAIN LOCK-02', weight: 64, price: 32000, description: 'Браслет из крупных звеньев. Скрытый замок продолжает рисунок плетения.' },
  { id: 'obelisk', category: 'pendants', name: 'OBELISK CORE-01', weight: 44, price: 27000, description: 'Геометрический серебряный слиток на чёрном шнуре с серебряными концевиками.' },
]

export const byId = new Map(products.map(product => [product.id, product]))
export const finishes = ['Зеркальное серебро', 'Чернение'] as const
export type Finish = typeof finishes[number]

export const options: Record<Product['category'], string[]> = {
  rings: Array.from({ length: 11 }, (_, i) => (16.5 + i * .5).toFixed(1)),
  chains: ['50 см', '55 см', '60 см'],
  bracelets: [],
  pendants: [],
}

const formatNumber = new Intl.NumberFormat('ru-RU')
export const rubles = (price: number) => formatNumber.format(price) + ' ₽'

export interface Selection { productId: string; size: string; finish: Finish }
export interface CartLine extends Selection { quantity: number }
export const lineKey = ({ productId, size, finish }: Selection) => [productId, size, finish].join('|')
export const cartKey = 'krom-cart-v1'

export function restoreCart(): CartLine[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(cartKey) ?? '[]')
    if (!Array.isArray(saved)) return []
    return saved.filter((line): line is CartLine => {
      if (!line || typeof line !== 'object') return false
      const product = byId.get(line.productId)
      if (!product || !finishes.includes(line.finish)) return false
      const sizes = options[product.category]
      return (sizes.length ? sizes.includes(line.size) : line.size === '') &&
        Number.isSafeInteger(line.quantity) && line.quantity > 0
    })
  } catch {
    return []
  }
}
