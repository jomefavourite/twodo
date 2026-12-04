import type { Metadata } from "next";
import { ViewPage } from "@/components/twodo/ViewPage";

export const metadata: Metadata = { title: "Reflections" };

export default function Page() {
  return <ViewPage view="goals" />;
}
