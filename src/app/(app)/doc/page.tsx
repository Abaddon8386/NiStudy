import type { Metadata } from "next";
import { ReadingList } from "@/components/reading/reading-list";

export const metadata: Metadata = { title: "Đọc hiểu" };

export default function ReadingPage() {
  return <ReadingList />;
}
