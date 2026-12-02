import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  timestamp,
  date,
  jsonb,
  boolean,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const seniorityEnum = pgEnum("seniority", [
  "peer",
  "mid",
  "senior",
  "c_suite",
]);

export const relationshipEnum = pgEnum("relationship", [
  "warm_1st",
  "warm_2nd",
  "cold",
]);

// Which ring of the network a contact sits in: people we already know,
// realistic targets, and aspirational world-class names.
export const circleEnum = pgEnum("contact_circle", [
  "inner",
  "reach",
  "moonshot",
]);

export const stageEnum = pgEnum("stage", [
  "identified",
  "researched",
  "reached_out",
  "replying",
  "booked",
  "recorded",
  "published",
  "long_term",
  "dormant",
]);

export const priorityEnum = pgEnum("priority", ["p1", "p2", "p3"]);

export const ownerEnum = pgEnum("owner", ["arif", "kerem", "both"]);

export const channelEnum = pgEnum("channel", [
  "linkedin_dm",
  "email",
  "whatsapp",
  "intro_ask",
  "in_person",
  "call",
  "other",
]);

export const submissionKindEnum = pgEnum("submission_kind", [
  "apply",
  "guest",
  "contact",
  "speaker",
  "partner",
]);

export const aiRunKindEnum = pgEnum("ai_run_kind", [
  "enrich_contact",
  "draft_outreach",
  "summarize_transcript",
  "clip_suggestions",
  "find_contact_info",
  "discover_prospects",
  "enrich_prospect",
  "summarize_outreach",
  "parse_attendees",
]);

export const eventStatusEnum = pgEnum("event_status", [
  "draft",
  "published",
  "archived",
]);

export const eventTargetStatusEnum = pgEnum("event_target_status", [
  "to_invite",
  "invited",
  "registered",
  "attended",
  "no_show",
]);

// Where an imported Luma guest sits: registered but not yet arrived, showed up,
// or a no-show. Derived from the CSV's approval + check-in columns on import.
export const attendeeStatusEnum = pgEnum("attendee_status", [
  "registered",
  "attended",
  "no_show",
]);

// Our follow-up posture on an attendee. Distinct from attendee_status (which is
// what Luma recorded): this is what WE still owe them.
export const attendeeFollowUpEnum = pgEnum("attendee_follow_up", [
  "to_contact",
  "contacted",
  "promoted",
  "skip",
]);

export const speakerStatusEnum = pgEnum("speaker_status", [
  "idea",
  "invited",
  "confirmed",
  "declined",
]);

export const eventTaskSectionEnum = pgEnum("event_task_section", [
  "prep",
  "logistics",
  "followup",
]);

export const costCategoryEnum = pgEnum("cost_category", [
  "venue",
  "catering",
  "speaker",
  "marketing",
  "other",
]);

export const captureStatusEnum = pgEnum("capture_status", [
  "pending",
  "promoted",
  "dismissed",
]);

// Research (targeted people-databases). A prospect's role describes the person
// (multi-value, global); tier + lifecycle status are per-map judgments that
// live on segment_members. signal_confidence is the shared high/medium/low
// scale used for enrichment findings (mirrors the enum inline in enrich.ts).
export const prospectRoleEnum = pgEnum("prospect_role", [
  "founder",
  "operator",
  "investor",
  "ecosystem",
  "organizer",
]);

export const prospectTierEnum = pgEnum("prospect_tier", ["a", "b", "c"]);

export const prospectStatusEnum = pgEnum("prospect_status", [
  "discovered",
  "enriched",
  "qualified",
  "promoted",
  "dismissed",
]);

export const signalConfidenceEnum = pgEnum("signal_confidence", [
  "high",
  "medium",
  "low",
]);

// Where a logged outreach conversation came from. linkedin = DMs captured
// passively by the Scout extension; gmail = synced via the official Gmail API;
// manual = pasted in (calls, WhatsApp, in-person notes).
export const outreachSourceEnum = pgEnum("outreach_source", [
  "linkedin",
  "gmail",
  "manual",
]);

// Net direction of a summarized conversation delta.
export const outreachDirectionEnum = pgEnum("outreach_direction", [
  "outbound",
  "inbound",
  "mixed",
]);

// Review gate for logged conversations. Captured DM logs and pasted chats land
// `pending` and only reach a contact's timeline once accepted in the review
// queue. Existing rows default `accepted` so nothing already logged disappears.
export const outreachReviewStatusEnum = pgEnum("outreach_review_status", [
  "pending",
  "accepted",
  "dismissed",
]);

// Lifecycle of a central work-queue task (see the `tasks` table).
export const taskStatusEnum = pgEnum("task_status", ["open", "done"]);

export const contacts = pgTable(
  "contacts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    role: text("role"),
    company: text("company"),
    city: text("city"),
    linkedinUrl: text("linkedin_url"),
    email: text("email"),
    phone: text("phone"),
    seniority: seniorityEnum("seniority"),
    expertise: text("expertise").array().default([]).notNull(),
    relationship: relationshipEnum("relationship"),
    circle: circleEnum("circle").default("reach").notNull(),
    source: text("source"),
    introducedById: uuid("introduced_by_id"),
    stage: stageEnum("stage").default("identified").notNull(),
    fitScore: integer("fit_score"),
    priority: priorityEnum("priority").default("p2"),
    owner: ownerEnum("owner"),
    nextAction: text("next_action"),
    nextActionDue: date("next_action_due"),
    lastTouchAt: timestamp("last_touch_at", { withTimezone: true }),
    notes: text("notes"),
    tags: text("tags").array().default([]).notNull(),
    // Parked contacts exist in the CRM but are held OFF the active Pipeline
    // kanban until the team actually engages. Set when a research prospect is
    // added to Contacts; cleared on the first engagement (stage move, logged
    // touch, next action set, or an explicit "Add to pipeline").
    parked: boolean("parked").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("contacts_stage_idx").on(t.stage),
    index("contacts_owner_idx").on(t.owner),
    index("contacts_priority_idx").on(t.priority),
    // Structural dedupe: a person is stored once. email + linkedin_url are
    // canonicalised on every write (see src/lib/contacts-dedup.ts). Postgres
    // treats NULLs as distinct, so contacts lacking a key still coexist.
    uniqueIndex("contacts_email_idx").on(t.email),
    uniqueIndex("contacts_linkedin_url_idx").on(t.linkedinUrl),
  ],
);

export const contactsRelations = relations(contacts, ({ one, many }) => ({
  introducedBy: one(contacts, {
    fields: [contacts.introducedById],
    references: [contacts.id],
    relationName: "introductions",
  }),
  introductions: many(contacts, { relationName: "introductions" }),
  touchLog: many(touchLog),
  outreachLog: many(outreachLog),
  identities: many(contactIdentities),
  outreachTimeline: many(outreachTimeline),
}));

export const touchLog = pgTable("touch_log", {
  id: uuid("id").defaultRandom().primaryKey(),
  contactId: uuid("contact_id")
    .notNull()
    .references(() => contacts.id, { onDelete: "cascade" }),
  channel: channelEnum("channel").notNull(),
  summary: text("summary").notNull(),
  owner: ownerEnum("owner"),
  happenedAt: timestamp("happened_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const touchLogRelations = relations(touchLog, ({ one }) => ({
  contact: one(contacts, {
    fields: [touchLog.contactId],
    references: [contacts.id],
  }),
}));

export const outreachTemplates = pgTable("outreach_templates", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  channel: channelEnum("channel").notNull(),
  subject: text("subject"),
  body: text("body").notNull(),
  variables: text("variables").array().default([]).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const outreachLog = pgTable("outreach_log", {
  id: uuid("id").defaultRandom().primaryKey(),
  contactId: uuid("contact_id")
    .notNull()
    .references(() => contacts.id, { onDelete: "cascade" }),
  templateId: uuid("template_id").references(() => outreachTemplates.id),
  channel: channelEnum("channel").notNull(),
  subject: text("subject"),
  body: text("body").notNull(),
  sentAt: timestamp("sent_at", { withTimezone: true }).defaultNow().notNull(),
  repliedAt: timestamp("replied_at", { withTimezone: true }),
  owner: ownerEnum("owner"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const outreachLogRelations = relations(outreachLog, ({ one }) => ({
  contact: one(contacts, {
    fields: [outreachLog.contactId],
    references: [contacts.id],
  }),
  template: one(outreachTemplates, {
    fields: [outreachLog.templateId],
    references: [outreachTemplates.id],
  }),
}));

export const submissions = pgTable("submissions", {
  id: uuid("id").defaultRandom().primaryKey(),
  kind: submissionKindEnum("kind").notNull(),
  payload: jsonb("payload").notNull(),
  triagedAt: timestamp("triaged_at", { withTimezone: true }),
  contactId: uuid("contact_id").references(() => contacts.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const subscribers = pgTable(
  "subscribers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [uniqueIndex("subscribers_email_idx").on(t.email)],
);

// Subscribers of The Quadrant (thequadrant.fm). The Quadrant public site
// writes here directly; kept separate from StackSquare's own list so the
// two audiences never mix.
export const quadrantSubscribers = pgTable(
  "quadrant_subscribers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [uniqueIndex("quadrant_subscribers_email_idx").on(t.email)],
);

// Contact-form messages from thequadrant.fm. Separate from StackSquare's
// own submissions inbox; The Quadrant public site writes here directly.
export const quadrantMessages = pgTable("quadrant_messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  message: text("message").notNull(),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// LinkedIn profiles captured by the Stacksquare Scout extension while a
// founder browses with the capture switch on. One row per profile URL;
// re-capturing the same profile refreshes the snapshot. Rows enter the
// contacts table only when promoted from the admin Scout queue.
export const captures = pgTable(
  "captures",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    linkedinUrl: text("linkedin_url").notNull(),
    name: text("name").notNull(),
    role: text("role"),
    company: text("company"),
    city: text("city"),
    headline: text("headline"),
    relationship: relationshipEnum("relationship"),
    // Manually entered in the extension panel; LinkedIn rarely exposes these.
    email: text("email"),
    phone: text("phone"),
    seniority: seniorityEnum("seniority"),
    // Set during queue triage; carried into the contact on promote.
    circle: circleEnum("circle").default("reach").notNull(),
    // Raw parsed snapshot from the extension (positions, education, links).
    payload: jsonb("payload").notNull(),
    capturedBy: ownerEnum("captured_by").notNull(),
    status: captureStatusEnum("status").default("pending").notNull(),
    contactId: uuid("contact_id").references(() => contacts.id, {
      onDelete: "set null",
    }),
    capturedAt: timestamp("captured_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("captures_linkedin_url_idx").on(t.linkedinUrl),
    index("captures_status_idx").on(t.status),
  ],
);

// A targeted people-database ("Segment"), e.g. "Turkish founders in London".
// Internal entity name is `segment`; the admin section is labelled "Research".
// A market map / intelligence asset. Never rendered on the public site.
export const segments = pgTable(
  "segments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    // Stamped onto promoted contacts as source, e.g. "turkish-founders-london".
    slug: text("slug").notNull(),
    description: text("description"),
    // Free-text discovery brief handed to the web_search agent.
    brief: text("brief"),
    archived: boolean("archived").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [uniqueIndex("segments_slug_idx").on(t.slug)],
);

// Discovered / scraped people. One row per person, shared across segments via
// segment_members. A prospect enters `contacts` only on explicit promotion.
// Unlike `contacts`, prospects carry a UNIQUE linkedin_url so a person is
// stored (and enriched) once. Public professional data only, plus a business
// email when publicly published (see docs/adr/0002).
export const prospects = pgTable(
  "prospects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    title: text("title"),
    company: text("company"),
    city: text("city"),
    linkedinUrl: text("linkedin_url"),
    links: text("links").array().default([]).notNull(),
    email: text("email"),
    emailConfidence: signalConfidenceEnum("email_confidence"),
    // Describes the person (global), multi-value.
    roles: prospectRoleEnum("roles").array().default([]).notNull(),
    bio: text("bio"),
    // "seed" | "web_search" — how the person entered the map.
    discoveredVia: text("discovered_via"),
    sourceUrl: text("source_url"),
    // Area-agnostic qualifiers: how strongly the person matches the search's
    // target origin/heritage and target location (set per discovery run).
    originSignal: signalConfidenceEnum("origin_signal"),
    locationSignal: signalConfidenceEnum("location_signal"),
    // Objective global fact: set once web_search enrichment has run.
    enrichedAt: timestamp("enriched_at", { withTimezone: true }),
    // Promotion bridge (global): set once the person becomes a contact.
    contactId: uuid("contact_id").references(() => contacts.id, {
      onDelete: "set null",
    }),
    promotedAt: timestamp("promoted_at", { withTimezone: true }),
    // Provenance / lawful-basis / do-not-contact notes.
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    // Postgres treats NULLs as distinct, so URL-less prospects can coexist;
    // dedupe for those falls back to name + company in the server action.
    uniqueIndex("prospects_linkedin_url_idx").on(t.linkedinUrl),
    index("prospects_contact_idx").on(t.contactId),
  ],
);

// One discovery search over a segment. Every web search is a named, numbered
// run so results from different searches stay separable; its qualitative
// research notes and a signal breakdown are persisted for review after the run.
export const discoveryRuns = pgTable(
  "discovery_runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    segmentId: uuid("segment_id")
      .notNull()
      .references(() => segments.id, { onDelete: "cascade" }),
    // Per-segment sequence: "Search #1", "#2", ... (stable, human-facing).
    seq: integer("seq").notNull(),
    // Human label derived from the params, e.g. "Founders in London (Turkish)".
    label: text("label").notNull(),
    // The selectable criteria used: { location, origin, roles, keywords, count }.
    params: jsonb("params").notNull(),
    // Phase-1 free-form web-research text (the qualitative findings).
    notes: text("notes"),
    // { found, added, linked, dropped, webSearches, byLocation, byOrigin }.
    summary: jsonb("summary"),
    model: text("model"),
    // "ok" | "error".
    status: text("status").default("ok").notNull(),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("discovery_runs_segment_idx").on(t.segmentId)],
);

// Many-to-many membership. tier + lifecycle status are per-map judgments and
// live here (mirrors event_targets); the person's identity stays on prospects.
export const segmentMembers = pgTable(
  "segment_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    segmentId: uuid("segment_id")
      .notNull()
      .references(() => segments.id, { onDelete: "cascade" }),
    prospectId: uuid("prospect_id")
      .notNull()
      .references(() => prospects.id, { onDelete: "cascade" }),
    // Which discovery run first surfaced this person into this segment. Null for
    // manually seeded members. Set null (not cascade) so deleting a run does not
    // delete the person unless explicitly asked.
    discoveryRunId: uuid("discovery_run_id").references(() => discoveryRuns.id, {
      onDelete: "set null",
    }),
    tier: prospectTierEnum("tier"),
    status: prospectStatusEnum("status").default("discovered").notNull(),
    fitScore: integer("fit_score"),
    note: text("note"),
    addedAt: timestamp("added_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("segment_members_segment_prospect_idx").on(
      t.segmentId,
      t.prospectId,
    ),
    index("segment_members_segment_idx").on(t.segmentId),
    index("segment_members_status_idx").on(t.status),
    index("segment_members_run_idx").on(t.discoveryRunId),
  ],
);

export const segmentsRelations = relations(segments, ({ many }) => ({
  members: many(segmentMembers),
}));

export const prospectsRelations = relations(prospects, ({ one, many }) => ({
  contact: one(contacts, {
    fields: [prospects.contactId],
    references: [contacts.id],
  }),
  memberships: many(segmentMembers),
}));

export const segmentMembersRelations = relations(segmentMembers, ({ one }) => ({
  segment: one(segments, {
    fields: [segmentMembers.segmentId],
    references: [segments.id],
  }),
  prospect: one(prospects, {
    fields: [segmentMembers.prospectId],
    references: [prospects.id],
  }),
}));

// Internal venue address book. Never rendered on the public site; the
// public-facing place string stays in events.location.
export const venues = pgTable("venues", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  // Neighborhood or street address, e.g. "South Kensington, London".
  area: text("area"),
  capacity: integer("capacity"),
  // Free text, e.g. "Free for students" or "GBP 200 per evening".
  typicalCost: text("typical_cost"),
  url: text("url"),
  // Venue relationship lives in the CRM when possible...
  contactId: uuid("contact_id").references(() => contacts.id, {
    onDelete: "set null",
  }),
  // ...with a free-text fallback for one-off venue managers.
  contactFallback: text("contact_fallback"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const events = pgTable(
  "events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    summary: text("summary"),
    // Public lu.ma event page used for the register / deep link.
    lumaUrl: text("luma_url"),
    // Optional Luma event id, used for the checkout-button embed widget.
    lumaEventId: text("luma_event_id"),
    startAt: timestamp("start_at", { withTimezone: true }),
    location: text("location"),
    coverImage: text("cover_image"),
    // Additional public photos (recap shots etc.), rendered as a strip.
    gallery: text("gallery").array(),
    status: eventStatusEnum("status").default("draft").notNull(),
    featured: boolean("featured").default(false).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    // Optional series key (see EVENT_SERIES). Events in a series stay off the
    // homepage and the main /events list and get their own archive page at
    // /events/<series>, linked quietly from the bottom of /events.
    series: text("series"),
    // Internal-only planning notes, never shown on the public site.
    notes: text("notes"),
    // Internal planning: linked venue plus the fixed logistics core.
    // None of these render publicly.
    venueId: uuid("venue_id").references(() => venues.id, {
      onDelete: "set null",
    }),
    targetHeadcount: integer("target_headcount"),
    catering: text("catering"),
    avSetup: text("av_setup"),
    runOfShow: text("run_of_show"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("events_status_idx").on(t.status),
    index("events_start_idx").on(t.startAt),
  ],
);

// Budget line items per event, amounts in GBP pence.
export const eventCosts = pgTable(
  "event_costs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    category: costCategoryEnum("category").default("other").notNull(),
    estimatedPence: integer("estimated_pence"),
    // Null until the money is actually spent.
    actualPence: integer("actual_pence"),
    paidBy: ownerEnum("paid_by"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("event_costs_event_idx").on(t.eventId)],
);

export const eventSpeakers = pgTable(
  "event_speakers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    // Free text: "speaker", "moderator", "panelist".
    role: text("role"),
    status: speakerStatusEnum("status").default("idea").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("event_speakers_event_idx").on(t.eventId)],
);

// Targeted network per event: who we want in the room and where they
// stand in the invite lifecycle.
export const eventTargets = pgTable(
  "event_targets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    status: eventTargetStatusEnum("status").default("to_invite").notNull(),
    note: text("note"),
    // Stamped by the batch follow-up flow on the event page.
    followedUpAt: timestamp("followed_up_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("event_targets_event_contact_idx").on(t.eventId, t.contactId),
    index("event_targets_event_idx").on(t.eventId),
  ],
);

// Luma guest list, imported from the free CSV export (or an AI-parsed paste).
// Admin-only: guest PII never renders on the public site. This is a triage
// inbox, not the CRM. Worthwhile attendees are promoted to a contact (which
// also seeds an event_targets "attended" row so the existing follow-up flow
// picks them up); the rest stay here without polluting the pipeline.
export const eventAttendees = pgTable(
  "event_attendees",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    email: text("email"),
    phone: text("phone"),
    status: attendeeStatusEnum("status").default("registered").notNull(),
    // Registration answers + any extra CSV columns, as { header: value }.
    answers: jsonb("answers"),
    followUp: attendeeFollowUpEnum("follow_up").default("to_contact").notNull(),
    // Set when promoted; links this guest to their CRM contact.
    contactId: uuid("contact_id").references(() => contacts.id, {
      onDelete: "set null",
    }),
    note: text("note"),
    // "csv" or "paste": how the row entered.
    source: text("source").default("csv").notNull(),
    importedAt: timestamp("imported_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    // One row per (event, email) so re-importing a CSV updates instead of
    // duplicating. Null emails stay distinct (Postgres), so walk-ins without an
    // email are de-duped by name in app code.
    uniqueIndex("event_attendees_event_email_idx").on(t.eventId, t.email),
    index("event_attendees_event_idx").on(t.eventId),
    index("event_attendees_follow_idx").on(t.followUp),
    index("event_attendees_contact_idx").on(t.contactId),
  ],
);

// Process checklist rows; prep / logistics / followup are filtered views
// of this one table. New events are seeded with a default checklist.
export const eventTasks = pgTable(
  "event_tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    section: eventTaskSectionEnum("section").notNull(),
    title: text("title").notNull(),
    owner: ownerEnum("owner"),
    dueDate: date("due_date"),
    done: boolean("done").default(false).notNull(),
    note: text("note"),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("event_tasks_event_idx").on(t.eventId)],
);

// Simple key/value store for editable site settings (e.g. the Luma calendar id)
// so operators can change them from /admin without a redeploy.
export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const aiRuns = pgTable("ai_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  kind: aiRunKindEnum("kind").notNull(),
  contactId: uuid("contact_id").references(() => contacts.id),
  input: jsonb("input").notNull(),
  output: jsonb("output"),
  model: text("model").notNull(),
  tokensIn: integer("tokens_in"),
  tokensOut: integer("tokens_out"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// --- Outreach timeline (multi-channel conversation logging) ----------------
// Records outreach CONVERSATIONS against a contact as a per-contact timeline.
// Per docs/adr/0004 we store AI summaries + minimal metadata, NEVER raw
// message bodies: the counterpart never consented to us persisting their words.
// Sources: LinkedIn DMs captured passively by the Scout extension, Gmail synced
// via the official API, and manual paste-ins (calls, WhatsApp, in-person).

// Maps one contact to all their known identities across channels, so a thread
// from any source resolves to the right person. contacts.email +
// contacts.linkedin_url stay the primary values; this holds every known
// identity (incl. secondary emails / phone). Values are canonicalised on write.
export const contactIdentities = pgTable(
  "contact_identities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["linkedin", "email", "phone"] }).notNull(),
    value: text("value").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("contact_identities_kind_value_idx").on(t.kind, t.value),
    index("contact_identities_contact_idx").on(t.contactId),
  ],
);

// One row per external conversation per founder account. Holds the dedup key +
// incremental cursor + the ROLLING summary (latest state of the whole thread).
export const outreachThreads = pgTable(
  "outreach_threads",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    source: outreachSourceEnum("source").notNull(),
    // Whose LinkedIn/Gmail account the thread belongs to.
    owner: ownerEnum("owner").notNull(),
    // LinkedIn conversation urn, Gmail threadId, or a random uuid for pastes.
    externalThreadId: text("external_thread_id").notNull(),
    // Null while unmatched: the thread awaits linking to a contact.
    contactId: uuid("contact_id").references(() => contacts.id, {
      onDelete: "set null",
    }),
    // Snapshot of who the thread is with, for the unmatched-review UI.
    counterpartName: text("counterpart_name"),
    counterpartLinkedin: text("counterpart_linkedin"),
    counterpartEmail: text("counterpart_email"),
    subject: text("subject"),
    // Platform the conversation happened on (WhatsApp, email, ...). Null for
    // legacy LinkedIn/Gmail syncs where `source` already implies the platform;
    // set on manual pastes where the user picks where the chat took place.
    channel: channelEnum("channel"),
    // Rolling state, refreshed on every sync that finds new messages.
    summary: text("summary"),
    commitments: jsonb("commitments").$type<string[]>().default([]),
    nextSteps: text("next_steps"),
    // Incremental cursor + dedup: hash of the newest message we summarized.
    // Same key on re-capture => no-op.
    lastMessageKey: text("last_message_key"),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
    messageCount: integer("message_count").default(0).notNull(),
    // Review gate: `pending` conversations wait in the review queue; only
    // `accepted` threads' timeline entries show on the contact.
    reviewStatus: outreachReviewStatusEnum("review_status")
      .default("accepted")
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("outreach_threads_src_owner_ext_idx").on(
      t.source,
      t.owner,
      t.externalThreadId,
    ),
    index("outreach_threads_contact_idx").on(t.contactId),
  ],
);

// Append-only per-contact timeline. One row per sync delta ("what happened
// since last capture"), summarized by the deep model. Never stores bodies.
export const outreachTimeline = pgTable(
  "outreach_timeline",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    threadId: uuid("thread_id")
      .notNull()
      .references(() => outreachThreads.id, { onDelete: "cascade" }),
    // Denormalized for fast per-contact reads; null while the thread is
    // unmatched (backfilled when the thread is linked to a contact).
    contactId: uuid("contact_id").references(() => contacts.id, {
      onDelete: "cascade",
    }),
    source: outreachSourceEnum("source").notNull(),
    // Platform the conversation happened on, mirrored from the thread.
    channel: channelEnum("channel"),
    owner: ownerEnum("owner").notNull(),
    direction: outreachDirectionEnum("direction").notNull(),
    summary: text("summary").notNull(),
    commitments: jsonb("commitments").$type<string[]>().default([]),
    nextSteps: text("next_steps"),
    // Time window this entry covers and how many messages it summarized.
    coversFrom: timestamp("covers_from", { withTimezone: true }),
    coversTo: timestamp("covers_to", { withTimezone: true }),
    messageCount: integer("message_count"),
    model: text("model"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("outreach_timeline_contact_idx").on(t.contactId),
    index("outreach_timeline_thread_idx").on(t.threadId),
  ],
);

export const contactIdentitiesRelations = relations(
  contactIdentities,
  ({ one }) => ({
    contact: one(contacts, {
      fields: [contactIdentities.contactId],
      references: [contacts.id],
    }),
  }),
);

export const outreachThreadsRelations = relations(
  outreachThreads,
  ({ one, many }) => ({
    contact: one(contacts, {
      fields: [outreachThreads.contactId],
      references: [contacts.id],
    }),
    entries: many(outreachTimeline),
  }),
);

export const outreachTimelineRelations = relations(
  outreachTimeline,
  ({ one }) => ({
    thread: one(outreachThreads, {
      fields: [outreachTimeline.threadId],
      references: [outreachThreads.id],
    }),
    contact: one(contacts, {
      fields: [outreachTimeline.contactId],
      references: [contacts.id],
    }),
  }),
);

// A founder's connected Gmail mailbox (Phase 2). One per founder. Holds the
// encrypted refresh token and the incremental sync cursor. Bodies are never
// stored here; the sync job summarizes into outreach_timeline (see adr 0004).
export const gmailAccounts = pgTable(
  "gmail_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    owner: ownerEnum("owner").notNull(),
    email: text("email").notNull(),
    // AES-256-GCM ciphertext of the OAuth refresh token (see src/lib/gmail.ts).
    refreshTokenEnc: text("refresh_token_enc").notNull(),
    // Gmail history cursor for incremental sync (reserved; the current sync
    // uses a date-windowed search, so this is informational for now).
    historyId: text("history_id"),
    lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
    // "connected" | "error" | "revoked".
    status: text("status").default("connected").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [uniqueIndex("gmail_accounts_owner_idx").on(t.owner)],
);

// Central work queue for the two founders. One row per to-do, optionally
// linked to a contact or an event. Distinct from event_tasks (per-event
// process checklists): these are the cross-cutting "who does what by when"
// items surfaced at /admin/tasks.
export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    notes: text("notes"),
    owner: ownerEnum("owner").notNull(),
    // Who created the task. Only "arif" or "kerem" is ever written here.
    createdBy: ownerEnum("created_by").notNull(),
    status: taskStatusEnum("status").default("open").notNull(),
    priority: priorityEnum("priority").default("p2"),
    // Null means the task still needs a deadline.
    dueDate: date("due_date"),
    contactId: uuid("contact_id").references(() => contacts.id, {
      onDelete: "set null",
    }),
    eventId: uuid("event_id").references(() => events.id, {
      onDelete: "set null",
    }),
    // Stamped when the task is marked done; cleared on reopen.
    completedAt: timestamp("completed_at", { withTimezone: true }),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("tasks_owner_idx").on(t.owner),
    index("tasks_status_idx").on(t.status),
    index("tasks_due_idx").on(t.dueDate),
    index("tasks_contact_idx").on(t.contactId),
    index("tasks_event_idx").on(t.eventId),
  ],
);

export type Contact = typeof contacts.$inferSelect;
export type Capture = typeof captures.$inferSelect;
export type DiscoveryRun = typeof discoveryRuns.$inferSelect;
export type NewContact = typeof contacts.$inferInsert;
export type TouchLog = typeof touchLog.$inferSelect;
export type OutreachTemplate = typeof outreachTemplates.$inferSelect;
export type Submission = typeof submissions.$inferSelect;
// Named EventItem (not Event) to avoid shadowing the DOM `Event` global.
export type EventItem = typeof events.$inferSelect;
export type NewEventItem = typeof events.$inferInsert;
export type AppSetting = typeof appSettings.$inferSelect;
export type Venue = typeof venues.$inferSelect;
export type NewVenue = typeof venues.$inferInsert;
export type EventCost = typeof eventCosts.$inferSelect;
export type EventSpeaker = typeof eventSpeakers.$inferSelect;
export type EventTarget = typeof eventTargets.$inferSelect;
export type EventTask = typeof eventTasks.$inferSelect;
export type EventAttendee = typeof eventAttendees.$inferSelect;
export type NewEventAttendee = typeof eventAttendees.$inferInsert;
export type Segment = typeof segments.$inferSelect;
export type NewSegment = typeof segments.$inferInsert;
export type Prospect = typeof prospects.$inferSelect;
export type NewProspect = typeof prospects.$inferInsert;
export type SegmentMember = typeof segmentMembers.$inferSelect;
export type ContactIdentity = typeof contactIdentities.$inferSelect;
export type OutreachThread = typeof outreachThreads.$inferSelect;
export type OutreachTimelineEntry = typeof outreachTimeline.$inferSelect;
export type GmailAccount = typeof gmailAccounts.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type NewTask = typeof tasks.$inferInsert;

export const STAGES = [
  "identified",
  "researched",
  "reached_out",
  "replying",
  "booked",
  "recorded",
  "published",
  "long_term",
  "dormant",
] as const;

export const STAGE_LABELS: Record<(typeof STAGES)[number], string> = {
  identified: "Identified",
  researched: "Researched",
  reached_out: "Reached out",
  replying: "Replying",
  booked: "Booked",
  recorded: "Recorded",
  published: "Published",
  long_term: "Long-term",
  dormant: "Dormant",
};

export const CIRCLES = ["inner", "reach", "moonshot"] as const;

export const CIRCLE_LABELS: Record<(typeof CIRCLES)[number], string> = {
  inner: "Inner circle",
  reach: "Within reach",
  moonshot: "Moonshots",
};

export const CIRCLE_DESCRIPTIONS: Record<(typeof CIRCLES)[number], string> = {
  inner: "People we know",
  reach: "People we want to meet, targeted",
  moonshot: "People we want to meet, globally amazing",
};

export const EVENT_STATUSES = ["draft", "published", "archived"] as const;

export const EVENT_STATUS_LABELS: Record<
  (typeof EVENT_STATUSES)[number],
  string
> = {
  draft: "Draft",
  published: "Published",
  archived: "Archived",
};

export const EVENT_TARGET_STATUSES = [
  "to_invite",
  "invited",
  "registered",
  "attended",
  "no_show",
] as const;

export const EVENT_TARGET_STATUS_LABELS: Record<
  (typeof EVENT_TARGET_STATUSES)[number],
  string
> = {
  to_invite: "To invite",
  invited: "Invited",
  registered: "Registered",
  attended: "Attended",
  no_show: "No-show",
};

export const ATTENDEE_STATUSES = [
  "registered",
  "attended",
  "no_show",
] as const;

export const ATTENDEE_STATUS_LABELS: Record<
  (typeof ATTENDEE_STATUSES)[number],
  string
> = {
  registered: "Registered",
  attended: "Attended",
  no_show: "No-show",
};

export const ATTENDEE_FOLLOW_UPS = [
  "to_contact",
  "contacted",
  "promoted",
  "skip",
] as const;

export const ATTENDEE_FOLLOW_UP_LABELS: Record<
  (typeof ATTENDEE_FOLLOW_UPS)[number],
  string
> = {
  to_contact: "To contact",
  contacted: "Contacted",
  promoted: "Promoted",
  skip: "Skip",
};

export const SPEAKER_STATUSES = [
  "idea",
  "invited",
  "confirmed",
  "declined",
] as const;

export const SPEAKER_STATUS_LABELS: Record<
  (typeof SPEAKER_STATUSES)[number],
  string
> = {
  idea: "Idea",
  invited: "Invited",
  confirmed: "Confirmed",
  declined: "Declined",
};

export const EVENT_TASK_SECTIONS = ["prep", "logistics", "followup"] as const;

export const EVENT_TASK_SECTION_LABELS: Record<
  (typeof EVENT_TASK_SECTIONS)[number],
  string
> = {
  prep: "Prep",
  logistics: "Logistics",
  followup: "Follow-up",
};

export const COST_CATEGORIES = [
  "venue",
  "catering",
  "speaker",
  "marketing",
  "other",
] as const;

export const COST_CATEGORY_LABELS: Record<
  (typeof COST_CATEGORIES)[number],
  string
> = {
  venue: "Venue",
  catering: "Catering",
  speaker: "Speaker",
  marketing: "Marketing",
  other: "Other",
};

export const OWNERS = ["arif", "kerem", "both"] as const;

export const OWNER_LABELS: Record<(typeof OWNERS)[number], string> = {
  arif: "Arif",
  kerem: "Kerem",
  both: "Both",
};

export const PROSPECT_ROLES = [
  "founder",
  "operator",
  "investor",
  "ecosystem",
  "organizer",
] as const;

export const PROSPECT_ROLE_LABELS: Record<
  (typeof PROSPECT_ROLES)[number],
  string
> = {
  founder: "Founder",
  operator: "Operator",
  investor: "Investor",
  ecosystem: "Ecosystem",
  organizer: "Organizer",
};

export const PROSPECT_TIERS = ["a", "b", "c"] as const;

export const PROSPECT_TIER_LABELS: Record<
  (typeof PROSPECT_TIERS)[number],
  string
> = {
  a: "Tier A",
  b: "Tier B",
  c: "Tier C",
};

export const PROSPECT_STATUSES = [
  "discovered",
  "enriched",
  "qualified",
  "promoted",
  "dismissed",
] as const;

export const PROSPECT_STATUS_LABELS: Record<
  (typeof PROSPECT_STATUSES)[number],
  string
> = {
  discovered: "Discovered",
  enriched: "Enriched",
  // "qualified" is the reviewed/"Verified" stage: a person the team confirmed is
  // a real target. Verified people are the list's curated subset (Checked view).
  qualified: "Verified",
  promoted: "Promoted",
  dismissed: "Dismissed",
};

export const SIGNAL_CONFIDENCES = ["high", "medium", "low"] as const;

export const SIGNAL_CONFIDENCE_LABELS: Record<
  (typeof SIGNAL_CONFIDENCES)[number],
  string
> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

// app_settings key for the public Luma calendar source.
export const SETTING_LUMA_CALENDAR = "luma_calendar";

export const OUTREACH_SOURCES = ["linkedin", "gmail", "manual"] as const;

export const OUTREACH_SOURCE_LABELS: Record<
  (typeof OUTREACH_SOURCES)[number],
  string
> = {
  linkedin: "LinkedIn",
  gmail: "Gmail",
  manual: "Manual",
};

export const CHANNELS = [
  "linkedin_dm",
  "email",
  "whatsapp",
  "intro_ask",
  "in_person",
  "call",
  "other",
] as const;

export const CHANNEL_LABELS: Record<(typeof CHANNELS)[number], string> = {
  linkedin_dm: "LinkedIn DM",
  email: "Email",
  whatsapp: "WhatsApp",
  intro_ask: "Intro ask",
  in_person: "In person",
  call: "Call",
  other: "Other",
};

export const OUTREACH_DIRECTIONS = ["outbound", "inbound", "mixed"] as const;

export const OUTREACH_DIRECTION_LABELS: Record<
  (typeof OUTREACH_DIRECTIONS)[number],
  string
> = {
  outbound: "Sent",
  inbound: "Received",
  mixed: "Exchange",
};

export const TASK_STATUSES = ["open", "done"] as const;

export const TASK_STATUS_LABELS: Record<
  (typeof TASK_STATUSES)[number],
  string
> = {
  open: "Open",
  done: "Done",
};

// Event series with their own archive page instead of the main events list.
// Client-safe (no DB import). Key = the `events.series` value and the URL segment.
export const EVENT_SERIES = {
  "turkish-builders": {
    name: "Turkish Builders Meetup",
    blurb:
      "A meetup series for the Turkish tech community in London: founders, developers, investors, and tech enthusiasts talking through the realities of building and funding.",
  },
} as const;
export type EventSeriesKey = keyof typeof EVENT_SERIES;
export const EVENT_SERIES_KEYS = Object.keys(EVENT_SERIES) as EventSeriesKey[];
