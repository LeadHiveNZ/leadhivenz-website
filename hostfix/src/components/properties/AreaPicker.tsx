"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ServiceArea } from "@config/markets";
import { FieldMessages } from "@/components/forms/Fields";
import { inputClass, labelClass } from "@/components/forms/styles";
import { areaForSuburb } from "@/lib/markets/areas";

/**
 * The property's service area (DECISIONS.md, 2026-11-26), picked from the
 * market's list. It follows the suburb typed in the same form ("suburb") until
 * the owner picks one themselves. "Not sure" leaves it to the suburb on saving.
 */
export function AreaPicker({ areas, defaultValue, suburbField = "suburb", elsewhere = [] }: {
  areas: readonly ServiceArea[]; defaultValue?: string | null; suburbField?: string;
  /** The other towns a property can be saved in. A suburb that belongs to one of them is saved there (src/lib/properties/place.ts). */
  elsewhere?: { name: string; areas: readonly ServiceArea[] }[];
}) {
  const id = useId();
  const ref = useRef<HTMLSelectElement>(null);
  const [value, setValue] = useState(defaultValue ?? "");
  // True once the owner picks an area themselves: from then on the suburb no longer changes it.
  const picked = useRef(false);
  // The other town the typed suburb belongs to, if it is not in this one.
  const [otherTown, setOtherTown] = useState("");

  useEffect(() => {
    const input = ref.current?.form?.elements.namedItem(suburbField);
    if (!(input instanceof HTMLInputElement)) return;
    const follow = () => {
      const here = areaForSuburb(areas, input.value);
      if (!picked.current) setValue(here ?? "");
      const others = here ? [] : elsewhere.filter((town) => areaForSuburb(town.areas, input.value));
      setOtherTown(others.length === 1 ? others[0]!.name : "");
    };
    if (!defaultValue) follow();
    input.addEventListener("input", follow);
    return () => input.removeEventListener("input", follow);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the towns are fixed for the life of the page
  }, [areas, suburbField, defaultValue]);

  if (areas.length === 0) return null;
  const hint = "Tradies choose the areas they cover, and only those who cover this one are offered its jobs. There is no travel charge.";
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        Area
      </label>
      <select
        ref={ref}
        id={id}
        name="area"
        value={value}
        onChange={(event) => {
          picked.current = event.target.value !== "";
          setValue(event.target.value);
        }}
        aria-describedby={`${id}-hint`}
        className={`${inputClass} border-line`}
      >
        <option value="">Not sure</option>
        {areas.map((area) => (
          <option key={area.key} value={area.key}>
            {area.name}
          </option>
        ))}
      </select>
      {otherTown && (
        <p className="mt-1.5 text-sm font-semibold text-brand" role="status">
          That suburb is in {otherTown}. We&rsquo;ll save this property in {otherTown} and pick its area for you.
        </p>
      )}
      <FieldMessages name={id} hint={hint} />
    </div>
  );
}
