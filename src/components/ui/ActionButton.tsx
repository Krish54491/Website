// plain <button> for actions(forms, modals, settings), Buttons.tsx has the fancy link ones
import type { ComponentProps } from "react";

const variants = {
  primary:
    "bg-primary text-primary-foreground hover:bg-accent hover:text-accent-foreground",
  outline:
    "border border-muted-foreground hover:border-foreground hover:bg-muted",
  danger: "bg-destructive text-white hover:brightness-90",
};

export default function ActionButton({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: { variant?: keyof typeof variants } & ComponentProps<"button">) {
  return (
    <button
      {...props}
      type={type}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 py-2 font-semibold transition duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
    />
  );
}
