import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  jsonb,
  varchar,
  pgEnum,
  boolean,
  index,
  uniqueIndex,
  customType,
  foreignKey,
  bigint,
  serial,
  primaryKey,
  numeric,
  check,
} from "drizzle-orm/pg-core"
import type { Microcredits } from "@/features/billing/types"
import { relations, sql } from "drizzle-orm"
import { user, organization } from "./auth"
import {
  AgentState,
  AspectRatio,
  AssetMetadata,
  AssetSource,
  AssetStatus,
  AssetType,
  AssetVariantType,
  CategoryType,
  GenerationRequestAsset,
  GenerationRequestStatus,
  GenerationRequestType,
  MsgContent,
  ProseDocument,
  TemplateAndSkillStatus,
  TemplateAndSkillVisibility,
  VideoClipProperties,
  VideoTrackType,
  FilePendingOperation,
  FileOperationType,
  AgentRunStatus,
  AgentRunMetadata,
  AgentRunMessage,
  ModelParameterConstraint,
  ModelParameterDataType,
  ModelParameterUIComponent,
  ModelBasePricing,
  VendorCircuitConfig,
  VendorKind,
  VendorRateLimit,
  ChatMetadata,
  MemoryScope,
  MemoryLoadingPolicy,
  FeedbackType,
  FeedbackStatus,
  FeedbackMetadata,
  PresetGenerationTarget,
  PresetIllustration,
  ModelPreferenceType,
  ModelPreferenceKey,
  ModelPreferenceParameters,
} from "@/type"
import { FileFormat, FileType } from "@/features/file-system/constants"

type FileNodeRelationshipType =
  "appears_in" | "derived_from" | "wears" | "located_in" | "uses" | "depends_on"

export type ProjectMetadata = {
  format: string
  genre: string
}

const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector"
  },
})

const avector = customType<{ data: number[] }>({
  dataType() {
    return "vector"
  },
})

const ltree = customType<{ data: string; driverData: string }>({
  dataType() {
    return "ltree"
  },
  toDriver(value: string) {
    return value
  },
  fromDriver(value: unknown) {
    return String(value)
  },
})

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
}

export const featureFlags = pgTable("feature_flags", {
  name: varchar("name", { length: 100 }).primaryKey(),
  enable: boolean("enable").default(false).notNull(),
})

export const waitingList = pgTable("waiting_list", {
  email: varchar("email", { length: 320 }).primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
})

export const analyticsConsents = pgTable("analytics_consents", {
  id: uuid("id").primaryKey(),
  choice: varchar("choice", { length: 16 })
    .notNull()
    .$type<"accepted" | "rejected">(),
  policyVersion: varchar("policy_version", { length: 32 }).notNull(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  chosenAt: timestamp("chosen_at", { withTimezone: true }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
})

export const generationRequests = pgTable(
  "generation_requests",
  {
    analyticsConsentId: uuid("analytics_consent_id").references(
      () => analyticsConsents.id,
      { onDelete: "set null" },
    ),
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    userId: text("user_id")
      .references(() => user.id, { onDelete: "cascade" })
      .notNull(),
    status: varchar("status", { length: 50 })
      .default("pending")
      .notNull()
      .$type<GenerationRequestStatus>(),
    type: varchar("type", { length: 50 })
      .notNull()
      .$type<GenerationRequestType>(),
    request: jsonb("request").$type<Record<string, unknown>>(),
    history: jsonb("history").$type<Record<string, unknown>[]>(),
    assets: jsonb("assets").$type<GenerationRequestAsset[]>(),
    error: text("error"),
    capacityAccountId: text("capacity_account_id"),
    capacityLease: jsonb("capacity_lease").$type<{
      poolId: string
      holderId: string
      leaseId: string
      epoch: number
      expiresAtMs: number
    }>(),
    userLease: jsonb("user_lease").$type<{
      poolId: string
      holderId: string
      leaseId: string
      epoch: number
      expiresAtMs: number
    }>(),
    submitState: varchar("submit_state", { length: 40 }),
    providerRequestId: text("provider_request_id"),
    billingReservationId: uuid("billing_reservation_id"),
    cancelRequestedAt: timestamp("cancel_requested_at", { withTimezone: true }),
    enqueuedAt: timestamp("enqueued_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    index("generation_requests_project_created_at_idx").on(
      table.projectId,
      table.createdAt,
    ),
    index("generation_requests_status_created_at_idx").on(
      table.status,
      table.createdAt,
    ),
    index("generation_requests_user_id_idx").on(table.userId),
  ],
)

// Tables
export const projects = pgTable(
  "projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: text("organization_id")
      .references(() => organization.id, { onDelete: "cascade" })
      .notNull(),
    title: varchar("title", { length: 100 }).notNull(),
    isTemplate: boolean("is_template").default(false).notNull(),
    fromTemplateId: uuid("from_template_id"),
    ...timestamps,
  },
  (table) => [
    index("projects_organization_id_idx").on(table.organizationId),
    foreignKey({
      columns: [table.fromTemplateId],
      foreignColumns: [table.id],
    }).onDelete("set null"),
  ],
)

export const projectBriefs = pgTable(
  "project_briefs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .unique()
      .notNull(),
    content: text("content").notNull(),
    additionalSettings: jsonb("additional_settings").$type<
      Record<string, unknown>
    >(),
    ...timestamps,
  },
  (table) => [index("project_briefs_project_id_idx").on(table.projectId)],
)

export const fileNodes = pgTable(
  "file_nodes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    name: varchar("name", { length: 50 }).notNull(),
    directory: boolean("directory").default(false).notNull(),
    parentId: uuid("parent_id"),
    position: integer("position").default(0).notNull(),
    editable: boolean("editable").default(true).notNull(), // If you can rename/delete the file itself
    contentEditable: boolean("content_editable").default(true).notNull(), // If you can edit the content of the file
    type: varchar("type", { length: 50 }).$type<FileType>(),
    format: varchar("format", { length: 50 }).$type<FileFormat>(),
    path: ltree("path").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    ...timestamps,
  },
  (table) => [
    foreignKey({
      columns: [table.projectId, table.parentId],
      foreignColumns: [table.projectId, table.id],
    }).onDelete("cascade"),
    uniqueIndex("file_nodes_project_id_id_unique").on(
      table.projectId,
      table.id,
    ),
    uniqueIndex("file_nodes_project_id_parent_id_name_unique").on(
      table.projectId,
      table.parentId,
      table.name,
    ),
    uniqueIndex("file_nodes_project_id_root_name_unique")
      .on(table.projectId, table.name)
      .where(sql`${table.parentId} is null`),
    uniqueIndex("file_nodes_project_id_path_unique").on(
      table.projectId,
      table.path,
    ),
    index("file_nodes_path_gist_idx").using("gist", table.path),
    index("file_nodes_project_id_parent_id_position_idx").on(
      table.projectId,
      table.parentId,
      table.position,
    ),
    index("file_nodes_name_trgm_idx").using(
      "gin",
      table.name.op("gin_trgm_ops"),
    ),
    index("file_nodes_skill_status_visibility_idx")
      .on(
        sql`(${table.metadata} ->> 'status')`,
        sql`(${table.metadata} ->> 'visibility')`,
      )
      .where(sql`${table.type} = 'skill'`),
  ],
)

export const fileNodeContents = pgTable(
  "file_node_contents",
  {
    fileNodeId: uuid("file_node_id").primaryKey(),
    projectId: uuid("project_id").notNull(),
    content: text("content"),
    jsonContent: jsonb("json_content").$type<Record<string, unknown>>(),
    proseContent: jsonb("prose_content").$type<ProseDocument>(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    revision: integer("revision").default(1).notNull(),
    ...timestamps,
  },
  (table) => [
    foreignKey({
      columns: [table.projectId, table.fileNodeId],
      foreignColumns: [fileNodes.projectId, fileNodes.id],
    }).onDelete("cascade"),
    uniqueIndex("file_node_contents_project_id_file_node_id_unique").on(
      table.projectId,
      table.fileNodeId,
    ),
    index("file_node_contents_project_id_idx").on(table.projectId),
  ],
)

export const fileNodeContentChunks = pgTable(
  "file_node_content_chunks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    fileNodeId: uuid("file_node_id").notNull(),
    projectId: uuid("project_id").notNull(),
    chunkIndex: integer("chunk_index").notNull(),
    chunkText: text("chunk_text").notNull(),
    searchText: tsvector("search_text").generatedAlwaysAs(
      sql`to_tsvector('simple', coalesce("chunk_text", ''))`,
    ),
    embedding: avector("embedding"),
    embeddingMetadata:
      jsonb("embedding_metadata").$type<Record<string, unknown>>(),
    tokenCount: integer("token_count"),
    ...timestamps,
  },
  (table) => [
    foreignKey({
      columns: [table.projectId, table.fileNodeId],
      foreignColumns: [fileNodeContents.projectId, fileNodeContents.fileNodeId],
    }).onDelete("cascade"),
    uniqueIndex("file_node_content_chunks_file_node_id_chunk_index_unique").on(
      table.fileNodeId,
      table.chunkIndex,
    ),
    index("file_node_content_chunks_project_id_file_node_id_idx").on(
      table.projectId,
      table.fileNodeId,
    ),
    index("file_node_content_chunks_search_text_idx").using(
      "gin",
      table.searchText,
    ),
  ],
)

export const fileNodeRelationships = pgTable(
  "file_node_relationships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id").notNull(),
    fileNodeId: uuid("file_node_id")
      .references(() => fileNodes.id, { onDelete: "cascade" })
      .notNull(),
    relatedFileNodeId: uuid("related_file_node_id")
      .references(() => fileNodes.id, { onDelete: "cascade" })
      .notNull(),
    relationType: varchar("relation_type", { length: 50 })
      .$type<FileNodeRelationshipType>()
      .notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex(
      "file_node_relationships_project_id_file_node_id_related_file_node_id_unique",
    ).on(table.projectId, table.fileNodeId, table.relatedFileNodeId),
  ],
)

// ======================== CONVERSATION =========================

// Chat enums
export const chatMessageRoleEnum = pgEnum("chat_message_role", [
  "user",
  "assistant",
  "tool",
])

// Chat tables
export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    userId: text("user_id")
      .references(() => user.id, { onDelete: "cascade" })
      .notNull(),
    title: varchar("title", { length: 255 }).default("New Chat").notNull(),
    metadata: jsonb("metadata").$type<ChatMetadata>(),
    ...timestamps,
  },
  (table) => [
    index("conversations_project_id_idx").on(table.projectId),
    index("conversations_user_id_idx").on(table.userId),
  ],
)

export type ContextArtifactMetadata = {
  projectId: string
  conversationId: string | null
  sessionId: string
  toolName: string
  toolCallId: string
}

export const artifacts = pgTable(
  "artifacts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    metadata: jsonb("metadata").$type<ContextArtifactMetadata>().notNull(),
    data: jsonb("data").notNull(),
    expireAt: timestamp("expire_at", { withTimezone: true })
      .default(sql`now() + interval '24 hours'`)
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("artifacts_expire_at_idx").on(table.expireAt)],
)

export const checkpoints = pgTable(
  "checkpoints",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    conversationId: uuid("conversation_id")
      .references(() => conversations.id, { onDelete: "cascade" })
      .notNull(),
    state: jsonb("state").$type<AgentState>(),
    ...timestamps,
  },
  (table) => [
    index("checkpoints_conversation_id_idx").on(table.conversationId),
    uniqueIndex("checkpoints_project_id_conversation_id_unique").on(
      table.projectId,
      table.conversationId,
    ),
  ],
)

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    conversationId: uuid("conversation_id")
      .references(() => conversations.id, { onDelete: "cascade" })
      .notNull(),
    role: chatMessageRoleEnum("role").notNull(),
    content: jsonb("content").$type<MsgContent>().notNull(),
    position: serial("position").notNull(),
    ...timestamps,
  },
  (table) => [index("messages_conversation_id_idx").on(table.conversationId)],
)

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
}))

// ========================= MODELS ==========================

// Model tables
export const llmModels = pgTable("llm_models", {
  id: varchar("id", { length: 50 }).primaryKey(),
  provider: varchar("provider", { length: 50 }).notNull(),
  name: varchar("name", { length: 50 }).notNull(),
  description: text("description"),
  promptingTechnics: jsonb("prompting_technics").$type<string[]>(),
  selectionGuidance: jsonb("selection_guidance").$type<string[]>(),
  enabled: boolean("enabled").default(true).notNull(),
  pricing: jsonb("pricing").$type<ModelBasePricing>(),
  contextWindow: integer("context_window"),
  ...timestamps,
})

export const modelCategories = pgTable(
  "model_categories",
  {
    id: varchar("id", { length: 100 }).primaryKey(),
    name: varchar("name", { length: 100 }).notNull(),
    description: text("description").notNull(),
    ...timestamps,
  },
  (table) => [uniqueIndex("model_categories_name_unique").on(table.name)],
)

export const modelsAndCategories = pgTable(
  "models_and_categories",
  {
    modelId: varchar("model_id", { length: 50 })
      .references(() => llmModels.id, { onDelete: "cascade" })
      .notNull(),
    categoryId: varchar("category_id", { length: 100 })
      .references(() => modelCategories.id, { onDelete: "cascade" })
      .notNull(),
    ...timestamps,
  },
  (table) => [primaryKey({ columns: [table.modelId, table.categoryId] })],
)

/** Catalog of parameter kinds. Options live on parameter_options; per-model defaults and bounds live on the model map. */
export const modelParameters = pgTable(
  "model_parameters",
  {
    id: varchar("id", { length: 100 }).primaryKey(),
    key: varchar("key", { length: 100 }).notNull(),
    label: varchar("label", { length: 100 }).notNull(),
    type: varchar("type", { length: 50 })
      .notNull()
      .$type<ModelParameterDataType>(),
    description: text("description"),
    xUiComponent: varchar("x_ui_component", {
      length: 50,
    }).$type<ModelParameterUIComponent>(),
    ...timestamps,
  },
  (table) => [uniqueIndex("model_parameters_key_unique").on(table.key)],
)

export const parameterOptions = pgTable(
  "parameter_options",
  {
    id: varchar("id", { length: 100 }).primaryKey(),
    parameterId: varchar("parameter_id", { length: 100 })
      .references(() => modelParameters.id, { onDelete: "cascade" })
      .notNull(),
    label: varchar("label", { length: 100 }).notNull(),
    value: text("value").notNull(),
    description: text("description"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("parameter_options_parameter_id_id_unique").on(
      table.parameterId,
      table.id,
    ),
    uniqueIndex("parameter_options_parameter_id_value_unique").on(
      table.parameterId,
      table.value,
    ),
    index("parameter_options_value_idx").on(table.value),
  ],
)

/** Which parameters a model exposes, plus per-model API name, default, and numeric constraints. */
export const modelsAndParameters = pgTable(
  "models_and_parameters",
  {
    modelId: varchar("model_id", { length: 50 })
      .references(() => llmModels.id, { onDelete: "cascade" })
      .notNull(),
    parameterId: varchar("parameter_id", { length: 100 })
      .references(() => modelParameters.id, { onDelete: "cascade" })
      .notNull(),
    required: boolean("required").default(false).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    defaultValue: text("default_value"),
    constraints: jsonb("constraints").$type<ModelParameterConstraint>(),
    ...timestamps,
  },
  (table) => [primaryKey({ columns: [table.modelId, table.parameterId] })],
)

/** Enum values a model accepts for a bound parameter. optionId must belong to that parameter. */
export const modelsAndParameterOptions = pgTable(
  "models_and_parameter_options",
  {
    modelId: varchar("model_id", { length: 50 }).notNull(),
    parameterId: varchar("parameter_id", { length: 100 }).notNull(),
    optionId: varchar("option_id", { length: 100 }).notNull(),
    priceMultiplier: numeric("price_multiplier", {
      precision: 10,
      scale: 4,
      mode: "number",
    }),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.modelId, table.parameterId, table.optionId] }),
    foreignKey({
      columns: [table.modelId, table.parameterId],
      foreignColumns: [
        modelsAndParameters.modelId,
        modelsAndParameters.parameterId,
      ],
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.parameterId, table.optionId],
      foreignColumns: [parameterOptions.parameterId, parameterOptions.id],
    }).onDelete("cascade"),
  ],
)

export const llmVendors = pgTable(
  "llm_vendors",
  {
    id: varchar("id", { length: 100 }).primaryKey(),
    name: varchar("name", { length: 100 }).notNull(),
    adapter: varchar("adapter", { length: 100 }).notNull(),
    url: text("url"),
    kind: varchar("kind", { length: 20 })
      .$type<VendorKind>()
      .default("llm")
      .notNull(),
    enabled: boolean("enabled").default(true).notNull(),
    rateLimit: jsonb("rate_limit").$type<VendorRateLimit>().notNull(),
    circuitConfig: jsonb("circuit_config").$type<VendorCircuitConfig>(),
    ...timestamps,
  },
  (table) => [uniqueIndex("llm_vendors_name_unique").on(table.name)],
)

export const llmVendorsAndModels = pgTable(
  "llm_vendors_and_models",
  {
    vendorId: varchar("vendor_id", { length: 100 })
      .references(() => llmVendors.id, { onDelete: "cascade" })
      .notNull(),
    modelId: varchar("model_id", { length: 50 })
      .references(() => llmModels.id, { onDelete: "cascade" })
      .notNull(),
    apiName: varchar("api_name", { length: 50 }).notNull(),
    enabled: boolean("enabled").default(true).notNull(),
    priority: integer("priority").default(100).notNull(),
    ...timestamps,
  },
  (table) => [primaryKey({ columns: [table.vendorId, table.modelId] })],
)

export const llmVendorsAndParameters = pgTable(
  "llm_vendors_and_parameters",
  {
    vendorId: varchar("vendor_id", { length: 100 })
      .references(() => llmVendors.id, { onDelete: "cascade" })
      .notNull(),
    parameterId: varchar("parameter_id", { length: 100 })
      .references(() => modelParameters.id, { onDelete: "cascade" })
      .notNull(),
    vendorParamName: varchar("vendor_param_name", { length: 100 }),
    vendorDefaultValue: text("vendor_default_value"),
    ...timestamps,
  },
  (table) => [primaryKey({ columns: [table.vendorId, table.parameterId] })],
)

export const llmVendorsAndParameterOptions = pgTable(
  "llm_vendors_and_parameter_options",
  {
    vendorId: varchar("vendor_id", { length: 100 })
      .references(() => llmVendors.id, { onDelete: "cascade" })
      .notNull(),
    parameterOptionId: varchar("parameter_option_id", { length: 100 })
      .references(() => parameterOptions.id, { onDelete: "cascade" })
      .notNull(),
    vendorOptionValue: text("vendor_option_value").notNull(),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.vendorId, table.parameterOptionId] }),
  ],
)

export const llmVendorModelParameterOverrides = pgTable(
  "llm_vendor_model_parameter_overrides",
  {
    vendorId: varchar("vendor_id", { length: 100 })
      .references(() => llmVendors.id, { onDelete: "cascade" })
      .notNull(),
    modelId: varchar("model_id", { length: 50 })
      .references(() => llmModels.id, { onDelete: "cascade" })
      .notNull(),
    parameterId: varchar("parameter_id", { length: 100 })
      .references(() => modelParameters.id, { onDelete: "cascade" })
      .notNull(),
    vendorParamName: varchar("vendor_param_name", { length: 100 }).notNull(),
    ...timestamps,
  },
  (table) => [
    primaryKey({
      columns: [table.vendorId, table.modelId, table.parameterId],
    }),
  ],
)

// ========================= BILLING ==========================

export const billingReservationStatusEnum = pgEnum(
  "billing_reservation_status",
  ["reserved", "settled", "refunded", "expired"],
)

export const billingLedgerKindEnum = pgEnum("billing_ledger_kind", [
  "reserve",
  "settle_diff",
  "refund",
  "topup",
  "expire",
  "overage_uncovered",
])

/**
 * Every credit amount in the billing and promo tables is in microcredits:
 * 1 credit = 1,000,000. The generations are counters, not amounts.
 */
export const organizationWallets = pgTable(
  "organization_wallets",
  {
    organizationId: text("organization_id")
      .primaryKey()
      .references(() => organization.id, { onDelete: "cascade" }),
    balance: bigint("balance", { mode: "bigint" })
      .default(sql`0`)
      .notNull(),
    balanceExpiresAt: timestamp("balance_expires_at", { withTimezone: true }),
    balanceGeneration: bigint("balance_generation", { mode: "bigint" })
      .default(sql`0`)
      .notNull(),
    paygBalance: bigint("payg_balance", { mode: "bigint" })
      .default(sql`0`)
      .notNull(),
    paygBalanceExpiresAt: timestamp("payg_balance_expires_at", {
      withTimezone: true,
    }),
    paygGeneration: bigint("payg_generation", { mode: "bigint" })
      .default(sql`0`)
      .notNull(),
    stripeCustomerId: text("stripe_customer_id"),
    stripeSubscriptionId: text("stripe_subscription_id"),
    productId: text("product_id"),
    productName: text("product_name"),
    allowance: bigint("allowance", { mode: "bigint" }),
    status: text("status").notNull().default("free"),
    periodStart: timestamp("period_start", { withTimezone: true }),
    periodEnd: timestamp("period_end", { withTimezone: true }),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    pendingProductId: text("pending_product_id"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("organization_wallets_stripe_customer_id_unique").on(
      table.stripeCustomerId,
    ),
    uniqueIndex("organization_wallets_stripe_subscription_id_unique").on(
      table.stripeSubscriptionId,
    ),
    check(
      "organization_wallets_balance_nonnegative",
      sql`${table.balance} >= 0`,
    ),
    check(
      "organization_wallets_payg_balance_nonnegative",
      sql`${table.paygBalance} >= 0`,
    ),
  ],
)

export const billingReservations = pgTable(
  "billing_reservations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    idempotencyKey: text("idempotency_key").notNull(),
    organizationId: text("organization_id")
      .references(() => organization.id, { onDelete: "cascade" })
      .notNull(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    operation: varchar("operation", { length: 100 }).notNull(),
    estimatedCredits: bigint("estimated_credits", { mode: "bigint" }).notNull(),
    actualCredits: bigint("actual_credits", { mode: "bigint" }),
    balanceReserved: bigint("balance_reserved", { mode: "bigint" })
      .default(sql`0`)
      .notNull(),
    paygReserved: bigint("payg_reserved", { mode: "bigint" })
      .default(sql`0`)
      .notNull(),
    balanceGeneration: bigint("balance_generation", { mode: "bigint" })
      .default(sql`0`)
      .notNull(),
    paygGeneration: bigint("payg_generation", { mode: "bigint" })
      .default(sql`0`)
      .notNull(),
    status: billingReservationStatusEnum("status")
      .default("reserved")
      .notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("billing_reservations_idempotency_key_unique").on(
      table.idempotencyKey,
    ),
    index("billing_reservations_status_expires_at_idx").on(
      table.status,
      table.expiresAt,
    ),
    index("billing_reservations_org_status_idx").on(
      table.organizationId,
      table.status,
    ),
    check(
      "billing_reservations_source_sum",
      sql`${table.balanceReserved} + ${table.paygReserved} = ${table.estimatedCredits}`,
    ),
  ],
)

export const billingLedger = pgTable(
  "billing_ledger",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reservationId: uuid("reservation_id").references(
      () => billingReservations.id,
      { onDelete: "set null" },
    ),
    organizationId: text("organization_id")
      .references(() => organization.id, { onDelete: "cascade" })
      .notNull(),
    delta: bigint("delta", { mode: "bigint" }).notNull(),
    balanceDelta: bigint("balance_delta", { mode: "bigint" })
      .default(sql`0`)
      .notNull(),
    paygDelta: bigint("payg_delta", { mode: "bigint" })
      .default(sql`0`)
      .notNull(),
    kind: billingLedgerKindEnum("kind").notNull(),
    balanceAfter: bigint("balance_after", { mode: "bigint" }).notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("billing_ledger_idempotency_key_unique").on(
      table.idempotencyKey,
    ),
    index("billing_ledger_org_created_at_idx").on(
      table.organizationId,
      table.createdAt,
    ),
    index("billing_ledger_reservation_id_idx").on(table.reservationId),
    check(
      "billing_ledger_source_sum",
      sql`${table.balanceDelta} + ${table.paygDelta} = ${table.delta}`,
    ),
  ],
)

export const promoLinks = pgTable(
  "promo_links",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 64 }).notNull(),
    description: text("description").notNull(),
    credits: bigint("credits", { mode: "bigint" })
      .$type<Microcredits>()
      .notNull(),
    maxUses: integer("max_uses"),
    usedCount: integer("used_count").default(0).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    enabled: boolean("enabled").default(true).notNull(),
    createdByUserId: text("created_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("promo_links_code_unique").on(table.code),
    check("promo_links_credits_positive", sql`${table.credits} > 0`),
    check("promo_links_used_count_nonnegative", sql`${table.usedCount} >= 0`),
    check(
      "promo_links_max_uses_positive",
      sql`${table.maxUses} is null or ${table.maxUses} > 0`,
    ),
  ],
)

export const userAndGrantedCredits = pgTable(
  "user_and_granted_credits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    email: text("email").notNull(),
    promoLinkId: uuid("promo_link_id")
      .references(() => promoLinks.id, { onDelete: "restrict" })
      .notNull(),
    credits: bigint("credits", { mode: "bigint" })
      .$type<Microcredits>()
      .notNull(),
    organizationId: text("organization_id").references(() => organization.id, {
      onDelete: "set null",
    }),
    claimedAt: timestamp("claimed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    grantedAt: timestamp("granted_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("user_and_granted_credits_user_id_promo_link_id_unique").on(
      table.userId,
      table.promoLinkId,
    ),
    uniqueIndex("user_and_granted_credits_email_promo_link_id_unique").on(
      table.email,
      table.promoLinkId,
    ),
    index("user_and_granted_credits_user_id_granted_at_idx").on(
      table.userId,
      table.grantedAt,
    ),
    check(
      "user_and_granted_credits_credits_positive",
      sql`${table.credits} > 0`,
    ),
  ],
)

// ========================= VIDEO EDITOR ==========================

export const videoCompositions = pgTable(
  "video_compositions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    fileNodeId: uuid("file_node_id").references(() => fileNodes.id, {
      onDelete: "cascade",
    }),
    fps: integer("fps").default(30).notNull(),
    durationInFrames: integer("duration_in_frames").default(900).notNull(),
    aspectRatio: varchar("aspect_ratio", { length: 10 })
      .default("16:9")
      .notNull()
      .$type<AspectRatio>(),
    width: integer("width").default(1920).notNull(),
    height: integer("height").default(1080).notNull(),
    magnet: boolean("magnet").default(false).notNull(),
    version: integer("version").default(1).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("video_compositions_file_node_id_unique").on(table.fileNodeId),
    index("video_compositions_project_id_idx").on(table.projectId),
  ],
)

export const videoTracks = pgTable(
  "video_tracks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    compositionId: uuid("composition_id")
      .references(() => videoCompositions.id, { onDelete: "cascade" })
      .notNull(),
    type: varchar("type", { length: 50 }).notNull().$type<VideoTrackType>(),
    position: integer("position").default(0).notNull(),
    muted: boolean("muted").default(false).notNull(),
    hidden: boolean("hidden").default(false).notNull(),
    ...timestamps,
  },
  (table) => [
    index("video_tracks_composition_id_position_idx").on(
      table.compositionId,
      table.position,
    ),
  ],
)

export const videoClips = pgTable(
  "video_clips",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    trackId: uuid("track_id")
      .references(() => videoTracks.id, { onDelete: "cascade" })
      .notNull(),
    compositionId: uuid("composition_id")
      .references(() => videoCompositions.id, { onDelete: "cascade" })
      .notNull(),
    type: varchar("type", { length: 50 }).notNull().$type<VideoTrackType>(),
    startFrame: integer("start_frame").notNull(),
    endFrame: integer("end_frame").notNull(),
    sourceStartFrame: integer("source_start_frame").default(0).notNull(),
    sourceDurationInFrames: integer("source_duration_in_frames").notNull(),
    properties: jsonb("properties").$type<VideoClipProperties>().notNull(),
    ...timestamps,
  },
  (table) => [
    index("video_clips_composition_id_start_end_idx").on(
      table.compositionId,
      table.startFrame,
      table.endFrame,
    ),
    index("video_clips_track_id_start_frame_idx").on(
      table.trackId,
      table.startFrame,
    ),
    index("video_clips_composition_id_type_idx").on(
      table.compositionId,
      table.type,
    ),
  ],
)

export const videoRenderJobStatusEnum = pgEnum("video_render_job_status", [
  "queued",
  "rendering",
  "completed",
  "failed",
  "cancelled",
])

export const videoRenderJobs = pgTable(
  "video_render_jobs",
  {
    analyticsConsentId: uuid("analytics_consent_id").references(
      () => analyticsConsents.id,
      { onDelete: "set null" },
    ),
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    compositionId: uuid("composition_id")
      .references(() => videoCompositions.id, { onDelete: "cascade" })
      .notNull(),
    folderId: uuid("folder_id").references(() => fileNodes.id, {
      onDelete: "set null",
    }),
    fileNodeId: uuid("file_node_id").references(() => fileNodes.id, {
      onDelete: "set null",
    }),
    compositionHash: varchar("composition_hash", { length: 64 }),
    userId: text("user_id")
      .references(() => user.id, { onDelete: "cascade" })
      .notNull(),
    status: videoRenderJobStatusEnum("status").default("queued").notNull(),
    /** Composition version the snapshot was taken from, for reproducibility. */
    compositionVersion: integer("composition_version").notNull(),
    fps: integer("fps").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    durationInFrames: integer("duration_in_frames").notNull(),
    fileName: varchar("file_name", { length: 200 }).notNull(),
    /** Remotion Lambda render id (placeholder UUID until submit succeeds). */
    remoteJobId: varchar("remote_job_id", { length: 100 }).notNull(),
    billingReservationId: uuid("billing_reservation_id").references(
      () => billingReservations.id,
      { onDelete: "set null" },
    ),
    outputBucket: text("output_bucket"),
    functionName: varchar("function_name", { length: 200 }),
    capacityAccountId: text("capacity_account_id"),
    capacityLease: jsonb("capacity_lease").$type<{
      poolId: string
      holderId: string
      leaseId: string
      epoch: number
      expiresAtMs: number
    }>(),
    userLease: jsonb("user_lease").$type<{
      poolId: string
      holderId: string
      leaseId: string
      epoch: number
      expiresAtMs: number
    }>(),
    submitState: varchar("submit_state", { length: 40 }),
    cancelRequestedAt: timestamp("cancel_requested_at", { withTimezone: true }),
    pollerEnqueuedAt: timestamp("poller_enqueued_at", { withTimezone: true }),
    outputKey: text("output_key"),
    outputUrl: text("output_url"),
    outputStorageKey: text("output_storage_key"),
    outputSizeInBytes: bigint("output_size_in_bytes", { mode: "number" }),
    progress: integer("progress").default(0).notNull(),
    /** Operator-safe failure summary; never raw upstream output. */
    failureCode: varchar("failure_code", { length: 100 }),
    failureMessage: text("failure_message"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("video_render_jobs_remote_job_id_unique").on(table.remoteJobId),
    index("video_render_jobs_project_created_at_idx").on(
      table.projectId,
      table.createdAt,
    ),
    index("video_render_jobs_composition_status_idx").on(
      table.compositionId,
      table.status,
    ),
    index("video_render_jobs_composition_hash_idx").on(
      table.compositionId,
      table.compositionHash,
    ),
    index("video_render_jobs_user_id_idx").on(table.userId),
  ],
)

export const templates = pgTable(
  "templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    name: varchar("name", { length: 150 }).notNull(),
    slug: varchar("slug", { length: 150 }).notNull(),
    description: text("description"),
    thumbnail: text("thumbnail"),
    status: varchar("status", { length: 50 })
      .$type<TemplateAndSkillStatus>()
      .default("draft")
      .notNull(),
    visibility: varchar("visibility", { length: 50 })
      .notNull()
      .default("private")
      .$type<TemplateAndSkillVisibility>(),
    displayPriority: integer("display_priority").default(10_000).notNull(),
    ...timestamps,
  },
  (table) => [
    index("templates_status_idx").on(table.status),
    index("templates_project_id_idx").on(table.projectId),
    uniqueIndex("templates_slug_unique").on(table.slug),
  ],
)

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    slug: varchar("slug", { length: 150 }).notNull(),
    description: text("description"),
    type: varchar("type", { length: 50 }).notNull().$type<CategoryType>(),
    displayPriority: integer("display_priority").default(0).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("categories_slug_unique").on(table.slug),
    index("categories_type_idx").on(table.type),
  ],
)

export const projectCategories = pgTable(
  "project_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    categoryId: uuid("category_id")
      .references(() => categories.id, { onDelete: "cascade" })
      .notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("project_categories_project_id_category_id_unique").on(
      table.projectId,
      table.categoryId,
    ),
  ],
)

export const skillCategories = pgTable(
  "skill_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    fileNodeId: uuid("file_node_id")
      .references(() => fileNodes.id, { onDelete: "cascade" })
      .notNull(),
    categoryId: uuid("category_id")
      .references(() => categories.id, { onDelete: "cascade" })
      .notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("skill_categories_file_node_id_category_id_unique").on(
      table.fileNodeId,
      table.categoryId,
    ),
  ],
)

// Those are patches that users can approve or reject
export const pendingFileOperations = pgTable(
  "pending_file_operations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    fileNodeId: uuid("file_node_id")
      .references(() => fileNodes.id, { onDelete: "cascade" })
      .notNull(),
    operation: varchar("operation", { length: 50 })
      .$type<FileOperationType>()
      .notNull(),
    payload: jsonb("payload").$type<FilePendingOperation>().notNull(),
    diffApplied: boolean("diff_applied").default(false).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("pending_file_operations_file_node_id_unique").on(
      table.fileNodeId,
    ),
    index("pending_file_operations_project_id_idx").on(table.projectId),
  ],
)

// ========================= GENERATION REQUESTS ==========================

// This is the table stores the status of the agent run, it includes the list of messages generated and the status of the run
export const conversationAgentRuns = pgTable(
  "conversation_agent_runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    conversationId: uuid("conversation_id")
      .references(() => conversations.id, { onDelete: "cascade" })
      .notNull(),
    status: varchar("status", { length: 50 })
      .notNull()
      .default("pending")
      .$type<AgentRunStatus>(),
    messages: jsonb("messages").notNull().$type<AgentRunMessage[]>(),
    metadata: jsonb("metadata").$type<AgentRunMetadata>(),
    error: text("error"),
    ...timestamps,
  },
  (table) => [
    index("conversation_agent_runs_project_id_status_idx").on(
      table.projectId,
      table.status,
    ),
    index("conversation_agent_runs_conversation_id_created_at_idx").on(
      table.conversationId,
      table.createdAt,
    ),
  ],
)

// ========================= ASSETS ==========================

export const assets = pgTable(
  "assets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id").references(() => projects.id, {
      onDelete: "set null",
    }),
    name: varchar("name", { length: 255 }).notNull(),
    type: varchar("type", { length: 50 }).notNull().$type<AssetType>(),
    url: text("url").notNull(),
    storageKey: text("storage_key").notNull(),
    source: varchar("source", { length: 50 }).notNull().$type<AssetSource>(),
    generationRequestId: uuid("generation_request_id").references(
      () => generationRequests.id,
      { onDelete: "set null" },
    ),
    fileNodeId: uuid("file_node_id").references(() => fileNodes.id, {
      onDelete: "set null",
    }),
    metadata: jsonb("metadata").$type<AssetMetadata>(),
    expireAt: timestamp("expire_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    index("assets_project_type_created_at_idx").on(
      table.projectId,
      table.type,
      table.createdAt,
    ),
    index("assets_project_source_created_at_idx").on(
      table.projectId,
      table.source,
      table.createdAt,
    ),
    index("assets_generation_request_id_idx").on(table.generationRequestId),
    index("assets_expire_at_idx")
      .on(table.expireAt)
      .where(sql`${table.expireAt} is not null`),
  ],
)

export const assetsRelations = relations(assets, ({ one }) => ({
  generationRequest: one(generationRequests, {
    fields: [assets.generationRequestId],
    references: [generationRequests.id],
  }),
}))

export const presets = pgTable(
  "presets",
  {
    id: varchar("id", { length: 100 }).primaryKey(),
    key: varchar("key", { length: 100 }).notNull(),
    label: varchar("label", { length: 100 }).notNull(),
    generationTarget: varchar("generation_target", { length: 50 })
      .notNull()
      .$type<PresetGenerationTarget>(),
    sortOrder: integer("sort_order").default(0).notNull(),
    enabled: boolean("enabled").default(true).notNull(),
    ...timestamps,
  },
  (table) => [uniqueIndex("presets_key_unique").on(table.key)],
)

export const presetOptions = pgTable(
  "preset_options",
  {
    id: varchar("id", { length: 100 }).primaryKey(),
    presetId: varchar("preset_id", { length: 100 })
      .references(() => presets.id, { onDelete: "cascade" })
      .notNull(),
    label: varchar("label", { length: 100 }).notNull(),
    value: text("value").notNull(),
    illustration: jsonb("illustration").$type<PresetIllustration>().notNull(),
    promptModifier: text("prompt_modifier").notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("preset_options_preset_id_value_unique").on(
      table.presetId,
      table.value,
    ),
    index("preset_options_preset_id_sort_order_idx").on(
      table.presetId,
      table.sortOrder,
    ),
  ],
)

export const commands = pgTable(
  "commands",
  {
    id: varchar("id", { length: 100 }).primaryKey(),
    name: varchar("name", { length: 100 }).notNull(),
    promptModifier: text("prompt_modifier").notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    enabled: boolean("enabled").default(true).notNull(),
    ...timestamps,
  },
  (table) => [uniqueIndex("commands_name_unique").on(table.name)],
)

export const skills = pgTable(
  "skills",
  {
    id: varchar("id", { length: 100 }).primaryKey(),
    name: varchar("name", { length: 50 }).notNull(),
    description: text("description").notNull(),
    instructions: text("instructions").notNull(),
    isDefault: boolean("is_default").default(false).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    enabled: boolean("enabled").default(true).notNull(),
    ...timestamps,
  },
  (table) => [uniqueIndex("skills_name_unique").on(table.name)],
)

export const assetVariants = pgTable(
  "asset_variants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    assetId: uuid("asset_id")
      .references(() => assets.id, { onDelete: "cascade" })
      .notNull(),
    type: varchar("type", { length: 50 }).notNull().$type<AssetVariantType>(),
    storageKey: varchar("storage_key", { length: 255 }).notNull(),
    url: text("url").notNull(),
    metadata: jsonb("metadata").$type<AssetMetadata>(),
    size: integer("size").notNull(),
    status: varchar("status", { length: 50 }).notNull().$type<AssetStatus>(),
    blurhash: text("blurhash"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("asset_variants_asset_id_type_unique").on(
      table.assetId,
      table.type,
    ),
  ],
)

export const memories = pgTable(
  "memories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    userId: text("user_id")
      .references(() => user.id, { onDelete: "cascade" })
      .notNull(),
    content: text("content").notNull(),
    scope: varchar("scope", { length: 50 }).notNull().$type<MemoryScope>(),
    loadingPolicy: varchar("loading_policy", { length: 50 })
      .notNull()
      .$type<MemoryLoadingPolicy>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("memories_project_id_loading_policy_idx").on(
      table.projectId,
      table.loadingPolicy,
    ),
    index("memories_user_id_loading_policy_idx").on(
      table.userId,
      table.loadingPolicy,
    ),
    index("memories_last_used_at_idx").on(table.lastUsedAt),
  ],
)

export const feedbacks = pgTable(
  "feedbacks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .references(() => user.id, { onDelete: "cascade" })
      .notNull(),
    projectId: uuid("project_id").references(() => projects.id, {
      onDelete: "set null",
    }),
    type: varchar("type", { length: 50 }).notNull().$type<FeedbackType>(),
    content: text("content").notNull(),
    status: varchar("status", { length: 50 })
      .default("open")
      .notNull()
      .$type<FeedbackStatus>(),
    metadata: jsonb("metadata").$type<FeedbackMetadata>(),
    ...timestamps,
  },
  (table) => [
    index("feedbacks_user_id_idx").on(table.userId),
    index("feedbacks_type_status_created_at_idx").on(
      table.type,
      table.status,
      table.createdAt,
    ),
  ],
)

export const modelPreferences = pgTable(
  "model_preferences",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id").references(() => projects.id, {
      onDelete: "cascade",
    }),
    type: varchar("type", { length: 50 })
      .notNull()
      .$type<ModelPreferenceType>(),
    key: varchar("key", { length: 100 }).notNull().$type<ModelPreferenceKey>(),
    modelId: varchar("model_id", { length: 50 })
      .references(() => llmModels.id, { onDelete: "cascade" })
      .notNull(),
    parameters: jsonb("parameters")
      .$type<ModelPreferenceParameters>()
      .default({})
      .notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("model_preferences_system_key_unique")
      .on(table.key)
      .where(sql`${table.projectId} is null`),
    uniqueIndex("model_preferences_project_id_key_unique")
      .on(table.projectId, table.key)
      .where(sql`${table.projectId} is not null`),
    index("model_preferences_project_id_idx").on(table.projectId),
  ],
)

// Type exports for use in app
export type Project = typeof projects.$inferSelect
export type FileNode = typeof fileNodes.$inferSelect
export type FileNodeContent = typeof fileNodeContents.$inferSelect
export type FileNodeContentChunk = typeof fileNodeContentChunks.$inferSelect
export type GenerationRequest = typeof generationRequests.$inferSelect
export type Conversation = typeof conversations.$inferSelect
export type Message = typeof messages.$inferSelect
export type ChatMessageRole = (typeof chatMessageRoleEnum.enumValues)[number]
export type LlmModel = typeof llmModels.$inferSelect
export type ModelParameter = typeof modelParameters.$inferSelect
export type ParameterOption = typeof parameterOptions.$inferSelect
export type ModelAndParameter = typeof modelsAndParameters.$inferSelect
export type ModelAndParameterOption =
  typeof modelsAndParameterOptions.$inferSelect
export type LlmVendor = typeof llmVendors.$inferSelect
export type LlmVendorAndModel = typeof llmVendorsAndModels.$inferSelect
export type LlmVendorModelParameterOverride =
  typeof llmVendorModelParameterOverrides.$inferSelect
export type Checkpoint = typeof checkpoints.$inferSelect
export type ContextArtifact = typeof artifacts.$inferSelect
export type Asset = typeof assets.$inferSelect
export type AssetVariant = typeof assetVariants.$inferSelect
export type OrganizationWallet = typeof organizationWallets.$inferSelect
export type BillingReservation = typeof billingReservations.$inferSelect
export type BillingLedgerEntry = typeof billingLedger.$inferSelect
export type PromoLink = typeof promoLinks.$inferSelect
export type UserAndGrantedCredit = typeof userAndGrantedCredits.$inferSelect
export type BillingReservationStatus =
  (typeof billingReservationStatusEnum.enumValues)[number]
export type BillingLedgerKind =
  (typeof billingLedgerKindEnum.enumValues)[number]
export type VideoComposition = typeof videoCompositions.$inferSelect
export type VideoTrack = typeof videoTracks.$inferSelect
export type VideoClip = typeof videoClips.$inferSelect
export type VideoRenderJob = typeof videoRenderJobs.$inferSelect
export type VideoRenderJobStatus =
  (typeof videoRenderJobStatusEnum.enumValues)[number]
export type Template = typeof templates.$inferSelect
export type PendingFileOperation = typeof pendingFileOperations.$inferSelect
export type ConversationAgentRun = typeof conversationAgentRuns.$inferSelect
export type Preset = typeof presets.$inferSelect
export type PresetOption = typeof presetOptions.$inferSelect
export type Command = typeof commands.$inferSelect
export type Skill = typeof skills.$inferSelect
export type Feedback = typeof feedbacks.$inferSelect
export type ModelPreference = typeof modelPreferences.$inferSelect
