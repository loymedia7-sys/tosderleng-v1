import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  onDisconnect,
  onValue,
  ref as rtdbRef,
  remove as rtdbRemove,
  set as rtdbSet,
  update as rtdbUpdate,
} from 'firebase/database';
import { db, rtdb } from '../lib/firebase';
import {
  FRIEND_MARKER_COLORS,
  MAX_GROUP_MEMBERS,
  type GroupDestination,
  type GroupInvite,
  type GroupJoinRequest,
  type LiveMemberLocation,
  type TravelGroup,
  type TravelGroupMember,
  type VehicleType,
} from '../types/liveFriends';

const GROUPS_COL = 'travelGroups';
const INVITES_COL = 'groupInvites';

/** Generate a cryptographically strong URL-safe token (24 chars) */
export function generateInviteToken(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, '0'))
    .join('')
    .slice(0, 24);
}

export function getInviteShareUrl(token: string): string {
  return `${window.location.origin}/friends/join/${token}`;
}

export function isLiveRtdbEnabled(): boolean {
  return Boolean(rtdb);
}

// ============================================================================
// 1. Travel Group CRUD & Subscriptions (Firestore)
// ============================================================================

export async function createTravelGroup(params: {
  name: string;
  creator: { uid: string; displayName: string; photoURL: string };
  vehicle: VehicleType;
  inviteHours?: number;
  destination?: GroupDestination | null;
}): Promise<TravelGroup> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + (params.inviteHours ?? 24) * 3600 * 1000).toISOString();
  const createdAt = now.toISOString();
  const groupId = `grp_${Date.now().toString(36)}_${generateInviteToken().slice(0, 8)}`;
  const inviteToken = generateInviteToken();

  const creatorMember: TravelGroupMember = {
    uid: params.creator.uid,
    displayName: params.creator.displayName || 'Explorer',
    photoURL: params.creator.photoURL || '',
    vehicle: params.vehicle,
    color: FRIEND_MARKER_COLORS[0],
    role: 'creator',
    sharingEnabled: false, // Strict opt-in: never track automatically
    joinedAt: createdAt,
  };

  const group: TravelGroup = {
    id: groupId,
    name: params.name.trim().slice(0, 80),
    creatorId: params.creator.uid,
    creatorName: creatorMember.displayName,
    status: 'active',
    maxMembers: MAX_GROUP_MEMBERS,
    memberIds: [params.creator.uid],
    members: { [params.creator.uid]: creatorMember },
    inviteToken,
    inviteExpiresAt: expiresAt,
    requireApproval: true,
    destination: params.destination ?? null,
    createdAt,
    updatedAt: createdAt,
    endedAt: null,
  };

  const invite: GroupInvite = {
    token: inviteToken,
    groupId,
    groupName: group.name,
    creatorId: params.creator.uid,
    creatorName: creatorMember.displayName,
    memberCount: 1,
    maxMembers: MAX_GROUP_MEMBERS,
    status: 'active',
    expiresAt,
    createdAt,
  };

  await setDoc(doc(db, GROUPS_COL, groupId), group);
  await setDoc(doc(db, INVITES_COL, inviteToken), invite);

  // Mirror group membership to RTDB when configured
  if (rtdb) {
    try {
      await rtdbSet(rtdbRef(rtdb, `liveGroups/${groupId}/meta`), {
        creatorId: params.creator.uid,
        status: 'active',
      });
      await rtdbSet(rtdbRef(rtdb, `liveGroups/${groupId}/members/${params.creator.uid}`), true);
    } catch (err) {
      console.warn('RTDB mirror skipped on create:', err);
    }
  }

  return group;
}

export function subscribeUserTravelGroups(
  uid: string,
  callback: (groups: TravelGroup[]) => void
): () => void {
  const q = query(collection(db, GROUPS_COL), where('memberIds', 'array-contains', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as TravelGroup)
        .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      callback(list);
    },
    (err) => {
      console.warn('subscribeUserTravelGroups error:', err);
      callback([]);
    }
  );
}

export function subscribeTravelGroup(
  groupId: string,
  callback: (group: TravelGroup | null, error?: string) => void
): () => void {
  return onSnapshot(
    doc(db, GROUPS_COL, groupId),
    (snap) => {
      if (!snap.exists()) {
        callback(null);
        return;
      }
      callback(snap.data() as TravelGroup);
    },
    (err) => {
      callback(null, err.message);
    }
  );
}

// ============================================================================
// 2. Invitations & Creator Approval Workflow
// ============================================================================

export async function getInvitePreview(token: string): Promise<GroupInvite | null> {
  const snap = await getDoc(doc(db, INVITES_COL, token));
  if (!snap.exists()) return null;
  return snap.data() as GroupInvite;
}

export async function submitJoinRequest(params: {
  invite: GroupInvite;
  user: { uid: string; displayName: string; photoURL: string };
  vehicle: VehicleType;
}): Promise<GroupJoinRequest> {
  const req: GroupJoinRequest = {
    uid: params.user.uid,
    groupId: params.invite.groupId,
    displayName: params.user.displayName || 'Explorer',
    photoURL: params.user.photoURL || '',
    vehicle: params.vehicle,
    inviteToken: params.invite.token,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  await setDoc(doc(db, GROUPS_COL, params.invite.groupId, 'joinRequests', params.user.uid), req);
  return req;
}

export function subscribeOwnJoinRequest(
  groupId: string,
  uid: string,
  callback: (req: GroupJoinRequest | null) => void
): () => void {
  return onSnapshot(
    doc(db, GROUPS_COL, groupId, 'joinRequests', uid),
    (snap) => callback(snap.exists() ? (snap.data() as GroupJoinRequest) : null),
    () => callback(null)
  );
}

export function subscribeGroupJoinRequests(
  groupId: string,
  callback: (requests: GroupJoinRequest[]) => void
): () => void {
  return onSnapshot(
    collection(db, GROUPS_COL, groupId, 'joinRequests'),
    (snap) => {
      const pending = snap.docs
        .map((d) => d.data() as GroupJoinRequest)
        .filter((r) => r.status === 'pending')
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      callback(pending);
    },
    () => callback([])
  );
}

export async function approveJoinRequest(
  group: TravelGroup,
  req: GroupJoinRequest
): Promise<void> {
  if (group.status !== 'active') {
    throw new Error('GROUP_ENDED');
  }
  if (group.memberIds.includes(req.uid)) {
    throw new Error('ALREADY_MEMBER');
  }
  if (group.memberIds.length >= MAX_GROUP_MEMBERS) {
    throw new Error('GROUP_FULL');
  }

  // Pick first unused friend marker color
  const usedColors = new Set(Object.values(group.members).map((m) => m.color));
  const assignedColor =
    FRIEND_MARKER_COLORS.find((c) => !usedColors.has(c)) ||
    FRIEND_MARKER_COLORS[group.memberIds.length % FRIEND_MARKER_COLORS.length];

  const now = new Date().toISOString();
  const nextMember: TravelGroupMember = {
    uid: req.uid,
    displayName: req.displayName,
    photoURL: req.photoURL || '',
    vehicle: req.vehicle,
    color: assignedColor,
    role: 'member',
    sharingEnabled: false, // Strict opt-in after joining
    joinedAt: now,
  };

  const nextMemberIds = [...group.memberIds, req.uid];
  const nextMembers = { ...group.members, [req.uid]: nextMember };

  await updateDoc(doc(db, GROUPS_COL, group.id), {
    memberIds: nextMemberIds,
    members: nextMembers,
    updatedAt: now,
  });

  await updateDoc(doc(db, GROUPS_COL, group.id, 'joinRequests', req.uid), {
    status: 'approved',
  });

  await updateDoc(doc(db, INVITES_COL, group.inviteToken), {
    memberCount: nextMemberIds.length,
  }).catch(() => {});

  if (rtdb) {
    await rtdbSet(rtdbRef(rtdb, `liveGroups/${group.id}/members/${req.uid}`), true).catch(() => {});
  }
}

export async function rejectJoinRequest(groupId: string, uid: string): Promise<void> {
  await updateDoc(doc(db, GROUPS_COL, groupId, 'joinRequests', uid), {
    status: 'rejected',
  });
}

export async function regenerateInviteToken(
  group: TravelGroup,
  inviteHours = 24
): Promise<string> {
  const newToken = generateInviteToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + inviteHours * 3600 * 1000).toISOString();
  const nowIso = now.toISOString();

  await setDoc(doc(db, INVITES_COL, newToken), {
    token: newToken,
    groupId: group.id,
    groupName: group.name,
    creatorId: group.creatorId,
    creatorName: group.creatorName,
    memberCount: group.memberIds.length,
    maxMembers: MAX_GROUP_MEMBERS,
    status: group.status,
    expiresAt,
    createdAt: nowIso,
  } satisfies GroupInvite);

  await updateDoc(doc(db, GROUPS_COL, group.id), {
    inviteToken: newToken,
    inviteExpiresAt: expiresAt,
    updatedAt: nowIso,
  });

  if (group.inviteToken && group.inviteToken !== newToken) {
    await deleteDoc(doc(db, INVITES_COL, group.inviteToken)).catch(() => {});
  }

  return newToken;
}

// ============================================================================
// 3. Member Vehicle, Destination, Leave, Remove, and End Trip
// ============================================================================

export async function updateMemberVehicle(
  group: TravelGroup,
  uid: string,
  vehicle: VehicleType
): Promise<void> {
  const existing = group.members[uid];
  if (!existing) return;
  const nextMembers = {
    ...group.members,
    [uid]: { ...existing, vehicle },
  };
  await updateDoc(doc(db, GROUPS_COL, group.id), {
    members: nextMembers,
    updatedAt: new Date().toISOString(),
  });
}

export async function updateMemberSharingFlag(
  group: TravelGroup,
  uid: string,
  sharingEnabled: boolean
): Promise<void> {
  const existing = group.members[uid];
  if (!existing) return;
  const nextMembers = {
    ...group.members,
    [uid]: { ...existing, sharingEnabled },
  };
  await updateDoc(doc(db, GROUPS_COL, group.id), {
    members: nextMembers,
    updatedAt: new Date().toISOString(),
  });
  if (!sharingEnabled) {
    await clearLiveLocation(group.id, uid);
  }
}

export async function setGroupDestination(
  groupId: string,
  destination: GroupDestination | null
): Promise<void> {
  await updateDoc(doc(db, GROUPS_COL, groupId), {
    destination,
    updatedAt: new Date().toISOString(),
  });
}

export async function removeGroupMember(group: TravelGroup, targetUid: string): Promise<void> {
  if (targetUid === group.creatorId) return;
  const nextMemberIds = group.memberIds.filter((id) => id !== targetUid);
  const nextMembers = { ...group.members };
  delete nextMembers[targetUid];

  await clearLiveLocation(group.id, targetUid);

  await updateDoc(doc(db, GROUPS_COL, group.id), {
    memberIds: nextMemberIds,
    members: nextMembers,
    updatedAt: new Date().toISOString(),
  });

  await updateDoc(doc(db, INVITES_COL, group.inviteToken), {
    memberCount: nextMemberIds.length,
  }).catch(() => {});

  if (rtdb) {
    await rtdbRemove(rtdbRef(rtdb, `liveGroups/${group.id}/members/${targetUid}`)).catch(() => {});
  }
}

export async function leaveTravelGroup(group: TravelGroup, uid: string): Promise<void> {
  if (uid === group.creatorId) {
    throw new Error('CREATOR_MUST_END_TRIP');
  }
  await clearLiveLocation(group.id, uid);

  const nextMemberIds = group.memberIds.filter((id) => id !== uid);
  const nextMembers = { ...group.members };
  delete nextMembers[uid];

  await updateDoc(doc(db, GROUPS_COL, group.id), {
    memberIds: nextMemberIds,
    members: nextMembers,
    updatedAt: new Date().toISOString(),
  });

  if (rtdb) {
    await rtdbRemove(rtdbRef(rtdb, `liveGroups/${group.id}/members/${uid}`)).catch(() => {});
  }
}

/**
 * Creator ends the trip:
 * 1. Automatically deletes ALL temporary live location records (Firestore + RTDB).
 * 2. Marks the group & invite token as 'ended' to prevent any further access.
 */
export async function endTravelGroup(group: TravelGroup): Promise<void> {
  const now = new Date().toISOString();

  // 1. Delete all temporary live location docs in Firestore
  try {
    const locSnap = await getDocs(collection(db, GROUPS_COL, group.id, 'liveLocations'));
    if (!locSnap.empty) {
      const batch = writeBatch(db);
      locSnap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  } catch (err) {
    console.warn('Error wiping Firestore liveLocations:', err);
  }

  // 2. Delete all temporary live locations in RTDB and mark ended
  if (rtdb) {
    try {
      await rtdbRemove(rtdbRef(rtdb, `liveGroups/${group.id}/locations`));
      await rtdbUpdate(rtdbRef(rtdb, `liveGroups/${group.id}/meta`), { status: 'ended' });
    } catch (err) {
      console.warn('Error wiping RTDB live locations:', err);
    }
  }

  // 3. Mark group & invite ended
  await updateDoc(doc(db, GROUPS_COL, group.id), {
    status: 'ended',
    endedAt: now,
    updatedAt: now,
  });

  await updateDoc(doc(db, INVITES_COL, group.inviteToken), {
    status: 'ended',
  }).catch(() => {});
}

// ============================================================================
// 4. Real-Time Live GPS Synchronization (RTDB when configured, Firestore fallback)
// ============================================================================

const PENDING_LOC_PREFIX = 'tdl_pending_live_loc_';

export async function publishLiveLocation(payload: LiveMemberLocation): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    // Queue latest location locally for sync on reconnect
    try {
      window.localStorage.setItem(
        `${PENDING_LOC_PREFIX}${payload.groupId}`,
        JSON.stringify(payload)
      );
    } catch {
      // ignore storage quota errors
    }
    return;
  }

  if (rtdb) {
    const locRef = rtdbRef(rtdb, `liveGroups/${payload.groupId}/locations/${payload.uid}`);
    await onDisconnect(locRef).update({
      isOnline: false,
      isLive: false,
    });
    await rtdbSet(locRef, payload);
  } else {
    await setDoc(doc(db, GROUPS_COL, payload.groupId, 'liveLocations', payload.uid), payload);
  }

  try {
    window.localStorage.removeItem(`${PENDING_LOC_PREFIX}${payload.groupId}`);
  } catch {
    // ignore
  }
}

export async function flushQueuedLiveLocation(groupId: string): Promise<void> {
  try {
    const raw = window.localStorage.getItem(`${PENDING_LOC_PREFIX}${groupId}`);
    if (!raw) return;
    const queued = JSON.parse(raw) as LiveMemberLocation;
    await publishLiveLocation({
      ...queued,
      updatedAt: Date.now(),
    });
  } catch {
    // ignore
  }
}

export async function markLocationDisconnected(groupId: string, uid: string): Promise<void> {
  try {
    if (rtdb) {
      await rtdbUpdate(rtdbRef(rtdb, `liveGroups/${groupId}/locations/${uid}`), {
        isOnline: false,
        isLive: false,
      });
    } else {
      await updateDoc(doc(db, GROUPS_COL, groupId, 'liveLocations', uid), {
        isOnline: false,
        isLive: false,
      });
    }
  } catch {
    // ignore if doc doesn't exist yet
  }
}

export async function clearLiveLocation(groupId: string, uid: string): Promise<void> {
  try {
    window.localStorage.removeItem(`${PENDING_LOC_PREFIX}${groupId}`);
  } catch {
    // ignore
  }
  try {
    if (rtdb) {
      await rtdbRemove(rtdbRef(rtdb, `liveGroups/${groupId}/locations/${uid}`));
    } else {
      await deleteDoc(doc(db, GROUPS_COL, groupId, 'liveLocations', uid));
    }
  } catch {
    // ignore if already removed
  }
}

export function subscribeGroupLiveLocations(
  groupId: string,
  callback: (locations: Record<string, LiveMemberLocation>) => void
): () => void {
  if (rtdb) {
    const locRef = rtdbRef(rtdb, `liveGroups/${groupId}/locations`);
    return onValue(
      locRef,
      (snap) => {
        const val = (snap.val() as Record<string, LiveMemberLocation> | null) || {};
        callback(val);
      },
      () => callback({})
    );
  }

  return onSnapshot(
    collection(db, GROUPS_COL, groupId, 'liveLocations'),
    (snap) => {
      const map: Record<string, LiveMemberLocation> = {};
      snap.docs.forEach((d) => {
        const data = d.data() as LiveMemberLocation;
        map[data.uid] = data;
      });
      callback(map);
    },
    () => callback({})
  );
}
