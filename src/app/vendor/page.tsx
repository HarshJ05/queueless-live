import { pageGuard } from "@/lib/guard";
import { sql } from "@/lib/db";
import { boardOrders } from "@/lib/queries";
import { VendorBoard } from "@/components/VendorBoard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Counter · QueueLess Live" };

export default async function Vendor() {
  await pageGuard("/vendor", "VENDOR", "ADMIN");
  const [orders, menu] = await Promise.all([
    boardOrders(),
    sql<{ id: string; name: string; available: boolean; veg: boolean }[]>`SELECT id, name, available, veg FROM menu_items ORDER BY sort_order`,
  ]);
  return (
    <main className="page">
      <VendorBoard initial={JSON.parse(JSON.stringify(orders))} menu={[...menu]} />
    </main>
  );
}
