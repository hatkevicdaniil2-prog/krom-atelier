import { useLayoutEffect } from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

export const motion = { scroll: 0, story: 0, drop: 0, faq: 0, x: 0, y: 0, reduced: false, redraw() {} }

export function useMotion() {
  useLayoutEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    let lenis: Lenis | undefined
    const onScroll = () => { motion.scroll = window.scrollY; motion.redraw() }
    const tick = (time: number) => lenis?.raf(time * 1000)
    const updatePreference = () => {
      motion.reduced = preference.matches
      motion.redraw()
      lenis?.destroy()
      lenis = undefined
      if (!motion.reduced) {
        lenis = new Lenis({ anchors: true, stopInertiaOnNavigate: true })
        lenis.on('scroll', ({ animatedScroll }) => {
          motion.scroll = animatedScroll
          ScrollTrigger.update()
          motion.redraw()
        })
      }
    }

    updatePreference()
    gsap.ticker.add(tick)
    window.addEventListener('scroll', onScroll, { passive: true })
    preference.addEventListener('change', updatePreference)
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      motion.x = (event.clientX / innerWidth) * 2 - 1
      motion.y = (event.clientY / innerHeight) * 2 - 1
      motion.redraw()
    }
    const resetPointer = () => { motion.x = 0; motion.y = 0; motion.redraw() }
    window.addEventListener('pointermove', onPointer, { passive: true })
    document.documentElement.addEventListener('pointerleave', resetPointer)

    const ctx = gsap.context(() => {
      gsap.to(motion, {
        story: 1, ease: 'none', onUpdate: () => motion.redraw(),
        scrollTrigger: { trigger: '#metal', start: 'top 90%', end: 'bottom 28%', scrub: true },
      })
      gsap.to(motion, {
        drop: 1, ease: 'none', onUpdate: () => motion.redraw(),
        scrollTrigger: { trigger: '#drop', start: 'top 90%', end: 'top top', scrub: true },
      })
      gsap.to(motion, {
        faq: 1, ease: 'none', onUpdate: () => motion.redraw(),
        scrollTrigger: { trigger: '#faq', start: 'top 88%', end: 'top top', scrub: true },
      })
    })
    document.fonts.ready.then(() => ScrollTrigger.refresh())

    return () => {
      ctx.revert()
      gsap.ticker.remove(tick)
      lenis?.destroy()
      window.removeEventListener('scroll', onScroll)
      preference.removeEventListener('change', updatePreference)
      window.removeEventListener('pointermove', onPointer)
      document.documentElement.removeEventListener('pointerleave', resetPointer)
    }
  }, [])
}
