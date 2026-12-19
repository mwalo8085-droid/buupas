import { NextResponse, type NextRequest } from "next/server";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function badRequest(message: string, details?: unknown): ApiError {
  return new ApiError(400, "invalid_request", message, details);
}

export function unauthorized(message = "Sign in to continue."): ApiError {
  return new ApiError(401, "unauthorized", message);
}

export function forbidden(message = "You do not have access to this resource."): ApiError {
  return new ApiError(403, "forbidden", message);
}

export function notFound(message = "Resource not found."): ApiError {
  return new ApiError(404, "not_found", message);
}

export function conflict(code: string, message: string, details?: unknown): ApiError {
  return new ApiError(409, code, message, details);
}

export function tooManyRequests(message: string, details?: unknown): ApiError {
  return new ApiError(429, "rate_limited", message, details);
}

export function json(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function created(data: unknown): NextResponse {
  return json(data, 201);
}

type RouteContext = { params?: Promise<Record<string, string | string[]>> };

export function api<C extends RouteContext = RouteContext>(
  handler: (request: NextRequest, context: C) => Promise<Response> | Response,
): (request: NextRequest, context: C) => Promise<Response> {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details === undefined ? {} : { details: error.details }),
        },
      },
      { status: error.status },
    );
  }

  console.error("[api] unhandled error", error);
  return NextResponse.json(
    { error: { code: "internal_error", message: "Something went wrong. Please try again." } },
    { status: 500 },
  );
}

export function queryInt(params: URLSearchParams, name: string, fallback: number): number {
  const raw = params.get(name);
  if (raw === null || raw.trim() === "") return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : Number.NaN;
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw badRequest("Request body must be valid JSON.");
  }

  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    throw badRequest("Request body must be a JSON object.");
  }
  return body as Record<string, unknown>;
}

