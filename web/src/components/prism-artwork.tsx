/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react'
import type { PointerEvent } from 'react'

import cookie from '@/assets/cookie.webp'

import '@/styles/prism-artwork.css'

const spring = { stiffness: 92, damping: 20, mass: 0.85 }

export function PrismArtwork() {
  const reduced = useReducedMotion()
  const pointerX = useMotionValue(0)
  const pointerY = useMotionValue(0)
  const x = useSpring(pointerX, spring)
  const y = useSpring(pointerY, spring)
  const tiltX = useTransform(y, [-1, 1], [10, -10])
  const tiltY = useTransform(x, [-1, 1], [-14, 14])
  const offsetX = useTransform(x, [-1, 1], [22, -22])
  const offsetY = useTransform(y, [-1, 1], [20, -20])

  function follow(event: PointerEvent<HTMLDivElement>) {
    if (reduced || event.pointerType !== 'mouse') return
    const box = event.currentTarget.getBoundingClientRect()
    pointerX.set(((event.clientX - box.left) / box.width - 0.5) * 2)
    pointerY.set(((event.clientY - box.top) / box.height - 0.5) * 2)
  }

  function reset() {
    pointerX.set(0)
    pointerY.set(0)
  }

  return (
    <div
      className='prism-art'
      aria-hidden
      onPointerMove={follow}
      onPointerLeave={reset}
    >
      <div className='prism-orbit' />
      <motion.div
        className='prism-object'
        style={{ rotateX: tiltX, rotateY: tiltY }}
      >
        <div className='prism-float'>
          <img
            alt=''
            src={cookie}
            width='1254'
            height='1254'
            fetchPriority='high'
            draggable={false}
          />
        </div>
      </motion.div>
      <motion.div className='prism-drops' style={{ x: offsetX, y: offsetY }}>
        <i />
        <i />
        <i />
      </motion.div>
    </div>
  )
}
