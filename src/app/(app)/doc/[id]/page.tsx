import type { Metadata } from "next";
import { ReadingDetail } from "@/components/reading/reading-detail";

export const metadata: Metadata = { title: "Bài đọc" };

function decode(id: string): string {
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
}

export default async function ReadingPassagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ReadingDetail id={decode(id)} />;
}
