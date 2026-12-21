import React, { useState } from 'react';
import {
  FolderSync,
  Hash,
  Copy,
  PieChart,
  Files,
  FileDiff,
  FolderOpen,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  Search,
  Check,
  FileText
} from 'lucide-react';
import { useNavIntent } from '../contexts/AppStateContext';
import { useI18n } from '../contexts/I18nContext';
import { FileDropZone } from '../components/FileDropZone';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ResultCard } from '../components/ResultCard';

export const FileUtilitiesScreen: React.FC = () => {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<'rename' | 'hash' | 'verifier' | 'analyzer' | 'duplicate' | 'diff'>('rename');

  // Rename states
  const [renameFiles, setRenameFiles] = useState<string[]>([]);
  const [renameMode, setRenameMode] = useState<'numbering' | 'replace' | 'pattern' | 'case'>('numbering');
  const [prefix, setPrefix] = useState<string>('File_');
  const [suffix, setSuffix] = useState<string>('');
  const [findText, setFindText] = useState<string>('');
  const [replaceText, setReplaceText] = useState<string>('');
  const [renamePreviews, setRenamePreviews] = useState<any[]>([]);

  // Hash states
  const [hashFiles, setHashFiles] = useState<string[]>([]);
  const [hashResults, setHashResults] = useState<any>(null);

  // Checksum Verifier states
  const [verifierFiles, setVerifierFiles] = useState<string[]>([]);

  useNavIntent('file', (intent) => {
    const tab = (intent.tab || (intent.files?.length ? 'hash' : '')) as any;
    if (tab) setActiveTab(tab);
    const files = intent.files || [];
    if (!files.length) return;
    if (tab === 'rename') handleRenameFilesChange(files);
    else if (tab === 'verifier') handleVerifierFileChange(files.slice(0, 1));
    else handleHashFileChange(files.slice(0, 1));
  });
  const [expectedHash, setExpectedHash] = useState<string>('');
  const [verifierAlgo, setVerifierAlgo] = useState<'sha256' | 'md5' | 'sha1' | 'sha512'>('sha256');
  const [calculatedHash, setCalculatedHash] = useState<string>('');
  const [verificationResult, setVerificationResult] = useState<'match' | 'mismatch' | null>(null);

  // Folder Analyzer states
  const [analyzerFolder, setAnalyzerFolder] = useState<string>('');
  const [analyzerResult, setAnalyzerResult] = useState<any>(null);

  // Duplicate states
  const [dupFolder, setDupFolder] = useState<string>('');
  const [dupResult, setDupResult] = useState<any[]>([]);
  const [dupSelected, setDupSelected] = useState<Set<string>>(new Set());
  const [canUndoRename, setCanUndoRename] = useState(false);

  // Text diff states
  const [diffText1, setDiffText1] = useState<string>('Hello World\nLine 2 original\nLine 3');
  const [diffText2, setDiffText2] = useState<string>('Hello World\nLine 2 modified\nLine 3\nLine 4 new');
  const [diffLines, setDiffLines] = useState<any[]>([]);

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string>('');

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  // Update batch rename previews
  const updateRenamePreview = async (files: string[], mode = renameMode, pfx = prefix, sfx = suffix, fTxt = findText, rTxt = replaceText) => {
    if (files.length === 0) {
      setRenamePreviews([]);
      return;
    }
    try {
      const rule = {
        mode,
        prefix: pfx,
        suffix: sfx,
        findText: fTxt,
        replaceText: rTxt,
        numberStart: 1,
        numberStep: 1,
        numberPadding: 3
      };
      const previews = await (window as any).api.batchRenamePreview({ filePaths: files, rule });
      setRenamePreviews(previews);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleRenameFilesChange = (files: string[]) => {
    setRenameFiles(files);
    updateRenamePreview(files);
  };

  const handleExecuteRename = async () => {
    if (renamePreviews.length === 0) return;
    setIsProcessing(true);
    setError('');
    try {
      const res = await (window as any).api.batchRenameExecute(renamePreviews);
      setResult({ message: `Đã đổi tên thành công ${res.succeeded} tệp!${res.failed ? ` (${res.failed} lỗi)` : ''}` });
      setCanUndoRename(!!res.canUndo);
      setRenameFiles([]);
      setRenamePreviews([]);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUndoRename = async () => {
    setIsProcessing(true);
    setError('');
    try {
      const res = await (window as any).api.batchRenameUndo();
      setResult({ message: `Đã hoàn tác ${res.restored} tệp về tên cũ.` });
      if (res.errors?.length) setError(res.errors.join('\n'));
      setCanUndoRename(false);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const toggleDupSelect = (p: string) =>
    setDupSelected((prev) => {
      const n = new Set(prev);
      if (n.has(p)) n.delete(p);
      else n.add(p);
      return n;
    });

  const selectAllButFirst = () => {
    const n = new Set<string>();
    dupResult.forEach((g: any) => g.files.slice(1).forEach((p: string) => n.add(p)));
    setDupSelected(n);
  };

  const handleTrashDuplicates = async () => {
    const paths = Array.from(dupSelected);
    if (!paths.length) return;
    // Never allow deleting every copy of a group
    const wipesGroup = dupResult.some((g: any) => g.files.every((p: string) => dupSelected.has(p)));
    if (wipesGroup) {
      setError('Mỗi nhóm phải giữ lại ít nhất một bản. Hãy bỏ chọn ít nhất một tệp trong mỗi nhóm.');
      return;
    }
    if (!window.confirm(`Chuyển ${paths.length} tệp trùng lặp vào Thùng rác?\nBạn có thể khôi phục chúng từ Thùng rác của Windows.`)) return;
    setIsProcessing(true);
    setError('');
    try {
      const res = await (window as any).api.trashFiles(paths);
      const trashed = new Set<string>(res.trashed || []);
      setDupResult((prev) =>
        prev
          .map((g: any) => ({ ...g, files: g.files.filter((p: string) => !trashed.has(p)) }))
          .map((g: any) => ({ ...g, count: g.files.length }))
          .filter((g: any) => g.files.length > 1)
      );
      setDupSelected(new Set());
      setResult({ message: `Đã chuyển ${trashed.size} tệp vào Thùng rác.` });
      if (res.failed?.length) setError(res.failed.map((f: any) => `${f.path}: ${f.error}`).join('\n'));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsProcessing(false);
    }
  };

  // Hash Calculator
  const handleHashFileChange = async (files: string[]) => {
    setHashFiles(files);
    if (files.length === 0) {
      setHashResults(null);
      return;
    }
    const fp = files[0];
    setIsProcessing(true);
    setError('');
    try {
      const taskRes = await (window as any).api.executeTask({
        action: 'file:hashes',
        params: { input_path: fp }
      });
      if (taskRes.success) {
        setHashResults(taskRes.data);
      } else {
        setError(taskRes.error);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsProcessing(false);
    }
  };

  // Checksum Verifier
  const handleVerifierFileChange = async (files: string[]) => {
    setVerifierFiles(files);
    setCalculatedHash('');
    setVerificationResult(null);
    if (files.length === 0) return;

    const fp = files[0];
    setIsProcessing(true);
    setError('');
    try {
      const taskRes = await (window as any).api.executeTask({
        action: 'file:hashes',
        params: { input_path: fp }
      });
      if (taskRes.success) {
        const hashes = taskRes.data;
        const calc = hashes[verifierAlgo] || '';
        setCalculatedHash(calc);
        if (expectedHash.trim()) {
          const match = calc.toLowerCase() === expectedHash.trim().toLowerCase();
          setVerificationResult(match ? 'match' : 'mismatch');
        }
      } else {
        setError(taskRes.error);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleExpectedHashChange = (val: string) => {
    setExpectedHash(val);
    if (!calculatedHash || !val.trim()) {
      setVerificationResult(null);
      return;
    }
    const match = calculatedHash.toLowerCase() === val.trim().toLowerCase();
    setVerificationResult(match ? 'match' : 'mismatch');
  };

  // Folder Analyzer
  const handleAnalyzeFolder = async () => {
    try {
      const res = await (window as any).api.pickFiles({
        title: 'Chọn thư mục cần phân tích',
        properties: ['openDirectory']
      });
      if (res && !res.canceled && res.filePaths.length > 0) {
        const folder = res.filePaths[0];
        setAnalyzerFolder(folder);
        setIsProcessing(true);
        setError('');
        const taskRes = await (window as any).api.executeTask({
          action: 'file:analyze_folder',
          params: { folder_path: folder, top_n: 15 }
        });
        if (taskRes.success) {
          setAnalyzerResult(taskRes.data);
        } else {
          setError(taskRes.error);
        }
        setIsProcessing(false);
      }
    } catch (e: any) {
      setError(e.message);
      setIsProcessing(false);
    }
  };

  // Duplicate Finder
  const handleFindDuplicates = async () => {
    try {
      const res = await (window as any).api.pickFiles({
        title: 'Chọn thư mục tìm tệp trùng lặp',
        properties: ['openDirectory']
      });
      if (res && !res.canceled && res.filePaths.length > 0) {
        const folder = res.filePaths[0];
        setDupFolder(folder);
        setIsProcessing(true);
        setError('');
        const taskRes = await (window as any).api.executeTask({
          action: 'file:find_duplicates',
          params: { folder_path: folder }
        });
        if (taskRes.success) {
          setDupResult(taskRes.data.duplicates || []);
          setDupSelected(new Set());
        } else {
          setError(taskRes.error);
        }
        setIsProcessing(false);
      }
    } catch (e: any) {
      setError(e.message);
      setIsProcessing(false);
    }
  };

  // Text Diff
  const handleComputeDiff = () => {
    const l1 = diffText1.split('\n');
    const l2 = diffText2.split('\n');
    const lines = [];
    const maxLen = Math.max(l1.length, l2.length);
    for (let i = 0; i < maxLen; i++) {
      const t1 = l1[i];
      const t2 = l2[i];
      if (t1 === t2) {
        lines.push({ type: 'unchanged', text: t1 });
      } else {
        if (t1 !== undefined) lines.push({ type: 'removed', text: t1 });
        if (t2 !== undefined) lines.push({ type: 'added', text: t2 });
      }
    }
    setDiffLines(lines);
  };

  const tabs = [
    { id: 'rename', label: t('file.tab_rename'), icon: FolderSync },
    { id: 'hash', label: t('file.tab_hash'), icon: Hash },
    { id: 'verifier', label: t('file.tab_verifier'), icon: ShieldCheck },
    { id: 'analyzer', label: t('file.tab_analyzer'), icon: PieChart },
    { id: 'duplicate', label: t('file.tab_duplicate'), icon: Files },
    { id: 'diff', label: t('file.tab_diff'), icon: FileDiff },
  ];

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-primary flex items-center gap-2">
          <FolderSync className="w-5 h-5 text-accent" />
          <span>{t('file.title')}</span>
        </h1>
        <p className="text-secondary text-xs mt-1">
          {t('file.subtitle')}
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-default space-x-1 overflow-x-auto pb-px">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as any);
                setResult(null);
                setError('');
              }}
              className={`px-3 py-2 text-xs font-medium border-b-2 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'border-primary text-primary'
                  : 'border-transparent text-secondary hover:text-primary hover:border-strong'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* RENAME TAB */}
      {activeTab === 'rename' && (
        <div className="space-y-5">
          <FileDropZone
            files={renameFiles}
            onFilesChange={handleRenameFilesChange}
            multiple={true}
            title={t('common.choose_file')}
            subtitle="Kéo thả hoặc chọn nhiều tệp tin để đổi tên đồng loạt"
          />

          {renameFiles.length > 0 && (
            <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-primary">
                  {t('file.rename_mode')} ({renameFiles.length} {t('common.files')})
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-muted mb-1.5">Quy tắc:</label>
                  <select
                    value={renameMode}
                    onChange={(e) => {
                      const m = e.target.value as any;
                      setRenameMode(m);
                      updateRenamePreview(renameFiles, m);
                    }}
                    className="w-full bg-subtle border border-default rounded px-3 py-2 text-xs text-primary focus:outline-none focus:border-accent"
                  >
                    <option value="numbering">Đánh số thứ tự (001, 002...)</option>
                    <option value="replace">Tìm kiếm & Thay thế chuỗi</option>
                    <option value="pattern">Thêm Tiền tố / Hậu tố</option>
                    <option value="case">Đổi kiểu chữ (UPPER / lower)</option>
                  </select>
                </div>

                {renameMode === 'numbering' && (
                  <>
                    <div>
                      <label className="block text-xs text-muted mb-1.5">Tiền tố trước số:</label>
                      <input
                        type="text"
                        value={prefix}
                        onChange={(e) => {
                          setPrefix(e.target.value);
                          updateRenamePreview(renameFiles, renameMode, e.target.value, suffix);
                        }}
                        className="w-full bg-subtle border border-default rounded px-3 py-2 text-xs text-primary focus:outline-none focus:border-accent"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-muted mb-1.5">Hậu tố sau số:</label>
                      <input
                        type="text"
                        value={suffix}
                        onChange={(e) => {
                          setSuffix(e.target.value);
                          updateRenamePreview(renameFiles, renameMode, prefix, e.target.value);
                        }}
                        className="w-full bg-subtle border border-default rounded px-3 py-2 text-xs text-primary focus:outline-none focus:border-accent"
                      />
                    </div>
                  </>
                )}

                {renameMode === 'replace' && (
                  <>
                    <div>
                      <label className="block text-xs text-muted mb-1.5">Chuỗi tìm kiếm:</label>
                      <input
                        type="text"
                        value={findText}
                        onChange={(e) => {
                          setFindText(e.target.value);
                          updateRenamePreview(renameFiles, renameMode, prefix, suffix, e.target.value, replaceText);
                        }}
                        placeholder="Chuỗi cần đổi..."
                        className="w-full bg-subtle border border-default rounded px-3 py-2 text-xs text-primary focus:outline-none focus:border-accent"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-muted mb-1.5">Thay thế bằng:</label>
                      <input
                        type="text"
                        value={replaceText}
                        onChange={(e) => {
                          setReplaceText(e.target.value);
                          updateRenamePreview(renameFiles, renameMode, prefix, suffix, findText, e.target.value);
                        }}
                        placeholder="Chuỗi mới..."
                        className="w-full bg-subtle border border-default rounded px-3 py-2 text-xs text-primary focus:outline-none focus:border-accent"
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Preview Table */}
              {renamePreviews.length > 0 && (
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-secondary">Xem trước kết quả đổi tên:</span>
                    <Badge variant="outline">{renamePreviews.length} tệp</Badge>
                  </div>

                  <div className="max-h-60 overflow-y-auto border border-default rounded bg-subtle divide-y divide-default">
                    {renamePreviews.map((p, idx) => (
                      <div key={idx} className="p-2.5 flex items-center justify-between text-xs gap-3">
                        <span className="text-secondary truncate max-w-[42%] font-mono">{p.originalName}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-muted shrink-0" />
                        <span className={`truncate max-w-[42%] font-mono font-medium ${p.conflict ? 'text-red-400' : 'text-emerald-400'}`}>
                          {p.newName}
                        </span>
                        {p.conflict && (
                          <Badge variant="error" className="shrink-0">{p.conflict}</Badge>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 flex justify-end gap-2">
                    <Button
                      variant="primary"
                      onClick={handleExecuteRename}
                      disabled={isProcessing}
                    >
                      {isProcessing ? t('common.processing') : 'Áp dụng đổi tên hàng loạt'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* HASH CALCULATOR TAB */}
      {activeTab === 'hash' && (
        <div className="space-y-5">
          <FileDropZone
            files={hashFiles}
            onFilesChange={handleHashFileChange}
            multiple={false}
            title={t('common.choose_file')}
            subtitle="Chọn một tệp để tính toán toàn bộ mã băm tính toàn vẹn (SHA-256, SHA-512, MD5, SHA-1)"
          />

          {isProcessing && (
            <div className="p-6 text-center text-xs text-secondary animate-pulse">
              {t('common.processing')}...
            </div>
          )}

          {hashResults && !isProcessing && (
            <div className="p-5 rounded-lg bg-surface border border-default space-y-3">
              <div className="flex items-center justify-between pb-1 border-b border-default">
                <span className="text-xs font-medium text-primary">Kết quả mã băm toàn vẹn:</span>
                <span className="text-[11px] text-muted font-mono truncate max-w-[350px]">
                  {hashFiles[0]}
                </span>
              </div>

              {[
                { name: 'SHA-256 (Chuẩn quốc tế - Khuyến nghị)', key: 'sha256', val: hashResults.sha256, variant: 'success' },
                { name: 'SHA-512 (Độ dài tối đa - Siêu bảo mật)', key: 'sha512', val: hashResults.sha512, variant: 'default' },
                { name: 'MD5 (Kiểm tra nhanh - Không dùng cho bảo mật)', key: 'md5', val: hashResults.md5, variant: 'warning' },
                { name: 'SHA-1 (Tương thích di sản - Không bảo mật)', key: 'sha1', val: hashResults.sha1, variant: 'warning' }
              ].map((h) => (
                <div key={h.key} className="p-3 bg-subtle rounded border border-default space-y-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <Badge variant={h.variant as any}>{h.name}</Badge>
                    <button
                      onClick={() => copyToClipboard(h.val, h.key)}
                      className="text-muted hover:text-primary flex items-center gap-1 text-[11px] cursor-pointer transition-colors"
                    >
                      {copiedKey === h.key ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span className="text-emerald-400">{t('common.copied')}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>{t('common.copy')}</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="font-mono text-xs text-primary break-all select-all">{h.val}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CHECKSUM VERIFIER TAB */}
      {activeTab === 'verifier' && (
        <div className="space-y-5">
          <FileDropZone
            files={verifierFiles}
            onFilesChange={handleVerifierFileChange}
            multiple={false}
            title={t('common.choose_file')}
            subtitle="Kéo thả tệp bạn tải về để kiểm tra tính toàn vẹn so với mã băm của tác giả"
          />

          <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-muted mb-1.5">Thuật toán băm:</label>
                <select
                  value={verifierAlgo}
                  onChange={(e) => {
                    const algo = e.target.value as any;
                    setVerifierAlgo(algo);
                    if (verifierFiles.length > 0) {
                      handleVerifierFileChange(verifierFiles);
                    }
                  }}
                  className="w-full bg-subtle border border-default rounded px-3 py-2 text-xs text-primary focus:outline-none focus:border-accent"
                >
                  <option value="sha256">SHA-256 (Phổ biến nhất)</option>
                  <option value="sha512">SHA-512</option>
                  <option value="md5">MD5</option>
                  <option value="sha1">SHA-1</option>
                </select>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs text-muted mb-1.5">{t('file.expected_hash')}</label>
                <input
                  type="text"
                  value={expectedHash}
                  onChange={(e) => handleExpectedHashChange(e.target.value)}
                  placeholder="Dán mã SHA-256 hoặc MD5 được tác giả cung cấp vào đây..."
                  className="w-full bg-subtle border border-default rounded px-3 py-2 text-xs font-mono text-primary focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            {calculatedHash && (
              <div className="p-3 bg-subtle rounded border border-default space-y-1">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-secondary font-medium">Mã băm tính từ tệp thực tế:</span>
                  <button
                    onClick={() => copyToClipboard(calculatedHash, 'calc')}
                    className="text-muted hover:text-primary flex items-center gap-1 text-[11px] cursor-pointer"
                  >
                    {copiedKey === 'calc' ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedKey === 'calc' ? t('common.copied') : t('common.copy')}</span>
                  </button>
                </div>
                <p className="font-mono text-xs text-primary break-all">{calculatedHash}</p>
              </div>
            )}

            {/* Verification Status Banner */}
            {verificationResult === 'match' && (
              <div className="p-4 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 shrink-0 text-emerald-400" />
                <div>
                  <h4 className="text-xs font-semibold">{t('file.hash_matched')}</h4>
                  <p className="text-[11px] text-emerald-400/80 mt-0.5">
                    Tệp tin hoàn toàn nguyên vẹn, khớp chính xác 100% với mã băm phát hành. Không bị sửa đổi hoặc lỗi tải về.
                  </p>
                </div>
              </div>
            )}

            {verificationResult === 'mismatch' && (
              <div className="p-4 rounded border border-red-500/30 bg-red-500/10 text-red-400 flex items-center gap-3">
                <ShieldAlert className="w-5 h-5 shrink-0 text-red-400" />
                <div>
                  <h4 className="text-xs font-semibold">{t('file.hash_mismatched')}</h4>
                  <p className="text-[11px] text-red-400/80 mt-0.5">
                    Mã băm thực tế khác biệt hoàn toàn với mã băm kỳ vọng. Tệp tin có thể bị hỏng trong lúc tải về hoặc đã bị thay đổi!
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* FOLDER ANALYZER TAB */}
      {activeTab === 'analyzer' && (
        <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-xs font-medium text-primary">Phân tích dung lượng & Tìm tệp chiếm chỗ</h3>
              <p className="text-[11px] text-muted">Quét nhanh đệ quy để lập biểu đồ các tệp lớn nhất trong cây thư mục</p>
            </div>
            <Button variant="secondary" onClick={handleAnalyzeFolder} disabled={isProcessing}>
              <FolderOpen className="w-3.5 h-3.5 mr-1.5" />
              <span>{isProcessing ? t('common.processing') : 'Chọn thư mục quét'}</span>
            </Button>
          </div>

          {analyzerFolder && (
            <p className="text-xs font-mono text-secondary truncate">Thư mục: {analyzerFolder}</p>
          )}

          {analyzerResult && (
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 bg-subtle rounded border border-default">
                  <p className="text-[10px] text-muted uppercase tracking-wider font-semibold">Tổng dung lượng</p>
                  <p className="text-sm font-bold text-primary mt-1 font-mono">
                    {(analyzerResult.total_size_bytes / (1024 * 1024)).toFixed(2)} MB
                  </p>
                </div>
                <div className="p-3 bg-subtle rounded border border-default">
                  <p className="text-[10px] text-muted uppercase tracking-wider font-semibold">Tổng số tệp</p>
                  <p className="text-sm font-bold text-primary mt-1 font-mono">{analyzerResult.total_files}</p>
                </div>
                <div className="p-3 bg-subtle rounded border border-default">
                  <p className="text-[10px] text-muted uppercase tracking-wider font-semibold">Tổng số thư mục</p>
                  <p className="text-sm font-bold text-primary mt-1 font-mono">{analyzerResult.total_folders}</p>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-medium text-secondary mb-2">Các tệp chiếm nhiều dung lượng nhất:</h4>
                <div className="max-h-60 overflow-y-auto border border-default rounded bg-subtle divide-y divide-default font-mono">
                  {analyzerResult.top_large_files.map((f: any, idx: number) => (
                    <div key={idx} className="p-2.5 flex justify-between items-center text-xs">
                      <span className="text-secondary truncate max-w-[75%]">{f.rel_path}</span>
                      <span className="font-semibold text-primary shrink-0">
                        {(f.size_bytes / (1024 * 1024)).toFixed(2)} MB
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* DUPLICATE FINDER TAB */}
      {activeTab === 'duplicate' && (
        <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-xs font-medium text-primary">Tìm tệp trùng lặp (SHA-256 Content Match)</h3>
              <p className="text-[11px] text-muted">So khớp chính xác từng bit dữ liệu để nhận diện các bản sao thừa</p>
            </div>
            <Button variant="secondary" onClick={handleFindDuplicates} disabled={isProcessing}>
              <FolderOpen className="w-3.5 h-3.5 mr-1.5" />
              <span>{isProcessing ? t('common.processing') : 'Quét thư mục'}</span>
            </Button>
          </div>

          <div className="p-3 bg-subtle border border-default rounded text-xs text-secondary flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>An toàn: HPX labs không bao giờ tự xóa tệp. Tệp bạn chọn chỉ được chuyển vào Thùng rác và có thể khôi phục.</span>
          </div>

          {dupFolder && (
            <p className="text-xs font-mono text-secondary truncate">Đang quét: {dupFolder}</p>
          )}

          {dupResult.length > 0 ? (
            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-secondary font-medium">
                  Tìm thấy {dupResult.length} nhóm tệp giống nhau · lãng phí{' '}
                  {(dupResult.reduce((a: number, g: any) => a + g.size_bytes * (g.files.length - 1), 0) / 1048576).toFixed(2)} MB
                </span>
                <div className="flex gap-2">
                  <Button size="sm" variant="ghost" onClick={selectAllButFirst}>Chọn tất cả trừ bản đầu</Button>
                  {dupSelected.size > 0 && (
                    <Button size="sm" variant="ghost" onClick={() => setDupSelected(new Set())}>Bỏ chọn</Button>
                  )}
                  <Button size="sm" variant="danger" disabled={dupSelected.size === 0 || isProcessing} onClick={handleTrashDuplicates}>
                    Chuyển {dupSelected.size} tệp vào Thùng rác
                  </Button>
                </div>
              </div>
              {dupResult.map((group, idx) => (
                <div key={idx} className="p-3 bg-subtle rounded border border-default space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-primary font-medium">Nhóm #{idx + 1} ({group.count} bản sao trùng khớp)</span>
                    <Badge variant="outline">{(group.size_bytes / 1024).toFixed(1)} KB mỗi tệp</Badge>
                  </div>
                  <div className="space-y-1 font-mono text-[11px]">
                    {group.files.map((p: string, pIdx: number) => (
                      <label
                        key={pIdx}
                        className={`flex items-center gap-2 text-secondary bg-surface px-2.5 py-1.5 rounded border cursor-pointer ${dupSelected.has(p) ? 'border-[var(--danger)]/50' : 'border-default'}`}
                      >
                        <input type="checkbox" checked={dupSelected.has(p)} onChange={() => toggleDupSelect(p)} className="shrink-0" />
                        <span className="truncate flex-1" title={p}>{p}</span>
                        {pIdx === 0 && <Badge variant="outline">giữ</Badge>}
                        <button type="button" onClick={(e) => { e.preventDefault(); (window as any).api.revealFile(p); }} className="text-muted hover:text-primary shrink-0 cursor-pointer">Mở vị trí</button>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            dupFolder && !isProcessing && (
              <p className="text-xs text-muted italic">Không phát hiện tệp tin trùng lặp nào trong thư mục.</p>
            )
          )}
        </div>
      )}

      {/* TEXT DIFF TAB */}
      {activeTab === 'diff' && (
        <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-xs font-medium text-primary">So sánh văn bản (Text Diff Viewer)</h3>
              <p className="text-[11px] text-muted">Phát hiện từng dòng thay đổi, thêm mới (+) hoặc xóa bỏ (-)</p>
            </div>
            <Button variant="primary" onClick={handleComputeDiff}>
              So sánh khác biệt
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-muted mb-1.5">Văn bản gốc:</label>
              <textarea
                rows={6}
                value={diffText1}
                onChange={(e) => setDiffText1(e.target.value)}
                className="w-full bg-subtle border border-default rounded p-3 text-xs font-mono text-primary focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-xs text-muted mb-1.5">Văn bản chỉnh sửa:</label>
              <textarea
                rows={6}
                value={diffText2}
                onChange={(e) => setDiffText2(e.target.value)}
                className="w-full bg-subtle border border-default rounded p-3 text-xs font-mono text-primary focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          {diffLines.length > 0 && (
            <div className="border border-default rounded bg-subtle font-mono text-xs overflow-hidden divide-y divide-default">
              {diffLines.map((line, idx) => (
                <div
                  key={idx}
                  className={`px-3 py-1.5 flex gap-2 ${
                    line.type === 'added'
                      ? 'bg-emerald-500/10 text-emerald-400'
                      : line.type === 'removed'
                      ? 'bg-red-500/10 text-red-400 line-through'
                      : 'text-secondary'
                  }`}
                >
                  <span className="w-4 select-none opacity-50 font-bold">
                    {line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}
                  </span>
                  <span className="break-all">{line.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Result / Error Cards */}
      {result && <ResultCard success={true} message={result.message} />}
      {activeTab === 'rename' && canUndoRename && (
        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={handleUndoRename} disabled={isProcessing}>
            Hoàn tác lần đổi tên vừa rồi
          </Button>
        </div>
      )}
      {error && <ResultCard success={false} error={error} />}
    </div>
  );
};
