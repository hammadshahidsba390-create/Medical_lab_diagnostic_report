
"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";

// ── 1. Top KPI Mini-Bar Chart (Matches ProvoHeal Card 1) ──
export function MiniBarChart() {
  const heights = [28, 45, 32, 60, 48, 75, 40, 55, 35];
  return (
    <div className="flex items-end gap-1 h-12 w-20 px-1">
      {heights.map((h, i) => (
        <motion.div
          key={i}
          initial={{ height: 0 }}
          animate={{ height: `${h}%` }}
          transition={{ duration: 0.6, delay: i * 0.05 }}
          className={`w-1.5 rounded-full ${i === 5 ? "bg-blue-600" : "bg-blue-200"}`}
        />
      ))}
    </div>
  );
}

// ── 2. Top KPI Mini Sparkline Curve (Matches ProvoHeal Card 2) ──
export function MiniSparkline() {
  return (
    <div className="h-12 w-24 flex items-center justify-center">
      <svg className="w-full h-full overflow-visible" viewBox="0 0 100 40">
        <motion.path
          d="M 0 30 Q 15 35 25 22 T 50 15 T 75 28 T 100 8"
          fill="none"
          stroke="#3b82f6"
          strokeWidth="2.5"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.2, ease: "easeInOut" }}
        />
      </svg>
    </div>
  );
}

// ── 3. Top KPI Mini-Bar with Orange Highlight (Matches ProvoHeal Card 3) ──
export function MiniBarOrange() {
  const bars = [30, 48, 65, 38, 80, 50, 40];
  return (
    <div className="flex items-end gap-1.5 h-12 w-20 px-1">
      {bars.map((h, i) => (
        <motion.div
          key={i}
          initial={{ height: 0 }}
          animate={{ height: `${h}%` }}
          transition={{ duration: 0.6, delay: i * 0.05 }}
          className={`w-1.5 rounded-full ${i === 4 ? "bg-orange-500" : "bg-slate-200"}`}
        />
      ))}
    </div>
  );
}

// ── 4. Main Biometrics Trend Line Chart (Matches ProvoHeal "Visitors Statistics") ──
export function IngestionTrendChart() {
  const points = [
    { label: "1 JUL", x: 20, y: 140 },
    { label: "3", x: 60, y: 110 },
    { label: "5", x: 100, y: 125 },
    { label: "7", x: 140, y: 115 },
    { label: "9", x: 180, y: 80 },
    { label: "11", x: 220, y: 70 },
    { label: "13", x: 260, y: 35, active: true },
    { label: "15", x: 300, y: 95 },
    { label: "17", x: 340, y: 120 },
    { label: "19", x: 380, y: 75 },
    { label: "23", x: 420, y: 65 },
    { label: "26", x: 460, y: 90 },
    { label: "29", x: 500, y: 78 },
    { label: "31", x: 540, y: 45 },
  ];

  // SVG smooth path string
  const pathData = `M 20 140 L 60 110 L 100 125 L 140 115 L 180 80 L 220 70 L 260 35 L 300 95 L 340 120 L 380 75 L 420 65 L 460 90 L 500 78 L 540 45`;
  const areaData = `${pathData} L 540 160 L 20 160 Z`;

  return (
    <div className="w-full relative">
      <svg className="w-full h-44 overflow-visible" viewBox="0 0 560 180" preserveAspectRatio="none">
        <defs>
          <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="highlightBand" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#dbeafe" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#dbeafe" stopOpacity="0.1" />
          </linearGradient>
        </defs>

        {/* Horizontal subtle grid lines */}
        <line x1="20" y1="35" x2="540" y2="35" stroke="#f1f5f9" strokeWidth="1" />
        <line x1="20" y1="75" x2="540" y2="75" stroke="#f1f5f9" strokeWidth="1" />
        <line x1="20" y1="115" x2="540" y2="115" stroke="#f1f5f9" strokeWidth="1" />
        <line x1="20" y1="155" x2="540" y2="155" stroke="#e2e8f0" strokeWidth="1" />

        {/* Active Day Vertical Highlight Band (like ProvoHeal 13th peak) */}
        <rect x="245" y="10" width="30" height="150" rx="8" fill="url(#highlightBand)" />

        {/* Gradient Area under curve */}
        <path d={areaData} fill="url(#areaGradient)" />

        {/* Smooth Trend Line */}
        <motion.path
          d={pathData}
          fill="none"
          stroke="#3b82f6"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.5, ease: "easeInOut" }}
        />

        {/* Data Circles */}
        {points.map((p, idx) => (
          <g key={idx}>
            <circle
              cx={p.x}
              cy={p.y}
              r={p.active ? 4.5 : 3}
              fill={p.active ? "#2563eb" : "#ffffff"}
              stroke="#2563eb"
              strokeWidth="2"
              className="cursor-pointer transition-transform hover:scale-150"
            />
          </g>
        ))}
      </svg>

      {/* Interactive Tooltip pill floating above peak 13 */}
      <div className="absolute left-[44%] top-1 -translate-x-1/2 bg-white/95 backdrop-blur-xs border border-slate-200 shadow-md rounded-lg py-1 px-2.5 text-[10px] space-y-0.5 pointer-events-none">
        <div className="flex justify-between gap-2 text-slate-500 font-medium">
          <span>Total Ingested:</span>
          <span className="font-bold text-slate-900">12,345</span>
        </div>
        <div className="flex justify-between gap-2 text-slate-500 font-medium">
          <span>Flagged Range:</span>
          <span className="font-bold text-blue-600">345</span>
        </div>
      </div>

      {/* Date Axis Labels */}
      <div className="flex justify-between px-3 mt-2 text-[10px] text-slate-400 font-medium">
        {points.map((p, idx) => (
          <span key={idx} className={p.active ? "text-blue-600 font-bold" : ""}>
            {p.label}
          </span>
        ))}
      </div>
    </div>
  );
}

// ── 5. Lollipop / Stem-and-Leaf Chart (Matches ProvoHeal "Blood Cancer Patient" card) ──
export function StemLeafLollipopChart() {
  const stems = [
    { top: 20, bottom: 45 },
    { top: 12, bottom: 50 },
    { top: 28, bottom: 38 },
    { top: 8, bottom: 55 },
    { top: 22, bottom: 42 },
    { top: 15, bottom: 48 },
    { top: 26, bottom: 35 },
  ];

  return (
    <div className="flex items-center justify-between gap-2 h-16 w-full px-2">
      {stems.map((s, idx) => (
        <div key={idx} className="flex flex-col items-center justify-center h-full relative w-4">
          {/* Vertical Stem Line */}
          <div className="w-0.5 h-10 bg-red-200 rounded-full" />
          {/* Top Dot */}
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: idx * 0.08 }}
            className="absolute top-1 w-2.5 h-2.5 rounded-full bg-red-500 shadow-xs shadow-red-500/50"
          />
          {/* Bottom Dot */}
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: idx * 0.08 + 0.1 }}
            className="absolute bottom-1 w-2 h-2 rounded-full bg-rose-400"
          />
        </div>
      ))}
    </div>
  );
}

// ── 6. Dark Theme Bar Chart (Matches ProvoHeal "Kidney Damage Patient" dark card) ──
export function DarkNavyBarChart() {
  const bars = [
    { height: 18, highlight: false },
    { height: 26, highlight: false },
    { height: 35, highlight: false },
    { height: 48, highlight: false },
    { height: 60, highlight: false },
    { height: 72, highlight: true }, // Orange peak
    { height: 85, highlight: true },
    { height: 68, highlight: true },
    { height: 50, highlight: false },
    { height: 40, highlight: false },
    { height: 32, highlight: false },
    { height: 22, highlight: false },
    { height: 16, highlight: false },
  ];

  return (
    <div className="flex items-end justify-between gap-1 h-16 w-full px-1">
      {bars.map((b, i) => (
        <motion.div
          key={i}
          initial={{ height: 0 }}
          animate={{ height: `${b.height}%` }}
          transition={{ duration: 0.8, delay: i * 0.04 }}
          className={`w-1.5 rounded-t-sm ${b.highlight
              ? "bg-gradient-to-t from-orange-600 to-amber-400 shadow-[0_0_8px_rgba(251,146,60,0.5)]"
              : "bg-slate-600/70"
            }`}
        />
      ))}
    </div>
  );
}

