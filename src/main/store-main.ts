import Store from 'electron-store'
import type { AppSettings } from '@shared/types/ipc'
import { DEFAULT_APP_SETTINGS } from '@shared/types/ipc'

export const mainStore = new Store<AppSettings>({
  defaults: DEFAULT_APP_SETTINGS,
  name: 'app-settings'
})
