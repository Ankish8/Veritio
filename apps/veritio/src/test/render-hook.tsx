import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'

/** Runs a hook in a component, for tests. */
export function renderHook<T>(useHook: () => T, wrap: (children: ReactNode) => ReactNode = (children) => children) {
  const result = { current: undefined as T }
  function Probe() {
    result.current = useHook()
    return null
  }
  const root = createRoot(document.createElement('div'))
  act(() => root.render(wrap(<Probe />)))
  return { result, unmount: () => act(() => root.unmount()) }
}
