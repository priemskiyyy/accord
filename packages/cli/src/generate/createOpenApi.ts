import type { Failure } from "@priemskiyyy/accord";
import type { Source } from "src/contract/types/Source";
import { createSchemas } from "src/generate/createSchemas";
import { MARK } from "src/generate/MARK";
import { toFields } from "src/generate/toFields";
import type { Json } from "src/generate/types/Json";

const INVALID: Json = {
  type: "object",
  required: ["status", "fields"],
  properties: {
    status: { const: "invalid" },
    fields: { type: "object", additionalProperties: { type: "string" } },
  },
};

const BROKEN: Json = {
  type: "object",
  required: ["status", "code"],
  properties: { status: { const: "broken" }, code: { type: "string" } },
};

const toList = (value: unknown): unknown[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  return value;
};

/** An answer that lies flat beside its status. */
const createFailed = (code: string, data: Json): Json => {
  const { properties, required, ...rest } = data;

  return {
    ...rest,
    type: "object",
    required: ["status", ...toList(required)],
    properties: { status: { const: code }, ...toFields(properties) },
  };
};

const createContent = (schema: Json) => ({
  "application/json": { schema },
});

/** The answers with the same HTTP status are one entry. */
const createResponses = (
  answers: { status: number; code: string; schema: Json }[],
) => {
  const statuses = [...new Set(answers.map(({ status }) => status))].sort(
    (one, other) => one - other,
  );

  return Object.fromEntries(
    statuses.map((status) => {
      const own = new Map(
        answers.flatMap((one) => {
          if (one.status !== status) {
            return [];
          }

          return [[one.code, one.schema]];
        }),
      );

      const [first = {}, ...others] = own.values();

      return [
        `${status}`,
        {
          description: [...own.keys()].join(", "),
          content: createContent(
            others.length === 0 ? first : { oneOf: [first, ...others] },
          ),
        },
      ];
    }),
  );
};

/** The contract for everybody who does not write TypeScript. */
export const createOpenApi = (sources: Source[], title: string) => {
  const schemas = createSchemas();

  const createOne = ({ path, operation }: Source) => {
    const { input, output, fails, needs } = operation;

    const sends = needs.flatMap((guard) => {
      if (guard.sends === null) {
        return [];
      }

      const { name } = guard;

      return [{ name, schema: schemas.add(guard.sends, `${path}.${name}`) }];
    });

    const createAnswer = ({ code, status, data }: Failure) => ({
      status,
      code,
      schema: createFailed(
        code,
        data === null ? {} : schemas.add(data, `${path}.${code}`),
      ),
    });

    const parameters = [
      {
        name: "accord",
        in: "header",
        required: true,
        description: "What the client says to each guard.",
        content: createContent({
          type: "object",
          required: sends.map(({ name }) => name),
          properties: Object.fromEntries(
            sends.map(({ name, schema }) => [name, schema]),
          ),
        }),
      },
    ];

    return {
      post: {
        operationId: path,
        tags: [path.split(".")[0]],
        ...(sends.length > 0 ? { parameters } : {}),
        requestBody: {
          required: true,
          content: createContent(schemas.add(input, `${path}.input`)),
        },
        responses: createResponses([
          {
            status: 200,
            code: "ok",
            schema: {
              type: "object",
              required: ["status", "value"],
              properties: {
                status: { const: "ok" },
                value: schemas.add(output, `${path}.output`),
              },
            },
          },
          ...[...needs.flatMap((guard) => guard.fails), ...fails].map(
            createAnswer,
          ),
          { status: 422, code: "invalid", schema: INVALID },
          { status: 500, code: "broken", schema: BROKEN },
        ]),
      },
    };
  };

  const paths = Object.fromEntries(
    sources.map((source) => [
      `/${source.path.replaceAll(".", "/")}`,
      createOne(source),
    ]),
  );

  const document = {
    openapi: "3.1.0",
    info: { title, version: "1", description: `${MARK}. Do not edit.` },
    paths,
    components: { schemas: schemas.list() },
  };

  return `${JSON.stringify(document, null, 2)}\n`;
};
