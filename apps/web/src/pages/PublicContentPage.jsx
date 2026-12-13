import React from 'react';
import Navbar from '../components/landing/Navbar.jsx';
import Footer from '../components/landing/Footer.jsx';
import { useRouter } from '../router/Router.jsx';

export default function PublicContentPage({ pageType }) {
  const { navigate } = useRouter();

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-stone-900 flex flex-col font-sans">
      <Navbar
        isAppView={false}
        onToggleView={() => navigate('/today')}
        onOpenApp={() => navigate('/login')}
      />

      <main className="flex-1 max-w-4xl mx-auto px-4 sm:px-8 py-14 space-y-10">
        {pageType === 'features' && (
          <div className="space-y-8">
            <div>
              <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
                Product Tour
              </div>
              <h1 className="text-4xl sm:text-5xl font-extrabold text-stone-900 tracking-tight">
                Features Built Around Injuries
              </h1>
              <p className="text-stone-600 text-base sm:text-lg mt-2">
                Fitness Hub is engineered from the ground up to prevent pain and support clinical
                recovery.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-3">
                <span className="badge-block">Safety Rules Engine</span>
                <h3 className="text-xl font-bold text-stone-900">Deterministic Rule Evaluation</h3>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Every exercise in the library is tagged with body regions and mechanical stress
                  vectors. When you log an injury, risky movements are automatically classified into
                  BLOCK, MODIFY, WARN, ALLOW, or REVIEW_REQUIRED.
                </p>
              </div>

              <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-3">
                <span className="badge-modify">Phased Physio Rehab</span>
                <h3 className="text-xl font-bold text-stone-900">4-Phase State Machine</h3>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Calm → Rebuild → Load → Return. You never advance automatically. Advance only when
                  all clinical criteria are met and you explicitly confirm.
                </p>
              </div>

              <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-3">
                <span className="badge-warn">Transparent Rules</span>
                <h3 className="text-xl font-bold text-stone-900">Deterministic Explainability</h3>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Operates strictly within published, reviewed rules. Shows regressions and
                  progressions with transparent explainability chips showing exact rule reasons
                  cited.
                </p>
              </div>

              <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-3">
                <span className="badge-allow">Private Progress</span>
                <h3 className="text-xl font-bold text-stone-900">
                  Weekly Check-Ins & Mindset Mode
                </h3>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Optional weight and private photos. Mindset mode hides raw numbers to support a
                  healthy psychological relationship with fitness.
                </p>
              </div>
            </div>
          </div>
        )}

        {pageType === 'safety' && (
          <div className="space-y-8">
            <div>
              <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
                Clinical Principles
              </div>
              <h1 className="text-4xl sm:text-5xl font-extrabold text-stone-900 tracking-tight">
                Safety & Clinical Boundaries
              </h1>
              <p className="text-stone-600 text-base sm:text-lg mt-2">
                We believe software should never play doctor. Here are our non-negotiable safety
                rules.
              </p>
            </div>

            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-6 space-y-3 text-amber-950">
              <h3 className="font-bold text-base flex items-center space-x-2">
                <span>⚠</span>
                <span>Red Flag Symptom Escalation</span>
              </h3>
              <p className="text-xs sm:text-sm leading-relaxed">
                Sudden severe sharp pain, numbness, tingling in extremities, chest tightness, or
                recent acute trauma immediately pauses all plan generation and displays urgent
                clinical guidance. You must acknowledge the medical notice before continuing.
              </p>
            </div>

            <div className="space-y-4 text-xs sm:text-sm text-stone-700 leading-relaxed bg-white border border-stone-200 rounded-2xl p-6">
              <h3 className="font-bold text-base text-stone-900">
                1. Zero Software Clinical Invention
              </h3>
              <p>
                Every injury rule, rehab dose, and phase graduation criteria is written and signed
                off by a licensed physiotherapist with their registration credential and review date
                displayed.
              </p>

              <h3 className="font-bold text-base text-stone-900">2. Conservative by Default</h3>
              <p>
                When in doubt, the skip engine always chooses the safer, more conservative option.
                Unknown injury severity is treated as high severity.
              </p>

              <h3 className="font-bold text-base text-stone-900">
                3. Clinician Protocols Overrule App
              </h3>
              <p>
                If your doctor or physiotherapist provides a specific post-surgical protocol, you
                can enter it verbatim into Clinician Mode, and it completely overrides standard app
                suggestions.
              </p>
            </div>
          </div>
        )}

        {pageType === 'privacy' && (
          <div className="space-y-8">
            <div>
              <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
                Data Protection
              </div>
              <h1 className="text-4xl sm:text-5xl font-extrabold text-stone-900 tracking-tight">
                Privacy & Data Ownership
              </h1>
              <p className="text-stone-600 text-base sm:text-lg mt-2">
                Your data belongs to you. Zero advertising, zero third-party trackers, zero data
                brokering.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-2">
                <h3 className="font-bold text-stone-900 text-base">AES-256 Envelope Encryption</h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  All sensitive injury notes, pain events, and dates of birth are encrypted with
                  user-isolated data encryption keys wrapped in KMS master keys.
                </p>
              </div>

              <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-2">
                <h3 className="font-bold text-stone-900 text-base">Private Photo Storage</h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Progress photos are stored in private S3 buckets. EXIF and GPS location metadata
                  are stripped automatically. URLs expire in 10 minutes. Photos are never used for
                  training or analysis in this release.
                </p>
              </div>

              <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-2">
                <h3 className="font-bold text-stone-900 text-base">Self-Service Export</h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Download your entire profile, workout sets, and injury history as JSON and CSV in
                  under 2 minutes of effort.
                </p>
              </div>

              <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-2">
                <h3 className="font-bold text-stone-900 text-base">Crypto-Shredding Purge</h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Account deletion enters a 7-day grace window, followed by hard cryptographic
                  shredding of your encryption keys and all backups within 30 days.
                </p>
              </div>
            </div>
          </div>
        )}

        {(pageType === 'terms' || pageType === 'disclaimer') && (
          <div className="space-y-8 bg-white border border-stone-200 rounded-2xl p-8">
            <h1 className="text-3xl font-extrabold text-stone-900">Health Disclaimers & Terms</h1>
            <div className="space-y-4 text-xs sm:text-sm text-stone-700 leading-relaxed">
              <p>
                <strong>MANDATORY NON-MEDICAL DISCLAIMER:</strong> Fitness Hub provides general
                fitness information, educational movement cues, and functional tracking tools.
                Fitness Hub is <strong>not</strong> a medical organization and does not provide
                medical advice, clinical diagnosis, or medical treatment.
              </p>
              <p>
                Always consult your licensed physician or physical therapist before beginning any
                new exercise routine, especially when recovering from acute joint injuries or
                surgical procedures.
              </p>
              <p>
                If you experience sharp pain, chest pressure, dizziness, or radiating numbness at
                any point during a workout, immediately cease exercise and seek emergency medical
                care.
              </p>
            </div>
          </div>
        )}

        {pageType === 'about' && (
          <div className="space-y-8">
            <div>
              <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
                About Fitness Hub
              </div>
              <h1 className="text-4xl sm:text-5xl font-extrabold text-stone-900 tracking-tight">
                Deterministic, Injury-Aware Training
              </h1>
              <p className="text-stone-600 text-base sm:text-lg mt-2">
                Built for lifters managing or returning from injuries, with zero AI black boxes,
                zero subscriptions, and zero nutrition tracking.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-2">
                <h3 className="font-bold text-stone-900 text-base">How the Safety Engine Works</h3>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Every exercise carries verified body-region and mechanical stress tags. Your
                  active injuries and pain levels are evaluated through deterministic rule tables
                  that produce transparent BLOCK, MODIFY, WARN, REVIEW, or ALLOW outcomes with
                  stored rule versions.
                </p>
              </div>
              <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-2">
                <h3 className="font-bold text-stone-900 text-base">Contact & Security</h3>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Questions, feedback, or security disclosures:{' '}
                  <a
                    href="mailto:security@fitnesshub.app"
                    className="text-[#D95338] font-semibold underline"
                  >
                    security@fitnesshub.app
                  </a>
                  . See also{' '}
                  <a href="/.well-known/security.txt" className="underline">
                    security.txt
                  </a>
                  .
                </p>
              </div>
            </div>
          </div>
        )}

        {pageType === 'changelog' && (
          <div className="space-y-8">
            <div>
              <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
                Release History
              </div>
              <h1 className="text-4xl sm:text-5xl font-extrabold text-stone-900 tracking-tight">
                Changelog
              </h1>
            </div>

            <div className="space-y-4">
              <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-2">
                <div className="text-xs font-mono font-bold text-[#D95338]">
                  Phase 0 &amp; Phase 1 — Hardening &amp; Trust Polish
                </div>
                <ul className="list-disc pl-5 text-xs sm:text-sm text-stone-700 space-y-1">
                  <li>Production /checkup restriction, strict /readyz, and Permissions-Policy</li>
                  <li>Service worker API exclusion and RFC 9116 security.txt</li>
                  <li>Interactive accessible Body Map filter, About &amp; Changelog pages</li>
                  <li>Friendly 404/500 boundaries and PWA install/offline indicators</li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer onOpenAccountDelete={() => navigate('/settings')} />
    </div>
  );
}
