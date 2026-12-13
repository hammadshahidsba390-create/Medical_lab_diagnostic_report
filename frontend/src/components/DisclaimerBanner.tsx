import React from "react";
import { AlertTriangle } from "lucide-react";

export function DisclaimerBanner() {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
      <p className="text-sm leading-relaxed text-amber-900">
        <strong>Educational information only.</strong> This is not a diagnosis. Please discuss your
        results with your doctor.
      </p>
    </div>
  );
}

