import { useState } from "react";
import DashboardNavbar from "@/components/DashboardNavbar";
import DashboardFooter from "@/components/DashboardFooter";
import { Outlet, useSearchParams } from "react-router-dom";
import ChatPanel from "@/components/chat/ChatPanel";
import ChatLauncherButton from "@/components/chat/ChatLauncherButton";

const DashboardLayout = () => {
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<string>(
    () =>
      searchParams.get("tab") ||
      sessionStorage.getItem("dashboardTab") ||
      "overview",
  );
  const [chatOpen, setChatOpen] = useState(false);

  const handleTabChange = (tab: string) => {
    sessionStorage.setItem("dashboardTab", tab);
    setActiveTab(tab);
  };

  return (
    <div className="flex flex-col min-h-screen">
      <header className="fixed top-0 left-0 w-full z-50">
        <DashboardNavbar activeTab={activeTab} onTabChange={handleTabChange} />
      </header>
      <main className="flex-grow bg-neutral100 pt-18 lg:pt-20 overflow-x-hidden">
        <Outlet
          context={{
            activeTab,
            onTabChange: handleTabChange,
            onOpenChat: () => setChatOpen(true),
          }}
        />
      </main>
      <footer>
        <DashboardFooter />
      </footer>
      <ChatLauncherButton onClick={() => setChatOpen(true)} />
      <ChatPanel open={chatOpen} onClose={() => setChatOpen(false)} />
    </div>
  );
};

export default DashboardLayout;
