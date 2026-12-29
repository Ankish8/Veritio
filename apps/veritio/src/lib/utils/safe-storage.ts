/** Browsers can switch storage off, and it can be full. People then go on without it. */
export const safeStorage = {
  getItem(name: string): string | null {
    try {
      return localStorage.getItem(name)
    } catch {
      return null
    }
  },
  setItem(name: string, value: string): void {
    try {
      localStorage.setItem(name, value)
    } catch {
      // Everything is still on the screen.
    }
  },
  removeItem(name: string): void {
    try {
      localStorage.removeItem(name)
    } catch {
      // There was nothing to remove.
    }
  },
}
