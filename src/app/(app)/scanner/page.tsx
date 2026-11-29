import type { Metadata } from "next";
import { ScannerView } from "@/components/features/scanner/scanner-view";

export const metadata: Metadata = { title: "AI food scanner" };

export default function ScannerPage() {
  return <ScannerView />;
}
