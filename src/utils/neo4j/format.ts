import neo4j, { QueryResult } from 'neo4j-driver';
import { ConflictError } from '../errors';

export function toPlain(value: any): any {
    if (neo4j.isInt(value)) return value.toNumber();
    if (Array.isArray(value)) return value.map(toPlain);
    if (value && typeof value === 'object') {
        const out: Record<string, any> = {};
        for (const [k, v] of Object.entries(value)) out[k] = toPlain(v);
        return out;
    }
    return value;
}

export const mapFirstColumn = <T = any>(res: QueryResult): T[] => res.records.map((r) => toPlain(r.get(0))) as T[];

export const mapCount = (res: QueryResult): number => {
    const v = res.records[0]?.get(0);
    return neo4j.isInt(v) ? v.toNumber() : Number(v ?? 0);
};

export function escapeLucene(term: string): string {
    return term.replace(/([+\-!(){}\[\]^"~*?:\\/]|&&|\|\|)/g, '\\$1');
}

export function mapConstraintError(e: any) {
    const code = e?.code;
    if (code?.includes('ConstraintValidationFailed')) {
        if (/\bemail\b/i.test(e.message)) {
            throw new ConflictError('Unique constraint violation on: email', { field: 'email' });
        }
        if (/\bgenesisId\b/i.test(e.message)) {
            throw new ConflictError('Unique constraint violation on: genesisId', { field: 'genesisId' });
        }
        throw new ConflictError('Unique constraint violation', {});
    }
    throw e;
}

export function asInt(value: any): number {
    return typeof value?.toNumber === 'function' ? value.toNumber() : Number(value ?? 0);
}

export function getFirst<RecordType = any>(records: RecordType[] | undefined): RecordType | undefined {
    return records && records.length ? records[0] : undefined;
}
