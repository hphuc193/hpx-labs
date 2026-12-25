import React from 'react';
import { FileText } from 'lucide-react';
import { PdfOrganizer } from '../components/PdfOrganizer';
import { ToolScreen } from '../components/ToolScreen';
import { useI18n } from '../contexts/I18nContext';

export const PdfToolsScreen: React.FC = () => {
  const { t } = useI18n();
  return <ToolScreen screen="pdf" title={t('pdf.title')} subtitle={t('pdf.subtitle')} icon={FileText} custom={{ organize: (c) => <PdfOrganizer {...c} /> }} />;
};
