import { Prisma } from '../generated/prisma/client.js';
import { PARANOID_MODELS } from '../libs/utils/constants.js';

const PARANOID_FILTERED_OPERATIONS = new Set([
  'aggregate',
  'count',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'findUnique',
  'findUniqueOrThrow',
  'groupBy',
  'update',
  'updateMany',
  'updateManyAndReturn',
  'upsert',
]);

function isParanoidModel(
  model: string | undefined,
): model is (typeof PARANOID_MODELS)[number] {
  return PARANOID_MODELS.some((paranoidModel) => paranoidModel === model);
}

/**
 * Keeps soft-deleted records out of ordinary queries for allowlisted models.
 *
 * It deliberately does not intercept `delete` or `deleteMany`: repositories
 * must make the destructive intent explicit through their soft/hard-delete
 * methods, and services own any cascade policy.
 */
export const paranoidExtension = Prisma.defineExtension({
  name: 'paranoid-models',
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        if (!isParanoidModel(model) || !PARANOID_FILTERED_OPERATIONS.has(operation)) {
          return query(args);
        }

        if (!('where' in args)) {
          return query(args);
        }

        args.where = {
          ...args.where,
          deletedAt: null,
        };

        return query(args);
      },
    },
  },
});
