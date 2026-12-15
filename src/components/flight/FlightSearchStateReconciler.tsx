"use client";

import { useEffect } from "react";
import { useFlightSearch } from "./FlightSearchContext";

interface FlightSearchStateReconcilerProps {
  from: string;
  to: string;
  departDate: string;
  returnDate: string;
  travellers: number;
  childCount: number;
  infants: number;
  cabinClass: string;
  tripType: "one-way" | "round-trip";
}

export function FlightSearchStateReconciler({
  from,
  to,
  departDate,
  returnDate,
  travellers,
  childCount,
  infants,
  cabinClass,
  tripType,
}: FlightSearchStateReconcilerProps) {
  const {
    setFrom,
    setTo,
    setDepartDate,
    setReturnDate,
    setAdults,
    setChildren,
    setInfants,
    setCabinClass,
    setTripType,
  } = useFlightSearch();

  // Stable signature of submitted URL search parameters.
  // When the signature changes (e.g. browser Back/Forward between
  // different search URLs), the effect reseeds the shared context.
  const urlSignature = JSON.stringify({
    from,
    to,
    departDate,
    returnDate,
    travellers,
    childCount,
    infants,
    cabinClass,
    tripType,
  });

  // Seed shared context from submitted URL parameters whenever they change.
  // This is the single authoritative synchronization mechanism; the context
  // provider no longer reads window.location.search directly.
  // Temporary edits made while on the same URL are not overwritten because
  // the signature only changes when the submitted search changes.
  useEffect(() => {
    if (from) setFrom(from);
    if (to) setTo(to);
    if (departDate) setDepartDate(departDate);
    if (returnDate) setReturnDate(returnDate);
    if (travellers) setAdults(travellers);
    setChildren(childCount);
    setInfants(infants);
    if (cabinClass) setCabinClass(cabinClass);
    setTripType(tripType);
  }, [
    urlSignature,
    setFrom,
    setTo,
    setDepartDate,
    setReturnDate,
    setAdults,
    setChildren,
    setInfants,
    setCabinClass,
    setTripType,
    from,
    to,
    departDate,
    returnDate,
    travellers,
    childCount,
    infants,
    cabinClass,
    tripType,
  ]);

  return null;
}
