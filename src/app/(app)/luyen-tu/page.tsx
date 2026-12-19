import type { Metadata } from "next";
import { GamesHome } from "@/components/games/games-home";

export const metadata: Metadata = { title: "Luyện từ" };

/** `?bai=n5-3` giới hạn nguồn thẻ ở một bài của lộ trình; `key` để bỏ lọc thì dựng lại trạng thái. */
export default async function GamesPage({ searchParams }: { searchParams: Promise<{ bai?: string | string[] }> }) {
  const { bai } = await searchParams;
  const lessonId = typeof bai === "string" ? bai : null;
  return <GamesHome key={lessonId ?? "all"} lessonId={lessonId} />;
}
