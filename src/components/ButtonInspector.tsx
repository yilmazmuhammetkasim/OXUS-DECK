import React, { useState } from 'react';
import { Copy, Image as ImageIcon, Plus, Trash2, Upload, Volume2, Keyboard, X } from 'lucide-react';
import {
  ActionType,
  BuiltinSoundId,
  DeckButton,
  IconKey,
  MacroStep,
  MediaCommand,
  ObsSettings,
  OxusPage,
  SystemCommand,
} from '../types/oxus';
import {
  ACTION_CATALOG,
  BUILTIN_SOUNDS,
  STUDIO_COLORS,
} from '../data/defaultWorkspace';
import { ICON_OPTIONS, OxusIcon } from './OxusIcon';
import { playBuiltinSound, playCustomSound } from '../utils/soundEngine';

interface ButtonInspectorProps {
  selectedSlot: number;
  button: DeckButton | null;
  obsSettings: ObsSettings;
  pages: OxusPage[];
  onCreateButton: (slotIndex: number, actionType: ActionType) => void;
  onUpdateButton: (updated: DeckButton) => void;
  onDeleteButton: (slotIndex: number) => void;
  onDuplicateButton: (btn: DeckButton) => void;
}

export const ButtonInspector: React.FC<ButtonInspectorProps> = ({
  selectedSlot,
  button,
  obsSettings,
  pages,
  onCreateButton,
  onUpdateButton,
  onDeleteButton,
  onDuplicateButton,
}) => {
  const [capturingHotkey, setCapturingHotkey] = useState(false);

  if (!button) {
    return (
      <aside className="w-[330px] shrink-0 border-l border-[#222630] bg-[#14171C] flex flex-col overflow-y-auto">
        <div className="px-5 py-4 border-b border-[#222630]">
          <h2 className="text-sm font-semibold text-[#ECEFF4]">
            Boş Slot · #{selectedSlot + 1}
          </h2>
          <p className="text-xs text-[#8B95A5] mt-1">
            Bu slota hızlıca yeni bir aksiyon atayın veya sol panelden sürükleyip bırakın.
          </p>
        </div>

        <div className="p-4 flex flex-col gap-2">
          {ACTION_CATALOG.map((item) => (
            <button
              key={item.actionType}
              type="button"
              onClick={() => onCreateButton(selectedSlot, item.actionType)}
              className="flex items-center gap-3 p-2.5 rounded-lg border border-[#242934] bg-[#181C23] hover:border-[#F97316] text-left transition-colors"
            >
              <div
                className="w-8 h-8 rounded-md flex items-center justify-center shrink-0"
                style={{ backgroundColor: item.defaultColor }}
              >
                <OxusIcon name={item.defaultIcon} className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#ECEFF4] truncate">{item.name}</div>
                <div className="text-[11px] text-[#8B95A5] truncate">{item.description}</div>
              </div>
            </button>
          ))}
        </div>
      </aside>
    );
  }

  const updateField = <K extends keyof DeckButton>(key: K, value: DeckButton[K]) => {
    onUpdateButton({ ...button, [key]: value });
  };

  const handleHotkeyKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!capturingHotkey) return;
    e.preventDefault();
    const parts: string[] = [];
    if (e.ctrlKey) parts.push('Ctrl');
    if (e.shiftKey) parts.push('Shift');
    if (e.altKey) parts.push('Alt');
    if (e.metaKey) parts.push('Win');

    const key = e.key;
    if (!['Control', 'Shift', 'Alt', 'Meta'].includes(key)) {
      parts.push(key.length === 1 ? key.toUpperCase() : key);
      const combo = parts.join('+');
      onUpdateButton({
        ...button,
        hotkey: combo,
        sublabel: combo,
      });
      setCapturingHotkey(false);
    }
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateButton({
          ...button,
          soundId: 'custom',
          customSoundName: file.name,
          customSoundDataUrl: reader.result,
          sublabel: file.name.replace(/\.[^/.]+$/, '').slice(0, 14),
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      try {
        const targetSize = 160;
        const canvas = document.createElement('canvas');
        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#0D0F12';
          ctx.fillRect(0, 0, targetSize, targetSize);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';

          // Center-crop (cover) so any aspect ratio fills the keycap cleanly
          const minSide = Math.min(img.width, img.height);
          const sx = Math.floor((img.width - minSide) / 2);
          const sy = Math.floor((img.height - minSide) / 2);
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, targetSize, targetSize);

          const optimizedDataUrl = canvas.toDataURL('image/jpeg', 0.82);
          onUpdateButton({
            ...button,
            backgroundImage: optimizedDataUrl,
          });
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
    };
    img.src = objectUrl;
  };

  const addMacroStep = () => {
    const steps = button.macroSteps || [];
    const newStep: MacroStep = {
      id: `step-${Date.now()}`,
      actionType: 'obs_scene',
      label: `Sahne: ${obsSettings.scenes[0] || 'Oyun'}`,
      delayMs: steps.length === 0 ? 0 : 250,
      payload: { obsSceneName: obsSettings.scenes[0] || 'Oyun' },
    };
    const nextSteps = [...steps, newStep];
    onUpdateButton({
      ...button,
      macroSteps: nextSteps,
      sublabel: `${nextSteps.length} Adım`,
    });
  };

  const removeMacroStep = (stepId: string) => {
    const nextSteps = (button.macroSteps || []).filter((s) => s.id !== stepId);
    onUpdateButton({
      ...button,
      macroSteps: nextSteps,
      sublabel: `${nextSteps.length} Adım`,
    });
  };

  const updateMacroStep = (stepId: string, patch: Partial<MacroStep>) => {
    const nextSteps = (button.macroSteps || []).map((s) =>
      s.id === stepId ? { ...s, ...patch } : s
    );
    updateField('macroSteps', nextSteps);
  };

  return (
    <aside className="w-[330px] shrink-0 border-l border-[#222630] bg-[#14171C] flex flex-col overflow-y-auto">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#222630] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[#ECEFF4] truncate">
            Tuş Denetçisi · Slot #{selectedSlot + 1}
          </h2>
          <p className="text-xs text-[#8B95A5] truncate mt-0.5">
            {ACTION_CATALOG.find((a) => a.actionType === button.actionType)?.name || button.actionType}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            title="Tuşu boş slota kopyala"
            onClick={() => onDuplicateButton(button)}
            className="p-2 rounded-md text-[#9AA4B2] hover:text-white hover:bg-[#232832] transition-colors"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Tuşu temizle"
            onClick={() => onDeleteButton(selectedSlot)}
            className="p-2 rounded-md text-[#9AA4B2] hover:text-[#EF4444] hover:bg-[#232832] transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-5">
        {/* Labels */}
        <div className="grid grid-cols-1 gap-3">
          <label className="block">
            <span className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Tuş Başlığı</span>
            <input
              type="text"
              value={button.label}
              onChange={(e) => updateField('label', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
            />
          </label>
          <label className="block">
            <span className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Alt Etiket</span>
            <input
              type="text"
              value={button.sublabel || ''}
              onChange={(e) => updateField('sublabel', e.target.value)}
              placeholder="İsteğe bağlı kısa bilgi"
              className="w-full px-3 py-2 text-xs bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
            />
          </label>
        </div>

        {/* Action Type Selector */}
        <label className="block">
          <span className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Aksiyon Türü</span>
          <select
            value={button.actionType}
            onChange={(e) => updateField('actionType', e.target.value as ActionType)}
            className="w-full px-3 py-2 text-xs bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
          >
            {ACTION_CATALOG.map((item) => (
              <option key={item.actionType} value={item.actionType}>
                {item.category} — {item.name}
              </option>
            ))}
          </select>
        </label>

        {/* Action-Specific Controls */}
        <div className="pt-4 border-t border-[#222630] flex flex-col gap-3">
          {button.actionType === 'obs_scene' && (
            <label className="block">
              <span className="block text-xs font-medium text-[#CBD5E1] mb-1.5">OBS Sahne Adı</span>
              <select
                value={button.obsSceneName || obsSettings.scenes[0] || ''}
                onChange={(e) => updateField('obsSceneName', e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
              >
                {obsSettings.scenes.map((sc) => (
                  <option key={sc} value={sc}>
                    {sc}
                  </option>
                ))}
              </select>
            </label>
          )}

          {button.actionType === 'obs_audio_mute' && (
            <label className="block">
              <span className="block text-xs font-medium text-[#CBD5E1] mb-1.5">OBS Ses Kanalı</span>
              <select
                value={button.obsAudioInput || obsSettings.audioInputs[0] || ''}
                onChange={(e) => updateField('obsAudioInput', e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
              >
                {obsSettings.audioInputs.map((inp) => (
                  <option key={inp} value={inp}>
                    {inp}
                  </option>
                ))}
              </select>
            </label>
          )}

          {button.actionType === 'obs_source_toggle' && (
            <>
              <label className="block">
                <span className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Hedef Kaynak (Source)</span>
                <select
                  value={button.obsSourceName || obsSettings.sources[0] || ''}
                  onChange={(e) => updateField('obsSourceName', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
                >
                  {obsSettings.sources.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Bulunduğu Sahne</span>
                <select
                  value={button.obsSceneName || obsSettings.scenes[0] || ''}
                  onChange={(e) => updateField('obsSceneName', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
                >
                  {obsSettings.scenes.map((sc) => (
                    <option key={sc} value={sc}>
                      {sc}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}

          {button.actionType === 'soundboard_play' && (
            <div className="flex flex-col gap-3">
              <label className="block">
                <span className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Efekt Sesi</span>
                <select
                  value={button.soundId || 'airhorn'}
                  onChange={(e) => updateField('soundId', e.target.value as BuiltinSoundId | 'custom')}
                  className="w-full px-3 py-2 text-xs bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
                >
                  {BUILTIN_SOUNDS.map((snd) => (
                    <option key={snd.id} value={snd.id}>
                      {snd.name} ({snd.duration})
                    </option>
                  ))}
                  {button.customSoundDataUrl && (
                    <option value="custom">Özel: {button.customSoundName}</option>
                  )}
                </select>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (button.soundId === 'custom' && button.customSoundDataUrl) {
                      playCustomSound(button.customSoundDataUrl, button.soundVolume ?? 85);
                    } else {
                      playBuiltinSound(
                        (button.soundId && button.soundId !== 'custom'
                          ? button.soundId
                          : 'airhorn') as BuiltinSoundId,
                        button.soundVolume ?? 85
                      );
                    }
                  }}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-[#232832] hover:bg-[#2E3442] text-white transition-colors"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Sesi Dinle
                </button>
                <label className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#2E3442] hover:border-[#F97316] text-[#CBD5E1] cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  MP3/WAV Yükle
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <label className="block">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#CBD5E1]">Efekt Ses Düzeyi</span>
                  <span className="font-mono tabular-nums text-[#9AA4B2]">
                    %{button.soundVolume ?? 85}
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={button.soundVolume ?? 85}
                  onChange={(e) => updateField('soundVolume', Number(e.target.value))}
                  className="w-full accent-[#F97316]"
                />
              </label>
            </div>
          )}

          {button.actionType === 'media_control' && (
            <label className="block">
              <span className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Windows Medya Komutu</span>
              <select
                value={button.mediaCommand || 'play_pause'}
                onChange={(e) => updateField('mediaCommand', e.target.value as MediaCommand)}
                className="w-full px-3 py-2 text-xs bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
              >
                <option value="play_pause">Oynat / Duraklat</option>
                <option value="next">Sonraki Parça</option>
                <option value="prev">Önceki Parça</option>
                <option value="vol_up">Sistem Sesini Artır (+5%)</option>
                <option value="vol_down">Sistem Sesini Azalt (-5%)</option>
                <option value="vol_mute">Sistem Sesini Sustur</option>
              </select>
            </label>
          )}

          {button.actionType === 'pc_hotkey' && (
            <div>
              <span className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                Klavye Kısayolu (Hotkey)
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly={capturingHotkey}
                  value={capturingHotkey ? 'Tuş kombinasyonuna basın...' : button.hotkey || ''}
                  onKeyDown={handleHotkeyKeyDown}
                  onChange={(e) => updateField('hotkey', e.target.value)}
                  onBlur={() => setCapturingHotkey(false)}
                  className={`flex-1 px-3 py-2 text-xs font-mono rounded-md border focus:outline-none ${
                    capturingHotkey
                      ? 'bg-[#F97316]/15 border-[#F97316] text-[#F97316]'
                      : 'bg-[#0D0F12] border-[#282E3A] text-[#ECEFF4]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setCapturingHotkey((v) => !v)}
                  className="px-3 py-2 text-xs font-medium rounded-md bg-[#232832] hover:bg-[#2E3442] text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Keyboard className="w-3.5 h-3.5" />
                  {capturingHotkey ? 'İptal' : 'Kaydet'}
                </button>
              </div>
            </div>
          )}

          {button.actionType === 'pc_launch' && (
            <label className="block">
              <span className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                Uygulama Adı, Dosya Yolu veya URL
              </span>
              <input
                type="text"
                value={button.launchTarget || ''}
                onChange={(e) => updateField('launchTarget', e.target.value)}
                placeholder="spotify.exe veya https://twitch.tv"
                className="w-full px-3 py-2 text-xs font-mono bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
              />
            </label>
          )}

          {button.actionType === 'pc_system' && (
            <label className="block">
              <span className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Sistem İşlemi</span>
              <select
                value={button.systemCommand || 'screenshot'}
                onChange={(e) => updateField('systemCommand', e.target.value as SystemCommand)}
                className="w-full px-3 py-2 text-xs bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
              >
                <option value="screenshot">Ekran Görüntüsü Al</option>
                <option value="show_desktop">Masaüstünü Göster (Win+D)</option>
                <option value="lock_pc">Bilgisayarı Kilitle</option>
                <option value="mute_mic_win">Windows Mikrofon Sustur</option>
              </select>
            </label>
          )}

          {button.actionType === 'page_switch' && (
            <label className="block">
              <span className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Hedef Sayfa</span>
              <select
                value={button.targetPageId || pages[0]?.id || ''}
                onChange={(e) => updateField('targetPageId', e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
              >
                {pages.map((pg) => (
                  <option key={pg.id} value={pg.id}>
                    {pg.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {button.actionType === 'macro' && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#CBD5E1]">Makro Adımları</span>
                <button
                  type="button"
                  onClick={addMacroStep}
                  className="flex items-center gap-1 text-xs font-medium text-[#F97316] hover:text-[#FB923C]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adım Ekle
                </button>
              </div>
              <div className="flex flex-col gap-2">
                {(button.macroSteps || []).map((step, idx) => (
                  <div
                    key={step.id}
                    className="p-2.5 rounded-md bg-[#0D0F12] border border-[#242934] flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-[#7A8494]">
                        #{idx + 1}
                      </span>
                      <input
                        type="text"
                        value={step.label}
                        onChange={(e) => updateMacroStep(step.id, { label: e.target.value })}
                        className="flex-1 bg-transparent text-xs text-[#ECEFF4] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => removeMacroStep(step.id)}
                        className="text-[#6B7280] hover:text-[#EF4444]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={step.actionType}
                        onChange={(e) =>
                          updateMacroStep(step.id, {
                            actionType: e.target.value as MacroStep['actionType'],
                          })
                        }
                        className="flex-1 px-2 py-1 text-[11px] bg-[#161920] border border-[#282E3A] rounded text-[#CBD5E1]"
                      >
                        <option value="obs_scene">OBS Sahne</option>
                        <option value="obs_audio_mute">OBS Ses Sustur</option>
                        <option value="obs_stream_toggle">Yayın Aç/Kapa</option>
                        <option value="soundboard_play">Ses Efekti</option>
                        <option value="media_control">Medya Oynat/Duraklat</option>
                        <option value="pc_hotkey">Klavye Kısayolu</option>
                      </select>
                      <div className="flex items-center gap-1 shrink-0">
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          step={50}
                          value={step.delayMs}
                          onChange={(e) =>
                            updateMacroStep(step.id, { delayMs: Number(e.target.value) })
                          }
                          className="w-16 px-2 py-1 text-[11px] font-mono tabular-nums bg-[#161920] border border-[#282E3A] rounded text-[#ECEFF4]"
                        />
                        <span className="text-[10px] font-mono text-[#7A8494]">ms</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Double-Tap Safety Lock */}
          <label className="flex items-center justify-between gap-3 pt-2 cursor-pointer">
            <div>
              <div className="text-xs font-medium text-[#CBD5E1]">Çift Dokunma Koruması</div>
              <div className="text-[11px] text-[#7A8494]">
                Yanlışlıkla basmayı önlemek için 2.5 sn içinde onay ister
              </div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(button.requireDoubleTap)}
              onChange={(e) => updateField('requireDoubleTap', e.target.checked)}
              className="w-4 h-4 accent-[#F97316]"
            />
          </label>
        </div>

        {/* Studio Color Swatches */}
        <div className="pt-4 border-t border-[#222630]">
          <span className="block text-xs font-medium text-[#CBD5E1] mb-2">Tuş Rengi</span>
          <div className="grid grid-cols-8 gap-2">
            {STUDIO_COLORS.map((swatch) => {
              const active = button.color.toLowerCase() === swatch.hex.toLowerCase();
              return (
                <button
                  key={swatch.id}
                  type="button"
                  title={swatch.name}
                  onClick={() => updateField('color', swatch.hex)}
                  className={`h-7 rounded-md border transition-transform ${
                    active ? 'border-white scale-105' : 'border-white/15 hover:scale-105'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              );
            })}
          </div>
        </div>

        {/* Custom Key Background Image (auto-resized to 160x160) */}
        <div className="pt-4 border-t border-[#222630] flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#CBD5E1]">Tuş Arka Plan Resmi</span>
            {button.backgroundImage && (
              <button
                type="button"
                onClick={() =>
                  onUpdateButton({
                    ...button,
                    backgroundImage: undefined,
                    hideIcon: false,
                    hideLabel: false,
                  })
                }
                className="flex items-center gap-1 text-[11px] text-[#9AA4B2] hover:text-[#EF4444] transition-colors"
              >
                <X className="w-3 h-3" />
                Kaldır
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-lg border border-[#282E3A] bg-[#0D0F12] overflow-hidden shrink-0 flex items-center justify-center">
              {button.backgroundImage ? (
                <img
                  src={button.backgroundImage}
                  alt="Tuş arka planı"
                  className="w-full h-full object-cover"
                />
              ) : (
                <ImageIcon className="w-5 h-5 text-[#4B5563]" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#232832] hover:bg-[#2E3442] text-white cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" />
                {button.backgroundImage ? 'Resmi Değiştir' : 'Bilgisayardan Resim Seç'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
              <p className="text-[11px] text-[#7A8494] mt-1">
                Otomatik 160×160 px boyutuna küçültülür.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 pt-1">
            <label className="flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={!button.hideIcon}
                onChange={(e) => updateField('hideIcon', !e.target.checked)}
                className="w-3.5 h-3.5 accent-[#F97316]"
              />
              İkonu Göster
            </label>
            <label className="flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={!button.hideLabel}
                onChange={(e) => updateField('hideLabel', !e.target.checked)}
                className="w-3.5 h-3.5 accent-[#F97316]"
              />
              Yazıyı Göster
            </label>
          </div>
        </div>

        {/* Icon Selector */}
        <div className="pt-4 border-t border-[#222630]">
          <span className="block text-xs font-medium text-[#CBD5E1] mb-2">İkon Seçimi</span>
          <div className="grid grid-cols-6 gap-1.5">
            {ICON_OPTIONS.map((ic) => {
              const active = button.icon === ic.key;
              return (
                <button
                  key={ic.key}
                  type="button"
                  title={ic.label}
                  onClick={() => updateField('icon', ic.key as IconKey)}
                  className={`h-9 rounded-md flex items-center justify-center border transition-colors ${
                    active
                      ? 'bg-[#F97316] border-[#F97316] text-white'
                      : 'bg-[#0D0F12] border-[#242934] text-[#9AA4B2] hover:text-white hover:border-[#3A4150]'
                  }`}
                >
                  <OxusIcon name={ic.key} className="w-4 h-4" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
};
