import { BRAND } from '@shared/brand'
import appIcon from '../../../../resources/icon.svg'

/** Up to two logos from the git-ignored branding/ folder; without them the app's own icon is used. */
const own = import.meta.glob<string>('../../../../branding/logo-*.png', { eager: true, query: '?url', import: 'default' })
const [first = appIcon, second] = Object.keys(own).sort().map((k) => own[k])

/** `className` sets the size. A missing second logo keeps its place, so what is between the two stays centred. */
export function Logo({ which, className = '' }: { which: 1 | 2; className?: string }): React.JSX.Element {
  const src = which === 1 ? first : second
  return src ? <img src={src} className={`${className} rounded-full object-contain`} alt="" /> : <span className={className.replace(/\bbg-\S+/g, '')} />
}

/** Top bar: logo · hairline · name · hairline · logo. */
export function BrandBar({ compact = false }: { compact?: boolean }): React.JSX.Element {
  const size = compact ? 'h-10 w-10' : 'h-14 w-14'
  return (
    <div className="flex items-center justify-center gap-4">
      {second && <Logo which={2} className={size} />}
      {second && <span className="h-px w-12 bg-gradient-to-l from-gold/70 to-transparent" />}
      <div className="text-center leading-tight">
        <div className={`font-display text-gold ${compact ? 'text-lg' : 'text-2xl'}`}>{BRAND.name}</div>
        <div className="text-[11px] tracking-wide text-mist">{BRAND.subtitle}</div>
      </div>
      {second && <span className="h-px w-12 bg-gradient-to-r from-gold/70 to-transparent" />}
      <Logo which={1} className={`${size} ${second ? 'bg-white/95 p-0.5' : ''}`} />
    </div>
  )
}
