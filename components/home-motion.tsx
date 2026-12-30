'use client'

import { useEffect, useRef } from 'react'
import gsap from 'gsap'

export function HomeMotion({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = gsap.context(() => {
      gsap.set('.datum-line', { scaleY: 0, transformOrigin: 'top center' })
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
      tl.to('.datum-line', { scaleY: 1, duration: 1.1 }, 0)
      tl.from('[data-reveal]', { y: 14, opacity: 0, duration: 0.7, stagger: 0.07 }, 0.04)
    }, ref)
    return () => ctx.revert()
  }, [])

  return (
    <div ref={ref} className="home">
      <div className="datum-line" aria-hidden />
      {children}
    </div>
  )
}
