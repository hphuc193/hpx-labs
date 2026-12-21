import React, { useState } from 'react';
import {
  Code2,
  FileJson,
  Database,
  KeyRound,
  QrCode,
  Binary,
  Hash,
  Palette,
  Clock,
  Copy,
  CheckCircle2,
  AlertCircle,
  Check,
  Search,
  Eye,
  Sparkles,
  FileCode,
  Layers,
  Activity
} from 'lucide-react';
import { useNavIntent } from '../contexts/AppStateContext';
import { useI18n } from '../contexts/I18nContext';
import { useSettings } from '../contexts/SettingsContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ResultCard } from '../components/ResultCard';
import {
  formatJson,
  minifyJson,
  jsonToCsv,
  csvToJson,
  base64Encode,
  base64Decode,
  urlEncode,
  urlDecode,
  generateUuids,
  convertColors,
  testRegex,
  renderMarkdownToHtml,
  cleanSvg,
  sanitizeSvg,
  convertTimestamp,
  calculateContrastRatio
} from '../../../../../services/developer_tools/node_dev_ops';

export const DeveloperToolsScreen: React.FC = () => {
  const { t } = useI18n();
  const { settings: globalSettings } = useSettings();
  const [activeTab, setActiveTab] = useState<
    'json' | 'yaml' | 'csv' | 'sql' | 'jwt' | 'regex' | 'markdown' | 'svg' | 'base64' | 'uuid' | 'qr' | 'color_time' | 'contrast' | 'dataviz'
  >('json');

  useNavIntent('dev', (intent) => {
    if (intent.tab) setActiveTab(intent.tab as any);
  });

  // JSON states
  const [jsonInput, setJsonInput] = useState<string>('{\n  "toolkit": "HPhuc",\n  "localFirst": true,\n  "version": 1,\n  "features": ["Image", "PDF", "Media", "DevTools"]\n}');
  const [jsonOutput, setJsonOutput] = useState<string>('');
  const [jsonError, setJsonError] = useState<string>('');

  // YAML states
  const [yamlInput, setYamlInput] = useState<string>('app:\n  name: HPhuc Toolkit\n  offline: true\n  platforms:\n    - Windows\n    - macOS\n    - Linux');
  const [yamlOutput, setYamlOutput] = useState<string>('');

  // CSV states
  const [csvInput, setCsvInput] = useState<string>('[{"id": 1, "name": "Tool A", "status": "active"}, {"id": 2, "name": "Tool B", "status": "ready"}]');
  const [csvOutput, setCsvOutput] = useState<string>('');

  // SQL states
  const [sqlInput, setSqlInput] = useState<string>('select id, name, created_at, email from users where active = 1 and status in (\'approved\', \'pending\') order by id desc limit 50');
  const [sqlOutput, setSqlOutput] = useState<string>('');

  // JWT states
  const [jwtInput, setJwtInput] = useState<string>('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6Ik5ndXllbiBWYW4gQSIsImFkbWluIjp0cnVlLCJpYXQiOjE1MTYyMzkwMjJ9.XbPfbIHMI6arZ3Y922BhjWgQzWXcXNrz0ogtVhfEd2o');
  const [jwtHeader, setJwtHeader] = useState<any>(null);
  const [jwtPayload, setJwtPayload] = useState<any>(null);
  const [jwtWarning, setJwtWarning] = useState<string>('');
  const [jwtError, setJwtError] = useState<string>('');

  // Regex Sandbox states
  const [regexPattern, setRegexPattern] = useState<string>('([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})');
  const [regexFlags, setRegexFlags] = useState<string>('g');
  const [regexTestText, setRegexTestText] = useState<string>(
    'Liên hệ hỗ trợ qua support@hphuc.dev hoặc admin@company.com và info@domain.vn.'
  );
  const [regexMatches, setRegexMatches] = useState<any[]>([]);
  const [regexError, setRegexError] = useState<string>('');

  // Markdown states
  const [markdownInput, setMarkdownInput] = useState<string>(
    `# HPhuc Toolkit\n\nỨng dụng tiện ích tệp tin **Local-First**, bảo mật tuyệt đối.\n\n### Tính năng nổi bật:\n- Không cần tài khoản\n- Không gửi dữ liệu lên máy chủ\n- Xử lý siêu tốc với Python & FFmpeg\n\n\`\`\`javascript\nconsole.log("Welcome to HPhuc Toolkit!");\n\`\`\``
  );

  // SVG states
  const [svgInput, setSvgInput] = useState<string>(
    `<!-- Generator: HPhuc SVG -->\n<svg width="120" height="120" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">\n  <circle cx="60" cy="60" r="50" fill="#0070F3" />\n  <polygon points="60,25 72,50 99,53 79,72 85,99 60,84 35,99 41,72 21,53 48,50" fill="#FFFFFF"/>\n</svg>`
  );
  const [cleanedSvgOutput, setCleanedSvgOutput] = useState<string>('');

  // Base64 & URL states
  const [codecInput, setCodecInput] = useState<string>('Xin chào HPhuc Toolkit!');
  const [codecOutput, setCodecOutput] = useState<string>('');

  // UUID states
  const [uuidCount, setUuidCount] = useState<number>(5);
  const [uuidList, setUuidList] = useState<string[]>([]);

  // QR Code states
  const [qrText, setQrText] = useState<string>('https://github.com/hphuc-toolkit');
  const [qrFg, setQrFg] = useState<string>('#000000');
  const [qrBg, setQrBg] = useState<string>('#FFFFFF');
  const [qrImagePath, setQrImagePath] = useState<string>('');

  // Color & Timestamp states
  const [colorInput, setColorInput] = useState<string>('#0070F3');
  const [colorResult, setColorResult] = useState<any>(convertColors('#0070F3'));
  const [timeInput, setTimeInput] = useState<string>(String(Date.now()));
  const [timeResult, setTimeResult] = useState<any>(convertTimestamp(Date.now()));

  // Contrast Checker states
  const [fgColor, setFgColor] = useState<string>('#FFFFFF');
  const [bgColor, setBgColor] = useState<string>('#0070F3');
  const [contrastResult, setContrastResult] = useState<any>(calculateContrastRatio('#FFFFFF', '#0070F3'));

  // Data Viz states
  const [dataVizInput, setDataVizInput] = useState<string>(
    'Nhãn,Giá trị\nTháng 1,45\nTháng 2,78\nTháng 3,62\nTháng 4,95\nTháng 5,120\nTháng 6,110'
  );
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar');

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyToClipboard = (text: string, key = 'default') => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  // JSON handlers
  const handleFormatJson = () => {
    const res = formatJson(jsonInput);
    if (res.success) {
      setJsonOutput(res.result!);
      setJsonError('');
    } else {
      setJsonError(res.error!);
    }
  };

  const handleMinifyJson = () => {
    const res = minifyJson(jsonInput);
    if (res.success) {
      setJsonOutput(res.result!);
      setJsonError('');
    } else {
      setJsonError(res.error!);
    }
  };

  // YAML handlers
  const handleYamlToJson = async () => {
    try {
      const res = await (window as any).api.executeTask({
        action: 'dev:yaml_to_json',
        params: { yaml_str: yamlInput }
      });
      if (res.success) setYamlOutput(res.data.json_str);
    } catch (e: any) {
      setYamlOutput(e.message);
    }
  };

  const handleJsonToYaml = async () => {
    try {
      const res = await (window as any).api.executeTask({
        action: 'dev:json_to_yaml',
        params: { json_str: yamlInput }
      });
      if (res.success) setYamlOutput(res.data.yaml_str);
    } catch (e: any) {
      setYamlOutput(e.message);
    }
  };

  // CSV handlers
  const handleJsonToCsv = () => {
    const res = jsonToCsv(csvInput);
    if (res.success) setCsvOutput(res.result!);
    else setCsvOutput(`Lỗi: ${res.error}`);
  };

  const handleCsvToJson = () => {
    const res = csvToJson(csvInput);
    if (res.success) setCsvOutput(res.result!);
    else setCsvOutput(`Lỗi: ${res.error}`);
  };

  // SQL handler
  const handleFormatSql = async () => {
    try {
      const res = await (window as any).api.executeTask({
        action: 'dev:sql_format',
        params: { sql_text: sqlInput, case: 'upper' }
      });
      if (res.success) {
        setSqlOutput(res.data.formatted_sql);
      }
    } catch (e: any) {
      setSqlOutput(e.message);
    }
  };

  // JWT handler
  const handleDecodeJwt = async () => {
    const res = await (window as any).api.decodeJwt(jwtInput);
    if (res.success) {
      setJwtHeader(res.header);
      setJwtPayload(res.payload);
      setJwtWarning(res.warning);
      setJwtError('');
    } else {
      setJwtError(res.error);
      setJwtHeader(null);
      setJwtPayload(null);
    }
  };

  // Regex handler
  const handleTestRegex = () => {
    const res = testRegex(regexPattern, regexFlags, regexTestText);
    if (res.success) {
      setRegexMatches(res.matches || []);
      setRegexError('');
    } else {
      setRegexError(res.error || 'Biểu thức chính quy không hợp lệ');
      setRegexMatches([]);
    }
  };

  // SVG cleaner handler
  const handleCleanSvg = () => {
    const res = cleanSvg(svgInput);
    if (res.success) {
      setCleanedSvgOutput(res.result || '');
    }
  };

  // QR code handler
  const handleGenerateQr = async () => {
    try {
      const appPaths = await (window as any).api?.getAppPaths?.();
      const baseDir = globalSettings.defaultOutputDir || appPaths?.defaultOutputDir || appPaths?.downloads || '.';
      const outPath = `${baseDir.replace(/[\\/]$/, '')}\\qrcode_${Date.now()}.png`;
      const res = await (window as any).api.executeTask({
        action: 'dev:qr',
        params: {
          data: qrText,
          output_path: outPath,
          fg_color: qrFg,
          bg_color: qrBg
        }
      });
      if (res.success) {
        setQrImagePath(outPath);
      }
    } catch (e) {}
  };

  const tabs = [
    { id: 'json', label: t('dev.tab_json'), icon: FileJson },
    { id: 'yaml', label: t('dev.tab_yaml'), icon: Code2 },
    { id: 'csv', label: t('dev.tab_csv'), icon: Database },
    { id: 'sql', label: t('dev.tab_sql'), icon: FileCode },
    { id: 'jwt', label: t('dev.tab_jwt'), icon: KeyRound },
    { id: 'regex', label: t('dev.tab_regex'), icon: Search },
    { id: 'markdown', label: t('dev.tab_markdown'), icon: Eye },
    { id: 'svg', label: t('dev.tab_svg'), icon: Sparkles },
    { id: 'base64', label: t('dev.tab_base64'), icon: Binary },
    { id: 'uuid', label: t('dev.tab_uuid'), icon: Hash },
    { id: 'qr', label: t('dev.tab_qr'), icon: QrCode },
    { id: 'color_time', label: 'Color & Time', icon: Palette },
    { id: 'contrast', label: 'WCAG Contrast', icon: Palette },
    { id: 'dataviz', label: 'Data Viz Studio', icon: Activity },
  ];

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-primary flex items-center gap-2">
          <Code2 className="w-5 h-5 text-accent" />
          <span>{t('dev.title')}</span>
        </h1>
        <p className="text-secondary text-xs mt-1">
          {t('dev.subtitle')}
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
              onClick={() => setActiveTab(tab.id as any)}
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

      {/* JSON TAB */}
      {activeTab === 'json' && (
        <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
          <div className="flex gap-2">
            <Button variant="primary" onClick={handleFormatJson}>
              Format (Làm đẹp)
            </Button>
            <Button variant="secondary" onClick={handleMinifyJson}>
              Minify (Nén gọn)
            </Button>
          </div>

          {jsonError && (
            <div className="p-3 rounded bg-red-500/10 border border-red-500/30 text-xs text-red-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{jsonError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-muted mb-1.5">JSON Đầu vào:</label>
              <textarea
                rows={14}
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                className="w-full bg-subtle border border-default rounded p-3 text-xs font-mono text-primary focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs text-muted">Kết quả:</label>
                {jsonOutput && (
                  <button
                    onClick={() => copyToClipboard(jsonOutput, 'json')}
                    className="text-xs text-secondary hover:text-primary flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'json' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedKey === 'json' ? t('common.copied') : t('common.copy')}</span>
                  </button>
                )}
              </div>
              <textarea
                readOnly
                rows={14}
                value={jsonOutput}
                placeholder="Kết quả JSON sau khi định dạng sẽ hiển thị ở đây..."
                className="w-full bg-subtle border border-default rounded p-3 text-xs font-mono text-primary focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}



      {/* YAML TAB */}
      {activeTab === 'yaml' && (
        <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
          <div className="flex gap-2">
            <Button variant="primary" onClick={handleYamlToJson}>
              YAML sang JSON
            </Button>
            <Button variant="secondary" onClick={handleJsonToYaml}>
              JSON sang YAML
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-muted mb-1.5">Dữ liệu đầu vào (YAML / JSON):</label>
              <textarea
                rows={12}
                value={yamlInput}
                onChange={(e) => setYamlInput(e.target.value)}
                className="w-full bg-subtle border border-default rounded p-3 text-xs font-mono text-primary focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs text-muted">Kết quả chuyển đổi:</label>
                {yamlOutput && (
                  <button
                    onClick={() => copyToClipboard(yamlOutput, 'yaml')}
                    className="text-xs text-secondary hover:text-primary flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'yaml' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedKey === 'yaml' ? t('common.copied') : t('common.copy')}</span>
                  </button>
                )}
              </div>
              <textarea
                readOnly
                rows={12}
                value={yamlOutput}
                className="w-full bg-subtle border border-default rounded p-3 text-xs font-mono text-primary focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}



      {/* CSV TAB */}
      {activeTab === 'csv' && (
        <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
          <div className="flex gap-2">
            <Button variant="primary" onClick={handleJsonToCsv}>
              JSON sang CSV
            </Button>
            <Button variant="secondary" onClick={handleCsvToJson}>
              CSV sang JSON
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-muted mb-1.5">Dữ liệu nguồn:</label>
              <textarea
                rows={12}
                value={csvInput}
                onChange={(e) => setCsvInput(e.target.value)}
                className="w-full bg-subtle border border-default rounded p-3 text-xs font-mono text-primary focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs text-muted">Kết quả:</label>
                {csvOutput && (
                  <button
                    onClick={() => copyToClipboard(csvOutput, 'csv')}
                    className="text-xs text-secondary hover:text-primary flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'csv' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedKey === 'csv' ? t('common.copied') : t('common.copy')}</span>
                  </button>
                )}
              </div>
              <textarea
                readOnly
                rows={12}
                value={csvOutput}
                className="w-full bg-subtle border border-default rounded p-3 text-xs font-mono text-primary focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}



      {/* SQL TAB */}
      {activeTab === 'sql' && (
        <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
          <div className="flex justify-between items-center">
            <Button variant="primary" onClick={handleFormatSql}>
              Định dạng SQL (Upper Keywords)
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-muted mb-1.5">Câu lệnh SQL ban đầu:</label>
              <textarea
                rows={12}
                value={sqlInput}
                onChange={(e) => setSqlInput(e.target.value)}
                className="w-full bg-subtle border border-default rounded p-3 text-xs font-mono text-primary focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs text-muted">SQL đã chuẩn hóa:</label>
                {sqlOutput && (
                  <button
                    onClick={() => copyToClipboard(sqlOutput, 'sql')}
                    className="text-xs text-secondary hover:text-primary flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'sql' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedKey === 'sql' ? t('common.copied') : t('common.copy')}</span>
                  </button>
                )}
              </div>
              <textarea
                readOnly
                rows={12}
                value={sqlOutput}
                className="w-full bg-subtle border border-default rounded p-3 text-xs font-mono text-primary focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}



      {/* JWT TAB */}
      {activeTab === 'jwt' && (
        <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
          <div className="flex justify-between items-center">
            <Button variant="primary" onClick={handleDecodeJwt}>
              Giải mã Token JWT
            </Button>
          </div>

          <div>
            <label className="block text-xs text-muted mb-1.5">Dán chuỗi JWT Token (3 phần Header.Payload.Signature):</label>
            <textarea
              rows={3}
              value={jwtInput}
              onChange={(e) => setJwtInput(e.target.value)}
              className="w-full bg-subtle border border-default rounded p-3 text-xs font-mono text-primary focus:outline-none focus:border-accent"
            />
          </div>

          <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded text-xs text-amber-300">
            {t('dev.jwt_warning')}
          </div>

          {jwtError && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded text-xs text-red-400">
              {jwtError}
            </div>
          )}

          {jwtPayload && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div>
                <h4 className="text-xs font-semibold text-secondary mb-1">Header (Thuật toán):</h4>
                <pre className="p-3 rounded bg-subtle border border-default text-xs font-mono text-primary overflow-x-auto">
                  {JSON.stringify(jwtHeader, null, 2)}
                </pre>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-secondary mb-1">Payload (Dữ liệu Claims):</h4>
                <pre className="p-3 rounded bg-subtle border border-default text-xs font-mono text-primary overflow-x-auto">
                  {JSON.stringify(jwtPayload, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}

      {/* REGEX SANDBOX TAB */}
      {activeTab === 'regex' && (
        <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-xs font-medium text-primary">Kiểm tra Biểu thức Chính quy (Regex Sandbox)</h3>
              <p className="text-[11px] text-muted">Test nhanh mẫu regex, kiểm tra nhóm capture và đếm số lần khớp</p>
            </div>
            <Button variant="primary" onClick={handleTestRegex}>
              Chạy kiểm tra (Match)
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-3">
              <label className="block text-xs text-muted mb-1.5">Mẫu Regular Expression:</label>
              <input
                type="text"
                value={regexPattern}
                onChange={(e) => setRegexPattern(e.target.value)}
                placeholder="VD: [a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}"
                className="w-full bg-subtle border border-default rounded px-3 py-2 text-xs font-mono text-primary focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-xs text-muted mb-1.5">Flags (Cờ):</label>
              <input
                type="text"
                value={regexFlags}
                onChange={(e) => setRegexFlags(e.target.value)}
                placeholder="g, i, m, s..."
                className="w-full bg-subtle border border-default rounded px-3 py-2 text-xs font-mono text-primary focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-muted mb-1.5">Văn bản kiểm tra (Test String):</label>
            <textarea
              rows={4}
              value={regexTestText}
              onChange={(e) => setRegexTestText(e.target.value)}
              className="w-full bg-subtle border border-default rounded p-3 text-xs font-mono text-primary focus:outline-none focus:border-accent"
            />
          </div>

          {regexError && (
            <div className="p-3 rounded bg-red-500/10 border border-red-500/30 text-xs text-red-400">
              {regexError}
            </div>
          )}

          {regexMatches.length > 0 && (
            <div className="space-y-2 pt-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-medium text-secondary">Khớp được {regexMatches.length} kết quả:</span>
                <Badge variant="success">{regexMatches.length} matches</Badge>
              </div>

              <div className="max-h-60 overflow-y-auto border border-default rounded bg-subtle divide-y divide-default font-mono text-xs">
                {regexMatches.map((m, idx) => (
                  <div key={idx} className="p-2.5 flex flex-col gap-1">
                    <div className="flex justify-between text-primary">
                      <span className="text-muted">#{idx + 1} tại vị trí {m.index}:</span>
                      <span className="text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded">{m.match}</span>
                    </div>
                    {m.groups && m.groups.length > 0 && (
                      <div className="text-[11px] text-secondary flex flex-wrap gap-2 pl-4 pt-1">
                        {m.groups.map((g: string, gIdx: number) => (
                          <span key={gIdx} className="bg-surface px-1.5 py-0.5 rounded border border-default">
                            Group {gIdx + 1}: <span className="text-accent">{g}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MARKDOWN LIVE PREVIEW TAB */}
      {activeTab === 'markdown' && (
        <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-xs font-medium text-primary">Trình xem trước Markdown thời gian thực</h3>
              <p className="text-[11px] text-muted">Hỗ trợ headers, lists, code block, bold/italic và link</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-muted mb-1.5">Mã nguồn Markdown:</label>
              <textarea
                rows={14}
                value={markdownInput}
                onChange={(e) => setMarkdownInput(e.target.value)}
                className="w-full bg-subtle border border-default rounded p-3 text-xs font-mono text-primary focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-xs text-muted mb-1.5">Kết quả hiển thị (Rendered):</label>
              <div
                className="w-full h-[272px] overflow-y-auto bg-subtle border border-default rounded p-4 text-xs text-primary leading-relaxed"
                dangerouslySetInnerHTML={{ __html: renderMarkdownToHtml(markdownInput) }}
              />
            </div>
          </div>
        </div>
      )}



      {/* SVG VISUALIZER & CLEANER TAB */}
      {activeTab === 'svg' && (
        <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-xs font-medium text-primary">Xem trước & Dọn dẹp mã SVG</h3>
              <p className="text-[11px] text-muted">Loại bỏ chú thích, doctype, làm sạch khoảng trắng thừa và xem ảnh trực tiếp</p>
            </div>
            <Button variant="primary" onClick={handleCleanSvg}>
              Dọn dẹp mã SVG
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-muted mb-1.5">Mã nguồn SVG XML:</label>
              <textarea
                rows={10}
                value={svgInput}
                onChange={(e) => setSvgInput(e.target.value)}
                className="w-full bg-subtle border border-default rounded p-3 text-xs font-mono text-primary focus:outline-none focus:border-accent"
              />

              {cleanedSvgOutput && (
                <div className="mt-3">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[11px] text-secondary font-medium">SVG đã dọn dẹp:</span>
                    <button
                      onClick={() => copyToClipboard(cleanedSvgOutput, 'svg')}
                      className="text-[11px] text-secondary hover:text-primary flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === 'svg' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedKey === 'svg' ? t('common.copied') : t('common.copy')}</span>
                    </button>
                  </div>
                  <textarea
                    readOnly
                    rows={4}
                    value={cleanedSvgOutput}
                    className="w-full bg-subtle border border-default rounded p-2 text-xs font-mono text-primary"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs text-muted mb-1.5">Khung xem trước trực quan (Rendered Preview):</label>
              <div
                className="w-full h-[230px] flex items-center justify-center bg-subtle border border-default rounded p-4 checkerboard overflow-hidden"
                dangerouslySetInnerHTML={{ __html: sanitizeSvg(svgInput) }}
              />
            </div>
          </div>
        </div>
      )}



      {/* BASE64 & URL TAB */}
      {activeTab === 'base64' && (
        <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setCodecOutput(base64Encode(codecInput))}>
              Base64 Encode
            </Button>
            <Button variant="secondary" onClick={() => {
              const res = base64Decode(codecInput);
              setCodecOutput(res.success ? res.result! : `Lỗi: ${res.error}`);
            }}>
              Base64 Decode
            </Button>
            <Button variant="secondary" onClick={() => setCodecOutput(urlEncode(codecInput))}>
              URL Encode
            </Button>
            <Button variant="secondary" onClick={() => {
              const res = urlDecode(codecInput);
              setCodecOutput(res.success ? res.result! : `Lỗi: ${res.error}`);
            }}>
              URL Decode
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-muted mb-1.5">Chuỗi ban đầu:</label>
              <textarea
                rows={10}
                value={codecInput}
                onChange={(e) => setCodecInput(e.target.value)}
                className="w-full bg-subtle border border-default rounded p-3 text-xs font-mono text-primary focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs text-muted">Kết quả mã hóa / giải mã:</label>
                {codecOutput && (
                  <button
                    onClick={() => copyToClipboard(codecOutput, 'codec')}
                    className="text-xs text-secondary hover:text-primary flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'codec' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedKey === 'codec' ? t('common.copied') : t('common.copy')}</span>
                  </button>
                )}
              </div>
              <textarea
                readOnly
                rows={10}
                value={codecOutput}
                className="w-full bg-subtle border border-default rounded p-3 text-xs font-mono text-primary focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}



      {/* UUID GENERATOR TAB */}
      {activeTab === 'uuid' && (
        <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
          <div className="flex items-center gap-3">
            <div>
              <label className="block text-xs text-muted mb-1.5">Số lượng UUID v4:</label>
              <input
                type="number"
                min={1}
                max={50}
                value={uuidCount}
                onChange={(e) => setUuidCount(parseInt(e.target.value) || 1)}
                className="w-28 bg-subtle border border-default rounded px-3 py-2 text-xs font-mono text-primary focus:outline-none focus:border-accent"
              />
            </div>
            <div className="pt-5">
              <Button variant="primary" onClick={() => setUuidList(generateUuids(uuidCount))}>
                Tạo UUID ngẫu nhiên
              </Button>
            </div>
          </div>

          {uuidList.length > 0 && (
            <div className="space-y-2 pt-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-medium text-secondary">Danh sách mã UUID:</span>
                <button
                  onClick={() => copyToClipboard(uuidList.join('\n'), 'uuidAll')}
                  className="text-xs text-secondary hover:text-primary flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === 'uuidAll' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'uuidAll' ? t('common.copied') : 'Sao chép tất cả'}</span>
                </button>
              </div>
              <div className="border border-default rounded bg-subtle divide-y divide-default font-mono text-xs">
                {uuidList.map((id, idx) => (
                  <div key={idx} className="p-2.5 flex justify-between items-center text-primary">
                    <span>{id}</span>
                    <button
                      onClick={() => copyToClipboard(id, `uuid-${idx}`)}
                      className="text-muted hover:text-primary cursor-pointer"
                    >
                      {copiedKey === `uuid-${idx}` ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* QR CODE GENERATOR TAB */}
      {activeTab === 'qr' && (
        <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs text-muted mb-1.5">Nội dung văn bản hoặc URL:</label>
              <input
                type="text"
                value={qrText}
                onChange={(e) => setQrText(e.target.value)}
                className="w-full bg-subtle border border-default rounded px-3 py-2 text-xs text-primary focus:outline-none focus:border-accent"
              />
            </div>
            <div className="flex gap-2">
              <div>
                <label className="block text-xs text-muted mb-1.5">Màu nét:</label>
                <input
                  type="color"
                  value={qrFg}
                  onChange={(e) => setQrFg(e.target.value)}
                  className="w-12 h-8 rounded bg-subtle border border-default p-0 cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-xs text-muted mb-1.5">Màu nền:</label>
                <input
                  type="color"
                  value={qrBg}
                  onChange={(e) => setQrBg(e.target.value)}
                  className="w-12 h-8 rounded bg-subtle border border-default p-0 cursor-pointer"
                />
              </div>
            </div>
          </div>

          <Button variant="primary" onClick={handleGenerateQr}>
            Tạo ảnh QR Code
          </Button>

          {qrImagePath && (
            <div className="p-4 bg-subtle rounded border border-default flex flex-col items-center gap-3">
              <img
                src={`file:///${qrImagePath.replace(/\\/g, '/')}`}
                alt="QR Code"
                className="w-48 h-48 border border-default rounded bg-white p-2 object-contain"
              />
              <span className="text-xs font-mono text-secondary break-all">{qrImagePath}</span>
            </div>
          )}
        </div>
      )}

      {/* COLOR & TIMESTAMP CONVERTER TAB */}
      {activeTab === 'color_time' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Color */}
          <div className="p-5 rounded-lg bg-surface border border-default space-y-3">
            <h3 className="text-xs font-medium text-primary">Chuyển đổi Hệ màu (Color Converter)</h3>
            <div>
              <label className="block text-xs text-muted mb-1.5">Nhập mã HEX:</label>
              <input
                type="text"
                value={colorInput}
                onChange={(e) => {
                  setColorInput(e.target.value);
                  const c = convertColors(e.target.value);
                  if (c) setColorResult(c);
                }}
                className="w-full bg-subtle border border-default rounded px-3 py-2 text-xs font-mono text-primary focus:outline-none focus:border-accent"
              />
            </div>

            {colorResult && (
              <div className="space-y-2 pt-2">
                <div
                  className="h-12 rounded border border-default"
                  style={{ backgroundColor: colorResult.hex }}
                />
                <div className="space-y-1 font-mono text-xs">
                  <div className="p-2 bg-subtle rounded border border-default flex justify-between">
                    <span className="text-muted">HEX:</span>
                    <span className="text-primary font-bold">{colorResult.hex}</span>
                  </div>
                  <div className="p-2 bg-subtle rounded border border-default flex justify-between">
                    <span className="text-muted">RGB:</span>
                    <span className="text-primary font-bold">{colorResult.rgb}</span>
                  </div>
                  <div className="p-2 bg-subtle rounded border border-default flex justify-between">
                    <span className="text-muted">HSL:</span>
                    <span className="text-primary font-bold">{colorResult.hsl}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Timestamp */}
          <div className="p-5 rounded-lg bg-surface border border-default space-y-3">
            <h3 className="text-xs font-medium text-primary">Chuyển đổi Dấu thời gian (Timestamp)</h3>
            <div>
              <label className="block text-xs text-muted mb-1.5">Nhập Unix Epoch (giây/mili) hoặc ISO date:</label>
              <input
                type="text"
                value={timeInput}
                onChange={(e) => {
                  setTimeInput(e.target.value);
                  const res = convertTimestamp(e.target.value);
                  if (res) setTimeResult(res);
                }}
                className="w-full bg-subtle border border-default rounded px-3 py-2 text-xs font-mono text-primary focus:outline-none focus:border-accent"
              />
            </div>

            {timeResult && (
              <div className="space-y-2 pt-2 font-mono text-xs">
                <div className="p-2 bg-subtle rounded border border-default flex justify-between">
                  <span className="text-muted">Unix Sec:</span>
                  <span className="text-primary font-bold">{timeResult.unixSec}</span>
                </div>
                <div className="p-2 bg-subtle rounded border border-default flex justify-between">
                  <span className="text-muted">Unix Milliseconds:</span>
                  <span className="text-primary font-bold">{timeResult.unixMs}</span>
                </div>
                <div className="p-2 bg-subtle rounded border border-default flex justify-between">
                  <span className="text-muted">ISO 8601:</span>
                  <span className="text-primary font-bold">{timeResult.iso}</span>
                </div>
                <div className="p-2 bg-subtle rounded border border-default flex justify-between">
                  <span className="text-muted">Giờ địa phương:</span>
                  <span className="text-primary font-bold">{timeResult.local}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* WCAG CONTRAST CHECKER TAB */}
      {activeTab === 'contrast' && (
        <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-xs font-medium text-primary">Kiểm tra Độ tương phản Màu sắc WCAG 2.1</h3>
              <p className="text-[11px] text-muted">Đo lường tỷ lệ tương phản chữ/nền chuẩn xác theo chuẩn tiếp cận quốc tế</p>
            </div>
            {contrastResult && (
              <Badge variant={contrastResult.normalAa ? 'success' : 'error'}>
                Tỷ lệ: {contrastResult.ratio} : 1
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[11px] text-muted block mb-1">Màu chữ (Foreground):</label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={fgColor}
                  onChange={(e) => {
                    setFgColor(e.target.value);
                    setContrastResult(calculateContrastRatio(e.target.value, bgColor));
                  }}
                  className="w-10 h-8 rounded bg-subtle border border-default p-0 cursor-pointer"
                />
                <input
                  type="text"
                  value={fgColor}
                  onChange={(e) => {
                    setFgColor(e.target.value);
                    setContrastResult(calculateContrastRatio(e.target.value, bgColor));
                  }}
                  className="flex-1 bg-subtle border border-default rounded px-3 py-1.5 text-xs font-mono text-primary uppercase"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] text-muted block mb-1">Màu nền (Background):</label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => {
                    setBgColor(e.target.value);
                    setContrastResult(calculateContrastRatio(fgColor, e.target.value));
                  }}
                  className="w-10 h-8 rounded bg-subtle border border-default p-0 cursor-pointer"
                />
                <input
                  type="text"
                  value={bgColor}
                  onChange={(e) => {
                    setBgColor(e.target.value);
                    setContrastResult(calculateContrastRatio(fgColor, e.target.value));
                  }}
                  className="flex-1 bg-subtle border border-default rounded px-3 py-1.5 text-xs font-mono text-primary uppercase"
                />
              </div>
            </div>
          </div>

          {/* Live Preview Card */}
          <div
            className="p-6 rounded-lg border border-default transition-colors"
            style={{ backgroundColor: bgColor, color: fgColor }}
          >
            <h4 className="text-base font-bold">Văn bản tiêu đề mẫu (Heading 18pt+)</h4>
            <p className="text-xs mt-1 leading-relaxed">
              Đây là đoạn văn bản minh họa để bạn kiểm tra khả năng đọc thực tế trên màn hình máy tính. Độ tương phản cao giúp giảm mỏi mắt và thân thiện với người dùng.
            </p>
            <div className="mt-3">
              <span
                className="px-3 py-1 rounded text-xs font-semibold border inline-block"
                style={{ borderColor: fgColor }}
              >
                Nút bấm mẫu
              </span>
            </div>
          </div>

          {/* Compliance Matrix */}
          {contrastResult && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="p-3 bg-subtle rounded border border-default text-xs space-y-1">
                <div className="flex justify-between items-center">
                  <span className="text-secondary font-medium">Chữ thường (&lt;18pt)</span>
                  <Badge variant={contrastResult.normalAa ? 'success' : 'error'}>
                    {contrastResult.normalAa ? 'ĐẠT (AA)' : 'TRƯỢT'}
                  </Badge>
                </div>
                <p className="text-[10px] text-muted">Yêu cầu tối thiểu: 4.5:1 (AAA: 7.0:1)</p>
              </div>

              <div className="p-3 bg-subtle rounded border border-default text-xs space-y-1">
                <div className="flex justify-between items-center">
                  <span className="text-secondary font-medium">Chữ lớn (&ge;18pt)</span>
                  <Badge variant={contrastResult.largeAa ? 'success' : 'error'}>
                    {contrastResult.largeAa ? 'ĐẠT (AA)' : 'TRƯỢT'}
                  </Badge>
                </div>
                <p className="text-[10px] text-muted">Yêu cầu tối thiểu: 3.0:1 (AAA: 4.5:1)</p>
              </div>

              <div className="p-3 bg-subtle rounded border border-default text-xs space-y-1">
                <div className="flex justify-between items-center">
                  <span className="text-secondary font-medium">Thành phần UI & Viền</span>
                  <Badge variant={contrastResult.uiAa ? 'success' : 'error'}>
                    {contrastResult.uiAa ? 'ĐẠT' : 'TRƯỢT'}
                  </Badge>
                </div>
                <p className="text-[10px] text-muted">Yêu cầu tối thiểu: 3.0:1</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* DATA VISUALIZATION MINI STUDIO TAB */}
      {activeTab === 'dataviz' && (
        <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-xs font-medium text-primary">Data Visualization Mini Studio</h3>
              <p className="text-[11px] text-muted">Tạo biểu đồ trực quan SVG từ dữ liệu bảng CSV hoặc JSON cục bộ</p>
            </div>
            <div className="flex gap-1">
              <Button
                variant={chartType === 'bar' ? 'primary' : 'secondary'}
                onClick={() => setChartType('bar')}
                className="text-xs"
              >
                Cột (Bar)
              </Button>
              <Button
                variant={chartType === 'line' ? 'primary' : 'secondary'}
                onClick={() => setChartType('line')}
                className="text-xs"
              >
                Đường (Line)
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-[11px] text-muted block mb-1">Dữ liệu CSV đầu vào (Nhãn, Giá trị):</label>
              <textarea
                rows={10}
                value={dataVizInput}
                onChange={(e) => setDataVizInput(e.target.value)}
                className="w-full bg-subtle border border-default rounded p-2.5 text-xs font-mono text-primary focus:outline-none focus:border-accent"
              />
            </div>

            <div className="md:col-span-2 p-4 bg-subtle rounded border border-default flex flex-col items-center justify-center">
              {/* Render dynamic SVG Chart */}
              {(() => {
                const rows = dataVizInput
                  .trim()
                  .split(/\r?\n/)
                  .map((r) => r.split(','))
                  .filter((r) => r.length >= 2 && !isNaN(Number(r[1].trim())));
                if (rows.length === 0) return <p className="text-xs text-muted">Dữ liệu không hợp lệ</p>;

                const labels = rows.map((r) => r[0].trim());
                const values = rows.map((r) => Number(r[1].trim()));
                const maxVal = Math.max(...values, 10);
                const chartH = 160;
                const chartW = 420;

                return (
                  <div className="w-full flex flex-col items-center gap-2">
                    <svg width={chartW} height={chartH + 40} viewBox={`0 0 ${chartW} ${chartH + 40}`} className="overflow-visible">
                      {/* Grid background lines */}
                      <line x1="40" y1="20" x2={chartW} y2="20" stroke="#334155" strokeDasharray="3 3" />
                      <line x1="40" y1={chartH / 2} x2={chartW} y2={chartH / 2} stroke="#334155" strokeDasharray="3 3" />
                      <line x1="40" y1={chartH} x2={chartW} y2={chartH} stroke="#475569" strokeWidth="1.5" />

                      {chartType === 'bar' &&
                        values.map((v, i) => {
                          const barW = Math.max(16, (chartW - 60) / values.length - 12);
                          const barH = (v / maxVal) * (chartH - 25);
                          const x = 50 + i * ((chartW - 60) / values.length);
                          const y = chartH - barH;
                          return (
                            <g key={i}>
                              <rect x={x} y={y} width={barW} height={barH} rx="3" fill="#0070F3" />
                              <text x={x + barW / 2} y={y - 5} fill="#FFFFFF" fontSize="10" fontFamily="Segoe UI" textAnchor="middle">
                                {v}
                              </text>
                              <text x={x + barW / 2} y={chartH + 18} fill="#94A3B8" fontSize="10" fontFamily="Segoe UI" textAnchor="middle">
                                {labels[i]}
                              </text>
                            </g>
                          );
                        })}

                      {chartType === 'line' && (
                        <g>
                          <polyline
                            fill="none"
                            stroke="#0070F3"
                            strokeWidth="2.5"
                            points={values
                              .map((v, i) => {
                                const x = 50 + i * ((chartW - 80) / Math.max(1, values.length - 1));
                                const y = chartH - (v / maxVal) * (chartH - 25);
                                return `${x},${y}`;
                              })
                              .join(' ')}
                          />
                          {values.map((v, i) => {
                            const x = 50 + i * ((chartW - 80) / Math.max(1, values.length - 1));
                            const y = chartH - (v / maxVal) * (chartH - 25);
                            return (
                              <g key={i}>
                                <circle cx={x} cy={y} r="4" fill="#38BDF8" stroke="#0070F3" strokeWidth="2" />
                                <text x={x} y={y - 8} fill="#FFFFFF" fontSize="10" fontFamily="Segoe UI" textAnchor="middle">
                                  {v}
                                </text>
                                <text x={x} y={chartH + 18} fill="#94A3B8" fontSize="10" fontFamily="Segoe UI" textAnchor="middle">
                                  {labels[i]}
                                </text>
                              </g>
                            );
                          })}
                        </g>
                      )}
                    </svg>
                    <span className="text-[11px] text-muted font-mono">Biểu đồ vector SVG được dựng theo thời gian thực</span>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
