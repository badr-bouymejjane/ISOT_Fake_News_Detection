
import { useState } from "react";
import {
  useMutation,
  useQuery,
} from "@tanstack/react-query";
import {
  FlaskConical,
  LoaderCircle,
  Info,
  Check,
} from "lucide-react";

import { api, apiConfigured } from "../services/api";
import type {
  ResearchTransformation,
  ResearchTransformInput,
  WorkspaceMode,
} from "../types";

import { Button } from "./ui/button";
import { Select } from "./ui/select";


interface ResearchTransformPanelProps {
  text: string;
  mode: WorkspaceMode;
  disabled?: boolean;
  onApply: (text: string) => void;
}


export function ResearchTransformPanel({
  text,
  mode,
  disabled = false,
  onApply,
}: ResearchTransformPanelProps) {

  const [transformation, setTransformation] =
    useState<ResearchTransformation>("remove_source");

  const liveReady = mode === "live" && apiConfigured;

  const transformations = useQuery({
    queryKey: ["live", "research-transformations"],
    queryFn: api.getResearchTransformations,
    enabled: liveReady,
    retry: false,
  });

  const experiment = useMutation({
    mutationFn: (input: ResearchTransformInput) =>
      api.transformArticle(input),
  });

  const result = experiment.data;

  const currentResult =
    result &&
    result.originalText === text &&
    result.transformation === transformation;

  const selectedTransformation =
    transformations.data?.find(
      (item) => item.id === transformation,
    );

  const canPreview =
    liveReady &&
    !disabled &&
    !experiment.isPending &&
    Boolean(selectedTransformation) &&
    Boolean(text.trim()) &&
    text.length <= 100000;

  function runTransformation() {

    if (!canPreview) return;

    experiment.mutate({
      text,
      transformation,
      seed: 42,
    });
  }

  function applyTransformation() {

    if (
      !currentResult ||
      !result ||
      !result.changed ||
      disabled ||
      !liveReady
    ) {
      return;
    }

    onApply(result.transformedText);
    experiment.reset();
  }

  return (
    <section
      style={{
        border: "1px solid var(--border, #dce2d8)",
        borderRadius: 12,
        padding: 20,
        margin: "20px 0",
        display: "grid",
        gap: 16,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
        }}
      >
        <FlaskConical size={20} />
        <h3>Backend-powered transformations</h3>
      </div>

      <p>
        Preview controlled text changes before running
        a model comparison. No predictions are generated
        by this tool.
      </p>

      {!liveReady ? (
        <div className="lab-purpose-note">
          <Info size={17} />
          <p>
            Switch to Live API mode and connect FastAPI
            to use backend transformations.
            Local experiments remain available below.
          </p>
        </div>
      ) : (
        <>
          {transformations.isPending && (
            <p>Loading available experiments...</p>
          )}

          {transformations.isError && (
            <div role="alert">
              <p>
                {transformations.error instanceof Error
                  ? transformations.error.message
                  : "Could not load transformations."}
              </p>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => transformations.refetch()}
              >
                Retry
              </Button>
            </div>
          )}

          {transformations.data &&
            transformations.data.length > 0 && (
              <>
                <label className="field-label">
                  Choose a transformation
                </label>

                <Select
                  label="Choose research transformation"
                  value={transformation}
                  onValueChange={(value) => {
                    setTransformation(
                      value as ResearchTransformation,
                    );
                    experiment.reset();
                  }}
                  options={transformations.data.map(
                    (item) => ({
                      value: item.id,
                      label: item.name,
                    }),
                  )}
                />

                {selectedTransformation && (
                  <p>
                    {selectedTransformation.description}
                  </p>
                )}

                {transformation === "shuffle_sentences" && (
                  <p>
                    Reproducibility seed: 42
                  </p>
                )}

                <Button
                  onClick={runTransformation}
                  disabled={!canPreview}
                >
                  {experiment.isPending ? (
                    <>
                      <LoaderCircle size={16} />
                      Transforming...
                    </>
                  ) : (
                    <>
                      <FlaskConical size={16} />
                      Preview transformation
                    </>
                  )}
                </Button>
              </>
            )}

          {experiment.isError && (
            <div role="alert">
              {experiment.error instanceof Error
                ? experiment.error.message
                : "Transformation failed."}
            </div>
          )}

          {currentResult && result && (
            <div
              style={{
                display: "grid",
                gap: 16,
              }}
            >
              <div className="lab-purpose-note">
                <Check size={17} />
                <p>
                  {result.changed
                    ? "Transformation completed successfully."
                    : "This transformation did not change the text."}
                </p>
              </div>

              <div>
                <label className="field-label">
                  Transformed text
                </label>

                <div
                  style={{
                    border: "1px solid var(--border, #dce2d8)",
                    borderRadius: 8,
                    padding: 14,
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                    maxHeight: 280,
                    overflowY: "auto",
                  }}
                >
                  {result.transformedText}
                </div>
              </div>

              <div style={{ overflowX: "auto" }}>
                <table
                  style={{
                    width: "100%",
                    textAlign: "left",
                    borderCollapse: "collapse",
                  }}
                >
                  <thead>
                    <tr>
                      <th>Feature</th>
                      <th>Before</th>
                      <th>After</th>
                    </tr>
                  </thead>

                  <tbody>
                    <tr>
                      <td>Words</td>
                      <td>
                        {result.originalStatistics.words}
                      </td>
                      <td>
                        {result.transformedStatistics.words}
                      </td>
                    </tr>

                    <tr>
                      <td>Characters</td>
                      <td>
                        {result.originalStatistics.characters}
                      </td>
                      <td>
                        {result.transformedStatistics.characters}
                      </td>
                    </tr>

                    <tr>
                      <td>Sentences</td>
                      <td>
                        {result.originalStatistics.sentences}
                      </td>
                      <td>
                        {result.transformedStatistics.sentences}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <p>
                Word difference: {result.wordDifference}
                {" | "}
                Character difference:
                {" "}
                {result.characterDifference}
              </p>

              <Button
                variant="secondary"
                onClick={applyTransformation}
                disabled={!result.changed || disabled}
              >
                <Check size={16} />
                Apply to modified article
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
