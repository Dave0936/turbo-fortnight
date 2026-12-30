import { Motion } from "@/components/Motion";
import { ClientNotes } from "@/components/sections/ClientNotes";
import { House } from "@/components/sections/House";
import { Lookbook } from "@/components/sections/Lookbook";
import { Method } from "@/components/sections/Method";
import { Opening } from "@/components/sections/Opening";
import { SalonTable } from "@/components/sections/SalonTable";
import { Studies } from "@/components/sections/Studies";

export default function HomePage() {
  return (
    <main className="overflow-x-clip">
      <Opening />
      <House />
      <Studies />
      <Method />
      <Lookbook />
      <SalonTable />
      <ClientNotes />
      <Motion />
    </main>
  );
}
