"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

interface HotelBookingDockProps {
  children?: ReactNode;
  className?: string;
}

export default function HotelBookingDock({
  children,
  className,
}: HotelBookingDockProps) {
  const [stuck, setStuck] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => {
      const element = wrapRef.current;
      if (!element) return;
      setStuck(element.getBoundingClientRect().top <= 64);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      id="hotel-booking-dock"
      ref={wrapRef}
      className={`${className ?? ""} ${stuck ? "dock-is-stuck" : ""}`}
    >
      {children}
    </div>
  );
}
