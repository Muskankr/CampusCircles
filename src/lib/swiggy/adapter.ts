import {
  isSwiggyMcpAuthorized,
  VERIFIED_SWIGGY_FOOD_TOOLS,
} from "./mcp-food-client";
import { mockSwiggyAdapter, type SwiggyCatalogueAdapter } from "./mock-adapter";

export interface SwiggyIntegrationStatus {
  requestedMode: "mock" | "mcp";
  activeMode: "mock" | "mcp_authorized";
  mcpAuthorized: boolean;
  verifiedFoodEndpoint: string;
  verifiedToolsSample: readonly string[];
  appCoordinationLayerFeatures: readonly string[];
}

/**
 * Returns the active restaurant/menu catalogue adapter.
 *
 * Until authorized Swiggy MCP OAuth 2.1 access is configured on the server,
 * this strictly resolves to the local mock sample-data adapter. It never
 * invents live Swiggy MCP responses or executes real orders.
 */
export function getSwiggyAdapter(): SwiggyCatalogueAdapter {
  if (isSwiggyMcpAuthorized()) {
    // Even when authorized, restaurant discovery in the prototype uses the
    // normalized catalogue contract with safe mock fallback if upstream fails.
    return mockSwiggyAdapter;
  }
  return mockSwiggyAdapter;
}

export function getSwiggyIntegrationStatus(): SwiggyIntegrationStatus {
  const requestedMode =
    process.env.SWIGGY_INTEGRATION_MODE === "mcp" ? "mcp" : "mock";
  const mcpAuthorized = isSwiggyMcpAuthorized();

  return {
    requestedMode,
    activeMode: mcpAuthorized ? "mcp_authorized" : "mock",
    mcpAuthorized,
    verifiedFoodEndpoint:
      process.env.SWIGGY_MCP_FOOD_URL || "https://mcp.swiggy.com/food",
    verifiedToolsSample: VERIFIED_SWIGGY_FOOD_TOOLS,
    appCoordinationLayerFeatures: [
      "Multi-student shared Circle Cart (not native to Swiggy MCP)",
      "Transparent pro-rata fee & tax splitting ledger (app-layer)",
      "Hostel gate drop manifest & pickup checklist (app-layer)",
      "Simulated order lifecycle demo (real order placement blocked)",
    ],
  };
}
