import type { Metadata } from "next";
import { SpeakingHome } from "@/components/speaking/speaking-home";

export const metadata: Metadata = { title: "Luyện nói" };

export default function SpeakingPage() {
  return <SpeakingHome />;
}
