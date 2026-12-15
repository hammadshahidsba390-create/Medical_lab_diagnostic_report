"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileText,
  FlaskConical,
  Heart,
  HeartPulse,
  LockKeyhole,
  Microscope,
  ShieldCheck,
  Droplets,
  Zap,
  ShieldAlert,
  Upload,
  Sparkles,
} from "lucide-react";
import { Brand } from "@/components/Brand";
import { PartnerLogos } from "@/components/PartnerLogos";
import { Button } from "@/components/ui/button";
import { RangeBar } from "@/components/ui/RangeBar";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { REPORT_CATEGORIES, type ReportCategoryId } from "@/lib/report-categories";

const heroPhoto = "https://images.pexels.com/photos/8442499/pexels-photo-8442499.jpeg?auto=compress&cs=tinysrgb&w=1600";
const reviewPhoto = "https://images.pexels.com/photos/8442514/pexels-photo-8442514.jpeg?auto=compress&cs=tinysrgb&w=1000";
const faqs = [
  ["Does MedReport Interpreter replace a visit with my doctor?", "No. It provides educational information about values and ranges printed on a lab report. It does not provide medical advice. Discuss questions about your results with your doctor."],
  ["How are results compared with a reference range?", "The app compares a value with the range printed on your report. You can review and correct extracted values before they are compared."],
  ["Can I check extracted values before seeing results?", "Yes. You can review, edit, add, or remove rows before confirming them for comparison."],
  ["What happens to my uploaded file?", "The original file is removed after you confirm the extracted rows. The saved report contains the values you confirmed and their comparison results."],
];
const CATEGORY_ICONS: Record<ReportCategoryId, typeof Activity> = {
  auto: Sparkles,
  blood: Droplets,
  urine: FlaskConical,
  metabolic: Activity,
  lipid: Heart,
  liver: Microscope,
  thyroid: Zap,
  kidney: Microscope,
  electrolytes: Activity,
  cardiac: HeartPulse,
  coagulation: ShieldAlert,
};
const steps = [
  { title: "Upload your report", text: "Choose a PDF or photo of your lab report.", icon: Upload },
  { title: "Review the values", text: "Check extracted names, results, units, and printed ranges.", icon: ClipboardCheck },
  { title: "Read your results", text: "See how each confirmed value compares with its printed range.", icon: FileText },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen overflow-hidden bg-white text-slate-900">
      <a href="#main-content" className="sr-only z-[100] rounded-lg bg-white px-4 py-2 text-sm font-semibold text-primary-800 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Brand />
          <nav aria-label="Main navigation" className="hidden items-center gap-8 md:flex">
            <a className="text-sm font-medium text-slate-600 hover:text-primary-700" href="#how-it-works">How it works</a>
            <a className="text-sm font-medium text-slate-600 hover:text-primary-700" href="#what-we-support">Supported reports</a>
            <a className="text-sm font-medium text-slate-600 hover:text-primary-700" href="#safety">Safety</a>
            <a className="text-sm font-medium text-slate-600 hover:text-primary-700" href="#faq">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" className="hidden sm:inline-flex"><Link href="/login">Log in</Link></Button>
            <Button asChild size="sm" className="px-4 sm:h-11 sm:px-5"><Link href="/signup">Get started <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link></Button>
          </div>
        </div>
      </header>

      <main id="main-content">
        <section className="relative isolate">
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,_rgba(15,118,110,.10),_transparent_48%)]" />
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.02fr_.98fr] lg:gap-16 lg:px-8 lg:py-24">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: "easeOut" }}
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-coral-100 bg-coral-50 px-3.5 py-2 text-xs font-semibold text-coral-700"><ShieldCheck aria-hidden="true" className="h-4 w-4" />A clearer way to review your lab report</div>
              <h1 className="mt-6 max-w-2xl text-[clamp(2.5rem,5vw,4.25rem)] font-bold leading-[1.07] tracking-[-.045em] text-navy-900">Understand your lab report in <span className="text-primary-700">plain language.</span></h1>
              <p className="mt-6 max-w-xl text-base leading-8 text-slate-600 sm:text-lg">Review the values in your report, compare them with the printed ranges, and bring clearer questions to your next conversation with your doctor.</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg" className="w-full sm:w-auto"><Link href="/signup">Get started <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link></Button>
                <Button asChild size="lg" variant="outline" className="w-full sm:w-auto"><a href="#how-it-works">See how it works</a></Button>
              </div>
              <ul className="mt-9 grid gap-3 text-sm text-slate-600 sm:grid-cols-2">
                <li className="flex items-center gap-2.5"><CheckCircle2 aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-primary-700" />Code decides the range flags</li>
                <li className="flex items-center gap-2.5"><Eye aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-primary-700" />Review values before results</li>
                <li className="flex items-center gap-2.5"><LockKeyhole aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-primary-700" />Original file removed after confirmation</li>
                <li className="flex items-center gap-2.5"><BookOpen aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-primary-700" />Educational information only</li>
              </ul>
              <PartnerLogos variant="hero" />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.12, ease: "easeOut" }}
              className="relative mx-auto w-full max-w-[600px] lg:ml-auto"
            >
              <div className="relative aspect-[5/4] overflow-hidden rounded-[30px] bg-navy-900 shadow-[0_28px_72px_rgba(18,50,56,.20)]">
                <Image src={heroPhoto} alt="A medical professional reviewing laboratory samples" fill priority sizes="(max-width: 1024px) 100vw, 48vw" className="object-cover" />
                <div className="absolute inset-0 bg-gradient-to-br from-navy-950/70 via-navy-950/20 to-primary-800/45" />
                <div className="absolute left-5 top-5 flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-xs font-medium text-white backdrop-blur-md sm:left-7 sm:top-7"><Activity aria-hidden="true" className="h-4 w-4" />Calm, clear review</div>
                <motion.div
                  animate={{ y: [0, -5, 0] }}
                  transition={{ duration: 6, ease: "easeInOut", repeat: Infinity }}
                  className="absolute bottom-5 left-5 right-5 rounded-2xl border border-white/70 bg-white/95 p-5 shadow-xl backdrop-blur sm:bottom-7 sm:left-auto sm:right-7 sm:w-[min(345px,calc(100%-40px))] sm:p-6"
                >
                  <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                    <div><p className="text-xs font-semibold uppercase tracking-[.12em] text-slate-500">Example result</p><p className="mt-1 text-sm font-semibold text-navy-900">Hemoglobin</p></div>
                    <span className="status-below rounded-full px-3 py-1 text-xs font-semibold">Below range</span>
                  </div>
                  <div className="mt-4 flex items-baseline gap-2"><span className="font-mono text-3xl font-bold tracking-tight tabular-nums text-navy-900">12.5</span><span className="text-sm font-medium text-slate-500">g/dL</span></div>
                  <p className="mt-1 text-sm text-slate-500">Printed range: 13.0–17.0 g/dL</p>
                  <RangeBar value={12.5} rangeLow={13} rangeHigh={17} alternative="Example value 12.5 grams per deciliter, below the printed range of 13.0 to 17.0" />
                  <p className="mt-3 text-xs leading-5 text-slate-500">Example only. Your lab’s printed range is used for comparison.</p>
                </motion.div>
              </div>
            </motion.div>
          </div>
        </section>

        <section id="how-it-works" className="border-y border-slate-200 bg-page-bg py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center"><p className="text-xs font-bold uppercase tracking-[.16em] text-primary-700">A simple workflow</p><h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">From report to clearer questions</h2><p className="mt-4 text-base leading-7 text-slate-600">You stay in control at every step.</p></div>
            <div className="mt-11 grid gap-5 md:grid-cols-3">
              {steps.map((step, index) => <motion.article
                key={step.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.45, delay: index * 0.08, ease: "easeOut" }}
                whileHover={{ y: -4 }}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card transition-shadow hover:shadow-card-hover sm:p-7"
              >
                <div className="flex items-center justify-between"><span className="text-xs font-bold tracking-[.14em] text-primary-700">0{index + 1}</span><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-700"><step.icon aria-hidden="true" className="h-5 w-5" /></span></div>
                <h3 className="mt-5 text-lg font-bold text-navy-900">{step.title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{step.text}</p>
              </motion.article>)}
            </div>
          </div>
        </section>

        <section id="what-we-support" className="py-16 sm:py-20">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-[.8fr_.75fr_1.45fr] lg:items-center lg:gap-6 lg:px-8">
            <div><p className="text-xs font-bold uppercase tracking-[.16em] text-primary-700">Built around your report</p><h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">Review common lab panels in one place</h2><p className="mt-4 max-w-lg text-base leading-7 text-slate-600">Start with a report category or upload your own file. Check each extracted value before it is compared.</p><Button asChild className="mt-7"><Link href="/signup">Get started <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link></Button></div>
            <figure className="relative isolate aspect-[3/2] overflow-hidden rounded-3xl bg-navy-900 shadow-[0_20px_56px_rgba(11,31,58,.16)] lg:aspect-[2/3]">
              <Image src={reviewPhoto} alt="A laboratory professional reviewing samples at a computer" fill sizes="(max-width: 1024px) 100vw, 25vw" className="object-cover" />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-navy-900/85 via-navy-900/10 to-transparent" />
              <figcaption className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-6">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold backdrop-blur"><ShieldCheck aria-hidden="true" className="h-4 w-4 text-teal-200" />Review before comparison</span>
                <p className="mt-3 max-w-xs text-sm leading-6 text-white/85">Confirm each extracted value and printed range before viewing results.</p>
              </figcaption>
            </figure>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{REPORT_CATEGORIES.map((category, index) => {
              const CategoryIcon = CATEGORY_ICONS[category.id];
              const next = `/upload?type=${category.id}`;
              return <Link key={category.id} href={`/signup?next=${encodeURIComponent(next)}`} style={{ animationDelay: `${index * 35}ms` }} className="group flex min-h-[118px] animate-fade-up flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-card transition-all duration-200 hover:-translate-y-1 hover:border-primary-200 hover:shadow-card-hover focus-visible:outline-primary-700">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-700 transition-colors group-hover:bg-primary-700 group-hover:text-white"><CategoryIcon aria-hidden="true" className="h-4 w-4" /></span>
                <span><span className="block text-sm font-semibold leading-5 text-slate-800">{category.label}</span><span className="mt-1 block text-[11px] leading-4 text-slate-500">{category.detail}</span></span>
              </Link>;
            })}</div>
          </div>
        </section>

        <section id="safety" className="bg-navy-900 py-16 text-white sm:py-20">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[.8fr_1.2fr] lg:items-center lg:px-8">
            <div><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-teal-200"><ShieldCheck aria-hidden="true" className="h-6 w-6" /></span><h2 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">Information with clear boundaries</h2></div>
            <div className="max-w-2xl"><p className="text-base leading-7 text-white/80">MedReport Interpreter helps explain report terms and compare values with the ranges printed on your report. A flag is a comparison result; your clinician can help interpret what it means for you.</p><div className="mt-6 flex flex-wrap gap-3 text-sm text-white/85"><span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-2"><CheckCircle2 aria-hidden="true" className="h-4 w-4 text-teal-200" />You review extracted values</span><span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-2"><LockKeyhole aria-hidden="true" className="h-4 w-4 text-teal-200" />Source file removed after confirmation</span></div></div>
          </div>
        </section>

        <section id="faq" className="py-16 sm:py-20">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[.65fr_1.35fr] lg:px-8">
            <div><p className="text-xs font-bold uppercase tracking-[.16em] text-primary-700">Helpful details</p><h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">Frequently asked questions</h2><p className="mt-4 text-base leading-7 text-slate-600">A little more about how report review works.</p></div>
            <Accordion type="single" collapsible className="w-full">{faqs.map(([question, answer]) => <AccordionItem key={question} value={question} className="border-slate-200"><AccordionTrigger className="py-5 text-left text-base font-semibold text-slate-800 hover:text-primary-700">{question}</AccordionTrigger><AccordionContent className="max-w-3xl text-sm leading-7 text-slate-600">{answer}</AccordionContent></AccordionItem>)}</Accordion>
          </div>
        </section>
      </main>

      <footer className="bg-navy-950 py-10 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-8 border-b border-white/10 pb-8 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
              <Brand tone="light" />
              <PartnerLogos variant="footer" />
            </div>
            <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-white/75"><Link href="/login" className="hover:text-white">Log in</Link><Link href="/signup" className="hover:text-white">Create account</Link><a href="#how-it-works" className="hover:text-white">How it works</a><a href="#faq" className="hover:text-white">FAQ</a></nav>
          </div>
          <div className="flex flex-col gap-4 pt-6 text-xs leading-5 text-white/65 sm:flex-row sm:items-end sm:justify-between"><p className="max-w-2xl">Educational information only. This is not a diagnosis. Please discuss your results with your doctor.</p><p className="max-w-2xl shrink-0">Photos: <a className="underline underline-offset-2 hover:text-white" href="https://www.pexels.com/photo/female-medical-practitioner-looking-at-test-tubes-samples-8442499/" target="_blank" rel="noreferrer">Pavel Danilyuk (hero)</a>, <a className="underline underline-offset-2 hover:text-white" href="https://www.pexels.com/photo/scientist-using-a-computer-and-test-tubes-in-a-laboratory-8442514/" target="_blank" rel="noreferrer">Pavel Danilyuk (review)</a>, <a className="underline underline-offset-2 hover:text-white" href="https://www.pexels.com/photo/medical-technologist-looking-at-a-computer-monitor-9574503/" target="_blank" rel="noreferrer">Tima Miroshnichenko</a> / Pexels, and <a className="underline underline-offset-2 hover:text-white" href="https://unsplash.com/photos/scientist-in-lab-coat-examines-sample-in-laboratory-tRCkU4kmkAg" target="_blank" rel="noreferrer">U.S. Navy / Unsplash (dashboard).</a></p></div>
        </div>
      </footer>
    </div>
  );
}
