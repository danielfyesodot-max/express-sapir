import neo4j, { Driver, ManagedTransaction, QueryResult, Session, Transaction } from 'neo4j-driver';
import { config } from '../../config';
import { logger } from '../logger';

export type TransactionConfig = {
    timeout?: number;
    metadata?: Record<string, any>;
};

export type AccessMode = 'READ' | 'WRITE';

export class Neo4jClient {
    private static instance: Neo4jClient | null = null;

    private driver!: Driver;
    private ready = false;
    private database: string;

    private constructor() {
        this.database = (config.neo4j as any)?.database ?? process.env.NEO4J_DATABASE ?? 'neo4j';
    }

    static getInstance() {
        return this.instance ?? (this.instance = new Neo4jClient());
    }

    async init() {
        if (this.ready) return;

        const { uri, user, password } = config.neo4j;
        this.driver = neo4j.driver(uri, neo4j.auth.basic(user, password));
        await this.driver.verifyConnectivity();
        this.ready = true;

        await this.ensureConstraintsAndIndexes();
    }

    async close() {
        if (!this.ready) return;
        await this.driver.close();
        this.ready = false;
    }

    private session(mode: AccessMode): Session {
        if (!this.ready) {
            throw new Error('Neo4jClient not initialized. Call init() first.');
        }
        return this.driver.session({
            database: this.database,
            defaultAccessMode: mode === 'READ' ? neo4j.session.READ : neo4j.session.WRITE,
        });
    }

    async read<R extends Record<string, any> = Record<string, any>>(
        cypher: string,
        params: Record<string, any> = {},
        txConfig?: TransactionConfig,
    ): Promise<QueryResult<R>> {
        const s = this.session('READ');
        try {
            const res = await s.run(cypher, params, txConfig);
            return res as unknown as QueryResult<R>;
        } finally {
            await s.close();
        }
    }

    async write<R extends Record<string, any> = Record<string, any>>(
        cypher: string,
        params: Record<string, any> = {},
        txConfig?: TransactionConfig,
    ): Promise<QueryResult<R>> {
        const s = this.session('WRITE');
        try {
            const res = await s.run(cypher, params, txConfig);
            return res as unknown as QueryResult<R>;
        } finally {
            await s.close();
        }
    }

    async executeRead<T>(work: (tx: ManagedTransaction) => Promise<T>): Promise<T> {
        const s = this.session('READ');
        try {
            return await s.executeRead(work);
        } finally {
            await s.close();
        }
    }

    async executeWrite<T>(work: (tx: ManagedTransaction) => Promise<T>): Promise<T> {
        const s = this.session('WRITE');
        try {
            return await s.executeWrite(work);
        } finally {
            await s.close();
        }
    }

    async run<R extends Record<string, any> = Record<string, any>>(
        cypher: string,
        params: Record<string, any> = {},
        mode: AccessMode,
        txConfig?: TransactionConfig,
    ): Promise<QueryResult<R>> {
        return mode === 'READ' ? this.read<R>(cypher, params, txConfig) : this.write<R>(cypher, params, txConfig);
    }

    async tx<R>(mode: AccessMode, work: (tx: Transaction) => Promise<R>) {
        const s = this.session(mode);
        try {
            return mode === 'READ' ? await s.readTransaction(work) : await s.writeTransaction(work);
        } finally {
            await s.close();
        }
    }

    async ping(): Promise<boolean> {
        try {
            await this.read('RETURN 1 AS ok');
            return true;
        } catch {
            return false;
        }
    }

    setDatabase(name: string) {
        this.database = name || 'neo4j';
    }
    getDatabase() {
        return this.database;
    }
    isReady() {
        return this.ready;
    }

    private async ensureConstraintsAndIndexes() {
        await this.executeWrite(async (tx) => {
            const stmts = [
                `CREATE CONSTRAINT employee_id_unique IF NOT EXISTS
     FOR (e:Employee) REQUIRE e.employeeId IS UNIQUE`,

                `CREATE CONSTRAINT employee_email_unique IF NOT EXISTS
     FOR (e:Employee) REQUIRE e.email IS UNIQUE`,

                `CREATE CONSTRAINT employee_genesis_unique IF NOT EXISTS
     FOR (e:Employee) REQUIRE e.genesisId IS UNIQUE`,

                `CREATE CONSTRAINT group_id_unique IF NOT EXISTS
     FOR (g:Group) REQUIRE g.groupId IS UNIQUE`,

                `CREATE FULLTEXT INDEX employee_name_ft IF NOT EXISTS
     FOR (e:Employee) ON EACH [e.name]`,

                `CREATE CONSTRAINT rel_reports_id_unique IF NOT EXISTS
     FOR ()-[r:REPORTS_TO]-() REQUIRE r._id IS UNIQUE`,
                `CREATE CONSTRAINT rel_member_id_unique IF NOT EXISTS
     FOR ()-[r:MEMBER_OF]-() REQUIRE r._id IS UNIQUE`,
                `CREATE CONSTRAINT rel_manages_id_unique IF NOT EXISTS
     FOR ()-[r:MANAGES]-() REQUIRE r._id IS UNIQUE`,
                `CREATE CONSTRAINT rel_teammate_id_unique IF NOT EXISTS
     FOR ()-[r:TEAMMATE_OF]-() REQUIRE r._id IS UNIQUE`,

                `CREATE INDEX rel_member_groupId IF NOT EXISTS
     FOR ()-[r:MEMBER_OF]-() ON (r.groupId)`,
                `CREATE INDEX rel_manages_groupId IF NOT EXISTS
     FOR ()-[r:MANAGES]-() ON (r.groupId)`,
                `CREATE INDEX rel_reports_isActive IF NOT EXISTS
     FOR ()-[r:REPORTS_TO]-() ON (r.isActive)`,
                `CREATE INDEX rel_member_isActive IF NOT EXISTS
     FOR ()-[r:MEMBER_OF]-() ON (r.isActive)`,
                `CREATE INDEX rel_manages_isActive IF NOT EXISTS
     FOR ()-[r:MANAGES]-() ON (r.isActive)`,
                `CREATE INDEX rel_teammate_isActive IF NOT EXISTS
     FOR ()-[r:TEAMMATE_OF]-() ON (r.isActive)`,
            ];

            for (const stmt of stmts) {
                try {
                    await tx.run(stmt);
                } catch (err) {
                    logger.error('[Neo4j DDL Failed]', stmt, err);
                    throw err;
                }
            }
        });
    }
}

export const neo4jClient = Neo4jClient.getInstance();
