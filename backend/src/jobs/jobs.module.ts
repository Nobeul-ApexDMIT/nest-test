import { Module } from '@nestjs/common';
import { OutboxModule, OutboxStorage } from '@nestjs/outbox';
import { fromTypeOrm, PostgresOutboxStore } from '@nestjs/outbox/postgres';
import { DataSource } from 'typeorm';

/**
 * Background jobs, kept in PostgreSQL (schema "nest_outbox"), so they survive a
 * restart. Add one with Outbox.add() inside a transaction, and handle it with
 * @OnOutboxMessage(). A failed job is retried for about half an hour.
 */
@Module({
  imports: [
    OutboxModule.forRoot({
      relay: {
        // Few at a time: image work shares its threads with password hashing.
        concurrency: 2,
        batchSize: 4,
        publishTimeout: '30s',
        lease: '2m', // longer than a whole batch can take
      },
    }),
  ],
  providers: [
    {
      provide: PostgresOutboxStore,
      inject: [DataSource, OutboxStorage],
      useFactory: (dataSource: DataSource, storage: OutboxStorage) =>
        new PostgresOutboxStore(
          // Creates its own tables at startup, as our migrations do.
          { executor: fromTypeOrm(dataSource), migrate: true },
          storage,
        ),
    },
  ],
})
export class JobsModule {}
