import { Request } from 'express';
import { AnyZodObject, z } from 'zod';
import { createRequest, getByIdRequest, updateRequest } from '../express/relationships/validations';
import { Prettify } from './types';

export const zodMongoObjectId = z.string().regex(/^[0-9a-fA-F]{24}$/, { message: 'Invalid ObjectId' });

export type TypedRequest<T extends AnyZodObject> = Prettify<Request<z.infer<T>['params'], unknown, z.infer<T>['body'], z.infer<T>['query']>>;

export type RelationshipInput = z.infer<typeof createRequest>;
export type RelationshipUpdateInput = z.infer<typeof updateRequest>;
export type RelationshipDocument = z.infer<typeof getByIdRequest>;
