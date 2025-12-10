const { SellingPartnerApiAuth } = require('@sp-api-sdk/auth');
const { OrdersApiClient } = require('@sp-api-sdk/orders-api-v0');
const { FbaInventoryApiClient } = require('@sp-api-sdk/fba-inventory-api-v1');

export default async function handler(req, res) {
  const auth = new SellingPartnerApiAuth({
    refreshToken: process.env.REFRESH_TOKEN,
  });

  try {
    const accessToken = await auth.getAccessToken();
    const ordersClient = new OrdersApiClient({
      authenticationDetails: { type: 'access_token', accessToken },
      region: 'na'
    });
    const inventoryClient = new FbaInventoryApiClient({
      authenticationDetails: { type: 'access_token', accessToken },
      region: 'na'
    });

    const orders = await ordersClient.getOrders({
      marketplaceIds: ['ATVPDKIKX0DER'],
      createdAfter: '2025-10-01'
    });

    const inventory = await inventoryClient.getInventorySummaries({
      marketplaceIds: ['ATVPDKIKX0DER'],
      granularityType: 'Summary',
      details: true
    });

    const payload = { orders, inventory };

    const groqResp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${process.env.GROQ_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "llama-3.1-70b-versatile",
        messages: [
          { role: "system", content: "Return ONLY valid JSON: {profit30d:number, pricingPower:0-100, reviewTrust:0-100, plan:[{action:string, impact:string}]}" },
          { role: "user", content: JSON.stringify(payload) }
        ]
      })
    });
    const groq = await groqResp.json();
    const result = JSON.parse(groq.choices[0].message.content || "{}");

    res.json(result);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
