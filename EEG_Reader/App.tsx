import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  Image,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';

import { useEEGSession } from './src/hooks/useEEGSession';
import MultiChannelChart  from './src/components/MultiChannelChart';
import SeekBar            from './src/components/SeekBar';
import SettingsPanel      from './src/components/SettingsPanel';
import QRScannerScreen    from './src/components/QRScannerScreen';

const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

function fmt(sec: number): string {
  if (!isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const STATUS_COLOR: Record<string, string> = {
  connected   : '#00FF88',
  connecting  : '#FFCC00',
  disconnected: '#556677',
  error       : '#FF6644',
};

function ConnectScreen({ session, setShowQR }: any) {
  const [ipInput, setIpInput] = useState('');

  const handleConnect = useCallback(() => {
    const target = ipInput.trim();
    if (target) session.connect(target);
  }, [ipInput, session]);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
      <ExpoStatusBar style="light" />
      <KeyboardAvoidingView
        style={styles.connectContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.titleBlock}>
          <Image
            source={require('./assets/logo.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
          <Text style={styles.appTitle}>EEG Reader</Text>
          <Text style={styles.appSubtitle}>Connect to EEG Simulator over WiFi</Text>
        </View>

        {session.status === 'error' && (
          <View style={styles.errorPill}>
            <Text style={styles.errorPillText}>{session.statusMessage}</Text>
          </View>
        )}

        <View style={styles.inputRow}>
          <TextInput
            style={styles.ipInput}
            placeholder="192.168.1.x  or  ws://..."
            placeholderTextColor="#334455"
            value={ipInput}
            onChangeText={setIpInput}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={handleConnect}
          />
        </View>

        <TouchableOpacity
          style={[styles.primaryBtn, !ipInput.trim() && styles.btnDisabled]}
          onPress={handleConnect}
          disabled={!ipInput.trim()}
        >
          <Text style={styles.primaryBtnText}>Connect</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.qrBtn}
          onPress={() => setShowQR(true)}
        >
          <Text style={styles.qrBtnText}>⬡  Scan QR Code</Text>
        </TouchableOpacity>

        <Text style={styles.hint}>
          Run EEG Simulator on PC and scan the QR code{'\n'}
          or enter the IP address shown on screen.
        </Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ViewerScreen({ session, showSettings, setShowSettings, onDisconnect }: any) {
  const isConnected = session.status === 'connected';

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
      <ExpoStatusBar style="light" />

      <View style={styles.topBar}>
        <View style={styles.topLeft}>
          <View style={[
            styles.statusDot,
            { backgroundColor: STATUS_COLOR[session.status] ?? '#556677' },
          ]} />
          <Text style={styles.statusLabel} numberOfLines={1}>
            {session.status === 'connected'
              ? `${session.config?.channels.length ?? 0} ch  ·  ${session.config?.samplingRate ?? 256} Hz`
              : session.statusMessage}
          </Text>
        </View>

        <View style={styles.topRight}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => setShowSettings((v: boolean) => !v)}
          >
            <Text style={styles.iconBtnText}>⚙</Text>
          </TouchableOpacity>
        </View>
      </View>

      {session.config && (
        <View style={styles.timeStrip}>
          <Text style={styles.timeNow}>{fmt(session.currentTime)}</Text>
          <Text style={styles.timeSep}>/</Text>
          <Text style={styles.timeTotal}>{fmt(session.config.duration)}</Text>
          {session.isServerPaused && (
            <Text style={styles.pausedBadge}>PAUSED</Text>
          )}
          <View style={styles.metricsRow}>
            <Text style={styles.metricText}>pkts {session.packetCount}</Text>
            {session.droppedPackets > 0 && (
              <Text style={[styles.metricText, { color: '#FF6644' }]}>
                ⚠ {session.droppedPackets} dropped
              </Text>
            )}
          </View>
        </View>
      )}

      <ScrollView
        style={styles.chartScroll}
        contentContainerStyle={styles.chartContent}
        showsVerticalScrollIndicator={false}
      >
        <MultiChannelChart
          channels={session.displayData}
          isConnected={isConnected}
        />
      </ScrollView>

      {session.config && (
        <View style={styles.seekRow}>
          <SeekBar
            currentTime={session.currentTime}
            duration={session.config.duration}
            onSeek={session.seek}
            disabled={!isConnected}
          />
        </View>
      )}

      <View style={styles.controls}>
        <TouchableOpacity
          style={[styles.ctrlBtn, !isConnected && styles.btnDisabled]}
          onPress={() => session.seek(Math.max(0, session.currentTime - 10))}
          disabled={!isConnected}
        >
          <Text style={styles.ctrlBtnText}>⟨⟨ 10s</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.ctrlBtnPrimary, !isConnected && styles.btnDisabled]}
          onPress={session.isServerPaused ? session.resume : session.pause}
          disabled={!isConnected}
        >
          <Text style={styles.ctrlBtnPrimaryText}>
            {session.isServerPaused ? '▶  Resume' : '⏸  Pause'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.ctrlBtn, !isConnected && styles.btnDisabled]}
          onPress={() => session.seek(
            Math.min(session.config?.duration ?? Infinity, session.currentTime + 10)
          )}
          disabled={!isConnected}
        >
          <Text style={styles.ctrlBtnText}>10s ⟩⟩</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.recordStrip}>
        {session.isRecording ? (
          <>
            <View style={styles.recDot} />
            <Text style={styles.recLabel} numberOfLines={1}>
              Recording…  {session.recordingPath.split('/').pop()}
            </Text>
            <TouchableOpacity style={styles.recBtn} onPress={session.stopRecording}>
              <Text style={styles.recBtnText}>Stop</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={styles.recLabel}>CSV Recording</Text>
            <TouchableOpacity
              style={[styles.recBtn, !isConnected && styles.btnDisabled]}
              onPress={session.startRecording}
              disabled={!isConnected}
            >
              <Text style={styles.recBtnText}>● Record</Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      <SettingsPanel
        visible={showSettings}
        onClose={() => setShowSettings(false)}
        onDisconnect={onDisconnect}
        allChannels={session.config?.channels ?? []}
        selectedChannels={session.selectedChannels}
        onToggle={session.toggleChannel}
        onSelectAll={session.selectAll}
        onClearAll={session.clearAll}
      />
    </SafeAreaView>
  );
}

export default function App() {

  const session = useEEGSession();

  const [showQR,       setShowQR      ] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const isConnected = session.status === 'connected';
  const isViewer    = isConnected || session.status === 'connecting';

  const handleQRScanned = useCallback((url: string) => {
    setShowQR(false);
    session.connect(url);
  }, [session]);

  const handleDisconnect = useCallback(() => {
    session.disconnect();
  }, [session]);

  return (
    <SafeAreaProvider>
      {showQR ? (
        <QRScannerScreen
          onScanned={handleQRScanned}
          onCancel={() => setShowQR(false)}
        />
      ) : !isViewer ? (
        <ConnectScreen session={session} setShowQR={setShowQR} />
      ) : (
        <ViewerScreen
          session={session}
          showSettings={showSettings}
          setShowSettings={setShowSettings}
          onDisconnect={handleDisconnect}
        />
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex           : 1,
    backgroundColor: '#090915',
  },
  connectContainer: {
    flex             : 1,
    justifyContent   : 'center',
    paddingHorizontal: 28,
    gap              : 14,
  },
  titleBlock: {
    alignItems  : 'center',
    marginBottom: 8,
  },
  logoImage: {
    width       : 72,
    height      : 72,
    marginBottom: 14,
  },
  appTitle: {
    color        : '#E8F0FF',
    fontSize     : 26,
    fontWeight   : '700',
    letterSpacing: 0.5,
  },
  appSubtitle: {
    color    : '#445566',
    fontSize : 13,
    marginTop: 6,
    textAlign: 'center',
  },
  errorPill: {
    backgroundColor: '#FF664422',
    borderWidth    : 1,
    borderColor    : '#FF664444',
    borderRadius   : 10,
    padding        : 12,
  },
  errorPillText: {
    color    : '#FF8866',
    fontSize : 13,
    textAlign: 'center',
  },
  inputRow: {
    marginTop: 4,
  },
  ipInput: {
    backgroundColor  : '#0D1424',
    borderWidth      : 1,
    borderColor      : '#1E2E44',
    borderRadius     : 12,
    paddingVertical  : 14,
    paddingHorizontal: 16,
    color            : '#E8F0FF',
    fontSize         : 15,
    fontFamily       : MONO,
  },
  primaryBtn: {
    backgroundColor: '#00FF88',
    borderRadius   : 12,
    paddingVertical: 15,
    alignItems     : 'center',
  },
  primaryBtnText: {
    color     : '#090915',
    fontSize  : 16,
    fontWeight: '700',
  },
  qrBtn: {
    borderWidth    : 1,
    borderColor    : '#1E2E44',
    borderRadius   : 12,
    paddingVertical: 14,
    alignItems     : 'center',
  },
  qrBtnText: {
    color     : '#AAB8CC',
    fontSize  : 15,
    fontWeight: '600',
  },
  hint: {
    color     : '#334455',
    fontSize  : 12,
    textAlign : 'center',
    lineHeight: 18,
    marginTop : 4,
  },
  topBar: {
    flexDirection    : 'row',
    alignItems       : 'center',
    justifyContent   : 'space-between',
    paddingHorizontal: 14,
    paddingVertical  : 10,
    borderBottomWidth: 1,
    borderBottomColor: '#0D1828',
  },
  topLeft: {
    flexDirection: 'row',
    alignItems   : 'center',
    flex         : 1,
    gap          : 8,
  },
  statusDot: {
    width       : 8,
    height      : 8,
    borderRadius: 4,
  },
  statusLabel: {
    color     : '#556677',
    fontSize  : 12,
    fontFamily: MONO,
    flex      : 1,
  },
  topRight: {
    flexDirection: 'row',
    gap          : 6,
  },
  iconBtn: {
    padding        : 7,
    borderRadius   : 8,
    backgroundColor: '#0D1828',
  },
  iconBtnText: {
    color   : '#AAB8CC',
    fontSize: 15,
  },
  timeStrip: {
    flexDirection    : 'row',
    alignItems       : 'center',
    paddingHorizontal: 14,
    paddingVertical  : 6,
    gap              : 6,
    borderBottomWidth: 1,
    borderBottomColor: '#0A1020',
  },
  timeNow: {
    color     : '#00FF88',
    fontSize  : 13,
    fontFamily: MONO,
    fontWeight: '600',
  },
  timeSep: {
    color   : '#334455',
    fontSize: 12,
  },
  timeTotal: {
    color     : '#445566',
    fontSize  : 13,
    fontFamily: MONO,
  },
  pausedBadge: {
    color            : '#FFCC00',
    fontSize         : 9,
    fontWeight       : '700',
    letterSpacing    : 1.2,
    borderWidth      : 1,
    borderColor      : '#FFCC0044',
    borderRadius     : 4,
    paddingHorizontal: 5,
    paddingVertical  : 2,
  },
  metricsRow: {
    marginLeft   : 'auto',
    flexDirection: 'row',
    gap          : 8,
  },
  metricText: {
    color     : '#2A3A4A',
    fontSize  : 10,
    fontFamily: MONO,
  },
  chartScroll: {
    flex: 1,
  },
  chartContent: {
    paddingVertical: 4,
  },
  seekRow: {
    paddingHorizontal: 14,
    paddingVertical  : 8,
    borderTopWidth   : 1,
    borderTopColor   : '#0A1020',
  },
  controls: {
    flexDirection    : 'row',
    alignItems       : 'center',
    justifyContent   : 'center',
    gap              : 10,
    paddingHorizontal: 14,
    paddingVertical  : 10,
    borderTopWidth   : 1,
    borderTopColor   : '#0A1020',
  },
  ctrlBtn: {
    flex           : 1,
    paddingVertical: 10,
    alignItems     : 'center',
    backgroundColor: '#0D1828',
    borderRadius   : 10,
  },
  ctrlBtnText: {
    color     : '#AAB8CC',
    fontSize  : 13,
    fontWeight: '600',
  },
  ctrlBtnPrimary: {
    flex           : 2,
    paddingVertical: 11,
    alignItems     : 'center',
    backgroundColor: '#003322',
    borderRadius   : 10,
    borderWidth    : 1,
    borderColor    : '#00FF8830',
  },
  ctrlBtnPrimaryText: {
    color     : '#00FF88',
    fontSize  : 14,
    fontWeight: '700',
  },
  recordStrip: {
    flexDirection    : 'row',
    alignItems       : 'center',
    paddingHorizontal: 14,
    paddingVertical  : 8,
    borderTopWidth   : 1,
    borderTopColor   : '#0A1020',
    gap              : 8,
  },
  recDot: {
    width          : 7,
    height         : 7,
    borderRadius   : 4,
    backgroundColor: '#FF4444',
  },
  recLabel: {
    flex      : 1,
    color     : '#445566',
    fontSize  : 11,
    fontFamily: MONO,
  },
  recBtn: {
    paddingVertical  : 6,
    paddingHorizontal: 14,
    backgroundColor  : '#0D1828',
    borderRadius     : 8,
    borderWidth      : 1,
    borderColor      : '#1E2E44',
  },
  recBtnText: {
    color     : '#AAB8CC',
    fontSize  : 12,
    fontWeight: '600',
  },
  btnDisabled: {
    opacity: 0.35,
  },
});
