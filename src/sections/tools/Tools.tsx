import ToolsTransition from "../../components/transitions/ToolsTransition";
import {
  ReplayButton,
  useIntro,
} from "../../components/transitions/SectionIntro";
import SectionHeading from "../../components/ui/SectionHeading";
import ItemGrid from "../../components/ui/ItemGrid";
import placeholderImage from "../../assets/tools/thumbnails/Placeholder Image.webp";
import { tools } from "../config/toolsConfig";

export default function Tools() {
  const intro = useIntro("tools");
  return (
    <ToolsTransition intro={intro}>
      <main className="section-page mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {/* the left padding is as wide as the button + gap so the title stays centered */}
        <div className="mb-6 flex items-center justify-center gap-3 pl-14 sm:mb-8">
          <SectionHeading
            as="h1"
            title="Tools"
            align="center"
            className="mb-0! sm:mb-0!"
          />
          <ReplayButton onReplay={intro.replay} />
        </div>
        <ItemGrid
          items={tools}
          emptyMessage="No Tools"
          fallbackImage={placeholderImage}
        />
      </main>
    </ToolsTransition>
  );
}
