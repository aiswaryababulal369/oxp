"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
export default function VendorIndex() {
  const r = useRouter();
  useEffect(() => r.replace("/vendor/today/"), [r]);
  return null;
}
