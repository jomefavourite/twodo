import { TwoDoClient } from "@/components/twodo/TwoDoClient";

/** Every page of the board shares this shell, so sign-in, data and the header stay put between pages. */
export default function BoardLayout({ children }: LayoutProps<"/">) {
  return <TwoDoClient>{children}</TwoDoClient>;
}
