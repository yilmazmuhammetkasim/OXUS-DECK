import React, { useState } from 'react';
import {
  Download,
  GripVertical,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { ActionType, OxusPage, OxusProfile } from '../types/oxus';
import { ACTION_CATALOG } from '../data/defaultWorkspace';
import { OxusIcon } from './OxusIcon';

interface StudioSidebarProps {
  profiles: OxusProfile[];
  activeProfile: OxusProfile;
  activePage: OxusPage;
  onSelectProfile: (profileId: string) => void;
  onCreateProfile: (name: string) => void;
  onDeleteProfile: (profileId: string) => void;
  onSelectPage: (pageId: string) => void;
  onCreatePage: (name: string) => void;
  onDeletePage: (pageId: string) => void;
  onQuickAssignAction: (actionType: ActionType) => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onResetWorkspace: () => void;
}

const CATEGORIES = ['OBS Stüdyo', 'Soundboard', 'Medya & PC', 'Otomasyon'] as const;

export const StudioSidebar: React.FC<StudioSidebarProps> = ({
  profiles,
  activeProfile,
  activePage,
  onSelectProfile,
  onCreateProfile,
  onDeleteProfile,
  onSelectPage,
  onCreatePage,
  onDeletePage,
  onQuickAssignAction,
  onExportJson,
  onImportJson,
  onResetWorkspace,
}) => {
  const [newProfileName, setNewProfileName] = useState('');
  const [addingProfile, setAddingProfile] = useState(false);
  const [newPageName, setNewPageName] = useState('');
  const [addingPage, setAddingPage] = useState(false);
  const [activeCat, setActiveCat] = useState<(typeof CATEGORIES)[number]>('OBS Stüdyo');

  const handleCreateProfile = () => {
    if (!newProfileName.trim()) return;
    onCreateProfile(newProfileName.trim());
    setNewProfileName('');
    setAddingProfile(false);
  };

  const handleCreatePage = () => {
    if (!newPageName.trim()) return;
    onCreatePage(newPageName.trim());
    setNewPageName('');
    setAddingPage(false);
  };

  return (
    <aside className="w-[272px] shrink-0 border-r border-[#222630] bg-[#14171C] flex flex-col overflow-hidden">
      {/* Profiles Section */}
      <div className="p-4 border-b border-[#222630]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-[#CBD5E1]">Profiller</span>
          <button
            type="button"
            onClick={() => setAddingProfile((v) => !v)}
            className="text-xs text-[#F97316] hover:text-[#FB923C] flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Yeni
          </button>
        </div>

        {addingProfile && (
          <div className="flex gap-1.5 mb-2">
            <input
              type="text"
              value={newProfileName}
              onChange={(e) => setNewProfileName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreateProfile()}
              placeholder="Profil adı..."
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#0D0F12] border border-[#282E3A] rounded text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
            />
            <button
              type="button"
              onClick={handleCreateProfile}
              className="px-2.5 py-1.5 text-xs font-medium bg-[#F97316] text-white rounded"
            >
              Ekle
            </button>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <select
            value={activeProfile.id}
            onChange={(e) => onSelectProfile(e.target.value)}
            className="flex-1 min-w-0 px-2.5 py-2 text-xs font-medium bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          {profiles.length > 1 && (
            <button
              type="button"
              title="Aktif profili sil"
              onClick={() => onDeleteProfile(activeProfile.id)}
              className="p-2 rounded-md border border-[#282E3A] bg-[#0D0F12] text-[#7A8494] hover:text-[#EF4444]"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Pages Section */}
      <div className="p-4 border-b border-[#222630]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-[#CBD5E1]">Deck Sayfaları</span>
          <button
            type="button"
            onClick={() => setAddingPage((v) => !v)}
            className="text-xs text-[#F97316] hover:text-[#FB923C] flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Sayfa
          </button>
        </div>

        {addingPage && (
          <div className="flex gap-1.5 mb-2">
            <input
              type="text"
              value={newPageName}
              onChange={(e) => setNewPageName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreatePage()}
              placeholder="Sayfa adı..."
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#0D0F12] border border-[#282E3A] rounded text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
            />
            <button
              type="button"
              onClick={handleCreatePage}
              className="px-2.5 py-1.5 text-xs font-medium bg-[#F97316] text-white rounded"
            >
              Ekle
            </button>
          </div>
        )}

        <div className="flex flex-col gap-1">
          {activeProfile.pages.map((pg, idx) => {
            const isActive = pg.id === activePage.id;
            return (
              <div
                key={pg.id}
                className={`group flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs transition-colors ${
                  isActive
                    ? 'bg-[#232832] text-[#ECEFF4] font-medium'
                    : 'text-[#9AA4B2] hover:bg-[#1A1E26] hover:text-[#ECEFF4]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectPage(pg.id)}
                  className="flex-1 text-left truncate flex items-center gap-2"
                >
                  <span className="font-mono tabular-nums text-[11px] text-[#6B7280]">
                    {idx + 1}.
                  </span>
                  <span className="truncate">{pg.name}</span>
                </button>
                <span className="font-mono tabular-nums text-[11px] text-[#6B7280] mr-1">
                  {pg.buttons.length}
                </span>
                {activeProfile.pages.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeletePage(pg.id)}
                    title="Sayfayı sil"
                    className="opacity-0 group-hover:opacity-100 text-[#6B7280] hover:text-[#EF4444] transition-opacity"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Draggable Action Library */}
      <div className="flex-1 min-h-0 flex flex-col p-4 overflow-hidden">
        <div className="text-xs font-semibold text-[#CBD5E1] mb-2">Aksiyon Kütüphanesi</div>
        <div className="grid grid-cols-2 gap-1 mb-3">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCat(cat)}
              className={`px-2 py-1.5 text-[11px] font-medium rounded transition-colors truncate ${
                activeCat === cat
                  ? 'bg-[#232832] text-[#ECEFF4]'
                  : 'bg-[#0D0F12] text-[#8B95A5] hover:text-[#ECEFF4]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto flex flex-col gap-1.5 pr-1">
          {ACTION_CATALOG.filter((a) => a.category === activeCat).map((item) => (
            <div
              key={item.actionType}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('application/x-oxus-action', item.actionType);
                e.dataTransfer.effectAllowed = 'copy';
              }}
              onClick={() => onQuickAssignAction(item.actionType)}
              title="Izgaraya sürükleyin veya seçili slota atamak için tıklayın"
              className="group flex items-center gap-2.5 p-2 rounded-lg border border-[#222630] bg-[#0D0F12] hover:border-[#F97316] cursor-grab active:cursor-grabbing transition-colors"
            >
              <div
                className="w-7 h-7 rounded flex items-center justify-center shrink-0"
                style={{ backgroundColor: item.defaultColor }}
              >
                <OxusIcon name={item.defaultIcon} className="w-3.5 h-3.5 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-[#ECEFF4] truncate">{item.name}</div>
                <div className="text-[10px] text-[#7A8494] truncate">{item.description}</div>
              </div>
              <GripVertical className="w-3.5 h-3.5 text-[#4B5563] group-hover:text-[#9AA4B2] shrink-0" />
            </div>
          ))}
        </div>
      </div>

      {/* Profile File Backup / Restore Footer */}
      <div className="p-3 border-t border-[#222630] bg-[#111419] flex items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={onExportJson}
          title=".oxusdeck profil dosyasını dışa aktar"
          className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] font-medium rounded bg-[#1B1F26] hover:bg-[#262C37] text-[#CBD5E1] transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          .oxusdeck
        </button>
        <label
          title=".oxusdeck profil dosyası yükle"
          className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] font-medium rounded bg-[#1B1F26] hover:bg-[#262C37] text-[#CBD5E1] cursor-pointer transition-colors whitespace-nowrap"
        >
          <Upload className="w-3.5 h-3.5" />
          İçe Aktar
          <input
            type="file"
            accept=".json,.oxusdeck"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportJson(file);
              e.target.value = '';
            }}
            className="hidden"
          />
        </label>
        <button
          type="button"
          onClick={onResetWorkspace}
          title="Varsayılan düzene sıfırla"
          className="p-1.5 rounded bg-[#1B1F26] hover:bg-[#262C37] text-[#8B95A5] hover:text-white transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
};
