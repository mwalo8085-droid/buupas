"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";

import {
  DEFAULT_HOTEL_SEARCH,
  HotelSearchDestination,
  HotelSearchErrors,
  HotelSearchState,
  serializeHotelSearchParams,
  validateHotelSearch,
} from "@/lib/hotel-search";

/**
 * Client-side hotel-search state management.
 *
 * Accepts an initial canonical HotelSearchState and exposes immutable state
 * updates plus navigation. All domain logic (parsing, serialization,
 * validation, nationality mapping) is delegated to src/lib/hotel-search.ts;
 * this hook adds no duplicate logic.
 */
export function useHotelSearch(initialState: HotelSearchState) {
  const router = useRouter();

  const [state, setState] = useState<HotelSearchState>(initialState);

  const setDestination = useCallback(
    (destination: HotelSearchDestination | string) => {
      setState((prev) => ({
        ...prev,
        destination:
          typeof destination === "string"
            ? { id: undefined, name: destination }
            : { id: destination.id, name: destination.name },
      }));
    },
    [],
  );

  const setDates = useCallback((checkIn: string, checkOut: string) => {
    setState((prev) => ({
      ...prev,
      checkIn,
      checkOut,
    }));
  }, []);

  const setAdults = useCallback((adults: number) => {
    setState((prev) => ({ ...prev, adults }));
  }, []);

  const setChildren = useCallback((children: number) => {
    setState((prev) => ({ ...prev, children }));
  }, []);

  const setRooms = useCallback((rooms: number) => {
    setState((prev) => ({ ...prev, rooms }));
  }, []);

  const setNationality = useCallback((nationality: string) => {
    setState((prev) => ({ ...prev, nationality }));
  }, []);

  const setPage = useCallback((page: number) => {
    setState((prev) => ({ ...prev, page }));
  }, []);

  const setPageSize = useCallback((pageSize: number) => {
    setState((prev) => ({ ...prev, pageSize }));
  }, []);

  const errors: HotelSearchErrors = validateHotelSearch(state);

  const validate = useCallback((): HotelSearchErrors => {
    return validateHotelSearch(state);
  }, [state]);

  const toUrlParams = useCallback(() => {
    return serializeHotelSearchParams(state);
  }, [state]);

  const submit = useCallback(() => {
    const validationErrors = validateHotelSearch(state);
    const hasError = Object.keys(validationErrors).length > 0;
    if (hasError) return;

    const params = serializeHotelSearchParams(state);
    const query = params.toString();
    router.push(query ? `/hotels/search?${query}` : "/hotels/search");
  }, [router, state]);

  return {
    state,
    setDestination,
    setDates,
    setAdults,
    setChildren,
    setRooms,
    setNationality,
    setPage,
    setPageSize,
    errors,
    validate,
    toUrlParams,
    submit,
    DEFAULT_HOTEL_SEARCH,
  };
}

export type UseHotelSearchReturn = ReturnType<typeof useHotelSearch>;
export type { HotelSearchDestination, HotelSearchState, HotelSearchErrors };

