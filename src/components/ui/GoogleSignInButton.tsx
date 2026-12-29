import React from 'react';
import { ExternalLink, LogIn } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { getStandaloneAuthUrl, isEmbeddedIframe } from '../../lib/firebase';
import { t } from '../../lib/i18n';

interface GoogleSignInButtonProps {
  className?: string;
  label?: string;
  onSuccess?: () => void;
}

export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({
  className = '',
  label,
  onSuccess,
}) => {
  const { lang, signIn, authPromptError } = useApp();
  const embedded = isEmbeddedIframe();
  const standaloneUrl = getStandaloneAuthUrl();

  const handleClick = async () => {
    const user = await signIn();
    if (user && onSuccess) onSuccess();
  };

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#054722] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#0A5E2E] active:scale-[0.99] ${className}`}
      >
        <LogIn className="h-4.5 w-4.5 text-[#F5C400]" />
        <span>{label || t('signInGoogle', lang)}</span>
      </button>

      {(embedded || authPromptError) && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"
        >
          <p className="font-medium">
            {lang === 'km'
              ? 'ប្រសិនបើផ្ទាំងចូលគណនី Google ត្រូវបានរារាំង សូមបើកទំព័រនេះក្នុងកម្មវិធីរុករកផ្ទាល់៖'
              : 'If the Google Sign-In popup is blocked inside an embedded preview, open this page directly in your browser:'}
          </p>
          <a
            href={standaloneUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#054722] px-3 py-1.5 font-semibold text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open in Browser to Sign In</span>
          </a>
        </div>
      )}
    </div>
  );
};
