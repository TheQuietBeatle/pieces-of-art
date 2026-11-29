import Hero from "../components/home/Hero";
import JewelryCategories from "../components/home/JewelryCategories";
import OfferBanner from "../components/home/OfferBanner";
import NewArrivals from "../components/home/NewArrivals";
import PerfumeCategories from "../components/home/PerfumeCategories";
import BrandStory from "../components/home/BrandStory";
import ContactStrip from "../components/home/ContactStrip";

export default function Home() {
  return (
    <>
      <Hero />
      <JewelryCategories />
      <OfferBanner />
      <NewArrivals />
      <PerfumeCategories />
      <BrandStory />
      <ContactStrip />
    </>
  );
}
