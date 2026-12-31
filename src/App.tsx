/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Send } from 'lucide-react';
import {
  ActionLogEntry,
  ActionType,
  BuiltinSoundId,
  DeckButton,
  GridPresetId,
  ObsLiveState,
  OxusPage,
  OxusProfile,
  OxusWorkspace,
} from './types/oxus';
import {
  ACTION_CATALOG,
  DEFAULT_WORKSPACE,
  GRID_PRESETS,
} from './data/defaultWorkspace';
import { StudioSidebar } from './components/StudioSidebar';
import { DeckCanvas } from './components/DeckCanvas';
import { ButtonInspector } from './components/ButtonInspector';
import { DevicePairingView } from './components/DevicePairingView';
import { ObsSystemView } from './components/ObsSystemView';
import {
  playBuiltinSound,
  playCustomSound,
  stopAllSounds,
} from './utils/soundEngine';
import { ObsWebSocketBridge } from './utils/obsClient';

declare global {
  interface Window {
    oxusDesktop?: {
      syncWorkspace: (workspace: OxusWorkspace) => Promise<{ ok: boolean; connectedDevices?: number }>;
      triggerButton: (button: DeckButton) => Promise<{ ok: boolean }>;
      getHostInfo: () => Promise<{ ip: string; port: number }>;
      connectUsb: () => Promise<{ ok: boolean; deviceId?: string; message: string }>;
    };
  }
}

const STORAGE_KEY = 'oxus_deck_workspace_v1';

type NavTab = 'studio' | 'pairing' | 'obs';

function loadWorkspace(): OxusWorkspace {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_WORKSPACE;
    const parsed = JSON.parse(raw) as OxusWorkspace;
    if (!parsed.profiles || parsed.profiles.length === 0) return DEFAULT_WORKSPACE;
    return parsed;
  } catch {
    return DEFAULT_WORKSPACE;
  }
}

export default function App() {
  const [workspace, setWorkspace] = useState<OxusWorkspace>(loadWorkspace);
  const [activeTab, setActiveTab] = useState<NavTab>('studio');
  const [canvasMode, setCanvasMode] = useState<'edit' | 'test'>('edit');
  const [selectedSlot, setSelectedSlot] = useState<number>(0);
  const [syncSaved, setSyncSaved] = useState(false);

  // Double-tap safety confirmation state
  const [doubleTapPendingId, setDoubleTapPendingId] = useState<string | null>(null);
  const doubleTapTimerRef = useRef<number | null>(null);

  // Live OBS & PC Simulator state
  const [liveState, setLiveState] = useState<ObsLiveState>({
    connectedRealObs: false,
    currentScene: workspace.obs.scenes[0] || 'Oyun',
    streaming: false,
    recording: false,
    streamSeconds: 0,
    recordSeconds: 0,
    mutedInputs: {},
    hiddenSources: {},
    pcVolume: 72,
    mediaPlaying: true,
    currentTrack: 'Synthwave Studio Radio',
  });

  const [actionLog, setActionLog] = useState<ActionLogEntry[]>([]);
  const [obsStatus, setObsStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected');
  const [obsStatusMessage, setObsStatusMessage] = useState<string>(
    'Bağlı değil (Canlı Test modu yerleşik OBS simülatörü ile çalışır)'
  );

  const obsBridgeRef = useRef<ObsWebSocketBridge | null>(null);

  // Auto-detect PC LAN IP when running inside the Windows Electron .exe
  useEffect(() => {
    if (window.oxusDesktop?.getHostInfo) {
      window.oxusDesktop
        .getHostInfo()
        .then((info) => {
          if (info?.ip) {
            setWorkspace((prev) => ({
              ...prev,
              device: { ...prev.device, pcHostIp: info.ip },
            }));
          }
        })
        .catch(() => {});
    }
  }, []);

  // Persist workspace in localStorage and push to native desktop bridge if running in .exe
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // ignore quota errors if user uploads large audio
    }
    if (window.oxusDesktop?.syncWorkspace) {
      window.oxusDesktop.syncWorkspace(workspace).catch(() => {});
    }
  }, [workspace]);

  // Stream & Record active timers
  useEffect(() => {
    if (!liveState.streaming && !liveState.recording) return;
    const interval = window.setInterval(() => {
      setLiveState((prev) => ({
        ...prev,
        streamSeconds: prev.streaming ? prev.streamSeconds + 1 : prev.streamSeconds,
        recordSeconds: prev.recording ? prev.recordSeconds + 1 : prev.recordSeconds,
      }));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [liveState.streaming, liveState.recording]);

  // Cleanup OBS bridge on unmount
  useEffect(() => {
    return () => {
      obsBridgeRef.current?.disconnect();
    };
  }, []);

  const activeProfile: OxusProfile = useMemo(() => {
    return (
      workspace.profiles.find((p) => p.id === workspace.activeProfileId) ||
      workspace.profiles[0]
    );
  }, [workspace.profiles, workspace.activeProfileId]);

  const activePage: OxusPage = useMemo(() => {
    return (
      activeProfile.pages.find((pg) => pg.id === workspace.activePageId) ||
      activeProfile.pages[0]
    );
  }, [activeProfile.pages, workspace.activePageId]);

  const selectedButton: DeckButton | null = useMemo(() => {
    return activePage.buttons.find((b) => b.slotIndex === selectedSlot) || null;
  }, [activePage.buttons, selectedSlot]);

  const pushLog = useCallback(
    (label: string, detail: string, source: 'simulator' | 'obs_live' = 'simulator') => {
      const now = new Date();
      const timestamp = now.toTimeString().slice(0, 8);
      setActionLog((prev) => [
        {
          id: `${Date.now()}-${Math.random()}`,
          timestamp,
          label,
          detail,
          source,
        },
        ...prev.slice(0, 19),
      ]);
    },
    []
  );

  const updateActivePageButtons = useCallback(
    (updater: (buttons: DeckButton[]) => DeckButton[]) => {
      setWorkspace((prev) => ({
        ...prev,
        profiles: prev.profiles.map((prof) => {
          if (prof.id !== activeProfile.id) return prof;
          return {
            ...prof,
            pages: prof.pages.map((pg) => {
              if (pg.id !== activePage.id) return pg;
              return { ...pg, buttons: updater(pg.buttons) };
            }),
          };
        }),
      }));
    },
    [activeProfile.id, activePage.id]
  );

  const createDefaultButtonForSlot = useCallback(
    (slotIndex: number, actionType: ActionType): DeckButton => {
      const meta =
        ACTION_CATALOG.find((a) => a.actionType === actionType) || ACTION_CATALOG[0];
      return {
        id: `btn-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        slotIndex,
        label: meta.defaultLabel,
        sublabel: meta.category,
        icon: meta.defaultIcon,
        color: meta.defaultColor,
        actionType,
        requireDoubleTap:
          actionType === 'obs_stream_toggle' || actionType === 'obs_record_toggle',
        obsSceneName: workspace.obs.scenes[0] || 'Oyun',
        obsSourceName: workspace.obs.sources[0] || 'Webcam',
        obsAudioInput: workspace.obs.audioInputs[0] || 'Mikrofon',
        soundId: 'airhorn',
        soundVolume: 85,
        mediaCommand: 'play_pause',
        hotkey: 'Ctrl+Shift+M',
        launchTarget: 'spotify.exe',
        systemCommand: 'screenshot',
        targetPageId: activeProfile.pages[0]?.id,
        macroSteps:
          actionType === 'macro'
            ? [
                {
                  id: `ms-${Date.now()}`,
                  actionType: 'obs_scene',
                  label: `Sahne: ${workspace.obs.scenes[0] || 'Oyun'}`,
                  delayMs: 0,
                  payload: { obsSceneName: workspace.obs.scenes[0] || 'Oyun' },
                },
              ]
            : undefined,
      };
    },
    [workspace.obs, activeProfile.pages]
  );

  const handleCreateButton = (slotIndex: number, actionType: ActionType) => {
    const newBtn = createDefaultButtonForSlot(slotIndex, actionType);
    updateActivePageButtons((buttons) => [
      ...buttons.filter((b) => b.slotIndex !== slotIndex),
      newBtn,
    ]);
    setSelectedSlot(slotIndex);
  };

  const handleUpdateButton = (updated: DeckButton) => {
    updateActivePageButtons((buttons) =>
      buttons.map((b) => (b.id === updated.id ? updated : b))
    );
  };

  const handleDeleteButton = (slotIndex: number) => {
    updateActivePageButtons((buttons) =>
      buttons.filter((b) => b.slotIndex !== slotIndex)
    );
  };

  const handleDuplicateButton = (btn: DeckButton) => {
    const preset =
      GRID_PRESETS.find((g) => g.id === activeProfile.gridPreset) || GRID_PRESETS[0];
    const total = preset.cols * preset.rows;
    const occupied = new Set(activePage.buttons.map((b) => b.slotIndex));
    let targetSlot = -1;
    for (let i = 0; i < total; i++) {
      if (!occupied.has(i)) {
        targetSlot = i;
        break;
      }
    }
    if (targetSlot === -1) return;
    const copy: DeckButton = {
      ...btn,
      id: `btn-${Date.now()}`,
      slotIndex: targetSlot,
      label: `${btn.label} (Kopya)`,
    };
    updateActivePageButtons((buttons) => [...buttons, copy]);
    setSelectedSlot(targetSlot);
  };

  const handleSwapSlots = (fromSlot: number, toSlot: number) => {
    updateActivePageButtons((buttons) =>
      buttons.map((b) => {
        if (b.slotIndex === fromSlot) return { ...b, slotIndex: toSlot };
        if (b.slotIndex === toSlot) return { ...b, slotIndex: fromSlot };
        return b;
      })
    );
    setSelectedSlot(toSlot);
  };

  const executeSingleAction = useCallback(
    (btn: Partial<DeckButton> & { actionType: ActionType; label: string }) => {
      // Forward to real native Windows desktop server if running inside Electron .exe
      if (window.oxusDesktop?.triggerButton && btn.id) {
        window.oxusDesktop.triggerButton(btn as DeckButton).catch(() => {});
      }

      const obsLive = obsBridgeRef.current?.isConnected() ?? false;
      const source: 'simulator' | 'obs_live' = obsLive ? 'obs_live' : 'simulator';

      switch (btn.actionType) {
        case 'obs_scene': {
          const target = btn.obsSceneName || workspace.obs.scenes[0] || 'Oyun';
          if (obsLive) {
            obsBridgeRef.current?.sendRequest('SetCurrentProgramScene', {
              sceneName: target,
            });
          }
          setLiveState((prev) => ({ ...prev, currentScene: target }));
          pushLog(btn.label, `OBS sahnesi "${target}" olarak değiştirildi`, source);
          break;
        }
        case 'obs_audio_mute': {
          const inp = btn.obsAudioInput || 'Mikrofon';
          if (obsLive) {
            obsBridgeRef.current?.sendRequest('ToggleInputMute', { inputName: inp });
          }
          setLiveState((prev) => {
            const nextMuted = !prev.mutedInputs[inp];
            pushLog(
              btn.label,
              `${inp} ${nextMuted ? 'susturuldu' : 'açıldı'}`,
              source
            );
            return {
              ...prev,
              mutedInputs: { ...prev.mutedInputs, [inp]: nextMuted },
            };
          });
          break;
        }
        case 'obs_source_toggle': {
          const src = btn.obsSourceName || 'Webcam';
          setLiveState((prev) => {
            const nextHidden = !prev.hiddenSources[src];
            pushLog(
              btn.label,
              `${src} kaynağı ${nextHidden ? 'gizlendi' : 'gösterildi'}`,
              source
            );
            return {
              ...prev,
              hiddenSources: { ...prev.hiddenSources, [src]: nextHidden },
            };
          });
          break;
        }
        case 'obs_stream_toggle': {
          if (obsLive) obsBridgeRef.current?.sendRequest('ToggleStream', {});
          setLiveState((prev) => {
            const next = !prev.streaming;
            pushLog(
              btn.label,
              next ? 'Canlı yayın başlatıldı' : 'Canlı yayın durduruldu',
              source
            );
            return {
              ...prev,
              streaming: next,
              streamSeconds: next ? 0 : prev.streamSeconds,
            };
          });
          break;
        }
        case 'obs_record_toggle': {
          if (obsLive) obsBridgeRef.current?.sendRequest('ToggleRecord', {});
          setLiveState((prev) => {
            const next = !prev.recording;
            pushLog(
              btn.label,
              next ? 'Video kaydı başlatıldı' : 'Video kaydı durduruldu',
              source
            );
            return {
              ...prev,
              recording: next,
              recordSeconds: next ? 0 : prev.recordSeconds,
            };
          });
          break;
        }
        case 'obs_replay_save': {
          if (obsLive) obsBridgeRef.current?.sendRequest('SaveReplayBuffer', {});
          playBuiltinSound('notify', 70);
          pushLog(btn.label, 'OBS Anında Klip (Replay Buffer) kaydedildi', source);
          break;
        }
        case 'soundboard_play': {
          if (btn.soundId === 'custom' && btn.customSoundDataUrl) {
            playCustomSound(btn.customSoundDataUrl, btn.soundVolume ?? 85);
            pushLog(btn.label, `Özel ses çalındı (${btn.customSoundName || 'Ses'})`, 'simulator');
          } else {
            const snd = (btn.soundId && btn.soundId !== 'custom'
              ? btn.soundId
              : 'airhorn') as BuiltinSoundId;
            playBuiltinSound(snd, btn.soundVolume ?? 85);
            pushLog(btn.label, `Soundboard efekti çalındı (%${btn.soundVolume ?? 85})`, 'simulator');
          }
          break;
        }
        case 'soundboard_stop_all': {
          stopAllSounds();
          pushLog(btn.label, 'Tüm aktif soundboard sesleri kesildi', 'simulator');
          break;
        }
        case 'media_control': {
          const cmd = btn.mediaCommand || 'play_pause';
          setLiveState((prev) => {
            if (cmd === 'play_pause') {
              const playing = !prev.mediaPlaying;
              pushLog(btn.label, playing ? 'Medya oynatılıyor' : 'Medya duraklatıldı');
              return { ...prev, mediaPlaying: playing };
            }
            if (cmd === 'vol_up') {
              const nextVol = Math.min(100, prev.pcVolume + 5);
              pushLog(btn.label, `Windows sistem sesi %${nextVol}`);
              return { ...prev, pcVolume: nextVol };
            }
            if (cmd === 'vol_down') {
              const nextVol = Math.max(0, prev.pcVolume - 5);
              pushLog(btn.label, `Windows sistem sesi %${nextVol}`);
              return { ...prev, pcVolume: nextVol };
            }
            if (cmd === 'vol_mute') {
              const nextVol = prev.pcVolume === 0 ? 70 : 0;
              pushLog(btn.label, nextVol === 0 ? 'PC sesi susturuldu' : 'PC sesi açıldı');
              return { ...prev, pcVolume: nextVol };
            }
            const tracks = [
              'Synthwave Studio Radio',
              'Lo-Fi Coding Beats',
              'Midnight Broadcast Mix',
            ];
            const nextTrack =
              tracks[(tracks.indexOf(prev.currentTrack) + (cmd === 'next' ? 1 : 2)) % tracks.length];
            pushLog(btn.label, `Parça değiştirildi: ${nextTrack}`);
            return { ...prev, currentTrack: nextTrack, mediaPlaying: true };
          });
          break;
        }
        case 'pc_hotkey': {
          pushLog(btn.label, `Windows kısayolu gönderildi: ${btn.hotkey || 'Ctrl+Shift+M'}`);
          break;
        }
        case 'pc_launch': {
          pushLog(btn.label, `PC komutu tetiklendi: ${btn.launchTarget || 'Uygulama'}`);
          break;
        }
        case 'pc_system': {
          const map: Record<string, string> = {
            screenshot: 'Windows ekran görüntüsü alındı',
            lock_pc: 'Bilgisayar oturumu kilitlendi',
            show_desktop: 'Masaüstü gösterildi (Win+D)',
            mute_mic_win: 'Windows sistem mikrofonu değiştirildi',
          };
          pushLog(btn.label, map[btn.systemCommand || 'screenshot'] || 'Sistem komutu');
          break;
        }
        case 'page_switch': {
          if (btn.targetPageId) {
            setWorkspace((prev) => ({ ...prev, activePageId: btn.targetPageId! }));
            pushLog(btn.label, 'Deck sayfası değiştirildi');
          }
          break;
        }
        case 'macro': {
          const steps = btn.macroSteps || [];
          pushLog(btn.label, `Çoklu işlem başlatıldı (${steps.length} adım)`);
          let elapsed = 0;
          steps.forEach((step) => {
            elapsed += Number(step.delayMs || 0);
            window.setTimeout(() => {
              executeSingleAction({
                actionType: step.actionType,
                label: `${btn.label} → ${step.label}`,
                obsSceneName: String(step.payload.obsSceneName || workspace.obs.scenes[0] || 'Oyun'),
                obsAudioInput: String(step.payload.obsAudioInput || 'Mikrofon'),
                soundId: (step.payload.soundId as BuiltinSoundId) || 'notify',
                mediaCommand: (step.payload.mediaCommand as DeckButton['mediaCommand']) || 'play_pause',
                hotkey: String(step.payload.hotkey || 'Ctrl+Shift+M'),
              });
            }, elapsed);
          });
          break;
        }
      }
    },
    [pushLog, workspace.obs.scenes]
  );

  const handleTriggerButton = (btn: DeckButton) => {
    if (btn.requireDoubleTap) {
      if (doubleTapPendingId !== btn.id) {
        setDoubleTapPendingId(btn.id);
        if (doubleTapTimerRef.current) window.clearTimeout(doubleTapTimerRef.current);
        doubleTapTimerRef.current = window.setTimeout(() => {
          setDoubleTapPendingId(null);
        }, 2500);
        pushLog(btn.label, 'Çift dokunma koruması aktif — onaylamak için tekrar basın');
        return;
      }
      setDoubleTapPendingId(null);
      if (doubleTapTimerRef.current) window.clearTimeout(doubleTapTimerRef.current);
    }
    executeSingleAction(btn);
  };

  const handleConnectObs = () => {
    if (!obsBridgeRef.current) {
      obsBridgeRef.current = new ObsWebSocketBridge({
        onStatusChange: (status, message) => {
          setObsStatus(status);
          setObsStatusMessage(message);
          setLiveState((prev) => ({
            ...prev,
            connectedRealObs: status === 'connected',
          }));
        },
        onSceneChanged: (sceneName) => {
          if (sceneName) {
            setLiveState((prev) => ({ ...prev, currentScene: sceneName }));
          }
        },
        onScenesLoaded: (scenes) => {
          setWorkspace((prev) => ({
            ...prev,
            obs: { ...prev.obs, scenes },
          }));
        },
      });
    }
    obsBridgeRef.current.connect(
      workspace.obs.host,
      workspace.obs.port,
      workspace.obs.password
    );
  };

  const handleDisconnectObs = () => {
    obsBridgeRef.current?.disconnect();
  };

  const handleApplyToTablet = async () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // ignore quota error
    }
    if (window.oxusDesktop?.syncWorkspace) {
      const res = await window.oxusDesktop.syncWorkspace(workspace);
      pushLog(
        'Tablete Uygula',
        `Düzen kaydedildi (${res?.connectedDevices ?? 0} bağlı cihaza gönderildi)`
      );
    } else {
      pushLog('Tablete Uygula', `"${activeProfile.name}" düzeni kaydedildi ve eşleştirme için hazır`);
    }
    setSyncSaved(true);
    window.setTimeout(() => setSyncSaved(false), 1800);
  };

  const handleExportProfileJson = () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProfile.name.toLowerCase().replace(/\s+/g, '-')}.oxusdeck`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportProfileJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as OxusWorkspace;
        if (parsed.profiles && parsed.profiles.length > 0) {
          setWorkspace(parsed);
          pushLog('Profil Yüklendi', `${file.name} başarıyla içe aktarıldı`);
        }
      } catch {
        pushLog('Hata', 'Geçersiz .oxusdeck dosyası');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#0D0F12] text-[#ECEFF4]">
      {/* Strictly 3-Zone Top Navigation Bar (Pure End-User Desktop App) */}
      <header className="h-14 shrink-0 px-6 border-b border-[#222630] bg-[#111419] flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('studio')}
          className="flex items-center gap-2.5 text-base font-bold tracking-tight text-[#ECEFF4] whitespace-nowrap shrink-0"
        >
          <span className="w-6 h-6 rounded bg-[#F97316] flex items-center justify-center shrink-0">
            <span className="grid grid-cols-2 gap-0.5">
              <span className="w-1.5 h-1.5 bg-white rounded-[1px]" />
              <span className="w-1.5 h-1.5 bg-white/60 rounded-[1px]" />
              <span className="w-1.5 h-1.5 bg-white/60 rounded-[1px]" />
              <span className="w-1.5 h-1.5 bg-white rounded-[1px]" />
            </span>
          </span>
          OXUS DECK
        </button>

        {/* Zone 2: 3 Clean End-User Desktop App Tabs */}
        <nav className="flex items-center gap-6 overflow-x-auto">
          {(
            [
              { id: 'studio', label: 'Deck Stüdyo' },
              { id: 'pairing', label: 'Cihaz Bağlantısı' },
              { id: 'obs', label: 'OBS & Sistem' },
            ] as const
          ).map((nav) => {
            const active = activeTab === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveTab(nav.id)}
                className={`relative h-14 flex items-center text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'text-[#ECEFF4]' : 'text-[#8B95A5] hover:text-[#ECEFF4]'
                }`}
              >
                {nav.label}
                {active && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#F97316]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action Button */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={handleApplyToTablet}
            className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg text-white transition-colors whitespace-nowrap shrink-0 ${
              syncSaved
                ? 'bg-[#16A34A]'
                : 'bg-[#F97316] hover:bg-[#EA580C]'
            }`}
          >
            {syncSaved ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Uygulandı
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                Tablete Uygula
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-h-0 flex overflow-hidden">
        {activeTab === 'studio' && (
          <>
            <StudioSidebar
              profiles={workspace.profiles}
              activeProfile={activeProfile}
              activePage={activePage}
              onSelectProfile={(profileId) => {
                const prof = workspace.profiles.find((p) => p.id === profileId);
                if (!prof) return;
                setWorkspace((prev) => ({
                  ...prev,
                  activeProfileId: prof.id,
                  activePageId: prof.pages[0]?.id || prev.activePageId,
                }));
                setSelectedSlot(0);
              }}
              onCreateProfile={(name) => {
                const newPageId = `page-${Date.now()}`;
                const newProf: OxusProfile = {
                  id: `profile-${Date.now()}`,
                  name,
                  gridPreset: 't27d_5x3',
                  pages: [{ id: newPageId, name: 'Ana Sayfa', buttons: [] }],
                };
                setWorkspace((prev) => ({
                  ...prev,
                  profiles: [...prev.profiles, newProf],
                  activeProfileId: newProf.id,
                  activePageId: newPageId,
                }));
                setSelectedSlot(0);
              }}
              onDeleteProfile={(profileId) => {
                setWorkspace((prev) => {
                  const next = prev.profiles.filter((p) => p.id !== profileId);
                  if (next.length === 0) return prev;
                  return {
                    ...prev,
                    profiles: next,
                    activeProfileId: next[0].id,
                    activePageId: next[0].pages[0]?.id || '',
                  };
                });
              }}
              onSelectPage={(pageId) => {
                setWorkspace((prev) => ({ ...prev, activePageId: pageId }));
                setSelectedSlot(0);
              }}
              onCreatePage={(name) => {
                const newPage: OxusPage = {
                  id: `page-${Date.now()}`,
                  name,
                  buttons: [],
                };
                setWorkspace((prev) => ({
                  ...prev,
                  activePageId: newPage.id,
                  profiles: prev.profiles.map((p) =>
                    p.id === activeProfile.id
                      ? { ...p, pages: [...p.pages, newPage] }
                      : p
                  ),
                }));
                setSelectedSlot(0);
              }}
              onDeletePage={(pageId) => {
                setWorkspace((prev) => ({
                  ...prev,
                  profiles: prev.profiles.map((p) => {
                    if (p.id !== activeProfile.id) return p;
                    const remaining = p.pages.filter((pg) => pg.id !== pageId);
                    if (remaining.length === 0) return p;
                    return { ...p, pages: remaining };
                  }),
                  activePageId:
                    prev.activePageId === pageId
                      ? activeProfile.pages.find((pg) => pg.id !== pageId)?.id || ''
                      : prev.activePageId,
                }));
              }}
              onQuickAssignAction={(actionType) =>
                handleCreateButton(selectedSlot, actionType)
              }
              onExportJson={handleExportProfileJson}
              onImportJson={handleImportProfileJson}
              onResetWorkspace={() => {
                stopAllSounds();
                setWorkspace(DEFAULT_WORKSPACE);
                setSelectedSlot(0);
              }}
            />

            <DeckCanvas
              profileName={activeProfile.name}
              gridPresetId={activeProfile.gridPreset}
              pages={activeProfile.pages}
              activePage={activePage}
              selectedSlot={selectedSlot}
              mode={canvasMode}
              liveState={liveState}
              doubleTapPendingId={doubleTapPendingId}
              actionLog={actionLog}
              onChangeMode={setCanvasMode}
              onChangeGridPreset={(presetId: GridPresetId) => {
                setWorkspace((prev) => ({
                  ...prev,
                  profiles: prev.profiles.map((p) =>
                    p.id === activeProfile.id ? { ...p, gridPreset: presetId } : p
                  ),
                }));
              }}
              onSelectPage={(pageId) => {
                setWorkspace((prev) => ({ ...prev, activePageId: pageId }));
                setSelectedSlot(0);
              }}
              onSelectSlot={setSelectedSlot}
              onTriggerButton={handleTriggerButton}
              onSwapSlots={handleSwapSlots}
              onDropActionOnSlot={handleCreateButton}
              onClearLog={() => setActionLog([])}
            />

            <ButtonInspector
              selectedSlot={selectedSlot}
              button={selectedButton}
              obsSettings={workspace.obs}
              pages={activeProfile.pages}
              onCreateButton={handleCreateButton}
              onUpdateButton={handleUpdateButton}
              onDeleteButton={handleDeleteButton}
              onDuplicateButton={handleDuplicateButton}
            />
          </>
        )}

        {activeTab === 'pairing' && (
          <DevicePairingView
            device={workspace.device}
            onUpdateDevice={(patch) =>
              setWorkspace((prev) => ({
                ...prev,
                device: { ...prev.device, ...patch },
              }))
            }
          />
        )}

        {activeTab === 'obs' && (
          <ObsSystemView
            obs={workspace.obs}
            device={workspace.device}
            profiles={workspace.profiles}
            autoSwitchRules={workspace.autoSwitchRules}
            obsStatus={obsStatus}
            obsStatusMessage={obsStatusMessage}
            onUpdateObs={(patch) =>
              setWorkspace((prev) => ({
                ...prev,
                obs: { ...prev.obs, ...patch },
              }))
            }
            onUpdateDevice={(patch) =>
              setWorkspace((prev) => ({
                ...prev,
                device: { ...prev.device, ...patch },
              }))
            }
            onConnectObs={handleConnectObs}
            onDisconnectObs={handleDisconnectObs}
            onUpdateRules={(rules) =>
              setWorkspace((prev) => ({ ...prev, autoSwitchRules: rules }))
            }
          />
        )}
      </main>
    </div>
  );
}
