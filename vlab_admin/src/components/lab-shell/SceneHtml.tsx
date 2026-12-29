import { useMemo, type ComponentProps } from 'react'
import { useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'

/**
 * drei's Html with a fixed parent. Without one, drei moves its labels to another parent when the canvas connects its
 * events, just after the first frame, and the first label of the scene is lost in that move.
 */
export function SceneHtml(props: ComponentProps<typeof Html>) {
  const canvas = useThree((s) => s.gl.domElement)
  const portal = useMemo(() => ({ current: canvas.parentElement as HTMLElement }), [canvas])
  return <Html portal={portal} {...props} />
}
