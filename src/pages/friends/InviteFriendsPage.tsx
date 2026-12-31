import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Map as MapIcon, UserCheck, Users, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { AppShell } from '../../components/layout/AppShell';
import { InviteQrCard } from '../../components/friends/InviteQrCard';
import {
  approveJoinRequest,
  regenerateInviteToken,
  rejectJoinRequest,
  subscribeGroupJoinRequests,
  subscribeTravelGroup,
} from '../../services/liveFriendsService';
import {
  VEHICLE_META,
  type GroupJoinRequest,
  type TravelGroup,
} from '../../types/liveFriends';

export const InviteFriendsPage: React.FC = () => {
  const { groupId } = useParams<{ groupId: string }>();
  const { lang, firebaseUser, showToast } = useApp();

  const [group, setGroup] = useState<TravelGroup | null>(null);
  const [requests, setRequests] = useState<GroupJoinRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!groupId || !firebaseUser) {
      setLoading(false);
      return;
    }
    const unsubGroup = subscribeTravelGroup(groupId, (g) => {
      setGroup(g);
      setLoading(false);
    });
    return unsubGroup;
  }, [groupId, firebaseUser]);

  const isCreator = Boolean(group && firebaseUser && group.creatorId === firebaseUser.uid);

  useEffect(() => {
    if (!groupId || !isCreator) return;
    return subscribeGroupJoinRequests(groupId, setRequests);
  }, [groupId, isCreator]);

  if (loading) {
    return (
      <AppShell>
        <div className="mx-auto max-w-xl px-4 py-12 text-center text-xs text-[#6C8073]">
          {lang === 'km' ? 'កំពុងផ្ទុក...' : 'Loading...'}
        </div>
      </AppShell>
    );
  }

  if (!group) {
    return (
      <AppShell>
        <div className="mx-auto max-w-xl px-4 py-12 text-center">
          <p className="text-sm font-bold text-[#111E16]">
            {lang === 'km' ? 'រកមិនឃើញក្រុម ឬអ្នកមិនមានសិទ្ធិចូលមើលទេ' : 'Group not found or access denied'}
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

  const handleApprove = async (req: GroupJoinRequest) => {
    try {
      await approveJoinRequest(group, req);
      showToast(
        lang === 'km'
          ? `បានអនុម័ត ${req.displayName} ចូលក្រុម!`
          : `${req.displayName} joined the group!`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      showToast(
        msg === 'GROUP_FULL'
          ? lang === 'km'
            ? 'ក្រុមពេញហើយ (អតិបរមា ៤ នាក់)'
            : 'Group is full (max 4 members)'
          : lang === 'km'
          ? 'មិនអាចអនុម័តបានទេ'
          : 'Could not approve request'
      );
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-xl space-y-5 px-4 py-6 lg:px-6">
        <div className="flex items-center justify-between gap-2">
          <Link
            to={`/friends/${group.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#054722] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{lang === 'km' ? 'ទៅកាន់ផែនទីក្រុម' : 'Open Live Map'}</span>
          </Link>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#E5F3EA] px-3 py-1 text-xs font-extrabold text-[#054722]">
            <Users className="h-3.5 w-3.5" />
            {group.memberIds.length} / {group.maxMembers}
          </span>
        </div>

        <div>
          <h1 className="text-2xl font-extrabold text-[#111E16]">
            {lang === 'km' ? 'អញ្ជើញមិត្តភក្តិ' : 'Invite Friends'}
          </h1>
          <p className="mt-1 text-xs text-[#6C8073]">
            {group.name} •{' '}
            {lang === 'km'
              ? 'ចែករំលែកតំណ ឬឱ្យមិត្តភក្តិស្កេន QR Code នេះ'
              : 'Share the link or let friends scan this QR code'}
          </p>
        </div>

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

        {/* Pending Approval Requests (Creator Only) */}
        {isCreator && (
          <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0]">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-[#054722]" />
              <h2 className="text-sm font-extrabold text-[#111E16]">
                {lang === 'km' ? 'សំណើសុំចូលរួមក្រុម' : 'Pending Join Requests'} ({requests.length})
              </h2>
            </div>

            {requests.length === 0 ? (
              <p className="mt-2 text-xs text-[#6C8073]">
                {lang === 'km'
                  ? 'មិនទាន់មានសំណើថ្មីទេ។ ពេលមិត្តភក្តិស្កេន QR ឬបើកតំណ សំណើនឹងបង្ហាញនៅទីនេះ។'
                  : 'No pending requests yet. When a friend opens the link or scans the QR code, approve them here.'}
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {requests.map((req) => (
                  <div
                    key={req.uid}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-[#FAF9F5] p-3 ring-1 ring-[#E6E0D0]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {req.photoURL ? (
                        <img
                          src={req.photoURL}
                          alt={req.displayName}
                          className="h-9 w-9 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#054722] text-xs font-bold text-white">
                          {req.displayName.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-xs font-extrabold text-[#111E16]">
                          {req.displayName}
                        </div>
                        <div className="text-[11px] text-[#6C8073]">
                          {VEHICLE_META[req.vehicle]?.emoji}{' '}
                          {lang === 'km'
                            ? VEHICLE_META[req.vehicle]?.labelKm
                            : VEHICLE_META[req.vehicle]?.labelEn}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleApprove(req)}
                        className="flex h-9 items-center gap-1 rounded-xl bg-[#054722] px-3 text-xs font-bold text-white"
                      >
                        <Check className="h-3.5 w-3.5 text-[#F5C400]" />
                        {lang === 'km' ? 'អនុម័ត' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        onClick={() => rejectJoinRequest(group.id, req.uid)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-700"
                        aria-label="Reject"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <Link
          to={`/friends/${group.id}`}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F5C400] text-sm font-extrabold text-[#022B13] shadow-sm transition hover:bg-[#E5B300]"
        >
          <MapIcon className="h-4 w-4" />
          <span>{lang === 'km' ? 'បើកផែនទីក្រុមផ្ទាល់' : 'Go to Live Group Map'}</span>
        </Link>
      </div>
    </AppShell>
  );
};
