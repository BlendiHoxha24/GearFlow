// Registers jest-dom matchers (toBeDisabled, toHaveTextContent, …) on the global
// Vitest `expect`. Only types come from '@testing-library/jest-dom/vitest'.
import type {} from '@testing-library/jest-dom/vitest'
import * as matchers from '@testing-library/jest-dom/matchers'

expect.extend(matchers)

// jsdom has no ResizeObserver; Recharts' ResponsiveContainer needs one to mount.
if (!('ResizeObserver' in globalThis)) {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = ResizeObserverStub
}
