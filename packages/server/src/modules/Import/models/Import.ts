import { Model, ModelObject } from 'objection';
import { BaseModel } from '@/models/Model';

export class ImportModel extends BaseModel {
  resource!: string;
  tenantId!: number;
  filename!: string;
  mapping!: string;
  columns!: string;
  params!: string;
  importId!: string;

  /**
   * Table name.
   */
  static get tableName() {
    return 'imports';
  }

  /**
   * Virtual attributes.
   */
  static get virtualAttributes() {
    return ['mappingParsed'];
  }

  /**
   * Timestamps columns.
   */
  get timestamps() {
    return ['createdAt', 'updatedAt'];
  }

  /**
   * Detarmines whether the import is mapped.
   * @returns {boolean}
   */
  public get isMapped() {
    return Boolean(this.mapping);
  }

  private parseJsonField<T>(value: unknown, fallback: T): T {
    if (value === null || value === undefined || value === '') {
      return fallback;
    }
    if (typeof value !== 'string') {
      return value as T;
    }
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }

  public get columnsParsed() {
    return this.parseJsonField<string[]>(this.columns, []);
  }

  public get paramsParsed() {
    return this.parseJsonField<Record<string, any>>(this.params, {});
  }

  public get mappingParsed() {
    return this.parseJsonField<any[]>(this.mapping, []);
  }

  /**
   * Relationship mapping.
   */
  static get relationMappings() {
    const { TenantModel } = require('../../System/models/TenantModel');

    return {
      /**
       * System user may belongs to tenant model.
       */
      tenant: {
        relation: Model.BelongsToOneRelation,
        modelClass: TenantModel,
        join: {
          from: 'imports.tenantId',
          to: 'tenants.id',
        },
      },
    };
  }
}

export type ImportModelShape = ModelObject<ImportModel>;
