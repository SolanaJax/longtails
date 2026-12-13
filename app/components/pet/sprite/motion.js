import { STRIDES } from '@/app/components/pet/sprite/steps'
import dog from '@/app/components/pet/sprite/art/dog.json'
import cat from '@/app/components/pet/sprite/art/cat.json'
import bunny from '@/app/components/pet/sprite/art/bunny.json'
import frog from '@/app/components/pet/sprite/art/frog.json'
import penguin from '@/app/components/pet/sprite/art/penguin.json'
import robot from '@/app/components/pet/sprite/art/robot.json'
import plain from '@/app/components/pet/sprite/art/plain.json'
import bear from '@/app/components/pet/sprite/art/bear.json'
import panda from '@/app/components/pet/sprite/art/panda.json'
import monkey from '@/app/components/pet/sprite/art/monkey.json'
import bird from '@/app/components/pet/sprite/art/bird.json'
import fish from '@/app/components/pet/sprite/art/fish.json'
import pig from '@/app/components/pet/sprite/art/pig.json'
import fox from '@/app/components/pet/sprite/art/fox.json'
import dragon from '@/app/components/pet/sprite/art/dragon.json'
import bull from '@/app/components/pet/sprite/art/bull.json'
import alien from '@/app/components/pet/sprite/art/alien.json'
import egg from '@/app/components/pet/sprite/art/egg.json'
import ghost from '@/app/components/pet/sprite/art/ghost.json'

export const BOARDS = [
  { name: 'Dog', move: 'Trot', art: dog, stops: STRIDES.dog },
  { name: 'Cat', move: 'Prowl', art: cat, stops: STRIDES.cat },
  { name: 'Bunny', move: 'Bound', art: bunny, stops: STRIDES.bunny },
  { name: 'Frog', move: 'Leap', art: frog, stops: STRIDES.frog },
  { name: 'Penguin', move: 'Waddle', art: penguin, stops: STRIDES.penguin },
  { name: 'Robot', move: 'March', art: robot, stops: STRIDES.robot },
  { name: 'Plain', move: 'Scamper', art: plain, stops: STRIDES.plain },
  { name: 'Bear', move: 'Lumber', art: bear, stops: STRIDES.bear },
  { name: 'Panda', move: 'Roll', art: panda, stops: STRIDES.panda },
  { name: 'Monkey', move: 'Swing', art: monkey, stops: STRIDES.monkey },
  { name: 'Bird', move: 'Hop', art: bird, stops: STRIDES.bird },
  { name: 'Fish', move: 'Swim', art: fish, stops: STRIDES.fish },
  { name: 'Pig', move: 'Trot', art: pig, stops: STRIDES.pig },
  { name: 'Fox', move: 'Canter', art: fox, stops: STRIDES.fox },
  { name: 'Dragon', move: 'Stomp', art: dragon, stops: STRIDES.dragon },
  { name: 'Bull', move: 'Plod', art: bull, stops: STRIDES.bull },
  { name: 'Alien', move: 'Hover', art: alien, stops: STRIDES.alien },
  { name: 'Egg', move: 'Wobble', art: egg, stops: STRIDES.egg },
  { name: 'Ghost', move: 'Drift', art: ghost, stops: STRIDES.ghost }
]

export const SETS = Object.fromEntries(BOARDS.map((board) => [board.name.toLowerCase(), board]))

export const tripOf = (stops, width, unit) => {
  const stride = stops.at(-1)
  const cycles = stride ? Math.max(1, Math.floor((width / unit - 44) / stride)) : 0

  return { length: cycles * stride, ticks: cycles * 8 + 1 }
}

export const travelOf = (stops, tick, width, unit) => {
  const { length, ticks } = tripOf(stops, width, unit)
  const step = tick % ticks
  const west = length > 0 && Math.floor(tick / ticks) % 2 === 1
  const distance = Math.floor(step / 8) * stops.at(-1) + stops[step % 8]
  const margin = Math.round((width - length * unit) / 2)
  const x = margin + (west ? length - distance : distance) * unit

  return { x, west, distance, turn: step === ticks - 1, step }
}
