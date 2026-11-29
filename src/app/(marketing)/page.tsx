import { Hero } from "@/components/features/landing/hero";
import { About, CtaSection, Features, HowItWorks } from "@/components/features/landing/sections";

export default function LandingPage() {
  return (
    <>
      <Hero />
      <Features />
      <HowItWorks />
      <About />
      <CtaSection />
    </>
  );
}
