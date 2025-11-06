import cors from 'cors';
import { once } from 'events';
import express from 'express';
import helmet from 'helmet';
import http from 'http';
import { errorMiddleware } from '../utils/express/error';
import { appRouter } from './router';
import { logger } from '../utils/logger';
import { loggerMiddleware } from '../utils/logger/middleware';

export class Server {
    private app: express.Application;
    private http?: http.Server;

    constructor(private port: number) {
        this.app = Server.createExpressApp();
    }

    static createExpressApp() {
        const app = express();

        app.use(helmet());
        app.use(express.json());
        app.use(express.urlencoded({extended: true}));
        app.use(
            cors({})
        )
        app.use(loggerMiddleware);

        app.use(appRouter);

        app.use(errorMiddleware);

        return app;
    }

    async start() {
        this.http = this.app.listen(this.port);
        await once(this.http, 'listening');
        logger.info(`Express server started on port ${this.port}`);
    }
}