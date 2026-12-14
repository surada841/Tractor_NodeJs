import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  FileSearch,
  HelpCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
  Tractor,
  Upload,
} from "lucide-react";

import { QrCodeSvg } from "@/components/tractor/qr-code";
import { PaymentModeBadge, PaymentStatusBadge } from "@/components/tractor/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useDemoStore } from "@/lib/tractor/demo-store";
import { formatDate, formatINR } from "@/lib/tractor/format";
import { verifyPdfIntegrityAgainstReceipt } from "@/lib/tractor/pdf";
import { buildReceiptQrPayload } from "@/lib/tractor/receipts";
import type { VerificationStatus } from "@/lib/tractor/types";

interface VerifySearch {
  token?: string;
}

export const Route = createFileRoute("/verify/$transactionId")({
  validateSearch: (search: Record<string, unknown>): VerifySearch =>
    typeof search["token"] === "string" ? { token: search["token"] } : {},
  head: () => ({
    meta: [{ title: "Public Receipt Verification — Tractor_Expo" }],
  }),
  component: PublicReceiptVerifyPage,
});

function maskMobile(mobile: string): string {
  const digits = mobile.replace(/\D/g, "");
  if (digits.length < 6) return mobile || "—";
  return `${digits.slice(0, 2)}******${digits.slice(-2)}`;
}

function getStatusBannerStyle(status: VerificationStatus) {
  switch (status) {
    case "VERIFIED":
      return {
        bg: "border-emerald-300 bg-emerald-50 text-emerald-900",
        icon: <ShieldCheck className="size-6 text-emerald-600" />,
        badge: "bg-emerald-600 text-white",
      };
    case "MISMATCH DETECTED":
      return {
        bg: "border-rose-300 bg-rose-50 text-rose-900",
        icon: <AlertTriangle className="size-6 text-rose-600" />,
        badge: "bg-rose-600 text-white",
      };
    case "CANCELLED":
      return {
        bg: "border-amber-300 bg-amber-50 text-amber-900",
        icon: <Ban className="size-6 text-amber-700" />,
        badge: "bg-amber-700 text-white",
      };
    case "NOT FOUND":
    default:
      return {
        bg: "border-slate-300 bg-slate-100 text-slate-900",
        icon: <HelpCircle className="size-6 text-slate-600" />,
        badge: "bg-slate-700 text-white",
      };
  }
}

function PublicReceiptVerifyPage() {
  const { transactionId } = Route.useParams();
  const { token } = Route.useSearch();
  const navigate = useNavigate();
  const { verifyReceiptPublic, ready } = useDemoStore();

  const [lookupInput, setLookupInput] = useState(transactionId);
  const [pdfCheckResult, setPdfCheckResult] = useState<{
    filename: string;
    signatureValid: boolean;
    verificationStatus: VerificationStatus;
    message: string;
  } | null>(null);

  useEffect(() => {
    setLookupInput(transactionId);
    setPdfCheckResult(null);
  }, [transactionId]);

  const verification = verifyReceiptPublic(transactionId, token);
  const receipt = verification.receipt;
  const effectiveStatus: VerificationStatus =
    pdfCheckResult && !pdfCheckResult.signatureValid
      ? "MISMATCH DETECTED"
      : verification.verificationStatus;
  const banner = getStatusBannerStyle(effectiveStatus);

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = lookupInput.trim();
    if (!cleaned) return;
    setPdfCheckResult(null);
    void navigate({
      to: "/verify/$transactionId",
      params: { transactionId: cleaned },
      search: {},
    });
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !receipt) return;
    const buffer = await file.arrayBuffer();
    const check = verifyPdfIntegrityAgainstReceipt(new Uint8Array(buffer), receipt);
    setPdfCheckResult({
      filename: file.name,
      signatureValid: check.signatureValid,
      verificationStatus: check.verificationStatus,
      message: check.message,
    });
    e.target.value = "";
  };

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 text-sm text-slate-600">
        Verifying receipt against authoritative records...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100/80 px-4 py-8 text-slate-900 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-5">
        {/* Brand Top Bar */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <div className="flex size-10 items-center justify-center rounded-xl bg-amber-500 text-white shadow-xs">
              <Tractor className="size-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                Public Transaction Receipt Verification
              </h1>
              <p className="text-xs text-slate-500">
                Always displays original server-side transaction values.
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link to="/login">Workspace Login</Link>
          </Button>
        </div>

        {/* Manual Transaction ID Lookup */}
        <form onSubmit={handleLookupSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="bg-white pl-9 font-mono text-xs sm:text-sm"
              placeholder="Enter Transaction ID (e.g. GAN20261212L03T000125)"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
            />
          </div>
          <Button type="submit" size="sm" className="h-9 px-4">
            Verify ID
          </Button>
        </form>

        {/* Verification Status Banner */}
        <Card className={`border-2 ${banner.bg}`}>
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 shrink-0">{banner.icon}</div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className={banner.badge}>{effectiveStatus}</Badge>
                  <span className="font-mono text-xs font-bold">{transactionId}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed">
                  {pdfCheckResult && !pdfCheckResult.signatureValid
                    ? pdfCheckResult.message
                    : verification.message}
                </p>
              </div>
            </div>
            {receipt && (
              <Badge
                variant="outline"
                className={
                  receipt.paymentConfirmed
                    ? "shrink-0 border-emerald-400 bg-white text-emerald-800"
                    : "shrink-0 border-amber-400 bg-white text-amber-800"
                }
              >
                {receipt.paymentConfirmed ? (
                  <CheckCircle2 className="mr-1 size-3.5" />
                ) : (
                  <ShieldAlert className="mr-1 size-3.5" />
                )}
                {receipt.paymentConfirmed ? "Payment Confirmed" : "Unpaid — Not Payment Proof"}
              </Badge>
            )}
          </CardContent>
        </Card>

        {/* Authoritative Receipt Details */}
        {receipt ? (
          <>
            <Card className="border-slate-200 bg-white shadow-xs">
              <CardHeader className="border-b border-slate-100 pb-4">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div>
                    <CardTitle className="text-base">{receipt.businessName}</CardTitle>
                    <CardDescription>
                      Owner: {receipt.ownerName} • Contact: {maskMobile(receipt.businessMobile)}
                    </CardDescription>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="font-mono text-xs font-bold text-slate-900">
                      {receipt.receiptNumber}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Created: {formatDate(receipt.createdAt)}
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 p-4 sm:p-6">
                <div className="grid gap-3 rounded-lg bg-slate-50 p-3 text-xs sm:grid-cols-2">
                  <div className="space-y-1">
                    <p className="text-[10px] font-semibold uppercase text-slate-500">
                      Transaction &amp; Load
                    </p>
                    <p>
                      <span className="text-slate-500">Transaction ID:</span>{" "}
                      <span className="font-mono font-bold">{receipt.transactionId}</span>
                    </p>
                    <p>
                      <span className="text-slate-500">Load Number:</span>{" "}
                      <span className="font-mono font-semibold">{receipt.loadCode}</span>
                    </p>
                    <p>
                      <span className="text-slate-500">Booking Date:</span>{" "}
                      {formatDate(receipt.bookingDate)}
                    </p>
                    <p>
                      <span className="text-slate-500">Transaction Date:</span>{" "}
                      {formatDate(receipt.transactionDate)}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-semibold uppercase text-slate-500">
                      Customer &amp; Cargo
                    </p>
                    <p>
                      <span className="text-slate-500">Customer:</span>{" "}
                      <span className="font-semibold">{receipt.customerName}</span>
                    </p>
                    <p>
                      <span className="text-slate-500">Mobile (masked):</span>{" "}
                      <span className="font-mono">{maskMobile(receipt.customerMobile)}</span>
                    </p>
                    <p>
                      <span className="text-slate-500">Material:</span> {receipt.material} (
                      {receipt.loads} loads × {formatINR(receipt.pricePerLoad)})
                    </p>
                    {receipt.vehicleInfo && (
                      <p>
                        <span className="text-slate-500">Vehicle:</span> {receipt.vehicleInfo}
                      </p>
                    )}
                  </div>
                </div>

                {/* Authoritative Monetary Amounts */}
                <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 p-4 sm:grid-cols-3">
                  <div>
                    <p className="text-[11px] text-slate-500 uppercase">Original Total Amount</p>
                    <p className="text-lg font-bold text-slate-900">
                      {formatINR(receipt.totalAmount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-emerald-700 uppercase">Original Amount Paid</p>
                    <p className="text-lg font-bold text-emerald-700">
                      {formatINR(receipt.amountPaid)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-rose-700 uppercase">Outstanding Balance</p>
                    <p className="text-lg font-bold text-rose-700">
                      {formatINR(receipt.balanceAmount)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <PaymentStatusBadge status={receipt.paymentStatus} />
                    {receipt.paymentMode !== "UNPAID" && (
                      <PaymentModeBadge mode={receipt.paymentMode} />
                    )}
                    <Badge variant="outline">Receipt: {receipt.receiptStatus}</Badge>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    Note: Valid receipt status confirms authenticity, separate from payment settled state.
                  </span>
                </div>

                {/* QR Code */}
                <div className="flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="flex shrink-0 flex-col items-center rounded-md border border-slate-200 bg-white p-2.5">
                    <QrCodeSvg value={buildReceiptQrPayload(receipt)} size={168} />
                    <span className="mt-1 font-mono text-[9px] font-bold">
                      {receipt.transactionId}
                    </span>
                  </div>
                </div>

                {receipt.amendments.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3 text-xs">
                    <p className="font-semibold text-amber-900">Recorded Amendments</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-amber-800">
                      {receipt.amendments.map((amd) => (
                        <li key={amd.id}>
                          <span className="font-semibold">{amd.amendedByName}</span> ({formatDate(amd.createdAt)}):{" "}
                          {amd.reason}
                          {amd.amendmentDetails ? ` — ${amd.amendmentDetails}` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Downloaded PDF Digital Signature / Tamper Check */}
            <Card className="border-slate-200 bg-white shadow-xs">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <FileSearch className="size-4 text-amber-600" />
                  Verify Downloaded PDF Digital Signature
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-700 hover:bg-slate-100">
                  <Upload className="size-4 text-amber-600" />
                  <span>Select downloaded receipt PDF (.pdf)</span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={(e) => void handlePdfUpload(e)}
                  />
                </label>

                {pdfCheckResult && (
                  <div
                    className={`rounded-lg border p-3 text-xs ${
                      pdfCheckResult.signatureValid
                        ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                        : "border-rose-300 bg-rose-50 text-rose-900"
                    }`}
                  >
                    <p className="font-semibold">
                      File: {pdfCheckResult.filename} — {pdfCheckResult.verificationStatus}
                    </p>
                    <p className="mt-0.5">{pdfCheckResult.message}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        ) : (
          <Card className="border-slate-200 bg-white">
            <CardContent className="p-6 text-center text-xs text-slate-600">
              No transaction receipt record exists for <span className="font-mono font-bold">{transactionId}</span>.
              Check the Transaction ID or scan the original receipt QR code again.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
