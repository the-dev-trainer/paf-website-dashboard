import { formatPrice, type ShopProduct } from "@/lib/site";
import { ImageSlot } from "@/components/ui/ImageSlot";
import { AddToCart } from "@/components/boutique/AddToCart";

/** Product cards of one shop category (photo, name, detail, price). */
export function ProductGrid({ products }: { products: ShopProduct[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
      {products.map((p, i) => (
        <li key={p.id} data-reveal style={{ "--reveal-delay": `${(i % 3) * 110}ms` } as React.CSSProperties}>
          <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white">
            <div className="relative aspect-4/3 overflow-hidden bg-white">
              <div className="absolute inset-0 transition-transform duration-1000 ease-out-soft group-hover:scale-105">
                <ImageSlot
                  image={p.image}
                  sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  tone="light"
                  focus={p.image.focus}
                />
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-ink">{p.name}</h3>
                <p className="mt-0.5 text-sm text-steel">{p.detail}</p>
              </div>
              <p className="shrink-0 text-base font-bold whitespace-nowrap text-ink">{formatPrice(p.price)}</p>
            </div>
            <div className="mt-auto">
              <AddToCart id={p.id} name={p.name} sizes={p.sizes} />
            </div>
          </article>
        </li>
      ))}
    </ul>
  );
}
