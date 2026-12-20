import { Button } from "@/components/ui/button";
import MobileCard from "@/components/MobileCard";
import { FaArrowLeft } from "react-icons/fa6";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { BiEditAlt } from "react-icons/bi";
import { useState } from "react";
import { UpdateProgressModal } from "../modals/UpdateProgressModal";
import { cn, formatDate, formatDateTime, formatStatus } from "@/lib/utils";
import CurrencyFormatter from "@/components/CurrencyFormatter";
import { statusClasses } from "@/constants";
import {
  useGetBookingsById,
  useGetBookingProviderStatus,
  useCancelBookingWithProvider,
} from "@/queries/user/useGetUserBookings";
import { liveRefreshUnless } from "@/queries/liveRefresh";
import { Spinner } from "@/components/Spinner";
import OrderHistory from "@/pages/home/Track/Tracking/components/OrderHistory";
import { TaskManagementSection } from "../TaskManagement";
import BookingRoutingSection from "../components/routing/BookingRoutingSection";
import { toast } from "sonner";

const OrderDetails = () => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const location = useLocation();
  const { id } = useParams();
  const { bookingData } = location?.state ?? {};
  // Links from the routing screens, and page reloads, arrive without the order list's data.
  const bookingId: string = bookingData?.id ?? id ?? "";
  // Franchises update orders from their own app; checking pauses while a dialog here is open.
  const { data, isLoading, isSuccess, isError } = useGetBookingsById(
    bookingId,
    liveRefreshUnless(open || cancelOpen),
  );
  const {
    isFetching: providerStatusFetching,
    isSuccess: providerStatusSuccess,
    isError: providerStatusError,
    data: providerStatusData,
    fetch: fetchProviderStatus,
  } = useGetBookingProviderStatus(bookingId);
  const {
    mutate: cancelWithProvider,
    isPending: cancelPending,
  } = useCancelBookingWithProvider(bookingId);

  const booking = data?.data;
  const weight = bookingData?.weight ?? booking?.maxWeight;
  const parcelSpecs = `${weight ?? "-"} ${booking?.weightUnit ?? ""} | ${booking?.length}x${booking?.width}x${booking?.height} ${booking?.dimensionsUnit ?? ""}`;
  const packageType = bookingData?.packageType ?? booking?.packageType?.name;
  return (
    <div className="md:px-20 px-6 py-8 bg-neutral100">
      {isLoading && !isSuccess && (
        <div className="h-[50vh] w-full flex items-center justify-center">
          <Spinner />
        </div>
      )}

      {isError && !isLoading && (
        <div className="h-[50vh] w-full flex justify-center flex-col items-center">
          <p className="font-semibold font-inter text-xl text-center">
            There was an error getting the data
          </p>
        </div>
      )}

      {!isLoading && isSuccess && !!data?.data && (
        <>
          <div className="flex justify-between items-center mb-8">
            <Button
              variant={"ghost"}
              size={"ghost"}
              className=""
              onClick={() => navigate(-1)}
            >
              <FaArrowLeft />
              Back
            </Button>

            <Button
              variant={"secondary"}
              className="md:text-base text-sm bg-brand"
              onClick={() => setOpen(true)}
            >
              <BiEditAlt />
              Update Progress
            </Button>
          </div>

          <div className="grid xl:grid-cols-4 grid-cols-2 md:gap-6 gap-6 mb-4">
            <div>
              <p className="text-neutral600 text-sm mb-2">CONTACT</p>
              <p className="text-brand md:text-[20px] text-sm font-inter font-semibold mb-2">
                {data?.data?.sender?.username}
              </p>
            </div>
            <div>
              <p className="text-neutral600 text-sm mb-2">EMAIL</p>
              <p className="text-brand md:text-[20px] text-sm font-inter font-semibold break-all">
                {data?.data?.sender?.email}
              </p>
            </div>
            <div>
              <p className="text-neutral600 text-sm mb-2">TRACKING NUMBER</p>
              <p className="text-brand md:text-[20px] text-sm font-inter font-semibold ">
                {data?.data?.trackingNumber}
              </p>
            </div>
            <div>
              <p className="text-neutral600 text-sm mb-3">STATUS</p>
              <p
                className={cn(
                  statusClasses[data?.data?.status] ??
                    "bg-gray-100 text-gray-800", // fallback if status not found
                  "px-2 py-1 w-fit font-medium rounded-2xl text-base",
                )}
              >
                {formatStatus(data?.data?.status)}
              </p>
            </div>
          </div>
          {/* Card UI for first table structure (mobile) */}
          <div className="xl:hidden mb-4">
            <MobileCard>
              <div className="mb-4">
                <p className="font-semibold bg-brand-light p-3 rounded-md text-brand mb-2">
                  Order Details
                </p>
                <div className="mb-2">
                  <span className="block text-neutral600 text-xs mb-1">
                    Pickup Created
                  </span>
                  <span className="block text-neutral800 text-sm">
                    {formatDateTime(data?.data?.bookingDate)}
                  </span>
                </div>
                <div className="mb-2">
                  <span className="block text-neutral600 text-xs mb-1">
                    Pickup Date
                  </span>
                  <span className="block text-neutral800 text-sm">
                    {formatDate(data?.data?.pickupDate)}
                  </span>
                </div>
                <div className="mb-2">
                  <span className="block text-neutral600 text-xs mb-1">
                    Estimated Delivery
                  </span>
                  <span className="block text-neutral800 text-sm">
                    {formatDate(data?.data?.estimatedDeliveryDate)}
                  </span>
                </div>
              </div>
              <div className="mb-4">
                <p className="font-semibold text-brand mb-2 bg-brand-light p-3 rounded-md">
                  Company Details
                </p>
                <span className="block text-neutral800 text-sm">
                  {data?.data?.company?.name}
                </span>
              </div>
              <div>
                <p className="font-semibold text-brand mb-2 bg-brand-light p-3 rounded-md">
                  Order Summary
                </p>
                <div className="flex justify-between mb-1">
                  <span className="text-neutral600 text-xs">Subtotal</span>
                  <span className="text-neutral800 text-sm">
                    ₦ {CurrencyFormatter(data?.data?.cost?.subTotal)}
                  </span>
                </div>
                {/* <div className="flex justify-between mb-1">
                  <span className="text-neutral600 text-xs">Shipping Fee</span>
                  <span className="text-neutral800 text-sm">₦ {CurrencyFormatter(data?.data?.cost?.shippingFee)}</span>
                </div> */}
                <div className="flex justify-between mb-1">
                  <span className="text-neutral600 text-xs">Tax</span>

                  <span className="text-neutral800 text-sm">
                    ₦ {CurrencyFormatter(data?.data?.cost?.tax ?? 0)}
                  </span>
                </div>

                {data.data?.cost?.promoCode && (
                  <div className="flex justify-between border-t border-neutral200 my-2">
                    <span className="text-green-800 text-xs font-bold">
                      Promo Discount ({data.data?.cost?.promoCode})
                    </span>
                    <span className="text-red-500 text-sm">
                      - ₦ {CurrencyFormatter(data?.data?.cost?.discountAmount ?? 0)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between font-medium">
                  <span className="text-brand">Total</span>
                  <span className="text-brand">
                    ₦ {CurrencyFormatter(
                      data?.data?.cost?.promoCode
                        ? (data?.data?.cost?.total ?? 0) - (data?.data?.cost?.discountAmount ?? 0)
                        : data?.data?.cost?.total
                    )}
                  </span>
                </div>
                

              </div>
            </MobileCard>
          </div>
          {/* Table UI for desktop */}
          <div className="hidden xl:flex xl:flex-row flex-col gap-8 mb-4">
            <div className="w-full">
              <div className="overflow-x-auto">
                <div className="min-w-[600px] w-full relative">
                  <div className="flex justify-between text-brand text-left px-3 xl:px-4 py-4 gap-4 text-md font-inter font-semibold bg-brand-light w-full">
                    <span className="flex-1">Order Details</span>
                    <span className="flex-1">Company Details</span>
                    <span className="flex-1">Order Summary</span>
                  </div>
                  <div className="flex justify-between text-left px-3 gap-4 xl:px-4 py-4 w-full bg-white">
                    <div className="flex-1 text-sm">
                      <div className="mb-8">
                        <p className="font-medium mb-2 text-brand">
                          Pickup Created
                        </p>
                        <p>{formatDateTime(data?.data?.bookingDate)}</p>
                      </div>
                      <div className="mb-8">
                        <p className="font-medium mb-2 text-brand">
                          Pickup Date
                        </p>
                        <p>{formatDate(data?.data?.pickupDate)}</p>
                      </div>
                      <div>
                        <p className="font-medium mb-2 text-brand">
                          Estimated Delivery Date
                        </p>
                        <p>{formatDate(data?.data?.estimatedDeliveryDate)}</p>
                      </div>
                    </div>
                    <div className="flex-1 text-sm">
                      <div className="mb-16">
                        <p className="font-medium mb-2 text-brand">Company</p>
                        <p>{data?.data?.company?.name}</p>
                      </div>
                    </div>
                    <div className="flex-1 text-sm">
                      <div className="flex justify-between items-center mb-2 pr-6">
                        <p className="text-neutral600">Subtotal</p>
                        <p className="text-neutral800">
                          ₦ {CurrencyFormatter(data?.data?.cost?.subTotal)}
                        </p>
                      </div>
                      {/* <div className="flex justify-between items-center mb-2 pr-6">
                        <p className="text-neutral600">Shipping Fee</p>
                        <p className="text-neutral800">₦ {CurrencyFormatter(data?.data?.cost?.shippingFee)}</p>
                      </div> */}
                      <div className="flex justify-between items-center mb-2 pr-6">
                        <p className="text-neutral600">Tax</p>
                        <p className="text-neutral800">
                          ₦ {CurrencyFormatter(data?.data?.cost?.tax ?? 0)}
                        </p>
                      </div>
                      {data.data?.cost?.promoCode && (
                        <div className="flex justify-between items-center mb-2 pr-6 border-t border-neutral200 pt-2">
                          <p className="text-green-800 font-bold text-xs">
                            Promo Discount ({data.data?.cost?.promoCode})
                          </p>
                          <p className="text-red-500">
                            - ₦ {CurrencyFormatter(data?.data?.cost?.discountAmount ?? 0)}
                          </p>
                        </div>
                      )}
                      <div className="flex justify-between items-center mb-2 pr-6 font-medium">
                        <p className="text-brand">Total</p>
                        <p className="text-brand">
                          ₦ {CurrencyFormatter(
                            data?.data?.cost?.promoCode
                              ? (data?.data?.cost?.total ?? 0) - (data?.data?.cost?.discountAmount ?? 0)
                              : data?.data?.cost?.total
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* second table structure */}
          {/* Card UI for second table structure (mobile) */}
          <div className="xl:hidden mb-4">
            <MobileCard>
              <div className="mb-4">
                <p className="font-semibold text-brand mb-2 bg-brand-light p-3 rounded-md">
                  Parcel Specs
                </p>
                <div className="mb-2">
                  <span className="block text-neutral600 text-xs mb-1">
                    Parcel Weight
                  </span>
                  <span className="block text-neutral800 text-sm">{parcelSpecs}</span>
                </div>
                <div>
                  <span className="block text-neutral600 text-xs mb-1">
                    Category
                  </span>
                  <span className="block text-neutral800 text-sm">
                    {packageType}
                  </span>
                </div>
              </div>
              <div className="mb-4">
                <p className="font-semibold text-brand mb-2 bg-brand-light p-3 rounded-md">
                  Pick From
                </p>
                <span className="block text-brand font-medium mb-1">
                  {data?.data?.sender?.username}
                </span>
                <span className="block text-neutral600 text-sm mb-1">
                  {data?.data?.pickupLocation}
                </span>
                <span className="block text-neutral600 text-sm">
                  {data?.data?.sender?.phone}
                </span>
              </div>
              <div>
                <p className="font-semibold text-brand mb-2 bg-brand-light p-3 rounded-md">
                  Ship To
                </p>
                <span className="block text-brand font-medium mb-1">
                  {data?.data?.receiver?.name}
                </span>
                <span className="block text-neutral600 text-sm mb-1">
                  {data?.data?.destination}
                </span>
                <span className="block text-neutral600 text-sm">
                  {data?.data?.receiver?.phoneNumber}
                </span>
              </div>
            </MobileCard>
          </div>
          {/* Table UI for desktop */}
          <div className="hidden xl:block overflow-x-auto">
            <div className="min-w-[600px] w-full relative mb-4">
              <div className="flex justify-between text-left px-3 xl:px-4 py-4 gap-4 text-brand text-md font-inter font-semibold bg-brand-light w-full">
                <span className="flex-1">Parcel Specs</span>
                <span className="flex-1">Pick From</span>
                <span className="flex-1">Ship To</span>
              </div>
              <div className="flex justify-between text-left px-3 gap-4 xl:px-4 py-4 w-full bg-white">
                <div className="flex-1 text-sm">
                  <div className="mb-8">
                    <p className="font-medium mb-2 text-brand">Parcel Weight</p>
                    <p>{parcelSpecs}</p>
                  </div>
                  <div>
                    <p className="font-medium mb-2 text-brand">Category</p>
                    <p>{packageType}</p>
                  </div>
                </div>
                <div className="flex-1 text-sm">
                  <div className="mb-8">
                    <p className="font-medium mb-2 text-brand">
                      {data?.data?.sender?.username}
                    </p>
                    <p className="text-neutral600 mb-2">
                      {data?.data?.pickupLocation}
                    </p>
                    <p className="text-neutral600">
                      {data?.data?.sender?.phone}
                    </p>
                  </div>
                </div>
                <div className="flex-1 text-sm">
                  <div className="mb-8">
                    <p className="font-medium mb-2 text-brand">
                      {data?.data?.receiver?.name}
                    </p>
                    <p className="text-neutral600 mb-2">
                      {data?.data?.destination}
                    </p>
                    <p className="text-neutral600">
                      {data?.data?.receiver?.phoneNumber}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <BookingRoutingSection bookingId={bookingId} />

          <TaskManagementSection
            bookingId={bookingId}
            pickupAddress={data?.data?.pickupLocation}
            dropoffAddress={data?.data?.destination}
            trackingNumber={data?.data?.trackingNumber}
          />

          <div className="mt-12">
            <div className="px-3 xl:px-4 py-4 text-md font-inter text-brand font-semibold bg-brand-light w-full">
              <p>Delivery Progress</p>
            </div>
            <div className="grid gap-4 text-sm px-3 xl:px-4 py-4 bg-white mb-6">
              <OrderHistory data={data} />
            </div>
          </div>

          {data?.data?.providerReference && (
            <div className="mt-6">
              <div className="px-3 xl:px-4 py-4 text-md font-inter text-brand font-semibold bg-brand-light w-full flex items-center justify-between gap-3 flex-wrap">
                <p>Provider Tracking ({data?.data?.company?.name})</p>
                <div className="flex items-center gap-2">
                  {data?.data?.status !== "CANCELLED" &&
                    data?.data?.status !== "DELIVERED" && (
                      <button
                        onClick={() => {
                          setCancelOpen(true);
                          setCancelReason("");
                        }}
                        disabled={cancelPending}
                        className="text-sm font-medium bg-red-600 text-white px-4 py-1.5 rounded-full disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        Cancel with {data?.data?.company?.name}
                      </button>
                    )}
                  <button
                    onClick={() => fetchProviderStatus()}
                    disabled={providerStatusFetching}
                    className="text-sm font-medium bg-brand text-white px-4 py-1.5 rounded-full disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {providerStatusFetching ? "Fetching..." : "Check Status"}
                  </button>
                </div>
              </div>
              <div className="px-3 xl:px-4 py-4 bg-white mb-6">
                <div className="flex flex-wrap gap-8 mb-4">
                  <div>
                    <p className="text-neutral600 text-xs mb-1">
                      Waybill Number
                    </p>
                    <p className="font-medium text-brand">
                      {data?.data?.providerReference}
                    </p>
                  </div>
                  {providerStatusSuccess &&
                    providerStatusData?.data?.order?.orderStatus && (
                      <div>
                        <p className="text-neutral600 text-xs mb-1">
                          Current Status
                        </p>
                        <p className="font-medium">
                          {providerStatusData.data.order.orderStatus.replace(
                            /_/g,
                            " ",
                          )}
                        </p>
                      </div>
                    )}
                </div>

                {cancelOpen && (
                  <div className="mb-6 border border-red-200 rounded-lg p-4 bg-red-50">
                    <p className="font-semibold text-red-700 mb-1 text-sm">
                      Cancel shipment with {data?.data?.company?.name}?
                    </p>
                    <p className="text-red-600 text-xs mb-3">
                      This will request {data?.data?.company?.name} to cancel waybill{" "}
                      <span className="font-medium">
                        {data?.data?.providerReference}
                      </span>
                      . This action cannot be undone once confirmed by the courier.
                    </p>
                    <textarea
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Cancellation reason (optional)"
                      rows={2}
                      className="w-full border border-red-200 rounded-md px-3 py-2 text-sm text-neutral800 placeholder:text-neutral400 focus:outline-none focus:ring-1 focus:ring-red-400 mb-3 bg-white resize-none"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          cancelWithProvider(cancelReason || undefined, {
                            onSuccess: (res: any) => {
                              setCancelOpen(false);
                              const msg = res?.data?.message ?? "Shipment cancelled successfully.";
                              const returnWaybill = res?.data?.returnWaybill;
                              toast.success(
                                returnWaybill
                                  ? `${msg} Return waybill: ${returnWaybill}`
                                  : msg,
                              );
                            },
                            onError: (err: any) => {
                              toast.error(
                                err?.message ?? "Failed to cancel shipment. Please try again.",
                              );
                            },
                          });
                        }}
                        disabled={cancelPending}
                        className="text-sm font-medium bg-red-600 text-white px-4 py-1.5 rounded-full disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {cancelPending ? "Cancelling..." : "Confirm Cancel"}
                      </button>
                      <button
                        onClick={() => setCancelOpen(false)}
                        disabled={cancelPending}
                        className="text-sm font-medium border border-neutral300 text-neutral700 px-4 py-1.5 rounded-full disabled:opacity-60"
                      >
                        No, go back
                      </button>
                    </div>
                  </div>
                )}

                {providerStatusError && (
                  <p className="text-red-500 text-sm mt-2">
                    Failed to fetch provider status. Please try again.
                  </p>
                )}

                {providerStatusSuccess && (
                  <div className="mt-4">
                    <p className="text-brand font-medium mb-3 text-sm">
                      Tracking History
                    </p>
                    {!providerStatusData?.data?.history?.length ? (
                      <p className="text-neutral600 text-sm">
                        No tracking history yet.
                      </p>
                    ) : (
                      <div className="grid">
                        {providerStatusData.data.history.map(
                          (item: any, idx: number) => (
                            <div
                              key={idx}
                              className="flex gap-4 py-4 border-b border-neutral200 last:border-0"
                            >
                              <div className="flex flex-col items-center pt-1">
                                <span className="w-[10px] h-[10px] rounded-full bg-green500 shrink-0" />
                                {idx <
                                  providerStatusData.data.history.length -
                                    1 && (
                                  <span className="flex-1 w-[1.5px] bg-green500/50 mt-1" />
                                )}
                              </div>
                              <div className="pb-2">
                                <h4 className="font-semibold font-inter mb-1 text-sm">
                                  {item.orderStatus?.replace(/_/g, " ")}
                                </h4>
                                <p className="text-neutral500 text-xs mb-1">
                                  {item.statusCreationDate}
                                </p>
                                <p className="text-neutral600 text-[13px]">
                                  {item.statusDescription}
                                </p>
                              </div>
                            </div>
                          ),
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          <UpdateProgressModal
            open={open}
            setOpen={setOpen}
            bookingId={bookingId}
            progress={bookingData?.currentProgress}
          />
        </>
      )}
    </div>
  );
};

export default OrderDetails;
