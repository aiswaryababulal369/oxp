import { buildSeed } from "@/lib/api/mock/data";
import { ListingDetailScreen } from "./listing-detail";

/** For the static demo export, pre-render the known demo listings. With a server, any slug works. */
export function generateStaticParams() {
  return buildSeed().listings.map((l) => ({ slug: l.slug }));
}

export default async function ListingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <ListingDetailScreen slug={slug} />;
}
