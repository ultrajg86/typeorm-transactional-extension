import {
  Repository,
  UpdateResult,
  DeleteResult,
  InsertResult,
  ObjectId,
  FindOptionsWhere,
  ObjectLiteral,
  DeepPartial,
  SaveOptions,
} from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';

declare module 'typeorm' {
  interface SaveOptions {
    /**
     * When `true`, the entity/entities are passed through `create` before being saved, so entity
     * lifecycle hooks (e.g. `@BeforeInsert`/`@BeforeUpdate`) always run, even when a plain object
     * (not an entity instance) is passed to `save`.
     */
    viaEntity?: boolean;
  }
  interface Repository<Entity> {
    /**
     * Loads the entity matching `criteria`, merges `partialEntity` onto it and saves it, so that
     * entity lifecycle hooks (e.g. `@BeforeUpdate`) run, unlike the query-builder based `update`.
     */
    update(
      criteria:
        | string
        | string[]
        | number
        | number[]
        | Date
        | Date[]
        | ObjectId
        | ObjectId[]
        | FindOptionsWhere<Entity>,
      partialEntity: DeepPartial<Entity>,
      options: { viaEntity: true; message?: string },
    ): Promise<Entity>;
    insertOrFail(entity: QueryDeepPartialEntity<Entity>, message?: string): Promise<Entity>;
    updateOrFail(
      criteria:
        | string
        | string[]
        | number
        | number[]
        | Date
        | Date[]
        | ObjectId
        | ObjectId[]
        | FindOptionsWhere<Entity>,
      partialEntity: QueryDeepPartialEntity<Entity>,
      message?: string,
    ): Promise<[UpdateResult, number]>;
    deleteOrFail(
      criteria:
        | string
        | string[]
        | number
        | number[]
        | Date
        | Date[]
        | ObjectId
        | ObjectId[]
        | FindOptionsWhere<Entity>,
      message?: string,
    ): Promise<[DeleteResult, number]>;
    updateAndReturn(
      criteria:
        | string
        | string[]
        | number
        | number[]
        | Date
        | Date[]
        | ObjectId
        | ObjectId[]
        | FindOptionsWhere<Entity>,
      partialEntity: QueryDeepPartialEntity<Entity>,
      message?: string,
    ): Promise<Entity>;
    deleteAndReturnOld(
      criteria:
        | string
        | string[]
        | number
        | number[]
        | Date
        | Date[]
        | ObjectId
        | ObjectId[]
        | FindOptionsWhere<Entity>,
      message?: string,
    ): Promise<Entity>;
  }
}
const originalSave = Repository.prototype.save;
Repository.prototype.save = function <Entity extends ObjectLiteral>(
  this: Repository<Entity>,
  entityOrEntities: any,
  options?: SaveOptions,
): any {
  if (options?.viaEntity) {
    const prepared = Array.isArray(entityOrEntities)
      ? this.create(entityOrEntities)
      : this.create(entityOrEntities);
    return originalSave.call(this, prepared as any, options);
  }
  return originalSave.call(this, entityOrEntities, options);
};

const originalUpdate = Repository.prototype.update;
Repository.prototype.update = function <Entity extends ObjectLiteral>(
  this: Repository<Entity>,
  criteria: any,
  partialEntity: any,
  options?: { viaEntity: true; message?: string },
): any {
  if (options?.viaEntity) {
    return (async () => {
      const entity = await this.findOne({ where: criteria });
      if (!entity) throw new Error(options.message ?? 'Entity not found for update.');
      const merged = this.merge(entity, partialEntity);
      return this.save(merged);
    })();
  }
  return (originalUpdate as any).call(this, criteria, partialEntity);
};

Repository.prototype.updateAndReturn = async function <Entity extends ObjectLiteral>(
  this: Repository<Entity>,
  criteria:
    | string
    | string[]
    | number
    | number[]
    | Date
    | Date[]
    | ObjectId
    | ObjectId[]
    | FindOptionsWhere<Entity>,
  partialEntity: QueryDeepPartialEntity<Entity>,
  message = 'Update operation failed: No rows were affected.',
): Promise<Entity> {
  const before = await this.findOne({ where: criteria as any });
  if (!before) throw new Error('Entity not found for update.');
  const result: UpdateResult = await this.update(criteria, partialEntity);
  if (result.affected === 0 || result.affected === undefined) {
    throw new Error(message);
  }
  const after = await this.findOne({ where: criteria as any });
  if (!after) throw new Error('Entity not found after update.');
  return after;
};

Repository.prototype.deleteAndReturnOld = async function <Entity extends ObjectLiteral>(
  this: Repository<Entity>,
  criteria:
    | string
    | string[]
    | number
    | number[]
    | Date
    | Date[]
    | ObjectId
    | ObjectId[]
    | FindOptionsWhere<Entity>,
  message = 'Delete operation failed: No rows were affected.',
): Promise<Entity> {
  const before = await this.findOne({ where: criteria as any });
  if (!before) throw new Error('Entity not found for delete.');
  const result: DeleteResult = await this.delete(criteria);
  if (result.affected === 0 || result.affected === null || result.affected === undefined) {
    throw new Error(message);
  }
  return before;
};

Repository.prototype.insertOrFail = async function <Entity extends ObjectLiteral>(
  this: Repository<Entity>,
  entity: QueryDeepPartialEntity<Entity>,
  message = 'Insert operation failed: No identifiers returned.',
): Promise<Entity> {
  const result: InsertResult = await this.insert(entity);
  if (!result.identifiers || result.identifiers.length === 0) {
    throw new Error(message);
  }
  return result.identifiers[0] as Entity;
};

Repository.prototype.updateOrFail = async function <Entity extends ObjectLiteral>(
  this: Repository<Entity>,
  criteria:
    | string
    | string[]
    | number
    | number[]
    | Date
    | Date[]
    | ObjectId
    | ObjectId[]
    | FindOptionsWhere<Entity>,
  partialEntity: QueryDeepPartialEntity<Entity>,
  message = 'Update operation failed: No rows were affected.',
): Promise<[UpdateResult, number]> {
  const result: UpdateResult = await this.update(criteria, partialEntity);
  if (result.affected === 0 || result.affected === undefined) {
    throw new Error(message);
  }
  return [result, result.affected];
};

Repository.prototype.deleteOrFail = async function <Entity extends ObjectLiteral>(
  this: Repository<Entity>,
  criteria:
    | string
    | string[]
    | number
    | number[]
    | Date
    | Date[]
    | ObjectId
    | ObjectId[]
    | FindOptionsWhere<Entity>,
  message = 'Delete operation failed: No rows were affected.',
): Promise<[DeleteResult, number]> {
  const result: DeleteResult = await this.delete(criteria);
  if (result.affected === 0 || result.affected === null || result.affected === undefined) {
    throw new Error(message);
  }
  return [result, result.affected];
};
