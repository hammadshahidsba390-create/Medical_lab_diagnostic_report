import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { Brand } from "@/components/Brand";
import { PartnerLogos } from "@/components/PartnerLogos";

const authPhoto =
  "https://images.pexels.com/photos/8442574/pexels-photo-8442574.jpeg?auto=compress&cs=tinysrgb&w=1600";

export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-2">
      <aside className="relative hidden min-h-screen overflow-hidden bg-navy-900 lg:flex">
        <Image
          src={authPhoto}
          alt="A medical professional working with laboratory equipment"
          fill
          priority
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-navy-950/90 via-navy-950/65 to-primary-800/70" />
        <div className="relative z-10 flex w-full flex-col justify-between p-10 xl:p-14">
          <Brand tone="light" />
          <div className="max-w-lg pb-8">
            <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur">
              <ShieldCheck aria-hidden="true" className="h-4 w-4" />
              A calmer way to review lab reports
            </span>
            <h1 className="text-4xl font-bold leading-tight tracking-tight text-white xl:text-5xl">
              Clear information for your next conversation.
            </h1>
            <p className="mt-5 max-w-md text-base leading-7 text-white/80">
              Review the values from your report, check them against the printed ranges, and bring clearer questions to your care team.
            </p>
            <Link
              href="/#how-it-works"
              className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-white underline-offset-4 hover:underline"
            >
              See how it works <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
          <div className="space-y-4">
            <PartnerLogos variant="footer" />
            <p className="text-xs leading-5 text-white/65">
              Educational information only. This is not a diagnosis. Please discuss your results with your doctor.
            </p>
          </div>
        </div>
      </aside>

      <main className="flex min-h-screen flex-col px-4 py-6 sm:px-8 sm:py-8 lg:justify-center lg:px-12 xl:px-20">
        <div className="mx-auto flex w-full max-w-md items-center justify-between">
          <Brand compact />
          <Link href="/" className="text-sm font-medium text-slate-500 hover:text-primary-700">
            Home
          </Link>
        </div>

        <div className="relative mx-auto mt-7 h-28 w-full max-w-md overflow-hidden rounded-2xl bg-navy-900 lg:hidden">
          <Image
            src={authPhoto}
            alt=""
            fill
            sizes="(max-width: 1023px) 100vw, 0px"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-navy-950/85 to-primary-800/65" />
          <p className="absolute bottom-4 left-4 max-w-xs text-base font-semibold leading-snug text-white">
            A clearer view of your laboratory report.
          </p>
        </div>

        <div className="mx-auto mt-7 w-full max-w-md lg:mt-10">{children}</div>
        <p className="mx-auto mt-8 max-w-md text-center text-xs leading-5 text-slate-500 lg:hidden">
          Educational information only. This is not a diagnosis. Please discuss your results with your doctor.
        </p>
        <div className="mx-auto mt-4 flex justify-center lg:hidden">
          <PartnerLogos variant="compact" />
        </div>
      </main>
    </div>
  );
}
