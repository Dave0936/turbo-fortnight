import { LookLedger } from "@/components/LookLedger";
import { RunningTitle } from "@/components/RunningTitle";
import { services } from "@/content/services";
import { getImage } from "@/lib/images";

export function Lookbook() {
  const looks = services.map((service) => ({ service, image: getImage(service.image) }));
  return (
    <section id="hair" className="scroll-mt-19 py-chapter">
      <RunningTitle>Services &amp; lookbook</RunningTitle>
      <LookLedger looks={looks} />
    </section>
  );
}
