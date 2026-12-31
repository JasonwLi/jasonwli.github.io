import type { SVGProps } from 'react'

/**
 * Drawn icons: one hand for all of them. A 20 px box, 1.5 px currentColor stroke,
 * square caps and mitred joins, no fills, no icon font.
 * Icons are aria-hidden; the control around them carries the accessible name.
 */
const PATHS = {
  close: 'M5 5l10 10M15 5L5 15',
  prev: 'M12 4l-6 6 6 6',
  next: 'M8 4l6 6-6 6',
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 20, ...rest }: { name: IconName; size?: number } & Omit<SVGProps<SVGSVGElement>, 'name'>) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
