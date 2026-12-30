import { services, type Service } from "@/content/services";
import { hours, site } from "@/content/site";

export type BookingRequest = {
  service: Service;
  day: string;
  patchTest: "arrange" | "recent" | null;
  name: string;
  phone: string;
  notes: string;
};

export type FieldErrors = Partial<
  Record<"service" | "day" | "patch" | "name" | "phone" | "terms", string>
>;

const text = (form: FormData, key: string, max: number) => {
  const value = form.get(key);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
};

export function readBookingRequest(
  form: FormData,
): { ok: true; request: BookingRequest } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};

  const service = services.find((s) => s.id === form.get("service"));
  if (!service) errors.service = "Choose a service.";

  const day = hours.find((slot) => slot.day === form.get("day"))?.day;
  if (!day) errors.day = "Choose a day.";

  const patch = form.get("patch");
  const patchTest = patch === "arrange" || patch === "recent" ? patch : null;
  if (service?.colour && !patchTest) errors.patch = "Tell us about your patch test.";

  const name = text(form, "name", 120);
  if (!name) errors.name = "Tell us your name.";

  const phone = text(form, "phone", 40);
  if (phone.replace(/\D/g, "").length < 10) {
    errors.phone = "Enter a phone number we can ring, with its area code.";
  }

  if (form.get("terms") !== "on") errors.terms = "Please read and accept the cancellation terms.";

  if (!service || !day || Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    request: {
      service,
      day,
      patchTest: service.colour ? patchTest : null,
      name,
      phone,
      notes: text(form, "notes", 1000),
    },
  };
}

const patchLine = {
  arrange: "Please arrange a patch test for me.",
  recent: "I have had a patch test with you in the last 3 weeks.",
};

/** A pre-written email, for when no booking system is connected. */
export function bookingEmail({ service, day, patchTest, name, phone, notes }: BookingRequest) {
  const lines = [
    "Hello,",
    "",
    `I would like to book: ${service.name}`,
    `Day that suits: ${day}`,
    ...(patchTest ? [patchLine[patchTest]] : []),
    ...(notes ? [`Worth knowing: ${notes}`] : []),
    "",
    "I understand the cancellation terms.",
    "",
    name,
    phone,
  ];
  const body = lines.join("\r\n");
  const query = `subject=${encodeURIComponent(`Appointment request: ${service.name}`)}&body=${encodeURIComponent(body)}`;
  return `mailto:${site.email}?${query}`;
}
