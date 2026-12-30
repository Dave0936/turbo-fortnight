import { tenant as salon } from "../../shared/tenant";
import { useSession } from "../session";

export type Phone = { display: string; e164: string };

/** The salon's number from the server, or the built-in one while that loads. */
export const useSalonPhone = (): Phone => useSession().tenant?.phone ?? salon.phone;

export const PhoneLink = ({ phone }: { phone: Phone }) => (
  <a href={`tel:${phone.e164}`} style={{ whiteSpace: "nowrap", color: "var(--ink)", textUnderlineOffset: 5 }}>
    {phone.display}
  </a>
);
