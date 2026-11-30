import type { Metadata } from "next";
import { Shadowing } from "@/components/speaking/shadowing";

export const metadata: Metadata = { title: "Nói theo" };

function decode(id: string): string {
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
}

export default async function ShadowingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Shadowing id={decode(id)} />;
}
