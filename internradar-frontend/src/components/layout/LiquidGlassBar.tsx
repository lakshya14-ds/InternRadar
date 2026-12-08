"use client";

import { useEffect, useState } from "react";
import { clsx } from "clsx";

const REFRACTION_FILTER_ID = "ir-liquid-edge";

function supportsRefraction(): boolean {
  if (!globalThis.CSS?.supports("backdrop-filter", `url(#${REFRACTION_FILTER_ID})`)) return false;
  // URL-backed refraction is enabled for Chromium. Other engines keep the CSS frost layer.
  const userAgentData = (navigator as Navigator & {
    userAgentData?: { brands?: { brand: string }[] };
  }).userAgentData;
  return userAgentData?.brands?.some(({ brand }) => brand === "Chromium") ?? /Chrom(e|ium)\//.test(navigator.userAgent);
}

function RefractionDefs() {
  return (
    <svg aria-hidden="true" width="0" height="0" style={{ position: "absolute" }}>
      <defs>
        <filter
          id={REFRACTION_FILTER_ID}
          x="0%"
          y="0%"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.018 0.045"
            numOctaves="1"
            seed="7"
            stitchTiles="stitch"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="12"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
}

export function LiquidGlassBar({ frost = true, refract = false }: { frost?: boolean; refract?: boolean }) {
  const [refraction, setRefraction] = useState(false);

  useEffect(() => {
    if (refract) setRefraction(supportsRefraction());
  }, [refract]);

  return (
    <>
      {refraction ? <RefractionDefs /> : null}
      <span
        aria-hidden="true"
        className={clsx("glassbar-bg", (frost || refraction) && "glassbar-frost", refraction && "glassbar-refract")}
      />
    </>
  );
}
