import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, RefreshCw, Smartphone, Usb, Wifi } from 'lucide-react';
import { DeviceSettings } from '../types/oxus';

interface DevicePairingViewProps {
  device: DeviceSettings;
  onUpdateDevice: (patch: Partial<DeviceSettings>) => void;
}

export const DevicePairingView: React.FC<DevicePairingViewProps> = ({
  device,
  onUpdateDevice,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const effectiveHost =
    device.connectionMode === 'usb_adb' ? '127.0.0.1' : device.pcHostIp;
  const pairUri = `oxus://pair?host=${effectiveHost}&port=${device.serverPort}&pin=${device.pairingPin}&mode=${device.connectionMode}`;
  const adbCommand = `adb reverse tcp:${device.serverPort} tcp:${device.serverPort}`;

  useEffect(() => {
    QRCode.toDataURL(pairUri, {
      width: 240,
      margin: 2,
      color: {
        dark: '#0D0F12',
        light: '#FFFFFF',
      },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [pairUri]);

  const regeneratePin = () => {
    const pin = String(Math.floor(100000 + Math.random() * 900000));
    onUpdateDevice({ pairingPin: pin });
  };

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#0D0F12]">
      <div className="max-w-[1160px] mx-auto px-6 py-8 flex flex-col gap-8">
        <div className="border-b border-[#222630] pb-5">
          <h1 className="text-xl font-semibold text-[#ECEFF4]">
            Cihaz Bağlantısı ve Eşleştirme
          </h1>
          <p className="text-sm text-[#8B95A5] mt-1">
            Tablet veya telefonunuzu Wi-Fi yerel ağı ya da USB kablo üzerinden OXUS DECK bilgisayar uygulamasına bağlayın.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left: Connection Config */}
          <div className="lg:col-span-7 bg-[#14171C] border border-[#222630] rounded-xl p-6 flex flex-col gap-6">
            <div>
              <h2 className="text-sm font-semibold text-[#ECEFF4] mb-3">
                Bağlantı Modu
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onUpdateDevice({ connectionMode: 'wifi' })}
                  className={`p-4 rounded-lg border text-left transition-colors flex flex-col gap-1.5 ${
                    device.connectionMode === 'wifi'
                      ? 'border-[#F97316] bg-[#F97316]/10'
                      : 'border-[#262B35] bg-[#0D0F12] hover:border-[#3A4150]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#ECEFF4]">
                    <Wifi className="w-4 h-4 text-[#F97316]" />
                    Wi-Fi Yerel Ağ
                  </div>
                  <p className="text-xs text-[#8B95A5]">
                    Aynı ağdaki bilgisayarı otomatik bulur; kablosuz ve hızlı bağlantı sağlar.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateDevice({ connectionMode: 'usb_adb' })}
                  className={`p-4 rounded-lg border text-left transition-colors flex flex-col gap-1.5 ${
                    device.connectionMode === 'usb_adb'
                      ? 'border-[#F97316] bg-[#F97316]/10'
                      : 'border-[#262B35] bg-[#0D0F12] hover:border-[#3A4150]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#ECEFF4]">
                    <Usb className="w-4 h-4 text-[#F97316]" />
                    USB Kablo Modu
                  </div>
                  <p className="text-xs text-[#8B95A5]">
                    Sıfır gecikme, kesintisiz bağlantı ve yayın boyunca sürekli şarj imkanı.
                  </p>
                </button>
              </div>
            </div>

            {/* Network Parameters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t border-[#222630]">
              <label className="block">
                <span className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  Bilgisayar IP Adresi
                </span>
                <input
                  type="text"
                  value={device.pcHostIp}
                  onChange={(e) => onUpdateDevice({ pcHostIp: e.target.value })}
                  disabled={device.connectionMode === 'usb_adb'}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] disabled:opacity-50 focus:outline-none focus:border-[#F97316]"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  Bağlantı Portu
                </span>
                <input
                  type="number"
                  value={device.serverPort}
                  onChange={(e) => onUpdateDevice({ serverPort: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
                />
              </label>

              <div>
                <span className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  Güvenlik PIN’i
                </span>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={device.pairingPin}
                    onChange={(e) => onUpdateDevice({ pairingPin: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#0D0F12] border border-[#282E3A] rounded-md text-[#ECEFF4] focus:outline-none focus:border-[#F97316]"
                  />
                  <button
                    type="button"
                    onClick={regeneratePin}
                    title="Yeni PIN oluştur"
                    className="px-2.5 rounded-md bg-[#232832] hover:bg-[#2E3442] text-[#ECEFF4] transition-colors shrink-0"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {device.connectionMode === 'usb_adb' && (
              <div className="p-4 rounded-lg bg-[#0D0F12] border border-[#262B35]">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-[#ECEFF4]">
                    USB Kablo Köprü Komutu
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText('adb', adbCommand)}
                    className="flex items-center gap-1 text-xs text-[#F97316] hover:text-[#FB923C]"
                  >
                    {copiedKey === 'adb' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Kopyalandı
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Kopyala
                      </>
                    )}
                  </button>
                </div>
                <code className="block text-xs font-mono text-[#CBD5E1] bg-[#14171C] px-3 py-2 rounded border border-[#222630]">
                  {adbCommand}
                </code>
                <p className="text-xs text-[#8B95A5] mt-2">
                  Cihazınızda USB Hata Ayıklama açıkken bu komutu çalıştırdıktan sonra Android uygulamasında IP alanına <span className="font-mono text-[#CBD5E1]">127.0.0.1</span> yazmanız yeterlidir.
                </p>
              </div>
            )}

            {/* Universal Mobile & Legacy Device Optimization Switches */}
            <div className="pt-5 border-t border-[#222630] flex flex-col gap-3">
              <h3 className="text-xs font-semibold text-[#CBD5E1]">
                Mobil Uygulama Performans Ayarları
              </h3>

              <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
                <div>
                  <div className="text-sm text-[#ECEFF4]">Ekranı Sürekli Açık Tut</div>
                  <div className="text-xs text-[#8B95A5]">
                    Yayın veya kullanım sırasında tablet ekranının kararmasını engeller.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={device.keepScreenOn}
                  onChange={(e) => onUpdateDevice({ keepScreenOn: e.target.checked })}
                  className="w-4 h-4 accent-[#F97316]"
                />
              </label>

              <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
                <div>
                  <div className="text-sm text-[#ECEFF4]">Hafif Performans Modu</div>
                  <div className="text-xs text-[#8B95A5]">
                    Animasyonları kapatarak eski tabletlerde ve düşük RAM’li cihazlarda anlık tepki verir.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={device.lowRamMode}
                  onChange={(e) => onUpdateDevice({ lowRamMode: e.target.checked })}
                  className="w-4 h-4 accent-[#F97316]"
                />
              </label>
            </div>
          </div>

          {/* Right: Scannable QR Pairing Card */}
          <div className="lg:col-span-5 bg-[#14171C] border border-[#222630] rounded-xl p-6 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-[#ECEFF4]">
                <Smartphone className="w-4 h-4 text-[#F97316]" />
                QR Kod ile Hızlı Eşleştirme
              </div>
              <p className="text-xs text-[#8B95A5] mt-1">
                OXUS DECK Android uygulamasını açın; bilgisayarınız otomatik listelenmezse bu QR kodu okutun veya alttaki adresi girin.
              </p>
            </div>

            <div className="flex flex-col items-center justify-center py-4 bg-[#0D0F12] border border-[#262B35] rounded-lg">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="OXUS DECK cihaz eşleştirme QR kodu"
                  className="w-48 h-48 rounded-md"
                />
              ) : (
                <div className="w-48 h-48 bg-[#1B1F26] rounded-md" />
              )}
              <div className="mt-4 text-center">
                <div className="text-xs text-[#8B95A5]">Bağlantı Bilgisi</div>
                <div className="text-sm font-mono tabular-nums text-[#ECEFF4] mt-0.5">
                  {effectiveHost}:{device.serverPort} · PIN {device.pairingPin}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-[#8B95A5] pt-2 border-t border-[#222630]">
              <span className="truncate font-mono">{pairUri}</span>
              <button
                type="button"
                onClick={() => copyText('uri', pairUri)}
                className="text-[#F97316] hover:text-[#FB923C] whitespace-nowrap shrink-0"
              >
                {copiedKey === 'uri' ? 'Kopyalandı' : 'Kopyala'}
              </button>
            </div>
          </div>
        </div>

        {/* Universal Compatibility Strip */}
        <div className="bg-[#14171C] border border-[#222630] rounded-xl p-6">
          <h2 className="text-sm font-semibold text-[#ECEFF4] mb-4">
            Sistem Gereksinimleri ve Uyumluluk
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-xs">
            <div>
              <div className="text-[#7A8494]">Android Uyumluluğu</div>
              <div className="text-sm font-semibold text-[#ECEFF4] mt-1 font-mono tabular-nums">
                Android 4.4 → 15+
              </div>
              <p className="text-[#8B95A5] mt-1">
                Eski ve yeni tüm Android tablet ve telefonlarda tek uygulama ile çalışır.
              </p>
            </div>
            <div>
              <div className="text-[#7A8494]">Windows PC Desteği</div>
              <div className="text-sm font-semibold text-[#ECEFF4] mt-1">
                Windows 10 & 11
              </div>
              <p className="text-[#8B95A5] mt-1">
                OBS Studio 28+ WebSocket v5, Soundboard, medya ve kısayol kontrolü dahili.
              </p>
            </div>
            <div>
              <div className="text-[#7A8494]">Ekran Düzeni</div>
              <div className="text-sm font-semibold text-[#ECEFF4] mt-1 font-mono tabular-nums">
                4×3 · 5×3 · 6×3
              </div>
              <p className="text-[#8B95A5] mt-1">
                7 inç ile 13 inç arası tüm ekran boyutlarına otomatik ölçeklenir.
              </p>
            </div>
            <div>
              <div className="text-[#7A8494]">Kaynak Tüketimi</div>
              <div className="text-sm font-semibold text-[#ECEFF4] mt-1 font-mono tabular-nums">
                Ultra Hafif Mimari
              </div>
              <p className="text-[#8B95A5] mt-1">
                Oyun ve canlı yayın sırasında FPS kaybı veya tablet ısınması yaratmaz.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
