# Phase 2: relationship workspace and data tools

This release extends Contact Book without changing authentication, the PostgreSQL ownership model, the S3-compatible storage contract, or the Free/Plus/Pro plan catalog.

## Relationship timeline

- Each contact has a timeline of calls, meetings, emails, notes, and follow-ups.
- Entries support a title, details, an occurred-at timestamp, and `private`/`shared` visibility.
- Contact owners see shared entries plus their own private entries. Shared viewers and editors only see shared entries.
- Owners and shared editors can add entries. A creator or the contact owner can delete an entry.

## Follow-up reminders

- Reminders belong to the member who created them and to one contact.
- A reminder has a title, optional description, due timestamp, timezone, and `pending`, `completed`, or `cancelled` status.
- The dashboard and reminders API create in-app notifications for due reminders. There is no email, push, or background worker; notifications appear when the member opens the app.
- Reminders do not consume a plan quota.

## Duplicate review, merge, and undo

- Candidates are based on normalized exact email, normalized exact phone, exact/similar name, company, and birthday signals. A similar name alone is never suggested.
- Members can dismiss a pair (`duplicate_ignores`), merge two contacts, or undo a merge for seven days.
- Merging combines emails, phones, addresses, social links, labels, groups, notes, timeline entries, reminders, custom-field values, and shares. Scalar fields can be chosen from either contact.
- A JSON snapshot of both original contacts is stored in `contact_merge_events`. Undo restores both snapshots and therefore replaces any edits made to the surviving contact after the merge.
- Merge and undo are owner-only. Merging reduces contact usage; no quota bypass is possible.

## Custom fields

- Members define fields in Settings → Custom fields with a stable key, label, type, options, required flag, and display order.
- Supported types: text, number, date, dropdown, checkbox, and URL.
- Values are validated server-side against the owning member's definitions and required fields.
- CSV export adds one column per custom field. CSV import maps a column automatically when its header matches the field label or key. Full backup and restore include definitions and values.
- Custom-field definitions do not consume a plan quota.

## Saved views and advanced search

- Search covers names, phones, emails, companies, labels, groups, notes, and custom-field values.
- Filters include group, company, favorite, label, birthday month, missing email/phone/company/any detail, pending follow-up, and recent-update window.
- Members can save the current filter set as a named saved view and rename or delete it.

## Sharing expiry

- Contact and group shares and pending invitations accept an optional expiry timestamp.
- Expired shares are excluded from access checks, sharing lists, active-sharing usage, and pending-invitation usage.
- Accepting an invitation carries its expiry into the resulting share.
- Existing rows remain in the database for audit/history but no longer grant access.

## Birthdays without a year

- Contacts store `birthday_has_year`. A month-day value is normalized to `2000-MM-DD` internally so existing date calculations keep working.
- The UI hides the year when it is unknown. CSV export writes `MM-DD`; vCard export writes `BDAY:--MMDD`.

## Import history and backup

- Successful import events store the source filename, imported count, invalid count, and duplicate count.
- Members can download a full JSON backup containing contacts, groups, companies, labels, custom-field definitions/values, and notes (including private notes for the owner).
- Restore runs a dry-run preview first, detects duplicates against the member's existing contacts only, checks contact/group/company quotas inside the transaction, creates missing groups/companies/custom fields, and reports skipped duplicates.
- Backup download requires export access. Restore is owner-scoped and never writes to another member's data.

## Admin monitoring

- The admin overview includes members near/at limits, active sharing, pending invitations, stored images, imported contacts this month, CSV/vCard batch counts, exports, and backups.
- Admin resource editing continues to use privileged server services and preserves the target member's ownership.
- No new paid plan or payment record is created by any Phase 2 feature.

## Database migration

Migration `0005_typical_warlock.sql` adds:

- `contact_timeline_entries`
- `contact_reminders`
- `saved_contact_views`
- `custom_field_definitions`
- `contact_custom_field_values`
- `duplicate_ignores`
- `contact_merge_events`
- `contact_import_events.file_name`, `status`, `invalid_count`, `skipped_count`
- `contacts.birthday_has_year`
- `contact_shares.expires_at`, `group_shares.expires_at`, `share_invitations.expires_at`
- the `reminder_status` and `custom_field_type` enums and the `reminder` notification type

## Verification

- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run test:e2e`
- `npm run build` (set a secure `NEXT_PUBLIC_APP_URL` for production builds)
