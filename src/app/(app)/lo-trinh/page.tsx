import type { Metadata } from "next";
import { LessonsHome } from "@/components/lessons/lessons-home";

export const metadata: Metadata = { title: "Lộ trình" };

export default function LessonsPage() {
  return <LessonsHome />;
}
