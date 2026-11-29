export default function PageHeader({ title, subtitle, children }) {
  return (
    <header className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-stone/25 pb-4 lg:pb-5">
      <div className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-ink">{title}</h1>
        {subtitle && <p className="font-body text-body-md text-stone-text">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2 lg:gap-3">{children}</div>}
    </header>
  );
}
