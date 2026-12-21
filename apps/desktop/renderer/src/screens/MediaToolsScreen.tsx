import React, { useState, useEffect, useRef } from 'react';
import {
  Video,
  Music,
  Scissors,
  Film,
  Camera,
  Play,
  VolumeX,
  ArrowRight,
  Info
} from 'lucide-react';
import { Tabs, TabItem } from '../components/ui/Tabs';
import { Button } from '../components/ui/Button';
import { FileDropZone } from '../components/FileDropZone';
import { OutputConfig, OutputSettings } from '../components/OutputConfig';
import { ResultCard } from '../components/ResultCard';
import { useNavIntent } from '../contexts/AppStateContext';
import { useI18n } from '../contexts/I18nContext';
import { useSettings } from '../contexts/SettingsContext';

export const MediaToolsScreen: React.FC = () => {
  const { t } = useI18n();
  const { settings: globalSettings } = useSettings();

  const [activeTab, setActiveTab] = useState<string>('convert');
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);

  useNavIntent('media', (intent) => {
    if (intent.tab) setActiveTab(intent.tab as any);
    if (intent.files?.length) setSelectedFiles(intent.files);
  });
  const selectedFile = selectedFiles[0] || '';

  const [outputSettings, setOutputSettings] = useState<OutputSettings>({
    mode: 'source',
    customDir: '',
    suffix: '_media',
    prefix: '',
    autoOpen: true
  });

  const [mediaInfo, setMediaInfo] = useState<any>(null);

  // Convert states
  const [targetExt, setTargetExt] = useState<string>('mp4');
  const [resolution, setResolution] = useState<string>('original');
  const [crf, setCrf] = useState<number>(23);
  const [removeAudio, setRemoveAudio] = useState<boolean>(false);

  // Trim states
  const [startTime, setStartTime] = useState<string>('00:00:00');
  const [duration, setDuration] = useState<string>('00:00:10');

  // Audio extraction states
  const [audioFormat, setAudioFormat] = useState<string>('mp3');
  const [audioBitrate, setAudioBitrate] = useState<string>('192k');

  // Frame snapshot states
  const [frameTimestamp, setFrameTimestamp] = useState<string>('00:00:01');

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string>('');

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const tabs: TabItem[] = [
    { id: 'convert', label: t('media.tab_convert') },
    { id: 'trim', label: t('media.tab_trim') },
    { id: 'audio', label: t('media.tab_audio') },
    { id: 'gif', label: t('media.tab_gif') },
    { id: 'frame', label: t('media.tab_frame') }
  ];

  // Helper to compute resolved target output filepath
  const computeOutputPath = (ext: string): string => {
    let dir = globalSettings.defaultOutputDir || '.';
    if (outputSettings.mode === 'source' && selectedFile) {
      dir = selectedFile.substring(0, Math.max(selectedFile.lastIndexOf('\\'), selectedFile.lastIndexOf('/')));
    } else if (outputSettings.mode === 'custom' && outputSettings.customDir) {
      dir = outputSettings.customDir;
    }

    const filenameWithoutExt = selectedFile
      ? selectedFile.split('\\').pop()?.split('/').pop()?.replace(/\.[^/.]+$/, '') || 'media'
      : 'media';

    const pfx = outputSettings.prefix || '';
    const sfx = outputSettings.suffix || '';
    return `${dir}\\${pfx}${filenameWithoutExt}${sfx}.${ext.replace(/^\./, '')}`;
  };

  // Query media metadata on file selection
  useEffect(() => {
    if (selectedFile) {
      setResult(null);
      setError('');
      (async () => {
        try {
          const infoRes = await (window as any).api.executeTask({
            action: 'media:info',
            params: { input_path: selectedFile }
          });
          if (infoRes.success) {
            setMediaInfo(infoRes.data);
          }
        } catch (e) {}
      })();
    } else {
      setMediaInfo(null);
    }
  }, [selectedFile]);

  const handleExecute = async () => {
    if (!selectedFile) {
      setError('Vui lòng chọn tệp media trước.');
      return;
    }

    setIsProcessing(true);
    setError('');
    setResult(null);

    const startTimestamp = Date.now();

    try {
      let action = '';
      let params: any = {};

      if (activeTab === 'convert') {
        action = 'media:convert';
        const resMap: Record<string, string | undefined> = {
          '1080p': '1920x1080',
          '720p': '1280x720',
          '480p': '854x480',
          'original': undefined
        };
        params = {
          input_path: selectedFile,
          output_path: computeOutputPath(targetExt),
          resolution: resMap[resolution],
          crf,
          remove_audio: removeAudio
        };
      } else if (activeTab === 'trim') {
        action = 'media:trim';
        const originalExt = selectedFile.split('.').pop() || 'mp4';
        params = {
          input_path: selectedFile,
          output_path: computeOutputPath(originalExt),
          start_time: startTime,
          duration: duration || undefined
        };
      } else if (activeTab === 'audio') {
        action = 'media:extract_audio';
        params = {
          input_path: selectedFile,
          output_path: computeOutputPath(audioFormat),
          format: audioFormat,
          bitrate: audioBitrate
        };
      } else if (activeTab === 'gif') {
        action = 'media:video_to_gif';
        params = {
          input_path: selectedFile,
          output_path: computeOutputPath('gif'),
          start_time: startTime,
          duration: duration || '5',
          fps: 15,
          width: 480
        };
      } else if (activeTab === 'frame') {
        action = 'media:extract_frame';
        params = {
          input_path: selectedFile,
          output_path: computeOutputPath('jpg'),
          timestamp: frameTimestamp
        };
      }

      const res = await (window as any).api.executeTask({ action, params });
      const durationMs = Date.now() - startTimestamp;

      if (res.success) {
        setResult({ ...res.data, durationMs });
        if (outputSettings.autoOpen && res.data?.output_path) {
          (window as any).api.revealFile(res.data.output_path);
        }
      } else {
        setError(res.error || 'Có lỗi xảy ra khi xử lý FFmpeg.');
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const isVideo = selectedFile && ['mp4', 'mkv', 'webm', 'mov', 'avi'].includes(selectedFile.split('.').pop()?.toLowerCase() || '');
  const isAudio = selectedFile && ['mp3', 'wav', 'aac', 'flac', 'ogg'].includes(selectedFile.split('.').pop()?.toLowerCase() || '');

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <div>
        <h1 className="text-xl font-bold text-primary flex items-center gap-2">
          <Video className="w-5 h-5 text-primary" />
          <span>{t('media.title')}</span>
        </h1>
        <p className="text-xs text-muted mt-0.5">
          {t('media.subtitle')}
        </p>
      </div>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* File Dropzone */}
      <FileDropZone
        files={selectedFiles}
        onFilesChange={setSelectedFiles}
        acceptLabel="MP4, MKV, WebM, MOV, AVI, MP3, WAV, AAC, FLAC"
        filters={[{ name: 'Media Files', extensions: ['mp4', 'mkv', 'webm', 'mov', 'avi', 'mp3', 'wav', 'aac', 'flac'] }]}
      />

      {/* Interactive Media Preview Player & Metadata */}
      {selectedFile && (
        <div className="p-4 bg-surface rounded-xl border border-default space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-primary">{t('media.player_title')}</span>
            {mediaInfo && (
              <span className="text-muted text-[11px] font-mono">
                {Math.round(mediaInfo.duration_seconds)}s • {mediaInfo.video ? `${mediaInfo.video.width}×${mediaInfo.video.height} (${mediaInfo.video.codec})` : `${mediaInfo.audio?.codec}`}
              </span>
            )}
          </div>

          {/* HTML5 Native Player */}
          {isVideo && (
            <div className="rounded-lg overflow-hidden bg-black max-h-[320px] flex items-center justify-center">
              <video
                ref={videoRef}
                controls
                src={`file:///${selectedFile.replace(/\\/g, '/')}`}
                className="max-h-[300px] w-full"
              />
            </div>
          )}

          {isAudio && (
            <div className="p-3 bg-subtle rounded-lg flex items-center justify-center">
              <audio controls src={`file:///${selectedFile.replace(/\\/g, '/')}`} className="w-full" />
            </div>
          )}
        </div>
      )}

      {/* Options Panel */}
      <div className="p-5 rounded-xl bg-surface border border-default space-y-4">
        {activeTab === 'convert' && (
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-primary">{t('media.tab_convert')}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] text-muted mb-1">Định dạng container:</label>
                <select
                  value={targetExt}
                  onChange={(e) => setTargetExt(e.target.value)}
                  className="w-full bg-subtle border border-default rounded-lg px-3 py-1.5 text-xs text-primary outline-none"
                >
                  <option value="mp4">MP4 (H.264 - Tương thích cao nhất)</option>
                  <option value="webm">WebM (VP9 - Tối ưu web)</option>
                  <option value="mkv">MKV (Matroska)</option>
                  <option value="mov">MOV (QuickTime)</option>
                  <option value="avi">AVI</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-muted mb-1">{t('media.resolution_label')}</label>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value)}
                  className="w-full bg-subtle border border-default rounded-lg px-3 py-1.5 text-xs text-primary outline-none"
                >
                  <option value="original">Giữ nguyên gốc</option>
                  <option value="1080p">Full HD (1920×1080)</option>
                  <option value="720p">HD (1280×720)</option>
                  <option value="480p">SD (854×480)</option>
                </select>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-muted mb-1">
                <span>{t('media.crf_label')}</span>
                <span className="font-mono font-bold text-primary">{crf} (CRF thấp = Nét hơn)</span>
              </div>
              <input
                type="range"
                min="18"
                max="32"
                value={crf}
                onChange={(e) => setCrf(Number(e.target.value))}
                className="w-full accent-primary cursor-pointer"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={removeAudio}
                onChange={(e) => setRemoveAudio(e.target.checked)}
                className="accent-primary"
              />
              <span>{t('media.remove_audio')}</span>
            </label>
          </div>
        )}

        {(activeTab === 'trim' || activeTab === 'gif') && (
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-primary">Mốc thời gian cắt đoạn</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] text-muted mb-1">{t('media.start_time')}</label>
                <input
                  type="text"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  placeholder="00:00:00"
                  className="w-full bg-subtle border border-default rounded-lg px-3 py-1.5 text-xs text-primary font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-muted mb-1">{t('media.duration')}</label>
                <input
                  type="text"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="00:00:10 hoặc số giây"
                  className="w-full bg-subtle border border-default rounded-lg px-3 py-1.5 text-xs text-primary font-mono outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'audio' && (
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-primary">{t('media.tab_audio')}</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] text-muted mb-1">Định dạng âm thanh:</label>
                <select
                  value={audioFormat}
                  onChange={(e) => setAudioFormat(e.target.value)}
                  className="w-full bg-subtle border border-default rounded-lg px-3 py-1.5 text-xs text-primary outline-none"
                >
                  <option value="mp3">MP3</option>
                  <option value="wav">WAV (Lossless)</option>
                  <option value="aac">AAC</option>
                  <option value="flac">FLAC</option>
                  <option value="ogg">OGG Vorbis</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-muted mb-1">Bitrate:</label>
                <select
                  value={audioBitrate}
                  onChange={(e) => setAudioBitrate(e.target.value)}
                  className="w-full bg-subtle border border-default rounded-lg px-3 py-1.5 text-xs text-primary outline-none"
                >
                  <option value="320k">320 kbps (Cao cấp)</option>
                  <option value="192k">192 kbps (Tiêu chuẩn)</option>
                  <option value="128k">128 kbps (Nhẹ)</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'frame' && (
          <div>
            <label className="block text-[11px] text-muted mb-1">Thời điểm chụp khung hình:</label>
            <input
              type="text"
              value={frameTimestamp}
              onChange={(e) => setFrameTimestamp(e.target.value)}
              placeholder="00:00:05"
              className="w-full bg-subtle border border-default rounded-lg px-3 py-1.5 text-xs text-primary font-mono outline-none"
            />
          </div>
        )}

        {/* Output Settings */}
        <OutputConfig
          settings={outputSettings}
          onChange={setOutputSettings}
          defaultSuffix="_media"
          sampleSourceFile={selectedFile}
        />

        {/* Execute Button */}
        <div className="pt-1">
          <Button
            variant="primary"
            size="lg"
            loading={isProcessing}
            disabled={isProcessing || !selectedFile}
            onClick={handleExecute}
            icon={<ArrowRight className="w-4 h-4" />}
          >
            {isProcessing ? t('action.processing') : t('action.execute')}
          </Button>
        </div>

        {/* Results */}
        {result && (
          <ResultCard
            success={true}
            outputPath={result.output_path}
            inputSize={result.input_size}
            outputSize={result.output_size}
            reductionPercent={result.reduction_percent}
            durationMs={result.durationMs}
          />
        )}

        {error && (
          <ResultCard
            success={false}
            error={error}
          />
        )}
      </div>
    </div>
  );
};
