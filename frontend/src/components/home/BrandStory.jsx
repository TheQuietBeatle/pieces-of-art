import { brandStoryImage } from "../../data/homeData";

export default function BrandStory() {
  return (
    <section className="max-w-7xl w-full mx-auto px-4 lg:px-8">
      <div className="rounded-md bg-sand border border-stone/25 overflow-hidden grid grid-cols-5 lg:grid-cols-12 items-stretch">
        <div className="col-span-2 lg:col-span-5 bg-sand">
          <img
            src={brandStoryImage}
            alt="Artisan crafting jewelry by hand"
            className="w-full h-full min-h-36 lg:h-72 object-cover"
          />
        </div>
        <div className="col-span-3 lg:col-span-7 p-4 lg:p-10 flex flex-col justify-center gap-1.5 lg:gap-3">
          <h2 className="font-headline text-headline-sm lg:text-headline-lg text-ink">Handcrafted in Egypt</h2>
          <p className="font-body text-body-sm lg:text-body-lg text-ink/85 max-w-prose text-pretty">
            Every bracelet, ring, and scent is finished by hand in small batches, thoughtful
            keepsakes made with care to be worn every day.
          </p>
        </div>
      </div>
    </section>
  );
}
