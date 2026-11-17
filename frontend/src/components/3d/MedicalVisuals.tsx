"use client";

import React from "react";
import { motion } from "framer-motion";

// ── 1. Floating 3D Glossy Sphere with Gold Grooves (Matches ProvoHeal Sidebar Widget) ──
export function Glossy3DSphere({ className = "w-16 h-16" }: { className?: string }) {
  return (
    <motion.div
      animate={{ y: [0, -6, 0], rotate: [0, 2, 0] }}
      transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      className={`relative flex items-center justify-center ${className}`}
    >
      {/* 3D Sphere Body with Radial Light Reflection */}
      <div
        className="w-full h-full rounded-full shadow-2xl relative overflow-hidden"
        style={{
          background: "radial-gradient(circle at 35% 30%, #3a4252 0%, #171c26 50%, #090c12 100%)",
          boxShadow: "0 14px 28px rgba(0,0,0,0.45), inset 0 2px 4px rgba(255,255,255,0.3), inset 0 -4px 8px rgba(0,0,0,0.8)",
        }}
      >
        {/* Metallic Gold Grooves */}
        <div
          className="absolute inset-x-2.5 top-[32%] h-1 rounded-full shadow-xs"
          style={{
            background: "linear-gradient(90deg, #b38728 0%, #fbf5b7 50%, #d4af37 100%)",
            boxShadow: "0 0 8px rgba(251, 245, 183, 0.6)",
          }}
        />
        <div
          className="absolute inset-x-2 top-[46%] h-1 rounded-full shadow-xs"
          style={{
            background: "linear-gradient(90deg, #b38728 0%, #fbf5b7 50%, #d4af37 100%)",
            boxShadow: "0 0 8px rgba(251, 245, 183, 0.6)",
          }}
        />
        <div
          className="absolute inset-x-3.5 top-[60%] h-1 rounded-full shadow-xs"
          style={{
            background: "linear-gradient(90deg, #b38728 0%, #fbf5b7 50%, #d4af37 100%)",
            boxShadow: "0 0 8px rgba(251, 245, 183, 0.6)",
          }}
        />

        {/* Gloss Specular Highlight */}
        <div
          className="absolute top-1.5 left-2.5 w-4 h-2 rounded-full rotate-[-25deg] blur-[0.5px]"
          style={{
            background: "radial-gradient(ellipse at center, rgba(255,255,255,0.7) 0%, transparent 80%)",
          }}
        />
      </div>

      {/* Floating Shadow Below */}
      <div
        className="absolute -bottom-2 w-3/4 h-2 rounded-full opacity-60 blur-sm"
        style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0.7) 0%, transparent 80%)" }}
      />
    </motion.div>
  );
}

// ── 2. Floating 3D Medical Capsule ──
export function Glossy3DCapsule({ className = "w-14 h-8" }: { className?: string }) {
  return (
    <motion.div
      animate={{ y: [0, -5, 0], rotate: [-12, -8, -12] }}
      transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut" }}
      className={`relative ${className}`}
    >
      <div
        className="w-full h-full rounded-full flex shadow-xl relative overflow-hidden"
        style={{
          boxShadow: "0 10px 20px rgba(37,99,235,0.25), inset 0 2px 4px rgba(255,255,255,0.4)",
        }}
      >
        {/* Left half: Medical Blue */}
        <div
          className="w-1/2 h-full"
          style={{
            background: "linear-gradient(135deg, #60a5fa 0%, #2563eb 60%, #1e40af 100%)",
          }}
        />
        {/* Right half: Crisp Medical White */}
        <div
          className="w-1/2 h-full"
          style={{
            background: "linear-gradient(135deg, #ffffff 0%, #e2e8f0 70%, #94a3b8 100%)",
          }}
        />
        {/* Central Band */}
        <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-black/20" />
        {/* Glass Sheen */}
        <div
          className="absolute top-0.5 inset-x-2 h-1.5 rounded-full"
          style={{
            background: "linear-gradient(180deg, rgba(255,255,255,0.8) 0%, transparent 100%)",
          }}
        />
      </div>
    </motion.div>
  );
}

// ── 3. Floating 3D Blood/Urine Test Tube ──
export function Glossy3DTestTube({ type = "blood", className = "w-8 h-20" }: { type?: "blood" | "urine"; className?: string }) {
  const isBlood = type === "blood";
  const liquidGradient = isBlood
    ? "linear-gradient(180deg, #ef4444 0%, #b91c1c 80%, #7f1d1d 100%)"
    : "linear-gradient(180deg, #fbbf24 0%, #d97706 80%, #b45309 100%)";
  const capColor = isBlood ? "#dc2626" : "#f59e0b";

  return (
    <motion.div
      animate={{ y: [0, -6, 0], rotate: [8, 12, 8] }}
      transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
      className={`relative flex flex-col items-center ${className}`}
    >
      {/* Rubber Cap */}
      <div
        className="w-6 h-3 rounded-t-sm shadow-md"
        style={{
          background: `linear-gradient(180deg, ${capColor} 0%, #78350f 100%)`,
        }}
      />
      {/* Glass Tube Body */}
      <div
        className="w-5 flex-1 rounded-b-full relative overflow-hidden border border-white/50 backdrop-blur-xs flex flex-col justify-end"
        style={{
          background: "linear-gradient(90deg, rgba(255,255,255,0.4) 0%, rgba(240,249,255,0.1) 40%, rgba(255,255,255,0.5) 100%)",
          boxShadow: "0 8px 16px rgba(0,0,0,0.12), inset 0 0 6px rgba(255,255,255,0.6)",
        }}
      >
        {/* Liquid */}
        <div
          className="w-full h-3/5 rounded-b-full relative"
          style={{ background: liquidGradient }}
        >
          {/* Meniscus wave */}
          <div className="absolute -top-1 inset-x-0 h-1.5 rounded-full bg-white/40" />
        </div>
        {/* Graduation Marks */}
        <div className="absolute top-4 left-1 w-1.5 h-0.5 bg-slate-400/80" />
        <div className="absolute top-6 left-1 w-2.5 h-0.5 bg-slate-400/80" />
        <div className="absolute top-8 left-1 w-1.5 h-0.5 bg-slate-400/80" />
        <div className="absolute top-10 left-1 w-2.5 h-0.5 bg-slate-400/80" />
      </div>
    </motion.div>
  );
}

// ── 4. Lottie-Style Animated OCR Scanner ──
export function LottieScanningLaser() {
  return (
    <div className="relative w-28 h-28 flex items-center justify-center">
      {/* Outer Rotating Pulse Ring */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
        className="absolute inset-0 rounded-full border-2 border-dashed border-blue-400/60"
      />
      {/* Concentric Glow Circle */}
      <motion.div
        animate={{ scale: [1, 1.15, 1], opacity: [0.6, 0.2, 0.6] }}
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        className="absolute inset-2 rounded-full bg-blue-500/15"
      />
      {/* Document Icon in Center */}
      <div className="relative w-12 h-16 bg-white rounded-lg shadow-lg border border-slate-200 flex flex-col p-2 space-y-1.5 overflow-hidden">
        <div className="w-6 h-1 bg-blue-600 rounded-full" />
        <div className="w-8 h-1 bg-slate-300 rounded-full" />
        <div className="w-7 h-1 bg-slate-300 rounded-full" />
        <div className="w-5 h-1 bg-slate-300 rounded-full" />
        {/* Laser Sweep Line */}
        <motion.div
          animate={{ top: ["0%", "100%", "0%"] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_8px_#38bdf8]"
        />
      </div>
    </div>
  );
}

