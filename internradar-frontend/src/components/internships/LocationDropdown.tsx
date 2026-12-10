"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { locationSearchText } from "@/lib/location-filter";

type Option = { label: string; value: string; aliases?: string[] };

export function LocationDropdown({ options, value }: { options: Option[]; value: string }) {
  const id = useId();
  const [selected, setSelected] = useState(value);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const locationField = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const words = locationSearchText(query).split(" ").filter(Boolean);
  const matches = options.filter((option) =>
    [option.label, ...(option.aliases ?? [])].some((term) => words.every((word) => locationSearchText(term).includes(word)))
  );
  const label = options.find((option) => option.value === selected)?.label ?? selected;

  useEffect(() => {
    if (active >= 0) list.current?.children.item(active)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  useEffect(() => {
    const form = locationField.current?.form;
    if (!form) return;
    function resetLocation() {
      setSelected(value);
      setOpen(false);
    }
    form.addEventListener("reset", resetLocation);
    return () => form.removeEventListener("reset", resetLocation);
  }, [value]);

  function show() {
    if (open) return;
    setQuery("");
    setActive(-1);
    setOpen(true);
  }

  function choose(option: Option) {
    setOpen(false);
    if (option.value === selected) return;
    flushSync(() => setSelected(option.value));
    locationField.current?.form?.requestSubmit();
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
    <div className="relative min-w-0 space-y-1 text-sm font-medium" onBlur={() => setOpen(false)}>
      <label htmlFor={id}>Location</label>
      <div className="relative">
        <input ref={locationField} type="hidden" name="location" value={selected} />
        <input
          id={id} role="combobox" type="text" autoComplete="off"
          aria-expanded={open} aria-autocomplete="list" aria-controls={`${id}-options`}
          aria-activedescendant={open && matches[active] ? `${id}-option-${active}` : undefined}
          className="discovery-field min-h-11 w-full rounded-lg py-2 pl-3 pr-8 text-base text-ink placeholder:text-mist md:text-sm"
          placeholder="Search locations"
          value={open ? query : label}
          onFocus={show} onClick={show} onKeyDown={handleKey}
          onChange={(event) => { setOpen(true); setQuery(event.target.value); setActive(0); }}
        />
        <ChevronDown aria-hidden="true" strokeWidth={1.5} className="pointer-events-none absolute right-2 top-3.5 size-4 text-mist" />
      </div>
      <ul id={`${id}-options`} ref={list} role="listbox" aria-label="Locations" hidden={!open}
        className="absolute inset-x-0 z-20 max-h-56 overflow-y-auto rounded-lg border border-line bg-raised py-1 shadow-lg">
        {matches.map((option, index) => (
          <li key={option.value} id={`${id}-option-${index}`} role="option" aria-selected={option.value === selected}
            className={`min-h-11 cursor-pointer break-words px-3 py-3 text-ink hover:bg-white/5 ${index === active ? "bg-action/15" : ""} ${option.value === selected ? "font-semibold text-action" : ""}`}
            onMouseDown={(event) => event.preventDefault()} onClick={() => choose(option)}>
            {option.label}
          </li>
        ))}
      </ul>
      {open && !matches.length ? (
        <p role="status" className="absolute inset-x-0 z-20 rounded-lg border border-line bg-raised px-3 py-2 text-mist">No locations match</p>
      ) : null}
    </div>
  );
}
