import { IoSearchOutline } from "react-icons/io5";

export const SearchBox = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) => (
  <div className="flex h-[40px] items-center gap-2 rounded-lg border-2 bg-white px-2 focus-within:border-brand">
    <IoSearchOutline className="text-neutral500" aria-hidden />
    <input
      type="search"
      aria-label={label}
      placeholder={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="w-[190px] border-0 text-sm text-neutral600 outline-0"
    />
  </div>
);
