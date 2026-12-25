import React from 'react';
import { Mic } from 'lucide-react';
import { ToolCtx, ToolScreen } from '../components/ToolScreen';
import { VoicePanel } from '../components/VoicePanel';
import { useI18n } from '../contexts/I18nContext';

const voice = (c: ToolCtx) => <VoicePanel {...c} />;

export const AudioToolsScreen: React.FC = () => {
  const { t } = useI18n();
  return <ToolScreen screen="audio" title={t('audio.title')} subtitle={t('audio.subtitle')} icon={Mic} custom={{ stt: voice, tts: voice, clone: voice }} />;
};
