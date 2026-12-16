import type { Metadata } from "next";
import { ViewPage } from "@/components/twodo/ViewPage";

export const metadata: Metadata = { title: "Year summary" };

export default function Page() {
  return <ViewPage view="goals" />;
}
