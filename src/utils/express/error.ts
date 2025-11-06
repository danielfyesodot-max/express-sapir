import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { fromZodError } from 'zod-validation-error';
import { ServiceError } from '../errors';

export const errorMiddleware = (error: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof ServiceError) {
        const payload: any = {
            type: error.name,
            message: error.message,
        };
        if ((error as any).metadata) payload.metadata = (error as any).metadata;
        res.status(error.code).send(payload);
        return;
    }

    const neo4jCode: string | undefined = (error as any)?.code;
    if (neo4jCode && typeof neo4jCode === 'string' && neo4jCode.includes('ConstraintValidationFailed')) {
        const msg = (error as any)?.message || '';
        let fields: string[] = [];
        if (/employee_email_unique/i.test(msg)) fields.push('email');
        if (/employee_genesis_unique/i.test(msg)) fields.push('genesisId');
        if (/employee_id_unique/i.test(msg)) fields.push('employeeId');

        if (!fields.length) {
            if (/email/i.test(msg)) fields.push('email');
            if (/genesisId/i.test(msg)) fields.push('genesisId');
            if (/employeeId/i.test(msg)) fields.push('employeeId');
        }

        res.status(409).send({
            type: 'ConflictError',
            message: `Unique constraint violation${fields.length ? ` on: ${fields.join(', ')}` : ''}`,
            ...(fields.length ? { metadata: { fields } } : {}),
        });
        return;
    }

    if (error instanceof ZodError) {
        res.status(400).send({
            type: error.name,
            message: fromZodError(error).message,
        });
        return;
    }

    res.status(500).send({
        type: error?.name || 'ServerError',
        message: error?.message || 'Unexpected error',
    });
};
