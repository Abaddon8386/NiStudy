import type { Metadata } from "next";
import { ReadingList } from "@/components/reading/reading-list";

export const metadata: Metadata = { title: "Nghe hội thoại" };

export default function ListeningPage() {
  return <ReadingList kind="listening" />;
}
