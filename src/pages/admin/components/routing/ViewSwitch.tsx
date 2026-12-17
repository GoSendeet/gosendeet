import { cn } from "@/lib/utils";

export const ViewSwitch = <T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
}) => (
  <div
    role="group"
    aria-label={label}
    className="mb-6 flex w-fit max-w-full flex-wrap gap-1 rounded-xl bg-neutral200 p-1"
  >
    {options.map((option) => (
      <button
        key={option.key}
        type="button"
        aria-pressed={value === option.key}
        onClick={() => onChange(option.key)}
        className={cn(
          "cursor-pointer rounded-lg px-4 py-2 text-sm font-medium transition-colors",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand",
          value === option.key ? "bg-white text-brand shadow-sm" : "text-neutral600",
        )}
      >
        {option.label}
      </button>
    ))}
  </div>
);
