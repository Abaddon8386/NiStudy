import type { Metadata } from "next";
import { KaiwaDetail } from "@/components/kaiwa/kaiwa-detail";

export const metadata: Metadata = { title: "Kaiwa" };

function decode(id: string): string {
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
}

export default async function KaiwaScriptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <KaiwaDetail id={decode(id)} />;
}
