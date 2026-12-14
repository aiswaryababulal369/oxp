import { LiveBoardScreen } from "./live-board";

export function generateStaticParams() {
  return [{ hub: "hub_alp" }, { hub: "hub_cok" }];
}

export default async function LivePage({ params }: { params: Promise<{ hub: string }> }) {
  const { hub } = await params;
  return <LiveBoardScreen hubId={hub} />;
}
