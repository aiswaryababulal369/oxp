"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Smartphone, Star, UserPlus } from "lucide-react";
import { api } from "@/lib/api";
import { relativeTime } from "@/lib/format";
import { Badge, Button, Card, Field, Input, Modal, PageHeader, Spinner, useToast } from "@/components/ui";

export default function StaffPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["vendor-staff"], queryFn: () => api.vendor.staff() });
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+91 ");
  const add = useMutation({ mutationFn: () => api.vendor.addStaff(name, phone), onSuccess: () => { qc.invalidateQueries({ queryKey: ["vendor-staff"] }); setOpen(false); toast(`${name} can now sign in with OTP and scan tickets`); setName(""); } });
  if (q.isLoading) return <Spinner />;
  return (
    <div>
      <PageHeader title="Staff and devices" sub="Boat drivers and desk staff see Today and Scan only. One lead device per slot keeps offline check-in consistent." actions={<Button variant="teal" onClick={() => setOpen(true)}><UserPlus className="size-4" />Add staff</Button>} />
      <div className="grid gap-4 md:grid-cols-2">
        {q.data?.map((s) => (
          <Card key={s.id} className="p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-full bg-teal text-lg font-bold text-white">{s.name[0]}</span>
              <div className="flex-1">
                <div className="font-bold">{s.name}</div>
                <div className="text-sm text-muted">{s.phone}</div>
              </div>
              <Badge tone={s.role === "VENDOR_OWNER" ? "plum" : "teal"}>{s.role === "VENDOR_OWNER" ? "Owner" : "Staff"}</Badge>
            </div>
            <div className="mt-3 text-sm text-muted">Boats: {s.assets.join(", ") || "none yet"} · active {relativeTime(s.lastActive)}</div>
            <ul className="mt-3 space-y-2">
              {s.devices.map((d) => (
                <li key={d.id} className="flex items-center gap-2 rounded-xl bg-canvas px-3 py-2 text-sm">
                  <Smartphone className="size-4 text-muted" />
                  <span className="flex-1">{d.label}</span>
                  {d.leadDevice && <Badge tone="marigold"><Star className="size-3" />Lead device</Badge>}
                  {s.role !== "VENDOR_OWNER" && <button className="text-[13px] font-semibold text-err" onClick={() => toast(`${d.label} signed out`, "info")}>Revoke</button>}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Add a staff member" footer={<Button variant="teal" loading={add.isPending} disabled={name.length < 2 || phone.replace(/\D/g, "").length < 12} onClick={() => add.mutate()}>Add and send invite</Button>}>
        <div className="space-y-4">
          <Field label="Name">{(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
          <Field label="Mobile number" hint="They sign in with an OTP on this number">{(id) => <Input id={id} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />}</Field>
        </div>
      </Modal>
    </div>
  );
}
