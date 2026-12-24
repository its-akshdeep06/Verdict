import { PublicShell } from "@/components/layout/PublicShell";
import { ButtonLink } from "@/components/ui/Primitives";
import { BrandLogoMark } from "@/components/ui/BrandMark";

export default function NotFound() {
  return (
    <PublicShell>
      <div className="max-w-lg mx-auto px-5 py-24 sm:py-32">
        <div className="bg-ivory rounded-[18px] p-10 text-center apple-shadow">
          <div className="flex justify-center mb-5">
            <BrandLogoMark tone="dark" size="lg" />
          </div>
          <h1 className="font-display text-3xl font-semibold text-ink tracking-[-0.03em]">
            Page not found
          </h1>
          <p className="text-sm text-umber mt-3 leading-relaxed">
            The page you requested may have moved, never existed, or require an
            active event session.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <ButtonLink href="/">Return home</ButtonLink>
            <ButtonLink href="/events" variant="secondary">
              Explore hackathons
            </ButtonLink>
          </div>
        </div>
      </div>
    </PublicShell>
  );
}
