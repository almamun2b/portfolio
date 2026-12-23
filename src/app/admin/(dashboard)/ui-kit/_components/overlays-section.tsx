import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { DialogDemos } from "./dialog-demos";
import { Example, KitGrid, KitGroup } from "./kit";
import { MenuDemos } from "./menu-demos";
import { ToastDemos } from "./toast-demos";

export function OverlaysSection() {
  return (
    <>
      <DialogDemos />
      <MenuDemos />
      <KitGroup
        title="Toasts"
        description="Short news about something that just happened. Hovering keeps them open."
      >
        <ToastDemos />
      </KitGroup>
      <KitGroup title="Alerts and breadcrumbs">
        <KitGrid>
          <Alert tone="info" title="Good to know">
            Changes appear on the site as soon as you save.
          </Alert>
          <Alert tone="success" title="Published">
            The post is live.
          </Alert>
          <Alert
            tone="warning"
            title="Almost out of space"
            action={
              <Button size="xs" variant="outline">
                See files
              </Button>
            }
          >
            Your files use 850 MB of 1 GB.
          </Alert>
          <Alert tone="danger" title="Not saved">
            The connection was lost. Your text is still here.
          </Alert>
          <Example title="Breadcrumb" wide>
            <Breadcrumb
              items={[
                { label: "Dashboard", href: "/admin" },
                { label: "UI kit", href: "/admin/ui-kit" },
                { label: "Overlays", href: "/admin/ui-kit/overlays" },
              ]}
            />
          </Example>
        </KitGrid>
      </KitGroup>
    </>
  );
}
