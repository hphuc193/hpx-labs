export type NavItem =
  | 'home'
  | 'all'
  | 'image_studio'
  | 'office'
  | 'image'
  | 'pdf'
  | 'media'
  | 'audio'
  | 'file'
  | 'dev'
  | 'batch'
  | 'workflow'
  | 'notch'
  | 'history'
  | 'settings';

export interface ToolItem {
  id: string;
  name: string;
  category: NavItem;
  description: string;
  iconName: string;
  badge?: string;
}

export interface TaskRecord {
  id: string;
  action: string;
  params: any;
  status: 'running' | 'succeeded' | 'failed' | 'cancelled';
  startTime: number;
  endTime?: number;
  durationMs?: number;
  outputFiles?: string[];
  error?: string;
  label?: string;
  inputSize?: number;
  outputSize?: number;
}
