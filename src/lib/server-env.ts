import "server-only";
import { type ModelConnection, modelConnection } from "./model-env";

/**
 * Server-only secrets. The "server-only" import makes the build fail if a Client Component ever
 * imports this file, so the model key cannot reach the browser.
 */

/** Read lazily (not at import time) so builds without a key still compile. */
export function getModelConnection(): ModelConnection {
  return modelConnection(process.env);
}
