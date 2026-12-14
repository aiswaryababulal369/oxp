import { Suspense } from "react";
import { TripDetail } from "./trip-detail";

export const metadata = { title: "Trip" };

export default function TripViewPage() {
  return (
    <Suspense>
      <TripDetail />
    </Suspense>
  );
}
