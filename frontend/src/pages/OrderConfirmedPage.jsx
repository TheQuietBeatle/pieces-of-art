import { Link, useLocation, useParams } from "react-router-dom";
import { CircleCheck } from "lucide-react";
import { money } from "../utils/cartTotals";
import { useSiteInfo } from "../hooks/useSiteInfo";

export default function OrderConfirmedPage() {
  const { number } = useParams();
  const { state } = useLocation();
  const order = state?.order;
  const firstName = state?.name?.split(" ")[0];
  const instapay = state?.payment === "instapay";
  const site = useSiteInfo();

  return (
    <div className="max-w-xl w-full mx-auto px-4 py-16 lg:py-24 flex flex-col items-center text-center gap-4">
      <CircleCheck size={48} className="text-deep-teal-text" />
      <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-ink">
        Thank you{firstName ? `, ${firstName}` : ""}!
      </h1>
      <p className="font-body text-body-lg text-ink">
        Your order <span className="font-label tabular-nums">#{number}</span> is in.
      </p>
      {order?.total != null && (
        <p className="font-body text-body-md text-stone-text tabular-nums">Total: {money(order.total, order.currency ?? "EGP")} · {instapay ? "InstaPay" : "Cash on delivery"}</p>
      )}
      <p className="font-body text-body-md text-stone-text">
        {instapay
          ? `We'll message you on WhatsApp shortly with the InstaPay details${site.instapay ? ` (${site.instapay})` : ""}, the shipping fee and delivery time.`
          : "We'll message you on WhatsApp shortly to confirm the shipping fee and delivery."}
      </p>
      <Link to="/shop" className="mt-2 rounded-full bg-onyx text-on-onyx px-6 py-3 font-label text-label-lg hover:bg-ink">
        Continue shopping
      </Link>
    </div>
  );
}
