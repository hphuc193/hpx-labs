import React from 'react';
import { FileType2 } from 'lucide-react';
import { ToolScreen } from '../components/ToolScreen';
import { useI18n } from '../contexts/I18nContext';

export const OfficeToolsScreen: React.FC = () => {
  const { t } = useI18n();
  return <ToolScreen screen="office" title={t('office.title')} subtitle={t('office.subtitle')} icon={FileType2} />;
};
