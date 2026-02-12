# Cart API

REST API that calculates shopping cart totals. Built with Express and TypeScript, tested with Mocha and Supertest.

## Prerequisites

- [Node.js](https://nodejs.org/) v18 or higher (includes npm)

## Setup

```bash
npm install
```

## Running the server

```bash
npm start
```

The server starts on `http://localhost:3000`. Set the `PORT` environment variable to use a different port:

```bash
PORT=4000 npm start
```

## Running the tests

```bash
npm test
```

Test framework: **Mocha** (runner) + **Chai** (assertions) + **Supertest** (HTTP)

## API

### POST /cart

**Request:**

```json
{
  "items": [
    {
      "id": "apple",
      "unitPrice": 1.50,
      "quantity": 4
    },
    {
      "id": "banana",
      "unitPrice": 0.75,
      "quantity": 6
    }
  ]
}
```

**Response (200):**

```json
{
  "items": [
    {
      "id": "apple",
      "unitPrice": 1.5,
      "quantity": 4
    },
    {
      "id": "banana",
      "unitPrice": 0.75,
      "quantity": 6
    }
  ],
  "totalPrice": 10.5
}
```

**Validation rules:**

| Field       | Type   | Rules                     |
|-------------|--------|---------------------------|
| `id`        | string | Non-empty, non-whitespace |
| `unitPrice` | number | Finite, >= 0              |
| `quantity`  | number | Positive integer          |

Invalid requests return `400` with an error message:

```json
{
  "error": "items[0]: invalid unitPrice"
}
```
