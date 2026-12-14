import { useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Download, Edit2, Fuel, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ExpenseTypeBadge, formatExpenseType } from "@/components/tractor/status-badges";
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
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Textarea } from "@/components/ui/textarea";
import { downloadCsv } from "@/lib/tractor/csv";
import { useDemoStore } from "@/lib/tractor/demo-store";
import { formatDate, formatINR, todayISO } from "@/lib/tractor/format";
import type { ExpenseType, VehicleExpense } from "@/lib/tractor/types";

export const Route = createFileRoute("/_app/expenses")({
  head: () => ({
    meta: [{ title: "Vehicle Expenses — Tractor Management" }],
  }),
  component: ExpensesPage,
});

function ExpensesPage() {
  const { data, activeExpenseCategoryNames, saveExpense, deleteExpense } = useDemoStore();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [monthFilter, setMonthFilter] = useState("ALL");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<VehicleExpense | null>(null);
  const [deleting, setDeleting] = useState<VehicleExpense | null>(null);

  const [date, setDate] = useState(todayISO());
  const [type, setType] = useState<ExpenseType>("DIESEL");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");

  const availableMonths = useMemo(() => {
    const months = new Set(data.expenses.map((e) => e.date.slice(0, 7)));
    return [...months].sort((a, b) => b.localeCompare(a));
  }, [data.expenses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.expenses
      .filter((expense) => {
        if (typeFilter !== "ALL" && expense.type !== typeFilter) return false;
        if (monthFilter !== "ALL" && expense.date.slice(0, 7) !== monthFilter) return false;
        if (!q) return true;
        return (
          expense.description.toLowerCase().includes(q) ||
          formatExpenseType(expense.type).toLowerCase().includes(q)
        );
      });
  }, [data.expenses, monthFilter, search, typeFilter]);

  const filteredTotal = useMemo(
    () => filtered.reduce((sum, expense) => sum + expense.amount, 0),
    [filtered],
  );

  const filterCategoryOptions = useMemo(() => {
    const set = new Set(activeExpenseCategoryNames);
    for (const expense of data.expenses) {
      set.add(expense.type);
    }
    return [...set];
  }, [activeExpenseCategoryNames, data.expenses]);

  const formCategoryOptions = useMemo(() => {
    const set = new Set(activeExpenseCategoryNames);
    if (editing?.type) set.add(editing.type);
    return [...set];
  }, [activeExpenseCategoryNames, editing?.type]);

  const openCreate = () => {
    setEditing(null);
    setDate(todayISO());
    setType(
      activeExpenseCategoryNames.includes("DIESEL")
        ? "DIESEL"
        : (activeExpenseCategoryNames[0] ?? "DIESEL"),
    );
    setAmount("");
    setDescription("");
    setDialogOpen(true);
  };

  const openEdit = (expense: VehicleExpense) => {
    setEditing(expense);
    setDate(expense.date);
    setType(expense.type);
    setAmount(String(expense.amount));
    setDescription(expense.description);
    setDialogOpen(true);
  };

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    try {
      saveExpense({
        ...(editing ? { id: editing.id } : {}),
        date,
        type,
        amount: Number(amount),
        description,
      });
      toast.success(editing ? "Expense updated" : "Expense recorded");
      setDialogOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save expense");
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Vehicle Expenses
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Log diesel, repairs, driver salaries, spare parts, and routine maintenance.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => {
              downloadCsv(`expenses-${todayISO()}.csv`, [
                ["Expense ID", "Date", "Category", "Description", "Amount"],
                ...filtered.map((e) => [e.id, e.date, e.type, e.description, e.amount]),
              ]);
              toast.success(`Exported ${filtered.length} expenses`);
            }}
          >
            <Download className="mr-1.5 size-4" />
            Export CSV
          </Button>
          <Button className="w-full sm:w-auto" onClick={openCreate}>
            <Plus className="mr-1.5 size-4" />
            Add Expense
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <Card>
          <CardHeader className="p-3.5 pb-1 sm:p-6 sm:pb-2">
            <CardTitle className="text-xs font-medium uppercase text-slate-500">
              Filtered Total
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
            <p className="text-xl font-bold text-rose-700 sm:text-2xl">
              {formatINR(filteredTotal)}
            </p>
            <p className="text-xs text-slate-500">{filtered.length} entries shown</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="p-3.5 pb-1 sm:p-6 sm:pb-2">
            <CardTitle className="text-xs font-medium uppercase text-slate-500">
              Diesel Total
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
            <p className="text-xl font-bold text-slate-900 sm:text-2xl">
              {formatINR(
                data.expenses
                  .filter((e) => e.type === "DIESEL")
                  .reduce((sum, e) => sum + e.amount, 0),
              )}
            </p>
            <p className="text-xs text-slate-500">All-time fuel spend</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="p-3.5 pb-1 sm:p-6 sm:pb-2">
            <CardTitle className="text-xs font-medium uppercase text-slate-500">
              Salaries & Repairs
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
            <p className="text-xl font-bold text-slate-900 sm:text-2xl">
              {formatINR(
                data.expenses
                  .filter((e) => e.type === "DRIVER_SALARY" || e.type === "REPAIR")
                  .reduce((sum, e) => sum + e.amount, 0),
              )}
            </p>
            <p className="text-xs text-slate-500">Driver wages + workshop bills</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="p-3.5 pb-3 sm:p-6 sm:pb-3">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
            <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="relative">
                <Search className="absolute top-2.5 left-3 size-4 text-slate-400" />
                <Input
                  placeholder="Search description..."
                  className="pl-9"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Categories</SelectItem>
                  {filterCategoryOptions.map((item) => (
                    <SelectItem key={item} value={item}>
                      {formatExpenseType(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={monthFilter} onValueChange={setMonthFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Month" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Months</SelectItem>
                  {availableMonths.map((month) => (
                    <SelectItem key={month} value={month}>
                      {month}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {(search !== "" || typeFilter !== "ALL" || monthFilter !== "ALL") && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={() => {
                  setSearch("");
                  setTypeFilter("ALL");
                  setMonthFilter("ALL");
                }}
              >
                <RotateCcw className="mr-1.5 size-3.5" />
                Clear
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12 text-center">
              <Fuel className="mb-2 size-8 text-slate-300" />
              <p className="text-sm font-medium text-slate-700">No expenses found</p>
              <p className="text-xs text-slate-500">Adjust filters or add a vehicle expense.</p>
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="space-y-2.5 sm:hidden">
                {filtered.map((expense) => (
                  <div
                    key={expense.id}
                    className="space-y-2 rounded-lg border border-slate-200 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ExpenseTypeBadge type={expense.type} />
                        <span className="text-xs text-slate-500">{formatDate(expense.date)}</span>
                      </div>
                      <span className="text-sm font-semibold text-rose-700">
                        {formatINR(expense.amount)}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700">{expense.description}</p>
                    <div className="flex justify-end gap-1.5 border-t border-slate-100 pt-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs"
                        onClick={() => openEdit(expense)}
                      >
                        <Edit2 className="mr-1 size-3.5" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs text-rose-600 hover:text-rose-700"
                        onClick={() => setDeleting(expense)}
                      >
                        <Trash2 className="mr-1 size-3.5" />
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Tablet & Laptop Table */}
              <div className="hidden overflow-x-auto sm:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((expense) => (
                      <TableRow key={expense.id}>
                        <TableCell className="whitespace-nowrap">
                          {formatDate(expense.date)}
                        </TableCell>
                        <TableCell>
                          <ExpenseTypeBadge type={expense.type} />
                        </TableCell>
                        <TableCell className="max-w-md">{expense.description}</TableCell>
                        <TableCell className="text-right font-semibold text-rose-700">
                          {formatINR(expense.amount)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-8"
                              aria-label="Edit expense"
                              onClick={() => openEdit(expense)}
                            >
                              <Edit2 className="size-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-8 text-rose-600 hover:text-rose-700"
                              aria-label="Delete expense"
                              onClick={() => setDeleting(expense)}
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
            <DialogTitle>{editing ? "Edit Expense" : "Add Vehicle Expense"}</DialogTitle>
            <DialogDescription>
              Keep fuel, maintenance, and driver salary records up to date.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="exp-date">Date</Label>
                <Input
                  id="exp-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label>Category</Label>
                  <Link
                    to="/master-data"
                    className="text-xs font-medium text-amber-700 hover:underline"
                    onClick={() => setDialogOpen(false)}
                  >
                    Manage in Master Data
                  </Link>
                </div>
                <Select value={type} onValueChange={(v) => setType(v as ExpenseType)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {formCategoryOptions.map((item) => (
                      <SelectItem key={item} value={item}>
                        {formatExpenseType(item)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="exp-amount">Amount (INR)</Label>
              <Input
                id="exp-amount"
                type="number"
                min="1"
                placeholder="e.g., 8500"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="exp-desc">Description</Label>
              <Textarea
                id="exp-desc"
                rows={2}
                placeholder="e.g., Full diesel tank at highway pump"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">{editing ? "Save Changes" : "Add Expense"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete expense?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes "{deleting?.description}" (
              {deleting ? formatINR(deleting.amount) : ""}).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 hover:bg-rose-700"
              onClick={() => {
                if (!deleting) return;
                deleteExpense(deleting.id);
                toast.success("Expense deleted");
                setDeleting(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
