"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  ShieldCheck,
  FileText,
  Stethoscope,
  Sparkles,
  CheckCircle2,
  Lock,
  Search,
  Sliders,
  HelpCircle,
  ChevronRight,
  Database,
  Eye,
  AlertCircle,
  Droplets,
  FlaskConical,
  Heart,
  Layers,
  Flame
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { Glossy3DCapsule, Glossy3DTestTube, Glossy3DSphere } from "@/components/3d/MedicalVisuals";
import { StemLeafLollipopChart } from "@/components/dashboard/MedicalCharts";

const SUPPORTED_PANELS = [
  {
    name: "Complete Blood Count (CBC)",
    badge: "Hematology",
    description: "Evaluates cellular components of blood including hemoglobin, WBC, RBC, and platelets.",
    markers: ["Hemoglobin", "WBC", "RBC", "Platelets", "Hematocrit"]
  },
  {
    name: "Routine Urinalysis (Urine)",
    badge: "Urology & Renal",
    description: "Evaluates kidney filtration, hydration concentration, ketones, and microscopic cellular markers.",
    markers: ["Specific Gravity", "pH", "Protein", "Glucose", "Ketones", "Leukocytes"]
  },
  {
    name: "Comprehensive Metabolic Panel (CMP)",
    badge: "Metabolism",
    description: "Evaluates glucose, calcium, electrolytes, kidney function, and fluid balance.",
    markers: ["Glucose", "Creatinine", "BUN", "eGFR", "Sodium", "Potassium"]
  },
  {
    name: "Lipid Profile",
    badge: "Cardiovascular",
    description: "Measures blood fats to evaluate cardiovascular health and arterial plaque risk.",
    markers: ["Total Cholesterol", "HDL", "LDL", "Triglycerides", "VLDL"]
  },
  {
    name: "Liver Function Tests (LFT)",
    badge: "Hepatic",
    description: "Measures enzymes, proteins, and bilirubin for hepatic health assessment.",
    markers: ["ALT (SGPT)", "AST (SGOT)", "Total Bilirubin", "Albumin", "Alkaline Phosphatase"]
  },
  {
    name: "Thyroid Hormone Panel",
    badge: "Endocrine",
    description: "Assesses thyroid gland activity and metabolic regulation hormones.",
    markers: ["TSH", "Free T3", "Free T4", "Total T3"]
  }
];

const FAQS = [
  {
    q: "Does LabReport AI give medical diagnoses or prescriptions?",
    a: "No. LabReport AI is strictly an educational tool designed to help patients and caregivers comprehend diagnostic terminology and reference ranges. It never diagnoses conditions or prescribes medications. All outputs should be reviewed with your personal physician."
  },
  {
    q: "How does the system determine whether a biomarker is High, Normal, or Low?",
    a: "Unlike generative AI tools that might hallucinate numbers, LabReport AI uses a deterministic mathematical rule engine. It compares your numeric test result directly against the printed reference ranges extracted from your diagnostic report. The AI is only used to translate verified clinical terms into plain English."
  },
  {
    q: "Can I check Urine and Blood reports separately?",
    a: "Yes! LabReport AI features dedicated separate workflows for Blood Reports (CBC), Urine Reports (Urinalysis), Lipid Profiles, and Organ Panels so each specimen type is analyzed independently."
  },
  {
    q: "Are my uploaded medical files stored permanently?",
    a: "No. For patient privacy, original lab report files (PDFs and image uploads) are automatically deleted from server memory immediately after biomarker extraction is confirmed by you."
  },
  {
    q: "Can I prepare a checklist to take to my doctor's appointment?",
    a: "Yes! For every processed lab report, LabReport AI auto-generates a personalized Doctor Discussion Checklist highlighting out-of-range biomarkers and suggested clinical questions you can print or bring to your consultation."
  }
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-blue-600 selection:text-white">
      {/* ── Top Navigation Bar ────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 shadow-sm shadow-blue-500/20">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <div className="flex flex-col">
              <span className="text-base font-extrabold tracking-tight text-slate-900">LabReport AI</span>
              <span className="text-[10px] font-semibold text-slate-500">Clinical Diagnostic SaaS</span>
            </div>
          </Link>

          <nav className="hidden items-center gap-8 md:flex">
            <a href="#features" className="text-xs font-bold text-slate-600 hover:text-blue-600 transition-colors uppercase tracking-wider">
              Features
            </a>
            <a href="#how-it-works" className="text-xs font-bold text-slate-600 hover:text-blue-600 transition-colors uppercase tracking-wider">
              How It Works
            </a>
            <a href="#supported-reports" className="text-xs font-bold text-slate-600 hover:text-blue-600 transition-colors uppercase tracking-wider">
              Supported Panels
            </a>
            <a href="#faq" className="text-xs font-bold text-slate-600 hover:text-blue-600 transition-colors uppercase tracking-wider">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" className="text-xs font-bold text-slate-700 hover:bg-slate-100">
                Sign In
              </Button>
            </Link>
            <Link href="/signup">
              <Button className="bg-blue-600 text-xs font-bold text-white shadow-sm shadow-blue-600/30 hover:bg-blue-700 px-4 py-2 rounded-xl">
                Get Started Free
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* ── Hero Section (with 3D Floating Medical Objects) ──────────────────── */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-white py-16 sm:py-24">
        {/* Subtle grid background */}
        <div className="absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:20px_20px] opacity-40 pointer-events-none" />

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            {/* Left Hero Content */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="lg:col-span-7"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-bold text-blue-800 shadow-2xs">
                <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                Deterministic Medical Engine + Grade-8 Plain English
              </div>

              Understand your lab reports in{" "}
              <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl leading-[1.15]">
                <span className="text-blue-600">plain English.</span>
              </h1>

              <p className="mt-5 text-base sm:text-lg leading-relaxed text-slate-600">
                Upload your laboratory diagnostic PDF or photo scan. Our deterministic rule engine validates your biomarkers against printed reference bounds, pairs each value with clear educational explanations, and drafts a consultation checklist for your doctor.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link href="/signup">
                  <Button size="lg" className="bg-blue-600 px-7 font-bold text-white shadow-md shadow-blue-600/25 hover:bg-blue-700 rounded-xl">
                    Decode Your Lab Report
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/login">
                  <Button size="lg" variant="outline" className="border-slate-300 font-bold text-slate-700 hover:bg-slate-50 rounded-xl">
                    Explore Demo Portal
                  </Button>
                </Link>
              </div>

              {/* Clinical Trust Badges */}
              <div className="mt-10 flex flex-wrap items-center gap-6 text-xs font-semibold text-slate-600">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>No Hallucinated Ranges</span>
                </div>
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-emerald-600" />
                  <span>Files Purged Post-Confirmation</span>
                </div>
                <div className="flex items-center gap-2">
                  <Stethoscope className="h-4 w-4 text-emerald-600" />
                  <span>Doctor Discussion Checklists</span>
                </div>
              </div>
            </motion.div>

            {/* Right Hero: Floating 3D Showcase & Interactive Preview Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.2 }}
              className="lg:col-span-5 relative"
            >
              {/* Floating 3D Capsule Top-Right */}
              <div className="absolute -top-6 -right-4 z-20 hidden sm:block">
                <Glossy3DCapsule className="w-16 h-8" />
              </div>

              {/* Floating 3D Blood Test Tube Left */}
              <div className="absolute -bottom-6 -left-6 z-20 hidden sm:block">
                <Glossy3DTestTube type="blood" className="w-8 h-20" />
              </div>

              {/* Main ProvoHeal Style Hero Preview Card */}
              <div className="relative rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xl shadow-blue-900/10 backdrop-blur-md">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="h-3 w-3 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-xs font-bold text-slate-700">
                      Live Clinical Analysis
                    </span>
                  </div>
                  <Badge className="bg-blue-50 text-blue-700 border border-blue-200 font-bold text-xs">
                    Deterministic Check
                  </Badge>
                </div>

                <div className="mt-5 space-y-3">
                  {/* Blood Marker Row */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-100 text-red-600">
                        <Droplets className="h-3.5 w-3.5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">Serum Hemoglobin (Hb)</p>
                        <p className="text-[10px] text-slate-500 font-medium">Range: 13.5 - 17.5 g/dL</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-extrabold text-slate-900">14.8 g/dL</p>
                      <span className="inline-block rounded-md bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold">
                        Normal
                      </span>
                    </div>
                  </div>

                  {/* Urine Marker Row */}
                  <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
                        <FlaskConical className="h-3.5 w-3.5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">Urine Protein (Albumin)</p>
                        <p className="text-[10px] text-slate-500 font-medium">Range: &lt; 20 mg/dL</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-extrabold text-amber-800">28 mg/dL</p>
                      <span className="inline-block rounded-md bg-amber-100 text-amber-900 px-2 py-0.5 text-[10px] font-bold">
                        Elevated
                      </span>
                    </div>
                  </div>

                  {/* Lipid Marker Row */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                        <Heart className="h-3.5 w-3.5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">Total Serum Cholesterol</p>
                        <p className="text-[10px] text-slate-500 font-medium">Range: &lt; 200 mg/dL</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-extrabold text-slate-900">188 mg/dL</p>
                      <span className="inline-block rounded-md bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold">
                        Normal
                      </span>
                    </div>
                  </div>
                </div>

                {/* AI Explanation Callout */}
                <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/90 p-3.5 shadow-2xs">
                  <div className="flex items-start gap-2.5">
                    <Sparkles className="h-4 w-4 text-blue-700 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[11px] font-bold text-blue-950 uppercase tracking-wide">
                        Plain-English AI Insight
                      </p>
                      <p className="text-xs leading-relaxed text-blue-900 mt-0.5">
                        Urine protein is slightly elevated. Mild elevations frequently occur with low hydration or heavy exercise. Discuss hydration with your doctor to see if a simple follow-up is recommended.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── Key Features Section ────────────────────────────────────────── */}
      <section id="features" className="py-20 bg-slate-50 border-b border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-blue-600">
              Clinical Integrity First
            </h2>
            <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Engineered for precision, clarity, and safety
            </p>
            <p className="mt-3 text-sm text-slate-600">
              Laboratory reports contain complex terminology. We bridge the communication gap between patient and doctor without compromising on clinical safety.
            </p>
          </div>

          <div className="mt-14 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            <Card className="rounded-2xl border-slate-200 bg-white hover:border-blue-300 hover:shadow-md transition-all">
              <CardContent className="p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 mb-5 shadow-xs">
                  <Database className="h-6 w-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900">Deterministic Engine</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Flags are calculated strictly against printed ranges on your specific lab report. Generative AI is prohibited from altering flags.
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-slate-200 bg-white hover:border-blue-300 hover:shadow-md transition-all">
              <CardContent className="p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 mb-5 shadow-xs">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900">Plain-English AI</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Translate confusing medical shorthand into concise, empathetic educational summaries powered by Gemini 1.5 Flash.
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-slate-200 bg-white hover:border-blue-300 hover:shadow-md transition-all">
              <CardContent className="p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 mb-5 shadow-xs">
                  <Stethoscope className="h-6 w-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900">Doctor Checklists</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Automatically compiles an interactive checklist of high-yield questions for your next clinic visit based on flagged findings.
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-slate-200 bg-white hover:border-blue-300 hover:shadow-md transition-all">
              <CardContent className="p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 mb-5 shadow-xs">
                  <Lock className="h-6 w-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900">Strict Data Privacy</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Zero permanent raw file storage. Document buffers are wiped immediately upon confirmation of extracted biomarker data.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* ── Supported Diagnostic Panels ─────────────────────────────────── */}
      <section id="supported-reports" className="py-20 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-blue-600">
              Full Spectrum Diagnostic Coverage
            </h2>
            <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Analyze Blood, Urine, and Organ Panels Separately
            </p>
            <p className="mt-3 text-sm text-slate-600">
              Each test category operates with specialized clinical ranges and isolated test suites.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {SUPPORTED_PANELS.map((panel, idx) => (
              <Card key={idx} className="rounded-2xl border-slate-200 bg-white hover:border-blue-300 hover:shadow-md transition-all">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-3">
                    <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700 font-bold text-[11px]">
                      {panel.badge}
                    </Badge>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{panel.name}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-500">{panel.description}</p>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {panel.markers.map((marker, mIdx) => (
                      <span key={mIdx} className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {marker}
                      </span>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ Section ─────────────────────────────────────────────────── */}
      <section id="faq" className="py-20 bg-slate-50 border-t border-slate-200">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-blue-600">
              Got Questions?
            </h2>
            <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Frequently Asked Questions
            </p>
          </div>

          <div className="mt-12">
            <Accordion type="single" collapsible className="w-full">
              {FAQS.map((faq, idx) => (
                <AccordionItem key={idx} value={`item-${idx}`} className="border-b border-slate-200 py-2">
                  <AccordionTrigger className="text-left font-bold text-slate-900 hover:text-blue-600 text-sm">
                    {faq.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-xs leading-relaxed text-slate-600">
                    {faq.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </section>

      {/* ── Clinical Notice ────────────────────────────────────────────── */}
      <section className="bg-amber-50/90 border-y border-amber-200 py-6">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-700 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-900">
                Clinical Educational Notice
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-800">
                LabReport AI is strictly for informational and educational purposes. It does not provide medical diagnoses, treatment plans, prescriptions, or clinical decision support. Always consult a qualified physician or healthcare provider regarding any diagnostic test results or medical condition.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────────────────── */}
      <footer className="bg-[#0d131f] text-slate-400 py-12 border-t border-[#1a2233]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b border-slate-800 pb-8">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600">
                <Sparkles className="h-5 w-5 text-white" />
              </div>
              <span className="text-lg font-extrabold text-white">LabReport AI</span>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs font-semibold">
              <Link href="/login" className="hover:text-white transition-colors">Sign In</Link>
              <Link href="/signup" className="hover:text-white transition-colors">Create Account</Link>
              <a href="#features" className="hover:text-white transition-colors">Features</a>
              <a href="#supported-reports" className="hover:text-white transition-colors">Supported Panels</a>
            </div>
          </div>

          <div className="mt-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
            <p>© 2025 LabReport AI. Engineered for healthcare clarity and patient advocacy.</p>
            <div className="flex items-center gap-2 text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              <span>HIPAA-Conscious Ephemeral File Handling</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
