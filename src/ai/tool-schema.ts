import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { FinalAnswerSchema } from "./contracts";
import type { AiTool } from "./tools/types";

/**
 * zod → JSON Schema for Claude's strict tools and structured output.
 *
 * Strict mode accepts a subset of JSON Schema. Like the SDK helpers, we send a simplified schema
 * and keep validating with the full zod schema after the call:
 *  - every object gets `additionalProperties: false` and a `required` list;
 *  - numeric, string and array-size constraints are removed and written into the description,
 *    so the model still sees them (zod enforces them anyway);
 *  - `oneOf` becomes `anyOf`; `$schema` and unsupported string formats are dropped.
 * Optional and defaulted fields stay out of `required` (io: "input"), so the model may omit them.
 */

type JsonSchema = Record<string, unknown>;

/** Removed from the wire schema and restated in the description. */
const DESCRIBED_CONSTRAINTS = [
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "multipleOf",
  "minLength",
  "maxLength",
  "maxItems",
] as const;

/** Removed without a word: a regex, or keys with no meaning for the model. */
const DROPPED_KEYS = ["$schema", "pattern", "contentEncoding", "contentMediaType", "propertyNames"] as const;

/** String formats strict mode supports. */
const SUPPORTED_FORMATS = new Set([
  "date-time",
  "time",
  "date",
  "duration",
  "email",
  "hostname",
  "uri",
  "ipv4",
  "ipv6",
  "uuid",
]);

/** Sub-schema keywords to walk into. */
const SCHEMA_MAPS = ["properties", "$defs", "definitions"] as const;
const SCHEMA_LISTS = ["anyOf", "allOf", "prefixItems"] as const;

function isSchema(value: unknown): value is JsonSchema {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** zod's integer bounds (±2^53−1) say nothing useful; leave them out of the description. */
function isMeaningful(value: unknown): boolean {
  return typeof value !== "number" || Math.abs(value) < Number.MAX_SAFE_INTEGER;
}

function strictify(schema: JsonSchema, path: string): JsonSchema {
  const out: JsonSchema = {};
  const stated: string[] = [];

  for (const [key, value] of Object.entries(schema)) {
    if ((DROPPED_KEYS as readonly string[]).includes(key)) continue;
    if ((DESCRIBED_CONSTRAINTS as readonly string[]).includes(key)) {
      if (isMeaningful(value)) stated.push(`${key}: ${JSON.stringify(value)}`);
      continue;
    }
    if (key === "minItems" && typeof value === "number" && value > 1) {
      stated.push(`minItems: ${value}`);
      continue;
    }
    if (key === "format" && typeof value === "string" && !SUPPORTED_FORMATS.has(value)) continue;
    if (key === "additionalProperties") continue; // set below for every object
    if (key === "oneOf") {
      out.anyOf = (value as unknown[]).map((item, i) => strictify(item as JsonSchema, `${path}.oneOf[${i}]`));
      continue;
    }
    if ((SCHEMA_MAPS as readonly string[]).includes(key) && isSchema(value)) {
      out[key] = Object.fromEntries(
        Object.entries(value).map(([name, sub]) => [name, strictify(sub as JsonSchema, `${path}.${name}`)]),
      );
      continue;
    }
    if ((SCHEMA_LISTS as readonly string[]).includes(key) && Array.isArray(value)) {
      out[key] = value.map((item, i) => strictify(item as JsonSchema, `${path}.${key}[${i}]`));
      continue;
    }
    if (key === "items" && isSchema(value)) {
      out.items = strictify(value, `${path}[]`);
      continue;
    }
    out[key] = value;
  }

  if (schema.type === "object" || "properties" in schema) {
    if (schema.additionalProperties !== undefined && schema.additionalProperties !== false) {
      // A record (arbitrary keys) cannot be expressed in strict mode: fail loudly, at test time.
      throw new Error(`Strict schemas need fixed keys; ${path} allows arbitrary keys`);
    }
    out.additionalProperties = false;
    out.required = Array.isArray(schema.required) ? schema.required : [];
    out.properties ??= {};
  }

  if (stated.length > 0) {
    const note = `(${stated.join(", ")})`;
    out.description = typeof out.description === "string" ? `${out.description} ${note}` : note;
  }
  return out;
}

/** The strict JSON Schema of a zod object, as the model sees its input. */
export function toStrictJsonSchema(schema: z.ZodType, name = "schema"): JsonSchema {
  return strictify(z.toJSONSchema(schema, { io: "input" }) as JsonSchema, name);
}

/** One registry entry as a Claude tool. The same zod schema validates the input after the call. */
export function toAnthropicTool(tool: AiTool): Anthropic.Beta.Messages.BetaTool {
  return {
    name: tool.name,
    description: tool.description,
    input_schema: toStrictJsonSchema(tool.input, tool.name) as Anthropic.Beta.Messages.BetaTool.InputSchema,
    strict: true,
  };
}

/** Shape of the model's final message (output_config.format). */
export const FINAL_ANSWER_JSON_SCHEMA = toStrictJsonSchema(FinalAnswerSchema, "final_answer");
