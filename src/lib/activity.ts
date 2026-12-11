const ACTION_LABELS: Record<string, string> = {
  "contact.created": "Contact added",
  "contact.updated": "Contact updated",
  "contact.deleted": "Contact deleted",
  "contact.favorite": "Favorite changed",
  "contact.image_updated": "Contact photo updated",
  "contact.image_removed": "Contact photo removed",
  "group.created": "Group created",
  "group.updated": "Group updated",
  "group.deleted": "Group deleted",
  "company.created": "Company created",
  "company.updated": "Company updated",
  "company.deleted": "Company deleted",
  "note.created": "Note added",
  "note.updated": "Note updated",
  "note.deleted": "Note deleted",
  "settings.profile_updated": "Profile updated",
  "settings.preferences_updated": "Preferences updated",
  "settings.password_updated": "Password updated",
  "settings.session_revoked": "Session revoked",
  "member.registered": "Account registered",
  "member.credential_setup": "Account credentials configured",
};

const ADMIN_ACTION_LABELS: Record<string, string> = {
  "admin.member": "Member workspace viewed",
  "admin.member_notes": "Private member notes viewed",
  "admin.member_subscription": "Member subscription viewed",
  "admin.subscription_overview": "Subscription overview viewed",
  "contacts.admin_list_viewed": "Contact list viewed",
  "groups.admin_list_viewed": "Group list viewed",
  "companies.admin_list_viewed": "Company list viewed",
  "sharing.admin_list_viewed": "Sharing list viewed",
  "members.admin_list_viewed": "Member list viewed",
  "private_note.viewed": "Private note viewed",
  "member.subscription_reset_to_free": "Subscription reset to Free",
  "member.credential_setup_issued": "One-time credential setup link issued",
  "member.deleted": "Member deleted",
};
const RESOURCE_LABELS: Record<string, string> = {
  contact: "Contact",
  contact_bulk: "Contacts",
  group: "Group",
  company: "Company",
  contact_note: "Note",
  share: "Share",
  user: "Account",
};

export function activityActionLabel(action: string) {
  return ACTION_LABELS[action] ?? action.replaceAll(".", " ").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function activityResourceLabel(resourceType: string) {
  return RESOURCE_LABELS[resourceType] ?? resourceType.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function adminActionLabel(action: string) {
  return ADMIN_ACTION_LABELS[action] ?? action.replace(/^admin\./, "").replaceAll(".", " ").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
