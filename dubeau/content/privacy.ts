import { SETTLE_HOURS, VALID_DAYS } from "@/lib/salon/patch-test";
import { site } from "./site";

export type PolicySection = {
  id: string;
  title: string;
  body: string[];
  list?: { name: string; text: string }[];
  table?: "cancellation";
};

/**
 * A draft in plain English for the salon and its solicitor to check. Square
 * brackets mark what only the salon can fill in.
 */
export const privacySections: PolicySection[] = [
  { id: "who-we-are", title: "Who we are", body: [
    `${site.name} is at ${site.address.street}, ${site.address.area}, ${site.address.town} ${site.address.postcode}. We’re responsible for the information described here. [Registered company name and number, and ICO registration number.]`,
    `For anything about your information, write to ${site.email} or ring ${site.phones[0]!.label}.`,
  ] },
  { id: "what-we-keep", title: "What we keep, and why", body: ["We only ask for what we need to do your hair safely and keep your appointment."], list: [
    { name: "Your name, mobile and email", text: "to make your booking and get in touch about it. We need these to provide the service you asked for." },
    { name: "Your visits and colour notes", text: "so we can repeat what worked. This is in our legitimate interest, and yours." },
    { name: "Your patch-test results and any reaction", text: "to keep you safe. This is health information, so we ask for your clear consent before we record it." },
    { name: "Your drink, and whether you bring a dog", text: "if you’d like us to remember. Leave them out if you’d rather." },
  ] },
  { id: "patch-tests", title: "Patch-test records", body: [
    `Colour needs a clear patch test between ${SETTLE_HOURS} hours and ${VALID_DAYS / 7} weeks before your visit. We keep the date, the result and who did it.`,
    "If a member of staff ever makes an exception, their name, the time and the reason are kept too. You can ask to see your record whenever you like. If you ask us not to keep one, we can’t put colour on your hair.",
  ] },
  { id: "cards", title: "Cards and deposits", body: [
    "Card details go straight to Stripe, who process payments for us. We never see or store your full card number. We can see the card type, its last four digits and when it runs out.",
    "Saving a card takes no money. By saving one you agree we may charge it for a late cancellation or a missed visit, at the rates below and no others. A member of the team decides each time; it never happens automatically. You’ll get a receipt.",
    "If you pay a deposit instead, it comes off your bill.",
  ] },
  { id: "booking-terms", title: "Booking terms", body: [
    "When you book, you tick a box to accept these terms. We record the version you agreed to and the time. If we change them later, your booking keeps the terms you accepted.",
    `Please cancel by phone, on ${site.phones[0]!.label}. A percentage is of the price estimate you were shown for the service.`,
  ], table: "cancellation" },
  { id: "sharing", title: "Who else sees it", body: [
    "Stripe, for payments. The companies that host our booking system and send our texts and emails, who act only on our instructions. [Names of each.] We don’t sell your information, and we don’t share it for anyone else’s marketing.",
  ] },
  { id: "photographs", title: "Photographs", body: [
    "We only photograph your hair if you say yes, and only publish a picture if you say yes to that as well. Change your mind and we’ll take it down.",
  ] },
  { id: "how-long", title: "How long we keep it", body: [
    "Client records: [number] years after your last visit. Patch-test records: [number] years, in case of a claim. Payment records: six years, as tax law requires. After that we delete them.",
  ] },
  { id: "your-rights", title: "Your rights", body: [
    `You can ask for a copy of what we hold, ask us to correct or delete it, ask us to stop using it, or withdraw your consent. Write to ${site.email} and we’ll reply within one month.`,
    "If you’re unhappy with how we’ve handled it, please tell us first. You can also complain to the Information Commissioner’s Office at ico.org.uk.",
  ] },
  { id: "cookies", title: "Cookies", body: [
    "This website sets no advertising or tracking cookies. If you save a card, Stripe sets its own to prevent fraud.",
  ] },
];
