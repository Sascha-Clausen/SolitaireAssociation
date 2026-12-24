import type { AndroidSymbolName } from './symbol-names';

export type ControlIcon = {
  readonly android: AndroidSymbolName;
  readonly ios: string;
  /** Shown where neither symbol can be drawn. */
  readonly text: string;
};

/** The icons of the app's controls and messages: Material Symbols on Android, SF Symbols on iOS. */
export const CONTROL_ICONS = {
  back: { android: 'arrow_back_ios_new', ios: 'chevron.left', text: '‹' },
  menu: { android: 'menu', ios: 'line.3.horizontal', text: '☰' },
  undo: { android: 'undo', ios: 'arrow.uturn.backward', text: '↶' },
  sendBack: { android: 'move_down', ios: 'arrow.down.to.line', text: '⤓' },
  settings: { android: 'settings', ios: 'gearshape.fill', text: '⚙' },
  info: { android: 'info', ios: 'info.circle.fill', text: 'ⓘ' },
} as const satisfies Record<string, ControlIcon>;
