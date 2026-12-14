import { useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  Download,
  Edit2,
  Layers,
  MapPin,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { BulkPaymentDialog } from "@/components/tractor/booking-modals";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { downloadCsv } from "@/lib/tractor/csv";
import { MobileInput } from "@/components/tractor/mobile-input";
import { useDemoStore } from "@/lib/tractor/demo-store";
import { getCustomerTotals, getRemainingAmount } from "@/lib/tractor/finance";
import { formatINR, todayISO } from "@/lib/tractor/format";
import type { Customer } from "@/lib/tractor/types";

export const Route = createFileRoute("/_app/customers/")({
  head: () => ({
    meta: [{ title: "Customers — Tractor Management" }],
  }),
  component: CustomersPage,
});

function CustomersPage() {
  const { data, activeVillageNames, saveCustomer, deleteCustomer } = useDemoStore();
  const [search, setSearch] = useState("");
  const [onlyOutstanding, setOnlyOutstanding] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [deletingCustomer, setDeletingCustomer] = useState<Customer | null>(null);
  const [bulkCustomerId, setBulkCustomerId] = useState<string | undefined>(undefined);
  const [bulkOpen, setBulkOpen] = useState(false);

  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [village, setVillage] = useState("");

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return data.customers
      .map((customer) => {
        const bookings = data.bookings.filter((b) => b.customerId === customer.id);
        const dueBookingsCount = bookings.filter((b) => getRemainingAmount(b) > 0).length;
        const totals = getCustomerTotals(bookings);
        return { customer, bookingsCount: bookings.length, dueBookingsCount, ...totals };
      })
      .filter((row) => {
        if (onlyOutstanding && row.remaining <= 0) return false;
        if (!query) return true;
        return (
          row.customer.name.toLowerCase().includes(query) ||
          row.customer.mobile.includes(query) ||
          row.customer.village.toLowerCase().includes(query)
        );
      });
  }, [data.bookings, data.customers, onlyOutstanding, search]);

  const openCreate = () => {
    setEditingCustomer(null);
    setName("");
    setMobile("");
    setVillage(activeVillageNames[0] ?? "");
    setDialogOpen(true);
  };

  const openEdit = (customer: Customer) => {
    setEditingCustomer(customer);
    setName(customer.name);
    setMobile(customer.mobile);
    setVillage(customer.village);
    setDialogOpen(true);
  };

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    try {
      saveCustomer({
        ...(editingCustomer ? { id: editingCustomer.id } : {}),
        name,
        mobile,
        village,
      });
      toast.success(editingCustomer ? "Customer updated" : "Customer added");
      setDialogOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save customer");
    }
  };

  const handleDelete = () => {
    if (!deletingCustomer) return;
    try {
      deleteCustomer(deletingCustomer.id);
      toast.success(`Deleted ${deletingCustomer.name}`);
      setDeletingCustomer(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete customer");
      setDeletingCustomer(null);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Customers & Ledgers
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Manage contractor and landowner accounts, contact details, and outstanding balances.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => {
              downloadCsv(`customers-${todayISO()}.csv`, [
                [
                  "Customer ID",
                  "Name",
                  "Mobile",
                  "Village",
                  "Bookings Count",
                  "Total Billed",
                  "Paid",
                  "Remaining",
                  "Created At",
                ],
                ...rows.map((r) => [
                  r.customer.id,
                  r.customer.name,
                  r.customer.mobile,
                  r.customer.village,
                  r.bookingsCount,
                  r.total,
                  r.paid,
                  r.remaining,
                  r.customer.createdAt,
                ]),
              ]);
              toast.success(`Exported ${rows.length} customers`);
            }}
          >
            <Download className="mr-1.5 size-4" />
            Export CSV
          </Button>
          <Button className="w-full sm:w-auto" onClick={openCreate}>
            <Plus className="mr-1.5 size-4" />
            Add Customer
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="p-3.5 pb-3 sm:p-6 sm:pb-3">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-sm">
              <Search className="absolute top-2.5 left-3 size-4 text-slate-400" />
              <Input
                placeholder="Search name, mobile, or village..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Button
              type="button"
              variant={onlyOutstanding ? "default" : "outline"}
              size="sm"
              className="w-full sm:w-auto"
              onClick={() => setOnlyOutstanding((prev) => !prev)}
            >
              {onlyOutstanding ? "Showing Due Only" : "Filter: Has Balance"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
          {rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12 text-center">
              <Users className="mb-2 size-8 text-slate-300" />
              <p className="text-sm font-medium text-slate-700">No matching customers</p>
              <p className="text-xs text-slate-500">Try clearing filters or add a new customer.</p>
            </div>
          ) : (
            <>
              {/* Mobile & Tablet Portrait Cards */}
              <div className="space-y-3 md:hidden">
                {rows.map(({ customer, bookingsCount, dueBookingsCount, total, paid, remaining }) => (
                  <div
                    key={customer.id}
                    className="space-y-3 rounded-lg border border-slate-200 bg-white p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to="/customers/$customerId"
                          params={{ customerId: customer.id }}
                          className="block truncate text-sm font-semibold text-slate-900 hover:text-amber-700"
                        >
                          {customer.name}
                        </Link>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Phone className="size-3" />
                            {customer.mobile}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3" />
                            {customer.village}
                          </span>
                        </div>
                      </div>
                      <Badge variant="secondary" className="shrink-0">
                        {bookingsCount} loads
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-md bg-slate-50 p-2.5 text-xs">
                      <div>
                        <p className="text-slate-500">Billed</p>
                        <p className="truncate font-semibold">{formatINR(total)}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">Paid</p>
                        <p className="truncate font-semibold text-emerald-700">{formatINR(paid)}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">Due</p>
                        <p
                          className={`truncate font-semibold ${
                            remaining > 0 ? "text-rose-700" : "text-slate-500"
                          }`}
                        >
                          {formatINR(remaining)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 pt-2.5">
                      {dueBookingsCount >= 2 && remaining > 0 && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          onClick={() => {
                            setBulkCustomerId(customer.id);
                            setBulkOpen(true);
                          }}
                        >
                          <Layers className="mr-1 size-3.5 text-amber-600" />
                          Bulk Pay
                        </Button>
                      )}
                      <Button size="sm" variant="secondary" asChild className="h-8 text-xs">
                        <Link to="/customers/$customerId" params={{ customerId: customer.id }}>
                          Ledger
                        </Link>
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        className="size-8 disabled:cursor-not-allowed disabled:text-slate-300 disabled:opacity-50"
                        aria-label={`Edit ${customer.name}`}
                        disabled={paid > 0}
                        title={paid > 0 ? "Cannot edit customer after payment" : `Edit ${customer.name}`}
                        onClick={() => {
                          if (paid > 0) return;
                          openEdit(customer);
                        }}
                      >
                        <Edit2 className="size-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        className="size-8 text-rose-600 hover:text-rose-700 disabled:cursor-not-allowed disabled:text-slate-300 disabled:opacity-50"
                        aria-label={`Delete ${customer.name}`}
                        disabled={bookingsCount > 0}
                        title={bookingsCount > 0 ? "Cannot delete customer with bookings" : `Delete ${customer.name}`}
                        onClick={() => {
                          if (bookingsCount > 0) return;
                          setDeletingCustomer(customer);
                        }}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Tablet Landscape & Laptop Table */}
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Customer</TableHead>
                      <TableHead>Village / Site</TableHead>
                      <TableHead className="text-right">Bookings</TableHead>
                      <TableHead className="text-right">Billed</TableHead>
                      <TableHead className="text-right">Paid</TableHead>
                      <TableHead className="text-right">Outstanding</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map(({ customer, bookingsCount, dueBookingsCount, total, paid, remaining }) => (
                      <TableRow key={customer.id}>
                        <TableCell>
                          <Link
                            to="/customers/$customerId"
                            params={{ customerId: customer.id }}
                            className="font-semibold text-slate-900 hover:text-amber-700 hover:underline"
                          >
                            {customer.name}
                          </Link>
                          <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                            <Phone className="size-3" />
                            {customer.mobile}
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="inline-flex items-center gap-1 text-sm text-slate-700">
                            <MapPin className="size-3.5 text-slate-400" />
                            {customer.village}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant="secondary">{bookingsCount}</Badge>
                        </TableCell>
                        <TableCell className="text-right font-medium">{formatINR(total)}</TableCell>
                        <TableCell className="text-right text-emerald-700">
                          {formatINR(paid)}
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          <span className={remaining > 0 ? "text-rose-700" : "text-slate-500"}>
                            {formatINR(remaining)}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            {dueBookingsCount >= 2 && remaining > 0 && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs"
                                onClick={() => {
                                  setBulkCustomerId(customer.id);
                                  setBulkOpen(true);
                                }}
                              >
                                <Layers className="mr-1 size-3.5 text-amber-600" />
                                Bulk Pay
                              </Button>
                            )}
                            <Button size="sm" variant="ghost" asChild className="h-8 text-xs">
                              <Link
                                to="/customers/$customerId"
                                params={{ customerId: customer.id }}
                              >
                                Ledger
                              </Link>
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-8 disabled:cursor-not-allowed disabled:text-slate-300 disabled:opacity-50"
                              aria-label={`Edit ${customer.name}`}
                              disabled={paid > 0}
                              title={paid > 0 ? "Cannot edit customer after payment" : `Edit ${customer.name}`}
                              onClick={() => {
                                if (paid > 0) return;
                                openEdit(customer);
                              }}
                            >
                              <Edit2 className="size-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-8 text-rose-600 hover:text-rose-700 disabled:cursor-not-allowed disabled:text-slate-300 disabled:opacity-50"
                              aria-label={`Delete ${customer.name}`}
                              disabled={bookingsCount > 0}
                              title={bookingsCount > 0 ? "Cannot delete customer with bookings" : `Delete ${customer.name}`}
                              onClick={() => {
                                if (bookingsCount > 0) return;
                                setDeletingCustomer(customer);
                              }}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingCustomer ? "Edit Customer" : "Add Customer"}</DialogTitle>
            <DialogDescription>
              Customer mobile and village appear on bookings and monthly reports.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cust-name">Full Name</Label>
              <Input
                id="cust-name"
                placeholder="e.g., Ramesh Kumar"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cust-mobile">Mobile Number</Label>
              <MobileInput
                id="cust-mobile"
                placeholder="10-digit mobile number"
                value={mobile}
                onChange={setMobile}
                required
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="cust-village">Village / Site</Label>
                <Link
                  to="/master-data"
                  className="text-xs font-medium text-amber-700 hover:underline"
                  onClick={() => setDialogOpen(false)}
                >
                  Manage in Master Data
                </Link>
              </div>
              {(() => {
                const options =
                  village && !activeVillageNames.includes(village)
                    ? [village, ...activeVillageNames]
                    : activeVillageNames;
                if (options.length === 0) {
                  return (
                    <div className="rounded-md border border-dashed border-amber-300 bg-amber-50/60 px-3 py-2.5 text-xs text-amber-900">
                      No villages found in Master Data. Add a village in{" "}
                      <Link
                        to="/master-data"
                        className="font-semibold underline"
                        onClick={() => setDialogOpen(false)}
                      >
                        Master Data → Villages
                      </Link>{" "}
                      first.
                    </div>
                  );
                }
                return (
                  <Select value={village} onValueChange={setVillage} required>
                    <SelectTrigger id="cust-village">
                      <SelectValue placeholder="Select village from Master Data" />
                    </SelectTrigger>
                    <SelectContent>
                      {options.map((v) => (
                        <SelectItem key={v} value={v}>
                          {v}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                );
              })()}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">{editingCustomer ? "Save Changes" : "Add Customer"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingCustomer)}
        onOpenChange={(open) => {
          if (!open) setDeletingCustomer(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete customer?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove {deletingCustomer?.name}. Customers with existing bookings cannot be
              deleted until their bookings are removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-rose-600 hover:bg-rose-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <BulkPaymentDialog
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        {...(bulkCustomerId ? { defaultCustomerId: bulkCustomerId } : {})}
      />
    </div>
  );
}
