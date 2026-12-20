import type { ReactNode } from "react";

import { Spinner } from "@/components/Spinner";
import { automaticOfferStatus } from "@/lib/routing";
import { formatDateTime } from "@/lib/utils";
import { LoadError } from "@/pages/admin/components/routing/LoadError";
import { RoutingHistory } from "@/pages/admin/components/routing/RoutingHistory";
import { StatusBadge } from "@/pages/admin/components/routing/StatusBadge";
import { useCompanyRouting, useRoutingSummary } from "@/queries/admin/useRouting";
import type { FranchiseRouting } from "@/services/routing";
import ExternalProviderCard from "./ExternalProviderCard";
import FranchiseStatusCard from "./FranchiseStatusCard";
import RoutingSettingsCard from "./RoutingSettingsCard";
import ServiceAreaCard from "./ServiceAreaCard";

const Fact = ({ label, hint, children }: { label: string; hint: string; children: ReactNode }) => (
  <div>
    <dt className="text-xs uppercase text-neutral600">{label}</dt>
    <dd className="mt-1 font-medium text-brand">{children}</dd>
    <dd className="text-xs text-neutral600">{hint}</dd>
  </div>
);

const Eligibility = ({
  company,
  globalEnabled,
}: {
  company: FranchiseRouting;
  globalEnabled: boolean;
}) => {
  const status = automaticOfferStatus(company, globalEnabled);
  return (
    <section aria-labelledby="eligibility-title" className="rounded-2xl bg-white p-5">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h3 id="eligibility-title" className="font-inter font-semibold text-brand">
          {status.receiving ? "Receiving automatic offers" : "Not receiving automatic offers"}
        </h3>
        {!status.receiving && (
          <StatusBadge className={status.className}>{status.label}</StatusBadge>
        )}
      </div>
      <dl className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <Fact label="All franchises" hint="Set in Routing Settings">
          {globalEnabled ? "Active" : "Paused"}
        </Fact>
        <Fact label="This franchise" hint="Set by admins below">
          {company.autoRoutingEnabled ? "Enabled" : "Disabled"}
        </Fact>
        <Fact
          label="Availability"
          hint={
            company.lastActiveAt
              ? `Last seen ${formatDateTime(company.lastActiveAt)}`
              : "Never seen online"
          }
        >
          {company.available ? "Available" : "Unavailable"}
        </Fact>
        <Fact
          label="Capacity used"
          hint={`Active tasks: ${company.activeTasks}. Pending offers also hold capacity.`}
        >
          {company.capacityUsed} of {company.routingCapacity} tasks
        </Fact>
      </dl>
    </section>
  );
};

const Routing = ({ companyId }: { companyId: string }) => {
  const company = useCompanyRouting(companyId);
  const summary = useRoutingSummary();

  if (company.isPending || summary.isPending) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }
  if (!company.data || !summary.data) {
    return (
      <LoadError
        error={company.error ?? summary.error}
        onRetry={() => {
          company.refetch();
          summary.refetch();
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      {company.data.franchise && (
        <>
          <Eligibility company={company.data} globalEnabled={summary.data.globalEnabled} />
          <ServiceAreaCard company={company.data} />
          <RoutingSettingsCard key={companyId} company={company.data} />
        </>
      )}
      <FranchiseStatusCard key={`status-${companyId}`} company={company.data} />
      {!company.data.franchise && (company.data.canBeFranchise || company.data.externalProvider) && (
        <ExternalProviderCard
          key={`provider-${company.data.externalProvider}`}
          company={company.data}
        />
      )}
      <RoutingHistory companyId={companyId} />
    </div>
  );
};

export default Routing;
