import { useState, useRef, useCallback, useEffect } from 'react';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import {
  EEGWSManager,
  EEGPacket,
  SessionConfig,
  ConnectionStatus,
} from '../services/WSManager';

const BUFFER_SECS = 5;
const CHUNK_SIZE  = 16;
const bufferSize  = (sr: number) => BUFFER_SECS * sr;

const CHANNELS_9_PREFERRED = [
  'FP1-F7', 'F7-T7',
  'FP2-F8', 'F8-T8',
  'FP1-F3', 'F3-C3',
  'FP2-F4', 'F4-C4',
  'FZ-CZ',
];

function pickDefaultChannels(allChannels: string[]): string[] {
  const upperMap = new Map(allChannels.map(ch => [ch.toUpperCase(), ch]));
  const matched  = CHANNELS_9_PREFERRED
    .map(w => upperMap.get(w.toUpperCase()))
    .filter((ch): ch is string => ch !== undefined);
  return matched.length > 0 ? matched : allChannels.slice(0, 4);
}

export const CHANNEL_COLORS = [
  "#00FF88", "#FF6644", "#4499FF", "#FFCC00",
  "#FF44CC", "#44FFFF", "#AAFF44", "#FF8833",
  "#CC44FF", "#44FFCC",
];

export interface ChannelDisplay {
  name  : string;
  color : string;
  data  : number[];
}

export interface EEGSession {
  status        : ConnectionStatus;
  statusMessage : string;
  config         : SessionConfig | null;
  currentTime    : number;
  isServerPaused : boolean;
  displayData    : ChannelDisplay[];
  selectedChannels : string[];
  toggleChannel    : (name: string) => void;
  selectAll        : () => void;
  clearAll         : () => void;
  droppedPackets : number;
  packetCount    : number;
  isRecording   : boolean;
  recordingPath : string;
  connect          : (urlOrIp: string) => void;
  disconnect       : () => void;
  seek             : (second: number) => void;
  pause            : () => void;
  resume           : () => void;
  startRecording   : () => Promise<void>;
  stopRecording    : () => Promise<void>;
}

export function useEEGSession(): EEGSession {

  const [status,         setStatus        ] = useState<ConnectionStatus>('disconnected');
  const [statusMessage,  setStatusMessage ] = useState('Scan QR code or enter PC IP');
  const [config,         setConfig        ] = useState<SessionConfig | null>(null);
  const [currentTime,    setCurrentTime   ] = useState(0);
  const [isServerPaused, setIsServerPaused] = useState(false);

  const [selectedChannels, setSelectedChannels] = useState<string[]>([]);
  useEffect(() => { selectedChannelsRef.current = selectedChannels; }, [selectedChannels]);

  const [droppedPackets, setDroppedPackets] = useState(0);
  const [packetCount,    setPacketCount   ] = useState(0);

  const [isRecording,   setIsRecording  ] = useState(false);
  const [recordingPath, setRecordingPath] = useState('');

  const [displayData, setDisplayData] = useState<ChannelDisplay[]>([]);

  const wsRef            = useRef<EEGWSManager | null>(null);
  const configRef        = useRef<SessionConfig | null>(null);
  const selectedChannelsRef = useRef<string[]>([]);
  const channelBuffers   = useRef<Map<string, Float32Array>>(new Map());
  const prevSeqRef       = useRef(-1);
  const totalDropRef     = useRef(0);
  const totalPktsRef     = useRef(0);
  const csvRowsRef       = useRef<string[]>([]);
  const recordPathRef    = useRef('');
  const isRecordingRef   = useRef(false);
  useEffect(() => { isRecordingRef.current = isRecording; }, [isRecording]);
  const rafRef = useRef<number | null>(null);

  const handleConfig = useCallback((cfg: SessionConfig) => {
    configRef.current = cfg;
    setConfig(cfg);

    const sr   = cfg.samplingRate || 256;
    const size = bufferSize(sr);
    const newMap = new Map<string, Float32Array>();
    for (const ch of cfg.channels) {
      newMap.set(ch, new Float32Array(size));
    }
    channelBuffers.current = newMap;

    const defaultSel = pickDefaultChannels(cfg.channels);
    setSelectedChannels(defaultSel);
    wsRef.current?.sendSelectChannels(defaultSel);

    prevSeqRef.current   = -1;
    totalDropRef.current = 0;
    totalPktsRef.current = 0;
    setDroppedPackets(0);
    setPacketCount(0);
    setCurrentTime(0);

  }, []);

  const handlePacket = useCallback((packet: EEGPacket) => {

    if (prevSeqRef.current >= 0) {
      const gap = packet.sequenceId - prevSeqRef.current - 1;
      if (gap > 0) {
        totalDropRef.current += gap;
        setDroppedPackets(totalDropRef.current);
      }
    }
    prevSeqRef.current = packet.sequenceId;
    totalPktsRef.current += 1;

    setCurrentTime(packet.time);

    const bufSize = configRef.current
      ? bufferSize(configRef.current.samplingRate)
      : 1280;

    for (const [chName, samples] of Object.entries(packet.channels)) {
      const buf = channelBuffers.current.get(chName);
      if (!buf) continue;

      buf.copyWithin(0, CHUNK_SIZE);
      for (let i = 0; i < samples.length && i < CHUNK_SIZE; i++) {
        buf[bufSize - CHUNK_SIZE + i] = samples[i];
      }
    }

    if (isRecordingRef.current) {
      const ts = Date.now();
      for (const [chName, samples] of Object.entries(packet.channels)) {
        for (let i = 0; i < samples.length; i++) {
          const t   = (ts + (i * 1000) / 256).toFixed(2);
          const idx = packet.sequenceId * CHUNK_SIZE + i;
          csvRowsRef.current.push(`${t},${chName},${idx},${samples[i].toFixed(4)}`);
        }
      }
    }

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;

      const snapshot: ChannelDisplay[] = [];
      const allChs = configRef.current?.channels ?? [];
      for (const ch of selectedChannelsRef.current) {
        const buf = channelBuffers.current.get(ch);
        if (buf) {
          const colorIdx = allChs.indexOf(ch);
          snapshot.push({
            name  : ch,
            color : CHANNEL_COLORS[(colorIdx >= 0 ? colorIdx : 0) % CHANNEL_COLORS.length],
            data  : Array.from(buf),
          });
        }
      }
      setDisplayData(snapshot);
      setPacketCount(totalPktsRef.current);
    });

  }, []);

  const handleStatus = useCallback((s: ConnectionStatus, msg?: string) => {
    setStatus(s);
    setStatusMessage(msg ?? s);
  }, []);

  const handleServerStatus = useCallback((paused: boolean) => {
    setIsServerPaused(paused);
  }, []);

  useEffect(() => {
    wsRef.current = new EEGWSManager(handlePacket, handleConfig, handleStatus, handleServerStatus);
    return () => {
      wsRef.current?.destroy();
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [handlePacket, handleConfig, handleStatus, handleServerStatus]);

  const toggleChannel = useCallback((name: string) => {
    setSelectedChannels(prev => {
      const next = prev.includes(name)
        ? prev.filter(c => c !== name)
        : [...prev, name];
      wsRef.current?.sendSelectChannels(next);
      return next;
    });
  }, []);

  const selectAll = useCallback(() => {
    const all = configRef.current?.channels ?? [];
    setSelectedChannels(all);
    wsRef.current?.sendSelectChannels(all);
  }, []);

  const clearAll = useCallback(() => {
    setSelectedChannels([]);
    wsRef.current?.sendSelectChannels([]);
  }, []);

  const connect = useCallback((urlOrIp: string) => {
    setConfig(null);
    setSelectedChannels([]);
    setCurrentTime(0);
    setDroppedPackets(0);
    setPacketCount(0);
    setDisplayData([]);
    channelBuffers.current.clear();
    prevSeqRef.current   = -1;
    totalDropRef.current = 0;
    totalPktsRef.current = 0;
    wsRef.current?.connect(urlOrIp);
  }, []);

  const disconnect = useCallback(() => {
    wsRef.current?.disconnect();
  }, []);

  const seek = useCallback((second: number) => {
    wsRef.current?.sendSeek(second);
    setCurrentTime(second);
  }, []);

  const pause = useCallback(() => {
    wsRef.current?.sendPause();
    setIsServerPaused(true);
  }, []);

  const resume = useCallback(() => {
    wsRef.current?.sendResume();
    setIsServerPaused(false);
  }, []);

  const startRecording = useCallback(async () => {
    if (isRecording) return;
    const ts   = new Date().toISOString().replace(/[:.]/g, '-');
    const path = `${FileSystem.documentDirectory}EEG_${ts}.csv`;
    try {
      await FileSystem.writeAsStringAsync(
        path,
        'timestamp_ms,channel,sample_index,amplitude_uV\n',
        { encoding: FileSystem.EncodingType.UTF8 },
      );
      recordPathRef.current = path;
      csvRowsRef.current    = [];
      setRecordingPath(path);
      setIsRecording(true);
    } catch (err) {
      console.error('[Record] Failed:', err);
    }
  }, [isRecording]);

  const stopRecording = useCallback(async () => {
    if (!isRecording) return;
    setIsRecording(false);

    const path = recordPathRef.current;
    try {
      const header   = await FileSystem.readAsStringAsync(path);
      const dataRows = csvRowsRef.current.join('\n');
      await FileSystem.writeAsStringAsync(
        path,
        header + dataRows + '\n',
        { encoding: FileSystem.EncodingType.UTF8 },
      );
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(path, {
          mimeType  : 'text/csv',
          dialogTitle: 'Save EEG Recording',
          UTI       : 'public.comma-separated-values-text',
        });
      }
    } catch (err) {
      console.error('[Record] Failed to write CSV:', err);
    }
    csvRowsRef.current = [];
  }, [isRecording]);

  return {
    status, statusMessage,
    config, currentTime, isServerPaused,
    displayData,
    selectedChannels, toggleChannel, selectAll, clearAll,
    droppedPackets, packetCount,
    isRecording, recordingPath,
    connect, disconnect,
    seek, pause, resume,
    startRecording, stopRecording,
  };
}
