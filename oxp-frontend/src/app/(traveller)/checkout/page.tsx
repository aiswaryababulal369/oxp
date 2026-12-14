import { Suspense } from "react";
import { CheckoutScreen } from "./checkout-screen";

export const metadata = { title: "Checkout" };

export default function CheckoutPage() {
  return (
    <Suspense>
      <CheckoutScreen />
    </Suspense>
  );
}
