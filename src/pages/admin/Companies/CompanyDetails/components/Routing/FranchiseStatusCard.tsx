import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import ConfirmDialog from "@/components/modals/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getErrorMessage } from "@/lib/utils";
import { useSendFranchiseInvitation, useUpdateFranchiseStatus } from "@/queries/admin/useRouting";
import { isLoginAccountNotFound, type FranchiseRouting } from "@/services/routing";

const FranchiseStatusCard = ({ company }: { company: FranchiseRouting }) => {
  const [email, setEmail] = useState("");
  const [editingLogin, setEditingLogin] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const { mutate, isPending, error, reset } = useUpdateFranchiseStatus(company.companyId);

  const invitation = useSendFranchiseInvitation(company.companyId);

  const invite = (address: string, created = false) =>
    invitation.mutate(undefined, {
      onSuccess: () =>
        toast.success(`${created ? "Login created and invitation" : "Invitation"} sent to ${address}`),
      onError: (failure) =>
        toast.error(
          created
            ? "The login was created, but the invitation email could not be sent. Use Resend invitation to try again."
            : getErrorMessage(failure),
        ),
    });

  const ownsLogin = company.selfRegistered && Boolean(company.loginEmail);
  const showEmailField = !company.franchise || !company.loginEmail || editingLogin;
  const emailRequired = company.franchise;

  const save = (replaceAccount?: boolean, createAccount?: boolean) =>
    mutate(
      { franchise: true, accountEmail: email.trim() || undefined, replaceAccount, createAccount },
      {
        onError: (failure) => {
          if (!isLoginAccountNotFound(failure)) return;
          reset();
          setReplaceOpen(false);
          setCreateOpen(true);
        },
        onSuccess: () => {
          setReplaceOpen(false);
          setCreateOpen(false);
          setEmail("");
          setEditingLogin(false);
          if (createAccount) {
            invite(email.trim(), true);
            return;
          }
          toast.success(
            company.franchise ? "Franchise login linked" : `${company.companyName} is now a franchise`,
          );
        },
      },
    );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (company.franchise && company.loginEmail) {
      reset();
      setReplaceOpen(true);
    } else {
      save();
    }
  };

  const remove = () =>
    mutate(
      { franchise: false },
      {
        onSuccess: () => {
          setConfirmOpen(false);
          toast.success(`${company.companyName} is no longer a franchise`);
        },
      },
    );

  const errorText = error ? getErrorMessage(error) : undefined;

  return (
    <section aria-labelledby="franchise-status-title" className="rounded-2xl bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <h3 id="franchise-status-title" className="font-inter font-semibold text-brand">
            Franchise status
          </h3>
          <p className="mt-1 text-sm text-neutral600">
            {company.franchise
              ? "This company is an approved GoSendeet franchise. Bookings can be assigned to it."
              : company.canBeFranchise
                ? "This company is not a franchise, so bookings can't be routed or assigned to it as one."
                : "This company can't be a franchise because it is GoSendeet itself or an external delivery provider."}
          </p>
        </div>
        {company.franchise && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={() => {
              reset();
              setConfirmOpen(true);
            }}
          >
            Remove franchise status
          </Button>
        )}
      </div>

      {company.franchise && company.loginEmail && !editingLogin && (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          <p>
            Franchise login: <span className="break-all font-medium">{company.loginEmail}</span>
          </p>
          {!ownsLogin && (
            <Button
              type="button"
              variant="link"
              size="ghost"
              className="text-sm text-brand"
              onClick={() => {
                reset();
                setEditingLogin(true);
              }}
            >
              Change login
            </Button>
          )}
          {company.loginPending && (
            <>
              <span className="text-neutral600">Hasn't signed in yet.</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={invitation.isPending}
                loading={invitation.isPending}
                onClick={() => invite(company.loginEmail!)}
              >
                Resend invitation
              </Button>
            </>
          )}
        </div>
      )}

      {company.canBeFranchise && showEmailField && (
        <form onSubmit={submit} className="mt-4 max-w-xl space-y-3">
          {!(ownsLogin && !company.franchise) && (
            <div className="space-y-1.5">
              <label htmlFor="franchise-login" className="text-sm font-medium text-neutral800">
                Franchise login email{!emailRequired && " (optional)"}
              </label>
              <p id="franchise-login-hint" className="text-xs text-neutral600">
                The email the franchise will sign in with. If no account uses it yet, you can create
                one. Automatic offers need a login so the franchise can accept them. Without one, you can still assign bookings
                manually.
              </p>
              <Input
                id="franchise-login"
                type="email"
                value={email}
                required={emailRequired}
                onChange={(event) => setEmail(event.target.value)}
                aria-describedby="franchise-login-hint"
              />
            </div>
          )}
          {errorText && !confirmOpen && !replaceOpen && !createOpen && (
            <p role="alert" className="text-sm text-red-600">
              {errorText}
            </p>
          )}
          <div className="flex gap-3">
            <Button
              type="submit"
              size="sm"
              disabled={isPending || (emailRequired && !email.trim())}
              loading={isPending}
            >
              {company.franchise ? "Link login" : "Mark as franchise"}
            </Button>
            {editingLogin && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => setEditingLogin(false)}
              >
                Cancel
              </Button>
            )}
          </div>
        </form>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Remove franchise status from ${company.companyName}?`}
        confirmLabel="Remove status"
        destructive
        isPending={isPending}
        error={errorText}
        onConfirm={remove}
      >
        <p>It will stop receiving automatic offers and can't be assigned bookings as a franchise.</p>
        <p>This isn't possible while it has active deliveries or a pending offer.</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={replaceOpen}
        onOpenChange={setReplaceOpen}
        title={`Replace the login for ${company.companyName}?`}
        confirmLabel="Replace login"
        destructive
        isPending={isPending}
        error={errorText}
        onConfirm={() => save(true)}
      >
        <p>
          <span className="break-all font-medium">{company.loginEmail}</span> will lose access to
          this franchise, including its deliveries and pending offers.
        </p>
        <p>
          <span className="break-all font-medium">{email.trim()}</span> will take over.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={createOpen}
        onOpenChange={(open) => {
          reset();
          setCreateOpen(open);
        }}
        title={`Create a login for ${company.companyName}?`}
        confirmLabel="Create login"
        isPending={isPending}
        error={errorText}
        onConfirm={() => save(Boolean(company.franchise && company.loginEmail) || undefined, true)}
      >
        <p>
          No account uses <span className="break-all font-medium">{email.trim()}</span> yet. We'll
          create one and email a link to set a password.
        </p>
        <p>
          Check the address carefully. Whoever receives that email will be able to run this
          franchise.
        </p>
      </ConfirmDialog>
    </section>
  );
};

export default FranchiseStatusCard;
