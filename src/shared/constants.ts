export const APP_NAME = 'Family Tree'
export const APP_VERSION = '1.0.0'
export const FILE_EXTENSION = '.ftree'
export const FILE_FILTER = [{ name: 'Family Tree Files', extensions: ['ftree'] }]
export const GEDCOM_VERSION = '5.5.1'
export const MAX_UNDO_STEPS = 50
export const AUTOSAVE_DEBOUNCE_MS = 3000
export const SEARCH_DEBOUNCE_MS = 300
export const MAX_RECENT_FILES = 10
export const PHOTO_DIR = 'photos'
export const DEFAULT_NODE_WIDTH = 200
// Must comfortably fit PersonNode's worst case (photo row + maiden name +
// date range + occupation, all present) — PersonNode renders at exactly
// this fixed size, so a mismatch here is what causes node overlap.
export const DEFAULT_NODE_HEIGHT = 130
