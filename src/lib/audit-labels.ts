const LABELS: Record<string, string> = {
  "auth.signin": "Signed in",
  "auth.signin.failed": "Failed sign-in attempt",
  "auth.signin.blocked": "Sign-in blocked (too many attempts)",
  "auth.signout": "Signed out",
  "auth.password.change": "Changed their password",
  "auth.password.change_failed": "Failed password change",
  "user.create": "Created a user",
  "user.update": "Updated a user",
  "user.disable": "Disabled a user",
  "user.enable": "Enabled a user",
  "user.delete": "Deleted a user",
  "user.password.reset": "Set a user's password",
  "user.image.change": "Changed their profile picture",
  // No longer written; older entries still have it.
  "user.private_image.change": "Changed their private test image",
  // No longer written since projects and posts have categories of their own.
  "category.create": "Created a category",
  "category.update": "Updated a category",
  "category.delete": "Deleted a category",
  "projectCategory.create": "Created a project category",
  "projectCategory.update": "Updated a project category",
  "projectCategory.delete": "Deleted a project category",
  "projectCategory.reorder": "Reordered the project categories",
  "blogCategory.create": "Created a blog category",
  "blogCategory.update": "Updated a blog category",
  "blogCategory.delete": "Deleted a blog category",
  "blogCategory.reorder": "Reordered the blog categories",
  "project.create": "Created a project",
  "project.update": "Updated a project",
  "project.delete": "Deleted a project",
  "post.create": "Created a blog post",
  "post.update": "Updated a blog post",
  "post.delete": "Deleted a blog post",
  "post.feature": "Changed the featured blog post",
  "media.create": "Uploaded a file",
  "media.update": "Updated a file's details",
  "media.replace": "Replaced a file",
  "media.sync": "Copied files to another storage",
  "media.delete": "Deleted a file",
  "message.update": "Changed a message's status",
  "message.delete": "Deleted a message",
  "assistant.sync": "Updated the assistant's knowledge",
  "assistant.key.save": "Saved an API key for the assistant",
  "assistant.key.delete": "Deleted an API key of the assistant",
  "assistant.model.add": "Added models to choose from for the assistant",
  "assistant.model.remove": "Removed a model of the assistant from the list",
  "assistant.models.update": "Changed the assistant's models",
  "assistant.conversation.delete": "Deleted a conversation with the assistant",
  "settings.update": "Updated site settings",
  "session.revoke": "Revoked a session",
  "session.revoke_all": "Revoked all sessions",
};

export function auditLabel(action: string): string {
  return LABELS[action] ?? action;
}

/** Failures and destructive actions get the danger badge. */
export function auditTone(action: string): "danger" | "success" | "default" {
  if (/failed|blocked|delete|disable/.test(action)) return "danger";
  if (/^auth\.signin$|create|enable/.test(action)) return "success";
  return "default";
}

export const AUDIT_AREAS = [
  { value: "auth", label: "Sign-in & passwords" },
  { value: "user", label: "Users" },
  { value: "session", label: "Sessions" },
  { value: "project", label: "Projects" },
  { value: "post", label: "Blog posts" },
  { value: "category", label: "Categories" },
  { value: "media", label: "Media" },
  { value: "message", label: "Messages" },
  { value: "assistant", label: "Assistant" },
  { value: "settings", label: "Settings" },
] as const;
