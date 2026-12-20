import { readFile, mkdir, writeFile } from 'node:fs/promises';
const source = await readFile(new URL('../.env.local', import.meta.url), 'utf8');
const values = Object.fromEntries(
  source
    .split(/\r?\n/)
    .map((line) => /^([A-Z_]+)=(.*)$/.exec(line))
    .filter(Boolean)
    .map((match) => [match[1], match[2].trim()]),
);
const url = values.EXPO_PUBLIC_SUPABASE_URL;
const key = values.EXPO_PUBLIC_SUPABASE_KEY || values.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error('Configure .env.local.');
const headers = { apikey: key, 'Content-Type': 'application/json' };
const report = {
  checkedAt: new Date().toISOString(),
  project: new URL(url).hostname,
  mode: 'anonymous-read-only',
  checks: [],
  authenticated: 'Não executado por este diagnóstico.',
};
let failed = false;
async function check(name, path, options = {}) {
  const result = await fetch(url + path, {
    headers,
    signal: AbortSignal.timeout(15000),
    ...options,
  });
  const data = await result.json().catch(() => ({}));
  return { result, data, name };
}
try {
  const auth = await check('Auth', '/auth/v1/settings');
  const authPassed =
    auth.result.ok && Boolean(auth.data.external?.email) && auth.data.disable_signup !== true;
  report.checks.push({
    name: 'Auth por e-mail',
    passed: authPassed,
    status: auth.result.status,
    confirmationRequired: !auth.data.mailer_autoconfirm,
    signupEnabled: auth.data.disable_signup !== true,
  });
  console.log(
    `Auth: HTTP ${auth.result.status}; e-mail habilitado=${Boolean(auth.data.external?.email)}; confirmação obrigatória=${!auth.data.mailer_autoconfirm}.`,
  );
  if (!authPassed) failed = true;
  for (const [table, field] of [
    ['pv_documents', 'entity_id'],
    ['pv_operations', 'operation_id'],
    ['pv_sync_state', 'owner_id'],
  ]) {
    const probe = await check(table, `/rest/v1/${table}?select=${field}&limit=1`);
    const missing = ['PGRST205', '42P01'].includes(probe.data.code);
    const passed =
      authPassed &&
      !missing &&
      [401, 403].includes(probe.result.status) &&
      probe.data.code === '42501';
    report.checks.push({
      name: `Tabela ${table}`,
      passed,
      status: probe.result.status,
      code: probe.data.code ?? null,
    });
    console.log(
      `${table}: HTTP ${probe.result.status}; ${passed ? 'tabela presente, leitura anônima recusada' : missing ? 'tabela não encontrada' : 'resultado precisa de revisão'}.`,
    );
    if (!passed) failed = true;
  }
  const probes = [
    ['pv_pull', { p_cursor: 0, p_limit: 1 }],
    [
      'pv_push',
      {
        p_operation_id: '00000000-0000-4000-8000-000000000002',
        p_entity_type: 'books',
        p_entity_id: '00000000-0000-4000-8000-000000000003',
        p_base_version: 0,
        p_data: { id: '00000000-0000-4000-8000-000000000003' },
      },
    ],
  ];
  for (const [name, body] of probes) {
    const probe = await check(name, `/rest/v1/rpc/${name}`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    const passed =
      authPassed && [401, 403].includes(probe.result.status) && probe.data.code === '42501';
    report.checks.push({
      name: `RPC ${name} sem sessão`,
      passed,
      status: probe.result.status,
      code: probe.data.code ?? null,
    });
    console.log(
      `${name}: HTTP ${probe.result.status}; ${passed ? 'execução anônima recusada' : 'confirmar exposição/permissões com sessão autenticada'}.`,
    );
    if (!passed) failed = true;
  }
} catch {
  console.log('Não foi possível concluir a consulta. Confira a conexão e tente novamente.');
  failed = true;
}
await mkdir(new URL('../.expo/', import.meta.url), { recursive: true });
await writeFile(
  new URL('../.expo/supabase-public-check.json', import.meta.url),
  JSON.stringify(report, null, 2) + '\n',
);
console.log('Relatório sem credenciais: .expo/supabase-public-check.json');
console.log('Cadastro, recuperação, RLS entre contas e Storage exigem teste autenticado separado.');
process.exitCode = failed ? 1 : 0;
