"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  FileText,
  History,
  ShieldCheck,
  Upload,
  Droplets,
  FlaskConical,
  Activity,
  Heart,
  Layers,
  Zap,
  Microscope,
  HeartPulse,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/providers/AuthProvider";
import { listReports } from "@/lib/api";
import type { ReportListItem } from "@/types";
import { REPORT_CATEGORIES, type ReportCategoryId } from "@/lib/report-categories";

const bannerPhoto = "https://images.unsplash.com/photo-1768498950637-88d073faa491?auto=format&fit=crop&w=1800&q=85";

const quickLinks = [
  { href: "/upload", title: "Upload a report", detail: "Start a new report review.", icon: Upload },
  { href: "/history", title: "View report history", detail: "Open saved and confirmed reports.", icon: History },
  { href: "#how-flags-work", title: "How flags work", detail: "See how values are compared.", icon: BookOpen },
];

const CATEGORY_ICONS: Record<ReportCategoryId, typeof Activity> = {
  auto: Sparkles,
  blood: Droplets,
  urine: FlaskConical,
  metabolic: Activity,
  lipid: Heart,
  liver: Layers,
  thyroid: Zap,
  kidney: Microscope,
  electrolytes: Activity,
  cardiac: HeartPulse,
  coagulation: ShieldAlert,
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric" }).format(date);
}

export default function DashboardPage() {
  const { user, token, isAdmin } = useAuth();
  const [reports, setReports] = useState<ReportListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    let isCurrent = true;

    async function loadReports() {
      if (!token) {
        setIsLoading(false);
        return;
      }
      try {
        const response = await listReports<{ reports?: ReportListItem[] }>(token, 1, isAdmin ? "all" : "my");
        if (isCurrent) setReports(response.reports || []);
      } catch (err) {
        if (isCurrent) setError(err instanceof Error ? err.message : "Could not load your reports.");
      } finally {
        if (isCurrent) setIsLoading(false);
      }
    }

    loadReports();
    return () => {
      isCurrent = false;
    };
  }, [token, isAdmin]);

  const totals = useMemo(() => ({
    reports: reports.length,
    values: reports.reduce((sum, report) => sum + (report.result_count || 0), 0),
    outsideRange: reports.reduce((sum, report) => sum + (report.flagged_count || 0), 0),
  }), [reports]);

  const filteredReports = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return reports;
    return reports.filter((report) =>
      (report.filename || report.report_type || "Laboratory report").toLowerCase().includes(query)
    );
  }, [reports, searchTerm]);

  const firstName = user?.email?.split("@")[0] || "there";

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-7">
        <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-slate-500">{isAdmin ? "Administration workspace" : "Your personal workspace"}</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-navy-900 sm:text-[34px]">
              Welcome back, {isAdmin ? "Administrator" : firstName}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              Review lab report values and compare them with the ranges printed by your laboratory.
            </p>
          </div>
          <Button asChild className="shrink-0">
            <Link href="/upload">Upload a report <Upload aria-hidden="true" className="h-4 w-4" /></Link>
          </Button>
        </section>

        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
          className="relative isolate overflow-hidden rounded-[28px] bg-navy-900 shadow-card"
        >
          <Image src={bannerPhoto} alt="A medical professional preparing a blood sample in a clinical laboratory" fill sizes="(max-width: 1440px) 100vw, 1440px" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-navy-950/95 via-navy-950/75 to-primary-800/50" />
          <div className="relative z-10 max-w-2xl px-6 py-9 sm:px-10 sm:py-12 lg:px-12 lg:py-14">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/90 backdrop-blur">
              <ShieldCheck aria-hidden="true" className="h-4 w-4" /> Your report, reviewed at your pace
            </span>
            <h2 className="mt-5 max-w-xl text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl">
              Your health information, made easier to understand.
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-6 text-white/80 sm:text-base">
              Upload a laboratory report, review its extracted values, and see each result beside the printed range.
            </p>
            <Button asChild variant="secondary" className="mt-6">
              <Link href="/upload">Upload a report <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>
            </Button>
          </div>
        </motion.section>

        <section aria-labelledby="start-report-heading" className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.14em] text-primary-700">Organized by panel</p>
              <h2 id="start-report-heading" className="mt-1 text-xl font-bold tracking-tight text-navy-900">What would you like to review?</h2>
              <p className="mt-1 text-sm text-slate-500">Choose a section first. Your saved reports stay grouped by confirmed test type.</p>
            </div>
            <Link href="/history" className="text-sm font-semibold text-primary-700 hover:text-primary-900">Browse report history <ArrowRight aria-hidden="true" className="ml-1 inline h-4 w-4" /></Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {REPORT_CATEGORIES.map((category, index) => {
              const CategoryIcon = CATEGORY_ICONS[category.id];
              return (
                <motion.div
                  key={category.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.035, duration: 0.4, ease: "easeOut" }}
                  whileHover={{ y: -4, scale: 1.015 }}
                  whileTap={{ scale: 0.99 }}
                >
                  <Link
                    href={`/upload?type=${category.id}`}
                    className="group flex h-full min-h-[158px] flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-card transition-colors hover:border-primary-200 focus-visible:outline-primary-700"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700 transition-colors group-hover:bg-primary-700 group-hover:text-white"><CategoryIcon aria-hidden="true" className="h-5 w-5" /></span>
                    <span className="mt-4 block text-sm font-semibold text-navy-900">{category.label}</span>
                    <span className="mt-1 block text-xs leading-5 text-slate-500">{category.detail}</span>
                    <span className="mt-auto inline-flex items-center gap-1 pt-3 text-xs font-semibold text-primary-700">Start review <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" /></span>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </section>

        <section aria-label="Report summary" className="grid gap-4 sm:grid-cols-3">
          {[
            { label: isAdmin ? "Reports in workspace" : "Your reports", value: totals.reports, detail: "Saved report records", icon: FileText, tone: "primary" },
            { label: "Values reviewed", value: totals.values, detail: "Values in your reports", icon: Activity, tone: "primary" },
            { label: "Outside printed range", value: totals.outsideRange, detail: "Worth discussing with your doctor", icon: ShieldAlert, tone: "coral" },
          ].map((stat) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12, duration: 0.45, ease: "easeOut" }}
              whileHover={{ y: -3 }}
            >
              <Card className="h-full p-5 sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-600">{stat.label}</p>
                    {isLoading ? (
                      <Skeleton className="mt-3 h-9 w-20" />
                    ) : (
                      <p className={`mt-2 font-mono text-3xl font-bold tracking-tight tabular-nums ${stat.tone === "coral" ? "text-coral-700" : "text-navy-900"}`}>{stat.value.toLocaleString()}</p>
                    )}
                    <p className="mt-2 text-xs text-slate-500">{stat.detail}</p>
                  </div>
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${stat.tone === "coral" ? "bg-coral-50 text-coral-700" : "bg-primary-50 text-primary-700"}`}>
                    <stat.icon aria-hidden="true" className="h-5 w-5" />
                  </span>
                </div>
              </Card>
            </motion.div>
          ))}
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.35fr_.65fr]">
          <Card className="overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div>
                <h2 className="text-lg font-bold text-navy-900">Recent reports</h2>
                <p className="mt-1 text-sm text-slate-500">Your latest saved report activity.</p>
              </div>
              <div className="flex gap-2">
                <Input
                  aria-label="Search recent reports"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Search reports"
                  className="h-10 w-full sm:w-52"
                />
                <Button asChild variant="outline" size="sm" className="shrink-0">
                  <Link href="/history">View all</Link>
                </Button>
              </div>
            </div>

            {error && <p role="alert" className="m-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}

            {isLoading ? (
              <div className="space-y-3 p-5 sm:p-6" aria-label="Loading reports">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : filteredReports.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-700">
                  <FileText aria-hidden="true" className="h-6 w-6" />
                </span>
                <h3 className="mt-4 text-base font-semibold text-slate-900">
                  {searchTerm ? "No matching reports" : "Your report history is ready when you are"}
                </h3>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
                  {searchTerm ? "Try a different search term." : "Upload a report to review its extracted values and printed ranges."}
                </p>
                {!searchTerm && <Button asChild className="mt-5"><Link href="/upload">Upload a report <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link></Button>}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th scope="col" className="px-6 py-3">Report</th>
                      <th scope="col" className="px-4 py-3">Date</th>
                      <th scope="col" className="px-4 py-3">Values</th>
                      <th scope="col" className="px-4 py-3">Status</th>
                      <th scope="col" className="px-6 py-3"><span className="sr-only">Action</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredReports.slice(0, 6).map((report) => (
                      <tr key={report.id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-4">
                          <p className="font-semibold text-slate-900">{report.filename || report.report_type || "Laboratory report"}</p>
                          <p className="mt-1 text-xs text-slate-500">{report.report_type}</p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 text-slate-600">{formatDate(report.created_at)}</td>
                        <td className="px-4 py-4 font-mono tabular-nums text-slate-700">{report.result_count ?? "—"}</td>
                        <td className="px-4 py-4"><StatusBadge status={report.overall_status} /></td>
                        <td className="px-6 py-4 text-right">
                          <Button asChild variant="ghost" size="sm"><Link href="/history" aria-label={"Open report history for " + (report.filename || report.report_type)}><ArrowRight aria-hidden="true" className="h-4 w-4" /></Link></Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <div className="space-y-6">
            <Card className="p-5 sm:p-6">
              <h2 className="text-lg font-bold text-navy-900">Quick links</h2>
              <div className="mt-4 space-y-2">
                {quickLinks.map((item) => (
                  <Link key={item.title} href={item.href} className="group flex items-start gap-3 rounded-xl border border-transparent p-3 hover:border-slate-200 hover:bg-slate-50">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700"><item.icon aria-hidden="true" className="h-5 w-5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-slate-800">{item.title}</span>
                      <span className="mt-1 block text-xs leading-5 text-slate-500">{item.detail}</span>
                    </span>
                    <ArrowRight aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-primary-700" />
                  </Link>
                ))}
              </div>
            </Card>

            <Card className="p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700"><ShieldCheck aria-hidden="true" className="h-5 w-5" /></span>
                <div><h2 className="text-base font-bold text-navy-900">Account</h2><p className="text-xs text-slate-500">Your signed-in profile</p></div>
              </div>
              <dl className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-sm">
                <div className="flex flex-col gap-1"><dt className="text-xs text-slate-500">Email</dt><dd className="break-all font-medium text-slate-800">{user?.email}</dd></div>
                <div className="flex items-center justify-between gap-2"><dt className="text-xs text-slate-500">Role</dt><dd className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-semibold capitalize text-primary-800">{user?.role || "user"}</dd></div>
              </dl>
              <Button asChild variant="outline" size="sm" className="mt-4 w-full"><Link href="/profile">Profile &amp; settings</Link></Button>
            </Card>
          </div>
        </section>

        <section id="how-flags-work" className="grid gap-4 md:grid-cols-3">
          <div className="md:col-span-3">
            <h2 className="text-lg font-bold text-navy-900">How range flags work</h2>
            <p className="mt-1 text-sm text-slate-600">Flags compare a confirmed value with the reference range printed on the report.</p>
          </div>
          <Card className="p-5"><StatusBadge status="normal" /><p className="mt-3 text-sm leading-6 text-slate-600">The value is within the printed range.</p></Card>
          <Card className="p-5"><StatusBadge status="low" /><p className="mt-3 text-sm leading-6 text-slate-600">The value is below the printed range.</p></Card>
          <Card className="p-5"><StatusBadge status="high" /><p className="mt-3 text-sm leading-6 text-slate-600">The value is above the printed range.</p></Card>
        </section>

        <DisclaimerBanner />
      </div>
    </AppShell>
  );
}
