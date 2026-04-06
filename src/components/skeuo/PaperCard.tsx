import type { PropsWithChildren } from 'react'
import { cn } from '../../lib/utils'

type Texture = 'lined' | 'graph' | 'parchment'

interface PaperCardProps extends PropsWithChildren {
  texture?: Texture
  elevation?: 1 | 2 | 3 | 4 | 5
  className?: string
}

const textureClass: Record<Texture, string> = {
  lined: 'bg-paper-lined',
  graph: 'bg-paper-graph',
  parchment: 'bg-paper-parchment',
}

const elevationClass: Record<NonNullable<PaperCardProps['elevation']>, string> = {
  1: 'shadow-paper-1',
  2: 'shadow-paper-2',
  3: 'shadow-paper-3',
  4: 'shadow-paper-4',
  5: 'shadow-paper-5',
}

export function PaperCard({
  children,
  className,
  texture = 'parchment',
  elevation = 3,
}: PaperCardProps) {
  return (
    <article
      className={cn(
        'relative rounded-lg border border-white/55 p-3 text-slate-900 backdrop-blur-md sm:rounded-xl sm:p-4',
        'before:pointer-events-none before:absolute before:inset-0 before:rounded-lg before:bg-[url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'70\' height=\'70\' viewBox=\'0 0 70 70\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23ffffff\' fill-opacity=\'0.18\'%3E%3Ccircle cx=\'10\' cy=\'10\' r=\'1\'/%3E%3Ccircle cx=\'35\' cy=\'22\' r=\'1\'/%3E%3Ccircle cx=\'58\' cy=\'42\' r=\'1\'/%3E%3Ccircle cx=\'18\' cy=\'56\' r=\'1\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")] before:opacity-60 sm:before:rounded-xl',
        textureClass[texture],
        elevationClass[elevation],
        className,
      )}
    >
      <div className="relative z-10">{children}</div>
    </article>
  )
}
