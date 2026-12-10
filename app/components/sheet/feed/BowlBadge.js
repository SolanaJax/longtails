import { Bowl } from '@/app/components/pet/props/Bowl'
import { formatUsd } from '@/app/lib/format'
import { POPULAR_BOWL_LINE } from '@/app/lib/popular'

// The bowl looks full from this much USDC up. Below it, it fills in step with the balance.
export const FULL_BOWL_USD = 100

// The popular coins' USDC is pretend too, like the rest of their bags. When the USDC is also a
// pet, the line says it is the same money, so nobody adds it up twice. It names no dollars: meals
// come off the bowl before the pet's own number catches up on the next load.
const USDC_PET_LINE = 'The same money as the USDC pet'

const labelOf = ({ sample, pretend, usdcPet }) => {
  if (usdcPet) return USDC_PET_LINE
  if (sample) return 'Sample USDC in the bowl'

  return pretend ? POPULAR_BOWL_LINE : 'USDC in the bowl'
}

export const bowlFillOf = (bowlUsd) => Math.min(1, Math.max(0, bowlUsd / FULL_BOWL_USD))

/**
 * The wallet's food bowl: its USDC, drawn as a bowl that fills up. Hidden when the balance is
 * not known.
 * @param {{ bowlUsd: number|null, sample?: boolean, pretend?: boolean, usdcPet?: boolean,
 *   size?: number, className?: string, style?: Object }} props `usdcPet`: the same USDC is a
 *   pet on screen too
 */
export const BowlBadge = ({
  bowlUsd,
  sample = false,
  pretend = false,
  usdcPet = false,
  size = 48,
  className = '',
  style
}) => {
  if (!Number.isFinite(bowlUsd)) return null

  return (
    <div className={`flex items-center gap-2.5 ${ className }`} style={style}>
      <Bowl level={bowlFillOf(bowlUsd)} size={size} className='shrink-0' />
      <div className='flex flex-col leading-tight'>
        <span className='font-display text-xl font-bold'>{formatUsd(bowlUsd)}</span>
        <span className='text-xs font-extrabold' style={{ color: 'var(--muted)' }}>
          {labelOf({ sample, pretend, usdcPet })}
        </span>
      </div>
    </div>
  )
}
