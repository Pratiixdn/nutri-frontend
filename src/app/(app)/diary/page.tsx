import type { Metadata } from "next";
import { DiaryView } from "@/components/features/food/diary-view";

export const metadata: Metadata = { title: "Food diary" };

export default function DiaryPage() {
  return <DiaryView />;
}
