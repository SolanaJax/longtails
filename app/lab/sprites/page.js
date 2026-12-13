import { SpriteLab } from '@/app/lab/sprites/SpriteLab'
import '@/app/lab/sprites/sprites.css'

export const metadata = {
  title: 'Sprite workshop · Longtails',
  robots: { index: false }
}

export default function Page() {
  return <SpriteLab />
}
