import type { Metadata } from "next";
import { SavedList } from "@/components/saved/saved-list";

export const metadata: Metadata = { title: "Từ đã lưu" };

export default function SavedPage() {
  return <SavedList />;
}
