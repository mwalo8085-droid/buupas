"use client";

import Link from "next/link";
import React, { useState } from "react";
import "./Pagemainheader.css";
import { BookIcon, GiftIcon, HeadsetIcon, TourIcon, UserIcon } from "@/components/icons";
import { useAuth } from "@/components/auth-context";

const navItems = [
  {
    label: "Tours",
    sub: "Kenya safaris & holidays",
    href: "/tours",
    Icon: TourIcon,
  },
  {
    label: "Refer & Earn",
    sub: "Referrals & promotions",
    href: "/referrals",
    Icon: GiftIcon,
  },
  {
    label: "Blog",
    sub: "Travel tips & stories",
    href: "/",
    Icon: BookIcon,
  },
  {
    label: "Help",
    sub: "Talk to our support team",
    href: "/contact-us",
    Icon: HeadsetIcon,
  },
];


const Pagemainheader: React.FC = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, loading, openAuth } = useAuth();
  const accountLabel = loading ? "Manage my account" : user?.name?.split(" ")[0] || "My account";

  return (
   <>
      <header className="absolute inset-x-0 top-0 z-50">
        <nav className="mx-auto flex h-[76px] w-full max-w-[1200px] items-center px-5 sm:px-4">
          <Link href="/" className="shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/brand/buupass-wordmark.svg"
              alt="BuuPass"
              width={128}
              height={29}
              className="h-[22px] w-[98px] sm:h-[29px] sm:w-[128px]"
            />
          </Link>

          <ul className="ml-auto flex items-center gap-[18px] lg:gap-4 xl:gap-[22px]">
            {navItems.map(({ label, sub, href, Icon }) => (
              <li key={label} className={label === "Tours" ? "hidden sm:block" : undefined}>
                <a
                  href={href}
                  className="group flex flex-col items-center gap-0 text-white transition-colors duration-150 sm:grid sm:grid-cols-[36px_auto] sm:items-center sm:gap-x-[10px]"
                >
                  <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-white/[0.08] text-[#e2a04b] transition-colors group-hover:bg-white/[0.14]">
                    <Icon className="h-[18px] w-[18px]" />
                  </span>

                  <span className="block text-center leading-4 sm:text-left">
                    <span className="block text-[10px] font-bold text-white sm:text-[13px]">
                      {label}
                    </span>

                    <span className="hidden text-[11px] font-medium text-white/55 xl:block">
                      {sub}
                    </span>
                  </span>
                </a>
              </li>
            ))}

            <li className="ml-1 hidden lg:block">
              <button
                type="button"
                onClick={openAuth}
                className="brand-btn inline-flex h-11 items-center gap-[10px] rounded-[8px] px-2 text-[13px] font-bold text-white shadow-[0_10px_22px_-10px_rgba(207,34,100,0.75)] xl:pr-[18px]"
              >
                <span className="grid h-7 w-7 place-items-center rounded-full bg-white/20">
                  <UserIcon className="h-4 w-4" />
                </span>

                <span className="hidden xl:inline">{accountLabel}</span>
              </button>
            </li>
          </ul>
        </nav>
      </header>
    </>
  );
};

export default Pagemainheader;
