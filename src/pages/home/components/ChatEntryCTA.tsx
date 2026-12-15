import { MessagesSquare, MessageSquare, Mic, ArrowLeftRight, Package, MapPin } from "lucide-react";

const chips = [
  { label: "Compare delivery prices", icon: ArrowLeftRight },
  { label: "Book a delivery", icon: Package },
  { label: "Find a bus & lights", icon: MapPin },
];

export default function ChatEntryCTA() {
  return (
    <div className="landing-chat-cta">
      <div className="landing-chat-cta-main">
        <MessagesSquare aria-hidden="true" className="landing-chat-cta-icon" />

        <div className="landing-chat-cta-copy">
          <h3>Prefer to chat?</h3>
          <p>Tell us what you need — compare delivery prices, book a delivery or find a bus. Type a message or send a voice note.</p>
          <p className="landing-chat-cta-subnote">No forms to fill in. Just tell us what you need.</p>
        </div>

        <div className="landing-chat-cta-actions">
          <button type="button" className="landing-chat-cta-button">
            <MessageSquare aria-hidden="true" />
            Start a chat
          </button>
          <button type="button" className="landing-chat-cta-button landing-chat-cta-button-secondary">
            <Mic aria-hidden="true" />
            Send a voice note
          </button>
        </div>
      </div>

      <div className="landing-chat-cta-chips">
        {chips.map(({ label, icon: Icon }) => (
          <button key={label} type="button" className="landing-chat-cta-chip">
            <Icon aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
