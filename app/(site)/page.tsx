import { Hero } from "@/components/home/Hero";
import { Marquee } from "@/components/home/Marquee";
import { ConsultationsSection } from "@/components/home/ConsultationsSection";
import { ProgrammesSection } from "@/components/home/ProgrammesSection";
import { BoutiqueSection } from "@/components/home/BoutiqueSection";
import { WhyPafSection } from "@/components/home/WhyPafSection";
import { FoundersSection } from "@/components/home/FoundersSection";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Marquee />
      <ConsultationsSection />
      <ProgrammesSection />
      <BoutiqueSection />
      <WhyPafSection />
      <FoundersSection />
    </>
  );
}
