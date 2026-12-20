import { User, CreditCard, Truck, Bell, Loader2, RefreshCw } from "lucide-react";
import { useState } from "react";
import ProfileTab from "./ProfileTab";
import BankTab from "./BankTab";
import VehicleTab from "./VehicleTab";
import AlertTab from "./AlertTab";
import { useGetFranchiseProfile } from "@/queries/franchise/useFranchiseSettings";
import { FranchiseProfile } from "@/services/franchise";
import SupportPanel from "@/components/SupportPanel";

type Tab = "profile" | "bank" | "vehicle" | "alerts";

const TABS: { key: Tab; label: string; icon: React.ElementType }[] = [
  { key: "profile", label: "Profile", icon: User },
  { key: "bank", label: "Bank", icon: CreditCard },
  { key: "vehicle", label: "Vehicle", icon: Truck },
  { key: "alerts", label: "Alerts", icon: Bell },
];

/** A profile without a company or a name has nothing real to show or edit. */
const isEmptyProfile = (profile?: FranchiseProfile | null) =>
  !profile ||
  ![profile.companyId, profile.companyName, profile.firstName, profile.lastName].some((value) =>
    Boolean(value?.trim()),
  );

const ProfilePanel = () => {
  const { data, isPending, isError, isFetching, refetch } = useGetFranchiseProfile();

  if (isPending) {
    return (
      <div role="status" aria-live="polite" className="flex items-center gap-2 py-10 justify-center text-sm text-gray-500">
        <Loader2 size={16} className="animate-spin" aria-hidden="true" />
        Loading your profile…
      </div>
    );
  }

  if (isError) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 py-10 text-center">
        <p className="text-sm font-medium text-gray-700">We couldn't load your profile.</p>
        <p className="text-xs text-gray-500">Check your connection and try again.</p>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <RefreshCw size={14} className={isFetching ? "animate-spin" : undefined} aria-hidden="true" />
          {isFetching ? "Retrying…" : "Try again"}
        </button>
      </div>
    );
  }

  if (isEmptyProfile(data)) {
    return (
      <div className="flex flex-col items-center gap-2 py-10 text-center">
        <p className="text-sm font-medium text-gray-700">Your profile has not been set up yet.</p>
        <p className="text-xs text-gray-500">Contact GoSendeet support to finish setting up your franchise account.</p>
      </div>
    );
  }

  return <ProfileTab data={data} />;
};

const FranchiseSettings = () => {
  const [activeTab, setActiveTab] = useState<Tab>("profile");

  return (
    <>
      <div
        className="w-full h-36 max-w-328 lg:min-h-28 rounded-2xl p-6 pb-0 opacity-100 flex flex-col"
        style={{
          background: "linear-gradient(90deg, #ECFDF5 0%, #FFFFFF 100%)",
        }}
      >
        <h1 className="text-sm lg:text-xl font-bold text-brand">
          Profile & Settings
        </h1>
        <p className="text-gray-600 mt-2">
          Manage your account and preferences
        </p>
      </div>

      <div className="flex flex-col lg:flex-row gap-4 mt-6">

        <div className="flex flex-col gap-4 w-full max-w-2xl">
          {/* Tab bar */}
          <div className="flex items-center gap-1 bg-gray-100/80 rounded-2xl p-1">
            {TABS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={`flex items-center gap-1.5 flex-1 justify-center px-3 py-2 rounded-xl text-sm font-medium transition-all duration-150 ${
                  activeTab === key
                    ? "bg-white text-gray-800 shadow-sm border border-gray-200"
                    : "text-gray-400 hover:text-gray-600"
                }`}
              >
                <Icon size={14} />
                <span className="hidden xs:inline sm:inline">{label}</span>
              </button>
            ))}
          </div>

          {/* Panel */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            {activeTab === "profile" && <ProfilePanel />}
            {activeTab === "bank" && <BankTab /> }
            {activeTab === "vehicle" && <VehicleTab />}
            {activeTab === "alerts" && <AlertTab />}
          </div>
        </div>

        <SupportPanel />
      </div>
    </>
  );
};

export default FranchiseSettings;
