import { Spinner } from "@/components/Spinner";
import { storeAuthSession } from "@/lib/authSession";
import { getDefaultRouteForRole } from "@/lib/roles";
import { getAuthSession } from "@/services/auth";
import { identifyUser, track, EVENT } from "@/lib/analytics";
import { getPreSigninQuoteDashboardRoute } from "@/lib/preSigninQuote";
import { consumeChatReturnPending } from "@/lib/preSigninChat";
import { linkGuestChatToAccount } from "@/lib/webchat/accountLink";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const ValidateGoogleLogin = () => {
  const navigate = useNavigate();
  const [isValidating, setIsValidating] = useState(true);
  const [isError, setIsError] = useState(false);
  // StrictMode double-invokes effects in dev; without this guard the second
  // invocation finds consumeChatReturnPending() already consumed by the
  // first and falls through to the dashboard-redirect branch, which then
  // wins the race against the first invocation's chat-resume navigate.
  const hasValidated = useRef(false);

  useEffect(() => {
    if (hasValidated.current) return;
    hasValidated.current = true;

    const validate = async () => {
      try {
        const response = await getAuthSession();
        const user = response?.data?.user;

        if (!user) {
          throw new Error("Google login callback did not create a valid session");
        }

        storeAuthSession(user);
        identifyUser(String(user.id), { role: user.role, $email: user.email, $name: user.username ?? user.name });
        track(EVENT.LOGIN_COMPLETED, { method: "google", role: user.role });
        toast.success("Login Successful");

        if (consumeChatReturnPending()) {
          // Navigate first, link in the background — see Signin's onSuccess
          // for why awaiting the link call here races PublicRoutes (which
          // also guards "/oauth2/callback") into redirecting to the default
          // dashboard route before this navigate() ever fires.
          navigate("/?chat=open", { replace: true });
          void linkGuestChatToAccount();
          return;
        }

        const role = String(user.role ?? "").toLowerCase();
        const quoteRoute =
          role === "user" ? getPreSigninQuoteDashboardRoute() : null;

        if (quoteRoute) {
          navigate(quoteRoute.pathname, { state: quoteRoute.state, replace: true });
          return;
        }

        navigate(getDefaultRouteForRole(role), { replace: true });
      } catch (error) {
        console.error("Google login validation failed:", error);
        setIsError(true);
        toast.error("There was an error validating your login");
        window.setTimeout(() => navigate("/signin", { replace: true }), 2000);
      } finally {
        setIsValidating(false);
      }
    };

    validate();
  }, [navigate]);

  return (
    <>
      {isValidating && (
        <div className="h-screen w-full flex items-center justify-center">
          <Spinner />
        </div>
      )}

      {isError && (
        <div className="h-screen w-full flex flex-col gap-3 items-center justify-center">
          <p className="text-[#293056] font-bold text-2xl">
            There was an error validating your login
          </p>

          <p className="text-[#667085] text-sm">
            You will be redirected to the login screen
          </p>
        </div>
      )}
    </>
  );
};

export default ValidateGoogleLogin;
