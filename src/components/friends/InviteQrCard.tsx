import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, RefreshCw, Share2, Clock } from 'lucide-react';
import type { Language } from '../../types';
import { getInviteShareUrl } from '../../services/liveFriendsService';

interface InviteQrCardProps {
  groupName: string;
  inviteToken: string;
  inviteExpiresAt: string;
  lang: Language;
  isCreator?: boolean;
  onRegenerate?: () => Promise<void>;
  onToast?: (msg: string) => void;
}

export const InviteQrCard: React.FC<InviteQrCardProps> = ({
  groupName,
  inviteToken,
  inviteExpiresAt,
  lang,
  isCreator = false,
  onRegenerate,
  onToast,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const shareUrl = getInviteShareUrl(inviteToken);
  const isExpired = new Date(inviteExpiresAt).getTime() <= Date.now();

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(shareUrl, {
      width: 240,
      margin: 2,
      color: {
        dark: '#022B13',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [shareUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onToast?.(lang === 'km' ? 'បានចម្លងតំណអញ្ជើញ!' : 'Invitation link copied!');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast?.(shareUrl);
    }
  };

  const handleNativeShare = async () => {
    const shareData = {
      title: `${groupName} — តោះដើរលេង Live Friends`,
      text:
        lang === 'km'
          ? `ចូលរួមក្រុមធ្វើដំណើរ «${groupName}» ដើម្បីចែករំលែកទីតាំង GPS ផ្ទាល់លើតោះដើរលេង!`
          : `Join my travel group "${groupName}" for live GPS tracking on TosDerLeng!`,
      url: shareUrl,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopy();
  };

  const handleRegenerate = async () => {
    if (!onRegenerate) return;
    setRegenerating(true);
    try {
      await onRegenerate();
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0]">
      <div className="flex flex-col items-center text-center">
        {qrDataUrl ? (
          <div className="rounded-2xl bg-white p-3 shadow-sm ring-2 ring-[#054722]/15">
            <img
              src={qrDataUrl}
              alt="Group Invitation QR Code"
              className="h-48 w-48 sm:h-52 sm:w-52"
            />
          </div>
        ) : (
          <div className="flex h-48 w-48 items-center justify-center rounded-2xl bg-[#FAF9F5] text-xs text-[#6C8073]">
            {lang === 'km' ? 'កំពុងបង្កើត QR...' : 'Generating QR...'}
          </div>
        )}

        <div
          className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
            isExpired ? 'bg-rose-100 text-rose-800' : 'bg-[#E5F3EA] text-[#054722]'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          {isExpired
            ? lang === 'km'
              ? 'តំណអញ្ជើញផុតកំណត់ហើយ'
              : 'Invitation expired'
            : `${lang === 'km' ? 'ផុតកំណត់៖' : 'Expires:'} ${new Date(
                inviteExpiresAt
              ).toLocaleString()}`}
        </div>
      </div>

      {/* Shareable Link Box */}
      <div className="mt-4 rounded-2xl bg-[#FAF9F5] p-3 ring-1 ring-[#E6E0D0]">
        <div className="text-[10px] font-bold uppercase tracking-wide text-[#6C8073]">
          {lang === 'km' ? 'តំណអញ្ជើញមិត្តភក្តិ' : 'Invitation Link'}
        </div>
        <div className="mt-1 break-all font-mono text-[11px] text-[#111E16]">{shareUrl}</div>
      </div>

      {/* Action Buttons */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleNativeShare}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#054722] px-3 text-xs font-bold text-white transition hover:bg-[#0A5E2E]"
        >
          <Share2 className="h-4 w-4 text-[#F5C400]" />
          <span>{lang === 'km' ? 'ចែករំលែកតំណ' : 'Share Link'}</span>
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#FAF9F5] px-3 text-xs font-bold text-[#054722] ring-1 ring-[#E6E0D0] transition hover:bg-[#E5F3EA]"
        >
          {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
          <span>
            {copied
              ? lang === 'km'
                ? 'បានចម្លង'
                : 'Copied'
              : lang === 'km'
              ? 'ចម្លងតំណ'
              : 'Copy Link'}
          </span>
        </button>
      </div>

      {isCreator && onRegenerate && (
        <button
          type="button"
          disabled={regenerating}
          onClick={handleRegenerate}
          className="mt-2.5 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-bold text-[#6C8073] transition hover:bg-[#FAF9F5] hover:text-[#054722] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? 'animate-spin' : ''}`} />
          <span>
            {lang === 'km' ? 'បង្កើតតំណ និង QR ថ្មី (២៤ ម៉ោង)' : 'Reset Invite Link & QR (24h)'}
          </span>
        </button>
      )}
    </div>
  );
};
