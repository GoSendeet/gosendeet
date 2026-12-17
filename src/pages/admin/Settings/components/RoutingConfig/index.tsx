import { Spinner } from "@/components/Spinner";
import { LoadError } from "@/pages/admin/components/routing/LoadError";
import { RoutingHistory } from "@/pages/admin/components/routing/RoutingHistory";
import { useGetRoutingConfig } from "@/queries/admin/useGetAdminSettings";
import GlobalRoutingSwitch from "./GlobalRoutingSwitch";
import RoutingConfigForm from "./RoutingConfigForm";

const RoutingConfig = () => {
  const { data, isLoading, refetch } = useGetRoutingConfig();

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {data ? (
        <>
          <GlobalRoutingSwitch enabled={data.globalEnabled} />
          <RoutingConfigForm config={data} />
        </>
      ) : (
        <LoadError onRetry={refetch} />
      )}
      <RoutingHistory />
    </div>
  );
};

export default RoutingConfig;
