import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowLeft, Loader2, ShieldAlert } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { GoogleSignInButton } from '../../components/ui/GoogleSignInButton';

export const AdminLoginPage: React.FC = () => {
  const { firebaseUser, profile, authLoading, isAdmin, signOut } = useApp();

  if (authLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#022B13] px-4 text-white">
        <Loader2 className="h-9 w-9 animate-spin text-[#F5C400]" />
        <p className="mt-3 text-sm font-semibold text-[#E5F3EA]">
          Verifying administrator permissions...
        </p>
      </div>
    );
  }

  if (firebaseUser && isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#022B13] px-4 py-12">
      <div className="w-full max-w-md rounded-3xl bg-white p-7 text-center shadow-2xl">
        <img
          src="/app-icon-192.png"
          alt="TosDerLeng Admin"
          className="mx-auto h-16 w-16 rounded-2xl shadow-md"
        />
        <h1 className="mt-4 text-2xl font-extrabold text-[#054722]">TosDerLeng Admin</h1>
        <p className="mt-1 text-xs text-[#6C8073]">
          Authorized administrators only. Roles are verified securely by Firebase Auth & Firestore Security Rules.
        </p>

        {firebaseUser && !isAdmin ? (
          <div className="mt-5 space-y-3 rounded-2xl bg-rose-50 p-4 text-xs text-rose-900 ring-1 ring-rose-200">
            <ShieldAlert className="mx-auto h-8 w-8 text-rose-600" />
            <p className="font-bold">Access Restricted</p>
            <p>
              Signed in as <strong>{profile?.email || firebaseUser.email}</strong> (
              {profile?.role || 'visitor'} role). Ask an administrator to grant admin permissions in
              User Management.
            </p>
            <button
              type="button"
              onClick={signOut}
              className="min-h-[42px] w-full rounded-xl bg-rose-600 font-bold text-white"
            >
              Sign out and switch account
            </button>
          </div>
        ) : (
          <div className="mt-6">
            <GoogleSignInButton label="Sign in with Admin Google Account" />
          </div>
        )}

        <Link
          to="/"
          className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#054722] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Public Website
        </Link>
      </div>
    </div>
  );
};
