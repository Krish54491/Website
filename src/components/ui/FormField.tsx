// labelled text input, password ones get a show/hide button
import { useId, useState, type ComponentProps } from "react";

export default function FormField({
  label,
  hint,
  type = "text",
  ...inputProps
}: {
  label: string;
  hint?: string;
} & Omit<ComponentProps<"input">, "id" | "className">) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium">
        {label}
        {hint && (
          <span className="font-normal text-muted-foreground"> ({hint})</span>
        )}
      </label>
      <div className="relative">
        <input
          {...inputProps}
          id={id}
          type={isPassword && visible ? "text" : type}
          className={`h-11 w-full rounded-md border border-border bg-muted px-3 text-foreground transition-colors duration-200 hover:border-muted-foreground focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none ${isPassword ? "pr-16" : ""}`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
            className="absolute inset-y-0 right-0 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors duration-200 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            {visible ? "Hide" : "Show"}
          </button>
        )}
      </div>
    </div>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-md border border-destructive bg-destructive/10 px-3 py-2 text-sm"
    >
      {message}
    </p>
  );
}
