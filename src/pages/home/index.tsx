import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Layout from "@/layouts/HomePageLayout";
import PageMeta from "@/components/PageMeta";
import type { FormMode } from "@/components/ModeSwitcher";
import Header from "./Header";
import LandingSections from "./LandingSections";
import ChatPanel from "@/components/chat/ChatPanel";
import "./landing.css";

export default function Home() {
  const [mode, setMode] = useState<FormMode>("compare");
  const [chatOpen, setChatOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    if (searchParams.get("chat") === "open") {
      setChatOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete("chat");
      next.delete("conversationId");
      setSearchParams(next, { replace: true });
    }
    // Only react to the param on first render / direct navigation here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startQuote = () => {
    setMode("compare");
    requestAnimationFrame(() => {
      document.getElementById("delivery-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
      document.getElementById("compare-pickup-location-input")?.focus({ preventScroll: true });
    });
  };
  return (
    <div className="landing-page">
      <PageMeta title="GoSendeet | Courier & Delivery Service in Nigeria"
        description="Compare courier prices or book a direct pickup across Lagos and Ibadan. Get delivery quotes and follow your parcel's progress."
        path="/" />
      <Layout>
        <Header mode={mode} onModeChange={setMode} onOpenChat={() => setChatOpen(true)} />
        <LandingSections onStartQuote={startQuote} />
      </Layout>
      <ChatPanel open={chatOpen} onClose={() => setChatOpen(false)} />
    </div>
  );
}
