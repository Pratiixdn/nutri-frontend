import type { Metadata } from "next";
import { LegalPage } from "@/components/features/landing/legal-page";
import { brand } from "@/config/brand";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy">
      <p>Describe what data you collect (account details, body measurements, food logs, photos you upload), why, how long you keep it, and who processes it.</p>
      <p>Explain that food photos are sent to an AI provider for recognition, and how users can delete their data and account from Settings.</p>
      <p>
        Questions: <a className="text-primary underline" href={`mailto:${brand.contactEmail}`}>{brand.contactEmail}</a>
      </p>
    </LegalPage>
  );
}
