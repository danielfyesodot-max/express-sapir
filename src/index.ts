import mongoose from "mongoose";
import { config } from "./config/index";
import {Server} from "./express/server";
import {logger} from './utils/logger';

const {mongo,service} = config;

const initialzeMongo = async () => {
    logger.info('Connecting to MongoDB...');

    await mongoose.connect(mongo.uri);

    logger.info('Connected to MongoDB');
};

const main = async () => {
    await initialzeMongo();

    const server = new Server(service.port);
    
    await server.start();

    logger.info(`Server is running`);
};

main().catch(logger.error);