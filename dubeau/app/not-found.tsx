import Link from "next/link";
import { Colophon } from "@/components/Colophon";
import { PhoneLink } from "@/components/Facts";
import { Title } from "@/components/Lines";

export default function NotFound() {
  return (
    <>
      <main className="op" style={{ paddingBottom: "12cqw" }}>
        <Title className="t0" caps="Lost" soft="your way?" now />
        <p className="w hu" style={{ marginTop: "4cqw" }}>That page has moved, or never was. Try <Link className="ln" href="/hair">hair</Link>, the <Link className="ln" href="/portfolio">lookbook</Link> or <Link className="ln" href="/faq">good to know</Link>. Or ring <PhoneLink />.</p>
      </main>
      <Colophon />
    </>
  );
}
