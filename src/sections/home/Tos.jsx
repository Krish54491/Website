// the text is in config/tosConfig.ts, public/tos.html is the static copy of it
import TosContent from "./account/TosContent.tsx";

export default function Tos() {
  return (
    <article className="section-page mx-auto w-full max-w-3xl px-4 pt-8 sm:px-6 sm:pt-12">
      <h1 className="mb-4 text-3xl font-bold sm:text-4xl">Terms of Service</h1>
      <TosContent />
    </article>
  );
}
