import { createServerFn } from "@tanstack/react-start";
import { readCatalog } from "./jusspay-catalog";

export const checkBillingCatalog = createServerFn({ method: "GET" })
  .handler(() => readCatalog());
