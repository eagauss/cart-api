import {expect} from "chai";
import request from "supertest";
import app from "../src/app";

describe("POST /cart", () => {
    // Helper functions that wrap supertest HTTP calls to reduce boilerplate in each test
    const post = (body: unknown) =>
        request(app).post("/cart").send(body as object);

    const postRaw = (body: string) =>
        request(app).post("/cart").set("Content-Type", "application/json").send(body);

    // A fully valid cart item used as a base in validation tests.
    // Tests override a single field (e.g. {...validItem, id: ""}) to isolate one validation rule at a time.
    const validItem = {id: "item-1", unitPrice: 10, quantity: 2};

    // Tests that send valid input and verify the API returns correct totals, 
    // correct rounding for simple cases, and the response structure matches expectations.
    describe("successful calculations", () => {
        it("calculates total for a single item", async () => {
            const res = await post({items: [{id: "a", unitPrice: 10, quantity: 2}]});

            expect(res.status).to.equal(200);
            expect(res.body.totalPrice).to.equal(20);
            expect(res.body.items).to.deep.equal([{id: "a", unitPrice: 10, quantity: 2}]);
        });

        it("calculates total for multiple items", async () => {
            const res = await post({
                items: [
                    {id: "apple", unitPrice: 1.5, quantity: 4},
                    {id: "banana", unitPrice: 0.75, quantity: 6},
                ],
            });

            expect(res.status).to.equal(200);
            // Expected: (1.5 * 4) + (0.75 * 6) = 6.00 + 4.50 = 10.50
            expect(res.body.totalPrice).to.equal(10.5);
        });

        it("handles zero unit price", async () => {
            const res = await post({items: [{...validItem, unitPrice: 0}]});

            expect(res.status).to.equal(200);
            expect(res.body.totalPrice).to.equal(0);
        });

        it("handles quantity of 1", async () => {
            const res = await post({items: [{...validItem, unitPrice: 99.99, quantity: 1}]});

            expect(res.status).to.equal(200);
            expect(res.body.totalPrice).to.equal(99.99);
        });

        it("returns items unchanged in the response", async () => {
            const items = [
                {id: "a", unitPrice: 5, quantity: 3},
                {id: "b", unitPrice: 12, quantity: 1},
            ];
            const res = await post({items});

            expect(res.body.items).to.deep.equal(items);
        });
    });

    // Tests that verify the API rounds results correctly to avoid JavaScript IEEE 754 
    // floating-point errors, ensuring financial accuracy for decimal addition and multiplication.
    describe("floating-point precision", () => {
        it("handles the classic 0.1 + 0.2 case", async () => {
            const res = await post({
                items: [
                    {id: "a", unitPrice: 0.1, quantity: 1},
                    {id: "b", unitPrice: 0.2, quantity: 1},
                ],
            });

            // In JavaScript, 0.1 + 0.2 === 0.30000000000000004 due to binary floating-point.
            // The API must round the result so the response is exactly 0.3.
            expect(res.body.totalPrice).to.equal(0.3);
        });

        it("handles decimal multiplication correctly", async () => {
            const res = await post({items: [{id: "a", unitPrice: 19.99, quantity: 3}]});

            // Expected: 19.99 * 3 = 59.97 (without rounding, JS produces 59.96999999999999)
            expect(res.body.totalPrice).to.equal(59.97);
        });

        it("handles very small unit prices", async () => {
            const res = await post({items: [{id: "penny", unitPrice: 0.01, quantity: 100}]});

            expect(res.body.totalPrice).to.equal(1.0);
        });
    });

    // Tests the API rejects requests where the top-level "items" field is missing, 
    // empty, the wrong type, or contains null, ensuring the core request structure is valid.
    describe("validation — items array", () => {
        it("rejects missing items field", async () => {
            const res = await post({});

            expect(res.status).to.equal(400);
            expect(res.body.error).to.be.a("string");
        });

        it("rejects empty items array", async () => {
            const res = await post({items: []});

            expect(res.status).to.equal(400);
            expect(res.body.error).to.be.a("string");
        });

        it("rejects items when it is not an array", async () => {
            const res = await post({items: "not-an-array"});

            expect(res.status).to.equal(400);
        });

        it("rejects items when it is null", async () => {
            const res = await post({items: null});

            expect(res.status).to.equal(400);
        });

        it("rejects a null item inside the array", async () => {
            const res = await post({items: [null]});

            expect(res.status).to.equal(400);
        });
    });

    // Tests the API rejects items which "id" is empty, whitespace-only, 
    // or not a string, enforcing non-empty identification for every cart item.
    describe("validation — item id", () => {
        it("rejects item with empty string id", async () => {
            const res = await post({items: [{...validItem, id: ""}]});

            expect(res.status).to.equal(400);
            expect(res.body.error).to.include("id");
        });

        it("rejects item with whitespace-only id", async () => {
            const res = await post({items: [{...validItem, id: "   "}]});

            expect(res.status).to.equal(400);
            expect(res.body.error).to.include("id");
        });

        it("rejects item with non-string id", async () => {
            const res = await post({items: [{...validItem, id: 123}]});

            expect(res.status).to.equal(400);
            expect(res.body.error).to.include("id");
        });
    });

    // Tests the API rejects items which "unitPrice" is negative, non-numeric, 
    // or Infinity, ensuring only valid finite monetary values are processed.
    describe("validation — item unitPrice", () => {
        it("rejects negative unit price", async () => {
            const res = await post({items: [{...validItem, unitPrice: -5}]});

            expect(res.status).to.equal(400);
            expect(res.body.error).to.include("unitPrice");
        });

        it("rejects non-number unit price", async () => {
            const res = await post({items: [{...validItem, unitPrice: "free"}]});

            expect(res.status).to.equal(400);
            expect(res.body.error).to.include("unitPrice");
        });

        it("rejects Infinity unit price", async () => {
            // 1e999 evaluates to Infinity in JS, but JSON.stringify(Infinity) produces null.
            // So the server receives {"unitPrice": null}, which should still be rejected as invalid.
            const res = await post({items: [{...validItem, unitPrice: 1e999}]});

            expect(res.status).to.equal(400);
        });
    });

    // Tests the API rejects items which "quantity" is zero, negative, 
    // a decimal (noninteger), or non-numeric, enforcing positive integer quantities.
    describe("validation — item quantity", () => {
        it("rejects zero quantity", async () => {
            const res = await post({items: [{...validItem, quantity: 0}]});

            expect(res.status).to.equal(400);
            expect(res.body.error).to.include("quantity");
        });

        it("rejects negative quantity", async () => {
            const res = await post({items: [{...validItem, quantity: -3}]});

            expect(res.status).to.equal(400);
            expect(res.body.error).to.include("quantity");
        });

        it("rejects non-integer quantity", async () => {
            const res = await post({items: [{...validItem, quantity: 1.5}]});

            expect(res.status).to.equal(400);
            expect(res.body.error).to.include("quantity");
        });

        it("rejects non-number quantity", async () => {
            const res = await post({items: [{...validItem, quantity: "two"}]});

            expect(res.status).to.equal(400);
            expect(res.body.error).to.include("quantity");
        });
    });

    // Tests for HTTP code validation: unsupported methods return 404, unknown routes return 404,
    // malformed JSON returns 400, and all responses (success and error) use application/json content type
    describe("HTTP error handling", () => {
        it("returns 404 for GET /cart", async () => {
            const res = await request(app).get("/cart");

            expect(res.status).to.equal(404);
        });

        it("returns 404 for PUT /cart", async () => {
            const res = await request(app).put("/cart").send({items: [validItem]});

            expect(res.status).to.equal(404);
        });

        it("returns 404 for unknown routes", async () => {
            const res = await request(app).get("/unknown");

            expect(res.status).to.equal(404);
            expect(res.body.error).to.equal("Not found");
        });

        it("rejects malformed JSON", async () => {
            const res = await postRaw("{bad json}");

            expect(res.status).to.equal(400);
        });

        it("returns JSON content type on success", async () => {
            const res = await post({items: [validItem]});

            expect(res.headers["content-type"]).to.match(/application\/json/);
        });

        it("returns JSON content type on error", async () => {
            const res = await post({});

            expect(res.headers["content-type"]).to.match(/application\/json/);
        });
    });
});
