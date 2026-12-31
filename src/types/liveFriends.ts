import type { Language } from './index';

export type VehicleType = 'car' | 'motorcycle' | 'bicycle' | 'walking';

export const MAX_GROUP_MEMBERS = 4;

/** 4 distinct high-contrast marker colors for up to 4 friends */
export const FRIEND_MARKER_COLORS = [
  '#054722', // TosDerLeng Emerald
  '#2563EB', // Royal Blue
  '#D97706', // Amber Gold
  '#DC2626', // Crimson Red
] as const;

export const VEHICLE_META: Record<
  VehicleType,
  { emoji: string; labelKm: string; labelEn: string }
> = {
  car: { emoji: '🚗', labelKm: 'រថយន្ត', labelEn: 'Car' },
  motorcycle: { emoji: '🏍️', labelKm: 'ម៉ូតូ', labelEn: 'Motorcycle' },
  bicycle: { emoji: '🚲', labelKm: 'កង់', labelEn: 'Bicycle' },
  walking: { emoji: '🚶', labelKm: 'ដើរ', labelEn: 'Walking' },
};

export function getVehicleLabel(vehicle: VehicleType, lang: Language): string {
  const m = VEHICLE_META[vehicle] || VEHICLE_META.motorcycle;
  return lang === 'km' ? m.labelKm : m.labelEn;
}

export interface TravelGroupMember {
  uid: string;
  displayName: string;
  photoURL: string;
  vehicle: VehicleType;
  color: string;
  role: 'creator' | 'member';
  sharingEnabled: boolean;
  joinedAt: string;
}

export interface GroupDestination {
  destinationId?: string;
  nameKm: string;
  nameEn: string;
  latitude: number;
  longitude: number;
  address?: string;
}

export interface TravelGroup {
  id: string;
  name: string;
  creatorId: string;
  creatorName: string;
  status: 'active' | 'ended';
  maxMembers: number;
  memberIds: string[];
  members: Record<string, TravelGroupMember>;
  inviteToken: string;
  inviteExpiresAt: string;
  requireApproval: boolean;
  destination: GroupDestination | null;
  createdAt: string;
  updatedAt: string;
  endedAt?: string | null;
}

export interface GroupInvite {
  token: string;
  groupId: string;
  groupName: string;
  creatorId: string;
  creatorName: string;
  memberCount: number;
  maxMembers: number;
  status: 'active' | 'ended';
  expiresAt: string;
  createdAt: string;
}

export interface GroupJoinRequest {
  uid: string;
  groupId: string;
  displayName: string;
  photoURL: string;
  vehicle: VehicleType;
  inviteToken: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface LiveMemberLocation {
  uid: string;
  groupId: string;
  displayName: string;
  photoURL: string;
  vehicle: VehicleType;
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  speedKmh?: number | null;
  heading?: number | null;
  isLive: boolean;
  isOnline: boolean;
  updatedAt: number;
}

/** A location is considered stale (not live) if no heartbeat/update arrived within 45 seconds */
export const LIVE_STALE_THRESHOLD_MS = 45_000;

export function isLocationCurrentlyLive(loc: LiveMemberLocation | undefined, now = Date.now()): boolean {
  if (!loc) return false;
  if (!loc.isLive || !loc.isOnline) return false;
  return now - loc.updatedAt <= LIVE_STALE_THRESHOLD_MS;
}

export function formatRelativeTime(timestampMs: number, lang: Language): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 12) return lang === 'km' ? 'ឥឡូវនេះ' : 'Just now';
  if (diffSec < 60) return lang === 'km' ? `${diffSec} វិនាទីមុន` : `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return lang === 'km' ? `${diffMin} នាទីមុន` : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return lang === 'km' ? `${diffHr} ម៉ោងមុន` : `${diffHr}h ago`;
}
