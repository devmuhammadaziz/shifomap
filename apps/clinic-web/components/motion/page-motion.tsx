'use client'

import {
  Children,
  isValidElement,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { cn } from '@/lib/utils'

type RevealProps = {
  children: ReactNode
  className?: string
  /** Delay in ms before enter starts */
  delay?: number
  /** softer = smaller travel, hero = slightly stronger */
  variant?: 'soft' | 'default' | 'hero'
}

/** Single block fade + rise (GPU: opacity + translate3d) */
export function Reveal({
  children,
  className,
  delay = 0,
  variant = 'default',
}: RevealProps) {
  return (
    <div
      className={cn(
        'sy-reveal',
        variant === 'soft' && 'sy-reveal-soft',
        variant === 'hero' && 'sy-reveal-hero',
        className
      )}
      style={{ animationDelay: `${delay}ms` } as CSSProperties}
    >
      {children}
    </div>
  )
}

type StaggerProps = {
  children: ReactNode
  className?: string
  /** Gap between children in ms */
  step?: number
  /** Base delay before first child */
  baseDelay?: number
}

/** Stagger direct children — wrap KPI grids, card lists, etc. */
export function Stagger({
  children,
  className,
  step = 55,
  baseDelay = 40,
}: StaggerProps) {
  return (
    <div className={cn(className)}>
      {Children.map(children, (child, i) => {
        if (!isValidElement(child)) return child
        return (
          <div
            key={child.key ?? i}
            className="sy-reveal"
            style={{ animationDelay: `${baseDelay + i * step}ms` } as CSSProperties}
          >
            {child}
          </div>
        )
      })}
    </div>
  )
}

type PageMotionProps = {
  children: ReactNode
  className?: string
}

/** Remount with `key={pathname}` in layout for route enter */
export function PageMotion({ children, className }: PageMotionProps) {
  return <div className={cn('sy-page', className)}>{children}</div>
}
