import type { Metadata } from "next";
import { GamesHome } from "@/components/games/games-home";

export const metadata: Metadata = { title: "Luyện từ" };

export default function GamesPage() {
  return <GamesHome />;
}
