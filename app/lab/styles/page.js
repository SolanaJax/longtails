import { LAB_THEME } from '@/app/lab/parts'
import { Compare, OptionSheet } from '@/app/lab/styles/components/Sheet'
import { STUDY_CSS } from '@/app/lab/styles/components/motion'
import { NowPet } from '@/app/lab/styles/components/Now'
import { PixelPet } from '@/app/lab/styles/components/Pixel'
import { SoftPet } from '@/app/lab/styles/components/Soft'
import { StickerPet } from '@/app/lab/styles/components/Sticker'
import { ToyPet } from '@/app/lab/styles/components/Toy'

export const metadata = {
  title: 'Pet style study · Longtails',
  description: 'New looks for the pets, side by side.'
}

const OPTIONS = [
  {
    id: 'style-a',
    label: 'A',
    title: 'A. Soft and simple',
    note: 'One mochi shape, thin tinted outline, dark oval eyes, tiny feet, logo as a small tag.',
    Pet: SoftPet
  },
  {
    id: 'style-b',
    label: 'B',
    title: 'B. Pixel sprite',
    note: 'A 23 by 24 sprite in four tones of the logo colour, crisp at whole pixel steps, '
      + 'with a two frame bob and a blink.',
    Pet: PixelPet
  },
  {
    id: 'style-c',
    label: 'C',
    title: 'C. Bold sticker',
    note: 'Flat shapes, one outline weight, a big head on a small body, white die-cut border '
      + 'and a soft shadow. The logo is a badge on its tummy.',
    Pet: StickerPet
  },
  {
    id: 'style-d',
    label: 'D',
    title: 'D. Vinyl toy',
    note: 'No outlines, soft light from the top left and a glossy highlight, like a little '
      + '3D figure. It hugs its own coin, with the logo on it.',
    Pet: ToyPet
  }
]

const NOW = { label: 'now', Pet: NowPet }

export default function Page() {
  return (
    <main
      className='flex min-h-screen flex-col gap-6 p-6'
      style={{ ...LAB_THEME, background: 'var(--lab-line)', color: 'var(--lab-ink)' }}
    >
      <style>{STUDY_CSS}</style>
      <h1 className='text-3xl font-black'>Pet style study</h1>
      <Compare options={[NOW, ...OPTIONS]} />
      {OPTIONS.map(({ id, title, note, Pet }) => (
        <OptionSheet key={id} id={id} title={title} note={note} Pet={Pet} />
      ))}
    </main>
  )
}
