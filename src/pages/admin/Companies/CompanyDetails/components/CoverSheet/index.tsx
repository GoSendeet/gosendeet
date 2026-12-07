import { Button } from "@/components/ui/button";
import { BiEditAlt } from "react-icons/bi";
import { UpdateCompanyModal } from "../../../modals/UpdateCompanyModal";
import { useEffect, useState } from "react";
import { Switch } from "@/components/ui/switch";
import Rating from "@/components/Rating";
import { useUpdateCompanyManualRating } from "@/queries/admin/useGetAdminCompanies";
import { toast } from "sonner";

const CoverSheet = ({ data }: { data: any }) => {
  const [open, setOpen] = useState(false);
  const [manualRatingEnabled, setManualRatingEnabled] = useState<boolean>(
    data?.manualRatingEnabled ?? false,
  );
  const [manualRating, setManualRating] = useState<number>(
    data?.manualRating ?? 0,
  );
  const [manualRatingCount, setManualRatingCount] = useState<string>(
    data?.manualRatingCount != null ? String(data.manualRatingCount) : "",
  );

  useEffect(() => {
    setManualRatingEnabled(data?.manualRatingEnabled ?? false);
    setManualRating(data?.manualRating ?? 0);
    setManualRatingCount(data?.manualRatingCount != null ? String(data.manualRatingCount) : "");
  }, [data]);

  const { mutate: saveManualRating, isPending: isSaving } =
    useUpdateCompanyManualRating(data?.id);

  const handleSaveManualRating = () => {
    if (manualRatingEnabled && (!manualRating || manualRating < 1)) {
      toast.error("Please select a star rating before saving.");
      return;
    }
    const countValue = manualRatingCount.trim() !== "" ? Number(manualRatingCount) : undefined;
    saveManualRating(
      {
        enabled: manualRatingEnabled,
        rating: manualRatingEnabled ? manualRating : undefined,
        ratingCount: countValue,
      },
      {
        onSuccess: () => toast.success("Manual rating settings saved."),
        onError: (err: any) =>
          toast.error(err?.message ?? "Failed to save manual rating."),
      },
    );
  };

  return (
    <div className="py-4">
      <div className="flex justify-between items-center gap-4 mb-6">
        <p className="text-brand md:text-[20px] font-inter font-semibold">
          Basic Details
        </p>

        <Button
          variant={"secondary"}
          className="md:text-base text-sm bg-brand"
          onClick={() => setOpen(true)}
        >
          <BiEditAlt />
          Update Info
        </Button>
      </div>

      <div className="bg-white mb-8">
        <div className="grid xl:grid-cols-4 lg:grid-cols-3 md:grid-cols-2 md:gap-6 gap-6 md:p-6 p-4">
          <div>
            <p className="font-medium text-sm mb-2 text-brand">Phone</p>
            <p className="text-sm">{data?.phone ?? ""}</p>
          </div>

          <div>
            <p className="font-medium text-sm mb-2 text-brand">Email</p>
            <p className="text-sm">{data?.email ?? ""}</p>
          </div>

          <div>
            <p className="font-medium text-sm mb-2 text-brand">Website</p>
            <p className="text-sm">{data?.website ?? ""}</p>
          </div>
        </div>

        <hr />

        <div className="grid xl:grid-cols-4 lg:grid-cols-3 md:grid-cols-2 md:gap-6 gap-6 md:p-6 p-4">
          <div>
            <p className="font-medium text-sm mb-2 text-brand">Branch Address</p>
            <p className="text-sm">{data?.address ?? ""}</p>
          </div>

          <div>
            <p className="font-medium text-sm mb-2 text-brand">City</p>
            <p className="text-sm">{data?.city ?? ""}</p>
          </div>

          <div>
            <p className="font-medium text-sm mb-2 text-brand">State</p>
            <p className="text-sm">{data?.state ?? ""}</p>
          </div>

          <div>
            <p className="font-medium text-sm mb-2 text-brand">Country</p>
            <p className="text-sm">{data?.country ?? ""}</p>
          </div>
        </div>

        <hr />
      </div>

      {/* Manual Rating */}
      <div className="bg-white mb-8">
        <div className="flex justify-between items-center md:px-6 px-4 pt-6 pb-4">
          <div>
            <p className="font-medium text-sm text-brand">Manual Star Rating</p>
            <p className="text-xs text-neutral500 mt-0.5">
              Override user ratings with an admin-set score shown on the quote page.
            </p>
          </div>
          <Switch
            checked={manualRatingEnabled}
            onCheckedChange={setManualRatingEnabled}
          />
        </div>

        {manualRatingEnabled && (
          <div className="md:px-6 px-4 pb-2 space-y-4">
            <div className="flex items-center gap-4">
              <Rating
                value={manualRating}
                onChange={setManualRating}
                size={28}
              />
              <span className="text-sm font-semibold text-brand">
                {manualRating > 0 ? `${manualRating} / 5` : "Select rating"}
              </span>
            </div>
            <div className="flex flex-col gap-1 max-w-[200px]">
              <label className="text-xs font-semibold text-brand">
                Review count (shown as ratings total)
              </label>
              <input
                type="number"
                min={0}
                value={manualRatingCount}
                onChange={(e) => setManualRatingCount(e.target.value)}
                placeholder="e.g. 320"
                className="px-3 py-2 border-2 border-gray-200 rounded-xl text-sm focus:outline-none focus:border-[#0A4F32] transition-colors"
              />
            </div>
          </div>
        )}

        <div className="md:px-6 px-4 pb-6">
          <Button
            variant="secondary"
            className="bg-brand text-sm"
            onClick={handleSaveManualRating}
            disabled={isSaving}
          >
            {isSaving ? "Saving..." : "Save rating settings"}
          </Button>
        </div>
      </div>

      <UpdateCompanyModal open={open} setOpen={setOpen} data={data}/>
    </div>
  );
};

export default CoverSheet;
