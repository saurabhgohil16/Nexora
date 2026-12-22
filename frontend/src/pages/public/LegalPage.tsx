import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

import { AuroraBackground } from "@/components/effects/AuroraBackground";
import { MagneticDotGrid } from "@/components/effects/MagneticDotGrid";
import { BrandLogo } from "@/components/ui/BrandLogo";

export function LegalPage({ kind }: { kind: "privacy" | "terms" }) {
  const isPrivacy = kind === "privacy";

  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-[#080B0A] px-4 py-12 text-slate-100">
      <AuroraBackground opacity={0.28} />
      <MagneticDotGrid />
      <div className="nexora-glass-thick relative z-10 mx-auto max-w-3xl rounded-[24px] p-8 sm:p-10">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-6">
          <BrandLogo to="/" size="md" />
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to home
          </Link>
        </div>

        <h1 className="mt-8 text-3xl font-semibold tracking-tight text-white">
          {isPrivacy ? "Privacy Policy" : "Terms of Service"}
        </h1>
        <p className="mt-2 text-xs text-slate-400">Last updated: December 2026</p>

        <div className="mt-6 space-y-5 text-sm leading-relaxed text-slate-300">
          {isPrivacy ? (
            <>
              <p>
                NEXORA collects only the information needed to operate your account
                and workspaces: your name, email address, hashed password,
                workspace memberships, and datasets you choose to upload.
              </p>
              <p>
                Your uploaded datasets are stored privately per workspace and are
                never sold or shared with advertisers. Passwords are stored using
                bcrypt hashing and password reset tokens are single-use SHA-256
                hashes.
              </p>
              <p>
                You can permanently delete your account and associated personal
                data at any time from <strong>Settings &rarr; Account</strong>.
                If you are under 18, please obtain parent or guardian permission
                before creating an account.
              </p>
            </>
          ) : (
            <>
              <p>
                By using NEXORA, you agree to upload only data you have the right
                to process, keep your account credentials confidential, and comply
                with applicable data protection laws.
              </p>
              <p>
                Accounts that attempt unauthorized access, abuse API rate limits,
                or violate tenant isolation may be suspended. NEXORA provides
                analytics tools &ldquo;as is&rdquo;; always verify critical outputs
                before production decisions.
              </p>
              <p>
                For security reports or legal inquiries, contact the platform
                administrator via your workspace support contact.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default LegalPage;
