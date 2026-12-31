import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Camera,
  CircleDot,
  Coffee,
  Flag,
  Folder,
  Gamepad2,
  Globe,
  Headphones,
  Keyboard,
  Layers,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  Music,
  Play,
  Power,
  Radio,
  Rewind,
  Scissors,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Square,
  Terminal,
  Trophy,
  Volume1,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { IconKey } from '../types/oxus';

export const ICON_OPTIONS: { key: IconKey; label: string }[] = [
  { key: 'monitor', label: 'Ekran' },
  { key: 'gamepad', label: 'Oyun' },
  { key: 'message', label: 'Sohbet' },
  { key: 'coffee', label: 'Mola' },
  { key: 'flag', label: 'Bitiş' },
  { key: 'mic', label: 'Mikrofon' },
  { key: 'mic_off', label: 'Mik Kapalı' },
  { key: 'volume', label: 'Ses' },
  { key: 'volume_x', label: 'Sessiz' },
  { key: 'camera', label: 'Kamera' },
  { key: 'radio', label: 'Yayın' },
  { key: 'circle_dot', label: 'Kayıt' },
  { key: 'rewind', label: 'Klip' },
  { key: 'music', label: 'Müzik' },
  { key: 'bell', label: 'Korna' },
  { key: 'zap', label: 'Bildirim' },
  { key: 'trophy', label: 'Zafer' },
  { key: 'alert', label: 'Uyarı' },
  { key: 'sparkles', label: 'Efekt' },
  { key: 'stop', label: 'Durdur' },
  { key: 'play', label: 'Oynat' },
  { key: 'skip_next', label: 'Sonraki' },
  { key: 'skip_prev', label: 'Önceki' },
  { key: 'volume_up', label: 'Ses Aç' },
  { key: 'volume_down', label: 'Ses Kıs' },
  { key: 'keyboard', label: 'Kısayol' },
  { key: 'globe', label: 'Web' },
  { key: 'terminal', label: 'Komut' },
  { key: 'screenshot', label: 'Ekran G.' },
  { key: 'lock', label: 'Kilitle' },
  { key: 'layers', label: 'Makro' },
  { key: 'arrow_right', label: 'Sayfa' },
  { key: 'headphones', label: 'Discord' },
  { key: 'sliders', label: 'Kurgu' },
  { key: 'power', label: 'Güç' },
  { key: 'folder', label: 'Klasör' },
];

interface OxusIconProps {
  name: IconKey;
  className?: string;
}

export const OxusIcon: React.FC<OxusIconProps> = ({ name, className = 'w-5 h-5' }) => {
  switch (name) {
    case 'monitor':
      return <Monitor className={className} />;
    case 'gamepad':
      return <Gamepad2 className={className} />;
    case 'message':
      return <MessageSquare className={className} />;
    case 'coffee':
      return <Coffee className={className} />;
    case 'flag':
      return <Flag className={className} />;
    case 'mic':
      return <Mic className={className} />;
    case 'mic_off':
      return <MicOff className={className} />;
    case 'volume':
      return <Volume2 className={className} />;
    case 'volume_x':
      return <VolumeX className={className} />;
    case 'camera':
      return <Camera className={className} />;
    case 'radio':
      return <Radio className={className} />;
    case 'circle_dot':
      return <CircleDot className={className} />;
    case 'rewind':
      return <Rewind className={className} />;
    case 'music':
      return <Music className={className} />;
    case 'bell':
      return <Bell className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
    case 'alert':
      return <AlertTriangle className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'stop':
      return <Square className={className} />;
    case 'play':
      return <Play className={className} />;
    case 'skip_next':
      return <SkipForward className={className} />;
    case 'skip_prev':
      return <SkipBack className={className} />;
    case 'volume_up':
      return <Volume2 className={className} />;
    case 'volume_down':
      return <Volume1 className={className} />;
    case 'keyboard':
      return <Keyboard className={className} />;
    case 'globe':
      return <Globe className={className} />;
    case 'terminal':
      return <Terminal className={className} />;
    case 'screenshot':
      return <Scissors className={className} />;
    case 'lock':
      return <Lock className={className} />;
    case 'layers':
      return <Layers className={className} />;
    case 'arrow_right':
      return <ArrowRight className={className} />;
    case 'headphones':
      return <Headphones className={className} />;
    case 'sliders':
      return <Sliders className={className} />;
    case 'power':
      return <Power className={className} />;
    case 'folder':
      return <Folder className={className} />;
    default:
      return <Monitor className={className} />;
  }
};
