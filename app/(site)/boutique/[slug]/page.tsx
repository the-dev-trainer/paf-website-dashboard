import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { routes, shopCategories } from "@/lib/site";
import { ProductGrid } from "@/components/boutique/ProductGrid";
import { Button } from "@/components/ui/Button";

export function generateStaticParams() {
  return shopCategories.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/boutique/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const item = shopCategories.find((c) => c.slug === slug);
  return item ? { title: item.title, description: item.description } : {};
}

export default async function ShopCategoryPage({ params }: PageProps<"/boutique/[slug]">) {
  const { slug } = await params;
  const category = shopCategories.find((c) => c.slug === slug);
  if (!category) notFound();
  const others = shopCategories.filter((c) => c.slug !== slug);

  return (
    <>
      <section className="bg-ink pt-32 pb-14 text-white sm:pt-36 sm:pb-16">
        <div className="mx-auto max-w-360 px-5 sm:px-8 lg:px-12">
          <Link
            href={routes.boutique}
            className="label inline-flex items-center gap-2 text-purple transition-colors hover:text-white"
          >
            <span aria-hidden="true">←</span> Notre boutique
          </Link>
          <h1 className="font-wide mt-5 text-4xl leading-[0.98] uppercase text-balance sm:text-6xl">
            {category.title}
          </h1>
          <p className="mt-6 max-w-xl text-[1.05rem] leading-relaxed text-fog">{category.description}</p>
        </div>
      </section>

      <section aria-labelledby="products-title" className="bg-paper py-16 sm:py-20">
        <div className="mx-auto max-w-360 px-5 sm:px-8 lg:px-12">
          {category.products.length > 0 ? (
            <>
              <h2
                id="products-title"
                data-reveal
                className="text-2xl font-bold tracking-tight text-ink sm:text-[1.7rem]"
              >
                {category.listTitle}
              </h2>
              <div className="mt-8">
                <ProductGrid products={category.products} />
              </div>
            </>
          ) : (
            <div data-reveal className="max-w-xl">
              <p className="label text-purple-deep">Bientôt disponible</p>
              <h2 id="products-title" className="mt-3 text-2xl font-bold tracking-tight text-ink sm:text-[1.7rem]">
                {category.listTitle}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-steel">
                Cette sélection arrive bientôt. En attendant, n’hésitez pas à nous écrire si vous avez une question.
              </p>
              <div className="mt-8">
                <Button href="#contact" variant="dark">
                  Nous contacter
                </Button>
              </div>
            </div>
          )}

          {others.length > 0 && (
            <nav aria-label="Autres rayons" className="mt-16 flex flex-wrap gap-3 border-t border-line pt-8">
              {others.map((c) => (
                <Button key={c.slug} href={routes.shopCategory(c.slug)} variant="outline-dark">
                  {c.cta}
                </Button>
              ))}
            </nav>
          )}
        </div>
      </section>
    </>
  );
}
