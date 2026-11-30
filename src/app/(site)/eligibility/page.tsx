// Server component: exports metadata (server-only) and renders the interactive
// eligibility form as a separate "use client" child.
import Link from "next/link";
import type { Metadata } from "next";
import { BUSINESS, COMPLIANCE_DISCLAIMER } from "@/lib/site-config";
import { Button } from "@/components/ui";
import { EligibilityForm } from "./EligibilityForm";

function Icon({ path, size = 20 }: { path: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

export const metadata: Metadata = {
  title: "Eligibility check | Debt Review Exit",
  description:
    "A free, no-obligation check to see whether our debt-review exit assistance may suit your circumstances.",
};

function Hero() {
  return (
    <section className="relative overflow-hidden bg-primary text-white">
      <div className="absolute inset-0 opacity-20 pointer-events-none" aria-hidden="true">
        <div className="absolute -top-32 -right-32 w-[520px] h-[520px] rounded-full bg-royal blur-3xl" />
        <div className="absolute bottom-0 left-1/4 w-[380px] h-[380px] rounded-full bg-teal blur-3xl" />
      </div>
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 lg:pt-20 pb-16 lg:pb-20">
        <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
          <div>
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-6">
              <span className="w-2 h-2 rounded-full bg-teal" /> No obligation · 3 quick steps
            </span>
            <h1 className="text-4xl sm:text-5xl font-heading font-bold leading-[1.1] tracking-tight mb-5">
              Find out where you <span className="text-teal">stand.</span>
            </h1>
            <p className="text-lg leading-relaxed text-white/70 mb-8 max-w-xl">
              Answer a few simple questions and get an honest, indicative response about whether our
              debt-review exit assistance may suit your circumstances.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/eligibility"
                className="inline-flex items-center justify-center gap-2 bg-royal text-white font-semibold px-7 py-3.5 rounded-lg hover:bg-primary transition-all shadow-lg shadow-royal-500/25"
              >
                <Icon path="M15 5v14l-7-4-7 4-7-4" />
                Start the check
              </Link>
              <Link
                href="/how-it-works"
                className="inline-flex items-center justify-center gap-2 bg-white/10 border border-white/20 text-white font-semibold px-7 py-3.5 rounded-lg hover:bg-white/20 transition-colors"
              >
                How it works
              </Link>
            </div>
            <p className="mt-5 text-xs text-white/50">No account needed. 6 questions, under a minute.</p>
          </div>
        </div>
      </div>
    </section>
   );
 }


export default function EligibilityPage() {
  return (
    <>
      <Hero />
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <EligibilityForm />
      </section>
      <section className="bg-primary text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
          <div className="max-w-3xl">
            <h2 className="text-2xl font-heading font-bold text-white mb-3">
              Get plain-English next steps
            </h2>
            <p className="text-white/70 mb-6">
              When your indicative result comes back, we can walk you through what it means and what to
              do next — free, and with no obligation.
            </p>
            <form className="flex flex-col sm:flex-row gap-3">
              <label htmlFor="contact-email" className="sr-only">
                Email address
              </label>
              <input
                id="contact-email"
                type="email"
                placeholder="Your email address"
                className="flex-1 bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-white/40"
              />
              <Button type="submit" className="bg-white text-primary hover:bg-white/90 transition-all shadow-md">
                Get next steps
              </Button>
            </form>
          </div>
        </div>
      </section>
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="bg-primary-50 border border-divider rounded-lg p-5 text-xs text-text-secondary leading-relaxed">
          <strong className="text-primary">Important notice.</strong> {COMPLIANCE_DISCLAIMER}{" "}
          Questions? Email {BUSINESS.email}.
        </div>
      </section>
    </>
  );
}
