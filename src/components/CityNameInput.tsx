"use client";

import { useId } from "react";
import { findCityByName } from "@/lib/cities";
import type { City } from "@/types/api";

/**
 * A city field that accepts any name: start typing to pick an existing city from the suggestions,
 * or type a new one and it is added when the form is saved.
 */
export default function CityNameInput({
  value,
  onChange,
  cities,
  placeholder = "Type or choose a city",
  className,
  required,
}: {
  value: string;
  onChange: (value: string) => void;
  cities: City[];
  placeholder?: string;
  className: string;
  required?: boolean;
}) {
  const listId = useId();
  const match = findCityByName(cities, value);
  const typed = value.trim().length > 0;

  return (
    <>
      <input
        type="text"
        list={listId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        maxLength={60}
        required={required}
        className={className}
      />
      <datalist id={listId}>
        {cities.map((city) => (
          <option key={city.id} value={city.name}>
            {city.county ?? city.country}
          </option>
        ))}
      </datalist>
      {typed && (
        <p className={`mt-1 text-[11px] font-semibold ${match ? "text-[#64748b]" : "text-[#b45309]"}`}>
          {match
            ? `${match.name}${match.county ? `, ${match.county}` : ""}`
            : `“${value.trim()}” is a new city. It will be added when you save.`}
        </p>
      )}
    </>
  );
}
