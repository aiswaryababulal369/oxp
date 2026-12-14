import { Suspense } from "react";
import { HelpScreen } from "./help-screen";

export const metadata = { title: "Help" };
export default function HelpPage() {
  return (
    <Suspense>
      <HelpScreen />
    </Suspense>
  );
}
