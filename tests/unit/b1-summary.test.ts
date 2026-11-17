import { expect, it } from 'vitest';
import { summarizeCatalog } from '../../scripts/b1-catalog-summary.mjs';
it('omits catalog expressions, ACL strings, policy names and unknown attributes', () => {
  const rows = [
    {
      nspname: 'public',
      relname: 'contact_requests',
      attname: 'id',
      type: 'uuid',
      attnotnull: true,
      default_expression: 'private identifier',
      acl: 'private ACL',
    },
  ];
  expect(summarizeCatalog('columns', rows)).toEqual([{ name: 'id', type: 'uuid', required: true }]);
  expect(summarizeCatalog('constraints', rows)).toBeUndefined();
  expect(
    summarizeCatalog('policies', [
      { schemaname: 'storage', permissive: 'PERMISSIVE', policyname: 'private', qual: 'private' },
    ]),
  ).toContainEqual({ schema: 'storage', policies: 1, permissive: 1 });
});
it('does not infer provider contents or ready migration from relation existence', () => {
  const result = summarizeCatalog('relations', [
    { nspname: 'auth', relname: 'users' },
    { nspname: 'storage', relname: 'objects' },
    { nspname: 'auth', relname: 'schema_migrations' },
  ]);
  expect(result).toEqual({
    v1Contacts: [],
    adminProfilesExists: false,
    v2Relations: 0,
    authRelations: 2,
    storageRelations: 1,
    migrationTrackingRelations: [{ schema: 'auth', relation: 'schema_migrations' }],
  });
});
it('allowlists effective privilege fields without retaining arbitrary catalog values', () => {
  const result = summarizeCatalog('effectivePrivileges', [
    {
      resource: 'schema:auth',
      can_use: false,
      can_create: false,
      can_select: null,
      can_insert: null,
      can_update: null,
      can_delete: null,
      any_column_insert: null,
      private_value: 'must never persist',
      qual: 'private expression',
    },
  ]);
  expect(result).toEqual([
    {
      resource: 'schema:auth',
      can_use: false,
      can_create: false,
      can_select: null,
      can_insert: null,
      can_update: null,
      can_delete: null,
      any_column_insert: null,
    },
  ]);
});
