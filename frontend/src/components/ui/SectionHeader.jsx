import { Link } from "react-router-dom";

export default function SectionHeader({ title, linkText, to = "#" }) {
  return (
    <div className="flex items-baseline justify-between lg:border-b lg:border-stone/25 lg:pb-3">
      <h2 className="font-headline text-headline-md lg:text-headline-lg text-ink">{title}</h2>
      {linkText && (
        <Link
          to={to}
          className="font-label text-label-md lg:text-label-lg text-deep-teal-text underline-offset-4 hover:underline"
        >
          {linkText}
        </Link>
      )}
    </div>
  );
}
