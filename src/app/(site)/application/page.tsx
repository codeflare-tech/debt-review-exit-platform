import type { Metadata } from "next";
import { ApplicationForm } from "./ApplicationForm";

export const metadata: Metadata = {
  title: "Start your application — Debt Review Exit",
  description:
    "Complete your debt review application in a few simple steps. Secure, guided, and built to be easy to complete.",
};

export default function ApplicationPage() {
  return (
    <main id="main-content" className="flex-1">
      <ApplicationForm />
    </main>
  );
}
