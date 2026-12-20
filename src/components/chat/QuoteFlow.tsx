import { useEffect, useRef, useState } from "react";
import { Autocomplete } from "@react-google-maps/api";
import {
  ChevronDown,
  CreditCard,
  Loader2,
  LogIn,
  MapPin,
  Navigation,
  Package,
  Search,
  Sparkles,
  UserPlus,
} from "lucide-react";
import type {
  BookQuoteResult,
  InstantQuoteResult,
  PackageTypeOption,
  PackageTypesResult,
  QuoteOption,
} from "@/lib/webchat/types";
import { markChatReturnPending } from "@/lib/preSigninChat";

interface Props {
  getInstantQuotes: (params: {
    pickupPlaceId: string;
    dropoffPlaceId: string;
    pickupDate: string;
    pickupTime: string;
    packageTypeId?: string;
    weight?: string;
  }) => Promise<InstantQuoteResult>;
  listPackageTypes: () => Promise<PackageTypesResult>;
  bookQuote: (params: {
    quoteId: string;
    receiverName: string;
    receiverPhone: string;
  }) => Promise<BookQuoteResult>;
}

type Step = "form" | "results" | "contact" | "payment";

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatPrice(quote: QuoteOption): string {
  const total = Number(quote.courierCost) + quote.serviceCharge;
  return `${quote.currency} ${total.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

export default function QuoteFlow({ getInstantQuotes, listPackageTypes, bookQuote }: Props) {
  const [step, setStep] = useState<Step>("form");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsAccount, setNeedsAccount] = useState(false);

  const pickupRef = useRef<google.maps.places.Autocomplete | null>(null);
  const dropoffRef = useRef<google.maps.places.Autocomplete | null>(null);
  const [pickupPlace, setPickupPlace] = useState<{ placeId: string; label: string } | null>(null);
  const [dropoffPlace, setDropoffPlace] = useState<{ placeId: string; label: string } | null>(null);
  const [pickupDate, setPickupDate] = useState(todayIso());
  const [pickupTime, setPickupTime] = useState<"10:00" | "14:00">("10:00");

  const [packageTypes, setPackageTypes] = useState<PackageTypeOption[]>([]);
  const [packageTypesLoaded, setPackageTypesLoaded] = useState(false);
  const [packageOpen, setPackageOpen] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<PackageTypeOption | null>(null);

  useEffect(() => {
    if (!packageOpen || packageTypesLoaded) return;
    void listPackageTypes().then((result) => {
      setPackageTypes(result.data ?? []);
      setPackageTypesLoaded(true);
    });
  }, [packageOpen, packageTypesLoaded, listPackageTypes]);

  const [quotes, setQuotes] = useState<QuoteOption[]>([]);
  const [routeLabel, setRouteLabel] = useState<{ pickup?: string; dropoff?: string }>({});
  const [selectedQuote, setSelectedQuote] = useState<QuoteOption | null>(null);
  const [receiverName, setReceiverName] = useState("");
  const [receiverPhone, setReceiverPhone] = useState("");
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);

  const handleGetQuotes = async () => {
    if (!pickupPlace || !dropoffPlace) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await getInstantQuotes({
        pickupPlaceId: pickupPlace.placeId,
        dropoffPlaceId: dropoffPlace.placeId,
        pickupDate,
        pickupTime,
        packageTypeId: selectedPackage?.id,
        weight: selectedPackage ? String(selectedPackage.maxWeight) : undefined,
      });
      if (!result.ok) {
        setError(result.message ?? "Could not fetch quotes. Please try again.");
        return;
      }
      if (!result.data?.length) {
        setError("No couriers are available for this route and date yet. Try a different date.");
        return;
      }
      setQuotes(result.data);
      setRouteLabel({ pickup: result.pickupLabel, dropoff: result.dropoffLabel });
      setStep("results");
    } catch {
      setError("Could not fetch quotes. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleBook = async () => {
    if (!selectedQuote) return;
    const phone = receiverPhone.trim();
    if (!receiverName.trim() || phone.length !== 11) {
      setError("Enter the receiver's full name and an 11-digit phone number.");
      return;
    }
    setSubmitting(true);
    setError(null);
    setNeedsAccount(false);
    try {
      const result = await bookQuote({
        quoteId: selectedQuote.id,
        receiverName: receiverName.trim(),
        receiverPhone: phone,
      });
      if (!result.ok) {
        if (result.actionHint === "onboarding-user" || result.missingFields?.includes("sendeetId")) {
          setNeedsAccount(true);
        } else {
          setError(result.message ?? "Could not start this booking. Please try again.");
        }
        return;
      }
      if (result.data?.authorizationUrl) {
        setPaymentUrl(result.data.authorizationUrl);
        setStep("payment");
      } else {
        setError("Booking started, but no payment link came back. Please try again.");
      }
    } catch {
      setError("Could not start this booking. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (step === "payment") {
    return (
      <div className="mt-2 flex flex-col gap-2 rounded-xl border border-[#d7e4df] bg-[#f7fbf9] p-3">
        <p className="text-[13px] font-semibold text-[#101b22]">Almost there!</p>
        <p className="text-[12px] text-[#5b6b66]">
          Complete payment to confirm your booking with {selectedQuote?.courierName}.
        </p>
        {paymentUrl && (
          <a
            href={paymentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-[#005b46] px-3.5 py-2 text-[13px] font-semibold text-white"
          >
            <CreditCard size={14} />
            Pay now
          </a>
        )}
      </div>
    );
  }

  if (step === "contact" && selectedQuote) {
    return (
      <div className="mt-2 flex flex-col gap-2.5 rounded-xl border border-[#d7e4df] bg-[#f7fbf9] p-3">
        <p className="text-[13px] font-semibold text-[#101b22]">
          Who's receiving this delivery?
        </p>
        <p className="text-[12px] text-[#5b6b66]">
          {selectedQuote.courierName} · {formatPrice(selectedQuote)}
        </p>
        <input
          type="text"
          value={receiverName}
          onChange={(event) => setReceiverName(event.target.value)}
          placeholder="Receiver's full name"
          className="w-full rounded-lg border border-[#d7e4df] px-3 py-2 text-sm outline-none focus:border-[#005b46]"
        />
        <input
          type="tel"
          value={receiverPhone}
          onChange={(event) => setReceiverPhone(event.target.value.replace(/\D/g, "").slice(0, 11))}
          placeholder="Receiver's phone number"
          className="w-full rounded-lg border border-[#d7e4df] px-3 py-2 text-sm outline-none focus:border-[#005b46]"
        />
        {error && <p className="text-xs text-red-600">{error}</p>}
        {needsAccount && (
          <div className="flex flex-col gap-2">
            <p className="text-xs text-[#5b6b66]">
              You'll need a Sendeet account to complete this booking — sign up if you're new, or log in if you already have one from a previous visit.
            </p>
            <div className="flex gap-2">
              <a
                href="/signup?ref=chat"
                onClick={markChatReturnPending}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#005b46] py-2 text-[13px] font-semibold text-white"
              >
                <UserPlus size={14} />
                Sign up
              </a>
              <a
                href="/signin?ref=chat"
                onClick={markChatReturnPending}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#005b46] py-2 text-[13px] font-semibold text-[#005b46]"
              >
                <LogIn size={14} />
                Log in
              </a>
            </div>
          </div>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => { setStep("results"); setError(null); setNeedsAccount(false); }}
            className="rounded-full px-3 py-2 text-[13px] font-medium text-[#5b6b66] hover:bg-[#eef1f0]"
          >
            Back
          </button>
          {!needsAccount && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleBook()}
              className="flex-1 rounded-full bg-[#005b46] py-2 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Booking…" : "Confirm booking"}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (step === "results") {
    return (
      <div className="mt-2 flex flex-col gap-2 rounded-xl border border-[#d7e4df] bg-[#f7fbf9] p-3">
        <p className="text-[12px] text-[#5b6b66]">
          {routeLabel.pickup} → {routeLabel.dropoff}
        </p>
        {quotes.map((quote) => (
          <button
            key={quote.id}
            type="button"
            onClick={() => { setSelectedQuote(quote); setStep("contact"); setError(null); }}
            className="flex w-full items-center justify-between rounded-xl border border-[#d7e4df] bg-white px-3 py-2.5 text-left transition hover:border-[#005b46]"
          >
            <span className="flex flex-col gap-0.5">
              <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[#101b22]">
                {quote.courierName}
                {quote.isCheapest && (
                  <span className="rounded-full bg-[#e3f8ee] px-1.5 py-0.5 text-[10px] font-medium text-[#005b46]">
                    Cheapest
                  </span>
                )}
                {quote.isFastest && (
                  <span className="rounded-full bg-[#eaf5ff] px-1.5 py-0.5 text-[10px] font-medium text-[#0b6bcb]">
                    Fastest
                  </span>
                )}
              </span>
              <span className="text-[11px] text-[#8a938f]">
                Est. delivery {new Date(quote.estimatedDeliveryDate).toLocaleDateString()}
              </span>
            </span>
            <span className="text-[13px] font-semibold text-[#005b46]">{formatPrice(quote)}</span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="mt-2 flex flex-col gap-2 rounded-xl border border-[#d7e4df] bg-[#f7fbf9] p-3">
      <p className="flex items-center gap-1.5 text-[13px] font-semibold text-[#101b22]">
        <Sparkles size={14} className="text-[#005b46]" />
        Get a quote
      </p>

      <div className="rounded-xl border border-[#d7e4df] bg-white px-3 py-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8a938f]">
            Pickup address
          </span>
          <Search size={12} className="text-[#005b46]" />
        </div>
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#e3f8ee] text-[#005b46]">
            <Navigation size={16} />
          </span>
          <Autocomplete
            onLoad={(instance) => { pickupRef.current = instance; }}
            onPlaceChanged={() => {
              const result = pickupRef.current?.getPlace();
              if (!result?.place_id) return;
              setPickupPlace({
                placeId: result.place_id,
                label: result.formatted_address ?? result.name ?? "Pickup address",
              });
            }}
            options={{ componentRestrictions: { country: "ng" } }}
            className="w-full min-w-0 flex-1"
          >
            <input
              type="text"
              placeholder="Enter pickup address"
              className="w-full bg-transparent text-sm outline-none placeholder:text-[#9aa8a3]"
            />
          </Autocomplete>
        </div>
      </div>

      <div className="rounded-xl border border-[#d7e4df] bg-white px-3 py-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8a938f]">
            Destination address
          </span>
          <Search size={12} className="text-[#005b46]" />
        </div>
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#e3f8ee] text-[#005b46]">
            <MapPin size={16} />
          </span>
          <Autocomplete
            onLoad={(instance) => { dropoffRef.current = instance; }}
            onPlaceChanged={() => {
              const result = dropoffRef.current?.getPlace();
              if (!result?.place_id) return;
              setDropoffPlace({
                placeId: result.place_id,
                label: result.formatted_address ?? result.name ?? "Drop-off address",
              });
            }}
            options={{ componentRestrictions: { country: "ng" } }}
            className="w-full min-w-0 flex-1"
          >
            <input
              type="text"
              placeholder="Enter destination address"
              className="w-full bg-transparent text-sm outline-none placeholder:text-[#9aa8a3]"
            />
          </Autocomplete>
        </div>
      </div>

      <div className="rounded-xl border border-[#d7e4df] bg-white px-3 py-2.5">
        <button
          type="button"
          onClick={() => setPackageOpen((value) => !value)}
          className="flex w-full flex-col gap-1.5 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8a938f]">
              Package
            </span>
            <ChevronDown size={14} className={`text-[#8a938f] transition ${packageOpen ? "rotate-180" : ""}`} />
          </div>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#e3f8ee] text-[#005b46]">
              <Package size={16} />
            </span>
            {selectedPackage ? (
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-[#101b22]">
                  {selectedPackage.name}
                </span>
                <span className="block text-xs text-[#8a938f]">
                  {selectedPackage.maxWeight}{selectedPackage.weightUnit || "kg"}
                </span>
              </span>
            ) : (
              <span className="text-sm text-[#9aa8a3]">Select package type (optional)</span>
            )}
          </div>
        </button>

        {packageOpen && (
          <div className="mt-2 flex flex-col gap-1.5 border-t border-[#eef1f0] pt-2">
            {!packageTypesLoaded && (
              <p className="py-2 text-center text-xs text-[#8a938f]">Loading package types…</p>
            )}
            {packageTypesLoaded && !packageTypes.length && (
              <p className="py-2 text-center text-xs text-[#8a938f]">No package types available.</p>
            )}
            {packageTypes.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => { setSelectedPackage(option); setPackageOpen(false); }}
                className="flex items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-[#f1f5f4]"
              >
                <span className="text-sm text-[#101b22]">{option.name}</span>
                <span className="text-xs text-[#8a938f]">
                  up to {option.maxWeight}{option.weightUnit || "kg"}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <input
          type="date"
          value={pickupDate}
          min={todayIso()}
          onChange={(event) => setPickupDate(event.target.value)}
          className="flex-1 rounded-lg border border-[#d7e4df] px-2.5 py-2 text-sm outline-none focus:border-[#005b46]"
        />
        <div className="flex flex-1 overflow-hidden rounded-lg border border-[#d7e4df]">
          {(["10:00", "14:00"] as const).map((time) => (
            <button
              key={time}
              type="button"
              onClick={() => setPickupTime(time)}
              className={`flex-1 py-2 text-[12px] font-medium ${
                pickupTime === time ? "bg-[#005b46] text-white" : "bg-white text-[#5b6b66]"
              }`}
            >
              {time === "10:00" ? "Morning" : "Afternoon"}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}

      <button
        type="button"
        disabled={!pickupPlace || !dropoffPlace || submitting}
        onClick={() => void handleGetQuotes()}
        className="flex items-center justify-center gap-1.5 rounded-full bg-[#005b46] py-2.5 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting && <Loader2 size={14} className="animate-spin" />}
        {submitting ? "Finding quotes…" : "See prices"}
      </button>
    </div>
  );
}
