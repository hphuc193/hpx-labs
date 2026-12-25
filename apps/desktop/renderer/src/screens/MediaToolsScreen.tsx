import React from 'react';
import { Video } from 'lucide-react';
import { ToolScreen } from '../components/ToolScreen';
import { useI18n } from '../contexts/I18nContext';

export const MediaToolsScreen: React.FC = () => {
  const { t } = useI18n();
  return <ToolScreen screen="media" title={t('media.title')} subtitle={t('media.subtitle')} icon={Video} />;
};
