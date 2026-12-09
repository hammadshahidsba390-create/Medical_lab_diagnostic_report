"use client";

import React from "react";
import { BarChart3, PieChart, Activity, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export interface DailyActivityPoint {
  date: string;
  reports: number;
  flagged: number;
}

export interface CategoryBreakdownItem {
  category: string;
  count: number;
}

export interface TopBiomarkerItem {
  name: string;
  category?: string;
  count: number;
}

export interface AdminTelemetryStats {
  total_reports: number;
  reports_today: number;
  extraction_failures: number;
  active_reports?: number;
  deleted_reports?: number;
  total_biomarkers_evaluated?: number;
  flagged_biomarkers?: number;
  top_biomarkers: TopBiomarkerItem[];
  category_breakdown?: CategoryBreakdownItem[];
  status_breakdown?: {
    normal?: number;
    flagged?: number;
    deleted?: number;
    pending?: number;
  };
  daily_activity?: DailyActivityPoint[];
}

interface AdminTelemetryChartsProps {
  stats: AdminTelemetryStats | null;
  feedbackByCategory: Record<string, number>;
  isLoading: boolean;
}

function formatShortDay(isoDate: string) {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate.slice(5);
  return parsed.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
}

export function AdminTelemetryCharts({
  stats,
  feedbackByCategory,
  isLoading,
}: AdminTelemetryChartsProps) {
  const daily = stats?.daily_activity || [];
  const maxDaily = Math.max(1, ...daily.map((d) => Math.max(d.reports, d.flagged)));

  const categories = stats?.category_breakdown || [];
  const maxCat = Math.max(1, ...categories.map((c) => c.count));

  const statusBreakdown = stats?.status_breakdown || {};
  const normalCount = statusBreakdown.normal || 0;
  const flaggedCount = statusBreakdown.flagged || 0;
  const pendingCount = statusBreakdown.pending || 0;
  const deletedCount = statusBreakdown.deleted || 0;
  const totalStatus = Math.max(1, normalCount + flaggedCount + pendingCount + deletedCount);

  const topBiomarkers = stats?.top_biomarkers || [];
  const maxBio = Math.max(1, ...topBiomarkers.map((b) => b.count));

  const feedbackEntries = Object.entries(feedbackByCategory);
  const totalFeedback = Math.max(1, feedbackEntries.reduce((s, [, c]) => s + c, 0));

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* 1. 7-Day Report Ingestion & Flagged Trend */}
      <Card className="lg:col-span-7 border-slate-200 bg-white shadow-xs">
        <CardHeader className="pb-3 border-b border-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-50 text-primary-700">
                <TrendingUp className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-bold text-slate-900">
                  7-Day Ingestion &amp; Flagged Telemetry
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Daily report submissions vs. out-of-range biomarkers detected
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-primary-600" /> Reports
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Flagged Markers
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-5">
          {isLoading ? (
            <Skeleton className="h-44 w-full" />
          ) : daily.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-400">
              No telemetry window available yet.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-7 gap-2 sm:gap-3 h-40 items-end border-b border-slate-200 pb-2 px-1">
                {daily.map((day) => {
                  const reportPct = Math.round((day.reports / maxDaily) * 100);
                  const flaggedPct = Math.round((day.flagged / maxDaily) * 100);
                  return (
                    <div
                      key={day.date}
                      title={`${formatShortDay(day.date)}: ${day.reports} report(s), ${day.flagged} flagged biomarker(s)`}
                      className="flex h-full flex-col items-center justify-end gap-1"
                    >
                      <div className="flex w-full max-w-[42px] flex-1 items-end justify-center gap-1">
                        <div className="flex h-full w-3.5 items-end rounded-t bg-slate-100">
                          <div
                            style={{ height: `${day.reports > 0 ? Math.max(10, reportPct) : 0}%` }}
                            className="w-full rounded-t bg-primary-600 transition-all duration-500"
                          />
                        </div>
                        <div className="flex h-full w-3.5 items-end rounded-t bg-slate-100">
                          <div
                            style={{ height: `${day.flagged > 0 ? Math.max(10, flaggedPct) : 0}%` }}
                            className="w-full rounded-t bg-amber-500 transition-all duration-500"
                          />
                        </div>
                      </div>
                      <span className="text-[10px] font-mono font-semibold text-slate-700 tabular-nums">
                        {day.reports}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-7 gap-2 text-center text-[10px] font-medium text-slate-500 px-1">
                {daily.map((day) => (
                  <span key={day.date} className="truncate">
                    {formatShortDay(day.date)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. Governance & Audit Breakdown */}
      <Card className="lg:col-span-5 border-slate-200 bg-white shadow-xs">
        <CardHeader className="pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <PieChart className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold text-slate-900">
                Governance &amp; Audit Distribution
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Report outcomes and audit lifecycle states
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-5 space-y-4">
          {isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <>
              {/* Multi-segment progress bar */}
              <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-100 flex">
                {normalCount > 0 && (
                  <div
                    style={{ width: `${(normalCount / totalStatus) * 100}%` }}
                    className="bg-emerald-500 transition-all"
                    title={`Within Range: ${normalCount}`}
                  />
                )}
                {flaggedCount > 0 && (
                  <div
                    style={{ width: `${(flaggedCount / totalStatus) * 100}%` }}
                    className="bg-amber-500 transition-all"
                    title={`Flagged: ${flaggedCount}`}
                  />
                )}
                {pendingCount > 0 && (
                  <div
                    style={{ width: `${(pendingCount / totalStatus) * 100}%` }}
                    className="bg-slate-400 transition-all"
                    title={`Awaiting Confirmation: ${pendingCount}`}
                  />
                )}
                {deletedCount > 0 && (
                  <div
                    style={{ width: `${(deletedCount / totalStatus) * 100}%` }}
                    className="bg-red-500 transition-all"
                    title={`User-Deleted: ${deletedCount}`}
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {[
                  { label: "All Normal", count: normalCount, dot: "bg-emerald-500" },
                  { label: "Contains Flags", count: flaggedCount, dot: "bg-amber-500" },
                  { label: "Pending Review", count: pendingCount, dot: "bg-slate-400" },
                  { label: "Soft-Deleted", count: deletedCount, dot: "bg-red-500" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2"
                  >
                    <span className="flex items-center gap-2 text-[11px] font-medium text-slate-700">
                      <span className={`h-2.5 w-2.5 rounded-full ${item.dot}`} />
                      {item.label}
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                      {item.count}
                    </span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
                <div className="rounded-lg bg-slate-50 p-2">
                  <p className="text-[10px] font-semibold text-slate-500 uppercase">Today</p>
                  <p className="font-mono text-sm font-bold text-slate-900">{stats?.reports_today ?? 0}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-2">
                  <p className="text-[10px] font-semibold text-slate-500 uppercase">Evaluated</p>
                  <p className="font-mono text-sm font-bold text-slate-900">{stats?.total_biomarkers_evaluated ?? 0}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-2">
                  <p className="text-[10px] font-semibold text-slate-500 uppercase">Failures</p>
                  <p className="font-mono text-sm font-bold text-slate-900">{stats?.extraction_failures ?? 0}</p>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* 3. Panel Category Distribution */}
      <Card className="lg:col-span-6 border-slate-200 bg-white shadow-xs">
        <CardHeader className="pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <BarChart3 className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold text-slate-900">
                Reports by Clinical Panel
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Breakdown across blood, urine, metabolic, and organ panels
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-4 space-y-2.5">
          {isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : categories.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No reports categorized yet.</p>
          ) : (
            categories.slice(0, 6).map((cat) => (
              <div key={cat.category} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold capitalize text-slate-800">{cat.category}</span>
                  <span className="font-mono font-bold text-slate-700 tabular-nums">{cat.count}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    style={{ width: `${Math.round((cat.count / maxCat) * 100)}%` }}
                    className="h-full rounded-full bg-primary-600 transition-all duration-500"
                  />
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* 4. Top Evaluated Biomarkers & Feedback Breakdown */}
      <Card className="lg:col-span-6 border-slate-200 bg-white shadow-xs">
        <CardHeader className="pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold text-slate-900">
                Top Biomarkers &amp; Feedback Topics
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Most evaluated lab tests and patient feedback mix
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          {isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : (
            <>
              <div className="space-y-2">
                {topBiomarkers.slice(0, 5).map((bio) => (
                  <div key={bio.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800 truncate pr-2">{bio.name}</span>
                      <span className="font-mono text-[11px] font-bold text-slate-600 tabular-nums">
                        {bio.count} {bio.count === 1 ? "eval" : "evals"}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        style={{ width: `${bio.count > 0 ? Math.round((bio.count / maxBio) * 100) : 0}%` }}
                        className="h-full rounded-full bg-indigo-500 transition-all duration-500"
                      />
                    </div>
                  </div>
                ))}
              </div>

              {feedbackEntries.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Feedback Categories
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {feedbackEntries.map(([cat, count]) => (
                      <span
                        key={cat}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        <span className="capitalize">{cat.replace(/_/g, " ")}:</span>
                        <strong className="font-mono text-slate-900">{count}</strong>
                        <span className="text-[10px] text-slate-400">
                          ({Math.round((count / totalFeedback) * 100)}%)
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
