export type ActionType =
  | 'obs_scene'
  | 'obs_source_toggle'
  | 'obs_audio_mute'
  | 'obs_stream_toggle'
  | 'obs_record_toggle'
  | 'obs_replay_save'
  | 'soundboard_play'
  | 'soundboard_stop_all'
  | 'media_control'
  | 'pc_hotkey'
  | 'pc_launch'
  | 'pc_system'
  | 'page_switch'
  | 'macro';

export type MediaCommand =
  | 'play_pause'
  | 'next'
  | 'prev'
  | 'vol_up'
  | 'vol_down'
  | 'vol_mute';

export type SystemCommand = 'screenshot' | 'lock_pc' | 'show_desktop' | 'mute_mic_win';

export type BuiltinSoundId =
  | 'airhorn'
  | 'applause'
  | 'drumroll'
  | 'victory'
  | 'notify'
  | 'error_buzz'
  | 'whoosh'
  | 'tada';

export type IconKey =
  | 'monitor'
  | 'gamepad'
  | 'message'
  | 'coffee'
  | 'flag'
  | 'mic'
  | 'mic_off'
  | 'volume'
  | 'volume_x'
  | 'camera'
  | 'radio'
  | 'circle_dot'
  | 'rewind'
  | 'music'
  | 'bell'
  | 'zap'
  | 'trophy'
  | 'alert'
  | 'sparkles'
  | 'stop'
  | 'play'
  | 'skip_next'
  | 'skip_prev'
  | 'volume_up'
  | 'volume_down'
  | 'keyboard'
  | 'globe'
  | 'terminal'
  | 'screenshot'
  | 'lock'
  | 'layers'
  | 'arrow_right'
  | 'headphones'
  | 'sliders'
  | 'power'
  | 'folder';

export interface MacroStep {
  id: string;
  actionType: Exclude<ActionType, 'macro'>;
  label: string;
  delayMs: number;
  payload: Record<string, string | number | boolean>;
}

export interface DeckButton {
  id: string;
  slotIndex: number;
  label: string;
  sublabel?: string;
  icon: IconKey;
  color: string;
  backgroundImage?: string;
  hideIcon?: boolean;
  hideLabel?: boolean;
  actionType: ActionType;
  requireDoubleTap?: boolean;
  // Action specific fields
  obsSceneName?: string;
  obsSourceName?: string;
  obsAudioInput?: string;
  soundId?: BuiltinSoundId | 'custom';
  customSoundName?: string;
  customSoundDataUrl?: string;
  soundVolume?: number; // 0 to 100
  mediaCommand?: MediaCommand;
  hotkey?: string;
  launchTarget?: string;
  systemCommand?: SystemCommand;
  targetPageId?: string;
  macroSteps?: MacroStep[];
}

export interface OxusPage {
  id: string;
  name: string;
  buttons: DeckButton[];
}

export type GridPresetId = 't27d_5x3' | 'compact_4x3' | 'wide_6x3';

export interface GridPreset {
  id: GridPresetId;
  name: string;
  deviceLabel: string;
  resolution: string;
  cols: number;
  rows: number;
}

export interface OxusProfile {
  id: string;
  name: string;
  gridPreset: GridPresetId;
  pages: OxusPage[];
}

export interface AutoSwitchRule {
  id: string;
  processName: string;
  windowHint: string;
  targetProfileId: string;
  enabled: boolean;
}

export interface ObsSettings {
  host: string;
  port: number;
  password: string;
  autoConnect: boolean;
  scenes: string[];
  sources: string[];
  audioInputs: string[];
}

export interface DeviceSettings {
  pcHostIp: string;
  serverPort: number;
  udpDiscoveryPort: number;
  pairingPin: string;
  connectionMode: 'wifi' | 'usb_adb';
  keepScreenOn: boolean;
  lowRamMode: boolean;
  startWithWindows: boolean;
  minimizeToTray: boolean;
}

export interface OxusWorkspace {
  version: string;
  activeProfileId: string;
  activePageId: string;
  profiles: OxusProfile[];
  obs: ObsSettings;
  device: DeviceSettings;
  autoSwitchRules: AutoSwitchRule[];
}

export interface ObsLiveState {
  connectedRealObs: boolean;
  currentScene: string;
  streaming: boolean;
  recording: boolean;
  streamSeconds: number;
  recordSeconds: number;
  mutedInputs: Record<string, boolean>;
  hiddenSources: Record<string, boolean>;
  pcVolume: number;
  mediaPlaying: boolean;
  currentTrack: string;
}

export interface ActionLogEntry {
  id: string;
  timestamp: string;
  label: string;
  detail: string;
  source: 'simulator' | 'obs_live';
}
