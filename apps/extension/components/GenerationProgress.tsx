import React from "react";
import { Brain } from "lucide-react";

const stages = [
  "Collecting materials",
  "Extracting content",
  "Identifying key concepts",
  "Writing your guide",
  "Checking citations",
] as const;

export function GenerationProgress({
  stage,
  resourceCount,
  onCancel,
}: {
  stage: (typeof stages)[number];
  resourceCount: number;
  onCancel: () => void;
}) {
  const index = stages.indexOf(stage);
  return (
    <section className="progress" aria-label="Guide generation">
      <Brain />
      <h1>Building your guide</h1>
      <p>
        {resourceCount} selected{" "}
        {resourceCount === 1 ? "resource" : "resources"}
      </p>
      <p role="status">{stage}</p>
      <progress
        aria-label="Completed stages"
        value={index}
        max={stages.length}
      />
      <ol>
        {stages.map((label, i) => (
          <li key={label} aria-current={i === index ? "step" : undefined}>
            {i < index ? "✓ " : ""}
            {label}
          </li>
        ))}
      </ol>
      <button onClick={onCancel}>Cancel</button>
    </section>
  );
}
