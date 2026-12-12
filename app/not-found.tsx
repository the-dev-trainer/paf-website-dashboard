import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ComingSoon } from "@/components/layout/ComingSoon";

export default function NotFound() {
  return (
    <>
      <Navbar />
      <main id="contenu">
        <ComingSoon eyebrow="Erreur 404" title="Cette page est introuvable." backHref="/" backLabel="Retour à l’accueil" />
      </main>
      <Footer />
    </>
  );
}
