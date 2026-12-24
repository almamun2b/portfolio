import { Clock, FolderKanban, Inbox, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard } from "@/components/ui/stat-card";
import { Tabs, TabsList, TabsPanel, TabsTrigger } from "@/components/ui/tabs";
import type { SearchParamsInput } from "@/lib/url-state";
import { DemoTable } from "./demo-table";
import { Example, KitGrid, KitGroup } from "./kit";
import { PaginationDemos } from "./pagination-demos";

const TABS = [
  { value: "overview", label: "Overview", text: "What this is about." },
  { value: "activity", label: "Activity", text: "What happened lately." },
  { value: "settings", label: "Settings", text: "How it behaves." },
];

function TabsDemo({
  variant,
  orientation,
  size,
}: {
  variant: "pill" | "underline";
  orientation?: "horizontal" | "vertical";
  size?: "sm" | "md";
}) {
  return (
    <Tabs
      defaultValue="overview"
      variant={variant}
      orientation={orientation}
      size={size}
    >
      <TabsList label={`Example tabs, ${variant} ${orientation ?? size ?? ""}`}>
        {TABS.map((tab) => (
          <TabsTrigger key={tab.value} value={tab.value}>
            {tab.label}
          </TabsTrigger>
        ))}
        <TabsTrigger value="off" disabled>
          Disabled
        </TabsTrigger>
      </TabsList>
      {TABS.map((tab) => (
        <TabsPanel
          key={tab.value}
          value={tab.value}
          className="pt-4 text-sm text-muted-foreground"
        >
          {tab.text}
        </TabsPanel>
      ))}
    </Tabs>
  );
}

export function DataSection({
  searchParams,
}: {
  searchParams: SearchParamsInput;
}) {
  return (
    <>
      <KitGroup
        title="Table"
        description="Search, filters, sorting and pages live in the address, so a view can be shared. Shift and click selects a range of rows."
      >
        <DemoTable searchParams={searchParams} />
      </KitGroup>
      <KitGroup
        title="Pagination"
        description="One component, PageNav, in three layouts. Every control is a link."
      >
        <PaginationDemos searchParams={searchParams} />
      </KitGroup>
      <KitGroup title="Tabs">
        <KitGrid>
          <Example title="Pills" defaults="variant pill, size md">
            <TabsDemo variant="pill" />
          </Example>
          <Example title="Underlined">
            <TabsDemo variant="underline" />
          </Example>
          <Example title="Small">
            <TabsDemo variant="pill" size="sm" />
          </Example>
          <Example title="Vertical">
            <TabsDemo variant="underline" orientation="vertical" />
          </Example>
        </KitGrid>
      </KitGroup>
      <KitGroup title="Numbers" description="Example figures.">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Projects" value={12} icon={FolderKanban} />
          <StatCard
            label="Editors"
            value={3}
            icon={Users}
            hint="One of them is you"
          />
          <StatCard label="Hours" value="1,240" icon={Clock} />
        </div>
      </KitGroup>
      <KitGroup title="Nothing to show">
        <Card>
          <EmptyState
            icon={Inbox}
            title="No messages yet"
            description="Messages from the contact form appear here."
            action={<Button variant="outline">Refresh</Button>}
          />
        </Card>
      </KitGroup>
    </>
  );
}
