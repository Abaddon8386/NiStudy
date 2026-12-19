import type { Metadata } from "next";
import { LessonDetailView } from "@/components/lessons/lesson-detail";
import { LessonMissing } from "@/components/lessons/lesson-missing";
import { parseLessonId } from "@/lib/lessons";

export const metadata: Metadata = { title: "Bài học" };

export default async function LessonPage({ params }: { params: Promise<{ level: string; bai: string }> }) {
  const { level, bai } = await params;
  const id = parseLessonId(`${level}-${bai}`);
  if (!id) return <LessonMissing />;
  return <LessonDetailView level={id.level} number={id.number} />;
}
