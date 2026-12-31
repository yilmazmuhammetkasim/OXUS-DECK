import React, { useState } from 'react';
import { Plug, Plus, Trash2, Unplug } from 'lucide-react';
import {
  AutoSwitchRule,
  DeviceSettings,
  ObsSettings,
  OxusProfile,
} from '../types/oxus';

interface ObsSystemViewProps {
  obs: ObsSettings;
  device: DeviceSettings;
  profiles: OxusProfile[];
  autoSwitchRules: AutoSwitchRule[];
  obsStatus: 'disconnected' | 'connecting' | 'connected' | 'error';
  obsStatusMessage: string;
  onUpdateObs: (patch: Partial<ObsSettings>) => void;
  onUpdateDevice: (patch: Partial<DeviceSettings>) => void;
  onConnectObs: () => void;
  onDisconnectObs: () => void;
  onUpdateRules: (rules: AutoSwitchRule[]) => void;
}

export const ObsSystemView: React.FC<ObsSystemViewProps> = ({
  obs,
  device,
  profiles,
  autoSwitchRules,
  obsStatus,
  obsStatusMessage,
  onUpdateObs,
  onUpdateDevice,
  onConnectObs,
  onDisconnectObs,
  onUpdateRules,
}) => {
  const [newScene, setNewScene] = useState('');
  const [newSource, setNewSource] = useState('');
  const [newAudio, setNewAudio] = useState('');
  const [newProc, setNewProc] = useState('');
  const [newHint, setNewHint] = useState('');
  const [newTargetProfile, setNewTargetProfile] = useState(profiles[0]?.id || '');

  const addItem = (
    field: 'scenes' | 'sources' | 'audioInputs',
    value: string,
    clear: () => void
  ) => {
    const trimmed = value.trim();
    if (!trimmed || obs[field].includes(trimmed)) return;
    onUpdateObs({ [field]: [...obs[field], trimmed] });
    clear();
  };

  const removeItem = (field: 'scenes' | 'sources' | 'audioInputs', value: string) => {
    if (obs[field].length <= 1) return;
    onUpdateObs({ [field]: obs[field].filter((v) => v !== value) });
  };

  const addRule = () => {
    if (!newProc.trim()) return;
    const rule: AutoSwitchRule = {
      id: `rule-${Date.now()}`,
      processName: newProc.trim(),
      windowHint: newHint.trim() || newProc.trim().replace(/\.exe$/i, ''),
      targetProfileId: newTargetProfile || profiles[0]?.id || '',
      enabled: true,
    };
    onUpdateRules([...autoSwitchRules, rule]);
    setNewProc('');
    setNewHint('');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#0D0F12]">
      <div className="max-w-[1160px] mx-auto px-6 py-8 flex flex-col gap-8">
        <div className="border-b border-[#222630] pb-5">
          <h1 className="text-xl font-semibold text-[#ECEFF4]">
            OBS Studio ve Windows Sistem Ayarları
          </h1>
          <p className="text-sm text-[#8B95A5] mt-1">
            OBS WebSocket v5 bağlantısını yapılandırın, sahne/ses adlarınızı tanımlayın ve çalışan oyuna göre otomatik profil geçiş kurallarını belirleyin.
          </p>
        </div>

        {/* OBS WebSocket v5 Card */}
        <section className="bg-[#14171C] border border-[#222630] rounded-xl p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-[#ECEFF4]">
                OBS WebSocket v5 Bağlantısı
              </h2>
              <p className="text-xs text-[#8B95A5] mt-0.5">{obsStatusMessage}</p>
            </div>
            <div className="flex items-center gap-2">
              {obsStatus === 'connected' ? (
                <button
                  type="button"
                  onClick={onDisconnectObs}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[#232832] hover:bg-[#2E3442] text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <Unplug className="w-3.5 h-3.5" />
                  Bağlantıyı Kes
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onConnectObs}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <Plug className="w-3.5 h-3.5" />
                  Canlı OBS’ye Bağlan
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#222630]">
            <label className="block">
              <span className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                OBS Sunucu Adresi
              </span>
              <input
                type="text"
                value={obs.host}
                onChange={(e) => onUpdateObs({ host: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                WebSocket Portu
              </span>
              <input
                type="number"
                value={obs.port}
                onChange={(e) => onUpdateObs({ port: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                OBS WebSocket Şifresi
              </span>
              <input
                type="password"
                value={obs.password}
                onChange={(e) => onUpdateObs({ password: e.target.value })}
                placeholder="Şifresiz ise boş bırakın"
                className="w-full px-3 py-2 text-sm font-mono bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
              />
            </label>
          </div>
        </section>

        {/* OBS Entity Lists (Scenes, Sources, Audio Inputs) */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {(
            [
              {
                key: 'scenes' as const,
                title: 'OBS Sahneleri',
                placeholder: 'Yeni sahne adı...',
                val: newScene,
                setVal: setNewScene,
              },
              {
                key: 'sources' as const,
                title: 'OBS Kaynakları (Sources)',
                placeholder: 'Yeni kaynak adı...',
                val: newSource,
                setVal: setNewSource,
              },
              {
                key: 'audioInputs' as const,
                title: 'OBS Ses Kanalları',
                placeholder: 'Yeni ses kanalı...',
                val: newAudio,
                setVal: setNewAudio,
              },
            ] as const
          ).map((group) => (
            <div
              key={group.key}
              className="bg-[#14171C] border border-[#222630] rounded-xl p-5 flex flex-col gap-3"
            >
              <h3 className="text-sm font-semibold text-[#ECEFF4]">{group.title}</h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={group.val}
                  onChange={(e) => group.setVal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      addItem(group.key, group.val, () => group.setVal(''));
                    }
                  }}
                  placeholder={group.placeholder}
                  className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
                />
                <button
                  type="button"
                  onClick={() => addItem(group.key, group.val, () => group.setVal(''))}
                  className="px-2.5 py-1.5 rounded-md bg-[#232832] hover:bg-[#2E3442] text-white shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="divide-y divide-[#1E222B]">
                {obs[group.key].map((item) => (
                  <div
                    key={item}
                    className="py-2 flex items-center justify-between gap-2 text-xs text-[#CBD5E1]"
                  >
                    <span className="truncate">{item}</span>
                    <button
                      type="button"
                      onClick={() => removeItem(group.key, item)}
                      className="text-[#6B7280] hover:text-[#EF4444] shrink-0"
                      title="Kaldır"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* Auto-Switch Rules Table */}
        <section className="bg-[#14171C] border border-[#222630] rounded-xl p-6 flex flex-col gap-5">
          <div>
            <h2 className="text-sm font-semibold text-[#ECEFF4]">
              Otomatik Profil Değiştirme (Auto-Switch)
            </h2>
            <p className="text-xs text-[#8B95A5] mt-0.5">
              Windows’ta belirtilen oyun veya uygulama öne geldiğinde tablet ekranı otomatik olarak ilgili profile geçer.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="text"
              value={newProc}
              onChange={(e) => setNewProc(e.target.value)}
              placeholder="İşlem adı (ör. valorant.exe)"
              className="sm:col-span-4 px-3 py-2 text-xs font-mono bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
            />
            <input
              type="text"
              value={newHint}
              onChange={(e) => setNewHint(e.target.value)}
              placeholder="Görünen ad (ör. VALORANT)"
              className="sm:col-span-3 px-3 py-2 text-xs bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
            />
            <select
              value={newTargetProfile}
              onChange={(e) => setNewTargetProfile(e.target.value)}
              className="sm:col-span-3 px-3 py-2 text-xs bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={addRule}
              className="sm:col-span-2 px-3 py-2 text-xs font-medium rounded-md bg-[#F97316] hover:bg-[#EA580C] text-white transition-colors whitespace-nowrap"
            >
              Kural Ekle
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#222630] text-xs text-[#7A8494]">
                  <th className="py-2.5 pr-4 font-medium">Uygulama / İşlem</th>
                  <th className="py-2.5 pr-4 font-medium">Pencere Adı</th>
                  <th className="py-2.5 pr-4 font-medium">Hedef Profil</th>
                  <th className="py-2.5 pr-4 font-medium">Durum</th>
                  <th className="py-2.5 text-right font-medium">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E222B] text-xs">
                {autoSwitchRules.map((rule) => {
                  const prof = profiles.find((p) => p.id === rule.targetProfileId);
                  return (
                    <tr key={rule.id} className="hover:bg-[#181C23]">
                      <td className="py-2.5 pr-4 font-mono text-[#ECEFF4]">
                        {rule.processName}
                      </td>
                      <td className="py-2.5 pr-4 text-[#CBD5E1]">{rule.windowHint}</td>
                      <td className="py-2.5 pr-4 text-[#ECEFF4] font-medium">
                        {prof?.name || 'Silinmiş Profil'}
                      </td>
                      <td className="py-2.5 pr-4">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={rule.enabled}
                            onChange={(e) =>
                              onUpdateRules(
                                autoSwitchRules.map((r) =>
                                  r.id === rule.id
                                    ? { ...r, enabled: e.target.checked }
                                    : r
                                )
                              )
                            }
                            className="accent-[#F97316]"
                          />
                          <span className={rule.enabled ? 'text-[#22C55E]' : 'text-[#7A8494]'}>
                            {rule.enabled ? 'Aktif' : 'Pasif'}
                          </span>
                        </label>
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateRules(autoSwitchRules.filter((r) => r.id !== rule.id))
                          }
                          className="text-[#6B7280] hover:text-[#EF4444]"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Windows Tray & Startup Options */}
        <section className="bg-[#14171C] border border-[#222630] rounded-xl p-6 flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-[#ECEFF4]">
            Windows Masaüstü Uygulama Davranışı
          </h2>
          <label className="flex items-center justify-between gap-4 py-1.5 cursor-pointer">
            <div>
              <div className="text-sm text-[#ECEFF4]">Windows Başlangıcında Otomatik Çalıştır</div>
              <div className="text-xs text-[#8B95A5]">
                Bilgisayar açıldığında OXUS DECK PC sunucusu otomatik devreye girer.
              </div>
            </div>
            <input
              type="checkbox"
              checked={device.startWithWindows}
              onChange={(e) => onUpdateDevice({ startWithWindows: e.target.checked })}
              className="w-4 h-4 accent-[#F97316]"
            />
          </label>
          <label className="flex items-center justify-between gap-4 py-1.5 cursor-pointer">
            <div>
              <div className="text-sm text-[#ECEFF4]">Sistem Tepsisine (System Tray) Küçült</div>
              <div className="text-xs text-[#8B95A5]">
                Pencere kapatıldığında program görev çubuğu köşesinde sessizce çalışmaya devam eder.
              </div>
            </div>
            <input
              type="checkbox"
              checked={device.minimizeToTray}
              onChange={(e) => onUpdateDevice({ minimizeToTray: e.target.checked })}
              className="w-4 h-4 accent-[#F97316]"
            />
          </label>
        </section>
      </div>
    </div>
  );
};
