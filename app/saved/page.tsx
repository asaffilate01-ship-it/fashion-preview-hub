import type { Metadata } from "next";
import SiteNavigation from "@/components/site-navigation";
import SavedEdit from "@/components/saved-edit";

export const metadata: Metadata = {
  title: "Your edit",
  description: "Return to your saved KALËTHON pieces.",
  alternates: { canonical: "/saved" },
  robots: { index: false, follow: true },
};

export default function SavedPage() {
  return <main className="kalethon-edit-page"><SiteNavigation /><SavedEdit /></main>;
}
