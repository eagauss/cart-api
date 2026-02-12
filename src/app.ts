import express, {NextFunction, Request, Response} from "express";

interface CartItem {
    id: string;
    unitPrice: number;
    quantity: number;
}

const app = express();
app.use(express.json());

app.use((err: SyntaxError & { status?: number }, _req: Request, res: Response, next: NextFunction) => {
    if (err.status === 400 && "body" in err) {
        return res.status(400).json({error: "Invalid JSON"});
    }
    next(err);
});

app.post("/cart", (req: Request, res: Response) => {
    const {items} = req.body ?? {};

    if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({error: "items must be a non-empty array"});
    }

    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (typeof item?.id !== "string" || item.id.trim() === "") {
            return res.status(400).json({error: `items[${i}]: invalid id`});
        }
        if (typeof item.unitPrice !== "number" || item.unitPrice < 0 || !isFinite(item.unitPrice)) {
            return res.status(400).json({error: `items[${i}]: invalid unitPrice`});
        }
        if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
            return res.status(400).json({error: `items[${i}]: invalid quantity`});
        }
    }

    const totalPrice = Math.round(
        items.reduce((sum: number, item: CartItem) => sum + item.unitPrice * item.quantity, 0) * 100
    ) / 100;

    res.json({items, totalPrice});
});

app.use((_req: Request, res: Response) => {
    res.status(404).json({error: "Not found"});
});

export default app;
