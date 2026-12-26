import { Accordion, AccordionItem } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { DescriptionList } from "@/components/ui/description-list";
import { Timeline, TimelineItem } from "@/components/ui/timeline";
import { Example, KitGrid, KitGroup } from "./kit";
import { SortableDemo } from "./sortable-demo";
import { SymbolDemo } from "./symbol-demo";
import { VisualDemo } from "./visual-demo";

const ENTRIES = [
  { title: "In progress", text: "The current step is marked." },
  { title: "Reviewed", text: "Finished steps stay quiet." },
  { title: "Started", text: "The first entry ends the line." },
];

const QUESTIONS = [
  [
    "Can I open two at once?",
    "Not in this group: opening one closes the other.",
  ],
  ["Does it work without JavaScript?", "Yes, it is the browser's own element."],
  ["Can the page search find closed text?", "In most browsers, yes."],
] as const;

export function ContentSection() {
  return (
    <>
      <KitGroup title="Putting things in order">
        <KitGrid>
          <SortableDemo />
        </KitGrid>
      </KitGroup>
      <KitGroup title="Picture choices">
        <KitGrid>
          <VisualDemo />
        </KitGrid>
      </KitGroup>
      <KitGroup title="Emoji and special characters">
        <KitGrid>
          <SymbolDemo />
        </KitGrid>
      </KitGroup>
      <KitGroup title="Showing content">
        <KitGrid>
          <Example title="Accordion" kind="native">
            <Accordion>
              {QUESTIONS.map(([title, text], index) => (
                <AccordionItem
                  key={title}
                  title={title}
                  name="kit-accordion"
                  defaultOpen={index === 0}
                >
                  {text}
                </AccordionItem>
              ))}
            </Accordion>
          </Example>
          <Example title="Timeline">
            <Timeline>
              {ENTRIES.map((entry, index) => (
                <TimelineItem
                  key={entry.title}
                  current={index === 0}
                  last={index === ENTRIES.length - 1}
                >
                  <p className="font-semibold">{entry.title}</p>
                  <p className="text-sm text-muted-foreground">{entry.text}</p>
                </TimelineItem>
              ))}
            </Timeline>
          </Example>
          <Example title="Description list" wide>
            <DescriptionList
              items={[
                { term: "Name", value: "Example project" },
                {
                  term: "Status",
                  value: <Badge variant="success">Live</Badge>,
                },
                { term: "Started", value: "3 March 2026" },
                {
                  term: "Notes",
                  value: "Long values wrap onto the next line.",
                },
              ]}
            />
          </Example>
        </KitGrid>
      </KitGroup>
    </>
  );
}
