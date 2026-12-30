import type { Post } from "./index";

/** Only what is on the certificate is stated. The rest is for the salon to add. */
export const award: Post = {
  slug: "the-certificate-on-the-mantelpiece",
  subject: "The salon",
  title: "The certificate on the mantelpiece",
  standfirst: "National Winner, Best Scottish Business. Scotland’s Business Awards, 2016.",
  image: "award",
  status: "draft",
  body: [
    { kind: "text", text: "People usually notice it from the chair. It’s a small black frame on the timber ledge, between a candle and whatever greenery is in that week, and it says National Winner, Best Scottish Business." },
    { kind: "text", text: "Scotland’s Business Awards gave it to us in 2016. Not best salon: best business. For a hairdresser in a stone cottage in Bellsquarry, that still takes a bit of believing." },
    { kind: "quote", text: "Not best salon. Best business." },
    { kind: "text", text: "We keep it where we can see it because it’s a useful thing to live up to. The hair has to be right, and so does everything round it: answering the phone, running to time, telling you what something will cost before we start." },
    { kind: "text", text: "Ask Kirsty about it next time you’re in." },
  ],
};
