import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Crosshair, MapPin, Shield, Trash2 } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { AppShell } from '../../components/layout/AppShell';
import { formatDistance, haversineDistanceKm } from '../../lib/geo';
import {
  removeGroupMember,
  subscribeGroupLiveLocations,
  subscribeTravelGroup,
} from '../../services/liveFriendsService';
import {
  formatRelativeTime,
  getVehicleLabel,
  isLocationCurrentlyLive,
  VEHICLE_META,
  type LiveMemberLocation,
  type TravelGroup,
} from '../../types/liveFriends';

export const GroupMemberDetailPage: React.FC = () => {
  const { groupId, uid } = useParams<{ groupId: string; uid: string }>();
  const { lang, firebaseUser, showToast } = useApp();
  const navigate = useNavigate();

  const [group, setGroup] = useState<TravelGroup | null>(null);
  const [locations, setLocations] = useState<Record<string, LiveMemberLocation>>({});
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
    const unsubLocs = subscribeGroupLiveLocations(groupId, setLocations);
    return () => {
      unsubGroup();
      unsubLocs();
    };
  }, [groupId, firebaseUser]);

  const member = group && uid ? group.members[uid] : undefined;
  const loc = uid ? locations[uid] : undefined;
  const myLoc = firebaseUser ? locations[firebaseUser.uid] : undefined;
  const isCreator = Boolean(group && firebaseUser && group.creatorId === firebaseUser.uid);
  const canRemove = Boolean(isCreator && member && member.uid !== group?.creatorId);

  if (loading) {
    return (
      <AppShell>
        <div className="mx-auto max-w-md px-4 py-12 text-center text-xs text-[#6C8073]">
          {lang === 'km' ? 'កំពុងផ្ទុក...' : 'Loading...'}
        </div>
      </AppShell>
    );
  }

  if (!group || !member) {
    return (
      <AppShell>
        <div className="mx-auto max-w-md px-4 py-12 text-center">
          <p className="text-sm font-bold text-[#111E16]">
            {lang === 'km' ? 'រកមិនឃើញសមាជិកនេះទេ' : 'Member not found'}
          </p>
          <Link
            to={groupId ? `/friends/${groupId}` : '/friends'}
            className="mt-4 inline-flex min-h-[42px] items-center rounded-xl bg-[#054722] px-4 text-xs font-bold text-white"
          >
            {lang === 'km' ? 'ត្រឡប់ក្រោយ' : 'Go Back'}
          </Link>
        </div>
      </AppShell>
    );
  }

  const isLive = isLocationCurrentlyLive(loc);
  const distKm =
    myLoc && loc && member.uid !== firebaseUser?.uid
      ? haversineDistanceKm(
          { latitude: myLoc.latitude, longitude: myLoc.longitude },
          { latitude: loc.latitude, longitude: loc.longitude }
        )
      : null;

  const handleRemove = async () => {
    if (!canRemove) return;
    await removeGroupMember(group, member.uid);
    showToast(
      lang === 'km'
        ? `បានដក ${member.displayName} ចេញពីក្រុម`
        : `Removed ${member.displayName} from the group`
    );
    navigate(`/friends/${group.id}/settings`, { replace: true });
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-md space-y-4 px-4 py-6">
        <Link
          to={`/friends/${group.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#054722] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{lang === 'km' ? 'ត្រឡប់ទៅផែនទីក្រុម' : 'Back to Live Map'}</span>
        </Link>

        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#E6E0D0]">
          <div className="flex flex-col items-center text-center">
            {member.photoURL ? (
              <img
                src={member.photoURL}
                alt={member.displayName}
                className="h-20 w-20 rounded-full object-cover ring-4"
                style={{ borderColor: member.color }}
              />
            ) : (
              <div
                className="flex h-20 w-20 items-center justify-center rounded-full text-2xl font-extrabold text-white"
                style={{ backgroundColor: member.color }}
              >
                {member.displayName.slice(0, 1).toUpperCase()}
              </div>
            )}

            <h1 className="mt-3 text-xl font-extrabold text-[#111E16]">{member.displayName}</h1>
            <div className="mt-1 flex items-center gap-2">
              {member.role === 'creator' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF6D6] px-2.5 py-0.5 text-[10px] font-extrabold text-[#054722]">
                  <Shield className="h-3 w-3" />
                  {lang === 'km' ? 'អ្នកបង្កើតក្រុម' : 'Creator'}
                </span>
              )}
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                  isLive
                    ? 'bg-emerald-100 text-emerald-900'
                    : loc
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-gray-100 text-gray-700'
                }`}
              >
                {isLive
                  ? 'LIVE'
                  : loc
                  ? lang === 'km'
                    ? 'អហ្វឡាញ / ទីតាំងចុងក្រោយ'
                    : 'Offline / Last known'
                  : lang === 'km'
                  ? 'មិនទាន់ចែករំលែក'
                  : 'Not sharing'}
              </span>
            </div>
          </div>

          <div className="mt-5 space-y-2.5 rounded-2xl bg-[#FAF9F5] p-4 text-xs ring-1 ring-[#E6E0D0]">
            <div className="flex justify-between">
              <span className="text-[#6C8073]">{lang === 'km' ? 'មធ្យោបាយ' : 'Vehicle'}</span>
              <span className="font-bold text-[#111E16]">
                {VEHICLE_META[loc?.vehicle || member.vehicle]?.emoji}{' '}
                {getVehicleLabel(loc?.vehicle || member.vehicle, lang)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6C8073]">
                {lang === 'km' ? 'ធ្វើបច្ចុប្បន្នភាពចុងក្រោយ' : 'Last Updated'}
              </span>
              <span className="font-bold text-[#111E16]">
                {loc ? formatRelativeTime(loc.updatedAt, lang) : '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6C8073]">
                {lang === 'km' ? 'ចម្ងាយពីអ្នក' : 'Distance from you'}
              </span>
              <span className="font-bold text-[#054722]">
                {distKm != null ? formatDistance(distKm, lang) : '—'}
              </span>
            </div>
            {loc && (
              <>
                <div className="flex justify-between">
                  <span className="text-[#6C8073]">
                    {lang === 'km' ? 'កូអរដោណេ GPS' : 'GPS Coordinates'}
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[#111E16]">
                    {loc.latitude.toFixed(5)}, {loc.longitude.toFixed(5)}
                  </span>
                </div>
                {loc.speedKmh != null && (
                  <div className="flex justify-between">
                    <span className="text-[#6C8073]">{lang === 'km' ? 'ល្បឿន' : 'Speed'}</span>
                    <span className="font-bold text-[#111E16]">{loc.speedKmh} km/h</span>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="mt-4 space-y-2">
            {loc && (
              <Link
                to={`/friends/${group.id}?follow=${member.uid}`}
                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#054722] text-xs font-bold text-white"
              >
                <Crosshair className="h-4 w-4 text-[#F5C400]" />
                <span>{lang === 'km' ? 'តាមដានលើផែនទី' : 'Follow on Live Map'}</span>
              </Link>
            )}

            {canRemove && (
              <button
                type="button"
                onClick={handleRemove}
                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-rose-50 text-xs font-bold text-rose-700 ring-1 ring-rose-200"
              >
                <Trash2 className="h-4 w-4" />
                <span>{lang === 'km' ? 'ដកសមាជិកចេញពីក្រុម' : 'Remove Member from Group'}</span>
              </button>
            )}

            {!loc && (
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#6C8073]">
                <MapPin className="h-3.5 w-3.5" />
                <span>
                  {lang === 'km'
                    ? 'សមាជិកនេះមិនទាន់បានបើកការចែករំលែកទីតាំងទេ។'
                    : 'This member has not enabled location sharing yet.'}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
};
