import { Link } from "react-router-dom";

const linkClass = "text-stone-text hover:text-deep-teal-text";

export default function Breadcrumb({ items }) {
  // items: [{ label, to? }] (last one has no `to`)
  return (
    <nav
      className="flex items-center gap-1.5 lg:gap-2 font-body text-body-sm lg:text-body-md text-stone-text"
      aria-label="Breadcrumb"
    >
      {items.map((item, i) => (
        <span key={i} className="flex items-center gap-1.5 lg:gap-2 min-w-0">
          {i > 0 && <span aria-hidden="true">/</span>}
          {item.to ? (
            <Link to={item.to} className={linkClass}>{item.label}</Link>
          ) : (
            <span className="text-ink truncate" aria-current="page">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
