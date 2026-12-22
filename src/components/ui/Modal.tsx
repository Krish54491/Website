// basic popup with a title and close button, the content scrolls if it's taller than the screen
import { useEffect, type ReactNode } from "react";
import ReactModal from "react-modal";

const widths = {
  sm: "w-[min(92vw,26rem)]",
  lg: "w-[min(94vw,48rem)]",
};

export default function Modal({
  isOpen,
  onClose,
  title,
  size = "sm",
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  size?: keyof typeof widths;
  children: ReactNode;
}) {
  // html is the scroll container, lock it while the modal is open.
  // the padding fills in for the scrollbar so the page behind doesn't shift sideways
  useEffect(() => {
    if (!isOpen) return;
    const root = document.documentElement;
    const previous = {
      overflow: root.style.overflow,
      paddingRight: root.style.paddingRight,
    };
    const scrollbar = window.innerWidth - root.clientWidth;
    root.style.overflow = "hidden";
    if (scrollbar > 0) root.style.paddingRight = `${scrollbar}px`;
    return () => {
      root.style.overflow = previous.overflow;
      root.style.paddingRight = previous.paddingRight;
    };
  }, [isOpen]);

  return (
    <ReactModal
      isOpen={isOpen}
      onRequestClose={onClose}
      appElement={document.getElementById("root") ?? undefined}
      contentLabel={title}
      overlayClassName="fixed inset-0 z-70 flex items-center justify-center bg-black/65 p-3 sm:p-6"
      className={`section-page flex max-h-[88dvh] flex-col rounded-2xl border border-border bg-card text-card-foreground shadow-2xl outline-none ${widths[size]}`}
    >
      <div className="flex items-center justify-between gap-4 border-b border-border py-3 pr-3 pl-5 sm:pl-6">
        <h2 className="text-lg font-bold sm:text-xl">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex size-10 shrink-0 items-center justify-center rounded-full text-xl text-muted-foreground transition-colors duration-200 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          ✕
        </button>
      </div>
      <div className="overflow-y-auto p-5 sm:p-6">{children}</div>
    </ReactModal>
  );
}
