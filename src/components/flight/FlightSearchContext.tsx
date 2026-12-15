"use client";

import { createContext, useContext, useMemo, useState } from "react";
import type { FlightSearchQuery } from "@/types/api";

export interface FlightSearchContextValue {
  from: string;
  to: string;
  tripType: "one-way" | "round-trip";
  departDate: string;
  returnDate: string;
  adults: number;
  children: number;
  infants: number;
  cabinClass: string;
  setFrom: (value: string) => void;
  setTo: (value: string) => void;
  setTripType: (value: "one-way" | "round-trip") => void;
  setDepartDate: (value: string) => void;
  setReturnDate: (value: string) => void;
  setAdults: (value: number) => void;
  setChildren: (value: number) => void;
  setInfants: (value: number) => void;
  setCabinClass: (value: string) => void;
  isDefault: boolean;
}

const DEFAULT_FROM = "Nairobi (NBO)";
const DEFAULT_TO = "Mombasa (MBA)";
const DEFAULT_TRIP_TYPE: "one-way" | "round-trip" = "one-way";
const DEFAULT_DEPART_DATE = "";
const DEFAULT_RETURN_DATE = "";
const DEFAULT_ADULTS = 1;
const DEFAULT_CHILDREN = 0;
const DEFAULT_INFANTS = 0;
const DEFAULT_CABIN_CLASS = "Economy";

const FlightSearchContext = createContext<FlightSearchContextValue | null>(null);

export function FlightSearchProvider({ children: providerChildren }: { children: React.ReactNode }) {
  const [from, setFrom] = useState(DEFAULT_FROM);
  const [to, setTo] = useState(DEFAULT_TO);
  const [tripType, setTripType] = useState<"one-way" | "round-trip">(DEFAULT_TRIP_TYPE);
  const [departDate, setDepartDate] = useState(DEFAULT_DEPART_DATE);
  const [returnDate, setReturnDate] = useState(DEFAULT_RETURN_DATE);
  const [adults, setAdults] = useState(DEFAULT_ADULTS);
  const [children, setChildren] = useState(DEFAULT_CHILDREN);
  const [infants, setInfants] = useState(DEFAULT_INFANTS);
  const [cabinClass, setCabinClass] = useState(DEFAULT_CABIN_CLASS);

  const isDefault =
    from === DEFAULT_FROM &&
    to === DEFAULT_TO &&
    tripType === DEFAULT_TRIP_TYPE &&
    departDate === DEFAULT_DEPART_DATE &&
    returnDate === DEFAULT_RETURN_DATE &&
    adults === DEFAULT_ADULTS &&
    children === DEFAULT_CHILDREN &&
    infants === DEFAULT_INFANTS &&
    cabinClass === DEFAULT_CABIN_CLASS;

  const value = useMemo(
    () => ({
      from,
      to,
      tripType,
      departDate,
      returnDate,
      adults,
      children,
      infants,
      cabinClass,
      setFrom,
      setTo,
      setTripType,
      setDepartDate,
      setReturnDate,
      setAdults,
      setChildren,
      setInfants,
      setCabinClass,
      isDefault,
    }),
    [from, to, tripType, departDate, returnDate, adults, children, infants, cabinClass]
  );

  return <FlightSearchContext.Provider value={value}>{providerChildren}</FlightSearchContext.Provider>;
}

export function useFlightSearch() {
  const context = useContext(FlightSearchContext);
  if (!context) {
    throw new Error("useFlightSearch must be used within FlightSearchProvider");
  }
  return context;
}
