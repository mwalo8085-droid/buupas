"use client";

import type { FunctionComponent } from "react";

import {
  BusIcon,
  HotelIcon,
  IconProps,
  PlaneIcon,
  TourIcon,
  TrainIcon,
} from "@/components/icons";

interface ProductNavProps {
  variant?: "dock" | "scroll";
  activeProduct?: string;
}

interface ProductItem {
  label: string;
  Icon: FunctionComponent<IconProps>;
  href: string;
  external: boolean;
  badge?: string;
}

const PRODUCTS: ProductItem[] = [
  {
    label: "Buses",
    Icon: BusIcon,
    href: "/",
    external: false,
  },
  {
    label: "Hotels",
    Icon: HotelIcon,
    href: "/hotels/home",
    badge: "Best Deals",
    external: false,
  },
  {
    label: "Flights",
    Icon: PlaneIcon,
    href: "/flights/",
    external: false,
  },
  {
    label: "Trains",
    Icon: TrainIcon,
    href: "/trainsfrontend/index.html",
    external: false,
  },
  {
    label: "Tours",
    Icon: TourIcon,
    href: "/tours",
    external: false,
  },
];

export default function ProductNav({
  variant = "dock",
  activeProduct = "Buses",
}: ProductNavProps) {
  const isScrollNav = variant === "scroll";

  return (
    <nav
      aria-label="BuuPass products"
      className={
        isScrollNav
          ? "flex h-16 min-w-0 flex-1 items-stretch justify-center gap-0 overflow-x-auto bg-white px-1"
          : "absolute left-1/2 top-[-46px] z-[2] m-0 flex h-[92px] -translate-x-1/2 items-stretch gap-[2px] rounded-[14px] bg-white px-4 py-0 shadow-[0_1px_2px_0_rgba(15,23,42,0.06),0_14px_30px_-16px_rgba(15,23,42,0.32)] max-lg:top-2 max-lg:h-[70px] max-lg:w-[calc(100%-24px)] max-lg:justify-around max-lg:rounded-[18px] max-lg:px-1 max-lg:shadow-none"
      }
    >
      {PRODUCTS.map(
        ({ label, Icon, href, badge, external }) => (
          <a
            key={label}
            href={href}
            aria-current={label === activeProduct ? "page" : undefined}
            target={external ? "_blank" : undefined}
            rel={external ? "noopener" : undefined}
            className={`
              relative
              flex
              ${isScrollNav ? "min-w-[58px] px-2 sm:min-w-[72px] sm:px-[10px]" : "min-w-[96px] px-[14px] max-lg:min-w-0 max-lg:flex-1 max-lg:px-1"}
              flex-col
              items-center
              justify-center
              gap-[6px]
              ${isScrollNav ? "h-16 pt-1" : "pt-[10px] pb-[12px] max-lg:gap-1 max-lg:pt-1 max-lg:pb-1"}

              ${isScrollNav ? "text-[11px] leading-[14px] sm:text-[13px] sm:leading-4" : "text-[14.5px] leading-[17.4px] max-lg:text-[10px] max-lg:leading-3"}
              font-medium
              no-underline
              whitespace-nowrap

              transition-colors
              duration-150

              ${
                label === activeProduct
                  ? "font-extrabold text-[#cf2264]"
                  : "text-[#334155] hover:text-[#cf2264]"
              }
            `}
          >
            <Icon
              className={`
                block
                ${isScrollNav ? "h-7 w-7 sm:h-8 sm:w-8" : "h-9 w-9 max-lg:h-5 max-lg:w-5"}
                overflow-hidden
                transition-[color,transform]
                duration-200
                ${
                  label === activeProduct
                    ? "text-[#cf2264]"
                    : "text-[#1e293b]"
                }
              `}
            />

            <span>{label}</span>

            {badge && (
              <span
                className={`
                  pointer-events-none
                  absolute
                  left-1/2
                  -translate-x-1/2

                  overflow-hidden
                  rounded-full
                  border-[1.6px]
                  border-white

                  bg-[#15803d]
                  px-2

                  text-[9px]
                  font-bold
                  leading-[15px]
                  text-white
                  whitespace-nowrap
                  ${
                    isScrollNav
                      ? "top-0"
                      : "top-[-13px] px-[10px] text-[12.5px] leading-[20px] tracking-[0.125px]"
                  }
                `}
              >
                {badge}
              </span>
            )}
            {isScrollNav && (
              <span
                aria-hidden="true"
                className={`absolute inset-x-2 bottom-0 h-[2px] rounded-t ${
                  label === activeProduct ? "bg-[#cf2264]" : ""
                }`}
              />
            )}
          </a>
        ),
      )}
    </nav>
  );
}
