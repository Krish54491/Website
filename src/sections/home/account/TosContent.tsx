// the terms text without a page around it, so the /tos page and the register modal can both show it
import { TOS_DATES, TOS_INTRO, TOS_SECTIONS } from "../../config/tosConfig";

const LINK_PATTERN = /(https:\/\/[^\s,]+|[\w.]+@[\w.]+\.\w+)/;

// split keeps the matched links because the pattern has a capture group
function LinkedText({ text }: { text: string }) {
  return text.split(LINK_PATTERN).map((part, index) =>
    LINK_PATTERN.test(part) ? (
      <a
        key={index}
        href={part.startsWith("https") ? part : `mailto:${part}`}
        className="wrap-break-word text-foreground underline underline-offset-2"
      >
        {part}
      </a>
    ) : (
      part
    ),
  );
}

export default function TosContent() {
  return (
    <div className="space-y-6 text-sm leading-relaxed text-muted-foreground sm:text-base">
      <p className="text-sm">
        Effective date: {TOS_DATES.effective}
        <br />
        Last updated: {TOS_DATES.updated}
      </p>
      <p>
        <LinkedText text={TOS_INTRO} />
      </p>
      {TOS_SECTIONS.map((section) => (
        <section key={section.title} className="space-y-3">
          <h3 className="text-lg font-semibold text-foreground">
            {section.title}
          </h3>
          {section.body.map((block, index) =>
            Array.isArray(block) ? (
              <ul key={index} className="list-disc space-y-2 pl-6">
                {block.map((item) => (
                  <li key={item}>
                    <LinkedText text={item} />
                  </li>
                ))}
              </ul>
            ) : (
              <p key={index}>
                <LinkedText text={block} />
              </p>
            ),
          )}
        </section>
      ))}
    </div>
  );
}
