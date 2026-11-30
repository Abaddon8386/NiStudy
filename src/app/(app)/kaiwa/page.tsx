import type { Metadata } from "next";
import { KaiwaList } from "@/components/kaiwa/kaiwa-list";

export const metadata: Metadata = { title: "Kaiwa" };

export default function KaiwaPage() {
  return <KaiwaList />;
}
