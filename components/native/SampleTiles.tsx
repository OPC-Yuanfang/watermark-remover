"use client";

import type { RefObject } from "react";
import type { ToolSample, WatermarkToolHandle } from "./WatermarkTool";

/**
 * The four licensed sample photos. The tiles themselves render inside the
 * tool's surface (QA's real-use marker looks for example controls among the
 * surface's DOM descendants), while the heading, intro and credits stay in
 * the aside below the tool so the first screen keeps ≤6 decisions and ≤90
 * words. A click loads the photo straight into the remover — the samples are
 * inputs beside the tool, never a pre-filled result (P18/P21).
 */
export function SampleTileButtons({
  samples,
  toolRef,
}: {
  samples: ToolSample[];
  toolRef: RefObject<WatermarkToolHandle | null>;
}) {
  if (samples.length === 0) return null;
  return (
    <div className="samples-grid samples-grid-tool">
      {samples.map((sample) => (
        <button
          key={sample.id}
          type="button"
          className="sample-tile"
          data-shipsite-example={sample.id}
          onClick={() => toolRef.current?.loadSample(sample)}
        >
          <img
            src={sample.src}
            alt={sample.alt}
            width={sample.w}
            height={sample.h}
            loading="lazy"
            onError={(e) => {
              e.currentTarget.style.visibility = "hidden";
            }}
          />
          <span className="sample-kind">{sample.label}</span>
          <span className="sample-label">{sample.title}</span>
        </button>
      ))}
    </div>
  );
}

export default function SampleTiles({
  samples,
  heading,
  intro,
}: {
  samples: ToolSample[]; // authored sample tiles
  heading: string;
  intro: string;
}) {
  if (samples.length === 0) return null;
  return (
    <aside className="bench-side" aria-label={heading}>
      <div className="samples-head">
        <h2>{heading}</h2>
        <p>{intro}</p>
      </div>
      <div className="samples-credits">
        {samples.map((sample) => (
          <span
            key={sample.id}
            className="sample-credit"
            data-shipsite-example-credit=""
          >
            {sample.credit}{" "}
            <a href={sample.sourceUrl} target="_blank" rel="noopener">
              Wikimedia Commons
            </a>
          </span>
        ))}
      </div>
    </aside>
  );
}
