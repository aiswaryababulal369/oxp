"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { api } from "@/lib/api";
import type { BookingState } from "@/lib/api/types";
import { fmtDateTime, inr, STATE_LABEL } from "@/lib/format";
import { Badge, Card, Input, PageHeader, Select, Skeleton, StateBadge, Table } from "@/components/ui";

export default function AdminBookings() {
  const [query, setQuery] = useState("");
  const [state, setState] = useState<BookingState | "">("");
  const q = useQuery({ queryKey: ["admin-bookings", query, state], queryFn: () => api.admin.bookings(query, state || undefined) });
  return (
    <div>
      <PageHeader title="Booking search" sub="Search by reference, guest name, phone, listing or vendor. Phone numbers are masked; open a booking to reveal (audited)." />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-64 flex-1">
          <Search className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" />
          <Input className="pl-10" placeholder="OXP-ALP-7K2Q9M, Anand, Sunset…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search bookings" />
        </div>
        <Select className="w-56" value={state} onChange={(e) => setState(e.target.value as BookingState | "")} aria-label="Filter by state">
          <option value="">All states</option>
          {Object.entries(STATE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </div>
      <Card>
        {q.isLoading ? <Skeleton className="m-4 h-64" /> : (
          <Table head={["Reference", "Experience", "Starts", "Lead guest", "Guests", "Value", "Paid online", "State", "Channel"]}>
            {q.data?.data.map((b) => (
              <tr key={b.id}>
                <td className="whitespace-nowrap font-semibold">{b.ref}</td>
                <td className="text-sm">{b.listing}<div className="text-[12px] text-muted">{b.vendor}</div></td>
                <td className="whitespace-nowrap text-sm">{fmtDateTime(b.startsAt)}</td>
                <td className="text-sm">{b.lead}<div className="text-[12px] text-muted">{b.phoneMasked}</div></td>
                <td>{b.guests}</td>
                <td className="tabular">{inr(b.value)}</td>
                <td className="tabular">{inr(b.paidOnline)}</td>
                <td><StateBadge state={b.state} /></td>
                <td>{b.channel !== "WEB" ? <Badge tone="teal">{b.channel.toLowerCase().replace("_", " ")}</Badge> : <span className="text-sm text-muted">web</span>}</td>
              </tr>
            ))}
          </Table>
        )}
        <div className="border-t border-line px-5 py-3 text-sm text-muted">{q.data?.data.length ?? 0} bookings</div>
      </Card>
    </div>
  );
}
