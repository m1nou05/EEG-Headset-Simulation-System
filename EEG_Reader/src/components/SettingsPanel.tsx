import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  Dimensions,
  Modal,
  Platform,
} from 'react-native';

const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CHANNEL_COLORS } from '../hooks/useEEGSession';

const { width: SCREEN_W } = Dimensions.get('window');
const PANEL_W = Math.min(260, SCREEN_W * 0.72);

interface SettingsPanelProps {
  visible          : boolean;
  onClose          : () => void;
  onDisconnect     : () => void;
  allChannels      : string[];
  selectedChannels : string[];
  onToggle         : (name: string) => void;
  onSelectAll      : () => void;
  onClearAll       : () => void;
}

const SettingsPanel: React.FC<SettingsPanelProps> = ({
  visible,
  onClose,
  onDisconnect,
  allChannels,
  selectedChannels,
  onToggle,
  onSelectAll,
  onClearAll,
}) => {

  const insets          = useSafeAreaInsets();
  const translateX      = useRef(new Animated.Value(PANEL_W)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    if (visible) {
      setModalVisible(true);
    }

    Animated.parallel([
      Animated.spring(translateX, {
        toValue        : visible ? 0 : PANEL_W,
        useNativeDriver: true,
        damping        : 20,
        stiffness      : 200,
      }),
      Animated.timing(backdropOpacity, {
        toValue        : visible ? 0.55 : 0,
        duration       : 200,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished && !visible) setModalVisible(false);
    });
  }, [visible]);

  return (
    <Modal
      visible={modalVisible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.modalRoot}>
        <TouchableOpacity
          style={styles.backdropTouch}
          onPress={onClose}
          activeOpacity={1}
        >
          <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: backdropOpacity }]} />
        </TouchableOpacity>

        <Animated.View style={[styles.panel, { transform: [{ translateX }] }]}>
          <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
            <Text style={styles.headerTitle}>Channels</Text>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
            >
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.bulkRow}>
            <TouchableOpacity
              style={[styles.bulkBtn, styles.bulkBtnPrimary]}
              onPress={onSelectAll}
              disabled={allChannels.length === 0}
            >
              <Text style={styles.bulkBtnText}>All</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.bulkBtn, styles.bulkBtnSecondary]}
              onPress={onClearAll}
              disabled={allChannels.length === 0}
            >
              <Text style={[styles.bulkBtnText, { color: '#FF6644' }]}>Clear</Text>
            </TouchableOpacity>
            <Text style={styles.selCount}>
              {selectedChannels.length}/{allChannels.length}
            </Text>
          </View>

          <View style={styles.divider} />

          {allChannels.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No channels loaded.{'\n'}Connect to a PC first.</Text>
            </View>
          ) : (
            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
            >
              {allChannels.map((ch, idx) => {
                const isSelected = selectedChannels.includes(ch);
                const color      = CHANNEL_COLORS[idx % CHANNEL_COLORS.length];
                return (
                  <TouchableOpacity
                    key={ch}
                    style={[styles.channelRow, isSelected && styles.channelRowSelected]}
                    onPress={() => onToggle(ch)}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.colorDot, { backgroundColor: color }]} />
                    <Text style={[styles.channelName, isSelected && { color: '#E8F0FF' }]}>
                      {ch}
                    </Text>
                    {isSelected && (
                      <Text style={[styles.checkMark, { color }]}>✓</Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          <View style={styles.disconnectRow}>
            <TouchableOpacity
              style={styles.disconnectBtn}
              onPress={() => { onClose(); onDisconnect(); }}
              activeOpacity={0.7}
            >
              <Text style={styles.disconnectText}>Disconnect</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
  },
  backdropTouch: {
    position: 'absolute',
    top     : 0,
    left    : 0,
    bottom  : 0,
    right   : PANEL_W,
  },
  backdrop: {
    backgroundColor: '#000',
  },
  panel: {
    position       : 'absolute',
    top            : 0,
    right          : 0,
    bottom         : 0,
    width          : PANEL_W,
    backgroundColor: '#0D1220',
    borderLeftWidth: 1,
    borderLeftColor: '#1E2E40',
    shadowColor    : '#000',
    shadowOffset   : { width: -4, height: 0 },
    shadowOpacity  : 0.5,
    shadowRadius   : 12,
    elevation      : 16,
  },
  header: {
    flexDirection    : 'row',
    alignItems       : 'center',
    justifyContent   : 'space-between',
    paddingBottom    : 12,
    paddingHorizontal: 16,
  },
  headerTitle: {
    color        : '#E8F0FF',
    fontSize     : 17,
    fontWeight   : '700',
    letterSpacing: 0.5,
  },
  closeBtn: {
    padding        : 10,
    borderRadius   : 8,
    backgroundColor: '#1A2030',
  },
  closeText: {
    color     : '#AAB8CC',
    fontSize  : 16,
    fontWeight: '700',
  },
  bulkRow: {
    flexDirection    : 'row',
    alignItems       : 'center',
    paddingHorizontal: 16,
    paddingBottom    : 10,
    gap              : 8,
  },
  bulkBtn: {
    paddingVertical  : 5,
    paddingHorizontal: 14,
    borderRadius     : 8,
    borderWidth      : 1,
  },
  bulkBtnPrimary: {
    borderColor    : '#00FF8855',
    backgroundColor: '#00FF8812',
  },
  bulkBtnSecondary: {
    borderColor    : '#FF664455',
    backgroundColor: '#FF664412',
  },
  bulkBtnText: {
    color     : '#00FF88',
    fontSize  : 12,
    fontWeight: '600',
  },
  selCount: {
    marginLeft: 'auto' as any,
    color     : '#334466',
    fontSize  : 12,
    fontFamily: MONO,
  },
  divider: {
    height          : 1,
    backgroundColor : '#141828',
    marginHorizontal: 16,
    marginBottom    : 4,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 12,
    paddingVertical  : 8,
    gap              : 2,
  },
  channelRow: {
    flexDirection    : 'row',
    alignItems       : 'center',
    paddingVertical  : 10,
    paddingHorizontal: 10,
    borderRadius     : 8,
    gap              : 10,
  },
  channelRowSelected: {
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  colorDot: {
    width       : 9,
    height      : 9,
    borderRadius: 5,
  },
  channelName: {
    flex      : 1,
    color     : '#445566',
    fontSize  : 13,
    fontFamily: MONO,
    fontWeight: '500',
  },
  checkMark: {
    fontSize  : 13,
    fontWeight: '700',
  },
  disconnectRow: {
    paddingHorizontal: 16,
    paddingVertical  : 14,
    borderTopWidth   : 1,
    borderTopColor   : '#141828',
  },
  disconnectBtn: {
    paddingVertical: 10,
    alignItems     : 'center',
    borderRadius   : 8,
    borderWidth    : 1,
    borderColor    : '#FF664444',
    backgroundColor: '#FF664410',
  },
  disconnectText: {
    color     : '#FF6644',
    fontSize  : 13,
    fontWeight: '600',
  },
  emptyBox: {
    flex          : 1,
    justifyContent: 'center',
    alignItems    : 'center',
    paddingBottom : 60,
  },
  emptyText: {
    color     : '#334455',
    fontSize  : 13,
    textAlign : 'center',
    lineHeight: 20,
  },
});

export default SettingsPanel;
