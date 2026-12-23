import { Star } from "lucide-react";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { Badge, StatusPill } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Kbd, Separator } from "@/components/ui/misc";
import { ButtonExamples } from "./button-examples";
import { Example, KitGrid, KitGroup } from "./kit";

const BADGES = [
  "default",
  "secondary",
  "outline",
  "success",
  "warning",
  "danger",
  "solid",
] as const;
const AVATARS = ["xs", "sm", "md", "lg", "xl"] as const;
const PEOPLE = [
  "Ada Byron",
  "Grace Hill",
  "Alan Reed",
  "Linus Park",
  "Edsger Vos",
  "Barbara Lind",
].map((name) => ({
  name,
  email: `${name.split(" ")[0]?.toLowerCase() ?? ""}@example.com`,
}));

function BadgeExamples() {
  return (
    <KitGroup title="Badges and status">
      <KitGrid>
        <Example
          title="Badges"
          note="Small and medium."
          defaults="variant default, size sm"
        >
          {(["sm", "md"] as const).map((size) => (
            <div key={size} className="flex flex-wrap gap-2">
              {BADGES.map((variant) => (
                <Badge key={variant} variant={variant} size={size}>
                  {variant}
                </Badge>
              ))}
            </div>
          ))}
        </Example>
        <Example title="Badges with a dot or an icon" row>
          <Badge variant="success" dot>
            Published
          </Badge>
          <Badge variant="warning" dot>
            Needs review
          </Badge>
          <Badge variant="outline" dot>
            Draft
          </Badge>
          <Badge variant="secondary">
            <Star aria-hidden="true" /> Featured
          </Badge>
        </Example>
        <Example title="Status pills" row>
          <StatusPill tone="success">Available for work</StatusPill>
          <StatusPill>In progress</StatusPill>
          <StatusPill tone="warning">Slow responses</StatusPill>
          <StatusPill tone="danger">Offline</StatusPill>
        </Example>
        <Example title="Keys and lines">
          <p className="flex items-center gap-2 text-sm">
            <Kbd>Ctrl</Kbd> <Kbd>K</Kbd> opens search
          </p>
          <Separator />
        </Example>
      </KitGrid>
    </KitGroup>
  );
}

export function ButtonsSection() {
  return (
    <>
      <ButtonExamples />
      <BadgeExamples />
      <KitGroup title="Avatars">
        <KitGrid>
          <Example title="Sizes" defaults="size md" row>
            {AVATARS.map((size) => (
              <Avatar
                key={size}
                size={size}
                name="Ada Byron"
                email="ada@example.com"
              />
            ))}
          </Example>
          <Example title="With a picture, and in a group" row>
            <Avatar
              size="lg"
              name="Site icon"
              email="icon@example.com"
              src="/icon.svg"
            />
            <AvatarGroup label="Six editors" people={PEOPLE} />
            <AvatarGroup
              label="Six editors, small"
              people={PEOPLE}
              max={3}
              size="sm"
            />
          </Example>
        </KitGrid>
      </KitGroup>
      <KitGroup title="Cards">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {(["glass", "solid", "outline"] as const).map((variant) => (
            <Card key={variant} variant={variant}>
              <CardHeader>
                <CardTitle className="capitalize">{variant}</CardTitle>
                <CardDescription>A calm surface for content.</CardDescription>
              </CardHeader>
            </Card>
          ))}
          <Card interactive>
            <CardHeader>
              <CardTitle>Interactive</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Lifts on hover. For cards that are links.
            </CardContent>
          </Card>
        </div>
      </KitGroup>
    </>
  );
}
