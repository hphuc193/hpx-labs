import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  FileText,
  Music,
  Scissors,
  Sliders,
  Download,
  Copy,
  Check,
  Play,
  Pause,
  RotateCcw,
  FileAudio,
  Sparkles,
  Clock,
  ArrowRight,
  Languages,
  Radio,
  FileCheck2,
  AudioWaveform,
  ShieldCheck,
  Info,
  Cpu,
  Cloud,
  Key,
  ExternalLink,
  Video,
  UserCheck,
  Activity,
  Wand2
} from 'lucide-react';
import { Tabs, TabItem } from '../components/ui/Tabs';
import { Button } from '../components/ui/Button';
import { FileDropZone } from '../components/FileDropZone';
import { OutputConfig, OutputSettings } from '../components/OutputConfig';
import { ResultCard } from '../components/ResultCard';
import { useNavIntent } from '../contexts/AppStateContext';
import { useI18n } from '../contexts/I18nContext';
import { useSettings } from '../contexts/SettingsContext';

export const AudioToolsScreen: React.FC = () => {
  const { t } = useI18n();
  const { settings: globalSettings } = useSettings();

  const isVideoFile = (filePath: string) => {
    const ext = filePath.split('.').pop()?.toLowerCase();
    return ['mp4', 'mov', 'mkv', 'webm', 'avi', 'flv', 'ts', 'wmv'].includes(ext || '');
  };

  const [activeTab, setActiveTab] = useState<string>('clone');
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);

  useNavIntent('audio', (intent) => {
    if (intent.tab) setActiveTab(intent.tab as any);
    if (intent.files?.length) setSelectedFiles(intent.files);
  });
  const selectedFile = selectedFiles[0] || '';

  // 0. Voice Clone States
  const [cloneMode, setCloneMode] = useState<'tts' | 'sts'>('tts');
  const [cloneRefFiles, setCloneRefFiles] = useState<string[]>([]);
  const cloneRefFile = cloneRefFiles[0] || '';
  const [cloneStartTime, setCloneStartTime] = useState<string>('00:00:00');
  const [cloneDuration, setCloneDuration] = useState<number>(15);
  const [voiceProfile, setVoiceProfile] = useState<any>(null);
  const [isProfiling, setIsProfiling] = useState<boolean>(false);
  const [cloneEngine, setCloneEngine] = useState<'neural_acoustic' | 'elevenlabs'>('neural_acoustic');
  const [elevenApiKey, setElevenApiKey] = useState<string>('');
  const [showElevenKey, setShowElevenKey] = useState<boolean>(false);
  const handleElevenKeyChange = (val: string) => {
    setElevenApiKey(val);
    (window as any).api?.setSecret?.('eleven_api_key', val);
  };
  const [cloneText, setCloneText] = useState<string>('Xin chào các bạn, đây là mẫu giọng nói đã được nhân bản thông minh bằng công nghệ AI của HPX labs.');
  const [cloneLang, setCloneLang] = useState<string>('vi');
  const [clonePitchShift, setClonePitchShift] = useState<number>(0);
  const [cloneSpeed, setCloneSpeed] = useState<number>(1.0);
  const [cloneWarmth, setCloneWarmth] = useState<number>(50);
  const [cloneSourceFiles, setCloneSourceFiles] = useState<string[]>([]);
  const cloneSourceFile = cloneSourceFiles[0] || '';
  const [stsPitchShift, setStsPitchShift] = useState<number>(0);
  const [cloneAudioUrl, setCloneAudioUrl] = useState<string | null>(null);

  const [outputSettings, setOutputSettings] = useState<OutputSettings>({
    mode: 'source',
    customDir: '',
    suffix: '_audio',
    prefix: '',
    autoOpen: true
  });

  // Common Task Execution States
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // 1. STT (Speech-to-Text) States
  const [sttMode, setSttMode] = useState<'file' | 'mic'>('file');
  const [sttLang, setSttLang] = useState<string>('vi-VN');
  const [sttFormat, setSttFormat] = useState<string>('txt');
  const [sttResult, setSttResult] = useState<any>(null);
  const [sttEngine, setSttEngine] = useState<'google_pro' | 'whisper_api' | 'whisper_local'>('google_pro');
  const [whisperProvider, setWhisperProvider] = useState<'groq' | 'openai'>('groq');
  const [whisperApiKey, setWhisperApiKey] = useState<string>('');
  const [whisperModel, setWhisperModel] = useState<string>('whisper-large-v3');
  const [showApiKey, setShowApiKey] = useState<boolean>(false);

  const handleApiKeyChange = (val: string) => {
    setWhisperApiKey(val);
    (window as any).api?.setSecret?.('whisper_api_key', val);
  };

  // Load encrypted API keys via OS safeStorage and purge legacy plaintext localStorage keys
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const api = (window as any).api;
        if (!api?.getSecret) return;

        const legacyEleven = localStorage.getItem('hpx_eleven_api_key');
        if (legacyEleven) {
          await api.setSecret('eleven_api_key', legacyEleven);
          localStorage.removeItem('hpx_eleven_api_key');
        }
        const legacyWhisper = localStorage.getItem('hpx_whisper_api_key');
        if (legacyWhisper) {
          await api.setSecret('whisper_api_key', legacyWhisper);
          localStorage.removeItem('hpx_whisper_api_key');
        }

        const [savedEleven, savedWhisper] = await Promise.all([
          api.getSecret('eleven_api_key'),
          api.getSecret('whisper_api_key')
        ]);
        if (active) {
          if (savedEleven) setElevenApiKey(savedEleven);
          if (savedWhisper) setWhisperApiKey(savedWhisper);
        }
      } catch {}
    })();
    return () => { active = false; };
  }, []);

  // Real-time Task Progress States
  const [taskProgress, setTaskProgress] = useState<{ percent: number; message: string } | null>(null);
  const [processingElapsedSec, setProcessingElapsedSec] = useState<number>(0);
  const processTimerRef = useRef<any>(null);

  useEffect(() => {
    if (typeof (window as any).api?.onTaskProgress === 'function') {
      const unsub = (window as any).api.onTaskProgress((data: any) => {
        if (data && typeof data.progress === 'number') {
          setTaskProgress({
            percent: data.progress,
            message: data.message || ''
          });
        }
      });
      return () => {
        if (typeof unsub === 'function') unsub();
        if (processTimerRef.current) clearInterval(processTimerRef.current);
      };
    }
  }, []);

  // Microphone Recording States
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<any>(null);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);

  // 2. TTS (Text-to-Speech) States
  const [ttsText, setTtsText] = useState<string>('Xin chào! Chào mừng bạn đến với HPX labs. Hệ thống xử lý đa phương tiện cục bộ nhanh chóng và an toàn.');
  const [ttsLang, setTtsLang] = useState<string>('vi');
  const [ttsSpeed, setTtsSpeed] = useState<number>(1.0);
  const [ttsEngine, setTtsEngine] = useState<string>('auto');
  const [ttsAudioUrl, setTtsAudioUrl] = useState<string | null>(null);

  // 3. Audio Converter & Extractor States
  const [targetAudioFormat, setTargetAudioFormat] = useState<string>('mp3');
  const [targetBitrate, setTargetBitrate] = useState<string>('192k');
  const [targetSampleRate, setTargetSampleRate] = useState<number>(44100);
  const [targetChannels, setTargetChannels] = useState<number>(2);

  // 4. Audio Trimmer States
  const [trimStartTime, setTrimStartTime] = useState<string>('00:00:00');
  const [trimDuration, setTrimDuration] = useState<string>('00:00:30');
  const [fadeInSec, setFadeInSec] = useState<number>(0);
  const [fadeOutSec, setFadeOutSec] = useState<number>(0);

  // 5. Audio Enhancer States
  const [gainDb, setGainDb] = useState<number>(6);
  const [normalizeLoudness, setNormalizeLoudness] = useState<boolean>(true);
  const [enableDenoise, setEnableDenoise] = useState<boolean>(false);
  const [denoiseLevel, setDenoiseLevel] = useState<number>(12);

  // Audio Playback Preview State
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const tabs: TabItem[] = [
    { id: 'clone', label: t('audio.tab_clone') },
    { id: 'stt', label: t('audio.tab_stt') },
    { id: 'tts', label: t('audio.tab_tts') },
    { id: 'convert', label: t('audio.tab_convert') },
    { id: 'trim', label: t('audio.tab_trim') },
    { id: 'enhance', label: t('audio.tab_enhance') }
  ];

  // Helper to compute resolved target output filepath
  const computeOutputPath = (ext: string, customSuffix?: string): string => {
    let dir = globalSettings.defaultOutputDir || '.';
    const effectiveFile = activeTab === 'clone'
      ? (cloneMode === 'sts' ? (cloneSourceFile || cloneRefFile) : cloneRefFile)
      : selectedFile;

    if (outputSettings.mode === 'source' && effectiveFile) {
      dir = effectiveFile.substring(0, Math.max(effectiveFile.lastIndexOf('\\'), effectiveFile.lastIndexOf('/')));
    } else if (outputSettings.mode === 'custom' && outputSettings.customDir) {
      dir = outputSettings.customDir;
    }

    const sfx = customSuffix !== undefined ? customSuffix : (outputSettings.suffix || '_audio');
    const pfx = outputSettings.prefix || '';
    const baseName = effectiveFile
      ? effectiveFile.split('\\').pop()?.split('/').pop()?.replace(/\.[^/.]+$/, '') || 'audio'
      : `audio_${Date.now()}`;

    return `${dir}\\${pfx}${baseName}${sfx}.${ext.replace(/^\./, '')}`;
  };

  const handleAnalyzeVoiceProfile = async () => {
    if (!cloneRefFile) return;
    setIsProfiling(true);
    setError('');
    try {
      const res = await (window as any).api.executeTask({
        action: 'audio:voice_profile',
        params: {
          input_path: cloneRefFile,
          start_time: cloneStartTime,
          duration: cloneDuration
        }
      });
      if (res.success) {
        setVoiceProfile(res.data);
      } else {
        setError(res.error || 'Không thể phân tích hồ sơ giọng nói');
      }
    } catch (err: any) {
      setError(err.message || 'Lỗi phân tích giọng nói');
    } finally {
      setIsProfiling(false);
    }
  };

  // Microphone Recording Lifecycle
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        const url = URL.createObjectURL(audioBlob);
        setRecordedAudioUrl(url);

        // Convert blob to ArrayBuffer and save to temp file via main process or base64
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64Data = (reader.result as string).split(',')[1];
          const appPaths = await (window as any).api?.getAppPaths?.();
          const recordDir = appPaths?.temp || globalSettings.defaultOutputDir || '.';
          const tempWavPath = `${recordDir.replace(/[\\/]$/, '')}\\mic_record_${Date.now()}.wav`;
          try {
            await (window as any).api.executeTask({
              action: 'image:from_base64', // writes base64 buffer to file
              params: { base64_data: base64Data, output_path: tempWavPath }
            });
            setSelectedFiles([tempWavPath]);
          } catch (e) {
            console.error('Error saving recorded audio:', e);
          }
        };
      };

      mediaRecorder.start(100);
      setIsRecording(true);
      setRecordingSeconds(0);
      recordTimerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      setError(`Không thể truy cập Microphone: ${err.message || 'Hãy kiểm tra quyền cấp phép âm thanh'}`);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach((track) => track.stop());
      setIsRecording(false);
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
    }
  };

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Copy helper with feedback
  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Download text/srt helper
  const handleDownloadText = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Execute Main Action
  const handleExecute = async () => {
    setError('');
    setResult(null);

    setProcessingElapsedSec(0);
    if (processTimerRef.current) clearInterval(processTimerRef.current);
    processTimerRef.current = setInterval(() => {
      setProcessingElapsedSec((prev) => prev + 1);
    }, 1000);

    if (activeTab === 'clone') {
      if (!cloneRefFile) {
        setError('Vui lòng chọn tệp Audio hoặc Video mẫu chứa giọng người nói.');
        if (processTimerRef.current) clearInterval(processTimerRef.current);
        return;
      }
      if (cloneEngine === 'elevenlabs' && !elevenApiKey.trim()) {
        setError('Vui lòng nhập ElevenLabs API Key hoặc chuyển sang HPX Neural Acoustic Clone để sử dụng miễn phí.');
        if (processTimerRef.current) clearInterval(processTimerRef.current);
        return;
      }
      if (cloneMode === 'tts' && !cloneText.trim()) {
        setError('Vui lòng nhập văn bản cần đọc bằng giọng nhân bản.');
        if (processTimerRef.current) clearInterval(processTimerRef.current);
        return;
      }
      if (cloneMode === 'sts' && !cloneSourceFile) {
        setError('Vui lòng chọn tệp âm thanh/video nguồn cần chuyển đổi sang giọng mẫu.');
        if (processTimerRef.current) clearInterval(processTimerRef.current);
        return;
      }

      setIsProcessing(true);
      setTaskProgress({ percent: 10, message: 'Đang bắt đầu nhân bản giọng nói AI...' });

      try {
        if (cloneMode === 'tts') {
          const outPath = computeOutputPath('mp3', `_voice_clone`);
          const res = await (window as any).api.executeTask({
            action: 'audio:voice_clone',
            params: {
              reference_path: cloneRefFile,
              text: cloneText,
              output_path: outPath,
              engine: cloneEngine,
              language: cloneLang,
              pitch_adjustment: clonePitchShift,
              speed: cloneSpeed,
              warmth: cloneWarmth,
              api_key: elevenApiKey.trim(),
              start_time: cloneStartTime,
              duration: cloneDuration
            }
          });
          if (res.success) {
            setResult(res.data);
            const audioUrl = `file:///${outPath.replace(/\\/g, '/')}`;
            setCloneAudioUrl(audioUrl);
            setTaskProgress({ percent: 100, message: 'Nhân bản giọng nói thành công!' });
          } else {
            setError(res.error || 'Lỗi nhân bản giọng nói');
          }
        } else {
          const outPath = computeOutputPath('mp3', `_voice_converted`);
          const res = await (window as any).api.executeTask({
            action: 'audio:voice_convert',
            params: {
              source_path: cloneSourceFile,
              reference_path: cloneRefFile,
              output_path: outPath,
              pitch_shift_semitones: stsPitchShift
            }
          });
          if (res.success) {
            setResult(res.data);
            const audioUrl = `file:///${outPath.replace(/\\/g, '/')}`;
            setCloneAudioUrl(audioUrl);
            setTaskProgress({ percent: 100, message: 'Biến đổi giọng nói thành công!' });
          } else {
            setError(res.error || 'Lỗi biến đổi giọng nói');
          }
        }
      } catch (err: any) {
        setError(err.message || 'Lỗi khi gọi tác vụ Voice Clone');
      } finally {
        setIsProcessing(false);
        if (processTimerRef.current) clearInterval(processTimerRef.current);
        setTimeout(() => setTaskProgress(null), 1800);
      }
    } else if (activeTab === 'stt') {
      if (!selectedFile) {
        setError('Vui lòng chọn tệp âm thanh/video hoặc ghi âm trực tiếp');
        if (processTimerRef.current) clearInterval(processTimerRef.current);
        return;
      }
      if (sttEngine === 'whisper_api' && !whisperApiKey.trim()) {
        setError('Vui lòng nhập API Key cho Whisper Cloud (Groq hoặc OpenAI) hoặc chuyển về Google Speech Pro để sử dụng miễn phí.');
        if (processTimerRef.current) clearInterval(processTimerRef.current);
        return;
      }
      setIsProcessing(true);
      setTaskProgress({ percent: 5, message: 'Đang bắt đầu phân tích âm thanh...' });
      try {
        const outExt = sttFormat === 'srt' ? 'srt' : sttFormat === 'vtt' ? 'vtt' : 'txt';
        const outPath = computeOutputPath(outExt, `_transcript`);
        const res = await (window as any).api.executeTask({
          action: 'audio:transcribe',
          params: {
            input_path: selectedFile,
            output_path: outPath,
            language: sttLang,
            output_format: sttFormat,
            engine: sttEngine,
            api_key: whisperApiKey.trim(),
            api_provider: whisperProvider,
            whisper_model: whisperModel
          }
        });
        if (res.success) {
          setSttResult(res.data);
          setResult(res.data);
          setTaskProgress({ percent: 100, message: 'Hoàn tất nhận diện giọng nói!' });
        } else {
          setError(res.error || 'Lỗi nhận diện giọng nói');
        }
      } catch (err: any) {
        setError(err.message || 'Lỗi khi gọi tác vụ Audio to Text');
      } finally {
        setIsProcessing(false);
        if (processTimerRef.current) clearInterval(processTimerRef.current);
        setTimeout(() => setTaskProgress(null), 1800);
      }
    } else if (activeTab === 'tts') {
      if (!ttsText.trim()) {
        setError('Vui lòng nhập nội dung văn bản cần chuyển thành giọng nói');
        if (processTimerRef.current) clearInterval(processTimerRef.current);
        return;
      }
      setIsProcessing(true);
      setTaskProgress({ percent: 15, message: 'Đang khởi tạo giọng đọc...' });
      try {
        const outPath = computeOutputPath('mp3', `_tts_${ttsLang}`);
        const res = await (window as any).api.executeTask({
          action: 'audio:tts',
          params: {
            text: ttsText,
            output_path: outPath,
            language: ttsLang,
            speed: ttsSpeed,
            engine: ttsEngine
          }
        });
        if (res.success) {
          setResult(res.data);
          setTaskProgress({ percent: 100, message: 'Tạo giọng đọc thành công!' });
          // Convert file path to file:// URL for audio preview
          const audioUrl = `file:///${outPath.replace(/\\/g, '/')}`;
          setTtsAudioUrl(audioUrl);
        } else {
          setError(res.error || 'Lỗi tạo giọng nói');
        }
      } catch (err: any) {
        setError(err.message || 'Lỗi khi tạo giọng đọc');
      } finally {
        setIsProcessing(false);
        if (processTimerRef.current) clearInterval(processTimerRef.current);
        setTimeout(() => setTaskProgress(null), 1800);
      }
    } else if (activeTab === 'convert') {
      if (!selectedFile) {
        setError('Vui lòng chọn tệp âm thanh hoặc video để chuyển đổi');
        if (processTimerRef.current) clearInterval(processTimerRef.current);
        return;
      }
      setIsProcessing(true);
      setTaskProgress({ percent: 20, message: 'Đang chuyển đổi định dạng âm thanh...' });
      try {
        const outPath = computeOutputPath(targetAudioFormat, `_converted`);
        const res = await (window as any).api.executeTask({
          action: 'audio:convert',
          params: {
            input_path: selectedFile,
            output_path: outPath,
            format: targetAudioFormat,
            bitrate: targetBitrate,
            sample_rate: targetSampleRate,
            channels: targetChannels
          }
        });
        if (res.success) {
          setResult(res.data);
          setTaskProgress({ percent: 100, message: 'Chuyển đổi hoàn tất!' });
        } else {
          setError(res.error || 'Lỗi chuyển đổi âm thanh');
        }
      } catch (err: any) {
        setError(err.message || 'Lỗi chuyển đổi');
      } finally {
        setIsProcessing(false);
        if (processTimerRef.current) clearInterval(processTimerRef.current);
        setTimeout(() => setTaskProgress(null), 1800);
      }
    } else if (activeTab === 'trim') {
      if (!selectedFile) {
        setError('Vui lòng chọn tệp âm thanh để cắt đoạn');
        if (processTimerRef.current) clearInterval(processTimerRef.current);
        return;
      }
      setIsProcessing(true);
      setTaskProgress({ percent: 20, message: 'Đang cắt đoạn và xử lý hiệu ứng fade...' });
      try {
        const ext = selectedFile.split('.').pop() || 'mp3';
        const outPath = computeOutputPath(ext, `_trimmed`);
        const res = await (window as any).api.executeTask({
          action: 'audio:trim',
          params: {
            input_path: selectedFile,
            output_path: outPath,
            start_time: trimStartTime,
            duration: trimDuration,
            fade_in: fadeInSec,
            fade_out: fadeOutSec
          }
        });
        if (res.success) {
          setResult(res.data);
          setTaskProgress({ percent: 100, message: 'Cắt âm thanh thành công!' });
        } else {
          setError(res.error || 'Lỗi cắt âm thanh');
        }
      } catch (err: any) {
        setError(err.message || 'Lỗi cắt âm thanh');
      } finally {
        setIsProcessing(false);
        if (processTimerRef.current) clearInterval(processTimerRef.current);
        setTimeout(() => setTaskProgress(null), 1800);
      }
    } else if (activeTab === 'enhance') {
      if (!selectedFile) {
        setError('Vui lòng chọn tệp âm thanh để xử lý âm lượng & tạp âm');
        if (processTimerRef.current) clearInterval(processTimerRef.current);
        return;
      }
      setIsProcessing(true);
      setTaskProgress({ percent: 20, message: 'Đang xử lý dải tần và khử ồn âm thanh...' });
      try {
        const ext = selectedFile.split('.').pop() || 'mp3';
        const outPath = computeOutputPath(ext, `_enhanced`);
        let res;
        if (enableDenoise) {
          res = await (window as any).api.executeTask({
            action: 'audio:denoise',
            params: {
              input_path: selectedFile,
              output_path: outPath,
              noise_reduction_db: denoiseLevel,
              high_pass_hz: 80
            }
          });
        } else {
          res = await (window as any).api.executeTask({
            action: 'audio:boost',
            params: {
              input_path: selectedFile,
              output_path: outPath,
              gain_db: gainDb,
              normalize: normalizeLoudness
            }
          });
        }
        if (res.success) {
          setResult(res.data);
          setTaskProgress({ percent: 100, message: 'Xử lý âm lượng hoàn tất!' });
        } else {
          setError(res.error || 'Lỗi xử lý âm thanh');
        }
      } catch (err: any) {
        setError(err.message || 'Lỗi xử lý âm lượng');
      } finally {
        setIsProcessing(false);
        if (processTimerRef.current) clearInterval(processTimerRef.current);
        setTimeout(() => setTaskProgress(null), 1800);
      }
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Screen Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-primary flex items-center gap-2.5">
          <Mic className="w-6 h-6 text-primary" />
          {t('audio.title')}
        </h1>
        <p className="text-sm text-secondary mt-1">{t('audio.subtitle')}</p>
      </div>

      {/* Tabs */}
      <Tabs tabs={tabs} activeTab={activeTab} onChange={(id) => { setActiveTab(id); setResult(null); setError(''); }} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Input File / Text & Settings */}
        <div className="lg:col-span-2 space-y-6">
          {/* TAB 0: VOICE CLONING (AI) */}
          {activeTab === 'clone' && (
            <div className="bg-surface border border-default rounded-xl p-5 shadow-xs space-y-6">
              {/* Header & Sub-mode switch */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-default pb-4">
                <div>
                  <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary" /> Nhân bản Giọng nói AI (Voice Cloning)
                  </h2>
                  <p className="text-xs text-muted mt-0.5">
                    Trích xuất đặc trưng âm học (Voice DNA) từ Audio hoặc Video để nói văn bản bất kỳ
                  </p>
                </div>
                <div className="flex items-center gap-1 bg-subtle p-1 rounded-lg border border-default text-xs">
                  <button
                    type="button"
                    onClick={() => { setCloneMode('tts'); setResult(null); }}
                    className={`px-3 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                      cloneMode === 'tts' ? 'bg-surface text-primary shadow-xs font-semibold' : 'text-secondary hover:text-primary'
                    }`}
                  >
                    Văn bản sang Giọng clone
                  </button>
                  <button
                    type="button"
                    onClick={() => { setCloneMode('sts'); setResult(null); }}
                    className={`px-3 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                      cloneMode === 'sts' ? 'bg-surface text-primary shadow-xs font-semibold' : 'text-secondary hover:text-primary'
                    }`}
                  >
                    Biến đổi giọng Audio khác
                  </button>
                </div>
              </div>

              {/* Section 1: Reference Audio or Video */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-secondary flex items-center gap-1.5">
                    <FileAudio className="w-3.5 h-3.5 text-primary" />
                    <span>Tệp Audio hoặc Video mẫu chứa giọng người nói (5s - 60s):</span>
                  </label>
                  {cloneRefFile && isVideoFile(cloneRefFile) && (
                    <span className="text-[11px] bg-subtle text-primary border border-default px-2 py-0.5 rounded-full flex items-center gap-1 font-mono">
                      <Video className="w-3 h-3" /> Tệp Video (Tự động tách âm thanh sạch)
                    </span>
                  )}
                </div>

                <FileDropZone
                  files={cloneRefFiles}
                  onFilesChange={(files) => {
                    setCloneRefFiles(files);
                    setVoiceProfile(null);
                    setCloneAudioUrl(null);
                    setResult(null);
                  }}
                  maxFiles={1}
                  accept="audio/*,video/*,.mp3,.wav,.m4a,.aac,.flac,.ogg,.opus,.wma,.mp4,.mov,.mkv,.webm,.avi"
                />

                {/* Snippet time selection & Profiling trigger */}
                {cloneRefFile && (
                  <div className="p-3.5 bg-subtle/50 rounded-lg border border-default space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                      <div>
                        <label className="text-[11px] font-medium text-muted block mb-1">
                          Bắt đầu từ (Thời điểm có giọng nói):
                        </label>
                        <input
                          type="text"
                          value={cloneStartTime}
                          onChange={(e) => setCloneStartTime(e.target.value)}
                          placeholder="00:00:00"
                          className="w-full text-xs px-2.5 py-1.5 bg-surface border border-default rounded-md text-primary font-mono focus:outline-hidden focus:border-strong"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-medium text-muted block mb-1">
                          Thời lượng mẫu trích xuất:
                        </label>
                        <select
                          value={cloneDuration}
                          onChange={(e) => setCloneDuration(Number(e.target.value))}
                          className="w-full text-xs px-2.5 py-1.5 bg-surface border border-default rounded-md text-primary focus:outline-hidden focus:border-strong cursor-pointer"
                        >
                          <option value={5}>5 giây (Nhanh)</option>
                          <option value={10}>10 giây (Khuyên dùng)</option>
                          <option value={15}>15 giây (Chuẩn xác)</option>
                          <option value={30}>30 giây (Chi tiết sâu)</option>
                        </select>
                      </div>
                      <div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={handleAnalyzeVoiceProfile}
                          loading={isProfiling}
                          disabled={isProfiling || !cloneRefFile}
                          className="w-full py-1.5 text-xs font-medium cursor-pointer"
                        >
                          <Activity className="w-3.5 h-3.5 mr-1.5" />
                          {voiceProfile ? 'Phân tích lại DNA Giọng' : 'Phân tích DNA Giọng nói'}
                        </Button>
                      </div>
                    </div>

                    {/* Voice DNA Profile Display */}
                    {voiceProfile && (
                      <div className="mt-3 p-3 bg-surface rounded-md border border-default space-y-2.5 animate-fade-in">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-default pb-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-primary flex items-center gap-1.5">
                              <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                              <span>{voiceProfile.voice_type}</span>
                            </span>
                            <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-subtle text-secondary border border-default">
                              {voiceProfile.gender === 'female' ? 'Nữ giới' : 'Nam giới'}
                            </span>
                          </div>
                          {voiceProfile.sample_path && (
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-muted">Mẫu đã trích xuất:</span>
                              <audio
                                controls
                                src={`file:///${voiceProfile.sample_path.replace(/\\/g, '/')}`}
                                className="h-7 w-48 max-w-full"
                              />
                            </div>
                          )}
                        </div>

                        {/* Metrics Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                          <div className="p-2 bg-subtle rounded border border-default">
                            <span className="text-muted block text-[10px]">Cao độ cơ bản (F0):</span>
                            <span className="font-semibold text-primary font-mono">{voiceProfile.f0_hz} Hz</span>
                          </div>
                          <div className="p-2 bg-subtle rounded border border-default">
                            <span className="text-muted block text-[10px]">Tốc độ ước tính:</span>
                            <span className="font-semibold text-primary font-mono">{voiceProfile.tempo_wpm} WPM</span>
                          </div>
                          <div className="p-2 bg-subtle rounded border border-default">
                            <span className="text-muted block text-[10px]">Độ trầm ấm (Warmth):</span>
                            <span className="font-semibold text-primary font-mono">{voiceProfile.warmth_idx}%</span>
                          </div>
                          <div className="p-2 bg-subtle rounded border border-default">
                            <span className="text-muted block text-[10px]">Độ sáng âm sắc:</span>
                            <span className="font-semibold text-primary font-mono">{voiceProfile.brightness_idx}%</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Section 2: Mode Specific Content */}
              {cloneMode === 'tts' ? (
                /* Text to Speech Mode */
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-secondary">
                        Nhập văn bản cần đọc bằng giọng nhân bản:
                      </label>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-muted">{cloneText.length} ký tự</span>
                      </div>
                    </div>
                    <textarea
                      value={cloneText}
                      onChange={(e) => setCloneText(e.target.value)}
                      rows={4}
                      placeholder="Nhập nội dung văn bản bạn muốn giọng mẫu này đọc..."
                      className="w-full text-xs p-3 bg-surface border border-default rounded-lg text-primary focus:outline-hidden focus:border-strong transition-colors resize-y leading-relaxed"
                    />

                    {/* Quick preset chips */}
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      <span className="text-[10px] text-muted">Gợi ý mẫu:</span>
                      {[
                        'Chào mừng bạn đến với HPX labs! Hệ thống xử lý dữ liệu ngoại tuyến an toàn.',
                        'Hôm nay chúng ta sẽ cùng khám phá những công nghệ AI đột phá nhất.',
                        'Xin trân trọng thông báo đến toàn thể quý khách hàng chương trình ưu đãi đặc biệt.'
                      ].map((p, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setCloneText(p)}
                          className="text-[11px] px-2 py-0.5 rounded bg-subtle hover:bg-surface border border-default text-secondary hover:text-primary transition-colors cursor-pointer truncate max-w-[220px]"
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Micro-tuning Parameters */}
                  <div className="p-3.5 bg-subtle/50 rounded-lg border border-default space-y-3">
                    <span className="text-xs font-semibold text-primary block">
                      Tinh chỉnh chất giọng & Ngữ điệu
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="text-[11px] font-medium text-secondary block mb-1">
                          Ngôn ngữ phát âm:
                        </label>
                        <select
                          value={cloneLang}
                          onChange={(e) => setCloneLang(e.target.value)}
                          className="w-full text-xs px-2.5 py-1.5 bg-surface border border-default rounded-md text-primary focus:outline-hidden cursor-pointer"
                        >
                          <option value="vi">Tiếng Việt</option>
                          <option value="en">English (US)</option>
                          <option value="ja">日本語 (Japanese)</option>
                          <option value="ko">한국어 (Korean)</option>
                          <option value="zh">中文 (Chinese)</option>
                          <option value="fr">Français (French)</option>
                          <option value="de">Deutsch (German)</option>
                          <option value="es">Español (Spanish)</option>
                        </select>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-medium text-secondary">
                            Tinh chỉnh cao độ (Pitch):
                          </label>
                          <span className="text-[11px] font-mono text-muted">
                            {clonePitchShift > 0 ? `+${clonePitchShift}Hz` : `${clonePitchShift}Hz`}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-20"
                          max="20"
                          step="1"
                          value={clonePitchShift}
                          onChange={(e) => setClonePitchShift(Number(e.target.value))}
                          className="w-full accent-primary cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-medium text-secondary">
                            Tốc độ đọc (Speed):
                          </label>
                          <span className="text-[11px] font-mono text-muted">{cloneSpeed.toFixed(2)}x</span>
                        </div>
                        <input
                          type="range"
                          min="0.75"
                          max="1.4"
                          step="0.05"
                          value={cloneSpeed}
                          onChange={(e) => setCloneSpeed(Number(e.target.value))}
                          className="w-full accent-primary cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* Speech to Speech Mode */
                <div className="space-y-3">
                  <label className="text-xs font-medium text-secondary flex items-center gap-1.5">
                    <FileAudio className="w-3.5 h-3.5 text-primary" />
                    <span>Tệp âm thanh / video nguồn cần biến đổi sang giọng mẫu:</span>
                  </label>
                  <FileDropZone
                    files={cloneSourceFiles}
                    onFilesChange={setCloneSourceFiles}
                    maxFiles={1}
                    accept="audio/*,video/*,.mp3,.wav,.m4a,.aac,.flac,.ogg,.mp4,.mov,.mkv"
                  />

                  <div className="p-3 bg-subtle/50 rounded-lg border border-default">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-medium text-secondary">
                        Độ dịch chuyển cao độ bổ sung (Semitones):
                      </label>
                      <span className="text-[11px] font-mono text-muted">
                        {stsPitchShift > 0 ? `+${stsPitchShift}` : stsPitchShift} semitones
                      </span>
                    </div>
                    <input
                      type="range"
                      min="-12"
                      max="12"
                      step="1"
                      value={stsPitchShift}
                      onChange={(e) => setStsPitchShift(Number(e.target.value))}
                      className="w-full accent-primary cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {/* Section 3: Cloning Engine Selector */}
              <div className="space-y-3 pt-2 border-t border-default">
                <label className="text-xs font-medium text-secondary block">
                  Chọn công nghệ nhân bản giọng nói:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Engine 1: Neural Acoustic */}
                  <div
                    onClick={() => setCloneEngine('neural_acoustic')}
                    className={`p-3 rounded-lg border transition-all cursor-pointer flex flex-col justify-between ${
                      cloneEngine === 'neural_acoustic'
                        ? 'bg-subtle border-primary text-primary shadow-xs'
                        : 'bg-surface border-default text-secondary hover:border-strong'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-xs flex items-center gap-1.5">
                          <Cpu className="w-3.5 h-3.5" /> HPX Neural Acoustic Clone
                        </span>
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                          Miễn phí & Cục bộ
                        </span>
                      </div>
                      <p className="text-[11px] text-muted leading-relaxed">
                        Tự động phân tích Voice DNA, khớp tần số F0 và chuyển giao âm sắc (Timbre EQ) tức thì trong 2-3 giây. Không cần API key.
                      </p>
                    </div>
                  </div>

                  {/* Engine 2: ElevenLabs */}
                  <div
                    onClick={() => setCloneEngine('elevenlabs')}
                    className={`p-3 rounded-lg border transition-all cursor-pointer flex flex-col justify-between ${
                      cloneEngine === 'elevenlabs'
                        ? 'bg-subtle border-primary text-primary shadow-xs'
                        : 'bg-surface border-default text-secondary hover:border-strong'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-xs flex items-center gap-1.5">
                          <Cloud className="w-3.5 h-3.5" /> ElevenLabs Deep Voice Clone
                        </span>
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                          Cloud AI 1:1
                        </span>
                      </div>
                      <p className="text-[11px] text-muted leading-relaxed">
                        Mô hình học sâu sao chép giọng nói chính xác từng ngữ điệu và hơi thở. Hỗ trợ đa ngôn ngữ (Cần ElevenLabs API Key).
                      </p>
                    </div>
                  </div>
                </div>

                {/* ElevenLabs API Key Input */}
                {cloneEngine === 'elevenlabs' && (
                  <div className="p-3 bg-subtle rounded-lg border border-default space-y-2 animate-fade-in">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-medium text-secondary flex items-center gap-1">
                        <Key className="w-3 h-3 text-primary" /> ElevenLabs API Key:
                      </label>
                      <a
                        href="https://elevenlabs.io"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-primary hover:underline flex items-center gap-1"
                      >
                        Lấy API Key tại elevenlabs.io <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type={showElevenKey ? 'text' : 'password'}
                        value={elevenApiKey}
                        onChange={(e) => handleElevenKeyChange(e.target.value)}
                        placeholder="Nhập xi-api-key..."
                        className="flex-1 text-xs px-3 py-1.5 bg-surface border border-default rounded-md text-primary font-mono focus:outline-hidden focus:border-strong"
                      />
                      <button
                        type="button"
                        onClick={() => setShowElevenKey(!showElevenKey)}
                        className="text-xs px-2.5 py-1.5 bg-surface border border-default rounded-md text-secondary hover:text-primary cursor-pointer"
                      >
                        {showElevenKey ? 'Ẩn' : 'Hiện'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Interactive Progress Bar */}
              {isProcessing && taskProgress && (
                <div className="p-3.5 bg-subtle rounded-lg border border-default space-y-2 animate-fade-in">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-medium text-primary flex items-center gap-1.5">
                      <span className="inline-block w-2 h-2 rounded-full bg-primary animate-ping" />
                      {taskProgress.message || 'Đang xử lý nhân bản giọng nói...'}
                    </span>
                    <span className="font-mono font-semibold text-primary">{taskProgress.percent}%</span>
                  </div>
                  <div className="w-full bg-surface h-2 rounded-full overflow-hidden border border-default">
                    <div
                      className="bg-primary h-full transition-all duration-300 ease-out"
                      style={{ width: `${taskProgress.percent}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Section 4: Result Player & Direct Preview */}
              {cloneAudioUrl && (
                <div className="p-4 bg-subtle rounded-xl border border-default space-y-3 animate-fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-primary flex items-center gap-1.5">
                      <Volume2 className="w-4 h-4 text-emerald-500" /> Kết quả Nhân bản Giọng nói
                    </span>
                    <span className="text-[11px] font-mono text-muted">
                      {result?.duration_seconds ? `${result.duration_seconds}s` : ''}
                    </span>
                  </div>

                  <audio controls src={cloneAudioUrl} className="w-full h-9 rounded" />

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-default text-xs">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopy(result?.output_path || '', 'clone_path')}
                        className="px-2.5 py-1 bg-surface border border-default rounded hover:bg-subtle text-secondary hover:text-primary transition-colors cursor-pointer flex items-center gap-1"
                      >
                        {copiedKey === 'clone_path' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedKey === 'clone_path' ? 'Đã sao chép' : 'Sao chép đường dẫn'}</span>
                      </button>
                      {result?.output_path && (
                        <button
                          type="button"
                          onClick={() => (window as any).api?.revealFile?.(result.output_path)}
                          className="px-2.5 py-1 bg-surface border border-default rounded hover:bg-subtle text-secondary hover:text-primary transition-colors cursor-pointer"
                        >
                          Mở thư mục
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 1: SPEECH TO TEXT */}
          {activeTab === 'stt' && (
            <div className="bg-surface border border-default rounded-xl p-5 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-default pb-3">
                <span className="text-sm font-semibold text-primary flex items-center gap-2">
                  <FileAudio className="w-4 h-4 text-primary" /> Chế độ nhận diện âm thanh
                </span>
                <div className="flex items-center gap-1 bg-subtle p-1 rounded-lg border border-default text-xs">
                  <button
                    onClick={() => setSttMode('file')}
                    className={`px-3 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                      sttMode === 'file' ? 'bg-surface text-primary shadow-xs font-semibold' : 'text-secondary hover:text-primary'
                    }`}
                  >
                    Tệp âm thanh / video
                  </button>
                  <button
                    onClick={() => setSttMode('mic')}
                    className={`px-3 py-1 rounded-md font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                      sttMode === 'mic' ? 'bg-surface text-primary shadow-xs font-semibold' : 'text-secondary hover:text-primary'
                    }`}
                  >
                    <Radio className="w-3 h-3 text-red-500 animate-pulse" /> Thu âm trực tiếp
                  </button>
                </div>
              </div>

              {/* Mode 1: File Upload */}
              {sttMode === 'file' && (
                <FileDropZone
                  files={selectedFiles}
                  onFilesChange={setSelectedFiles}
                  multiple={false}
                  acceptLabel="MP3, WAV, M4A, AAC, FLAC, OGG, WMA, MP4, MKV, WebM"
                  filters={[{ name: 'Media files', extensions: ['mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg', 'wma', 'mp4', 'mkv', 'webm', 'mov'] }]}
                />
              )}

              {/* Mode 2: Live Mic Recording */}
              {sttMode === 'mic' && (
                <div className="bg-subtle border border-default rounded-xl p-6 text-center space-y-4">
                  <div className="flex flex-col items-center justify-center">
                    <button
                      onClick={isRecording ? stopRecording : startRecording}
                      className={`w-16 h-16 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-lg ${
                        isRecording
                          ? 'bg-red-500 text-white animate-pulse scale-105'
                          : 'btn-primary hover:scale-105'
                      }`}
                      title={isRecording ? 'Dừng ghi âm' : 'Bắt đầu ghi âm'}
                    >
                      {isRecording ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
                    </button>
                    <div className="font-mono text-lg font-bold text-primary mt-3">
                      {formatSeconds(recordingSeconds)}
                    </div>
                    <span className="text-xs text-secondary mt-1">
                      {isRecording
                        ? 'Đang lắng nghe micro... Nhấn nút đỏ để hoàn tất bản ghi'
                        : 'Nhấn biểu tượng Micro để bắt đầu nói'}
                    </span>
                  </div>

                  {recordedAudioUrl && (
                    <div className="pt-3 border-t border-default flex items-center justify-center gap-3">
                      <audio controls src={recordedAudioUrl} className="h-8 max-w-sm" />
                      <span className="text-[11px] text-green-500 font-medium">Bản ghi sẵn sàng</span>
                    </div>
                  )}
                </div>
              )}

              {/* STT Engine & Model Selection */}
              <div className="space-y-3 pt-2">
                <label className="text-xs font-semibold text-primary flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-primary" /> Mô hình nhận diện giọng nói:
                  </span>
                  <span className="text-[11px] font-normal text-secondary">
                    {sttEngine === 'whisper_api' ? 'Độ chính xác cao nhất (99.8%)' : sttEngine === 'whisper_local' ? 'Xử lý ngoại tuyến trên thiết bị' : 'Tách khoảng lặng chuẩn hóa (Miễn phí)'}
                  </span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setSttEngine('google_pro')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      sttEngine === 'google_pro'
                        ? 'border-primary bg-subtle font-semibold shadow-xs ring-1 ring-primary/20'
                        : 'border-default bg-surface hover:bg-subtle text-secondary'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-primary">
                      <Volume2 className="w-4 h-4" />
                      <span>Google Speech Pro</span>
                    </div>
                    <p className="text-[10px] text-secondary mt-1 leading-normal">Cắt câu theo khoảng lặng thông minh, 100% miễn phí, không cần cấu hình.</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSttEngine('whisper_api')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      sttEngine === 'whisper_api'
                        ? 'border-primary bg-subtle font-semibold shadow-xs ring-1 ring-primary/20'
                        : 'border-default bg-surface hover:bg-subtle text-secondary'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-primary">
                      <Cloud className="w-4 h-4" />
                      <span>Whisper Cloud AI</span>
                    </div>
                    <p className="text-[10px] text-secondary mt-1 leading-normal">Groq / OpenAI Whisper. Tự động chấm phẩy câu, chính xác 99.8%.</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSttEngine('whisper_local')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      sttEngine === 'whisper_local'
                        ? 'border-primary bg-subtle font-semibold shadow-xs ring-1 ring-primary/20'
                        : 'border-default bg-surface hover:bg-subtle text-secondary'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-primary">
                      <Cpu className="w-4 h-4" />
                      <span>Whisper Offline</span>
                    </div>
                    <p className="text-[10px] text-secondary mt-1 leading-normal">Mô hình Faster-Whisper Base chạy trên thiết bị, ngoại tuyến 100%.</p>
                  </button>
                </div>

                {/* Sub-panel for Whisper Cloud */}
                {sttEngine === 'whisper_api' && (
                  <div className="p-3.5 bg-subtle border border-default rounded-xl space-y-3 mt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium text-secondary mb-1 block">Nhà cung cấp API:</label>
                        <select
                          value={whisperProvider}
                          onChange={(e) => {
                            const p = e.target.value as 'groq' | 'openai';
                            setWhisperProvider(p);
                            setWhisperModel(p === 'groq' ? 'whisper-large-v3' : 'whisper-1');
                          }}
                          className="w-full bg-surface border border-default rounded-lg px-2.5 py-1.5 text-xs text-primary focus:outline-none"
                        >
                          <option value="groq">Groq Cloud (Khuyên dùng - Miễn phí & Cực nhanh)</option>
                          <option value="openai">OpenAI (whisper-1)</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-xs font-medium text-secondary mb-1 block">Phiên bản mô hình AI:</label>
                        <select
                          value={whisperModel}
                          onChange={(e) => setWhisperModel(e.target.value)}
                          className="w-full bg-surface border border-default rounded-lg px-2.5 py-1.5 text-xs text-primary focus:outline-none"
                        >
                          {whisperProvider === 'groq' ? (
                            <>
                              <option value="whisper-large-v3">whisper-large-v3 (Chính xác nhất)</option>
                              <option value="whisper-large-v3-turbo">whisper-large-v3-turbo (Tốc độ cao)</option>
                            </>
                          ) : (
                            <option value="whisper-1">whisper-1 (Chuẩn OpenAI)</option>
                          )}
                        </select>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-secondary flex items-center gap-1">
                          <Key className="w-3 h-3" /> API Key ({whisperProvider === 'groq' ? 'Groq' : 'OpenAI'}):
                        </label>
                        {whisperProvider === 'groq' && (
                          <a
                            href="https://console.groq.com/keys"
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] text-primary underline flex items-center gap-1 hover:opacity-80"
                          >
                            Lấy API Key Groq miễn phí <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          type={showApiKey ? 'text' : 'password'}
                          value={whisperApiKey}
                          onChange={(e) => handleApiKeyChange(e.target.value)}
                          placeholder={whisperProvider === 'groq' ? 'gsk_...' : 'sk-...'}
                          className="w-full bg-surface border border-default rounded-lg pl-3 pr-12 py-1.5 text-xs font-mono text-primary focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                        <button
                          type="button"
                          onClick={() => setShowApiKey(!showApiKey)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-secondary hover:text-primary cursor-pointer px-1 py-0.5"
                        >
                          {showApiKey ? 'Ẩn' : 'Hiện'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* STT Configuration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="text-xs font-medium text-secondary mb-1.5 flex items-center gap-1.5">
                    <Languages className="w-3.5 h-3.5" /> Ngôn ngữ giọng nói:
                  </label>
                  <select
                    value={sttLang}
                    onChange={(e) => setSttLang(e.target.value)}
                    className="w-full bg-subtle border border-default rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="vi-VN">Tiếng Việt (vi-VN)</option>
                    <option value="en-US">English - United States (en-US)</option>
                    <option value="en-GB">English - United Kingdom (en-GB)</option>
                    <option value="ja-JP">日本語 - Japanese (ja-JP)</option>
                    <option value="ko-KR">한국어 - Korean (ko-KR)</option>
                    <option value="zh-CN">中文 - Chinese Mandarin (zh-CN)</option>
                    <option value="fr-FR">Français - French (fr-FR)</option>
                    <option value="de-DE">Deutsch - German (de-DE)</option>
                    <option value="es-ES">Español - Spanish (es-ES)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-secondary mb-1.5 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" /> Định dạng xuất văn bản:
                  </label>
                  <select
                    value={sttFormat}
                    onChange={(e) => setSttFormat(e.target.value)}
                    className="w-full bg-subtle border border-default rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="txt">Văn bản thuần (.txt)</option>
                    <option value="srt">Phụ đề SubRip có mốc giờ (.srt)</option>
                    <option value="vtt">Phụ đề WebVTT (.vtt)</option>
                    <option value="json">Dữ liệu chi tiết JSON (.json)</option>
                  </select>
                </div>
              </div>

              {/* Transcription Result Box if available */}
              {sttResult && (
                <div className="pt-4 border-t border-default space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 text-xs">
                      <span className="font-semibold text-primary">Kết quả chuyển đổi:</span>
                      {sttResult.engine && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-subtle border border-default text-primary">
                          {sttResult.engine === 'whisper_api' ? 'Whisper Cloud' : sttResult.engine === 'whisper_local' ? 'Whisper Offline' : 'Google Speech Pro'}
                        </span>
                      )}
                      <span className="text-secondary font-mono">{sttResult.word_count || 0} từ</span>
                      <span className="text-secondary font-mono">{sttResult.duration_seconds || 0}s</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleCopy(sttResult.text, 'stt-text')}
                        className="btn-secondary px-2.5 py-1 rounded-md text-[11px] flex items-center gap-1 cursor-pointer"
                        title="Sao chép toàn bộ văn bản"
                      >
                        {copiedKey === 'stt-text' ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
                        <span>Sao chép</span>
                      </button>
                      <button
                        onClick={() => handleDownloadText(sttResult.srt || sttResult.text, `subtitles_${Date.now()}.srt`)}
                        className="btn-secondary px-2.5 py-1 rounded-md text-[11px] flex items-center gap-1 cursor-pointer"
                        title="Tải tệp phụ đề .SRT"
                      >
                        <Download className="w-3 h-3" />
                        <span>Tải .SRT</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={6}
                    value={sttResult.text}
                    readOnly
                    className="w-full bg-subtle border border-default rounded-xl p-3 text-xs text-primary font-sans leading-relaxed focus:outline-none"
                  />

                  {/* Subtitle Segments with Timestamps Preview */}
                  {sttResult.segments && sttResult.segments.length > 0 && (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                      <span className="text-[11px] font-semibold text-secondary block">Phân đoạn thời gian:</span>
                      {sttResult.segments.map((seg: any) => (
                        <div
                          key={seg.id}
                          className="bg-subtle p-2 rounded-lg border border-default text-xs flex items-start gap-2.5 hover:bg-surface transition-colors"
                        >
                          <span className="font-mono text-[10px] text-primary/70 shrink-0 bg-surface px-1.5 py-0.5 rounded border border-default">
                            {seg.start_formatted || `${seg.start}s`}
                          </span>
                          <span className="text-primary flex-1">{seg.text}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: TEXT TO SPEECH */}
          {activeTab === 'tts' && (
            <div className="bg-surface border border-default rounded-xl p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-default pb-3">
                <span className="text-sm font-semibold text-primary flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-primary" /> Nhập văn bản cần đọc
                </span>
                <span className="text-xs text-secondary font-mono">{ttsText.length} ký tự</span>
              </div>

              <textarea
                rows={5}
                value={ttsText}
                onChange={(e) => setTtsText(e.target.value)}
                placeholder="Nhập hoặc dán nội dung văn bản bạn muốn chuyển thành giọng nói tại đây..."
                className="w-full bg-subtle border border-default rounded-xl p-3 text-xs text-primary font-sans leading-relaxed focus:outline-none focus:ring-1 focus:ring-primary"
              />

              {/* Quick sample chips */}
              <div className="flex items-center gap-2 flex-wrap text-xs">
                <span className="text-secondary text-[11px]">Mẫu nhanh:</span>
                <button
                  onClick={() => setTtsText('Xin chào! Chào mừng bạn đến với HPX labs, bộ công cụ sáng tạo ngoại tuyến.')}
                  className="px-2 py-0.5 rounded bg-subtle hover:bg-surface border border-default text-[11px] text-secondary hover:text-primary transition-colors cursor-pointer"
                >
                  Chào mừng
                </button>
                <button
                  onClick={() => setTtsText('Hệ thống đang hoạt động hoàn hảo với hiệu suất cao và bảo mật tuyệt đối 100%.')}
                  className="px-2 py-0.5 rounded bg-subtle hover:bg-surface border border-default text-[11px] text-secondary hover:text-primary transition-colors cursor-pointer"
                >
                  Thông báo hệ thống
                </button>
                <button
                  onClick={() => setTtsText('Thank you for using HPX labs, your local creative workstation.')}
                  className="px-2 py-0.5 rounded bg-subtle hover:bg-surface border border-default text-[11px] text-secondary hover:text-primary transition-colors cursor-pointer"
                >
                  Tiếng Anh
                </button>
              </div>

              {/* TTS Configurations */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div>
                  <label className="text-xs font-medium text-secondary mb-1.5 block">Ngôn ngữ đọc:</label>
                  <select
                    value={ttsLang}
                    onChange={(e) => setTtsLang(e.target.value)}
                    className="w-full bg-subtle border border-default rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="vi">Tiếng Việt</option>
                    <option value="en">English (US)</option>
                    <option value="ja">日本語 (Japanese)</option>
                    <option value="ko">한국어 (Korean)</option>
                    <option value="fr">Français (French)</option>
                    <option value="de">Deutsch (German)</option>
                    <option value="es">Español (Spanish)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-secondary mb-1.5 block">
                    Tốc độ đọc: <span className="font-mono text-primary font-semibold">{ttsSpeed}x</span>
                  </label>
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.25"
                    value={ttsSpeed}
                    onChange={(e) => setTtsSpeed(Number(e.target.value))}
                    className="w-full slider-minimal"
                  />
                  <div className="flex justify-between text-[10px] text-muted font-mono mt-1">
                    <span>0.5x</span>
                    <span>1.0x</span>
                    <span>2.0x</span>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-secondary mb-1.5 block">Công nghệ giọng đọc:</label>
                  <select
                    value={ttsEngine}
                    onChange={(e) => setTtsEngine(e.target.value)}
                    className="w-full bg-subtle border border-default rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="auto">Google Natural Voice (Tự nhiên)</option>
                    <option value="offline">Windows SAPI5 (Ngoại tuyến)</option>
                  </select>
                </div>
              </div>

              {/* Audio Player Preview */}
              {ttsAudioUrl && (
                <div className="pt-3 border-t border-default space-y-2">
                  <span className="text-xs font-semibold text-primary block">Bản ghi âm đã tạo:</span>
                  <div className="bg-subtle p-3 rounded-xl border border-default flex items-center justify-between gap-4">
                    <audio ref={audioPlayerRef} controls src={ttsAudioUrl} className="w-full max-w-md h-9" />
                    {result?.output_path && (
                      <button
                        onClick={() => (window as any).api.revealFile(result.output_path)}
                        className="btn-secondary px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 cursor-pointer"
                      >
                        Mở thư mục chứa
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CONVERTER & EXTRACTOR */}
          {activeTab === 'convert' && (
            <div className="bg-surface border border-default rounded-xl p-5 shadow-xs space-y-4">
              <FileDropZone
                files={selectedFiles}
                onFilesChange={setSelectedFiles}
                multiple={false}
                acceptLabel="MP3, WAV, M4A, AAC, FLAC, OGG, OPUS, WMA, MP4, MKV, WebM"
                filters={[{ name: 'Audio/Video files', extensions: ['mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg', 'opus', 'wma', 'mp4', 'mkv', 'webm', 'mov', 'avi'] }]}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="text-xs font-medium text-secondary mb-1.5 block">Định dạng âm thanh đầu ra:</label>
                  <select
                    value={targetAudioFormat}
                    onChange={(e) => setTargetAudioFormat(e.target.value)}
                    className="w-full bg-subtle border border-default rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="mp3">MP3 (MPEG Audio Layer III)</option>
                    <option value="wav">WAV (PCM 16-bit Lossless)</option>
                    <option value="aac">AAC (Advanced Audio Coding)</option>
                    <option value="m4a">M4A (Apple Audio Container)</option>
                    <option value="flac">FLAC (Free Lossless Audio)</option>
                    <option value="ogg">OGG (Ogg Vorbis)</option>
                    <option value="opus">OPUS (Ultra Low Latency)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-secondary mb-1.5 block">Chất lượng / Bitrate:</label>
                  <select
                    value={targetBitrate}
                    onChange={(e) => setTargetBitrate(e.target.value)}
                    className="w-full bg-subtle border border-default rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="128k">128 kbps (Tiêu chuẩn nghe nói)</option>
                    <option value="192k">192 kbps (Chất lượng cao - Đề xuất)</option>
                    <option value="256k">256 kbps (Rất cao)</option>
                    <option value="320k">320 kbps (Tối đa MP3 Studio)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-secondary mb-1.5 block">Tần số mẫu (Sample Rate):</label>
                  <select
                    value={targetSampleRate}
                    onChange={(e) => setTargetSampleRate(Number(e.target.value))}
                    className="w-full bg-subtle border border-default rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value={44100}>44.1 kHz (Chuẩn CD Audio)</option>
                    <option value={48000}>48.0 kHz (Chuẩn Video & Phim ảnh)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-secondary mb-1.5 block">Kênh âm thanh (Channels):</label>
                  <select
                    value={targetChannels}
                    onChange={(e) => setTargetChannels(Number(e.target.value))}
                    className="w-full bg-subtle border border-default rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value={2}>Stereo (2 kênh trái/phải)</option>
                    <option value={1}>Mono (1 kênh đơn)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: TRIMMER */}
          {activeTab === 'trim' && (
            <div className="bg-surface border border-default rounded-xl p-5 shadow-xs space-y-4">
              <FileDropZone
                files={selectedFiles}
                onFilesChange={setSelectedFiles}
                multiple={false}
                acceptLabel="MP3, WAV, M4A, AAC, FLAC, OGG"
                filters={[{ name: 'Audio files', extensions: ['mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg'] }]}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="text-xs font-medium text-secondary mb-1.5 block">Thời điểm bắt đầu (HH:MM:SS):</label>
                  <input
                    type="text"
                    value={trimStartTime}
                    onChange={(e) => setTrimStartTime(e.target.value)}
                    placeholder="00:00:00"
                    className="w-full bg-subtle border border-default rounded-lg px-3 py-2 text-xs font-mono text-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-secondary mb-1.5 block">Thời lượng trích xuất (HH:MM:SS):</label>
                  <input
                    type="text"
                    value={trimDuration}
                    onChange={(e) => setTrimDuration(e.target.value)}
                    placeholder="00:00:30"
                    className="w-full bg-subtle border border-default rounded-lg px-3 py-2 text-xs font-mono text-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-secondary mb-1.5 block">Lớn dần đầu đoạn (Fade In):</label>
                  <select
                    value={fadeInSec}
                    onChange={(e) => setFadeInSec(Number(e.target.value))}
                    className="w-full bg-subtle border border-default rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value={0}>Không (0s)</option>
                    <option value={1}>1 giây</option>
                    <option value={2}>2 giây</option>
                    <option value={3}>3 giây</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-secondary mb-1.5 block">Nhỏ dần cuối đoạn (Fade Out):</label>
                  <select
                    value={fadeOutSec}
                    onChange={(e) => setFadeOutSec(Number(e.target.value))}
                    className="w-full bg-subtle border border-default rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value={0}>Không (0s)</option>
                    <option value={1}>1 giây</option>
                    <option value={2}>2 giây</option>
                    <option value={3}>3 giây</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: ENHANCER & DENOISER */}
          {activeTab === 'enhance' && (
            <div className="bg-surface border border-default rounded-xl p-5 shadow-xs space-y-4">
              <FileDropZone
                files={selectedFiles}
                onFilesChange={setSelectedFiles}
                multiple={false}
                acceptLabel="MP3, WAV, M4A, AAC, FLAC, OGG"
                filters={[{ name: 'Audio files', extensions: ['mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg'] }]}
              />

              <div className="space-y-4 pt-2">
                <div className="flex items-center justify-between p-3 rounded-xl bg-subtle border border-default">
                  <div>
                    <span className="text-xs font-semibold text-primary block">Tăng âm lượng (Volume Boost):</span>
                    <span className="text-[11px] text-secondary">Khuếch đại âm thanh nhỏ mà không làm vỡ tiếng</span>
                  </div>
                  <select
                    value={gainDb}
                    onChange={(e) => setGainDb(Number(e.target.value))}
                    className="bg-surface border border-default rounded-lg px-3 py-1.5 text-xs font-mono font-medium text-primary focus:outline-none"
                  >
                    <option value={0}>Gốc (0 dB)</option>
                    <option value={3}>+3 dB (Nhẹ)</option>
                    <option value={6}>+6 dB (Vừa phải - Đề xuất)</option>
                    <option value={9}>+9 dB (Mạnh)</option>
                    <option value={12}>+12 dB (Gấp đôi)</option>
                    <option value={15}>+15 dB (Cực đại)</option>
                  </select>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-subtle border border-default">
                  <div>
                    <span className="text-xs font-semibold text-primary block">Chuẩn hóa âm lượng EBU R128:</span>
                    <span className="text-[11px] text-secondary">Tự động cân bằng các đoạn to/nhỏ theo chuẩn Podcast & YouTube</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={normalizeLoudness}
                    onChange={(e) => setNormalizeLoudness(e.target.checked)}
                    className="w-4 h-4 rounded text-primary focus:ring-0 cursor-pointer"
                  />
                </div>

                <div className="p-3 rounded-xl bg-subtle border border-default space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-semibold text-primary block">Lọc ồn nền & Tạp âm (FFT Denoiser):</span>
                      <span className="text-[11px] text-secondary">Khử tiếng quạt gió, tiếng rít micro và tiếng ù dải thấp</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={enableDenoise}
                      onChange={(e) => setEnableDenoise(e.target.checked)}
                      className="w-4 h-4 rounded text-primary focus:ring-0 cursor-pointer"
                    />
                  </div>

                  {enableDenoise && (
                    <div className="pt-2 border-t border-default space-y-1">
                      <div className="flex justify-between text-xs text-secondary">
                        <span>Mức độ khử ồn:</span>
                        <span className="font-mono text-primary font-semibold">{denoiseLevel} dB</span>
                      </div>
                      <input
                        type="range"
                        min="5"
                        max="25"
                        value={denoiseLevel}
                        onChange={(e) => setDenoiseLevel(Number(e.target.value))}
                        className="w-full slider-minimal"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Real-time Task Progress Bar */}
          {(isProcessing || taskProgress) && (
            <div className="bg-surface border border-default rounded-xl p-4 shadow-xs space-y-2.5 animate-fade-in">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-primary flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                  <span>Tiến trình xử lý:</span>
                </span>
                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-mono text-secondary flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-secondary" /> {processingElapsedSec}s
                  </span>
                  <span className="font-mono text-xs font-bold text-primary bg-subtle px-2 py-0.5 rounded border border-default">
                    {taskProgress?.percent !== undefined ? `${taskProgress.percent}%` : 'Đang xử lý...'}
                  </span>
                </div>
              </div>

              {/* Progress Bar Track */}
              <div className="w-full bg-subtle rounded-full h-2 border border-default overflow-hidden relative">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-300 ease-out"
                  style={{ width: `${taskProgress?.percent !== undefined ? Math.max(5, taskProgress.percent) : 10}%` }}
                />
              </div>

              {/* Status Step Message */}
              <div className="flex items-center justify-between text-[11px] text-secondary">
                <span className="truncate max-w-[85%] font-medium">
                  {taskProgress?.message || 'Đang phân tích và xử lý âm thanh...'}
                </span>
                <span className="font-mono text-[10px] text-muted">
                  {taskProgress?.percent !== undefined ? `${taskProgress.percent}/100` : ''}
                </span>
              </div>
            </div>
          )}

          {/* Action Trigger Button */}
          <div className="flex items-center justify-end">
            <Button
              variant="primary"
              size="lg"
              onClick={handleExecute}
              loading={isProcessing}
              disabled={isProcessing}
              className="px-6 py-2.5 font-medium cursor-pointer shadow-md"
            >
              <ArrowRight className="w-4 h-4 mr-2" />
              {activeTab === 'clone'
                ? cloneMode === 'tts'
                  ? 'Bắt đầu Nhân bản Giọng nói'
                  : 'Bắt đầu Biến đổi Giọng nói'
                : activeTab === 'stt'
                ? 'Bắt đầu chuyển thành văn bản'
                : activeTab === 'tts'
                ? 'Tạo giọng đọc Audio'
                : activeTab === 'convert'
                ? 'Thực hiện chuyển đổi'
                : activeTab === 'trim'
                ? 'Thực hiện cắt âm thanh'
                : 'Thực hiện xử lý âm thanh'}
            </Button>
          </div>
        </div>

        {/* Right Column: Output Location & Result Card */}
        <div className="space-y-6">
          <OutputConfig settings={outputSettings} onChange={setOutputSettings} />

          {result && (
            <ResultCard
              success={true}
              outputPath={result.output_path}
              durationMs={result.duration_seconds ? result.duration_seconds * 1000 : undefined}
              outputSize={result.size_bytes}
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
    </div>
  );
};
