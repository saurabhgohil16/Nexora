import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ContextualHelp } from "@/components/onboarding/ContextualHelp";
import {
  BrainCircuit,
  Download,
  Play,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { GlassSelect } from "@/components/ui/GlassSelect";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { SquashSegmentedToggle } from "@/components/ui/SquashSegmentedToggle";
import { useWorkspace } from "@/context/WorkspaceContext";
import { datasetService } from "@/services/datasetService";
import { mlService } from "@/services/mlService";
import type { MLModelItem, MLPredictResponse, MLTaskType } from "@/types/ml";
import { formatDate } from "@/utils/format";

const ALGORITHMS: Record<MLTaskType, { value: string; label: string }[]> = {
  regression: [
    { value: "linear_regression", label: "Linear Regression" },
    { value: "decision_tree_regressor", label: "Decision Tree Regressor" },
    { value: "random_forest_regressor", label: "Random Forest Regressor" },
  ],
  classification: [
    { value: "logistic_regression", label: "Logistic Regression" },
    { value: "decision_tree_classifier", label: "Decision Tree Classifier" },
    { value: "random_forest_classifier", label: "Random Forest Classifier" },
  ],
};

export function PredictiveAnalyticsPage() {
  const { activeWorkspace } = useWorkspace();
  const queryClient = useQueryClient();

  const canEdit =
    activeWorkspace?.role === "owner" ||
    activeWorkspace?.role === "admin" ||
    activeWorkspace?.role === "editor";

  const [tab, setTab] = useState<"train" | "experiments" | "predict">("train");

  // Training state
  const [datasetId, setDatasetId] = useState("");
  const [modelName, setModelName] = useState("");
  const [taskType, setTaskType] = useState<MLTaskType>("regression");
  const [algorithm, setAlgorithm] = useState("linear_regression");
  const [targetColumn, setTargetColumn] = useState("");
  const [featureColumns, setFeatureColumns] = useState<string[]>([]);
  const [testSize, setTestSize] = useState(0.2);
  const [randomState, setRandomState] = useState(42);
  const [training, setTraining] = useState(false);
  const [trainError, setTrainError] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<MLModelItem | null>(null);

  // Prediction state
  const [predictModelId, setPredictModelId] = useState("");
  const [predictInputs, setPredictInputs] = useState<Record<string, string>>(
    {}
  );
  const [predictResult, setPredictResult] = useState<MLPredictResponse | null>(
    null
  );
  const [predictError, setPredictError] = useState<string | null>(null);
  const [predicting, setPredicting] = useState(false);

  const { data: datasetList } = useQuery({
    queryKey: ["datasets-ready", activeWorkspace?.id],
    queryFn: () =>
      datasetService.list(activeWorkspace!.id, {
        status: "ready",
        page_size: 100,
      }),
    enabled: Boolean(activeWorkspace?.id),
  });
  const readyDatasets = datasetList?.items || [];

  useEffect(() => {
    if (!datasetId && readyDatasets.length > 0) {
      setDatasetId(readyDatasets[0].id);
    }
  }, [readyDatasets, datasetId]);

  const { data: detail } = useQuery({
    queryKey: ["dataset-detail", activeWorkspace?.id, datasetId],
    queryFn: () => datasetService.detail(activeWorkspace!.id, datasetId),
    enabled: Boolean(activeWorkspace?.id && datasetId),
  });
  const columns = detail?.schema_json || [];

  useEffect(() => {
    if (columns.length > 1 && !targetColumn) {
      const last = columns[columns.length - 1].name;
      setTargetColumn(last);
      setFeatureColumns(columns.slice(0, -1).map((c) => c.name));
    }
  }, [columns, targetColumn]);

  const { data: models = [], isLoading: modelsLoading } = useQuery({
    queryKey: ["ml-models", activeWorkspace?.id],
    queryFn: () => mlService.listModels(activeWorkspace!.id),
    enabled: Boolean(activeWorkspace?.id),
    refetchInterval: (q) =>
      q.state.data?.some(
        (m) => m.status === "pending" || m.status === "training"
      )
        ? 2500
        : false,
  });

  const readyModels = models.filter((m) => m.status === "ready");

  useEffect(() => {
    if (!predictModelId && readyModels.length > 0) {
      setPredictModelId(readyModels[0].id);
    }
  }, [readyModels, predictModelId]);

  const activePredictModel =
    readyModels.find((m) => m.id === predictModelId) || null;

  const toggleFeature = (col: string) => {
    setFeatureColumns((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
    );
  };

  const handleTrain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace || !datasetId) return;
    setTrainError(null);
    setTraining(true);
    try {
      const trained = await mlService.trainModel(activeWorkspace.id, {
        dataset_id: datasetId,
        name: modelName,
        task_type: taskType,
        algorithm,
        target_column: targetColumn,
        feature_columns: featureColumns,
        test_size: testSize,
        random_state: randomState,
      });
      await queryClient.invalidateQueries({
        queryKey: ["ml-models", activeWorkspace.id],
      });
      setSelectedModel(trained);
      setTab("experiments");
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail || "Model training failed";
      setTrainError(msg);
    } finally {
      setTraining(false);
    }
  };

  const handlePredict = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace || !activePredictModel) return;
    setPredictError(null);
    setPredicting(true);
    try {
      const record: Record<string, unknown> = {};
      for (const feat of activePredictModel.feature_schema) {
        record[feat.name] = predictInputs[feat.name] ?? "";
      }
      const res = await mlService.predict(
        activeWorkspace.id,
        activePredictModel.id,
        [record]
      );
      setPredictResult(res);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail || "Prediction failed";
      setPredictError(msg);
    } finally {
      setPredicting(false);
    }
  };

  const downloadPredictionJson = () => {
    if (!predictResult) return;
    const blob = new Blob([JSON.stringify(predictResult, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${predictResult.model_name.toLowerCase().replace(/\s+/g, "_")}_prediction.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div data-tour="ml-header" className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[28px] font-semibold tracking-tight text-white">
              Predictive Analytics &amp; ML
            </h1>
            <ContextualHelp
              title="Predictive Analytics (Scikit-learn)"
              purpose="Train regression (Linear, Decision Tree, Random Forest) and classification (Logistic, Decision Tree, Random Forest) models with leak-free preprocessing."
              whenToUse="Use on cleaned datasets to predict numerical targets or classify categories, inspect metrics, and run live predictions."
              academySlug="predictive-analytics-guide"
            />
          </div>
          <p className="text-sm text-slate-400">
            Train leak-free Scikit-learn models, inspect evaluation metrics, and
            generate validated predictions.
          </p>
        </div>

        <SquashSegmentedToggle
          ariaLabel="Predictive ML section"
          layoutId="ml-section-tabs"
          size="md"
          value={tab}
          onChange={setTab}
          options={[
            { value: "train", label: "Train Model" },
            { value: "experiments", label: `Experiments (${models.length})` },
            { value: "predict", label: "Predict" },
          ]}
        />
      </div>

      {/* TAB 1: Train Model */}
      {tab === "train" && (
        <Card className="p-6">
          <div className="flex items-center gap-2">
            <BrainCircuit className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">
              Configure Training Pipeline
            </h2>
          </div>

          {trainError && (
            <div className="mt-4 rounded-xl bg-rose-500/15 px-4 py-2.5 text-xs font-medium text-rose-200">
              {trainError}
            </div>
          )}

          <form onSubmit={handleTrain} className="mt-5 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-200">
                  Model Name
                </label>
                <input
                  type="text"
                  required
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  placeholder="NEXORA Predictive Model"
                  className="mt-1.5 h-10 w-full rounded-[10px] border border-white/15 px-3.5 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-200">
                  Dataset
                </label>
                <GlassSelect
                  ariaLabel="Dataset"
                  value={datasetId}
                  onChange={(val) => {
                    setDatasetId(val);
                    setTargetColumn("");
                    setFeatureColumns([]);
                  }}
                  className="mt-1.5"
                  options={readyDatasets.map((ds) => ({
                    value: ds.id,
                    label: `${ds.name} (v${ds.current_version})`,
                  }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-200">
                  Prediction Task
                </label>
                <GlassSelect
                  ariaLabel="Prediction Task"
                  value={taskType}
                  onChange={(val) => {
                    const next = val as MLTaskType;
                    setTaskType(next);
                    setAlgorithm(ALGORITHMS[next][0].value);
                  }}
                  className="mt-1.5"
                  options={[
                    { value: "regression", label: "Regression" },
                    { value: "classification", label: "Classification" },
                  ]}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-200">
                  Algorithm
                </label>
                <GlassSelect
                  ariaLabel="Algorithm"
                  value={algorithm}
                  onChange={setAlgorithm}
                  className="mt-1.5"
                  options={ALGORITHMS[taskType].map((a) => ({
                    value: a.value,
                    label: a.label,
                  }))}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-200">
                  Target Column
                </label>
                <GlassSelect
                  ariaLabel="Target Column"
                  value={targetColumn}
                  onChange={(t) => {
                    setTargetColumn(t);
                    setFeatureColumns((prev) => prev.filter((c) => c !== t));
                  }}
                  className="mt-1.5"
                  options={columns.map((c) => ({
                    value: c.name,
                    label: `${c.name} (${c.semantic_type})`,
                  }))}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-200">
                Feature Columns ({featureColumns.length} selected)
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1.5 rounded-[10px] border border-white/10 bg-white/[0.055] p-3">
                {columns
                  .filter((c) => c.name !== targetColumn)
                  .map((c) => {
                    const active = featureColumns.includes(c.name);
                    return (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => toggleFeature(c.name)}
                        className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                          active
                            ? "bg-[#10B981] text-[#032218] font-semibold"
                            : "border border-white/15 bg-white/[0.04] text-slate-200"
                        }`}
                      >
                        {c.name}
                      </button>
                    );
                  })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-200">
                  Test Split Ratio: {Math.round(testSize * 100)}%
                </label>
                <input
                  type="range"
                  min={0.1}
                  max={0.4}
                  step={0.05}
                  value={testSize}
                  onChange={(e) => setTestSize(Number(e.target.value))}
                  className="mt-2 w-full accent-emerald-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-200">
                  Random Seed
                </label>
                <input
                  type="number"
                  min={0}
                  value={randomState}
                  onChange={(e) => setRandomState(Number(e.target.value))}
                  className="mt-1.5 h-10 w-full rounded-[10px] border border-white/15 px-3.5 text-sm font-mono"
                />
              </div>
            </div>

            {canEdit && (
              <Button
                type="submit"
                variant="primary"
                disabled={training || !datasetId || featureColumns.length === 0}
              >
                {training ? (
                  <GlobalLoader
                    mode="inline"
                    size="sm"
                    tone="inverse"
                    message="Training Model..."
                  />
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Train Model
                  </>
                )}
              </Button>
            )}
          </form>
        </Card>
      )}

      {/* TAB 2: Experiment History & Metrics */}
      {tab === "experiments" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="overflow-hidden p-0 lg:col-span-7">
            <div className="border-b border-white/10 px-5 py-3.5">
              <h2 className="text-base font-semibold text-white">
                Experiment History
              </h2>
            </div>

            {modelsLoading ? (
              <GlobalLoader
                mode="section"
                message="Loading trained models..."
              />
            ) : models.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No models trained yet.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.08]">
                {models.map((m) => (
                  <div
                    key={m.id}
                    onClick={() => setSelectedModel(m)}
                    className={`flex cursor-pointer items-center justify-between px-5 py-3.5 transition-colors hover:bg-white/[0.06] ${
                      selectedModel?.id === m.id ? "bg-emerald-500/15/60" : ""
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white">
                          {m.name}
                        </span>
                        <Badge
                          variant={
                            m.status === "ready"
                              ? "success"
                              : m.status === "failed"
                                ? "danger"
                                : "info"
                          }
                          className="capitalize"
                        >
                          {m.status}
                        </Badge>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                        {m.algorithm} • target: {m.target_column} • v
                        {m.dataset_version} • {formatDate(m.created_at)}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      {m.metrics && (
                        <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums">
                          {m.task_type === "regression"
                            ? `R² ${m.metrics.r2_score}`
                            : `Acc ${m.metrics.accuracy}`}
                        </span>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation();
                            if (!activeWorkspace) return;
                            await mlService.deleteModel(activeWorkspace.id, m.id);
                            if (selectedModel?.id === m.id) setSelectedModel(null);
                            await queryClient.invalidateQueries({
                              queryKey: ["ml-models", activeWorkspace.id],
                            });
                          }}
                          className="rounded-lg p-1.5 text-rose-200 hover:bg-[#FEE2E2]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 lg:col-span-5">
            <h2 className="text-base font-semibold text-white">
              Evaluation Metrics
            </h2>
            {!selectedModel ? (
              <p className="mt-3 text-xs text-slate-400">
                Select a model from the experiment list to inspect metrics.
              </p>
            ) : selectedModel.status === "failed" ? (
              <div className="mt-4 rounded-xl bg-rose-500/15 p-4 text-xs text-rose-200">
                {selectedModel.error_message}
              </div>
            ) : !selectedModel.metrics ? (
              <GlobalLoader mode="section" message="Training in progress..." />
            ) : (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  {Object.entries(selectedModel.metrics)
                    .filter(
                      ([k]) => k !== "confusion_matrix" && k !== "roc_auc_note"
                    )
                    .map(([k, v]) => (
                      <div
                        key={k}
                        className="rounded-xl border border-white/10 bg-white/[0.055] p-3"
                      >
                        <p className="text-[11px] font-semibold uppercase text-slate-400">
                          {k.replace("_", " ")}
                        </p>
                        <p className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                          {v !== null && v !== undefined ? String(v) : "N/A"}
                        </p>
                      </div>
                    ))}
                </div>

                {typeof selectedModel.metrics.roc_auc_note === "string" && (
                  <p className="text-xs text-slate-400">
                    Note: {selectedModel.metrics.roc_auc_note}
                  </p>
                )}

                {Boolean(selectedModel.metrics.confusion_matrix) && (
                  <div>
                    <p className="text-xs font-semibold text-slate-200">
                      Confusion Matrix
                    </p>
                    <pre className="mt-1.5 overflow-x-auto rounded-xl bg-white/[0.04] p-3 font-mono text-xs text-emerald-200">
                      {JSON.stringify(
                        selectedModel.metrics.confusion_matrix,
                        null,
                        2
                      )}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 3: Prediction Interface */}
      {tab === "predict" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="space-y-4 p-6 lg:col-span-6">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-400" />
              <h2 className="text-base font-semibold text-white">
                Prediction Inputs
              </h2>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-200">
                Select Trained Model
              </label>
              <GlassSelect
                ariaLabel="Select Trained Model"
                value={predictModelId}
                onChange={(val) => {
                  setPredictModelId(val);
                  setPredictInputs({});
                  setPredictResult(null);
                }}
                placeholder="No trained models ready"
                className="mt-1.5"
                options={readyModels.map((m) => ({
                  value: m.id,
                  label: `${m.name} (${m.algorithm})`,
                }))}
              />
            </div>

            {predictError && (
              <div className="rounded-xl bg-rose-500/15 px-4 py-2.5 text-xs font-medium text-rose-200">
                {predictError}
              </div>
            )}

            {activePredictModel && (
              <form onSubmit={handlePredict} className="space-y-3">
                {activePredictModel.feature_schema.map((feat) => (
                  <div key={feat.name}>
                    <label className="block text-xs font-semibold text-slate-200">
                      {feat.name}{" "}
                      <span className="font-mono text-[10px] text-slate-400">
                        ({feat.semantic_type})
                      </span>
                    </label>
                    <input
                      type={feat.semantic_type === "numeric" ? "number" : "text"}
                      step="any"
                      required
                      value={predictInputs[feat.name] || ""}
                      onChange={(e) =>
                        setPredictInputs((prev) => ({
                          ...prev,
                          [feat.name]: e.target.value,
                        }))
                      }
                      className="mt-1 h-9 w-full rounded-[10px] border border-white/15 px-3 text-sm"
                    />
                  </div>
                ))}

                <Button
                  type="submit"
                  variant="primary"
                  disabled={predicting}
                  className="mt-2"
                >
                  {predicting ? (
                    <GlobalLoader
                      mode="inline"
                      size="sm"
                      tone="inverse"
                      message="Predicting..."
                    />
                  ) : (
                    "Generate Prediction"
                  )}
                </Button>
              </form>
            )}
          </Card>

          <Card className="p-6 lg:col-span-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                Prediction Output
              </h2>
              {predictResult && (
                <Button variant="outline" onClick={downloadPredictionJson}>
                  <Download className="h-4 w-4" />
                  Download JSON
                </Button>
              )}
            </div>

            {!predictResult ? (
              <p className="mt-6 text-xs text-slate-400">
                Enter feature values and run prediction to view model output.
              </p>
            ) : (
              <div className="mt-6 space-y-4">
                <div className="rounded-2xl border border-[#0f766e]/25 bg-gradient-to-br from-[#0B191E] to-[#0F172A] p-6 text-white">
                  <span className="text-xs font-medium text-[#CBD5E1]">
                    Predicted {activePredictModel?.target_column}
                  </span>
                  <div className="mt-1 text-3xl font-bold tabular-nums">
                    {String(predictResult.predictions[0]?.prediction)}
                  </div>
                </div>

                {predictResult.predictions[0]?.probabilities && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-200">
                      Class Probabilities
                    </p>
                    {Object.entries(
                      predictResult.predictions[0].probabilities
                    ).map(([cls, prob]) => (
                      <div key={cls} className="space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="font-medium">{cls}</span>
                          <span className="font-mono tabular-nums">
                            {(prob * 100).toFixed(1)}%
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-white/[0.10]">
                          <div
                            className="h-full rounded-full bg-[#10B981]"
                            style={{ width: `${prob * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
