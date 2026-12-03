import { notFound } from "next/navigation";
import { pageGuard } from "@/lib/guard";
import { getOrder, getOrderOwner } from "@/lib/queries";
import { OrderTracker } from "@/components/OrderTracker";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your order · QueueLess Live" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await pageGuard(`/orders/${id}`);
  const owner = await getOrderOwner(id);
  if (!owner || (owner !== s.id && s.role === "STUDENT")) notFound();
  const order = await getOrder(id);
  return <main className="page"><OrderTracker initial={JSON.parse(JSON.stringify(order))} canCancel={owner === s.id} /></main>;
}
