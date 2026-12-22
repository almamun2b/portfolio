import { ArrowRight, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Tooltip } from "@/components/ui/tooltip";
import { Example, KitGrid, KitGroup } from "./kit";
import { CONTROL_SIZES } from "./sections";

const VARIANTS = [
  "primary",
  "secondary",
  "outline",
  "soft",
  "ghost",
  "danger",
  "link",
] as const;

export function ButtonExamples() {
  return (
    <KitGroup
      title="Buttons"
      description="One primary button per view; secondary is a strong second choice, outline a quiet one. Danger is for actions that remove something."
    >
      <Example
        title="Every variant in every size"
        defaults="variant primary, size md"
      >
        {VARIANTS.map((variant) => (
          <div key={variant} className="flex flex-wrap items-center gap-3">
            <span className="w-18 text-xs text-muted-foreground">
              {variant}
            </span>
            {CONTROL_SIZES.map((size) => (
              <Button key={size} variant={variant} size={size}>
                {size.toUpperCase()} button
              </Button>
            ))}
          </div>
        ))}
      </Example>
      <KitGrid>
        <Example title="With icons" row>
          <Button>
            <Plus aria-hidden="true" /> New project
          </Button>
          <Button variant="outline">
            Continue <ArrowRight aria-hidden="true" />
          </Button>
          <ButtonLink href="/admin/ui-kit" variant="soft">
            A link that looks like one
          </ButtonLink>
        </Example>
        <Example title="States" row>
          <Button loading>Saving</Button>
          <Button variant="outline" loading>
            Loading
          </Button>
          <Button disabled>Disabled</Button>
          <Button variant="danger" disabled>
            Disabled
          </Button>
        </Example>
        <Example
          title="Icon buttons"
          note="The label is required; it is what screen readers say."
          defaults="variant ghost, size icon"
          row
        >
          <IconButton
            size="icon-xs"
            label="Edit, extra small"
            variant="outline"
          >
            <Pencil aria-hidden="true" />
          </IconButton>
          <IconButton size="icon-sm" label="Edit, small" variant="outline">
            <Pencil aria-hidden="true" />
          </IconButton>
          <IconButton label="Edit" variant="outline">
            <Pencil aria-hidden="true" />
          </IconButton>
          <IconButton label="Edit, secondary" variant="secondary">
            <Pencil aria-hidden="true" />
          </IconButton>
          <IconButton label="Favourite" variant="soft">
            <Star aria-hidden="true" />
          </IconButton>
          <IconButton label="Delete" variant="danger">
            <Trash2 aria-hidden="true" />
          </IconButton>
          <IconButton label="Working" variant="primary" loading>
            <Star aria-hidden="true" />
          </IconButton>
        </Example>
        <Example title="Tooltips" note="On hover and on keyboard focus." row>
          {(["top", "right", "bottom", "left"] as const).map((side) => (
            <Tooltip
              key={side}
              id={`kit-tip-${side}`}
              side={side}
              content={`Opens on the ${side}`}
            >
              <Button size="sm" variant="outline">
                {side}
              </Button>
            </Tooltip>
          ))}
        </Example>
      </KitGrid>
    </KitGroup>
  );
}
