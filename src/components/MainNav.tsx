"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-context";
import buupassLogo from "@/assets/image/buupass-logo.webp";
import "./MainNav.css";

type NavItem = {
  label: string;
  href: string;
  image: number;
  className?: string;
  title?: string;
  external?: boolean;
  referral?: boolean;
};

const PRODUCTS: NavItem[] = [
  { label: "Buses", href: "/", image: 2 },
  { label: "Hotels", href: "/hotels/home", image: 3 },
  { label: "Flights", href: "/flights/", image: 4 },
  { label: "Trains", href: "https://metickets.krc.co.ke/", image: 5, external: true },
  { label: "Tours", href: "/tours", image: 6 },
];

const ACCOUNT_LINKS: NavItem[] = [
  {
    label: "Refer & Earn",
    className: "referral-link sp-e13",
    title: "Referral & Promotions",
    href: "/referrals",
    image: 7,
    referral: true,
  },
  { label: "Blog", className: "sp-e15", href: "https://blog.buupass.com/", image: 8, external: true },
  { label: "Help", className: "sp-e16", href: "/contact-us", image: 9 },
];

type MainNavProps = {
  /** Which product tab is highlighted — matches the label (e.g. "Tours"). */
  activeProduct?: string;
};

export default function MainNav({ activeProduct = "Buses" }: MainNavProps) {
  const { openAuth } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <nav
      id="main-nav"
      aria-label="Main navigation"
      className="navbar bHTikb sticky-top navbar-default navbar-fixed-top buupass-box navbar-inverse navbar-theme navbar-theme-abs navbar-theme-transparent navbar-theme-border sp-e1"
    >
      <div className={`nav-overlay${menuOpen ? " is-visible" : ""}`} onClick={() => setMenuOpen(false)} />

      <div className="navbar-inner nav sp-e2">
        <div className="navbar-header sp-e3">
          <Link href="/" className="navbar-brand-logo _mt-20 sp-e4" aria-label="BuuPass home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={buupassLogo.src}
              alt="buupass.com"
              width={130}
              title="Image Title"
              className="sp-e5"
              data-image="1"
            />
          </Link>

          <button
            type="button"
            className="navbar-toggle"
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
            aria-controls="navbar-main"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="icon-bar" />
            <span className="icon-bar" />
            <span className="icon-bar" />
          </button>
        </div>

        <div id="navbar-main" className={`collapse navbar-collapse sp-e6${menuOpen ? " is-open" : ""}`}>
          <ul className="nav navbar-nav pd-nav sp-e7">
            {PRODUCTS.map(({ label, href, image, external }) => {
              const active = label === activeProduct;

              return (
                <li key={label} className={`sp-e8${active ? " active" : ""}`}>
                  {external ? (
                    <a
                      role="button"
                      rel="noopener noreferrer"
                      target="_blank"
                      className="headerAccount sp-e9"
                      href={href}
                      data-image={image}
                    >
                      {label}
                    </a>
                  ) : (
                    <Link
                      role="button"
                      className={`headerAccount ${active ? "sp-e10" : "sp-e9"}`}
                      href={href}
                      data-image={image}
                    >
                      {label}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>

          <ul className="nav navbar-nav navbar-right sp-e11">
            {ACCOUNT_LINKS.map(({ label, className, href, image, title, external, referral }) => {
              const content = referral ? <span className="referral-text sp-e14">{label}</span> : label;

              return (
                <li key={label} className={`${referral ? "referral-menu-item " : ""}sp-e12`}>
                  {external ? (
                    <a
                      href={href}
                      title={title}
                      rel="noopener noreferrer"
                      target="_blank"
                      className={`headerAccount ${className ?? ""}`}
                      data-image={image}
                    >
                      {content}
                    </a>
                  ) : (
                    <Link href={href} title={title} className={`headerAccount ${className ?? ""}`} data-image={image}>
                      {content}
                    </Link>
                  )}
                </li>
              );
            })}

            <li className="sp-e17">
              <a
                id="openModalStart"
                role="button"
                tabIndex={0}
                className="headerAccount sp-e18"
                data-image="10"
                onClick={openAuth}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openAuth();
                  }
                }}
              >
                Manage my account
              </a>
            </li>
          </ul>
        </div>
      </div>
    </nav>
  );
}
