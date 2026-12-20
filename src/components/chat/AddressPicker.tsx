import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Autocomplete, GoogleMap, Marker } from "@react-google-maps/api";
import { MapPin, X } from "lucide-react";
import type { AddressType } from "@/lib/webchat/types";

interface Props {
  addressType: AddressType;
  onClose: () => void;
  onConfirm: (addressType: AddressType, placeId: string) => Promise<unknown>;
}

const mapOptions: google.maps.MapOptions = {
  disableDefaultUI: true,
  zoomControl: true,
  scrollwheel: false,
  gestureHandling: "cooperative",
};

export default function AddressPicker({ addressType, onClose, onConfirm }: Props) {
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const [place, setPlace] = useState<{
    placeId: string;
    label: string;
    lat: number;
    lng: number;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const title = addressType === "pickup" ? "Pickup address" : "Drop-off address";

  const handlePlaceChanged = () => {
    const result = autocompleteRef.current?.getPlace();
    const location = result?.geometry?.location;
    if (!result?.place_id || !location) return;
    setPlace({
      placeId: result.place_id,
      label: result.formatted_address ?? result.name ?? "Selected address",
      lat: location.lat(),
      lng: location.lng(),
    });
  };

  const handleConfirm = async () => {
    if (!place) return;
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(addressType, place.placeId);
      onClose();
    } catch {
      setError("Could not save that address. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center">
      <div className="flex w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-[#eef1f0] px-4 py-3">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#101b22]">
            <MapPin size={15} className="text-[#005b46]" />
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-[#5b6b66] hover:bg-[#f1f5f4]"
          >
            <X size={16} />
          </button>
        </div>

        <div className="px-4 pt-3">
          <Autocomplete
            onLoad={(instance) => {
              autocompleteRef.current = instance;
            }}
            onPlaceChanged={handlePlaceChanged}
            options={{ componentRestrictions: { country: "ng" } }}
          >
            <input
              type="text"
              placeholder={`Search for a ${addressType === "pickup" ? "pickup" : "drop-off"} address`}
              className="w-full rounded-lg border border-[#d7e4df] px-3 py-2.5 text-sm outline-none focus:border-[#005b46]"
            />
          </Autocomplete>
        </div>

        <div className="mt-3 h-[180px] w-full bg-[#f1f5f4]">
          {place ? (
            <GoogleMap
              mapContainerStyle={{ width: "100%", height: "100%" }}
              center={{ lat: place.lat, lng: place.lng }}
              zoom={15}
              options={mapOptions}
            >
              <Marker position={{ lat: place.lat, lng: place.lng }} />
            </GoogleMap>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-[#9aa8a3]">
              Search to preview the location on the map
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 px-4 py-3">
          {place && <p className="text-xs text-[#5b6b66]">{place.label}</p>}
          {error && <p className="text-xs text-red-600">{error}</p>}
          <button
            type="button"
            disabled={!place || submitting}
            onClick={() => void handleConfirm()}
            className="w-full rounded-full bg-[#005b46] py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Saving…" : `Confirm ${addressType === "pickup" ? "pickup" : "drop-off"} address`}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
