import type { ImageKey } from "./images";

/** Pages draw the matching table or chart beside the answer. */
export type FaqExtra = "hours" | "patch-test" | "cancellation" | "models";

export type Faq = {
  id: string;
  topic: string;
  question: string;
  answer: string[];
  extra?: FaqExtra;
  image?: ImageKey;
  /** Hidden while the matching switch in content/site.ts is off. */
  needs?: "drinks" | "dogs";
};

export const faqs: Faq[] = [
  { id: "hours", topic: "Hours & finding us", question: "When are you open, and where?", answer: ["We’re at 46 Calder Road in Bellsquarry, on the south side of Livingston. Two late nights a week, so you can come after work."], extra: "hours" },
  { id: "patch-tests", topic: "Patch tests", question: "Do I need a patch test?", answer: ["For any colour, yes, every time you’re new to us or it’s been more than three weeks. It’s a dab behind the ear, it takes under two minutes, and you can walk in for one.", "It has to be done at least 48 hours before, because that’s how long a reaction can take to show. Allergies to hair colour can start at any time, even after years without trouble. Without a clear test we can’t put colour on, whoever you are."], extra: "patch-test" },
  { id: "prices", topic: "Prices", question: "Why do your prices say “from”?", answer: ["Because two people can ask for the same balayage and need very different amounts of colour and time. You’ll see a starting price when you book. We look at your hair, tell you what it will cost, and nothing begins until you’re happy with it."] },
  { id: "deposits", topic: "Cards & deposits", question: "Why do you ask for a card?", answer: ["To hold your time. Nothing is taken when you save a card, and we only use it for a late cancellation or a missed visit. If you’d rather not leave one, you can pay a deposit instead and it comes off your bill."] },
  { id: "cancelling", topic: "Cancelling", question: "What if my plans change?", answer: ["Ring us as soon as you know. Cancellations are by phone only, so we can offer your time to someone on the waiting list and find you another."], extra: "cancellation" },
  { id: "drinks", topic: "Drinks", question: "Can I have a drink while I’m there?", answer: ["Please do. There’s coffee and tea, and we’re licensed, so a spritz or a glass of something is no trouble at all while your colour takes."], needs: "drinks", image: "spritzHand" },
  { id: "dogs", topic: "Dogs", question: "Can my dog come too?", answer: ["Calm dogs are very welcome. It can get busy, with dryers going and people moving about, so think about whether yours would enjoy it. Tell us when you book so we know to expect them."], needs: "dogs", image: "dogWide" },
  { id: "models", topic: "Models & apprentices", question: "Can I be a hair model?", answer: ["Yes, and there are two ways. Our apprentices take training appointments at a reduced rate. They run longer, and a mentor checks the work before, during and after.", "We also look for models for competition and editorial work. Send Kirsty a photo of your hair as it is today, and tell us what you’d be happy to change."], extra: "models", image: "mentor" },
  { id: "award", topic: "The award", question: "What’s the award on the mantelpiece?", answer: ["Scotland’s Business Awards, 2016: National Winner, Best Scottish Business. It’s on the ledge by the stone wall."], image: "award" },
];
