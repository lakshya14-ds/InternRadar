"use client";

import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  CheckCircle2, AlertCircle, Loader2,
  Zap, ChevronDown, ChevronUp, Clock, Server, Play, Check, Database, Activity
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow, parseISO } from "date-fns";

interface ConnectorResult {
  connector: string;
  fetched: number;
  inserted: number;
  status: "done" | "error";
  error?: string;
  runtime_seconds?: number;
  speed?: number;
  circuit_breaker_state?: string;
}

interface ScraperStatus {
  is_running: boolean;
  last_run_at: string | null;
  last_fetched: number;
  last_inserted: number;
  current_connector: string | null;
  progress: ConnectorResult[];
  error: string | null;
  total_speed?: number | null;
  success_rate?: number | null;
  eta_seconds?: number | null;
}

const CONNECTOR_ORDER = [
  "Greenhouse",
  "Lever",
  "Ashby",
  "Workday",
  "SmartRecruiters",
  "ManualSource",
  "Internshala",
  "JSearch",
  "YC",
  "Simplify",
  "Wellfound",
  "RippleMatch",
  "Handshake"
];

async function fetchStatus(): Promise<ScraperStatus> {
  const r = await axios.get<ScraperStatus>("/backend/api/scraper/status");
  return r.data;
}

async function triggerScrape(): Promise<void> {
  await axios.post("/backend/api/scraper/trigger");
}

function ConnectorCard({ name, result, isCurrent }: {
  name: string;
  result?: ConnectorResult;
  isCurrent: boolean;
}) {
  const getBadgeStyle = () => {
    if (isCurrent) return "bg-action/10 border-action/30 text-action";
    if (result?.circuit_breaker_state === "open") return "bg-risk/10 border-risk/30 text-risk";
    if (result?.status === "done") return "bg-ok/10 border-ok/30 text-ok";
    if (result?.status === "error") return "bg-risk/10 border-risk/30 text-risk";
    return "bg-white/5 border-line text-faint";
  };

  const getBadgeText = () => {
    if (isCurrent) return "Scanning";
    if (result?.circuit_breaker_state === "open") return "Tripped";
    if (result?.status === "done") return "Idle";
    if (result?.status === "error") return "Failed";
    return "Ready";
  };

  return (
    <div
      className={cn(
        "relative flex min-h-[145px] flex-col justify-between overflow-hidden rounded-2xl border border-line bg-surface p-4 transition-colors",
        isCurrent ? "border-action/40" : "hover:border-line-strong"
      )}
    >
      {isCurrent && (
        <div className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-action" />
      )}

      {/* Top Row: Logo & Status Badge */}
      <div className="flex w-full items-center justify-between">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-raised text-[11px] font-bold text-mist">
          {name.substring(0, 2).toUpperCase()}
        </div>
        <span className={cn("shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold", getBadgeStyle())}>
          {getBadgeText()}
        </span>
      </div>

      {/* Title */}
      <div className="mt-3 flex flex-1 flex-col justify-center">
        <span className="block w-full truncate text-xs font-semibold text-ink" title={name}>
          {name}
        </span>
        <span className="mt-0.5 block text-[11px] font-medium text-faint">
          ATS connector
        </span>
      </div>

      {/* Bottom Metrics */}
      <div className="mt-3 flex w-full items-center justify-between border-t border-line pt-2.5">
        {result && result.status === "done" ? (
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1 text-[11px] font-semibold text-ink">
              <span>{result.fetched} scanned</span>
              {result.inserted > 0 && (
                <span className="font-bold text-ok">+{result.inserted}</span>
              )}
            </div>
            {result.speed !== undefined && result.speed !== null && result.speed > 0 && (
              <span className="mt-0.5 block text-[11px] font-medium text-faint">
                Throughput: {result.speed} roles/s
              </span>
            )}
            {result.runtime_seconds !== undefined && result.runtime_seconds !== null && (
              <span className="block text-[11px] text-faint">
                Duration: {result.runtime_seconds}s
              </span>
            )}
          </div>
        ) : isCurrent ? (
          <div className="space-y-0.5">
            <span className="block text-[11px] font-semibold text-action">Running</span>
            <span className="flex items-center gap-1 text-[11px] font-semibold text-ink">
              <Loader2 className="h-2.5 w-2.5 shrink-0 animate-spin text-action" /> API scan
            </span>
          </div>
        ) : result?.circuit_breaker_state === "open" ? (
          <div className="space-y-0.5">
            <span className="block text-[11px] font-semibold text-risk">Breaker open</span>
            <span className="text-[11px] font-semibold text-risk">Tripped</span>
          </div>
        ) : (
          <span className="text-[11px] font-medium text-faint">No curation</span>
        )}

        {result?.status === "done" && result.circuit_breaker_state !== "open" && (
          <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-ok/30 bg-ok/10 text-ok">
            <Check className="h-2.5 w-2.5" />
          </div>
        )}
      </div>
    </div>
  );
}

export function ScraperPanel() {
  const queryClient = useQueryClient();
  const statusReadFailures = useRef(0);
  const [status, setStatus] = useState<ScraperStatus | null>(null);
  const [triggering, setTriggering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [justFinished, setJustFinished] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      try {
        const s = await fetchStatus();
        if (cancelled) return;
        statusReadFailures.current = 0;
        setError(null);
        setStatus((prev) => {
          if (prev?.is_running && !s.is_running) {
            setJustFinished(true);
            queryClient.invalidateQueries({ queryKey: ["stats"] });
            queryClient.invalidateQueries({ queryKey: ["internships"] });
          }
          return s;
        });
        if (s.is_running && !cancelled) {
          timeoutId = setTimeout(poll, 2500);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          statusReadFailures.current += 1;
          const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
          if (statusReadFailures.current >= 3) {
            setError(msg || "Unable to read scraper status");
          }
          timeoutId = setTimeout(poll, 2500);
        }
      }
    };

    poll();

    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [queryClient, status?.is_running]);

  useEffect(() => {
    if (status?.is_running) {
      setExpanded(true);
      setJustFinished(false);
    }
  }, [status?.is_running]);

  useEffect(() => {
    if (justFinished) {
      setExpanded(true);
      const t = setTimeout(() => setJustFinished(false), 8000);
      return () => clearTimeout(t);
    }
  }, [justFinished]);

  const handleTrigger = async () => {
    setError(null);
    setTriggering(true);
    setExpanded(true);
    try {
      await triggerScrape();
      const s = await fetchStatus();
      statusReadFailures.current = 0;
      setError(null);
      setStatus(s);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(msg || "Failed to trigger scraper");
    } finally {
      setTriggering(false);
    }
  };

  const isRunning = status?.is_running ?? false;
  const progressMap = new Map(status?.progress?.map((p) => [p.connector, p]) ?? []);
  const completedConnectors = new Set(status?.progress?.map((p) => p.connector) ?? []);

  const totalNew = status?.last_inserted ?? 0;
  const lastRun = status?.last_run_at
    ? formatDistanceToNow(parseISO(status.last_run_at), { addSuffix: true })
    : null;

  // Calculate overall scraper progress percentage
  const totalCount = CONNECTOR_ORDER.length;
  const finishedCount = status?.progress?.length ?? 0;
  const progressPercent = totalCount > 0 ? (finishedCount / totalCount) * 100 : 0;

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      {/* Header bar */}
      <div className="flex flex-col justify-between gap-4 px-6 py-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className={cn(
            "flex h-9 w-9 items-center justify-center rounded-xl border border-line transition-colors",
            isRunning ? "bg-action/15 text-action" : "bg-raised text-faint"
          )}>
            {isRunning ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : justFinished ? (
              <CheckCircle2 className="h-5 w-5 text-ok" />
            ) : (
              <Server className="h-5 w-5" />
            )}
          </div>
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
              {isRunning
                ? "Indexing career portals"
                : justFinished
                  ? `Scan finished, ${totalNew} new internships indexed`
                  : "Curation scraper"}
              {isRunning && (
                <span className="h-1.5 w-1.5 rounded-full bg-action" />
              )}
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs font-medium text-faint">
              {lastRun && !isRunning && (
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" /> Last scan run {lastRun}
                </span>
              )}
              {isRunning && status?.current_connector && (
                <span className="font-semibold text-action">
                  Target: {status.current_connector}
                </span>
              )}
              {isRunning && status?.eta_seconds !== undefined && status?.eta_seconds !== null && (
                <span className="flex items-center gap-1 font-semibold text-mist">
                  <Clock className="h-3.5 w-3.5" /> ETA: ~{status.eta_seconds}s
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {(isRunning || status?.progress?.length) ? (
            <button
              onClick={() => setExpanded((p) => !p)}
              aria-expanded={expanded}
              className="flex items-center gap-1 rounded-xl border border-line bg-raised px-3 py-2 text-xs font-semibold text-mist transition-colors hover:border-line-strong hover:text-ink"
            >
              Pipeline status
              {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          ) : null}
          <button
            onClick={handleTrigger}
            disabled={isRunning || triggering}
            className={cn(
              "flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors",
              isRunning || triggering
                ? "cursor-not-allowed border border-line bg-raised text-faint"
                : "bg-action text-action-ink hover:bg-[#9CC2FF]"
            )}
          >
            {triggering ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            {isRunning ? "Running scan..." : "Start scraper"}
          </button>
        </div>
      </div>

      {/* Progress bar */}
      {isRunning && (
        <div className="relative h-1 w-full overflow-hidden bg-white/5">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="h-full bg-action"
          />
        </div>
      )}

      {/* Expandable connector grid */}
      <AnimatePresence>
        {expanded && (isRunning || (status?.progress?.length ?? 0) > 0) && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="overflow-hidden border-t border-line"
          >
            <div className="space-y-5 px-6 py-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {CONNECTOR_ORDER.map((name) => {
                  const shortName = name === "ManualSource" ? "ManualSource" : name;
                  const result = progressMap.get(shortName);
                  const isParallel = status?.current_connector?.startsWith("Running ") ?? false;
                  const isCurrent = isRunning && (
                    status?.current_connector === shortName ||
                    (isParallel && !completedConnectors.has(shortName))
                  );
                  return (
                    <ConnectorCard
                      key={name}
                      name={shortName}
                      result={result}
                      isCurrent={isCurrent}
                    />
                  );
                })}
              </div>

              {/* Run Metrics Summary footer */}
              {!isRunning && status?.progress?.length && (
                <div className="flex flex-col gap-4 border-t border-line pt-4 text-xs font-medium text-mist sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="flex items-center gap-1.5">
                      <Database className="h-4 w-4 text-faint" />
                      Processed {status.last_fetched} openings
                    </span>
                    {status.total_speed !== undefined && status.total_speed !== null && status.total_speed > 0 && (
                      <span className="flex items-center gap-1.5">
                        <Zap className="h-4 w-4 text-faint" />
                        Scan rate: {status.total_speed} j/s
                      </span>
                    )}
                    {status.success_rate !== undefined && status.success_rate !== null && (
                      <span className="flex items-center gap-1.5">
                        <Activity className="h-4 w-4 text-ok" />
                        Reliability: {Math.round(status.success_rate * 100)}%
                      </span>
                    )}
                  </div>
                  <span className={cn("rounded-xl px-3 py-1 text-[11px]", totalNew > 0 ? "border border-ok/30 bg-ok/10 font-semibold text-ok" : "border border-line bg-raised")}>
                    {totalNew > 0 ? `+${totalNew} new openings synced` : "All career portal listings current"}
                  </span>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Error Notice */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="alert"
            className="mx-6 mb-4 flex items-center gap-2 rounded-xl border border-risk/30 bg-risk/10 px-4 py-3 text-xs font-semibold text-risk"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
