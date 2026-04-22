/**
 * fixjson.dev — Home Page
 * Design: Dark Workshop — warm charcoal, electric teal, Syne + IBM Plex Mono
 * Layout: Header → Ad → Split pane (input/output) → Schema drawer → How it works → Footer
 */

import { useState, useCallback, useRef, useEffect } from "react";
import { toast } from "sonner";
import {
  Wrench, Copy, Check, Trash2, ChevronDown, ChevronUp,
  AlertTriangle, CheckCircle2, XCircle, Zap, ArrowRight,
  RotateCcw, AlignLeft, Minimize2, SortAsc, Clock, Info
} from "lucide-react";
import { fixJson, prettyPrint, minifyJson, sortKeys, validateSchema, explainError, type FixResult } from "@/lib/jsonFixer";

// ─── Ad Placeholder Component ─────────────────────────────────────────────────
function AdUnit({ size }: { size: "leaderboard" | "rectangle" | "infeed" }) {
  const configs = {
    leaderboard: { w: "100%", h: "90px", label: "Advertisement · 728×90" },
    rectangle:   { w: "300px", h: "250px", label: "Advertisement · 300×250" },
    infeed:      { w: "100%", h: "90px", label: "Advertisement" },
  };
  const c = configs[size];
  return (
    <div
      className="flex items-center justify-center text-xs rounded"
      style={{
        width: c.w, height: c.h, minHeight: c.h,
        background: "oklch(0.18 0.008 55)",
        border: "1px dashed oklch(1 0 0 / 12%)",
        color: "oklch(0.45 0.008 55)",
        fontFamily: "'IBM Plex Mono', monospace",
        letterSpacing: "0.05em",
        flexShrink: 0,
      }}
    >
      {c.label}
    </div>
  );
}

// ─── Fix History Item ─────────────────────────────────────────────────────────
type HistoryItem = { input: string; timestamp: number; fixCount: number };

function useFixHistory() {
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("fixjson_history") || "[]");
    } catch { return []; }
  });

  const addToHistory = useCallback((input: string, fixCount: number) => {
    setHistory(prev => {
      const next = [{ input, timestamp: Date.now(), fixCount }, ...prev].slice(0, 5);
      localStorage.setItem("fixjson_history", JSON.stringify(next));
      return next;
    });
  }, []);

  return { history, addToHistory };
}

// ─── Stats Badge Row ──────────────────────────────────────────────────────────
function StatsBadge({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex flex-col items-center px-3 py-1.5 rounded"
      style={{ background: "oklch(0.22 0.008 55)", border: "1px solid oklch(1 0 0 / 8%)" }}>
      <span className="text-xs" style={{ color: "oklch(0.55 0.008 55)", fontFamily: "'IBM Plex Mono', monospace" }}>{label}</span>
      <span className="text-sm font-semibold" style={{ color: "oklch(0.85 0.005 55)", fontFamily: "'IBM Plex Mono', monospace" }}>{value}</span>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function Home() {
  const [input, setInput] = useState("");
  const [result, setResult] = useState<FixResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [schemaOpen, setSchemaOpen] = useState(false);
  const [schema, setSchema] = useState("");
  const [schemaResult, setSchemaResult] = useState<{ valid: boolean; errors: string[] } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [outputMode, setOutputMode] = useState<"pretty" | "minified" | "sorted">("pretty");
  const outputRef = useRef<HTMLTextAreaElement>(null);
  const { history, addToHistory } = useFixHistory();

  // Keyboard shortcut: Ctrl/Cmd+Enter to fix
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        handleFix();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [input]);

  const handleFix = useCallback(() => {
    if (!input.trim()) {
      toast.error("Paste some JSON first");
      return;
    }
    const res = fixJson(input);
    setResult(res);
    setOutputMode("pretty");
    setSchemaResult(null);
    if (res.success && res.fixes.length > 0) {
      addToHistory(input, res.fixes.length);
      toast.success(`Fixed ${res.fixes.length} issue${res.fixes.length !== 1 ? "s" : ""}`);
    } else if (res.success) {
      toast.success("JSON is already valid — pretty-printed");
    } else {
      toast.error("Could not fully repair — see errors below");
    }
  }, [input, addToHistory]);

  const handleClear = () => {
    setInput("");
    setResult(null);
    setSchemaResult(null);
    setSchema("");
  };

  const getOutputText = () => {
    if (!result?.fixed) return "";
    if (outputMode === "minified") return minifyJson(result.fixed);
    if (outputMode === "sorted") {
      try {
        return JSON.stringify(sortKeys(JSON.parse(result.fixed)), null, 2);
      } catch { return result.fixed; }
    }
    return result.fixed;
  };

  const handleCopy = () => {
    const text = getOutputText();
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleValidateSchema = () => {
    if (!result?.fixed || !schema.trim()) {
      toast.error("Provide both fixed JSON and a schema");
      return;
    }
    const res = validateSchema(result.fixed, schema);
    setSchemaResult(res);
    if (res.valid) toast.success("JSON matches schema");
    else toast.error(`Schema validation failed — ${res.errors.length} error${res.errors.length !== 1 ? "s" : ""}`);
  };

  const loadFromHistory = (item: HistoryItem) => {
    setInput(item.input);
    setResult(null);
    setHistoryOpen(false);
    toast.info("Loaded from history");
  };

  const outputText = getOutputText();
  const statusColor = !result ? "oklch(0.55 0.008 55)"
    : result.isValid ? "oklch(0.72 0.17 145)"
    : "oklch(0.704 0.191 22.216)";

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "oklch(0.145 0.008 55)" }}>

      {/* ── Header ── */}
      <header style={{ borderBottom: "1px solid oklch(1 0 0 / 8%)", background: "oklch(0.16 0.008 55)" }}>
        <div className="container flex items-center justify-between py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-8 h-8 rounded"
              style={{ background: "oklch(0.68 0.15 185 / 15%)", border: "1px solid oklch(0.68 0.15 185 / 30%)" }}>
              <Wrench size={16} style={{ color: "oklch(0.68 0.15 185)" }} />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight" style={{ fontFamily: "'Syne', sans-serif", color: "oklch(0.97 0.003 55)" }}>
                fix<span style={{ color: "oklch(0.68 0.15 185)" }}>json</span>.dev
              </span>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-1">
            <span className="text-xs px-2 py-1 rounded" style={{ background: "oklch(0.68 0.15 185 / 10%)", color: "oklch(0.68 0.15 185)", fontFamily: "'IBM Plex Mono', monospace" }}>
              ⌘ + Enter to fix
            </span>
          </div>
          <p className="text-sm hidden sm:block" style={{ color: "oklch(0.55 0.008 55)", fontFamily: "'IBM Plex Sans', sans-serif" }}>
            Repair malformed JSON from LLMs in one click
          </p>
        </div>
      </header>

      {/* ── Ad — Leaderboard ── */}
      <div className="container py-3 flex justify-center">
        <AdUnit size="leaderboard" />
      </div>

      {/* ── Hero Banner ── */}
      <div className="container mb-4">
        <div className="relative rounded-lg overflow-hidden" style={{ height: "140px" }}>
          <img
            src="https://d2xsxph8kpxj0f.cloudfront.net/310419663031591104/DN9WRwMZUbCsoepRDNoeBG/json-fixer-hero-UNPuLdewwNbUSn68FdkX2e.webp"
            alt="fixjson.dev — Dark Workshop"
            className="w-full h-full object-cover object-center"
            style={{ opacity: 0.7 }}
          />
          <div className="absolute inset-0 flex flex-col justify-center px-8"
            style={{ background: "linear-gradient(90deg, oklch(0.145 0.008 55 / 90%) 0%, oklch(0.145 0.008 55 / 40%) 100%)" }}>
            <h1 className="text-2xl md:text-3xl font-bold mb-1" style={{ fontFamily: "'Syne', sans-serif", color: "oklch(0.97 0.003 55)" }}>
              Fix Broken JSON — Instantly
            </h1>
            <p className="text-sm md:text-base" style={{ color: "oklch(0.75 0.008 55)", fontFamily: "'IBM Plex Sans', sans-serif" }}>
              Paste malformed JSON from any LLM, AI tool, or API. Get it repaired, validated, and formatted in one click.
            </p>
          </div>
        </div>
      </div>

      {/* ── Main Work Area ── */}
      <main className="container flex-1 pb-6">
        <div className="flex flex-col lg:flex-row gap-4" style={{ minHeight: "540px" }}>

          {/* ── Input Pane ── */}
          <div className="flex flex-col gap-3" style={{ flex: "0 0 52%", minWidth: 0 }}>
            {/* Pane header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: "oklch(0.55 0.008 55)", fontFamily: "'Syne', sans-serif" }}>
                  Input
                </span>
                <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: "oklch(0.22 0.008 55)", color: "oklch(0.50 0.008 55)", fontFamily: "'IBM Plex Mono', monospace" }}>
                  {input.length > 0 ? `${input.length} chars` : "empty"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {history.length > 0 && (
                  <button
                    onClick={() => setHistoryOpen(!historyOpen)}
                    className="flex items-center gap-1 text-xs px-2 py-1 rounded transition-colors"
                    style={{ color: "oklch(0.55 0.008 55)", background: "oklch(0.20 0.008 55)", border: "1px solid oklch(1 0 0 / 8%)", fontFamily: "'IBM Plex Mono', monospace" }}
                  >
                    <Clock size={11} />
                    History ({history.length})
                  </button>
                )}
                {input && (
                  <button
                    onClick={handleClear}
                    className="flex items-center gap-1 text-xs px-2 py-1 rounded transition-colors hover:text-red-400"
                    style={{ color: "oklch(0.55 0.008 55)", background: "oklch(0.20 0.008 55)", border: "1px solid oklch(1 0 0 / 8%)" }}
                  >
                    <Trash2 size={11} />
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* History dropdown */}
            {historyOpen && history.length > 0 && (
              <div className="rounded-lg overflow-hidden" style={{ border: "1px solid oklch(1 0 0 / 10%)", background: "oklch(0.18 0.008 55)" }}>
                {history.map((item, i) => (
                  <button
                    key={i}
                    onClick={() => loadFromHistory(item)}
                    className="w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-white/5 transition-colors"
                    style={{ borderBottom: i < history.length - 1 ? "1px solid oklch(1 0 0 / 6%)" : "none", fontFamily: "'IBM Plex Mono', monospace" }}
                  >
                    <span className="truncate mr-3" style={{ color: "oklch(0.70 0.008 55)" }}>
                      {item.input.slice(0, 60).replace(/\n/g, " ")}…
                    </span>
                    <span className="shrink-0" style={{ color: "oklch(0.68 0.15 185)" }}>
                      {item.fixCount} fix{item.fixCount !== 1 ? "es" : ""}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Textarea */}
            <div className="relative flex-1 rounded-lg teal-glow transition-all" style={{ border: "1px solid oklch(1 0 0 / 10%)", background: "oklch(0.13 0.006 55)" }}>
              <textarea
                className="mono w-full h-full resize-none bg-transparent text-sm p-4 outline-none"
                style={{
                  color: "oklch(0.85 0.005 55)",
                  fontFamily: "'IBM Plex Mono', monospace",
                  fontSize: "13px",
                  lineHeight: "1.6",
                  minHeight: "420px",
                  caretColor: "oklch(0.68 0.15 185)",
                }}
                placeholder={`Paste your broken JSON here...\n\nExamples of what gets fixed:\n  {key: 'value', trailing: true,}\n  {"None": None, "flag": True}\n  \`\`\`json\\n{...}\\n\`\`\``}
                value={input}
                onChange={e => setInput(e.target.value)}
                spellCheck={false}
                autoComplete="off"
              />
            </div>

            {/* Fix button */}
            <button
              onClick={handleFix}
              className="flex items-center justify-center gap-2 w-full py-3 rounded-lg font-semibold text-sm transition-all active:scale-[0.98]"
              style={{
                background: "oklch(0.68 0.15 185)",
                color: "oklch(0.10 0.008 55)",
                fontFamily: "'Syne', sans-serif",
                fontSize: "15px",
                letterSpacing: "0.02em",
                boxShadow: "0 0 24px oklch(0.68 0.15 185 / 25%)",
              }}
            >
              <Zap size={16} fill="currentColor" />
              Fix JSON
              <span className="hidden md:inline text-xs opacity-50 ml-2" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>⌘↵</span>
            </button>
          </div>

          {/* ── Output Pane ── */}
          <div className="flex flex-col gap-3" style={{ flex: 1, minWidth: 0 }}>
            {/* Pane header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: "oklch(0.55 0.008 55)", fontFamily: "'Syne', sans-serif" }}>
                  Output
                </span>
                {result && (
                  <span className={`text-xs px-2 py-0.5 rounded font-medium ${result.isValid ? "badge-valid" : "badge-invalid"}`}
                    style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                    {result.isValid ? (result.fixes.length > 0 ? "Fixed" : "Valid") : "Invalid"}
                  </span>
                )}
              </div>
              {result?.isValid && (
                <div className="flex items-center gap-1">
                  {(["pretty", "minified", "sorted"] as const).map(mode => (
                    <button
                      key={mode}
                      onClick={() => setOutputMode(mode)}
                      className="text-xs px-2 py-1 rounded transition-colors capitalize"
                      style={{
                        fontFamily: "'IBM Plex Mono', monospace",
                        background: outputMode === mode ? "oklch(0.68 0.15 185 / 20%)" : "oklch(0.20 0.008 55)",
                        color: outputMode === mode ? "oklch(0.68 0.15 185)" : "oklch(0.55 0.008 55)",
                        border: `1px solid ${outputMode === mode ? "oklch(0.68 0.15 185 / 40%)" : "oklch(1 0 0 / 8%)"}`,
                      }}
                    >
                      {mode === "pretty" ? <AlignLeft size={11} className="inline mr-1" /> : mode === "minified" ? <Minimize2 size={11} className="inline mr-1" /> : <SortAsc size={11} className="inline mr-1" />}
                      {mode}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Output textarea */}
            <div className="relative flex-1 rounded-lg transition-all"
              style={{
                border: `1px solid ${result?.isValid ? "oklch(0.68 0.15 185 / 30%)" : result ? "oklch(0.704 0.191 22.216 / 30%)" : "oklch(1 0 0 / 10%)"}`,
                background: "oklch(0.13 0.006 55)",
                boxShadow: result?.isValid ? "0 0 20px oklch(0.68 0.15 185 / 6%)" : "none",
              }}>
              <textarea
                ref={outputRef}
                readOnly
                className="mono w-full h-full resize-none bg-transparent text-sm p-4 outline-none"
                style={{
                  color: result?.isValid ? "oklch(0.88 0.005 55)" : "oklch(0.75 0.008 55)",
                  fontFamily: "'IBM Plex Mono', monospace",
                  fontSize: "13px",
                  lineHeight: "1.6",
                  minHeight: "420px",
                }}
                placeholder="Fixed JSON will appear here..."
                value={outputText}
              />
              {result?.isValid && outputText && (
                <button
                  onClick={handleCopy}
                  className="absolute top-3 right-3 flex items-center gap-1 text-xs px-2 py-1 rounded transition-all"
                  style={{
                    background: copied ? "oklch(0.72 0.17 145 / 20%)" : "oklch(0.22 0.008 55)",
                    color: copied ? "oklch(0.72 0.17 145)" : "oklch(0.55 0.008 55)",
                    border: `1px solid ${copied ? "oklch(0.72 0.17 145 / 40%)" : "oklch(1 0 0 / 10%)"}`,
                    fontFamily: "'IBM Plex Mono', monospace",
                  }}
                >
                  {copied ? <Check size={11} /> : <Copy size={11} />}
                  {copied ? "Copied!" : "Copy"}
                </button>
              )}
            </div>

            {/* Stats row */}
            {result?.isValid && (
              <div className="flex flex-wrap gap-2">
                <StatsBadge label="keys" value={result.stats.keys} />
                <StatsBadge label="depth" value={result.stats.depth} />
                <StatsBadge label="arrays" value={result.stats.arrays} />
                <StatsBadge label="objects" value={result.stats.objects} />
                <StatsBadge label="size" value={result.stats.size} />
              </div>
            )}

            {/* Fixes applied */}
            {result && result.fixes.length > 0 && (
              <div className="rounded-lg p-3" style={{ background: "oklch(0.68 0.15 185 / 8%)", border: "1px solid oklch(0.68 0.15 185 / 20%)" }}>
                <div className="flex items-center gap-1.5 mb-2">
                  <CheckCircle2 size={13} style={{ color: "oklch(0.68 0.15 185)" }} />
                  <span className="text-xs font-semibold" style={{ color: "oklch(0.68 0.15 185)", fontFamily: "'Syne', sans-serif" }}>
                    {result.fixes.length} fix{result.fixes.length !== 1 ? "es" : ""} applied
                  </span>
                </div>
                <ul className="space-y-1">
                  {result.fixes.map((fix, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-xs" style={{ color: "oklch(0.72 0.008 55)", fontFamily: "'IBM Plex Mono', monospace" }}>
                      <ArrowRight size={10} className="mt-0.5 shrink-0" style={{ color: "oklch(0.68 0.15 185 / 60%)" }} />
                      {fix.description}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Errors */}
            {result && result.errors.length > 0 && (
              <div className="rounded-lg p-3" style={{ background: result.isValid ? "oklch(0.82 0.16 80 / 8%)" : "oklch(0.704 0.191 22.216 / 8%)", border: `1px solid ${result.isValid ? "oklch(0.82 0.16 80 / 25%)" : "oklch(0.704 0.191 22.216 / 25%)"}` }}>
                <div className="flex items-center gap-1.5 mb-2">
                  {result.isValid
                    ? <AlertTriangle size={13} style={{ color: "oklch(0.82 0.16 80)" }} />
                    : <XCircle size={13} style={{ color: "oklch(0.704 0.191 22.216)" }} />}
                  <span className="text-xs font-semibold" style={{ color: result.isValid ? "oklch(0.82 0.16 80)" : "oklch(0.704 0.191 22.216)", fontFamily: "'Syne', sans-serif" }}>
                    {result.isValid ? "Original errors (now fixed)" : "Parse errors"}
                  </span>
                </div>
                {result.errors.slice(0, 1).map((err, i) => (
                  <p key={i} className="text-xs" style={{ color: "oklch(0.72 0.008 55)", fontFamily: "'IBM Plex Mono', monospace", lineHeight: "1.5" }}>
                    {explainError(err.message)}
                  </p>
                ))}
              </div>
            )}
          </div>

          {/* ── Ad — Rectangle (desktop sidebar) ── */}
          <div className="hidden xl:flex flex-col gap-3 shrink-0">
            <AdUnit size="rectangle" />
          </div>
        </div>

        {/* ── Schema Validator Drawer ── */}
        <div className="mt-6 rounded-lg overflow-hidden" style={{ border: "1px solid oklch(1 0 0 / 10%)", background: "oklch(0.16 0.008 55)" }}>
          <button
            onClick={() => setSchemaOpen(!schemaOpen)}
            className="w-full flex items-center justify-between px-5 py-3 transition-colors hover:bg-white/3"
          >
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold" style={{ fontFamily: "'Syne', sans-serif", color: "oklch(0.80 0.005 55)" }}>
                Schema Validator
              </span>
              <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: "oklch(0.22 0.008 55)", color: "oklch(0.50 0.008 55)", fontFamily: "'IBM Plex Mono', monospace" }}>
                optional
              </span>
            </div>
            {schemaOpen ? <ChevronUp size={16} style={{ color: "oklch(0.55 0.008 55)" }} /> : <ChevronDown size={16} style={{ color: "oklch(0.55 0.008 55)" }} />}
          </button>
          {schemaOpen && (
            <div className="px-5 pb-5 flex flex-col gap-3" style={{ borderTop: "1px solid oklch(1 0 0 / 8%)" }}>
              <p className="text-xs pt-3" style={{ color: "oklch(0.55 0.008 55)", fontFamily: "'IBM Plex Sans', sans-serif" }}>
                Paste a JSON Schema to validate your fixed JSON against a structure definition.
              </p>
              <textarea
                className="mono w-full resize-none rounded-lg p-3 text-xs outline-none"
                style={{
                  background: "oklch(0.13 0.006 55)",
                  border: "1px solid oklch(1 0 0 / 10%)",
                  color: "oklch(0.80 0.005 55)",
                  fontFamily: "'IBM Plex Mono', monospace",
                  minHeight: "120px",
                  lineHeight: "1.6",
                }}
                placeholder={`{\n  "type": "object",\n  "required": ["name", "email"],\n  "properties": {\n    "name": { "type": "string" },\n    "email": { "type": "string" }\n  }\n}`}
                value={schema}
                onChange={e => setSchema(e.target.value)}
                spellCheck={false}
              />
              <div className="flex items-center gap-3">
                <button
                  onClick={handleValidateSchema}
                  className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-medium transition-all"
                  style={{
                    background: "oklch(0.68 0.15 185 / 15%)",
                    color: "oklch(0.68 0.15 185)",
                    border: "1px solid oklch(0.68 0.15 185 / 30%)",
                    fontFamily: "'Syne', sans-serif",
                  }}
                >
                  <CheckCircle2 size={14} />
                  Validate Schema
                </button>
                {schemaResult && (
                  <span className={`text-xs font-medium ${schemaResult.valid ? "badge-valid" : "badge-invalid"} px-2 py-1 rounded`}
                    style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                    {schemaResult.valid ? "✓ Valid" : `✗ ${schemaResult.errors.length} error${schemaResult.errors.length !== 1 ? "s" : ""}`}
                  </span>
                )}
              </div>
              {schemaResult && !schemaResult.valid && (
                <ul className="space-y-1">
                  {schemaResult.errors.map((e, i) => (
                    <li key={i} className="text-xs" style={{ color: "oklch(0.704 0.191 22.216)", fontFamily: "'IBM Plex Mono', monospace" }}>
                      · {e}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* ── Ad — In-feed ── */}
        <div className="mt-6">
          <AdUnit size="infeed" />
        </div>

        {/* ── How It Works ── */}
        <section className="mt-10">
          <h2 className="text-xl font-bold mb-6" style={{ fontFamily: "'Syne', sans-serif", color: "oklch(0.90 0.005 55)" }}>
            What Gets Fixed
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { title: "Trailing Commas", code: `{"a": 1, "b": 2,}`, fix: "Removes comma before } or ]", icon: "," },
              { title: "Single Quotes", code: `{'key': 'value'}`, fix: "Converts to double quotes", icon: `"` },
              { title: "Unquoted Keys", code: `{key: "value"}`, fix: "Wraps keys in double quotes", icon: `{}` },
              { title: "Python Literals", code: `{"flag": True, "val": None}`, fix: "Converts True/False/None → true/false/null", icon: "Py" },
              { title: "Markdown Fences", code: "```json\n{...}\n```", fix: "Strips code fence wrappers", icon: "```" },
              { title: "Smart Quotes", code: `{\u201Ckey\u201D: \u201Cvalue\u201D}`, fix: "Replaces curly/smart quotes", icon: `\u201C\u201D` },
              { title: "JS Comments", code: `{\n  // comment\n  "a": 1\n}`, fix: "Strips // and /* */ comments", icon: "//" },
              { title: "Missing Colons", code: `{"key" "value"}`, fix: "Inserts missing : between pairs", icon: ":" },
              { title: "JS undefined", code: `{"val": undefined}`, fix: "Replaces undefined with null", icon: "∅" },
            ].map((item, i) => (
              <div key={i} className="rounded-lg p-4" style={{ background: "oklch(0.18 0.008 55)", border: "1px solid oklch(1 0 0 / 8%)" }}>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-bold px-1.5 py-0.5 rounded"
                    style={{ background: "oklch(0.68 0.15 185 / 10%)", color: "oklch(0.68 0.15 185)", fontFamily: "'IBM Plex Mono', monospace" }}>
                    {item.icon}
                  </span>
                  <span className="text-sm font-semibold" style={{ fontFamily: "'Syne', sans-serif", color: "oklch(0.85 0.005 55)" }}>
                    {item.title}
                  </span>
                </div>
                <pre className="text-xs mb-2 overflow-x-auto" style={{ color: "oklch(0.704 0.191 22.216 / 80%)", fontFamily: "'IBM Plex Mono', monospace", lineHeight: "1.5" }}>
                  {item.code}
                </pre>
                <p className="text-xs" style={{ color: "oklch(0.55 0.008 55)", fontFamily: "'IBM Plex Sans', sans-serif" }}>
                  {item.fix}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ── FAQ / SEO section ── */}
        <section className="mt-10">
          <h2 className="text-xl font-bold mb-4" style={{ fontFamily: "'Syne', sans-serif", color: "oklch(0.90 0.005 55)" }}>
            Frequently Asked Questions
          </h2>
          <div className="space-y-4">
            {[
              {
                q: "Why does my LLM keep producing invalid JSON?",
                a: "Large language models generate text token-by-token and don't have a built-in JSON parser. They frequently produce trailing commas, single quotes, Python-style literals (None, True, False), or truncated output — especially on long responses. fixjson.dev detects and repairs all of these automatically."
              },
              {
                q: "Is my JSON data sent to a server?",
                a: "No. All processing happens entirely in your browser using client-side JavaScript. Your JSON never leaves your machine. There are no API calls, no logging, and no data storage."
              },
              {
                q: "What's the difference between validation and fixing?",
                a: "Validation checks whether your JSON is syntactically correct. Fixing attempts to repair common errors so it becomes valid. fixjson.dev does both — it repairs first, then validates the result."
              },
              {
                q: "Can I validate JSON against a schema?",
                a: "Yes. Expand the Schema Validator section, paste a JSON Schema (type, required, properties), and click Validate Schema to check your fixed JSON against it."
              },
            ].map((item, i) => (
              <div key={i} className="rounded-lg p-4" style={{ background: "oklch(0.18 0.008 55)", border: "1px solid oklch(1 0 0 / 8%)" }}>
                <div className="flex items-start gap-2 mb-1.5">
                  <Info size={14} className="mt-0.5 shrink-0" style={{ color: "oklch(0.68 0.15 185)" }} />
                  <h3 className="text-sm font-semibold" style={{ fontFamily: "'Syne', sans-serif", color: "oklch(0.85 0.005 55)" }}>{item.q}</h3>
                </div>
                <p className="text-sm pl-5" style={{ color: "oklch(0.60 0.008 55)", fontFamily: "'IBM Plex Sans', sans-serif", lineHeight: "1.6" }}>{item.a}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* ── Footer ── */}
      <footer style={{ borderTop: "1px solid oklch(1 0 0 / 8%)", background: "oklch(0.16 0.008 55)" }}>
        <div className="container py-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Wrench size={13} style={{ color: "oklch(0.68 0.15 185)" }} />
            <span className="text-xs" style={{ color: "oklch(0.45 0.008 55)", fontFamily: "'IBM Plex Mono', monospace" }}>
              fixjson.dev · v1.0.0
            </span>
          </div>
          <p className="text-xs text-center" style={{ color: "oklch(0.40 0.008 55)", fontFamily: "'IBM Plex Sans', sans-serif" }}>
            All processing is client-side. Your data never leaves your browser.
          </p>
          <p className="text-xs" style={{ color: "oklch(0.35 0.008 55)", fontFamily: "'IBM Plex Sans', sans-serif" }}>
            Ads served by Google AdSense
          </p>
        </div>
      </footer>
    </div>
  );
}
