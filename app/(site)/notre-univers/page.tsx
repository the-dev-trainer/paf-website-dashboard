import type { Metadata } from "next";
import { About, Cover, Expertise, Offer, WhyUs } from "@/components/univers/IntroSections";
import { AliouneProfile, ArouaProfile, Consultation, Exam, InSession } from "@/components/univers/MethodSections";
import {
  Awareness,
  Closing,
  Joints,
  Maternity,
  OneOnOne,
  OtherCases,
  Realisations,
  Studio,
  Team,
} from "@/components/univers/ResultsSections";

export const metadata: Metadata = {
  title: "Notre univers",
  description:
    "Peak Athletic Force, centre médico-sportif à Fann Hock, Dakar : un médecin et un coach réunis dans une salle intimiste pensée pour le one-on-one.",
};

/** The PAF portfolio as a page: who we are, the method, the cases and the studio. */
export default function UniversPage() {
  return (
    <>
      <Cover />
      <About />
      <Offer />
      <WhyUs />
      <Expertise />
      <ArouaProfile />
      <AliouneProfile />
      <Consultation />
      <Exam />
      <InSession />
      <Realisations />
      <Maternity />
      <Joints />
      <OtherCases />
      <OneOnOne />
      <Studio />
      <Team />
      <Awareness />
      <Closing />
    </>
  );
}
