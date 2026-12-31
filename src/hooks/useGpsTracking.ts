import { useCallback, useEffect, useRef, useState } from 'react';
import type { GeoCoordinates } from '../types';

export interface GpsPositionState {
  coords: GeoCoordinates | null;
  accuracyMeters: number | null;
  speedKmh: number | null;
  headingDeg: number | null;
  timestamp: number | null;
  tracking: boolean;
  error: string | null;
}

/**
 * Continuous GPS tracking hook using `navigator.geolocation.watchPosition`.
 * Uses device GPS hardware and works completely without an internet connection.
 */
export function useGpsTracking(autoStart = true) {
  const watchIdRef = useRef<number | null>(null);
  const [state, setState] = useState<GpsPositionState>({
    coords: null,
    accuracyMeters: null,
    speedKmh: null,
    headingDeg: null,
    timestamp: null,
    tracking: false,
    error: null,
  });

  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setState((prev) => ({ ...prev, tracking: false }));
  }, []);

  const startTracking = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setState((prev) => ({
        ...prev,
        tracking: false,
        error: 'GEOLOCATION_UNSUPPORTED',
      }));
      return;
    }

    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }

    setState((prev) => ({ ...prev, tracking: true, error: null }));

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setState({
          coords: {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          },
          accuracyMeters: Math.round(pos.coords.accuracy),
          speedKmh:
            pos.coords.speed != null && pos.coords.speed >= 0
              ? Math.round(pos.coords.speed * 3.6)
              : null,
          headingDeg: pos.coords.heading != null && !Number.isNaN(pos.coords.heading) ? pos.coords.heading : null,
          timestamp: pos.timestamp,
          tracking: true,
          error: null,
        });
      },
      (err) => {
        let code = 'GPS_ERROR';
        if (err.code === err.PERMISSION_DENIED) code = 'PERMISSION_DENIED';
        else if (err.code === err.POSITION_UNAVAILABLE) code = 'POSITION_UNAVAILABLE';
        else if (err.code === err.TIMEOUT) code = 'TIMEOUT';
        setState((prev) => ({ ...prev, error: code }));
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 15000,
      }
    );
  }, []);

  useEffect(() => {
    if (autoStart) {
      startTracking();
    }
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [autoStart, startTracking]);

  return {
    ...state,
    startTracking,
    stopTracking,
  };
}
