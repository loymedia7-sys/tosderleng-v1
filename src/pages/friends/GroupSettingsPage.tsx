import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  LogOut,
  Power,
  Shield,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { AppShell } from '../../components/layout/AppShell';
import { InviteQrCard } from '../../components/friends/InviteQrCard';
import {
  approveJoinRequest,
  endTravelGroup,
  leaveTravelGroup,
  regenerateInviteToken,
  rejectJoinRequest,
  removeGroupMember,
  subscribeGroupJoinRequests,
  subscribeGroupLiveLocations,
  subscribeTravelGroup,
} from '../../services/liveFriendsService';
import {
  formatRelativeTime,
  getVehicleLabel,
  isLocationCurrentlyLive,
  VEHICLE_META,
  type GroupJoinRequest,
  type LiveMemberLocation,
  type TravelGroup,
} from '../../types/liveFriends';

export const GroupSettingsPage: React.FC = () => {
  const { groupId } = useParams<{ groupId: string }>();
  const { lang, firebaseUser, showToast } = useApp();
  const navigate = useNavigate();

  const [group, setGroup] = useState<TravelGroup | null>(null);
  const [locations, setLocations] = useState<Record<string, LiveMemberLocation>>({});
  const [requests, setRequests] = useState<GroupJoinRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(false);

  useEffect(() => {
    if (!groupId || !firebaseUser) {
      setLoading(false);
      return;
    }
    const unsubGroup = subscribeTravelGroup(groupId, (g) => {
      setGroup(g);
      setLoading(false);
    });
    const unsubLocs = subscribeGroupLiveLocations(groupId, setLocations);
    return () => {
      unsubGroup();
      unsubLocs();
    };
  }, [groupId, firebaseUser]);

  const isCreator = Boolean(group && firebaseUser && group.creatorId === firebaseUser.uid);

  useEffect(() => {
    if (!groupId || !isCreator) return;
    return subscribeGroupJoinRequests(groupId, setRequests);
  }, [groupId, isCreator]);

  if (loading) {
    return (
      <AppShell>
        <div className="mx-auto max-w-2xl px-4 py-12 text-center text-xs text-[#6C8073]">
          {lang === 'km' ? 'កំពុងផ្ទុក...' : 'Loading...'}
        </div>
      </AppShell>
    );
  }

  if (!group) {
    return (
      <AppShell>
        <div className="mx-auto max-w-2xl px-4 py-12 text-center">
          <p className="text-sm font-bold text-[#111E16]">
            {lang === 'km' ? 'រកមិនឃើញក្រុមទេ' : 'Group not found'}
          </p>
          <Link
            to="/friends"
            className="mt-4 inline-flex min-h-[42px] items-center rounded-xl bg-[#054722] px-4 text-xs font-bold text-white"
          >
            {lang === 'km' ? 'ត្រឡប់ទៅ Live Friends' : 'Back to Live Friends'}
          </Link>
        </div>
      </AppShell>
    );
  }

  const handleLeave = async () => {
    if (!firebaseUser || isCreator) return;
    const confirmed = window.confirm(
      lang === 'km'
        ? 'តើអ្នកប្រាកដថាចង់ចាកចេញពីក្រុមនេះមែនទេ? ទីតាំងរបស់អ្នកនឹងឈប់ចែករំលែកភ្លាមៗ។'
        : 'Leave this travel group? Your live location will stop sharing immediately.'
    );
    if (!confirmed) return;
    setBusyAction(true);
    try {
      await leaveTravelGroup(group, firebaseUser.uid);
      showToast(lang === 'km' ? 'អ្នកបានចាកចេញពីក្រុមហើយ' : 'You left the travel group');
      navigate('/friends', { replace: true });
    } finally {
      setBusyAction(false);
    }
  };

  const handleEndTrip = async () => {
    if (!isCreator) return;
    const confirmed = window.confirm(
      lang === 'km'
        ? 'បញ្ចប់ដំណើរសម្រាប់សមាជិកទាំងអស់មែនទេ? ទិន្នន័យទីតាំងផ្ទាល់ទាំងអស់នឹងត្រូវលុបភ្លាមៗ។'
        : 'End this trip for everyone? All temporary live location data will be deleted immediately.'
    );
    if (!confirmed) return;
    setBusyAction(true);
    try {
      await endTravelGroup(group);
      showToast(
        lang === 'km'
          ? 'បានបញ្ចប់ដំណើរ និងលុបទិន្នន័យទីតាំងផ្ទាល់ទាំងអស់!'
          : 'Trip ended & all temporary live locations deleted!'
      );
      navigate('/friends', { replace: true });
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-5 px-4 py-6 lg:px-6">
        <Link
          to={`/friends/${group.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#054722] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{lang === 'km' ? 'ត្រឡប់ទៅផែនទីក្រុម' : 'Back to Live Map'}</span>
        </Link>

        {/* Group Summary Header */}
        <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0]">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h1 className="text-xl font-extrabold text-[#111E16]">{group.name}</h1>
              <p className="mt-0.5 text-xs text-[#6C8073]">
                {lang === 'km' ? 'អ្នកបង្កើតក្រុម៖' : 'Created by:'}{' '}
                <strong className="text-[#111E16]">{group.creatorName}</strong>
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E5F3EA] px-3 py-1 text-xs font-extrabold text-[#054722]">
              <Users className="h-3.5 w-3.5" />
              {group.memberIds.length} / {group.maxMembers}
            </span>
          </div>
        </section>

        {/* Member List */}
        <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0]">
          <h2 className="text-sm font-extrabold text-[#111E16]">
            {lang === 'km' ? 'សមាជិកក្រុម' : 'Group Members'} ({group.memberIds.length}/
            {group.maxMembers})
          </h2>

          <div className="mt-3 divide-y divide-[#E6E0D0]">
            {group.memberIds.map((uid) => {
              const m = group.members[uid];
              if (!m) return null;
              const loc = locations[uid];
              const isLive = isLocationCurrentlyLive(loc);
              const isTargetCreator = uid === group.creatorId;
              return (
                <div key={uid} className="flex items-center justify-between gap-3 py-3">
                  <Link
                    to={`/friends/${group.id}/members/${uid}`}
                    className="flex min-w-0 flex-1 items-center gap-3"
                  >
                    {m.photoURL ? (
                      <img
                        src={m.photoURL}
                        alt={m.displayName}
                        className="h-10 w-10 shrink-0 rounded-full object-cover ring-2"
                        style={{ borderColor: m.color }}
                      />
                    ) : (
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white"
                        style={{ backgroundColor: m.color }}
                      >
                        {m.displayName.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-extrabold text-[#111E16]">
                          {m.displayName}
                        </span>
                        {isTargetCreator && (
                          <Shield className="h-3.5 w-3.5 shrink-0 text-[#C5930B]" />
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#6C8073]">
                        <span>
                          {VEHICLE_META[m.vehicle]?.emoji} {getVehicleLabel(m.vehicle, lang)}
                        </span>
                        <span>•</span>
                        <span
                          className={
                            isLive
                              ? 'font-bold text-emerald-700'
                              : loc
                              ? 'font-semibold text-amber-700'
                              : 'text-[#6C8073]'
                          }
                        >
                          {isLive
                            ? 'LIVE'
                            : loc
                            ? `${lang === 'km' ? 'ចុងក្រោយ' : 'Last seen'} ${formatRelativeTime(
                                loc.updatedAt,
                                lang
                              )}`
                            : lang === 'km'
                            ? 'មិនចែករំលែកទីតាំង'
                            : 'Sharing off'}
                        </span>
                      </div>
                    </div>
                  </Link>

                  {isCreator && !isTargetCreator && (
                    <button
                      type="button"
                      onClick={async () => {
                        await removeGroupMember(group, uid);
                        showToast(
                          lang === 'km'
                            ? `បានដក ${m.displayName} ចេញពីក្រុម`
                            : `Removed ${m.displayName}`
                        );
                      }}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100"
                      title={lang === 'km' ? 'ដកសមាជិក' : 'Remove member'}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Pending Join Requests (Creator Only) */}
        {isCreator && requests.length > 0 && (
          <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0]">
            <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#111E16]">
              <UserCheck className="h-4 w-4 text-[#054722]" />
              <span>
                {lang === 'km' ? 'សំណើរង់ចាំការអនុម័ត' : 'Pending Approval'} ({requests.length})
              </span>
            </div>
            <div className="mt-3 space-y-2">
              {requests.map((req) => (
                <div
                  key={req.uid}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-[#FAF9F5] p-3 ring-1 ring-[#E6E0D0]"
                >
                  <div className="truncate text-xs font-extrabold text-[#111E16]">
                    {VEHICLE_META[req.vehicle]?.emoji} {req.displayName}
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        approveJoinRequest(group, req).catch(() =>
                          showToast(lang === 'km' ? 'ក្រុមពេញហើយ' : 'Group is full')
                        )
                      }
                      className="flex h-8 items-center gap-1 rounded-lg bg-[#054722] px-2.5 text-[11px] font-bold text-white"
                    >
                      <Check className="h-3.5 w-3.5 text-[#F5C400]" />
                      {lang === 'km' ? 'អនុម័ត' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      onClick={() => rejectJoinRequest(group.id, req.uid)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Invitation QR & Link */}
        {group.status === 'active' && (
          <InviteQrCard
            groupName={group.name}
            inviteToken={group.inviteToken}
            inviteExpiresAt={group.inviteExpiresAt}
            lang={lang}
            isCreator={isCreator}
            onRegenerate={async () => {
              await regenerateInviteToken(group);
              showToast(lang === 'km' ? 'បានបង្កើតតំណ និង QR ថ្មី!' : 'New invite link & QR generated!');
            }}
            onToast={showToast}
          />
        )}

        {/* Danger Zone: Leave Group (Members) / End Trip (Creator Only) */}
        <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-rose-200">
          {isCreator ? (
            <button
              type="button"
              disabled={busyAction}
              onClick={handleEndTrip}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 text-xs font-extrabold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50"
            >
              <Power className="h-4 w-4" />
              <span>
                {lang === 'km'
                  ? 'បញ្ចប់ដំណើរ និងលុបទិន្នន័យទីតាំងទាំងអស់'
                  : 'End Trip & Delete All Live Locations'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={busyAction}
              onClick={handleLeave}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-rose-50 text-xs font-extrabold text-rose-700 ring-1 ring-rose-200 transition hover:bg-rose-100 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
              <span>{lang === 'km' ? 'ចាកចេញពីក្រុម' : 'Leave Group'}</span>
            </button>
          )}
        </section>
      </div>
    </AppShell>
  );
};
