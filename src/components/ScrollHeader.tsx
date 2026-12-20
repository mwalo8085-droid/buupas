"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookIcon, GiftIcon, HeadsetIcon, UserIcon } from "@/components/icons";
import { useAuth } from "@/components/auth-context";
import ProductNav from "@/components/ProductNav";

export default function ScrollHeader({
  activeProduct = "Buses",
}: {
  activeProduct?: string;
}) {
  const [visible, setVisible] = useState(false);
  const { user, openAuth } = useAuth();

  useEffect(() => {
    const updateVisibility = () => {
      const dock = document.getElementById("booking-dock");
      setVisible(dock !== null && dock.getBoundingClientRect().top <= 64);
    };

    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });

    return () => window.removeEventListener("scroll", updateVisibility);
  }, []);

  return (
    <>
      <nav
        aria-label="Main navigation"
        aria-hidden={!visible}
        inert={!visible}
        className={`fixed inset-x-0 top-0 z-[999] h-16 border-0 bg-white px-[10px] text-[#252a31] shadow-[0_0_2px_0_rgba(37,42,49,0.02),0_2px_4px_0_rgba(37,42,49,0.09)] transition-[opacity,transform,visibility] duration-[240ms] [transition-timing-function:cubic-bezier(0.2,0,0,1)] ${
          visible
            ? "visible translate-y-0 animate-[uw-nav-drop_240ms_cubic-bezier(0.2,0,0,1)] opacity-100"
            : "invisible -translate-y-full opacity-0"
        }`}
      >
        <div className="mx-auto flex h-full max-w-[1200px] items-center gap-2">
          <Link href="/" aria-label="BuuPass home" className="shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/brand/buupass-wordmark.svg"
              alt="BuuPass"
              width={118}
              height={27}
              className="h-auto w-[118px]"
            />
          </Link>

          <ProductNav variant="scroll" activeProduct={activeProduct} />

          <ul className="hidden shrink-0 items-center xl:flex">
            <li className="px-2.5">
              <Link
                href="/referrals"
                tabIndex={visible ? undefined : -1}
                className="flex items-center gap-2 text-[13px] font-bold text-[#0f172a] transition-colors hover:text-brand"
              >
                <GiftIcon className="h-4 w-4" />
                Refer &amp; Earn
              </Link>
            </li>
            <li className="px-2.5">
              <a
                href="https://blog.buupass.com/"
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={visible ? undefined : -1}
                className="flex items-center gap-2 text-[13px] font-bold text-[#0f172a] transition-colors hover:text-brand"
              >
                <BookIcon className="h-4 w-4" />
                Blog
              </a>
            </li>
            <li className="px-2.5">
              <Link
                href="/contact-us"
                tabIndex={visible ? undefined : -1}
                className="flex items-center gap-2 text-[13px] font-bold text-[#0f172a] transition-colors hover:text-brand"
              >
                <HeadsetIcon className="h-4 w-4" />
                Help
              </Link>
            </li>
            <li className="pl-2.5">
              <button
                type="button"
                tabIndex={visible ? undefined : -1}
                onClick={openAuth}
                className="flex h-11 items-center gap-2 rounded-lg px-2 text-[13px] font-bold text-[#0f172a] transition-colors hover:text-brand"
              >
                <UserIcon className="h-4 w-4" />
                {user?.name?.split(" ")[0] || "Manage my account"}
              </button>
            </li>
          </ul>
        </div>
      </nav>
    </>
  );
}
