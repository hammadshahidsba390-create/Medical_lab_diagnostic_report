import Link from "next/link";
import { ArrowLeft, FileQuestion } from "lucide-react";
import { Brand } from "@/components/Brand";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col bg-page-bg px-4 py-6 sm:px-8">
      <div className="mx-auto w-full max-w-7xl"><Brand /></div>
      <div className="mx-auto my-auto max-w-xl py-20 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-50 text-primary-700">
          <FileQuestion aria-hidden="true" className="h-8 w-8" />
        </span>
        <p className="mt-6 text-sm font-semibold text-primary-700">Page not found</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">We couldn’t find that page.</h1>
        <p className="mt-3 text-base leading-7 text-slate-600">The address may have changed, or the page may no longer be available.</p>
        <Button asChild className="mt-7"><Link href="/" ><ArrowLeft aria-hidden="true" className="h-4 w-4" />Back to home</Link></Button>
      </div>
      <p className="mx-auto w-full max-w-7xl text-xs text-slate-500">Educational information only. This is not a diagnosis. Please discuss your results with your doctor.</p>
    </main>
  );
}
