import { notFound } from "next/navigation";
import { assetById } from "@/lib/assets";

// Unknown stock ids get a real 404 instead of a page that loads forever.
export default async function StockLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!assetById(id)) notFound();
  return children;
}
