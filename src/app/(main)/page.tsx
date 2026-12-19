'use client'
import AboutSection from "@/src/components/Home components/AboutSection";
import FeedbackSection from "@/src/components/Home components/FeedbackSection";
import FeaturedHotelsSection from "@/src/components/Home components/FeaturedHotelsSection";
import HeroSection from "@/src/components/Home components/HeroSection";
import Loader from "@/src/components/Loader";
import { useMyContext } from "@/src/context/UserInfoContext";

export default function Home() {
  const { isLoading } = useMyContext();
  return (
    isLoading ? <Loader /> : (
      <div className="rounded-4xl">
        <HeroSection />
        <FeaturedHotelsSection />
        <AboutSection />
        <FeedbackSection />
      </div>
    )
  );
}
