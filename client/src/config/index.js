/** App configuration. Everything can be overridden with Vite env variables. */
const env = typeof import.meta !== 'undefined' ? import.meta.env : {};

export const API_URL = env.VITE_API_URL ?? '';
export const SOCKET_URL = env.VITE_SOCKET_URL ?? env.VITE_API_URL ?? '';
export const MAX_RECORDING_SECONDS = 300;
export const EDIT_WINDOW_MS = 15 * 60 * 1000;
export const DELETE_EVERYONE_WINDOW_MS = 2 * 24 * 60 * 60 * 1000;
export const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

export const STATUS_COLORS = ['#075E54', '#128C7E', '#25D366', '#128C46', '#667781', '#B03A48', '#E54133', '#E3A71C', '#3A6FB0', '#7A5CB0', '#E56CB0', '#2E5A50'];

export const WALLPAPERS = [
  { id: 'default', label: 'Default' },
  { id: 'plain', label: 'Plain' },
  { id: 'beige', label: 'Beige' },
  { id: 'mesh', label: 'Mesh' },
  { id: 'forest', label: 'Forest' },
  { id: 'night', label: 'Night' },
  { id: 'dusk', label: 'Dusk' },
  { id: 'sky', label: 'Sky' },
];
