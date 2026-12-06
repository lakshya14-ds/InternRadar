"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { locationSearchText } from "@/lib/location-filter";

type Option = { label: string; value: string; aliases?: string[] };

export function LocationDropdown({ options, value }: { options: Option[]; value: string }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const locationField = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const words = locationSearchText(query).split(" ").filter(Boolean);
  const matches = options.filter((option) =>
    [option.label, ...(option.aliases ?? [])].some((term) => words.every((word) => locationSearchText(term).includes(word)))
  );
  const label = options.find((option) => option.value === value)?.label ?? value;

  useEffect(() => {
    if (active >= 0) list.current?.children.item(active)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function show() {
    if (open) return;
    setQuery("");
    setActive(-1);
    setOpen(true);
  }

  function choose(option: Option) {
    const field = locationField.current;
    if (!field?.form) return;
    field.value = option.value;
    field.form.requestSubmit();
    // Restore the applied location if the browser keeps this page in history.
    field.value = value;
    setOpen(false);
  }

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        show();
        setActive(event.key === "ArrowDown" ? 0 : options.length - 1);
      } else if (matches.length) {
        const offset = event.key === "ArrowDown" ? 1 : -1;
        setActive(active < 0 && offset === -1 ? matches.length - 1 : (active + offset + matches.length) % matches.length);
      }
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      const option = matches[active] ?? (matches.length === 1 ? matches[0] : undefined);
      if (option) choose(option);
    }
  }

  return (
    <div className="relative min-w-0 space-y-1.5 text-sm font-medium" onBlur={() => setOpen(false)}>
      <label htmlFor={id}>Location</label>
      <div className="relative">
        <input ref={locationField} type="hidden" name="location" value={value} />
        <input
          id={id} role="combobox" type="text" autoComplete="off"
          aria-expanded={open} aria-autocomplete="list" aria-controls={`${id}-options`}
          aria-activedescendant={open && matches[active] ? `${id}-option-${active}` : undefined}
          className="w-full rounded-lg border border-white/15 bg-[#141120] py-2.5 pl-3 pr-8 text-sm text-white"
          placeholder="Search locations"
          value={open ? query : label}
          onFocus={show} onClick={show} onKeyDown={handleKey}
          onChange={(event) => { setOpen(true); setQuery(event.target.value); setActive(0); }}
        />
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-3 h-4 w-4 text-slate-300" />
      </div>
      <ul id={`${id}-options`} ref={list} role="listbox" aria-label="Locations" hidden={!open}
        className="absolute inset-x-0 z-20 max-h-56 overflow-y-auto rounded-lg border border-white/15 bg-[#141120] py-1 shadow-lg">
        {matches.map((option, index) => (
          <li key={option.value} id={`${id}-option-${index}`} role="option" aria-selected={option.value === value}
            className={`cursor-pointer px-3 py-2 text-slate-100 hover:bg-white/10 ${index === active ? "bg-blue-500/20" : ""} ${option.value === value ? "font-semibold text-blue-200" : ""}`}
            onMouseDown={(event) => event.preventDefault()} onClick={() => choose(option)}>
            {option.label}
          </li>
        ))}
      </ul>
      {open && !matches.length ? (
        <p role="status" className="absolute inset-x-0 z-20 rounded-lg border border-white/15 bg-[#141120] px-3 py-2 text-slate-300">No locations match</p>
      ) : null}
    </div>
  );
}
