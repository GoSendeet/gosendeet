import { useRef, useState } from "react";
import { MapPin, Mic, Navigation, Send, Square, Trash2 } from "lucide-react";
import type { AddressType } from "@/lib/webchat/types";

interface Props {
  disabled: boolean;
  onSendText: (text: string) => Promise<void>;
  onSendVoice: (audioBase64: string, mimeType: string) => Promise<string>;
  onOpenAddressPicker: (addressType: AddressType) => void;
  onTyping: () => void;
}

function pickMimeType(): string {
  const candidates = ["audio/webm", "audio/mp4", "audio/ogg"];
  for (const type of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return "audio/webm";
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      resolve(result.split(",")[1] ?? "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export default function Composer({
  disabled,
  onSendText,
  onSendVoice,
  onOpenAddressPicker,
  onTyping,
}: Props) {
  const [text, setText] = useState("");
  const [recording, setRecording] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const mimeRef = useRef<string>("audio/webm");
  const streamRef = useRef<MediaStream | null>(null);

  const submitText = async () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    setText("");
    await onSendText(trimmed);
  };

  const startRecording = async () => {
    setVoiceError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickMimeType();
      mimeRef.current = mimeType;
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeRef.current });
        setPreviewUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((track) => track.stop());
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
    } catch {
      setVoiceError("Microphone access was denied or is unavailable.");
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    setRecording(false);
  };

  const discardRecording = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    chunksRef.current = [];
  };

  const sendRecording = async () => {
    const blob = new Blob(chunksRef.current, { type: mimeRef.current });
    if (!blob.size) return;
    const base64 = await blobToBase64(blob);
    discardRecording();
    try {
      await onSendVoice(base64, mimeRef.current);
    } catch {
      setVoiceError("Could not send that voice note. Please try again.");
    }
  };

  if (previewUrl) {
    return (
      <div className="flex items-center gap-2 border-t border-[#eef1f0] bg-white px-3 py-2.5">
        <audio controls src={previewUrl} className="h-9 flex-1" />
        <button
          type="button"
          onClick={discardRecording}
          className="rounded-full p-2 text-[#8a938f] hover:bg-[#f1f5f4]"
          aria-label="Discard recording"
        >
          <Trash2 size={16} />
        </button>
        <button
          type="button"
          onClick={() => void sendRecording()}
          className="flex items-center gap-1 rounded-full bg-[#005b46] px-3.5 py-2 text-sm font-semibold text-white"
        >
          <Send size={14} /> Send
        </button>
      </div>
    );
  }

  if (recording) {
    return (
      <div className="flex items-center gap-2 border-t border-[#eef1f0] bg-white px-3 py-2.5">
        <span className="flex flex-1 items-center gap-2 text-sm text-[#101b22]">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
          Recording…
        </span>
        <button
          type="button"
          onClick={stopRecording}
          className="flex items-center gap-1 rounded-full bg-[#005b46] px-3.5 py-2 text-sm font-semibold text-white"
        >
          <Square size={13} /> Stop
        </button>
      </div>
    );
  }

  return (
    <div className="border-t border-[#eef1f0] bg-white px-3 py-2.5">
      {voiceError && <p className="mb-1.5 px-1 text-xs text-red-600">{voiceError}</p>}
      <div className="mb-1.5 flex gap-3 px-1">
        <button
          type="button"
          onClick={() => onOpenAddressPicker("pickup")}
          className="flex items-center gap-1 text-[12px] font-medium text-[#005b46]"
        >
          <Navigation size={12} /> Set pickup
        </button>
        <button
          type="button"
          onClick={() => onOpenAddressPicker("dropoff")}
          className="flex items-center gap-1 text-[12px] font-medium text-[#005b46]"
        >
          <MapPin size={12} /> Set drop-off
        </button>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={text}
          disabled={disabled}
          onChange={(event) => { setText(event.target.value); onTyping(); }}
          onKeyDown={(event) => {
            if (event.key === "Enter") void submitText();
          }}
          placeholder="Type a message…"
          className="flex-1 rounded-full border border-[#d7e4df] px-4 py-2.5 text-sm outline-none focus:border-[#005b46] disabled:opacity-60"
        />
        <button
          type="button"
          onClick={() => void startRecording()}
          disabled={disabled}
          className="shrink-0 rounded-full bg-[#f1f5f4] p-2.5 text-[#005b46] disabled:opacity-60"
          aria-label="Record a voice note"
        >
          <Mic size={17} />
        </button>
        <button
          type="button"
          onClick={() => void submitText()}
          disabled={disabled || !text.trim()}
          className="shrink-0 rounded-full bg-[#005b46] p-2.5 text-white disabled:cursor-not-allowed disabled:opacity-50"
          aria-label="Send message"
        >
          <Send size={17} />
        </button>
      </div>
    </div>
  );
}
