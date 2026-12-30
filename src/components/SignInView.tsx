import { useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface SignInViewProps {
  onSignIn: () => Promise<void>;
  error: string;
}

export function SignInView({ onSignIn, error }: SignInViewProps) {
  const [signingIn, setSigningIn] = useState(false);

  const handleClick = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] flex flex-col lg:flex-row">
      {/* Editorial cover photo */}
      <div className="relative lg:w-1/2 min-h-[280px] sm:min-h-[340px] lg:min-h-screen overflow-hidden bg-[#EAE5DC]">
        <img
          src="/src/assets/images/journal_signin_cover_1798604241834.jpg"
          alt="Cream linen baby keepsake journal resting beside a soft pastel blue muslin cloth and eucalyptus sprig"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover absolute inset-0"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#2C2A26]/70 via-[#2C2A26]/20 to-transparent lg:bg-gradient-to-t lg:from-[#2C2A26]/65 lg:via-[#2C2A26]/10 lg:to-transparent" />
        <div className="relative z-10 h-full flex flex-col justify-between p-6 sm:p-10 lg:p-12">
          <div className="inline-flex items-center gap-3 text-white">
            <BrandLogo className="w-10 h-10" />
            <span className="font-serif text-lg tracking-tight">Little Chapters</span>
          </div>
          <div className="max-w-md pt-24 lg:pt-0">
            <p className="font-serif text-2xl sm:text-3xl lg:text-4xl text-white leading-tight mb-3">
              Every small first, kept safe in one quiet place.
            </p>
            <p className="text-sm text-white/85 leading-relaxed">
              A private family journal for milestones, photographs, health records, vaccinations, reminders, and growth measurements.
            </p>
          </div>
        </div>
      </div>

      {/* Sign in panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12 lg:p-16">
        <div className="w-full max-w-md">
          <p className="text-xs font-medium text-[#5C7A67] mb-3">
            Private family keepsake
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#2C2A26] leading-tight mb-4">
            Welcome to Little Chapters
          </h1>
          <p className="text-[15px] text-[#5C5850] leading-relaxed mb-8">
            Sign in with your Google account to open your private child development journal. Every record, photograph, and medical document is visible only to you.
          </p>

          <button
            type="button"
            onClick={handleClick}
            disabled={signingIn}
            className="w-full min-h-[48px] px-6 py-3 rounded-2xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] disabled:opacity-65 transition-colors flex items-center justify-center gap-3 shadow-sm cursor-pointer"
          >
            {signingIn ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Signing in...
              </>
            ) : (
              <>
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                Continue with Google
              </>
            )}
          </button>

          {error && (
            <div className="mt-4 p-3.5 rounded-xl bg-[#FAF0F0] border border-[#E8CECE] text-sm text-[#A85454]">
              {error}
            </div>
          )}

          <div className="mt-10 pt-6 border-t border-[#EAE5DC] space-y-3 text-xs text-[#7A756C]">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#5C7A67] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Records and attachments are isolated to your verified Google account with database-level privacy rules.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
