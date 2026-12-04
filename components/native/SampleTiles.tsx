"use client";

import type { RefObject } from "react";
import type { ToolSample, WatermarkToolHandle } from "./WatermarkTool";

/**
 * The four licensed sample photos, shown below the tool on the home page
 * (QA re-check: first screen keeps ≤6 decisions and ≤90 words). A click loads the photo straight into
 * the remover — the samples are inputs beside the tool, never a pre-filled
 * result (P18/P21).
 */
export default function SampleTiles({
  samples,
  toolRef,
  heading,
  intro,
}: {
  samples: ToolSample[];
  toolRef: RefObject<WatermarkToolHandle | null>;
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
      <div className="samples-grid">
        {samples.map((sample) => (
          <div key={sample.id} className="sample-tile-wrap">
            <button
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
            <span className="sample-credit" data-shipsite-example-credit="">
              {sample.credit}{" "}
              <a href={sample.sourceUrl} target="_blank" rel="noopener">
                Wikimedia Commons
              </a>
            </span>
          </div>
        ))}
      </div>
    </aside>
  );
}
