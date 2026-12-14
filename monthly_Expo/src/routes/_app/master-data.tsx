import { useState, type ReactNode } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  CheckCircle2,
  Fuel,
  Layers,
  MapPin,
  PauseCircle,
  Plus,
  Trash2,
  Truck,
  Users,
} from "lucide-react";
import { toast } from "sonner";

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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDemoStore } from "@/lib/tractor/demo-store";
import type { MasterLoadType } from "@/lib/tractor/types";

export const Route = createFileRoute("/_app/master-data")({
  head: () => ({
    meta: [{ title: "Master Data — Tractor Management" }],
  }),
  component: OwnerMasterDataPage,
});

interface MasterCategoryCardProps {
  title: string;
  description: string;
  icon: ReactNode;
  placeholder: string;
  addButtonLabel: string;
  customSectionTitle: string;
  defaultSectionTitle: string;
  emptyMessage: string;
  targetName: string;
  customItems: MasterLoadType[];
  defaultItems?: MasterLoadType[];
  totalActiveCount: number;
  onAdd: (name: string) => MasterLoadType;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

function MasterCategoryCard({
  title,
  description,
  icon,
  placeholder,
  addButtonLabel,
  customSectionTitle,
  defaultSectionTitle,
  emptyMessage,
  targetName,
  customItems,
  defaultItems,
  totalActiveCount,
  onAdd,
  onToggle,
  onDelete,
}: MasterCategoryCardProps) {
  const [newName, setNewName] = useState("");
  const [deletingItem, setDeletingItem] = useState<MasterLoadType | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const created = onAdd(newName);
      setNewName("");
      toast.success(`Added "${created.name}" — now available in ${targetName}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add item");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          {icon}
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
          <Input
            placeholder={placeholder}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
          />
          <Button type="submit" className="shrink-0">
            <Plus className="mr-1.5 size-4" />
            {addButtonLabel}
          </Button>
        </form>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {customSectionTitle} ({customItems.length})
            </p>
            <span className="text-xs text-slate-500">{totalActiveCount} total active</span>
          </div>

          {customItems.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
              {emptyMessage}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Name</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customItems.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-semibold text-slate-900">{item.name}</TableCell>
                      <TableCell>
                        <Badge
                          className={
                            item.isActive
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-slate-300 bg-slate-100 text-slate-600"
                          }
                        >
                          {item.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs"
                            onClick={() => {
                              onToggle(item.id);
                              toast.success(
                                `${item.name} ${item.isActive ? "deactivated" : "activated"}`,
                              );
                            }}
                          >
                            {item.isActive ? (
                              <>
                                <PauseCircle className="mr-1 size-3.5" />
                                Deactivate
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="mr-1 size-3.5" />
                                Activate
                              </>
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            aria-label={`Delete ${item.name}`}
                            className="h-8 text-xs text-rose-700 hover:bg-rose-50"
                            onClick={() => setDeletingItem(item)}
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
          )}
        </div>

        {defaultItems && defaultItems.length > 0 && (
          <div className="space-y-2 border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {defaultSectionTitle}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {defaultItems
                .filter((item) => item.isActive)
                .map((item) => (
                  <Badge key={item.id} variant="secondary" className="text-xs">
                    {item.name}
                  </Badge>
                ))}
            </div>
          </div>
        )}
      </CardContent>
      <AlertDialog
        open={Boolean(deletingItem)}
        onOpenChange={(open) => {
          if (!open) setDeletingItem(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deletingItem?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Historical bookings and expenses using this value retain their saved label, but it
              will no longer appear in active dropdowns.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 hover:bg-rose-700"
              onClick={() => {
                if (!deletingItem) return;
                onDelete(deletingItem.id);
                toast.success(`Removed "${deletingItem.name}"`);
                setDeletingItem(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

function OwnerMasterDataPage() {
  const {
    globalLoadTypes,
    businessLoadTypes,
    activeLoadTypeNames,
    defaultExpenseCategories,
    businessExpenseCategories,
    activeExpenseCategoryNames,
    businessVillages,
    activeVillageNames,
    saveMasterLoadType,
    toggleMasterLoadType,
    deleteMasterLoadType,
    saveMasterExpenseCategory,
    toggleMasterExpenseCategory,
    deleteMasterExpenseCategory,
    saveMasterVillage,
    toggleMasterVillage,
    deleteMasterVillage,
  } = useDemoStore();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Master Data</h1>
          <p className="text-sm text-slate-500">
            Manage Load Types (Materials), Expense Categories, and Villages. Active items
            immediately reflect in New Load Booking, Add Expense, and Customers dropdowns.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="w-full sm:w-auto">
            <Link to="/bookings">
              <Truck className="mr-1.5 size-4 text-amber-600" />
              Go to Load Bookings
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full sm:w-auto">
            <Link to="/expenses">
              <Fuel className="mr-1.5 size-4 text-rose-600" />
              Go to Expenses
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full sm:w-auto">
            <Link to="/customers">
              <Users className="mr-1.5 size-4 text-sky-600" />
              Go to Customers
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <MasterCategoryCard
          title="Load Types (Materials)"
          description="Custom load types appear at the top of the Material dropdown in New Load Booking."
          icon={<Layers className="size-4 text-amber-600" />}
          placeholder="Add load type (e.g., FLY ASH, 10 MM, RED SOIL)..."
          addButtonLabel="Add Load Type"
          customSectionTitle="Your Custom Load Types"
          defaultSectionTitle="Standard Default Load Types"
          emptyMessage="No custom load types added yet. Add a material above to see it in New Load Booking."
          targetName="New Load Booking Material"
          customItems={businessLoadTypes}
          defaultItems={globalLoadTypes}
          totalActiveCount={activeLoadTypeNames.length}
          onAdd={(name) => saveMasterLoadType({ name })}
          onToggle={toggleMasterLoadType}
          onDelete={deleteMasterLoadType}
        />

        <MasterCategoryCard
          title="Expense Categories"
          description="Custom expense categories appear at the top of the Category dropdown in Add Expense."
          icon={<Fuel className="size-4 text-rose-600" />}
          placeholder="Add expense category (e.g., TOLL FEES, TYRE PUNCTURE, PERMIT)..."
          addButtonLabel="Add Category"
          customSectionTitle="Your Custom Expense Categories"
          defaultSectionTitle="Standard Default Expense Categories"
          emptyMessage="No custom expense categories added yet. Add a category above to see it in Add Expense."
          targetName="Add Expense Category"
          customItems={businessExpenseCategories}
          defaultItems={defaultExpenseCategories}
          totalActiveCount={activeExpenseCategoryNames.length}
          onAdd={(name) => saveMasterExpenseCategory({ name })}
          onToggle={toggleMasterExpenseCategory}
          onDelete={deleteMasterExpenseCategory}
        />

        <MasterCategoryCard
          title="Villages / Sites"
          description="Active villages appear in the Village dropdown when adding or editing customers."
          icon={<MapPin className="size-4 text-sky-600" />}
          placeholder="Add village name (e.g., Kothapalli, Srikakulam, Palasa)..."
          addButtonLabel="Add Village"
          customSectionTitle="Your Villages"
          defaultSectionTitle=""
          emptyMessage="No villages added yet. Add a village above to see it in the Customers module."
          targetName="Customer Village"
          customItems={businessVillages}
          totalActiveCount={activeVillageNames.length}
          onAdd={(name) => saveMasterVillage({ name })}
          onToggle={toggleMasterVillage}
          onDelete={deleteMasterVillage}
        />
      </div>
    </div>
  );
}
