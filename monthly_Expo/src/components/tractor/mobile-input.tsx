import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * Strips non-digits and normalizes Indian numbers (e.g. "+91 9876543210") to 10 digits.
 */
export function normalizeIndianMobile(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length > 10 && digits.startsWith("91")) {
    return digits.slice(2, 12);
  }
  return digits.slice(0, 10);
}

interface MobileInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  prefixClassName?: string;
}

export function MobileInput({
  id,
  value,
  onChange,
  placeholder = "10-digit mobile number",
  required = false,
  disabled = false,
  className,
  prefixClassName,
}: MobileInputProps) {
  return (
    <div className="flex w-full items-stretch">
      <span
        className={cn(
          "inline-flex shrink-0 items-center rounded-l-md border border-r-0 border-input bg-muted px-2.5 text-sm font-medium text-muted-foreground select-none",
          prefixClassName,
        )}
      >
        +91
      </span>
      <Input
        id={id}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        pattern="[0-9]{10}"
        maxLength={10}
        minLength={required ? 10 : undefined}
        title="Enter a valid 10-digit mobile number"
        placeholder={placeholder}
        className={cn("rounded-l-none", className)}
        value={normalizeIndianMobile(value)}
        onChange={(e) => onChange(normalizeIndianMobile(e.target.value))}
        required={required}
        disabled={disabled}
      />
    </div>
  );
}
