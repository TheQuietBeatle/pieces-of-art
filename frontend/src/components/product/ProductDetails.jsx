import { ChevronDown } from "lucide-react";

// Collapsible Description / Materials & care / Shipping & returns.
export default function ProductDetails({ sections }) {
  return (
    <div className="border-t border-stone/30 mt-2 divide-y divide-stone/30">
      {sections
        .filter((s) => s.body)
        .map((s, i) => (
          <details key={s.title} open={i === 0} className="group py-3.5 lg:py-4">
            <summary className="flex items-center justify-between cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              <span className="font-headline text-headline-sm text-ink">{s.title}</span>
              <ChevronDown size={20} className="text-ink transition-transform group-open:rotate-180" />
            </summary>
            <p className="mt-2 lg:mt-2.5 font-body text-body-sm lg:text-body-md text-ink/85 text-pretty">{s.body}</p>
          </details>
        ))}
    </div>
  );
}
