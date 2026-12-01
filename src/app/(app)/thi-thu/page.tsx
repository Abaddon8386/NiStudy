import type { Metadata } from "next";
import { MockTestApp } from "@/components/mock-test/mock-test-app";

export const metadata: Metadata = { title: "Thi thử" };

export default function MockTestPage() {
  return <MockTestApp />;
}
