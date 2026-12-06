import assert from "node:assert/strict";
import test from "node:test";
import { getSwiggyIntegrationStatus } from "./adapter";
import { callFoodMcpTool } from "./mcp-food-client";

test("callFoodMcpTool blocks place_food_order and confirm_order unconditionally", async () => {
  const res1 = await callFoodMcpTool("place_food_order", { paymentMethod: "COD" });
  assert.equal(res1.ok, false);
  assert.equal(res1.errorCode, "BLOCKED_TOOL");

  const res2 = await callFoodMcpTool("confirm_order", {});
  assert.equal(res2.ok, false);
  assert.equal(res2.errorCode, "BLOCKED_TOOL");
});

test("callFoodMcpTool returns OAUTH_NOT_CONFIGURED when token is missing", async () => {
  const prevMode = process.env.SWIGGY_INTEGRATION_MODE;
  const prevToken = process.env.SWIGGY_MCP_ACCESS_TOKEN;
  delete process.env.SWIGGY_INTEGRATION_MODE;
  delete process.env.SWIGGY_MCP_ACCESS_TOKEN;

  try {
    const res = await callFoodMcpTool("search_restaurants", { query: "biryani" });
    assert.equal(res.ok, false);
    assert.equal(res.errorCode, "OAUTH_NOT_CONFIGURED");

    const status = getSwiggyIntegrationStatus();
    assert.equal(status.activeMode, "mock");
    assert.equal(status.mcpAuthorized, false);
  } finally {
    if (prevMode !== undefined) process.env.SWIGGY_INTEGRATION_MODE = prevMode;
    if (prevToken !== undefined) process.env.SWIGGY_MCP_ACCESS_TOKEN = prevToken;
  }
});
