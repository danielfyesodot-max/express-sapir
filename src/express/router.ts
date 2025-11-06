import { Router } from "express";
import { config } from "../config";

export const appRouter = Router();

appRouter.use(['/isAlive', '/isalive', '/health'], (_req,res) => {
    res.status(200).send('OK');
})