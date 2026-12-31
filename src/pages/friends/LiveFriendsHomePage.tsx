import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  Info,
  Link2,
  MapPin,
  Plus,
  QrCode,
  Radio,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { AppShell } from '../../components/layout/AppShell';
import { GoogleSignInButton } from '../../components/ui/GoogleSignInButton';
import { subscribeUserTravelGroups } from '../../services/liveFriendsService';
import { MAX_GROUP_MEMBERS, type TravelGroup } from '../../types/liveFriends';

export const LiveFriendsHomePage: React.FC = () => {
  const { lang, firebaseUser, showToast } = useApp();
  const navigate = useNavigate();

  const [groups, setGroups] = useState<TravelGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [joinCodeInput, setJoinCodeInput] = useState('');

  useEffect(() => {
    document.title =
      lang === 'km'
        ? 'ដើរលេងជាមួយមិត្តភក្តិ — តោះដើរលេង'
        : 'Live Friends — TosDerLeng';
  }, [lang]);

  useEffect(() => {
    if (!firebaseUser) {
      setGroups([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = subscribeUserTravelGroups(firebaseUser.uid, (list) => {
      setGroups(list);
      setLoading(false);
    });
    return unsub;
  }, [firebaseUser]);

  const activeGroups = groups.filter((g) => g.status === 'active');
  const endedGroups = groups.filter((g) => g.status === 'ended');

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = joinCodeInput.trim();
    if (!raw) return;
    // Extract token if user pasted full URL
    const match = raw.match(/\/friends\/join\/([a-zA-Z0-9_-]+)/);
    const token = match ? match[1] : raw;
    if (token.length < 8) {
      showToast(
        lang === 'km' ? 'តំណ ឬលេខកូដអញ្ជើញមិនត្រឹមត្រូវទេ' : 'Invalid invitation link or token'
      );
      return;
    }
    navigate(`/friends/join/${token}`);
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-4 py-5 lg:px-6 lg:py-8">
        {/* Hero */}
        <section className="rounded-3xl bg-gradient-to-br from-[#054722] to-[#022B13] p-5 text-white shadow-md sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold text-[#F5C400]">
                <Radio className="h-3.5 w-3.5" />
                {lang === 'km'
                  ? `GPS ផ្ទាល់ • អតិបរមា ${MAX_GROUP_MEMBERS} នាក់`
                  : `Live GPS • Max ${MAX_GROUP_MEMBERS} Friends`}
              </span>
              <h1 className="mt-2.5 text-2xl font-extrabold leading-snug tracking-normal sm:text-3xl">
                {lang === 'km' ? 'ដើរលេងជាមួយមិត្តភក្តិ' : 'Live Friends Travel Tracking'}
              </h1>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#E5F3EA]/85 sm:text-sm">
                {lang === 'km'
                  ? 'បង្កើតក្រុមធ្វើដំណើរ អញ្ជើញមិត្តភក្តិតាមតំណ ឬ QR Code និងមើលទីតាំង GPS ផ្ទាល់របស់គ្នាទៅវិញទៅមកលើផែនទីតែមួយ។'
                  : 'Create a travel group, invite friends via link or QR code, and see everyone’s live GPS position and destination on one shared map.'}
              </p>
            </div>

            {firebaseUser && (
              <Link
                to="/friends/create"
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#F5C400] px-4 text-xs font-extrabold text-[#022B13] shadow-sm transition hover:bg-[#E5B300]"
              >
                <Plus className="h-4 w-4" />
                <span>{lang === 'km' ? 'បង្កើតក្រុមធ្វើដំណើរ' : 'Create Travel Group'}</span>
              </Link>
            )}
          </div>
        </section>

        {/* Sign-in gate */}
        {!firebaseUser ? (
          <div className="mx-auto mt-6 max-w-md rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-[#E6E0D0]">
            <Users className="mx-auto h-11 w-11 text-[#054722]" />
            <h2 className="mt-3 text-lg font-extrabold text-[#111E16]">
              {lang === 'km'
                ? 'ចូលគណនីដើម្បីប្រើ Live Friends'
                : 'Sign in to use Live Friends'}
            </h2>
            <p className="mt-1.5 text-xs text-[#6C8073]">
              {lang === 'km'
                ? 'តម្រូវឱ្យចូលគណនី Google ដើម្បីការពារឯកជនភាព និងអនុញ្ញាតតែសមាជិកក្រុមមើលទីតាំងផ្ទាល់។'
                : 'Google Sign-In is required to protect privacy and ensure only approved group members can see live locations.'}
            </p>
            <div className="mt-5">
              <GoogleSignInButton />
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {/* Join via Link or Token */}
            <form
              onSubmit={handleJoinByCode}
              className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0] sm:p-5"
            >
              <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#111E16]">
                <Link2 className="h-4 w-4 text-[#054722]" />
                <span>
                  {lang === 'km'
                    ? 'ចូលរួមក្រុមតាមតំណ ឬលេខកូដអញ្ជើញ'
                    : 'Join an existing group by link or token'}
                </span>
              </label>
              <div className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value)}
                  placeholder={
                    lang === 'km'
                      ? 'បិទភ្ជាប់តំណអញ្ជើញ ឬលេខកូដ...'
                      : 'Paste invite link or token...'
                  }
                  className="h-11 min-w-0 flex-1 rounded-xl bg-[#FAF9F5] px-3.5 text-xs ring-1 ring-[#E6E0D0] focus:outline-none focus:ring-2 focus:ring-[#054722]"
                />
                <button
                  type="submit"
                  className="min-h-[44px] shrink-0 rounded-xl bg-[#054722] px-4 text-xs font-bold text-white transition hover:bg-[#0A5E2E]"
                >
                  {lang === 'km' ? 'ចូលរួម' : 'Join'}
                </button>
              </div>
            </form>

            {/* Active Travel Groups */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-extrabold text-[#111E16]">
                  {lang === 'km' ? 'ក្រុមធ្វើដំណើរកំពុងសកម្ម' : 'Active Travel Groups'} (
                  {activeGroups.length})
                </h2>
              </div>

              {loading ? (
                <div className="rounded-2xl bg-white p-6 text-center text-xs text-[#6C8073] ring-1 ring-[#E6E0D0]">
                  {lang === 'km' ? 'កំពុងផ្ទុក...' : 'Loading groups...'}
                </div>
              ) : activeGroups.length === 0 ? (
                <div className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-[#E6E0D0]">
                  <Users className="mx-auto h-10 w-10 text-[#6C8073]" />
                  <p className="mt-2 text-sm font-bold text-[#111E16]">
                    {lang === 'km'
                      ? 'អ្នកមិនទាន់មានក្រុមធ្វើដំណើរសកម្មទេ'
                      : 'No active travel groups yet'}
                  </p>
                  <p className="mt-1 text-xs text-[#6C8073]">
                    {lang === 'km'
                      ? 'បង្កើតក្រុមថ្មី ឬស្កេន QR Code ពីមិត្តភក្តិដើម្បីចាប់ផ្តើម។'
                      : 'Create a new group or scan a friend’s QR code to start.'}
                  </p>
                  <Link
                    to="/friends/create"
                    className="mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#054722] px-4 text-xs font-bold text-white"
                  >
                    <Plus className="h-4 w-4 text-[#F5C400]" />
                    {lang === 'km' ? 'បង្កើតក្រុមថ្មី' : 'Create Group'}
                  </Link>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {activeGroups.map((g) => (
                    <div
                      key={g.id}
                      className="flex flex-col justify-between rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0]"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-extrabold text-[#111E16]">{g.name}</h3>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-900">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                            {g.memberIds.length}/{g.maxMembers}
                          </span>
                        </div>
                        {g.destination && (
                          <div className="mt-1.5 flex items-center gap-1 text-xs text-[#054722] font-semibold">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C5930B]" />
                            <span className="truncate">
                              {lang === 'km' ? g.destination.nameKm : g.destination.nameEn}
                            </span>
                          </div>
                        )}
                        <div className="mt-2.5 flex items-center -space-x-2">
                          {g.memberIds.map((uid) => {
                            const m = g.members[uid];
                            if (!m) return null;
                            return m.photoURL ? (
                              <img
                                key={uid}
                                src={m.photoURL}
                                alt={m.displayName}
                                className="h-7 w-7 rounded-full border-2 border-white object-cover"
                              />
                            ) : (
                              <div
                                key={uid}
                                className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-[10px] font-bold text-white"
                                style={{ backgroundColor: m.color }}
                              >
                                {m.displayName.slice(0, 1).toUpperCase()}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="mt-4 flex gap-2">
                        <Link
                          to={`/friends/${g.id}`}
                          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-xl bg-[#054722] px-3 text-xs font-bold text-white"
                        >
                          <span>{lang === 'km' ? 'បើកផែនទីផ្ទាល់' : 'Open Live Map'}</span>
                          <ChevronRight className="h-4 w-4" />
                        </Link>
                        <Link
                          to={`/friends/${g.id}/invite`}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-[#FAF9F5] px-3 text-xs font-bold text-[#054722] ring-1 ring-[#E6E0D0]"
                          title={lang === 'km' ? 'អញ្ជើញមិត្តភក្តិ' : 'Invite Friends'}
                        >
                          <QrCode className="h-4 w-4" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Privacy & Foreground GPS Notice */}
            <section className="rounded-2xl bg-[#F2F9F4] p-4 ring-1 ring-[#054722]/15">
              <div className="flex items-start gap-2.5 text-xs text-[#054722]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-1">
                  <div className="font-extrabold">
                    {lang === 'km' ? 'ឯកជនភាព និងការប្រើប្រាស់ GPS' : 'Privacy & GPS Notice'}
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#43564A]">
                    {lang === 'km'
                      ? 'ការចែករំលែកទីតាំងត្រូវតែអនុញ្ញាតដោយផ្ទាល់ពីសមាជិកម្នាក់ៗ ហើយអាចឈប់ចែករំលែកបានគ្រប់ពេល។ ទិន្នន័យទីតាំងផ្ទាល់ទាំងអស់នឹងត្រូវលុបដោយស្វ័យប្រវត្តិពេលបញ្ចប់ដំណើរ។'
                      : 'Location sharing is strictly opt-in and can be stopped anytime. All temporary live location data is automatically deleted when the trip ends.'}
                  </p>
                  <p className="flex items-start gap-1 text-[11px] text-[#6C8073]">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      {lang === 'km'
                        ? 'ចំណាំ៖ កម្មវិធីវេប/PWA ធ្វើបច្ចុប្បន្នភាព GPS បានល្អបំផុតពេលបើកអេក្រង់កម្មវិធី (Foreground)។ ទូរសព្ទអាចផ្អាក GPS ពេលបិទអេក្រង់ ឬបិទកម្មវិធី។'
                        : 'Note: Web apps and PWAs track GPS reliably while open in the foreground. Mobile OSes pause GPS updates when the screen is locked or browser is closed.'}
                    </span>
                  </p>
                </div>
              </div>
            </section>

            {/* Past Ended Trips */}
            {endedGroups.length > 0 && (
              <section>
                <h2 className="mb-2.5 text-sm font-extrabold text-[#6C8073]">
                  {lang === 'km' ? 'ដំណើរដែលបានបញ្ចប់' : 'Ended Trips'} ({endedGroups.length})
                </h2>
                <div className="space-y-2">
                  {endedGroups.slice(0, 5).map((g) => (
                    <div
                      key={g.id}
                      className="flex items-center justify-between rounded-2xl bg-white/70 px-4 py-3 text-xs ring-1 ring-[#E6E0D0]"
                    >
                      <div>
                        <div className="font-bold text-[#43564A]">{g.name}</div>
                        <div className="text-[11px] text-[#6C8073]">
                          {g.endedAt ? new Date(g.endedAt).toLocaleDateString() : ''} •{' '}
                          {lang === 'km' ? 'បានបញ្ចប់' : 'Ended'}
                        </div>
                      </div>
                      <span className="rounded-full bg-[#FAF9F5] px-2.5 py-0.5 text-[10px] font-bold text-[#6C8073] ring-1 ring-[#E6E0D0]">
                        {lang === 'km' ? 'ទីតាំងត្រូវបានលុប' : 'Locations cleared'}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
};
