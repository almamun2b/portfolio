import {
  getAssistantEnabled,
  getProfile,
} from "@/server/modules/content/profile.service";
import { ChatbotLauncher } from "./chatbot/chatbot-launcher";
import { FloatingDock } from "./floating-dock";
import { WhatsAppButton } from "./whatsapp-button";

/** Bottom-right stack: assistant above, WhatsApp below. Sits under dialogs. */
export async function FloatingActions() {
  const [profile, assistantEnabled] = await Promise.all([
    getProfile(),
    getAssistantEnabled(),
  ]);
  const whatsappHref = `https://wa.me/${profile.whatsapp}`;
  return (
    <FloatingDock>
      {assistantEnabled ? (
        <ChatbotLauncher contact={{ email: profile.email, whatsappHref }} />
      ) : null}
      <WhatsAppButton number={profile.whatsapp} />
    </FloatingDock>
  );
}
