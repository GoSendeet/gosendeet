import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import Overview from "./Overview";
import Notifications from "./Notifications";
import Bookings from "./Bookings";
import ProfileSettings from "./ProfileSettings";
import Security from "./Security";
import { useGetUserDetails } from "@/queries/user/useGetUserDetails";
import OnboardingGuide, { hasSeenOnboarding } from "@/components/OnboardingGuide";

interface DashboardContext {
  activeTab: string;
  onTabChange: (tab: string) => void;
  onOpenChat: () => void;
}

const Dashboard = () => {
  const { activeTab, onTabChange, onOpenChat } = useOutletContext<DashboardContext>();

  const userId = sessionStorage.getItem("userId") || "";
  const { data: userData } = useGetUserDetails(userId);

  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    if (!hasSeenOnboarding()) {
      setShowOnboarding(true);
    }
  }, []);

  useEffect(() => {
    const hasPendingQuote =
      sessionStorage.getItem("preSigninMode") &&
      sessionStorage.getItem("preSigninResults");

    if (hasPendingQuote && activeTab !== "overview") {
      onTabChange("overview");
    }
  }, [activeTab, onTabChange]);

  return (
    <div className="md:px-20 px-6 pt-8 pb-18 md:pt-10 lg:pt-14 xl:pt-18 bg-neutral100 min-h-screen">
      <OnboardingGuide open={showOnboarding} onClose={() => setShowOnboarding(false)} />
      {activeTab === "overview" && (
        <Overview data={userData} onOpenChat={onOpenChat} />
      )}
      {activeTab === "notifications" && (
        <Notifications setActiveTab={onTabChange} />
      )}
      {activeTab === "bookings" && <Bookings />}
      {activeTab === "settings" && <ProfileSettings data={userData} />}
      {activeTab === "security" && <Security data={userData} />}
    </div>
  );
};

export default Dashboard;
