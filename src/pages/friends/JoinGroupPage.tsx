import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock, Users } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { AppShell } from '../../components/layout/AppShell';
import { GoogleSignInButton } from '../../components/ui/GoogleSignInButton';
import { VehicleSelector } from '../../components/friends/VehicleSelector';
import {
  getInvitePreview,
  submitJoinRequest,
  subscribeOwnJoinRequest,
} from '../../services/liveFriendsService';
import type { GroupInvite, GroupJoinRequest, VehicleType } from '../../types/liveFriends';

export const JoinGroupPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const { lang, firebaseUser, profile, showToast } = useApp();
  const navigate = useNavigate();

  const [invite, setInvite] = useState<GroupInvite | null>(null);
  const [loading, setLoading] = useState(true);
  const [vehicle, setVehicle] = useState<VehicleType>('motorcycle');
  const [myRequest, setMyRequest] = useState<GroupJoinRequest | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!firebaseUser || !token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    getInvitePreview(token)
      .then((inv) => {
        setInvite(inv);
        setLoading(false);
      })
      .catch(() => {
        setInvite(null);
        setLoading(false);
      });
  }, [firebaseUser, token]);

  // Listen for creator approval in real time
  useEffect(() => {
    if (!firebaseUser || !invite) return;
    const unsub = subscribeOwnJoinRequest(invite.groupId, firebaseUser.uid, (req) => {
      setMyRequest(req);
      if (req?.status === 'approved') {
        showToast(lang === 'km' ? 'សំណើត្រូវបានអនុម័ត! កំពុងបើកផែនទី...' : 'Approved! Opening live map...');
        navigate(`/friends/${invite.groupId}`, { replace: true });
      }
    });
    return unsub;
  }, [firebaseUser, invite, lang, navigate, showToast]);

  const isExpired = invite ? new Date(invite.expiresAt).getTime() <= Date.now() : false;
  const isFull = invite ? invite.memberCount >= invite.maxMembers : false;
  const isEnded = invite ? invite.status !== 'active' : false;
  const isCreator = Boolean(firebaseUser && invite && invite.creatorId === firebaseUser.uid);

  const handleRequestJoin = async () => {
    if (!firebaseUser || !invite) return;
    setSubmitting(true);
    try {
      const req = await submitJoinRequest({
        invite,
        user: {
          uid: firebaseUser.uid,
          displayName: profile?.displayName || firebaseUser.displayName || 'Explorer',
          photoURL: profile?.photoURL || firebaseUser.photoURL || '',
        },
        vehicle,
      });
      setMyRequest(req);
      showToast(
        lang === 'km'
          ? 'បានផ្ញើសំណើចូលរួម! កំពុងរង់ចាំអ្នកបង្កើតក្រុមអនុម័ត។'
          : 'Join request sent! Waiting for group creator approval.'
      );
    } catch (err) {
      console.error(err);
      showToast(
        lang === 'km'
          ? 'មិនអាចស្នើសុំចូលរួមបានទេ (អ្នកអាចជាសមាជិករួចហើយ ឬក្រុមពេញ)'
          : 'Unable to submit join request (group may be full or you are already a member)'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-md px-4 py-8">
        {!firebaseUser ? (
          <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-[#E6E0D0]">
            <Users className="mx-auto h-11 w-11 text-[#054722]" />
            <h1 className="mt-3 text-xl font-extrabold text-[#111E16]">
              {lang === 'km' ? 'ចូលគណនីដើម្បីចូលរួមក្រុម' : 'Sign in to join this travel group'}
            </h1>
            <p className="mt-1.5 text-xs text-[#6C8073]">
              {lang === 'km'
                ? 'សូមចូលគណនី Google ជាមុនសិន ដើម្បីផ្ទៀងផ្ទាត់អត្តសញ្ញាណ និងស្នើសុំចូលរួមក្រុម។'
                : 'Authentication is required before viewing and requesting to join a Live Friends group.'}
            </p>
            <div className="mt-5">
              <GoogleSignInButton />
            </div>
          </div>
        ) : loading ? (
          <div className="rounded-3xl bg-white p-8 text-center text-xs text-[#6C8073] ring-1 ring-[#E6E0D0]">
            {lang === 'km' ? 'កំពុងផ្ទៀងផ្ទាត់តំណអញ្ជើញ...' : 'Verifying invitation token...'}
          </div>
        ) : !invite ? (
          <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-[#E6E0D0]">
            <AlertTriangle className="mx-auto h-10 w-10 text-rose-600" />
            <h1 className="mt-3 text-lg font-extrabold text-[#111E16]">
              {lang === 'km' ? 'តំណអញ្ជើញមិនត្រឹមត្រូវទេ' : 'Invalid Invitation'}
            </h1>
            <p className="mt-1 text-xs text-[#6C8073]">
              {lang === 'km'
                ? 'តំណអញ្ជើញនេះមិនមានទេ ឬត្រូវបានបង្កើតថ្មីដោយអ្នកបង្កើតក្រុម។'
                : 'This invitation token does not exist or has been reset.'}
            </p>
            <Link
              to="/friends"
              className="mt-5 inline-flex min-h-[42px] items-center rounded-xl bg-[#054722] px-5 text-xs font-bold text-white"
            >
              {lang === 'km' ? 'ត្រឡប់ទៅ Live Friends' : 'Back to Live Friends'}
            </Link>
          </div>
        ) : (
          <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#E6E0D0]">
            <div className="text-center">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E5F3EA] px-3 py-1 text-[11px] font-bold text-[#054722]">
                <Users className="h-3.5 w-3.5" />
                {invite.memberCount} / {invite.maxMembers}{' '}
                {lang === 'km' ? 'សមាជិក' : 'members'}
              </span>
              <h1 className="mt-3 text-xl font-extrabold text-[#111E16]">{invite.groupName}</h1>
              <p className="mt-1 text-xs text-[#6C8073]">
                {lang === 'km' ? 'បង្កើតដោយ៖' : 'Created by:'}{' '}
                <strong className="text-[#111E16]">{invite.creatorName}</strong>
              </p>
            </div>

            {isCreator ? (
              <div className="mt-5 text-center">
                <p className="text-xs text-[#054722] font-bold">
                  {lang === 'km' ? 'អ្នកគឺជាអ្នកបង្កើតក្រុមនេះ។' : 'You are the creator of this group.'}
                </p>
                <Link
                  to={`/friends/${invite.groupId}`}
                  className="mt-3 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#054722] text-xs font-bold text-white"
                >
                  {lang === 'km' ? 'បើកផែនទីក្រុម' : 'Open Live Group Map'}
                </Link>
              </div>
            ) : isEnded ? (
              <div className="mt-5 rounded-2xl bg-rose-50 p-4 text-center text-xs font-bold text-rose-800 ring-1 ring-rose-200">
                {lang === 'km' ? 'ដំណើររបស់ក្រុមនេះបានបញ្ចប់ហើយ។' : 'This travel group has already ended.'}
              </div>
            ) : isExpired ? (
              <div className="mt-5 rounded-2xl bg-amber-50 p-4 text-center text-xs font-bold text-amber-900 ring-1 ring-amber-200">
                <Clock className="mx-auto mb-1 h-5 w-5" />
                {lang === 'km'
                  ? 'តំណអញ្ជើញនេះបានផុតកំណត់ហើយ។ សូមសុំតំណថ្មីពីអ្នកបង្កើតក្រុម។'
                  : 'This invitation link has expired. Ask the group creator for a new link.'}
              </div>
            ) : isFull ? (
              <div className="mt-5 rounded-2xl bg-amber-50 p-4 text-center text-xs font-bold text-amber-900 ring-1 ring-amber-200">
                {lang === 'km'
                  ? `ក្រុមនេះពេញហើយ (អតិបរមា ${invite.maxMembers} នាក់)។`
                  : `This group is full (maximum ${invite.maxMembers} participants).`}
              </div>
            ) : myRequest?.status === 'pending' ? (
              <div className="mt-5 rounded-2xl bg-[#F2F9F4] p-4 text-center ring-1 ring-[#054722]/20">
                <CheckCircle2 className="mx-auto h-8 w-8 text-[#054722]" />
                <div className="mt-2 text-sm font-extrabold text-[#111E16]">
                  {lang === 'km' ? 'កំពុងរង់ចាំការអនុម័ត' : 'Waiting for Creator Approval'}
                </div>
                <p className="mt-1 text-xs text-[#6C8073]">
                  {lang === 'km'
                    ? 'ទំព័រនេះនឹងបើកផែនទីក្រុមដោយស្វ័យប្រវត្តិភ្លាមៗពេលអ្នកបង្កើតក្រុមអនុម័ត។'
                    : 'This page will automatically open the Live Group Map once the creator approves you.'}
                </p>
              </div>
            ) : myRequest?.status === 'rejected' ? (
              <div className="mt-5 rounded-2xl bg-rose-50 p-4 text-center text-xs font-bold text-rose-800 ring-1 ring-rose-200">
                {lang === 'km'
                  ? 'សំណើចូលរួមរបស់អ្នកត្រូវបានបដិសេធដោយអ្នកបង្កើតក្រុម។'
                  : 'Your request to join was declined by the group creator.'}
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <div>
                  <label className="mb-2 block text-xs font-extrabold text-[#111E16]">
                    {lang === 'km' ? 'ជ្រើសរើសមធ្យោបាយធ្វើដំណើររបស់អ្នក' : 'Choose your transportation'}
                  </label>
                  <VehicleSelector value={vehicle} onChange={setVehicle} lang={lang} />
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleRequestJoin}
                  className="flex min-h-[46px] w-full items-center justify-center rounded-2xl bg-[#054722] text-sm font-extrabold text-white shadow-sm transition hover:bg-[#0A5E2E] disabled:opacity-50"
                >
                  {submitting
                    ? lang === 'km'
                      ? 'កំពុងផ្ញើសំណើ...'
                      : 'Sending request...'
                    : lang === 'km'
                    ? 'ស្នើសុំចូលរួមក្រុម'
                    : 'Request to Join Group'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
};
