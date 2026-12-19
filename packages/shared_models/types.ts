export type TaskStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';

export interface TaskRecord {
  id: string;
  toolCategory: string;
  toolName: string;
  status: TaskStatus;
  inputFiles: string[];
  outputFiles: string[];
  options: Record<string, any>;
  progress: number;
  message?: string;
  error?: string;
  details?: string;
  startTime: number;
  endTime?: number;
  durationMs?: number;
}

export interface ToolDefinition {
  id: string;
  name: string;
  category: 'image' | 'pdf' | 'media' | 'file' | 'dev' | 'batch' | 'workflow';
  description: string;
  icon: string;
  supportedFormats: string[];
  isAvailable: boolean;
  requiresDependency?: string;
}

export interface WorkflowStep {
  id: string;
  toolId: string;
  action: string;
  options: Record<string, any>;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  steps: WorkflowStep[];
  createdAt: number;
  updatedAt: number;
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'system';
  language: 'vi' | 'en';
  defaultOutputDir: string;
  maxParallelTasks: number;
  overwriteAction: 'ask' | 'rename' | 'overwrite';
  clearHistoryOnExit: boolean;
  tempDir: string;
}
