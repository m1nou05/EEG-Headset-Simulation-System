import React, { useRef, useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  PanResponder,
  Platform,
  StyleSheet,
  LayoutChangeEvent,
} from 'react-native';

const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

function fmt(sec: number): string {
  if (!isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

interface SeekBarProps {
  currentTime : number;
  duration    : number;
  onSeek      : (second: number) => void;
  disabled    ?: boolean;
}

const TRACK_H  = 4;
const THUMB_D  = 18;
const HIT_SLOP = 14;

const SeekBar: React.FC<SeekBarProps> = ({
  currentTime,
  duration,
  onSeek,
  disabled = false,
}) => {

  const trackWidth  = useRef(0);
  const isDragging  = useRef(false);
  const [dragTime, setDragTime] = useState<number | null>(null);

  const disabledRef = useRef(disabled);
  const durationRef = useRef(duration);
  const onSeekRef   = useRef(onSeek);

  useEffect(() => { disabledRef.current = disabled; }, [disabled]);
  useEffect(() => { durationRef.current = duration; }, [duration]);
  useEffect(() => { onSeekRef.current   = onSeek;   }, [onSeek]);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    trackWidth.current = e.nativeEvent.layout.width;
  }, []);

  const progress = duration > 0 ? clamp(currentTime / duration, 0, 1) : 0;
  const displayT = dragTime !== null ? dragTime : currentTime;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !disabledRef.current && durationRef.current > 0,
      onMoveShouldSetPanResponder : () => !disabledRef.current && durationRef.current > 0,

      onPanResponderGrant: (evt) => {
        isDragging.current = true;
        const x    = evt.nativeEvent.locationX;
        const frac = clamp(x / trackWidth.current, 0, 1);
        setDragTime(frac * durationRef.current);
      },

      onPanResponderMove: (evt) => {
        const x    = evt.nativeEvent.locationX;
        const frac = clamp(x / trackWidth.current, 0, 1);
        setDragTime(frac * durationRef.current);
      },

      onPanResponderRelease: (evt) => {
        const x    = evt.nativeEvent.locationX;
        const frac = clamp(x / trackWidth.current, 0, 1);
        const sec  = frac * durationRef.current;
        isDragging.current = false;
        onSeekRef.current(sec);
        setDragTime(null);
      },

      onPanResponderTerminate: () => {
        isDragging.current = false;
        setDragTime(null);
      },
    }),
  ).current;

  const thumbFrac = dragTime !== null
    ? clamp(dragTime / duration, 0, 1)
    : progress;

  return (
    <View style={[styles.wrapper, disabled && styles.disabled]}>
      <Text style={styles.timeLabel}>{fmt(displayT)}</Text>

      <View
        style={styles.trackArea}
        onLayout={onLayout}
        {...panResponder.panHandlers}
        hitSlop={{ top: HIT_SLOP, bottom: HIT_SLOP, left: 0, right: 0 }}
      >
        <View style={styles.trackBg} />
        <View style={[styles.trackFill, { width: `${thumbFrac * 100}%` as any }]} />
        <View
          style={[
            styles.thumb,
            { left: `${thumbFrac * 100}%` as any },
            dragTime !== null && styles.thumbActive,
          ]}
        />
      </View>

      <Text style={styles.timeLabel}>{fmt(duration)}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flexDirection    : 'row',
    alignItems       : 'center',
    paddingHorizontal: 4,
    gap              : 8,
  },
  disabled: {
    opacity: 0.35,
  },
  timeLabel: {
    color     : '#556677',
    fontSize  : 11,
    fontFamily: MONO,
    minWidth  : 36,
    textAlign : 'center',
  },
  trackArea: {
    flex          : 1,
    height        : THUMB_D + HIT_SLOP * 2,
    justifyContent: 'center',
  },
  trackBg: {
    position       : 'absolute',
    left           : 0,
    right          : 0,
    height         : TRACK_H,
    backgroundColor: '#1E2E40',
    borderRadius   : TRACK_H / 2,
  },
  trackFill: {
    position       : 'absolute',
    left           : 0,
    height         : TRACK_H,
    backgroundColor: '#00FF88',
    borderRadius   : TRACK_H / 2,
  },
  thumb: {
    position       : 'absolute',
    width          : THUMB_D,
    height         : THUMB_D,
    borderRadius   : THUMB_D / 2,
    backgroundColor: '#00FF88',
    marginLeft     : -(THUMB_D / 2),
    top            : '50%' as any,
    marginTop      : -(THUMB_D / 2),
    shadowColor    : '#00FF88',
    shadowOffset   : { width: 0, height: 0 },
    shadowOpacity  : 0.6,
    shadowRadius   : 6,
    elevation      : 6,
  },
  thumbActive: {
    transform      : [{ scale: 1.3 }],
    shadowOpacity  : 1,
    shadowRadius   : 10,
    backgroundColor: '#FFFFFF',
  },
});

export default SeekBar;
