"use client";

import type { RefObject } from "react";
import type { ToolSample, WatermarkToolHandle } from "./WatermarkTool";

/**
 * The four licensed sample photos, shown beside the tool on the first screen
 * (approved design: 示例样张放在工具旁). A click loads the photo straight into
 * the remover — the samples are inputs beside the tool, never a pre-filled
 * result (P18/P21).
 */
export default function SampleTiles({
  samples,
  toolRef,
  heading,
  intro,
  loadLabel,
}: {
  samples: ToolSample[];
  toolRef: RefObject<WatermarkToolHandle | null>;
  heading: string;
  intro: string;
  loadLabel: string;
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
            <span className="sample-credit" data-shipsite-example-credit="">
              {sample.credit}
            </span>
            <span className="visually-hidden">{loadLabel}</span>
          </button>
        ))}
      </div>
    </aside>
  );
}
