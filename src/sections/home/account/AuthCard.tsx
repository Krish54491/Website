// centered card shared by the login and register pages, laid out like hack the box's sign in
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { NAV_BRAND } from "../../config/navConfig";
import ActionButton from "../../../components/ui/ActionButton";

export default function AuthCard({
  title,
  passkeyLabel,
  onPasskey,
  loading,
  footer,
  children,
}: {
  title: string;
  passkeyLabel: string;
  onPasskey: () => void;
  loading: boolean;
  footer: { text: string; label: string; to: string; state: object };
  children: ReactNode; // the form
}) {
  return (
    <div className="section-page mx-auto w-full max-w-md px-4 pt-8 sm:pt-14">
      <div className="mb-5 flex items-center gap-3 sm:mb-6">
        <img
          src="/Krish544 Icon.webp"
          alt=""
          className="size-10 rounded-full object-cover"
        />
        <p className="font-(family-name:--section-heading) text-xl font-semibold">
          {NAV_BRAND.label}
        </p>
      </div>
      <div className="rounded-xl border border-border bg-card p-5 text-card-foreground shadow-lg sm:p-9">
        <h1 className="mb-6 text-xl font-bold sm:text-2xl">{title}</h1>
        {children}
        <div className="my-6 flex items-center gap-4">
          <div className="flex-1 border-t border-border" />
          <span className="text-sm text-muted-foreground">or</span>
          <div className="flex-1 border-t border-border" />
        </div>
        <ActionButton
          variant="outline"
          onClick={onPasskey}
          disabled={loading}
          className="w-full"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="size-5 shrink-0"
          >
            <circle cx="7.5" cy="15.5" r="4.5" />
            <path d="M10.7 12.3 20 3M16 7l3 3M13.5 9.5l2 2" />
          </svg>
          {passkeyLabel}
        </ActionButton>
        <p className="mt-6 text-sm text-muted-foreground">
          {footer.text}{" "}
          <Link
            to={footer.to}
            state={footer.state}
            className="group font-semibold whitespace-nowrap text-foreground underline decoration-primary decoration-2 underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            {footer.label}{" "}
            <span className="inline-block transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none">
              &rarr;
            </span>
          </Link>
        </p>
      </div>
    </div>
  );
}
