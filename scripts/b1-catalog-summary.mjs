// Pure allowlisted metadata projection. Never retain catalog expressions or account rows.
export function summarizeCatalog(name, rows) {
  if (name === 'schemas') return rows.map((r) => ({ schema: r.nspname, owner: r.owner }));
  if (name === 'roles')
    return rows.map((r) => ({
      role: r.rolname,
      superuser: r.rolsuper,
      createRole: r.rolcreaterole,
      createDatabase: r.rolcreatedb,
      login: r.rolcanlogin,
      bypassRls: r.rolbypassrls,
      replication: r.rolreplication,
    }));
  if (name === 'memberships')
    return rows.map((r) => ({
      parent: r.parent,
      member: r.member,
      adminOption: r.admin_option,
      inheritOption: r.inherit_option,
      setOption: r.set_option,
    }));
  if (name === 'relations')
    return {
      v1Contacts: rows
        .filter((r) => r.nspname === 'public' && r.relname === 'contact_requests')
        .map((r) => ({ owner: r.owner, rls: r.relrowsecurity, forceRls: r.relforcerowsecurity })),
      adminProfilesExists: rows.some(
        (r) => r.nspname === 'public' && r.relname === 'admin_profiles',
      ),
      v2Relations: rows.filter((r) => r.nspname === 'v2').length,
      authRelations: rows.filter((r) => r.nspname === 'auth').length,
      storageRelations: rows.filter((r) => r.nspname === 'storage').length,
      migrationTrackingRelations: rows
        .filter(
          (r) =>
            r.nspname === 'supabase_migrations' ||
            (r.nspname === 'auth' && r.relname === 'schema_migrations') ||
            (r.nspname === 'storage' && r.relname === 'migrations'),
        )
        .map((r) => ({ schema: r.nspname, relation: r.relname })),
    };
  if (name === 'columns')
    return rows
      .filter((r) => r.nspname === 'public' && r.relname === 'contact_requests')
      .map((r) => ({ name: r.attname, type: r.type, required: r.attnotnull }));
  if (name === 'policies')
    return ['public', 'auth', 'storage', 'v2'].map((schema) => ({
      schema,
      policies: rows.filter((r) => r.schemaname === schema).length,
      permissive: rows.filter((r) => r.schemaname === schema && r.permissive === 'PERMISSIVE')
        .length,
    }));
  if (name === 'effectivePrivileges')
    return rows.map((r) => ({
      resource: r.resource,
      can_create: r.can_create,
      can_use: r.can_use,
      can_select: r.can_select,
      can_insert: r.can_insert,
      can_update: r.can_update,
      can_delete: r.can_delete,
      any_column_insert: r.any_column_insert,
    }));
  if (name === 'providerHelpers')
    return rows.map((r) => ({
      schema: r.schema,
      name: r.name,
      args: r.args,
      owner: r.owner,
      securityDefiner: r.security_definer,
      executable: r.executable,
    }));
  if (name === 'eventTriggers')
    return { count: rows.length, enabled: rows.filter((r) => r.evtenabled !== 'D').length };
  return undefined;
}
