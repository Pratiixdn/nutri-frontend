import type { Metadata } from "next";
import { AssistantView } from "@/components/features/assistant/assistant-view";

export const metadata: Metadata = { title: "AI assistant" };

export default function AssistantPage() {
  return <AssistantView />;
}
