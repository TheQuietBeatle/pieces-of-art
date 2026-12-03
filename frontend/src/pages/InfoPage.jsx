import { Link } from "react-router-dom";
import Breadcrumb from "../components/product/Breadcrumb";
import { useSiteInfo } from "../hooks/useSiteInfo";

// Shipping, Returns and Contact, from the client's answers (Nov 2026).
const pages = {
  shipping: {
    title: "Shipping",
    body: (s) => (
      <>
        <p>We deliver across Egypt and worldwide.</p>
        <p>The shipping fee depends on your location. After you order, we'll confirm the fee and delivery time with you on WhatsApp before anything ships.</p>
        <h2>Payment</h2>
        <p>Pay cash on delivery, or by InstaPay. If you choose InstaPay, we'll send you the details on WhatsApp{s.instapay ? ` (InstaPay: ${s.instapay})` : ""}.</p>
      </>
    ),
  },
  returns: {
    title: "Returns & exchanges",
    body: (s) => (
      <>
        <p>Every piece is checked before it leaves us, and custom pieces are made just for you, so we don't accept returns or exchanges.</p>
        <p>The one exception is a problem with the product itself. If something arrives damaged or faulty, message us on <a href={s.whatsapp} target="_blank" rel="noreferrer">WhatsApp</a> within a few days of delivery with a photo, and we'll make it right.</p>
      </>
    ),
  },
  contact: {
    title: "Contact",
    body: (s) => (
      <>
        <p>For custom orders, gift notes or any question, we're happiest on WhatsApp.</p>
        <p>
          WhatsApp: <a href={s.whatsapp} target="_blank" rel="noreferrer">{s.whatsappNumber}</a>
          <br />
          Instagram: <a href={s.instagram} target="_blank" rel="noreferrer">@pieces._of_.art</a>
        </p>
      </>
    ),
  },
};

export default function InfoPage({ page }) {
  const site = useSiteInfo();
  const p = pages[page];
  return (
    <div className="max-w-3xl w-full mx-auto px-4 lg:px-8 pt-4 lg:pt-10 pb-16 flex flex-col gap-4 lg:gap-6">
      <Breadcrumb items={[{ label: "Home", to: "/" }, { label: p.title }]} />
      <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-ink">{p.title}</h1>
      <div className="flex flex-col gap-4 font-body text-body-lg text-ink [&_h2]:font-headline [&_h2]:text-headline-md [&_h2]:mt-4 [&_a]:text-deep-teal-text [&_a]:underline">
        {p.body(site)}
      </div>
      <Link to="/shop" className="self-start mt-4 rounded-full bg-onyx text-on-onyx px-6 py-3 font-label text-label-lg hover:bg-ink">
        Continue shopping
      </Link>
    </div>
  );
}
