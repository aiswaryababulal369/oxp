"use client";
import { MessageCircle, Phone, PlayCircle } from "lucide-react";
import { Card, CardHeader, PageHeader } from "@/components/ui";

const GUIDES = ["Confirming your day in 10 seconds", "Scanning tickets with no signal", "Recording cash and UPI balance", "What happens when hub ops declares a weather stop", "Reading your weekly payout statement"];

export default function VendorHelp() {
  return (
    <div>
      <PageHeader title="Help" sub="Your OXP hub team for Alappuzha is on call 5:30 am to 9 pm." />
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader title="Short video guides" sub="English and Malayalam" />
          <ul className="divide-y divide-line">
            {GUIDES.map((g) => <li key={g} className="flex items-center gap-3 px-5 py-3"><PlayCircle className="size-5 text-teal" />{g}</li>)}
          </ul>
        </Card>
        <Card className="space-y-4 p-5">
          <h3 className="font-bold">Talk to us</h3>
          <div className="flex items-center gap-3"><Phone className="size-5 text-teal" />Hub ops Alappuzha: +91 90000 00002</div>
          <div className="flex items-center gap-3"><MessageCircle className="size-5 text-ok" />WhatsApp vendor desk: +91 90000 00003</div>
          <p className="text-[13px] text-muted">Placeholder numbers for the demo.</p>
        </Card>
      </div>
    </div>
  );
}
