import React, { useState } from 'react';
import { Play, Pencil, Plus, Trash2, Volume2 } from 'lucide-react';
import {
  ActionLogEntry,
  ActionType,
  DeckButton,
  GridPreset,
  GridPresetId,
  ObsLiveState,
  OxusPage,
} from '../types/oxus';
import { GRID_PRESETS } from '../data/defaultWorkspace';
import { OxusIcon } from './OxusIcon';

interface DeckCanvasProps {
  profileName: string;
  gridPresetId: GridPresetId;
  pages: OxusPage[];
  activePage: OxusPage;
  selectedSlot: number;
  mode: 'edit' | 'test';
  liveState: ObsLiveState;
  doubleTapPendingId: string | null;
  actionLog: ActionLogEntry[];
  onChangeMode: (mode: 'edit' | 'test') => void;
  onChangeGridPreset: (presetId: GridPresetId) => void;
  onSelectPage: (pageId: string) => void;
  onSelectSlot: (slotIndex: number) => void;
  onTriggerButton: (btn: DeckButton) => void;
  onSwapSlots: (fromSlot: number, toSlot: number) => void;
  onDropActionOnSlot: (slotIndex: number, actionType: ActionType) => void;
  onClearLog: () => void;
}

function formatTimer(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

export const DeckCanvas: React.FC<DeckCanvasProps> = ({
  profileName,
  gridPresetId,
  pages,
  activePage,
  selectedSlot,
  mode,
  liveState,
  doubleTapPendingId,
  actionLog,
  onChangeMode,
  onChangeGridPreset,
  onSelectPage,
  onSelectSlot,
  onTriggerButton,
  onSwapSlots,
  onDropActionOnSlot,
  onClearLog,
}) => {
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);
  const [draggingSlot, setDraggingSlot] = useState<number | null>(null);

  const preset: GridPreset =
    GRID_PRESETS.find((g) => g.id === gridPresetId) || GRID_PRESETS[0];
  const totalSlots = preset.cols * preset.rows;

  const slotMap = new Map<number, DeckButton>();
  activePage.buttons.forEach((b) => {
    slotMap.set(b.slotIndex, b);
  });

  const handleDragStart = (e: React.DragEvent, slotIndex: number) => {
    if (mode !== 'edit') return;
    setDraggingSlot(slotIndex);
    e.dataTransfer.setData('application/x-oxus-slot', String(slotIndex));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, slotIndex: number) => {
    if (mode !== 'edit') return;
    e.preventDefault();
    if (dragOverSlot !== slotIndex) {
      setDragOverSlot(slotIndex);
    }
  };

  const handleDrop = (e: React.DragEvent, targetSlot: number) => {
    e.preventDefault();
    setDragOverSlot(null);
    setDraggingSlot(null);
    if (mode !== 'edit') return;

    const actionType = e.dataTransfer.getData('application/x-oxus-action') as ActionType;
    if (actionType) {
      onDropActionOnSlot(targetSlot, actionType);
      return;
    }

    const fromSlotStr = e.dataTransfer.getData('application/x-oxus-slot');
    if (fromSlotStr !== '') {
      const fromSlot = Number(fromSlotStr);
      if (!Number.isNaN(fromSlot) && fromSlot !== targetSlot) {
        onSwapSlots(fromSlot, targetSlot);
      }
    }
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col bg-[#0D0F12] overflow-y-auto">
      {/* Workspace toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-3.5 border-b border-[#222630] bg-[#111419]">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-sm font-semibold text-[#ECEFF4] truncate">{profileName}</span>
          <span className="text-[#4B5563]" aria-hidden="true">/</span>
          <span className="text-sm text-[#9AA4B2] truncate">{activePage.name}</span>
          <span className="text-[#4B5563]" aria-hidden="true">·</span>
          <span className="text-xs font-mono tabular-nums text-[#7A8494]">
            {preset.resolution} ({preset.cols}×{preset.rows})
          </span>
        </div>

        <div className="flex items-center gap-3">
          {/* Grid Preset selector */}
          <div className="flex items-center bg-[#0D0F12] p-0.5 rounded-md border border-[#262B35]">
            {GRID_PRESETS.map((gp) => (
              <button
                key={gp.id}
                type="button"
                onClick={() => onChangeGridPreset(gp.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  gp.id === gridPresetId
                    ? 'bg-[#232832] text-[#ECEFF4]'
                    : 'text-[#8B95A5] hover:text-[#ECEFF4]'
                }`}
              >
                {gp.cols}×{gp.rows}
              </button>
            ))}
          </div>

          {/* Edit vs Live Test mode switch */}
          <div className="flex items-center bg-[#0D0F12] p-0.5 rounded-md border border-[#262B35]">
            <button
              type="button"
              onClick={() => onChangeMode('edit')}
              className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                mode === 'edit'
                  ? 'bg-[#F97316] text-white'
                  : 'text-[#8B95A5] hover:text-[#ECEFF4]'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              Düzenle
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('test')}
              className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                mode === 'test'
                  ? 'bg-[#16A34A] text-white'
                  : 'text-[#8B95A5] hover:text-[#ECEFF4]'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              Canlı Test
            </button>
          </div>
        </div>
      </div>

      {/* Main Tablet Hardware Frame Area */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-6 gap-5">
        {/* Universal Tablet Hardware Bezel */}
        <div className="w-full max-w-[920px] bg-[#161920] border border-[#2A303C] rounded-[22px] p-4 sm:p-5">
          {/* Bezel top hardware detail */}
          <div className="flex items-center justify-between px-2 pb-3 text-[11px] text-[#7A8494]">
            <span>OXUS DECK · {preset.name} ({preset.cols}×{preset.rows})</span>
            <div className="flex items-center gap-3 font-mono tabular-nums">
              <span>PC Ses: %{liveState.pcVolume}</span>
              <span aria-hidden="true">·</span>
              <span>{liveState.mediaPlaying ? `Çalıyor: ${liveState.currentTrack}` : 'Medya Duraklatıldı'}</span>
            </div>
          </div>

          {/* 1024x600 Tablet Screen Viewport */}
          <div
            className="w-full bg-[#0A0C0F] border border-[#262B35] rounded-xl p-3 flex flex-col gap-3"
            style={{ aspectRatio: '1024 / 600' }}
          >
            {/* Tablet In-App Top Status & Page Bar */}
            <div className="flex items-center justify-between gap-3 pb-2 border-b border-[#1D212A] shrink-0">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {pages.map((pg) => {
                  const isActive = pg.id === activePage.id;
                  return (
                    <button
                      key={pg.id}
                      type="button"
                      onClick={() => onSelectPage(pg.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-[#F97316] text-white'
                          : 'bg-[#161920] text-[#9AA4B2] hover:text-white'
                      }`}
                    >
                      {pg.name}
                    </button>
                  );
                })}
              </div>

              {/* Real Live Broadcast Telemetry (strictly active state) */}
              <div className="flex items-center gap-3 text-xs font-mono tabular-nums shrink-0">
                <span className="text-[#9AA4B2]">
                  Sahne: <strong className="text-[#ECEFF4] font-medium">{liveState.currentScene}</strong>
                </span>
                {liveState.streaming && (
                  <span className="text-[#EF4444] font-semibold">
                    CANLI {formatTimer(liveState.streamSeconds)}
                  </span>
                )}
                {liveState.recording && (
                  <span className="text-[#F59E0B] font-semibold">
                    KAYIT {formatTimer(liveState.recordSeconds)}
                  </span>
                )}
              </div>
            </div>

            {/* Tactile Deck Button Grid */}
            <div
              className="flex-1 grid gap-2.5 min-h-0"
              style={{
                gridTemplateColumns: `repeat(${preset.cols}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${preset.rows}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: totalSlots }).map((_, slotIndex) => {
                const btn = slotMap.get(slotIndex);
                const isSelected = mode === 'edit' && selectedSlot === slotIndex;
                const isDragOver = dragOverSlot === slotIndex;

                // Evaluate live visual state for OBS / Audio / Stream / Record
                const isActiveScene =
                  btn?.actionType === 'obs_scene' &&
                  btn.obsSceneName === liveState.currentScene;
                const isMutedAudio =
                  btn?.actionType === 'obs_audio_mute' &&
                  Boolean(btn.obsAudioInput && liveState.mutedInputs[btn.obsAudioInput]);
                const isHiddenSource =
                  btn?.actionType === 'obs_source_toggle' &&
                  Boolean(btn.obsSourceName && liveState.hiddenSources[btn.obsSourceName]);
                const isLiveStreamActive =
                  btn?.actionType === 'obs_stream_toggle' && liveState.streaming;
                const isRecordActive =
                  btn?.actionType === 'obs_record_toggle' && liveState.recording;
                const isDoubleTapArmed = Boolean(btn && doubleTapPendingId === btn.id);

                if (!btn) {
                  return (
                    <button
                      key={slotIndex}
                      type="button"
                      onClick={() => onSelectSlot(slotIndex)}
                      onDragOver={(e) => handleDragOver(e, slotIndex)}
                      onDragLeave={() => setDragOverSlot(null)}
                      onDrop={(e) => handleDrop(e, slotIndex)}
                      className={`group rounded-lg border flex flex-col items-center justify-center gap-1 transition-colors ${
                        isDragOver
                          ? 'border-[#F97316] bg-[#F97316]/10'
                          : isSelected
                          ? 'border-[#F97316] bg-[#161920]'
                          : 'border-[#1E222B] bg-[#111419] hover:border-[#2E3442]'
                      }`}
                    >
                      <Plus className="w-4 h-4 text-[#4B5563] group-hover:text-[#9AA4B2]" />
                      <span className="text-[11px] text-[#5B6474] font-mono tabular-nums">
                        Slot {slotIndex + 1}
                      </span>
                    </button>
                  );
                }

                // Compute surface fill for tactile feedback
                let surfaceColor = btn.color;
                if (isMutedAudio || isHiddenSource) {
                  surfaceColor = '#991B1B';
                } else if (isDoubleTapArmed) {
                  surfaceColor = '#D97706';
                }

                let statusText = btn.sublabel || '';
                if (isDoubleTapArmed) statusText = 'ONAYLA · TEKRAR BAS';
                else if (isActiveScene) statusText = 'AKTİF SAHNE';
                else if (isMutedAudio) statusText = 'SUSTURULDU';
                else if (isHiddenSource) statusText = 'GİZLENDİ';
                else if (isLiveStreamActive) statusText = `CANLI · ${formatTimer(liveState.streamSeconds)}`;
                else if (isRecordActive) statusText = `KAYIT · ${formatTimer(liveState.recordSeconds)}`;

                return (
                  <button
                    key={slotIndex}
                    type="button"
                    draggable={mode === 'edit'}
                    onDragStart={(e) => handleDragStart(e, slotIndex)}
                    onDragOver={(e) => handleDragOver(e, slotIndex)}
                    onDragLeave={() => setDragOverSlot(null)}
                    onDrop={(e) => handleDrop(e, slotIndex)}
                    onClick={() => {
                      if (mode === 'test') {
                        onTriggerButton(btn);
                      } else {
                        onSelectSlot(slotIndex);
                      }
                    }}
                    className={`oxus-keycap relative rounded-lg p-2.5 flex flex-col items-center justify-center text-center gap-1.5 border select-none overflow-hidden ${
                      draggingSlot === slotIndex ? 'opacity-50' : 'opacity-100'
                    } ${
                      isDragOver
                        ? 'border-[#F97316] ring-2 ring-[#F97316]/60'
                        : isSelected
                        ? 'border-[#F97316] ring-2 ring-[#F97316]/40'
                        : isActiveScene
                        ? 'border-[#22C55E] ring-1 ring-[#22C55E]'
                        : isLiveStreamActive || isRecordActive
                        ? 'border-white/70'
                        : 'border-white/10 hover:border-white/25'
                    }`}
                    style={{ backgroundColor: surfaceColor }}
                  >
                    {btn.backgroundImage && (
                      <>
                        <img
                          src={btn.backgroundImage}
                          alt=""
                          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                        />
                        <div
                          className="absolute inset-0 pointer-events-none"
                          style={{
                            backgroundColor:
                              isMutedAudio || isHiddenSource
                                ? 'rgba(153, 27, 27, 0.62)'
                                : isDoubleTapArmed
                                ? 'rgba(217, 119, 6, 0.62)'
                                : btn.hideIcon && btn.hideLabel
                                ? 'rgba(0, 0, 0, 0.12)'
                                : 'rgba(0, 0, 0, 0.45)',
                          }}
                        />
                      </>
                    )}
                    {!btn.hideIcon && (
                      <OxusIcon
                        name={isMutedAudio ? 'mic_off' : btn.icon}
                        className="relative z-10 w-6 h-6 text-white shrink-0"
                      />
                    )}
                    {!btn.hideLabel && (
                      <div className="relative z-10 w-full min-w-0">
                        <div className="text-xs sm:text-[13px] font-semibold text-white truncate leading-tight">
                          {btn.label}
                        </div>
                        {statusText && (
                          <div className="text-[10px] font-mono tabular-nums text-white/85 truncate mt-0.5">
                            {statusText}
                          </div>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Helper hint row under bezel */}
          <div className="flex items-center justify-between pt-3 px-1 text-xs text-[#8B95A5]">
            <span>
              {mode === 'edit'
                ? 'Düzenleme Modu: Sol kütüphaneden aksiyon sürükleyin veya tuşların yerini sürükleyip değiştirin.'
                : 'Canlı Test Modu: Tuşlara basarak OBS simülasyonunu, makroları ve gerçek Soundboard seslerini deneyin.'}
            </span>
            {mode === 'test' && (
              <span className="flex items-center gap-1.5 text-[#9AA4B2] shrink-0">
                <Volume2 className="w-3.5 h-3.5" />
                Ses motoru hazır
              </span>
            )}
          </div>
        </div>

        {/* Clean Action History Log (only visible when commands have been tested) */}
        <div className="w-full max-w-[920px] border border-[#222630] bg-[#111419] rounded-lg px-4 py-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[#CBD5E1]">Son Tetiklenen Komutlar</span>
            {actionLog.length > 0 && (
              <button
                type="button"
                onClick={onClearLog}
                className="flex items-center gap-1 text-xs text-[#7A8494] hover:text-[#ECEFF4] transition-colors"
              >
                <Trash2 className="w-3 h-3" />
                Temizle
              </button>
            )}
          </div>
          {actionLog.length === 0 ? (
            <p className="text-xs text-[#6B7280]">
              Komutları denemek için üstten Canlı Test moduna geçip tablet ekranındaki tuşlara dokunun.
            </p>
          ) : (
            <div className="divide-y divide-[#1E222B]">
              {actionLog.slice(0, 4).map((entry) => (
                <div
                  key={entry.id}
                  className="py-1.5 flex items-center justify-between gap-4 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono tabular-nums text-[#6B7280] shrink-0">
                      {entry.timestamp}
                    </span>
                    <span className="font-medium text-[#ECEFF4] truncate">{entry.label}</span>
                    <span className="text-[#8B95A5] truncate">{entry.detail}</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#7A8494] shrink-0">
                    {entry.source === 'obs_live' ? 'OBS Canlı' : 'Simülatör'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
