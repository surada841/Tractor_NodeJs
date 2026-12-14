"use client";

import * as React from "react";
import { Check, ChevronDown, ChevronUp } from "lucide-react";

import { cn } from "@/lib/utils";

interface SelectContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  value: string;
  onValueChange: (value: string) => void;
  query: string;
  setQuery: (q: string) => void;
  placeholder: string;
  setPlaceholder: (p: string) => void;
  labels: React.MutableRefObject<Map<string, string>>;
  selectedLabel: string;
  setSelectedLabel: (label: string) => void;
  containerRef: React.RefObject<HTMLDivElement | null>;
  disabled: boolean;
}

const SelectContext = React.createContext<SelectContextValue | null>(null);

function extractNodeText(node: React.ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join(" ");
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractNodeText(node.props.children);
  }
  return "";
}

interface SelectProps {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  name?: string;
  required?: boolean;
  children: React.ReactNode;
}

function Select({
  value: controlledValue,
  defaultValue = "",
  onValueChange,
  open: controlledOpen,
  onOpenChange,
  disabled = false,
  name,
  required,
  children,
}: SelectProps) {
  const [uncontrolledValue, setUncontrolledValue] = React.useState(defaultValue);
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [placeholder, setPlaceholder] = React.useState("");
  const [selectedLabel, setSelectedLabel] = React.useState("");
  const labels = React.useRef<Map<string, string>>(new Map());
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  const value = controlledValue !== undefined ? controlledValue : uncontrolledValue;
  const open = controlledOpen !== undefined ? controlledOpen : uncontrolledOpen;

  const setOpen = React.useCallback(
    (next: boolean) => {
      if (controlledOpen === undefined) setUncontrolledOpen(next);
      onOpenChange?.(next);
      if (!next) setQuery("");
    },
    [controlledOpen, onOpenChange],
  );

  const handleValueChange = React.useCallback(
    (nextValue: string) => {
      if (controlledValue === undefined) setUncontrolledValue(nextValue);
      const label = labels.current.get(nextValue);
      if (label !== undefined) setSelectedLabel(label);
      onValueChange?.(nextValue);
      setOpen(false);
    },
    [controlledValue, onValueChange, setOpen],
  );

  // Sync displayed label whenever value changes externally
  React.useEffect(() => {
    const known = labels.current.get(value);
    if (known !== undefined) setSelectedLabel(known);
    else if (!value) setSelectedLabel("");
  }, [value]);

  // Close when clicking outside
  React.useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open, setOpen]);

  const ctx = React.useMemo<SelectContextValue>(
    () => ({
      open,
      setOpen,
      value,
      onValueChange: handleValueChange,
      query,
      setQuery,
      placeholder,
      setPlaceholder,
      labels,
      selectedLabel,
      setSelectedLabel,
      containerRef,
      disabled,
    }),
    [open, setOpen, value, handleValueChange, query, placeholder, selectedLabel, disabled],
  );

  return (
    <SelectContext.Provider value={ctx}>
      <div ref={containerRef} className="relative w-full">
        {name && <input type="hidden" name={name} value={value} required={required} />}
        {children}
      </div>
    </SelectContext.Provider>
  );
}

const SelectGroup = ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div role="group" {...props}>
    {children}
  </div>
);

interface SelectValueProps {
  placeholder?: string;
  children?: React.ReactNode;
}

function SelectValue({ placeholder }: SelectValueProps) {
  const ctx = React.useContext(SelectContext);
  React.useEffect(() => {
    if (placeholder && ctx) ctx.setPlaceholder(placeholder);
  }, [placeholder, ctx]);
  return null;
}

const SelectTrigger = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, children, disabled, placeholder, ...props }, ref) => {
  const ctx = React.useContext(SelectContext);
  if (!ctx) return null;

  const isDisabled = disabled ?? ctx.disabled;
  const displayValue = ctx.open ? ctx.query : ctx.selectedLabel || ctx.value;
  const effectivePlaceholder = placeholder ?? ctx.placeholder ?? "Select...";

  return (
    <div className="relative flex w-full items-center">
      {/* Mount SelectValue so it registers placeholder without rendering extra text */}
      <span className="hidden">{children}</span>
      <input
        ref={ref}
        type="text"
        role="combobox"
        aria-expanded={ctx.open}
        aria-autocomplete="list"
        autoComplete="off"
        disabled={isDisabled}
        placeholder={ctx.open ? (ctx.selectedLabel || effectivePlaceholder) : effectivePlaceholder}
        value={displayValue}
        onFocus={() => {
          if (!isDisabled && !ctx.open) {
            ctx.setQuery("");
            ctx.setOpen(true);
          }
        }}
        onClick={() => {
          if (!isDisabled && !ctx.open) {
            ctx.setQuery("");
            ctx.setOpen(true);
          }
        }}
        onChange={(e) => {
          if (!ctx.open) ctx.setOpen(true);
          ctx.setQuery(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            ctx.setOpen(false);
          }
        }}
        className={cn(
          "flex h-9 w-full cursor-pointer items-center justify-between whitespace-nowrap rounded-md border border-input bg-transparent pl-3 pr-8 py-2 text-sm shadow-sm ring-offset-background placeholder:text-muted-foreground focus:cursor-text focus:outline-hidden focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        {...props}
      />
      <ChevronDown
        className={cn(
          "pointer-events-none absolute right-2.5 h-4 w-4 shrink-0 opacity-50 transition-transform",
          ctx.open && "rotate-180",
        )}
      />
    </div>
  );
});
SelectTrigger.displayName = "SelectTrigger";

const SelectScrollUpButton = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("hidden items-center justify-center py-1", className)}
    {...props}
  >
    <ChevronUp className="h-4 w-4" />
  </div>
));
SelectScrollUpButton.displayName = "SelectScrollUpButton";

const SelectScrollDownButton = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("hidden items-center justify-center py-1", className)}
    {...props}
  >
    <ChevronDown className="h-4 w-4" />
  </div>
));
SelectScrollDownButton.displayName = "SelectScrollDownButton";

interface SelectContentProps extends React.HTMLAttributes<HTMLDivElement> {
  position?: "popper" | "item-aligned";
  align?: "start" | "center" | "end";
  side?: "top" | "right" | "bottom" | "left";
  sideOffset?: number;
}

const SelectContent = React.forwardRef<HTMLDivElement, SelectContentProps>(
  ({ className, children, position: _pos, align: _align, side: _side, sideOffset: _offset, ...props }, ref) => {
    const ctx = React.useContext(SelectContext);
    if (!ctx) return null;

    // Always keep items mounted (hidden when closed) so labels register immediately for the trigger display.
    return (
      <div
        ref={ref}
        role="listbox"
        className={cn(
          "absolute left-0 top-full z-50 mt-1 max-h-60 w-full min-w-[8rem] overflow-y-auto overflow-x-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-md",
          !ctx.open && "hidden",
          className,
        )}
        {...props}
      >
        {children}
      </div>
    );
  },
);
SelectContent.displayName = "SelectContent";

const SelectLabel = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("px-2 py-1.5 text-sm font-semibold", className)}
    {...props}
  />
));
SelectLabel.displayName = "SelectLabel";

interface SelectItemProps extends React.HTMLAttributes<HTMLDivElement> {
  value: string;
  disabled?: boolean;
}

const SelectItem = React.forwardRef<HTMLDivElement, SelectItemProps>(
  ({ className, children, value, disabled = false, ...props }, ref) => {
    const ctx = React.useContext(SelectContext);
    const labelText = extractNodeText(children).trim() || value;

    React.useEffect(() => {
      if (!ctx) return;
      ctx.labels.current.set(value, labelText);
      if (ctx.value === value && ctx.selectedLabel !== labelText) {
        ctx.setSelectedLabel(labelText);
      }
    }, [ctx, labelText, value]);

    if (!ctx) return null;

    const trimmed = ctx.query.trim().toLowerCase();
    const isMatch =
      !trimmed ||
      labelText.toLowerCase().includes(trimmed) ||
      value.toLowerCase().includes(trimmed);
    const isSelected = ctx.value === value;

    if (!isMatch) return null;

    return (
      <div
        ref={ref}
        role="option"
        aria-selected={isSelected}
        aria-disabled={disabled || undefined}
        onMouseDown={(e) => {
          e.preventDefault();
          if (!disabled) ctx.onValueChange(value);
        }}
        className={cn(
          "relative flex w-full cursor-pointer select-none items-center rounded-sm py-1.5 pl-2 pr-8 text-sm outline-hidden hover:bg-accent hover:text-accent-foreground",
          isSelected && "bg-accent/60 font-medium text-accent-foreground",
          disabled && "pointer-events-none opacity-50",
          className,
        )}
        {...props}
      >
        <span className="absolute right-2 flex h-3.5 w-3.5 items-center justify-center">
          {isSelected && <Check className="h-4 w-4" />}
        </span>
        <span>{children}</span>
      </div>
    );
  },
);
SelectItem.displayName = "SelectItem";

const SelectSeparator = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("-mx-1 my-1 h-px bg-muted", className)}
    {...props}
  />
));
SelectSeparator.displayName = "SelectSeparator";

export {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
  SelectScrollUpButton,
  SelectScrollDownButton,
};
