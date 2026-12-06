/**
 * Server-side Swiggy Food MCP Client Boundary
 *
 * Verified against official Swiggy Builders Club documentation:
 *   Endpoint: https://mcp.swiggy.com/food (Streamable HTTP, stateless JSON-RPC 2.0)
 *   Auth: OAuth 2.1 with PKCE + Dynamic Client Registration (POST /auth/register)
 *   Verified Food Tools:
 *     - Discover: get_addresses, create_address, delete_address,
 *                 search_restaurants, get_restaurant_menu, search_menu
 *     - Cart:     get_food_cart, update_food_cart, flush_food_cart,
 *                 fetch_food_coupons, apply_food_coupon
 *     - Payment:  get_payment_options, check_payment_status, confirm_order
 *     - Order:    place_food_order (BLOCKED in prototype by safety guard)
 *     - Track:    get_food_orders, get_food_order_details,
 *                 track_food_order, get_food_delivery_status
 *     - Support:  report_error
 *
 * Limitations enforced here:
 *   1. Local menu caching (15 min TTL) to avoid gateway 429 / JSON-RPC -32000 caps.
 *   2. Tracking poll guard (>= 10s between track_food_order / get_food_delivery_status).
 *   3. Hard block on `place_food_order` so prototype never places real food orders.
 */

export const VERIFIED_SWIGGY_FOOD_TOOLS = [
  "get_addresses",
  "search_restaurants",
  "get_restaurant_menu",
  "search_menu",
  "get_food_cart",
  "update_food_cart",
  "flush_food_cart",
  "fetch_food_coupons",
  "apply_food_coupon",
  "get_payment_options",
  "track_food_order",
  "get_food_delivery_status",
] as const;

export type VerifiedSwiggyFoodTool = (typeof VERIFIED_SWIGGY_FOOD_TOOLS)[number];

export interface McpToolCallResult<T = unknown> {
  ok: boolean;
  data?: T;
  errorCode?: "OAUTH_NOT_CONFIGURED" | "BLOCKED_TOOL" | "RATE_LIMITED" | "UPSTREAM_ERROR";
  message?: string;
}

const MENU_CACHE_TTL_MS = 15 * 60 * 1000;
const TRACK_MIN_INTERVAL_MS = 10 * 1000;

const memoryMenuCache = new Map<string, { payload: unknown; expiresAt: number }>();
let lastTrackCallAt = 0;

export function isSwiggyMcpAuthorized(): boolean {
  return Boolean(
    process.env.SWIGGY_INTEGRATION_MODE === "mcp" &&
      process.env.SWIGGY_MCP_ACCESS_TOKEN?.trim(),
  );
}

export async function callFoodMcpTool<T = unknown>(
  toolName: string,
  args: Record<string, unknown>,
): Promise<McpToolCallResult<T>> {
  if (toolName === "place_food_order" || toolName === "confirm_order") {
    return {
      ok: false,
      errorCode: "BLOCKED_TOOL",
      message:
        "Real order placement is disabled in Campus Circles prototype mode.",
    };
  }

  const token = process.env.SWIGGY_MCP_ACCESS_TOKEN?.trim();
  if (!token || process.env.SWIGGY_INTEGRATION_MODE !== "mcp") {
    return {
      ok: false,
      errorCode: "OAUTH_NOT_CONFIGURED",
      message:
        "Authorized Swiggy MCP OAuth token not configured; using mock sample catalogue.",
    };
  }

  if (
    toolName === "track_food_order" ||
    toolName === "get_food_delivery_status"
  ) {
    const now = Date.now();
    if (now - lastTrackCallAt < TRACK_MIN_INTERVAL_MS) {
      return {
        ok: false,
        errorCode: "RATE_LIMITED",
        message: "Swiggy MCP tracking polls are capped at >=10s intervals.",
      };
    }
    lastTrackCallAt = now;
  }

  if (toolName === "get_restaurant_menu" && typeof args.restaurantId === "string") {
    const cached = memoryMenuCache.get(args.restaurantId);
    if (cached && cached.expiresAt > Date.now()) {
      return { ok: true, data: cached.payload as T };
    }
  }

  const endpoint = process.env.SWIGGY_MCP_FOOD_URL || "https://mcp.swiggy.com/food";

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: `cc_${Date.now()}`,
        method: "tools/call",
        params: {
          name: toolName,
          arguments: args,
        },
      }),
    });

    if (res.status === 429) {
      return {
        ok: false,
        errorCode: "RATE_LIMITED",
        message: "Swiggy MCP gateway rate limit reached (429).",
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        errorCode: "UPSTREAM_ERROR",
        message: `Swiggy MCP HTTP ${res.status}`,
      };
    }

    const rpc = (await res.json()) as {
      result?: T;
      error?: { code?: number; message?: string };
    };

    if (rpc.error) {
      return {
        ok: false,
        errorCode: rpc.error.code === -32000 ? "RATE_LIMITED" : "UPSTREAM_ERROR",
        message: rpc.error.message ?? "Swiggy MCP tool returned an error.",
      };
    }

    if (
      toolName === "get_restaurant_menu" &&
      typeof args.restaurantId === "string" &&
      rpc.result !== undefined
    ) {
      memoryMenuCache.set(args.restaurantId, {
        payload: rpc.result,
        expiresAt: Date.now() + MENU_CACHE_TTL_MS,
      });
    }

    return { ok: true, data: rpc.result };
  } catch (err) {
    return {
      ok: false,
      errorCode: "UPSTREAM_ERROR",
      message: err instanceof Error ? err.message : "Network error contacting Swiggy MCP.",
    };
  }
}
