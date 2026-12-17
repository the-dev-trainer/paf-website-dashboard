"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useCallback, useEffect, useId, useRef, useState } from "react";
import { mainNav, routes, type NavItem } from "@/lib/site";
import { Logo } from "@/components/ui/Logo";
import { CartButton } from "@/components/boutique/CartButton";

const HOVER_CLOSE_DELAY = 160;

type MenuLink = { href: string; label: string; text: string };

const REGISTER_LINKS: MenuLink[] = [
  { href: routes.register, label: "Nouveau client", text: "Choisir un pack et s’inscrire" },
  { href: routes.collaborator, label: "Collaborateur", text: "Recevoir un code promo et gagner des commissions" },
];

const LOGIN_LINKS: MenuLink[] = [
  { href: routes.clientLogin, label: "Espace client", text: "Clients du centre : mes séances et ma progression" },
  { href: routes.memberLogin, label: "Cours en ligne & e-books", text: "Mes vidéos, mes e-books et mes paiements" },
  { href: routes.collaboratorLogin, label: "Espace collaborateur", text: "Mon code promo, mes clients et mes gains" },
  { href: routes.login, label: "Espace coach", text: "Réservé aux coachs PAF" },
];

const ACCOUNT_MENUS = [
  { label: "Se connecter", links: LOGIN_LINKS, icon: true },
  { label: "S’inscrire", links: REGISTER_LINKS, filled: true },
];

export function Navbar() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [scrolled, setScrolled] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);

  /* Solid background once the page scrolls */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* Escape + outside click close the desktop dropdown */
  useEffect(() => {
    if (!openMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        const trigger = navRef.current?.querySelector<HTMLButtonElement>(`[data-menu-trigger="${openMenu}"]`);
        setOpenMenu(null);
        trigger?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (!navRef.current?.contains(e.target as Node)) setOpenMenu(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [openMenu]);

  /* Mobile menu: lock scroll, close on Escape or when resizing to desktop */
  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
    const mq = window.matchMedia("(min-width: 1280px)");
    const onMq = () => mq.matches && setMobileOpen(false);
    document.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onMq);
    };
  }, [mobileOpen]);

  const openNow = useCallback((label: string) => {
    window.clearTimeout(closeTimer.current);
    setOpenMenu(label);
  }, []);
  const closeSoon = useCallback(() => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpenMenu(null), HOVER_CLOSE_DELAY);
  }, []);

  const solid = scrolled || !isHome || mobileOpen;

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      {/* background layer (kept separate so backdrop-filter doesn't trap the mobile panel) */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 border-b transition-[background-color,border-color] duration-500 ${
          solid ? "border-white/8 bg-ink/95 backdrop-blur-md" : "border-transparent bg-transparent"
        }`}
      />
      {/* soft top gradient keeps the transparent bar legible over photos */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 -bottom-10 bg-linear-to-b from-ink/60 to-transparent transition-opacity duration-500 ${
          solid ? "opacity-0" : "opacity-100"
        }`}
      />
      <nav
        ref={navRef}
        aria-label="Navigation principale"
        className={`relative mx-auto flex max-w-360 items-center justify-between px-5 transition-[height] duration-500 sm:px-8 lg:px-12 ${
          scrolled ? "h-16" : "h-20"
        }`}
      >
        <Link
          href={routes.hero}
          className="text-white"
          aria-label="Peak Athletic Force, accueil"
          onClick={() => {
            setMobileOpen(false);
            setOpenMenu(null);
          }}
        >
          <Logo />
        </Link>

        {/* Desktop */}
        <ul className="hidden items-center gap-0.5 xl:flex xl:gap-1">
          {mainNav.map((item) =>
            item.children ? (
              <Fragment key={item.label}>
                <DesktopDropdown
                  item={item}
                  open={openMenu === item.label}
                  onToggle={() => setOpenMenu((cur) => (cur === item.label ? null : item.label))}
                  onHoverIn={() => openNow(item.label)}
                  onHoverOut={closeSoon}
                  onClose={() => setOpenMenu(null)}
                />
                {item.href === routes.boutique && (
                  <li>
                    <CartButton onOpen={() => setOpenMenu(null)} />
                  </li>
                )}
              </Fragment>
            ) : (
              <li key={item.label} className={item.href === routes.contact ? "flex items-center" : undefined}>
                {item.href === routes.contact &&
                  ACCOUNT_MENUS.map((m) => (
                    <AccountDropdown
                      key={m.label}
                      {...m}
                      open={openMenu === m.label}
                      onToggle={() => setOpenMenu((cur) => (cur === m.label ? null : m.label))}
                      onClose={() => setOpenMenu(null)}
                    />
                  ))}
                <Link
                  href={item.href}
                  className={
                    item.href === routes.contact
                      ? "ml-2 inline-flex h-10 items-center rounded-full bg-purple px-5 text-sm whitespace-nowrap font-semibold text-ink transition-colors duration-300 hover:bg-white"
                      : "relative inline-flex h-10 items-center px-2.5 text-sm font-medium whitespace-nowrap text-white/80 xl:px-4 transition-colors duration-300 hover:text-white"
                  }
                >
                  {item.label}
                </Link>
              </li>
            ),
          )}
        </ul>

        {/* Mobile cart + toggle */}
        <div className="flex items-center gap-1 xl:hidden">
          <CartButton onOpen={() => setMobileOpen(false)} className="h-11 w-11" />
          <button
            type="button"
            className="relative -mr-2 flex h-11 w-11 items-center justify-center text-white"
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            aria-label={mobileOpen ? "Fermer le menu" : "Ouvrir le menu"}
            onClick={() => setMobileOpen((v) => !v)}
          >
            <span className="relative block h-3 w-6">
              <span
                className={`absolute left-0 h-px w-6 bg-current transition-all duration-500 ease-out-soft ${
                  mobileOpen ? "top-1.5 rotate-45" : "top-0"
                }`}
              />
              <span
                className={`absolute left-0 h-px bg-current transition-all duration-500 ease-out-soft ${
                  mobileOpen ? "top-1.5 w-6 -rotate-45" : "top-3 w-4"
                }`}
              />
            </span>
          </button>
        </div>
      </nav>

      <MobileMenu open={mobileOpen} compact={scrolled} onNavigate={() => setMobileOpen(false)} />
    </header>
  );
}

/* ------------------------------------------------------------------ */

function DesktopDropdown({
  item,
  open,
  onToggle,
  onHoverIn,
  onHoverOut,
  onClose,
}: {
  item: NavItem;
  open: boolean;
  onToggle: () => void;
  onHoverIn: () => void;
  onHoverOut: () => void;
  onClose: () => void;
}) {
  const panelId = useId();
  return (
    <li
      className="relative"
      onMouseEnter={onHoverIn}
      onMouseLeave={onHoverOut}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onClose();
      }}
    >
      <button
        type="button"
        data-menu-trigger={item.label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className={`inline-flex h-10 items-center gap-2 px-2.5 text-sm font-medium whitespace-nowrap transition-colors xl:px-4 duration-300 ${
          open ? "text-white" : "text-white/80 hover:text-white"
        }`}
      >
        {item.label}
        <Chevron open={open} />
      </button>

      {/* pt-3 bridges the hover gap between trigger and panel */}
      <div
        id={panelId}
        className={`absolute top-full left-1/2 w-80 -translate-x-1/2 pt-3 transition-all duration-400 ease-out-soft ${
          open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0"
        }`}
      >
        <div className="rounded-xl border border-white/10 bg-night p-2 shadow-[0_24px_60px_-20px_rgb(0_0_0/0.7)]">
          <ul>
            {item.children!.map((child) => (
              <li key={child.href}>
                <Link
                  href={child.href}
                  onClick={onClose}
                  className="flex items-center rounded-lg px-4 py-3 text-sm text-white/80 transition-colors duration-300 hover:bg-white/6 hover:text-white"
                >
                  <span className="flex-1">{child.label}</span>
                </Link>
              </li>
            ))}
          </ul>
          {item.overview && (
            <Link
              href={item.overview.href}
              onClick={onClose}
              className="mt-1 flex items-center justify-between border-t border-white/8 px-4 pt-3.5 pb-2.5 text-sm font-semibold text-purple transition-colors hover:text-white"
            >
              {item.overview.label}
              <span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------ */

/** "Se connecter" and "S’inscrire" each open a small menu: which kind of account. */
function AccountDropdown({
  label,
  links,
  icon = false,
  filled = false,
  open,
  onToggle,
  onClose,
}: {
  label: string;
  links: MenuLink[];
  icon?: boolean;
  filled?: boolean;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
}) {
  const panelId = useId();
  return (
    <div
      className={`relative ml-2 ${filled ? "" : "xl:ml-3"}`}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onClose();
      }}
    >
      <button
        type="button"
        data-menu-trigger={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className={`inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm whitespace-nowrap transition-colors duration-300 ${
          filled
            ? `font-semibold text-ink ${open ? "border-purple bg-purple" : "border-white bg-white hover:border-purple hover:bg-purple"}`
            : `font-medium ${open ? "border-purple text-purple" : "border-white/25 text-white hover:border-purple hover:text-purple"}`
        }`}
      >
        {icon && <UserIcon />}
        {label}
        <Chevron open={open} />
      </button>

      <div
        id={panelId}
        className={`absolute top-full right-0 w-72 pt-3 transition-all duration-400 ease-out-soft ${
          open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0"
        }`}
      >
        <ul className="rounded-xl border border-white/10 bg-night p-2 shadow-[0_24px_60px_-20px_rgb(0_0_0/0.7)]">
          {links.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                onClick={onClose}
                className="block rounded-lg px-4 py-3 transition-colors duration-300 hover:bg-white/6"
              >
                <span className="block text-sm font-semibold text-white">{l.label}</span>
                <span className="mt-0.5 block text-xs text-white/55">{l.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function MobileMenu({ open, compact, onNavigate }: { open: boolean; compact: boolean; onNavigate: () => void }) {
  const [expanded, setExpanded] = useState<string | null>(null);

  // Collapse sub-menus whenever the panel closes (state adjusted during render).
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (!open) setExpanded(null);
  }

  return (
    <div
      id="mobile-menu"
      className={`absolute inset-x-0 top-full overflow-y-auto overscroll-contain bg-ink transition-all duration-500 ease-out-soft xl:hidden ${
        compact ? "h-[calc(100dvh-4rem)]" : "h-[calc(100dvh-5rem)]"
      } ${
        open ? "visible opacity-100" : "invisible -translate-y-2 opacity-0"
      }`}
    >
      <ul className="px-5 pt-6 pb-8 sm:px-8">
        {mainNav.map((item) => {
          const isOpen = expanded === item.label;
          return (
            <li key={item.label} className="border-b border-white/10">
              {item.children ? (
                <>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setExpanded(isOpen ? null : item.label)}
                    className="flex w-full items-center justify-between py-5 text-left"
                  >
                    <MobileLabel label={item.label} />
                    <span
                      aria-hidden="true"
                      className={`relative h-4 w-4 text-purple transition-transform duration-500 ease-out-soft ${
                        isOpen ? "rotate-45" : ""
                      }`}
                    >
                      <span className="absolute top-1/2 left-0 h-px w-4 bg-current" />
                      <span className="absolute top-0 left-1/2 h-4 w-px bg-current" />
                    </span>
                  </button>
                  <div
                    className={`grid transition-[grid-template-rows] duration-500 ease-out-soft ${
                      isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <ul className="pb-5">
                        {item.children.map((child) => (
                          <li key={child.href}>
                            <Link
                              href={child.href}
                              onClick={onNavigate}
                              tabIndex={isOpen ? undefined : -1}
                              className="block py-3 text-[0.95rem] text-white/70 transition-colors hover:text-white"
                            >
                              {child.label}
                            </Link>
                          </li>
                        ))}
                        {item.overview && (
                          <li>
                            <Link
                              href={item.overview.href}
                              onClick={onNavigate}
                              tabIndex={isOpen ? undefined : -1}
                              className="mt-2 inline-block py-3 text-sm font-semibold text-purple"
                            >
                              {item.overview.label} →
                            </Link>
                          </li>
                        )}
                      </ul>
                    </div>
                  </div>
                </>
              ) : (
                <Link href={item.href} onClick={onNavigate} className="flex py-5">
                  <MobileLabel label={item.label} />
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <div className="px-5 pb-16 sm:px-8">
        <p className="mb-3 text-sm font-medium text-white/50">S’inscrire</p>
        <div className="mb-8 grid grid-cols-2 gap-3">
          {REGISTER_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={onNavigate}
              className="flex items-center justify-center rounded-full bg-purple px-3 py-3.5 text-center text-base font-semibold text-ink transition-colors hover:bg-white"
            >
              {l.label}
            </Link>
          ))}
        </div>
        <p className="mb-3 text-sm font-medium text-white/50">Se connecter</p>
        <div className="grid grid-cols-2 gap-3">
          {LOGIN_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={onNavigate}
              className="flex items-center justify-center gap-2 rounded-full border border-white/25 px-3 py-3 text-center text-[0.95rem] leading-tight font-medium text-white transition-colors hover:border-purple hover:text-purple"
            >
              <UserIcon />
              {l.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function UserIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="8" cy="5.5" r="2.75" />
      <path d="M2.75 14c.6-2.6 2.75-4.25 5.25-4.25s4.65 1.65 5.25 4.25" strokeLinecap="round" />
    </svg>
  );
}

function MobileLabel({ label }: { label: string }) {
  return <span className="text-2xl font-bold tracking-tight text-white">{label}</span>;
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 10 6"
      className={`h-1.5 w-2.5 transition-transform duration-400 ease-out-soft ${open ? "rotate-180" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
    >
      <path d="m1 1 4 4 4-4" />
    </svg>
  );
}
