import type { Metadata } from "next";
import { MistakesReview } from "@/components/mistakes/mistakes-review";

export const metadata: Metadata = { title: "Ôn lại câu sai" };

export default function MistakesPage() {
  return <MistakesReview />;
}
