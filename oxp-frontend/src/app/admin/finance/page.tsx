"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
export default function FinanceIndex() {
  const r = useRouter();
  useEffect(() => r.replace("/admin/finance/payouts/"), [r]);
  return null;
}
