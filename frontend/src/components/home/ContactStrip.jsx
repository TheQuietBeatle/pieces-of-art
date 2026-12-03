import { useSiteInfo } from "../../hooks/useSiteInfo";

const pill =
  "rounded-full px-3.5 py-1.5 lg:px-6 lg:py-2.5 font-label text-label-md lg:text-label-lg transition-colors";

export default function ContactStrip() {
  const contactLinks = useSiteInfo();
  return (
    <section className="max-w-7xl w-full mx-auto px-4 lg:px-8">
      <div className="rounded-md border border-stone/35 bg-pearl px-4 py-4 lg:px-8 lg:py-6 flex items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5 lg:gap-1">
          <span className="font-headline text-headline-sm lg:text-headline-md text-ink">Say hello</span>
          <span className="font-body text-body-sm lg:text-body-md text-stone-text">
            Custom orders<span className="hidden lg:inline">, gifting notes,</span> &amp;
            <span className="hidden lg:inline"> personal</span> styling help
          </span>
        </div>
        <div className="flex items-center gap-2.5 lg:gap-3 shrink-0">
          <a
            href={contactLinks.instagram}
            target="_blank"
            rel="noreferrer"
            className={`${pill} border border-onyx text-onyx hover:bg-sand`}
          >
            Instagram
          </a>
          <a
            href={contactLinks.whatsapp}
            target="_blank"
            rel="noreferrer"
            className={`${pill} bg-mist-teal border border-diamond-teal text-deep-teal-text hover:bg-diamond-teal/20`}
          >
            WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
}
