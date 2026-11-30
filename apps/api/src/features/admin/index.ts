import { Elysia } from "elysia"
import { z } from "zod"
import { adminMiddleware } from "@/lib/admin-middleware"
import * as adminService from "./service"
import {
  createCategorySchema,
  createModelSchema,
  createModelVendorBindingSchema,
  createParameterOptionSchema,
  createParameterSchema,
  catalogIdSchema,
  createVendorSchema,
  replaceCategoriesSchema,
  replaceModelParametersSchema,
  updateModelSchema,
  updateModelVendorBindingSchema,
  updateParameterOptionSchema,
  updateParameterSchema,
  updateVendorSchema,
  upsertVendorOptionMapSchema,
  upsertVendorParameterMapSchema,
} from "../models/schema"
import { createCommandSchema, updateCommandSchema } from "../command/schema"
import {
  createContentCategorySchema,
  updateContentCategorySchema,
} from "../content-categories/schema"
import {
  replaceSkillCategoriesSchema,
  updateSkillSchema,
} from "../skills/schema"
import {
  createPromoLinkSchema,
  updatePromoLinkSchema,
} from "../promo-links/schema"

export const adminRoutes = new Elysia({ prefix: "/admin" })
  .use(adminMiddleware)
  .get("/categories", () => adminService.listCategories())
  .post("/categories", ({ body }) => adminService.createCategory(body), {
    body: createCategorySchema,
  })
  .delete(
    "/categories/:id",
    ({ params }) => adminService.deleteCategory(params.id),
    {
      params: z.object({ id: catalogIdSchema }),
    },
  )
  .get("/models", () => adminService.listModels())
  .post("/models", ({ body }) => adminService.createModel(body), {
    body: createModelSchema,
  })
  .get("/models/:id", ({ params }) => adminService.getModel(params.id), {
    params: z.object({ id: z.string().min(1) }),
  })
  .patch(
    "/models/:id",
    ({ params, body }) => adminService.updateModel(params.id, body),
    {
      params: z.object({ id: z.string().min(1) }),
      body: updateModelSchema,
    },
  )
  .delete("/models/:id", ({ params }) => adminService.deleteModel(params.id), {
    params: z.object({ id: z.string().min(1) }),
  })
  .put(
    "/models/:id/categories",
    ({ params, body }) => adminService.replaceModelCategories(params.id, body),
    {
      params: z.object({ id: z.string().min(1) }),
      body: replaceCategoriesSchema,
    },
  )
  .get(
    "/models/:id/parameters",
    ({ params }) => adminService.listModelParameters(params.id),
    {
      params: z.object({ id: z.string().min(1) }),
    },
  )
  .put(
    "/models/:id/parameters",
    ({ params, body }) => adminService.replaceModelParameters(params.id, body),
    {
      params: z.object({ id: z.string().min(1) }),
      body: replaceModelParametersSchema,
    },
  )
  .post(
    "/models/:id/vendors",
    ({ params, body }) =>
      adminService.createModelVendorBinding(params.id, body),
    {
      params: z.object({ id: z.string().min(1) }),
      body: createModelVendorBindingSchema,
    },
  )
  .patch(
    "/models/:id/vendors/:vendorId",
    ({ params, body }) =>
      adminService.updateModelVendorBinding(params.id, params.vendorId, body),
    {
      params: z.object({ id: z.string().min(1), vendorId: catalogIdSchema }),
      body: updateModelVendorBindingSchema,
    },
  )
  .delete(
    "/models/:id/vendors/:vendorId",
    ({ params }) =>
      adminService.deleteModelVendorBinding(params.id, params.vendorId),
    {
      params: z.object({ id: z.string().min(1), vendorId: catalogIdSchema }),
    },
  )
  .get("/vendors", () => adminService.listVendors())
  .get("/media-vendor-slugs", () => adminService.listMediaVendorSlugs())
  .post("/vendors", ({ body }) => adminService.createVendor(body), {
    body: createVendorSchema,
  })
  .patch(
    "/vendors/:id",
    ({ params, body }) => adminService.updateVendor(params.id, body),
    {
      params: z.object({ id: catalogIdSchema }),
      body: updateVendorSchema,
    },
  )
  .delete(
    "/vendors/:id",
    ({ params }) => adminService.deleteVendor(params.id),
    {
      params: z.object({ id: catalogIdSchema }),
    },
  )
  .get("/parameters", () => adminService.listParameters())
  .post("/parameters", ({ body }) => adminService.createParameter(body), {
    body: createParameterSchema,
  })
  .get(
    "/parameters/:id",
    ({ params }) => adminService.getParameter(params.id),
    {
      params: z.object({ id: catalogIdSchema }),
    },
  )
  .patch(
    "/parameters/:id",
    ({ params, body }) => adminService.updateParameter(params.id, body),
    {
      params: z.object({ id: catalogIdSchema }),
      body: updateParameterSchema,
    },
  )
  .delete(
    "/parameters/:id",
    ({ params }) => adminService.deleteParameter(params.id),
    {
      params: z.object({ id: catalogIdSchema }),
    },
  )
  .post(
    "/parameters/:id/options",
    ({ params, body }) => adminService.createParameterOption(params.id, body),
    {
      params: z.object({ id: catalogIdSchema }),
      body: createParameterOptionSchema,
    },
  )
  .patch(
    "/parameters/:id/options/:optionId",
    ({ params, body }) =>
      adminService.updateParameterOption(params.id, params.optionId, body),
    {
      params: z.object({ id: catalogIdSchema, optionId: catalogIdSchema }),
      body: updateParameterOptionSchema,
    },
  )
  .delete(
    "/parameters/:id/options/:optionId",
    ({ params }) =>
      adminService.deleteParameterOption(params.id, params.optionId),
    {
      params: z.object({ id: catalogIdSchema, optionId: catalogIdSchema }),
    },
  )
  .put(
    "/parameters/:id/options/:optionId/vendors/:vendorId",
    ({ params, body }) =>
      adminService.upsertVendorOptionMapping(
        params.id,
        params.optionId,
        params.vendorId,
        body,
      ),
    {
      params: z.object({
        id: catalogIdSchema,
        optionId: catalogIdSchema,
        vendorId: catalogIdSchema,
      }),
      body: upsertVendorOptionMapSchema,
    },
  )
  .delete(
    "/parameters/:id/options/:optionId/vendors/:vendorId",
    ({ params }) =>
      adminService.deleteVendorOptionMapping(
        params.id,
        params.optionId,
        params.vendorId,
      ),
    {
      params: z.object({
        id: catalogIdSchema,
        optionId: catalogIdSchema,
        vendorId: catalogIdSchema,
      }),
    },
  )
  .put(
    "/parameters/:id/vendors/:vendorId",
    ({ params, body }) =>
      adminService.upsertVendorParameterMapping(
        params.id,
        params.vendorId,
        body,
      ),
    {
      params: z.object({ id: catalogIdSchema, vendorId: catalogIdSchema }),
      body: upsertVendorParameterMapSchema,
    },
  )
  .delete(
    "/parameters/:id/vendors/:vendorId",
    ({ params }) =>
      adminService.deleteVendorParameterMapping(params.id, params.vendorId),
    {
      params: z.object({ id: catalogIdSchema, vendorId: catalogIdSchema }),
    },
  )
  .get("/commands", () => adminService.listCommands())
  .post("/commands", ({ body }) => adminService.createCommand(body), {
    body: createCommandSchema,
  })
  .get("/commands/:id", ({ params }) => adminService.getCommand(params.id), {
    params: z.object({ id: catalogIdSchema }),
  })
  .patch(
    "/commands/:id",
    ({ params, body }) => adminService.updateCommand(params.id, body),
    {
      params: z.object({ id: catalogIdSchema }),
      body: updateCommandSchema,
    },
  )
  .delete(
    "/commands/:id",
    ({ params }) => adminService.deleteCommand(params.id),
    {
      params: z.object({ id: catalogIdSchema }),
    },
  )
  .post(
    "/catalog/sync",
    ({ body }) => adminService.syncCatalogData(body.mode),
    {
      body: z.object({
        mode: z.enum(["populate", "overwrite"]),
      }),
    },
  )
  .get("/content-categories", () => adminService.listContentCategories())
  .post(
    "/content-categories",
    ({ body }) => adminService.createContentCategory(body),
    {
      body: createContentCategorySchema,
    },
  )
  .get(
    "/content-categories/:id",
    ({ params }) => adminService.getContentCategory(params.id),
    {
      params: z.object({ id: z.uuid() }),
    },
  )
  .patch(
    "/content-categories/:id",
    ({ params, body }) => adminService.updateContentCategory(params.id, body),
    {
      params: z.object({ id: z.uuid() }),
      body: updateContentCategorySchema,
    },
  )
  .delete(
    "/content-categories/:id",
    ({ params }) => adminService.deleteContentCategory(params.id),
    {
      params: z.object({ id: z.uuid() }),
    },
  )
  .get("/skills", () => adminService.listSkills())
  .get("/skills/:id", ({ params }) => adminService.getSkill(params.id), {
    params: z.object({ id: z.uuid() }),
  })
  .patch(
    "/skills/:id",
    ({ params, body }) => adminService.updateSkill(params.id, body),
    {
      params: z.object({ id: z.uuid() }),
      body: updateSkillSchema,
    },
  )
  .delete("/skills/:id", ({ params }) => adminService.deleteSkill(params.id), {
    params: z.object({ id: z.uuid() }),
  })
  .put(
    "/skills/:id/categories",
    ({ params, body }) => adminService.replaceSkillCategories(params.id, body),
    {
      params: z.object({ id: z.uuid() }),
      body: replaceSkillCategoriesSchema,
    },
  )
  .get("/promo-links", () => adminService.listPromoLinks())
  .post(
    "/promo-links",
    ({ body, user }) => adminService.createPromoLink(body, user.id),
    {
      body: createPromoLinkSchema,
    },
  )
  .patch(
    "/promo-links/:id",
    ({ params, body }) => adminService.updatePromoLink(params.id, body),
    {
      params: z.object({ id: z.uuid() }),
      body: updatePromoLinkSchema,
    },
  )
  .delete(
    "/promo-links/:id",
    ({ params }) => adminService.deletePromoLink(params.id),
    {
      params: z.object({ id: z.uuid() }),
    },
  )
  .post(
    "/credits/grant",
    ({ body, user }) => adminService.grantAdminCredits(body, user.id),
    {
      body: adminService.grantAdminCreditsSchema,
    },
  )
  .get(
    "/db-stats",
    ({ query }) =>
      adminService.getDatabaseStats({
        limit: query.limit,
        sortBy: query.sortBy,
      }),
    {
      query: z.object({
        limit: z.coerce.number().int().min(1).max(100).optional(),
        sortBy: z
          .enum(["total_exec_time", "mean_exec_time", "max_exec_time", "calls"])
          .optional(),
      }),
    },
  )
  .post("/db-stats/reset", () => adminService.resetDatabaseStats())
