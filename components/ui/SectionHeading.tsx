type Props = {
  label: string;
  title: React.ReactNode;
  intro?: React.ReactNode;
  tone?: "light" | "dark";
  id?: string;
};

export function SectionHeading({ label, title, intro, tone = "light", id }: Props) {
  const dark = tone === "dark";
  return (
    <header data-reveal className="grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-10">
      <div className="lg:col-span-7">
        <p className={`label ${dark ? "text-purple" : "text-purple-deep"}`}>{label}</p>
        <h2
          id={id}
          className={`mt-3 text-3xl leading-[1.08] font-bold tracking-[-0.02em] text-balance sm:text-4xl lg:text-[2.7rem] ${
            dark ? "text-white" : "text-ink"
          }`}
        >
          {title}
        </h2>
      </div>
      {intro && (
        <div className={`max-w-xl text-base leading-relaxed lg:col-span-5 lg:pb-1.5 ${dark ? "text-fog" : "text-steel"}`}>
          {intro}
        </div>
      )}
    </header>
  );
}
