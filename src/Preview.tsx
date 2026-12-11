import { useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { Rotate3D } from 'lucide-react'
import { byId, type Finish } from './catalog'
import { motion } from './motion'

export interface PreviewSurface {
  canvas: HTMLCanvasElement
  id: string
  finish: Finish
  hovering: boolean
  manual: boolean
  yaw: number
  pitch: number
  lastYaw: number
  lastPitch: number
}

interface Gesture {
  pointerId: number
  x: number
  y: number
  yaw: number
  pitch: number
  moved: boolean
}

export const previewSurfaces = new Set<PreviewSurface>()
const defaultFinish: Finish = 'Зеркальное серебро'
const tau = Math.PI * 2

export function Preview({ id, finish = defaultFinish, onActivate, detail = false }: {
  id: string
  finish?: Finish
  onActivate?: () => void
  detail?: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const surface = useRef<PreviewSurface>(null)
  const gesture = useRef<Gesture>(null)
  const ignoreClick = useRef(false)

  useLayoutEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const item = {
      canvas, id, finish: defaultFinish, hovering: false, manual: false,
      yaw: 0, pitch: 0, lastYaw: NaN, lastPitch: NaN,
    }
    surface.current = item
    previewSurfaces.add(item)
    motion.redraw()
    return () => { previewSurfaces.delete(item); surface.current = null }
  }, [id])

  useLayoutEffect(() => {
    if (!surface.current) return
    surface.current.finish = finish
    surface.current.lastYaw = NaN
    motion.redraw()
  }, [finish, id])

  function hover(hovering: boolean) {
    if (!surface.current) return
    surface.current.hovering = hovering
    motion.redraw()
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || !surface.current) return
    const { pitch, yaw } = surface.current
    ignoreClick.current = false
    gesture.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, pitch, yaw, moved: false }
    hover(false)
  }

  function drag(event: PointerEvent<HTMLDivElement>) {
    const active = gesture.current
    const model = surface.current
    if (!active || active.pointerId !== event.pointerId || model?.canvas.dataset.ready !== 'true') return
    const dx = event.clientX - active.x
    const dy = event.clientY - active.y
    if (!active.moved && Math.hypot(dx, dy) < 6) return
    if (!active.moved) event.currentTarget.setPointerCapture(event.pointerId)
    active.moved = true
    ignoreClick.current = true
    model.manual = true
    const sensitivity = tau / Math.max(220, event.currentTarget.clientWidth * 1.5)
    model.yaw = (active.yaw + dx * sensitivity) % tau
    model.pitch = (active.pitch + dy * sensitivity) % tau
    event.currentTarget.dataset.dragging = 'true'
    motion.redraw()
  }

  function end(event: PointerEvent<HTMLDivElement>) {
    if (gesture.current?.pointerId !== event.pointerId) return
    const moved = gesture.current.moved
    gesture.current = null
    delete event.currentTarget.dataset.dragging
    if (!moved && event.type === 'pointerup' && event.pointerType === 'mouse') hover(true)
  }

  function keyboard(event: KeyboardEvent<HTMLDivElement>) {
    const model = surface.current
    if (model?.canvas.dataset.ready !== 'true') return
    const step = Math.PI / 12
    switch (event.key) {
      case 'ArrowLeft': model.yaw = (model.yaw - step) % tau; break
      case 'ArrowRight': model.yaw = (model.yaw + step) % tau; break
      case 'ArrowUp': model.pitch = (model.pitch - step) % tau; break
      case 'ArrowDown': model.pitch = (model.pitch + step) % tau; break
      case 'Home': model.yaw = 0; model.pitch = 0; break
      default: return
    }
    event.preventDefault()
    model.manual = true
    motion.redraw()
  }

  return <div className="preview" tabIndex={0} role="group"
    aria-label={'Вращение 3D-модели ' + (byId.get(id)?.name ?? id)}
    aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Home"
    onPointerEnter={event => { if (event.pointerType === 'mouse') hover(true) }}
    onPointerLeave={event => { hover(false); if (gesture.current && !gesture.current.moved) end(event) }}
    onPointerDown={start} onPointerMove={drag} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
    onKeyDown={keyboard}
    onClick={() => { if (!ignoreClick.current) onActivate?.(); ignoreClick.current = false }}>
    <img src={import.meta.env.BASE_URL + 'models/' + id + '.webp'} alt="" loading="lazy" decoding="async" draggable={false} />
    <canvas ref={ref} aria-hidden="true" />
    {detail && <span className="preview-hint mono"><Rotate3D size={15} aria-hidden="true" /> ПЕРЕТАЩИТЕ ДЛЯ ВРАЩЕНИЯ</span>}
  </div>
}
