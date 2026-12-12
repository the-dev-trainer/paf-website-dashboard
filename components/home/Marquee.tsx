const words = [
  "Calisthenics",
  "Renforcement",
  "Mobilité",
  "Nutrition",
  "Rééducation",
  "Entraînement fonctionnel",
  "Prise de muscle",
  "Perte de poids",
];

/** Scrolling band of disciplines between the hero and the content. */
export function Marquee() {
  const row = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center">
      {words.map((w) => (
        <li key={w} className="flex items-center">
          <span className="font-wide px-6 text-lg whitespace-nowrap uppercase sm:text-xl">{w}</span>
          <span aria-hidden="true" className="h-2 w-2 rotate-45 bg-ink" />
        </li>
      ))}
    </ul>
  );

  return (
    <div className="marquee-wrap overflow-hidden bg-purple py-4 text-ink">
      <div className="marquee flex w-max">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
