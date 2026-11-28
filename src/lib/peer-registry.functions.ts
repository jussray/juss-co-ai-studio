import { createServerFn } from "@tanstack/react-start";
import { readRegistry } from "./peer-registry";

export const checkPeerRegistry = createServerFn({ method: "GET" })
  .handler(() => readRegistry());
