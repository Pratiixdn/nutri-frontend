import type { Metadata } from "next";
import { LegalPage } from "@/components/features/landing/legal-page";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of service">
      <p>State eligibility (18+), acceptable use, account responsibilities, and limits of liability.</p>
      <p>State clearly that the service provides estimates for general information, is not medical advice, and does not replace a doctor or dietitian.</p>
    </LegalPage>
  );
}
