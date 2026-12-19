import * as path from 'path';
import * as fs from 'fs';

export interface RenameRule {
  mode: 'pattern' | 'replace' | 'numbering' | 'case';
  prefix?: string;
  suffix?: string;
  findText?: string;
  replaceText?: string;
  isRegex?: boolean;
  matchCase?: boolean;
  numberStart?: number;
  numberStep?: number;
  numberPadding?: number; // e.g. 3 -> 001
  caseType?: 'lowercase' | 'uppercase' | 'titlecase';
  newExtension?: string;
}

export interface RenameItemPreview {
  originalPath: string;
  originalName: string;
  originalExt: string;
  newName: string;
  newPath: string;
  isChanged: boolean;
  conflict?: string;
}

export function generateRenamePreview(
  filePaths: string[],
  rule: RenameRule
): RenameItemPreview[] {
  const previews: RenameItemPreview[] = [];
  const generatedNames = new Set<string>();

  filePaths.forEach((fp, index) => {
    const dir = path.dirname(fp);
    const ext = path.extname(fp);
    const baseWithoutExt = path.basename(fp, ext);

    let nextName = baseWithoutExt;

    if (rule.mode === 'replace' && rule.findText) {
      if (rule.isRegex) {
        try {
          const flags = rule.matchCase ? 'g' : 'gi';
          const reg = new RegExp(rule.findText, flags);
          nextName = nextName.replace(reg, rule.replaceText || '');
        } catch (e) {
          // invalid regex, keep unchanged
        }
      } else {
        if (rule.matchCase) {
          nextName = nextName.split(rule.findText).join(rule.replaceText || '');
        } else {
          const reg = new RegExp(rule.findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
          nextName = nextName.replace(reg, rule.replaceText || '');
        }
      }
    } else if (rule.mode === 'numbering') {
      const start = rule.numberStart ?? 1;
      const step = rule.numberStep ?? 1;
      const pad = rule.numberPadding ?? 3;
      const currentNum = start + index * step;
      const numStr = String(currentNum).padStart(pad, '0');
      nextName = `${rule.prefix || ''}${numStr}${rule.suffix || ''}`;
    } else if (rule.mode === 'pattern') {
      nextName = `${rule.prefix || ''}${nextName}${rule.suffix || ''}`;
    } else if (rule.mode === 'case') {
      if (rule.caseType === 'lowercase') {
        nextName = nextName.toLowerCase();
      } else if (rule.caseType === 'uppercase') {
        nextName = nextName.toUpperCase();
      } else if (rule.caseType === 'titlecase') {
        nextName = nextName.replace(/\w\S*/g, txt => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
      }
    }

    const targetExt = rule.newExtension ? (rule.newExtension.startsWith('.') ? rule.newExtension : '.' + rule.newExtension) : ext;
    const finalNewName = nextName + targetExt;
    const newPath = path.join(dir, finalNewName);

    let conflict: string | undefined;
    if (generatedNames.has(newPath.toLowerCase())) {
      conflict = 'Trùng lặp tên trong danh sách đổi';
    } else if (newPath.toLowerCase() !== fp.toLowerCase() && fs.existsSync(newPath)) {
      conflict = 'Tệp đã tồn tại trên đĩa';
    }

    generatedNames.add(newPath.toLowerCase());

    previews.push({
      originalPath: fp,
      originalName: path.basename(fp),
      originalExt: ext,
      newName: finalNewName,
      newPath,
      isChanged: finalNewName !== path.basename(fp),
      conflict
    });
  });

  return previews;
}

export function executeBatchRename(previews: RenameItemPreview[]): { succeeded: number; failed: number; errors: string[] } {
  let succeeded = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const item of previews) {
    if (!item.isChanged) continue;
    if (item.conflict) {
      failed++;
      errors.push(`Bỏ qua ${item.originalName}: ${item.conflict}`);
      continue;
    }
    try {
      fs.renameSync(item.originalPath, item.newPath);
      succeeded++;
    } catch (e: any) {
      failed++;
      errors.push(`Lỗi đổi tên ${item.originalName}: ${e.message}`);
    }
  }

  return { succeeded, failed, errors };
}
