// Typed wrapper around window.api (contextBridge)
// This gives us type safety without importing Electron in renderer code

export function useWindowApi() {
  return window.api
}
