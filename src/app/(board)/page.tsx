import { ViewPage } from "@/components/twodo/ViewPage";

// No title of its own: this is the link people share, so it keeps the site-wide title and description.
export default function Page() {
  return <ViewPage view="week" />;
}
