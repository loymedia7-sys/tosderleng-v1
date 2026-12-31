import { useCallback, useEffect, useRef, useState } from 'react';
import { haversineDistanceKm } from '../lib/geo';
import {
  clearLiveLocation,
  flushQueuedLiveLocation,
  markLocationDisconnected,
  publishLiveLocation,
  updateMemberSharingFlag,
} from '../services/liveFriendsService';
import type { LiveMemberLocation, TravelGroup, VehicleType } from '../types/liveFriends';

const MOVING_INTERVAL_MS = 6_000; // 6s when moving
const STATIONARY_INTERVAL_MS = 25_000; // 25s heartbeat when stationary
const MOVING_DISTANCE_KM = 0.015; // 15 meters

export interface LiveSharingState {
  isSharing: boolean;
  gpsError: string | null;
  lastSentAt: number | null;
  isStationary: boolean;
  accuracyMeters: number | null;
}

/**
 * Opt-in, battery-efficient foreground GPS sharing hook.
 * - NEVER publishes unless user explicitly enables sharing.
 * - Updates every ~6s when moving (>=15m) and slows to ~25s when stationary.
 * - Queues updates locally if offline and flushes automatically on reconnect.
 * - Marks member disconnected on tab close / pagehide.
 */
export function useLiveGroupSharing(params: {
  group: TravelGroup | null;
  uid: string | null;
  displayName: string;
  photoURL: string;
  vehicle: VehicleType;
}) {
  const { group, uid, displayName, photoURL, vehicle } = params;

  const [isSharing, setIsSharing] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [lastSentAt, setLastSentAt] = useState<number | null>(null);
  const [isStationary, setIsStationary] = useState(false);
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const lastSentPosRef = useRef<{ lat: number; lng: number; at: number } | null>(null);
  const latestMetaRef = useRef({ group, uid, displayName, photoURL, vehicle });
  latestMetaRef.current = { group, uid, displayName, photoURL, vehicle };

  const stopWatchOnly = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const stopSharing = useCallback(async () => {
    stopWatchOnly();
    setIsSharing(false);
    setGpsError(null);
    lastSentPosRef.current = null;
    const { group: g, uid: u } = latestMetaRef.current;
    if (g && u) {
      await clearLiveLocation(g.id, u);
      if (g.status === 'active' && g.members[u]) {
        await updateMemberSharingFlag(g, u, false).catch(() => {});
      }
    }
  }, [stopWatchOnly]);

  const startSharing = useCallback(async () => {
    const { group: g, uid: u } = latestMetaRef.current;
    if (!g || !u || g.status !== 'active') return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError('GEOLOCATION_UNSUPPORTED');
      return;
    }

    setGpsError(null);
    setIsSharing(true);
    await updateMemberSharingFlag(g, u, true).catch(() => {});

    stopWatchOnly();

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const meta = latestMetaRef.current;
        if (!meta.group || !meta.uid || meta.group.status !== 'active') return;

        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const acc = Math.round(pos.coords.accuracy);
        const now = Date.now();

        setAccuracyMeters(acc);
        setGpsError(null);

        const prev = lastSentPosRef.current;
        let movedEnough = true;
        if (prev) {
          const distKm = haversineDistanceKm(
            { latitude: prev.lat, longitude: prev.lng },
            { latitude: lat, longitude: lng }
          );
          movedEnough = distKm >= MOVING_DISTANCE_KM;
          const elapsed = now - prev.at;
          const requiredInterval = movedEnough ? MOVING_INTERVAL_MS : STATIONARY_INTERVAL_MS;
          if (elapsed < requiredInterval) {
            return;
          }
        }

        setIsStationary(!movedEnough);
        lastSentPosRef.current = { lat, lng, at: now };

        const payload: LiveMemberLocation = {
          uid: meta.uid,
          groupId: meta.group.id,
          displayName: meta.displayName || 'Explorer',
          photoURL: meta.photoURL || '',
          vehicle: meta.vehicle,
          latitude: lat,
          longitude: lng,
          accuracy: acc,
          speedKmh:
            pos.coords.speed != null && pos.coords.speed >= 0
              ? Math.round(pos.coords.speed * 3.6)
              : null,
          heading:
            pos.coords.heading != null && !Number.isNaN(pos.coords.heading)
              ? Math.round(pos.coords.heading)
              : null,
          isLive: true,
          isOnline: true,
          updatedAt: now,
        };

        try {
          await publishLiveLocation(payload);
          setLastSentAt(now);
        } catch (err) {
          console.warn('publishLiveLocation failed:', err);
        }
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError('PERMISSION_DENIED');
          stopSharing();
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGpsError('POSITION_UNAVAILABLE');
        } else if (err.code === err.TIMEOUT) {
          setGpsError('TIMEOUT');
        } else {
          setGpsError('GPS_ERROR');
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 4000,
        timeout: 15000,
      }
    );
  }, [stopSharing, stopWatchOnly]);

  // Immediately push updated vehicle icon if user changes vehicle while sharing
  useEffect(() => {
    if (!isSharing || !lastSentPosRef.current || !group || !uid || group.status !== 'active') return;
    const prev = lastSentPosRef.current;
    publishLiveLocation({
      uid,
      groupId: group.id,
      displayName: displayName || 'Explorer',
      photoURL: photoURL || '',
      vehicle,
      latitude: prev.lat,
      longitude: prev.lng,
      accuracy: accuracyMeters,
      isLive: true,
      isOnline: true,
      updatedAt: Date.now(),
    }).catch(() => {});
  }, [vehicle, isSharing, group, uid, displayName, photoURL, accuracyMeters]);

  // Stop sharing automatically if group ends or user is removed
  useEffect(() => {
    if (!isSharing) return;
    if (!group || group.status !== 'active' || (uid && !group.memberIds.includes(uid))) {
      stopWatchOnly();
      setIsSharing(false);
    }
  }, [group, uid, isSharing, stopWatchOnly]);

  // Flush queued offline GPS updates when internet returns
  useEffect(() => {
    if (!isSharing || !group) return;
    const handleOnline = () => {
      flushQueuedLiveLocation(group.id).catch(() => {});
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [isSharing, group]);

  // Mark disconnected if user closes the tab / navigates away
  useEffect(() => {
    if (!isSharing || !group || !uid) return;
    const handleUnload = () => {
      markLocationDisconnected(group.id, uid);
    };
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, [isSharing, group, uid]);

  // Cleanup GPS watch on unmount
  useEffect(() => {
    return () => {
      stopWatchOnly();
    };
  }, [stopWatchOnly]);

  return {
    isSharing,
    gpsError,
    lastSentAt,
    isStationary,
    accuracyMeters,
    startSharing,
    stopSharing,
  };
}
