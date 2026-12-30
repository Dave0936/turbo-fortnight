import type { Metadata } from "next";
import { Colophon } from "@/components/Colophon";
import { Cancellation } from "@/components/Facts";
import { Title } from "@/components/Lines";
import { SectionIndex } from "@/components/SectionIndex";
import { cancellationPolicy, privacyPolicy } from "@/content/policies";
import { privacySections } from "@/content/privacy";

const draft = privacyPolicy.status === "draft";

export const metadata: Metadata = {
  title: "Privacy & booking terms",
  description: "How Du Beau looks after your details, patch-test records and card, and the terms you accept when you book.",
  alternates: { canonical: "/privacy-policy" },
  robots: draft ? { index: false } : undefined,
};

export default function PrivacyPage() {
  return (
    <>
      <main>
        <section className="op" style={{ paddingBottom: "6cqw" }}>
          <Title caps="Privacy" soft="& booking terms" now />
          <div data-rise className="st" style={{ marginTop: 28, justifyItems: "start" }}>
            <p className="sm hu">Privacy notice, version {privacyPolicy.version}. Booking terms, version {cancellationPolicy.version}, in use from {cancellationPolicy.inUseFrom}.</p>
            {draft && <p className="note w">Draft. The parts in square brackets need the salon’s details, and a solicitor should read it before it’s used.</p>}
          </div>
        </section>
        <div className="doc">
          <SectionIndex label="On this page" items={privacySections.map(({ id, title }) => ({ id, name: title }))} />
          <div>
            {privacySections.map((section) => (
              <section key={section.id} id={section.id}>
                <h2 className="se">{section.title}</h2>
                {section.body.map((text) => <p key={text}>{text}</p>)}
                {section.list && <ul>{section.list.map((item) => <li key={item.name}><b>{item.name}</b>, {item.text}</li>)}</ul>}
                {section.table === "cancellation" && <Cancellation />}
              </section>
            ))}
          </div>
        </div>
      </main>
      <Colophon />
    </>
  );
}
