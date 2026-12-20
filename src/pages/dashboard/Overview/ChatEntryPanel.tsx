import { MessagesSquare, MessageSquare, ArrowLeftRight, Package, MapPin, LifeBuoy } from "lucide-react";
import { Link } from "react-router-dom";

const chips = [
  { label: "Compare prices", icon: ArrowLeftRight },
  { label: "Book a delivery", icon: Package },
  { label: "Track a parcel", icon: MapPin },
  { label: "Get support", icon: LifeBuoy },
];

interface Props {
  onOpenChat: () => void;
}

// Dashboard-native twin of the landing page's chat invite (ChatEntryCTA) —
// positioned where the old FAQ-links-only SupportPanel used to sit, so chat
// reads as the primary way to get anything done here (quotes, booking,
// tracking, support), not a fallback next to a plain form.
export default function ChatEntryPanel({ onOpenChat }: Props) {
  return (
    <div className="lg:w-[40%] bg-white xl:p-10 py-6 px-4 rounded-3xl flex flex-col">
      <MessagesSquare aria-hidden="true" className="text-brand" size={30} />

      <h3 className="mt-3 text-md font-clash font-semibold text-brand">
        Prefer to chat?
      </h3>
      <p className="mt-2 text-sm text-neutral600">
        Compare prices, book a delivery, track a parcel, or get support —
        all in one chat. No forms to fill in, just tell us what you need.
      </p>

      <button
        type="button"
        onClick={onOpenChat}
        className="mt-6 flex items-center justify-center gap-2 w-full font-medium cursor-pointer bg-brand rounded-full px-4 py-3 text-white"
      >
        <MessageSquare size={16} />
        Start a chat
      </button>

      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3">
        {chips.map(({ label, icon: Icon }) => (
          <button
            key={label}
            type="button"
            onClick={onOpenChat}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-brand"
          >
            <Icon size={14} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      <Link
        to="/faq"
        className="mt-6 text-xs font-medium text-neutral600 underline underline-offset-2"
      >
        Prefer to browse our FAQs instead?
      </Link>
    </div>
  );
}
