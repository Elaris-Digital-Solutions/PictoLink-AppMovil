/**
 * tests/auth/flujo-autenticado.mjs — E.3.1: las 5 rutas de /api con una sesión de verdad.
 *
 * Por qué existe: el humo sólo prueba que sin sesión se responde 401. Nada probaba que CON
 * sesión se responda bien, y el registro del ESTADO (2026-07-28) lo dejó escrito: con el login
 * roto el gate habría dado verde igual. Este test inicia sesión contra Supabase local y llama a
 * cada ruta como lo hace la app en el teléfono: con `Authorization: Bearer` y desde el origen
 * `https://localhost` (E.3, correcciones 10 y 12 del plan).
 *
 * Cada comprobación mira que la IDENTIDAD llegó, no sólo que no hubo 401: la carpeta firmada es
 * la del usuario, la fila de push quedó a su nombre, el contacto encontrado es el otro usuario.
 * Ninguna sale a Cloudinary ni a un servicio de push.
 *
 * Requiere, ya corriendo:
 *   1. Supabase local: `npx supabase@3.1.0 start` en la raíz del repo (puertos 5452x, ver
 *      supabase/config.toml).
 *   2. web/ con `next dev` apuntando a ese Supabase. Las variables del proceso le ganan a
 *      `.env.local`, así que hay que pisar TODAS las que usan las rutas, o alguna sale a
 *      producción: NEXT_PUBLIC_SUPABASE_URL/_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY (del Supabase
 *      local), NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET (de
 *      relleno: ninguna comprobación llega a Cloudinary), y NEXT_PUBLIC_VAPID_PUBLIC_KEY y
 *      VAPID_PRIVATE_KEY (generadas con `web-push`, que valida su formato). `next start` sirve
 *      sólo si esas variables ya estaban al hacer el build: Next incrusta las NEXT_PUBLIC_* al
 *      compilar. Así lo corre el CI (.github/workflows/auth.yml).
 * Variables del test: BASE_URL (por defecto http://localhost:3000), SUPABASE_URL,
 * SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY, de `npx supabase@3.1.0 status -o env`.
 *
 * Primera corrida, 2026-11-11, antes de E.3.3: 1/8 (sólo pasa el control del token alterado).
 */

import { createClient } from '@supabase/supabase-js';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const ORIGEN_APP = 'https://localhost';
const { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY } = process.env;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('✖ faltan SUPABASE_URL, SUPABASE_ANON_KEY o SUPABASE_SERVICE_ROLE_KEY (npx supabase@3.1.0 status -o env)');
    process.exit(1);
}

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const results = [];
const record = (name, ok, detail = '') => results.push({ name, ok, detail });

async function crearUsuario(etiqueta) {
    const email = `e3-${etiqueta}-${Date.now()}@test.local`;
    const password = `clave-${crypto.randomUUID()}`;
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw new Error(`no se pudo crear ${etiqueta}: ${error.message}`);
    return { id: data.user.id, email, password };
}

async function iniciarSesion({ email, password }) {
    const cliente = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
    const { data, error } = await cliente.auth.signInWithPassword({ email, password });
    if (error) throw new Error(`login falló: ${error.message}`);
    return data.session.access_token;
}

async function post(ruta, token, body) {
    const headers = { 'Content-Type': 'application/json', Origin: ORIGEN_APP };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${BASE}${ruta}`, { method: 'POST', redirect: 'manual', headers, body: JSON.stringify(body ?? {}) });
    let json = null;
    try { json = await res.json(); } catch { /* el cuerpo puede no ser JSON: lo dice el status */ }
    return { status: res.status, json, acao: res.headers.get('access-control-allow-origin') };
}

const comoCliente = (token) => createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } },
});

// Un usuario con perfil y sesión. El perfil lo crea el admin porque lo crea el onboarding, no
// el registro; el tipo de cuenta decide quién genera códigos y crea grupos (DEC-18).
async function crearCuenta(etiqueta, userType) {
    const u = await crearUsuario(etiqueta);
    const { error } = await admin.from('profiles').insert({ id: u.id, display_name: etiqueta.toUpperCase(), user_type: userType });
    if (error) throw new Error(`no se pudo crear el perfil de ${etiqueta}: ${error.message}`);
    u.token = await iniciarSesion(u);
    u.db = comoCliente(u.token);
    return u;
}

const FORMATO_CODIGO = /^[A-HJKMNP-Z2-9]{10}$/;

async function main() {
    const usuarios = [];
    try {
        // DEC-18: a companion, b la persona (communicator), c un desconocido, i una institución.
        // Ningún contacto ni miembro se crea con el admin: todo va por el camino de cualquiera.
        const a = await crearCuenta('a', 'companion'); usuarios.push(a);
        const b = await crearCuenta('b', 'communicator'); usuarios.push(b);
        const c = await crearCuenta('c', 'companion'); usuarios.push(c);
        const i = await crearCuenta('i', 'institution'); usuarios.push(i);
        const token = a.token;

        // CORS: el WebView pregunta antes de mandar Authorization desde otro origen.
        const pre = await fetch(`${BASE}/api/cloudinary/sign`, {
            method: 'OPTIONS',
            headers: { Origin: ORIGEN_APP, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization,content-type' },
        });
        const permitidas = (pre.headers.get('access-control-allow-headers') ?? '').toLowerCase();
        record('CORS preflight', pre.headers.get('access-control-allow-origin') === ORIGEN_APP && permitidas.includes('authorization'),
            `status ${pre.status}, allow-origin ${pre.headers.get('access-control-allow-origin')}, allow-headers "${permitidas}"`);

        const r2 = await post('/api/cloudinary/sign', token);
        record('cloudinary/sign firma la carpeta de A', r2.status === 200 && r2.json?.folder === `users/${a.id}`, `status ${r2.status}, folder ${r2.json?.folder}`);
        record('cloudinary/sign responde CORS', r2.acao === ORIGEN_APP, `allow-origin ${r2.acao}`);

        const r3 = await post('/api/cloudinary/delete', token, { publicId: `users/${b.id}/ajena` });
        record('cloudinary/delete niega borrar lo de B', r3.status === 403, `status ${r3.status}`);

        const endpoint = `https://push.invalid/e3-${a.id}`;
        const r4 = await post('/api/push/subscribe', token, { endpoint, keys: { p256dh: 'x', auth: 'y' } });
        const { data: filas } = await admin.from('push_subscriptions').select('user_id').eq('endpoint', endpoint);
        record('push/subscribe guarda la fila a nombre de A', r4.status === 200 && filas?.length === 1 && filas[0].user_id === a.id,
            `status ${r4.status}, filas ${JSON.stringify(filas)}`);

        // ── DEC-18: sin vínculo, nada ──────────────────────────────────────────────────────────
        const escribir = (de, para) => de.db.from('messages').insert({ sender_id: de.id, receiver_id: para.id, content: 'hola' });
        const m0 = await escribir(c, b);
        record('C→B mensaje sin vínculo → 42501', m0.error?.code === '42501', `error ${m0.error?.code ?? 'ninguno'}`);
        const p0 = await post('/api/push/send', c.token, { recipientId: b.id, body: 'prueba' });
        record('push/send C→B sin vínculo → 403', p0.status === 403, `status ${p0.status}`);
        const busca = await post('/api/contacts/search', c.token, { email: b.email });
        record('contacts/search ya no existe → 404', busca.status === 404, `status ${busca.status}`);
        const ci = await c.db.from('contacts').insert({ user_id: c.id, contact_id: b.id, custom_name: 'B' });
        record('C se agenda a B directo → 42501', ci.error?.code === '42501', `error ${ci.error?.code ?? 'ninguno'}`);
        const ic = await c.db.from('invite_codes').insert({ code: 'ABCDEFGHJK', created_by: c.id });
        record('C inserta en invite_codes → 42501', ic.error?.code === '42501', `error ${ic.error?.code ?? 'ninguno'}`);
        const viejo = await c.db.rpc('create_group_with_members', { p_name: 'x', p_member_ids: [b.id] });
        record('create_group_with_members ya no existe', viejo.error?.code === 'PGRST202', `error ${viejo.error?.code ?? 'ninguno'}`);
        const viejoUpd = await c.db.rpc('update_group_with_members', { p_group_id: a.id, p_name: 'x', p_add_ids: [b.id] });
        record('update_group_with_members ya no acepta altas', viejoUpd.error?.code === 'PGRST202', `error ${viejoUpd.error?.code ?? 'ninguno'}`);

        // ── contacto por código ────────────────────────────────────────────────────────────────
        const generar = async (quien, args) => {
            const r = await quien.db.rpc('create_invite_codes', args ?? {});
            if (r.error || !r.data?.length) return { error: r.error ?? { code: 'vacío' } };
            return { codes: r.data.map((f) => f.code), data: r.data };
        };
        const canjear = (quien, code) => quien.db.rpc('redeem_invite_code', { p_code: code });

        const gAB = await generar(a);
        const kAB = gAB.codes?.[0] ?? '';
        record('A genera un código con el formato', FORMATO_CODIGO.test(kAB), `código ${kAB}, error ${gAB.error?.code}`);
        const conGuion = `${kAB.slice(0, 5).toLowerCase()} -${kAB.slice(5)}`;
        const rAB = await canjear(b, conGuion);
        record('B canjea con minúsculas, espacio y guion → contacto de A',
            rAB.data?.kind === 'contact' && rAB.data?.contact_id === a.id, `data ${JSON.stringify(rAB.data)}, error ${rAB.error?.code}`);
        const filasAB = async () => (await admin.from('contacts').select('id')
            .or(`and(user_id.eq.${a.id},contact_id.eq.${b.id}),and(user_id.eq.${b.id},contact_id.eq.${a.id})`)).data?.length;
        const nAB = await filasAB();
        record('quedan las dos filas de contacto', nAB === 2, `filas ${nAB}`);
        const m1 = await escribir(a, b);
        record('A→B mensaje tras el canje → aceptado', !m1.error, `error ${m1.error?.code}`);
        const m1b = await escribir(b, a);
        record('B→A mensaje tras el canje → aceptado', !m1b.error, `error ${m1b.error?.code}`);
        const p1 = await post('/api/push/send', a.token, { recipientId: b.id, body: 'prueba' });
        record('push/send A→B (contactos por código) → 200', p1.status === 200 && p1.json?.ok === true, `status ${p1.status}, ${JSON.stringify(p1.json)}`);

        const usado = await canjear(c, kAB);
        record('segundo canje del mismo código → P0002', usado.error?.code === 'P0002', `error ${usado.error?.code ?? 'ninguno'}`);
        const mismoError = (r) => r.error?.code === 'P0002' && r.error?.message === usado.error?.message;

        const k2 = (await generar(a)).codes?.[0];
        await admin.from('invite_codes').update({ expires_at: '2000-01-01T00:00:00Z' }).eq('code', k2);
        const vencido = await canjear(c, k2);
        record('código vencido → el mismo error que usado', mismoError(vencido), `error ${vencido.error?.code} ${vencido.error?.message}`);

        const k3 = (await generar(a)).codes?.[0];
        const rv = await a.db.rpc('revoke_invite_code', { p_code: k3 });
        const anulado = await canjear(c, k3);
        record('código anulado → el mismo error que usado', !rv.error && mismoError(anulado), `revoke ${rv.error?.code}, error ${anulado.error?.code}`);

        const k4 = (await generar(a)).codes?.[0];
        const propio = await canjear(a, k4);
        record('canjear el código propio → el mismo error que usado', mismoError(propio), `error ${propio.error?.code}`);
        const inexistente = await canjear(c, 'ZZZZZZZZZZ');
        record('código inexistente → el mismo error que usado', mismoError(inexistente), `error ${inexistente.error?.code}`);

        // Review Focus 3: un código entre dos que ya son contactos no falla ni duplica.
        const k5 = (await generar(a)).codes?.[0];
        const otraVez = await canjear(b, k5);
        const nAB2 = await filasAB();
        record('código entre contactos existentes → ok, siguen 2 filas', !otraVez.error && nAB2 === 2, `error ${otraVez.error?.code}, filas ${nAB2}`);

        // Review Focus 2: dos canjes a la vez del mismo código → entra uno solo.
        const k6 = (await generar(a)).codes?.[0];
        const carrera = await Promise.all([canjear(b, k6), canjear(c, k6)]);
        const ganadores = carrera.filter((r) => !r.error).length;
        record('dos canjes simultáneos → entra exactamente uno', ganadores === 1, `ganadores ${ganadores}`);

        // ── tipos de cuenta ────────────────────────────────────────────────────────────────────
        const bGenera = await b.db.rpc('create_invite_codes', {});
        record('la persona (communicator) genera código → 42501', bGenera.error?.code === '42501', `error ${bGenera.error?.code ?? 'ninguno'}`);
        const bGrupo = await b.db.rpc('create_group', { p_name: 'x' });
        record('la persona crea grupo → 42501', bGrupo.error?.code === '42501', `error ${bGrupo.error?.code ?? 'ninguno'}`);

        // ── grupo institucional ────────────────────────────────────────────────────────────────
        const rg = await i.db.rpc('create_group', { p_name: '4B' });
        const g = rg.data;
        record('la institución crea un grupo', !!g?.id, `error ${rg.error?.code}`);
        const tres = await generar(i, { p_group_id: g?.id, p_count: 3 });
        record('la institución genera 3 códigos del grupo', tres.codes?.length === 3 && tres.codes.every((k) => FORMATO_CODIGO.test(k)),
            `códigos ${JSON.stringify(tres.codes)}, error ${tres.error?.code}`);
        const muchos = await i.db.rpc('create_invite_codes', { p_group_id: g?.id, p_count: 51 });
        record('pedir 51 códigos → 22023', muchos.error?.code === '22023', `error ${muchos.error?.code ?? 'ninguno'}`);
        const ajeno = await c.db.rpc('create_invite_codes', { p_group_id: g?.id });
        record('C genera códigos del grupo de I → 42501', ajeno.error?.code === '42501', `error ${ajeno.error?.code ?? 'ninguno'}`);

        const rgB = await canjear(b, tres.codes?.[0]);
        record('B canjea un código del grupo → miembro', rgB.data?.kind === 'group' && rgB.data?.group_id === g?.id,
            `data ${JSON.stringify(rgB.data)}, error ${rgB.error?.code}`);
        const mIB = await escribir(i, b);
        record('I→B mensaje directo (comparten grupo) → aceptado', !mIB.error, `error ${mIB.error?.code}`);
        const pIB = await post('/api/push/send', i.token, { recipientId: b.id, body: 'prueba' });
        record('push/send directo I→B (comparten grupo) → 200', pIB.status === 200, `status ${pIB.status}`);
        const pgIB = await post('/api/push/send', i.token, { recipientId: b.id, groupId: g?.id, body: 'prueba' });
        record('push/send de grupo I→B (miembros) → 200', pgIB.status === 200, `status ${pgIB.status}`);
        const pgCB = await post('/api/push/send', c.token, { recipientId: b.id, groupId: g?.id, body: 'prueba' });
        record('push/send de grupo C→B (C no es miembro) → 403', pgCB.status === 403, `status ${pgCB.status}`);
        const mCB = await escribir(c, b);
        record('C→B sigue rechazado → 42501', mCB.error?.code === '42501', `error ${mCB.error?.code ?? 'ninguno'}`);
        const gm = await b.db.from('group_messages').insert({ group_id: g?.id, sender_id: b.id, content: 'hola' });
        record('B escribe en el grupo → aceptado', !gm.error, `error ${gm.error?.code}`);

        // Review Focus 4: unirse otra vez al mismo grupo no falla ni duplica.
        const rgB2 = await canjear(b, tres.codes?.[1]);
        const { data: membresias } = await admin.from('group_members').select('id').eq('group_id', g?.id).eq('user_id', b.id);
        record('otro código del mismo grupo → ok, 1 sola membresía', !rgB2.error && membresias?.length === 1,
            `error ${rgB2.error?.code}, filas ${membresias?.length}`);

        const sacarC = await c.db.rpc('update_group_with_members', { p_group_id: g?.id, p_name: '4B', p_remove_ids: [b.id] });
        record('C no puede editar el grupo de I', !!sacarC.error, `error ${sacarC.error?.code ?? 'ninguno'}`);
        const sacarI = await i.db.rpc('update_group_with_members', { p_group_id: g?.id, p_name: '4B', p_remove_ids: [b.id] });
        const { data: quedan } = await admin.from('group_members').select('id').eq('group_id', g?.id).eq('user_id', b.id);
        record('I saca a B del grupo', !sacarI.error && quedan?.length === 0, `error ${sacarI.error?.code}, filas ${quedan?.length}`);

        // Review Focus 5: borrar el grupo invalida sus códigos vivos.
        const borrar = await i.db.rpc('delete_group', { p_group_id: g?.id });
        const huerfano = await canjear(c, tres.codes?.[2]);
        record('código de un grupo borrado → el mismo error que usado', !borrar.error && mismoError(huerfano),
            `delete ${borrar.error?.code}, error ${huerfano.error?.code}`);

        // ── SEC-12: borrar la cuenta del creador no destruye el grupo de los demás ─────────────
        // d crea; e (persona) entra primero, f (cuidador) segundo, j (institución) tercera.
        const d = await crearCuenta('d', 'companion'); usuarios.push(d);
        const e = await crearCuenta('e', 'communicator'); usuarios.push(e);
        const f = await crearCuenta('f', 'companion'); usuarios.push(f);
        const j = await crearCuenta('j', 'institution'); usuarios.push(j);
        const borrarCuenta = async (u) => (await admin.auth.admin.deleteUser(u.id)).error;
        const verGrupo = async (id) => (await admin.from('groups').select('id, created_by').eq('id', id)).data?.[0];
        const autores = async (id) => ((await admin.from('group_messages').select('sender_id').eq('group_id', id)).data ?? [])
            .map((m) => m.sender_id).sort().join();
        const decir = (quien, id) => quien.db.from('group_messages').insert({ group_id: id, sender_id: quien.id, content: 'hola' });

        const s12 = (await d.db.rpc('create_group', { p_name: 'SEC-12' })).data?.id;
        const k12 = (await generar(d, { p_group_id: s12, p_count: 3 })).codes ?? [];
        for (const [n, u] of [e, f, j].entries()) await canjear(u, k12[n]);
        for (const u of [d, e, f, j]) await decir(u, s12);
        const soloD = (await d.db.rpc('create_group', { p_name: 'solo D' })).data?.id;
        record('SEC-12 preparación: 4 mensajes de 4 autores y un grupo con sólo D',
            (await autores(s12)) === [d.id, e.id, f.id, j.id].sort().join() && !!soloD, `autores ${await autores(s12)}`);

        const robo = await d.db.from('groups').update({ created_by: null }).eq('id', s12).select();
        record('el creador no puede soltar el grupo con un UPDATE directo', !!robo.error && (await verGrupo(s12))?.created_by === d.id,
            `error ${robo.error?.code}, created_by ${(await verGrupo(s12))?.created_by}`);

        const e1 = await borrarCuenta(d);
        const g1 = await verGrupo(s12);
        record('se borra D → el grupo pasa a F, el cuidador más antiguo (no a E, que es persona)', !e1 && g1?.created_by === f.id,
            `error ${e1?.message}, created_by ${g1?.created_by}`);
        record('se borra D → quedan los mensajes de los demás', (await autores(s12)) === [e.id, f.id, j.id].sort().join(), `autores ${await autores(s12)}`);
        record('se borra D → su grupo sin nadie más desaparece', !(await verGrupo(soloD)), 'sigue');
        const kF = await generar(f, { p_group_id: s12 });
        const kJ = await generar(j, { p_group_id: s12 });
        record('F administra el grupo heredado y J no', kF.codes?.length === 1 && kJ.error?.code === '42501', `F ${kF.error?.code}, J ${kJ.error?.code}`);

        const e2 = await borrarCuenta(f);
        const g2 = await verGrupo(s12);
        record('se borra F → el grupo pasa a J, la institución', !e2 && g2?.created_by === j.id, `error ${e2?.message}, created_by ${g2?.created_by}`);
        const e3 = await borrarCuenta(j);
        const g3 = await verGrupo(s12);
        record('se borra J → el grupo sigue sin administrador', !e3 && !!g3 && g3.created_by === null, `error ${e3?.message}, grupo ${JSON.stringify(g3)}`);
        const mE = await decir(e, s12);
        const leeE = (await e.db.from('group_messages').select('sender_id').eq('group_id', s12)).data?.length;
        record('E sigue leyendo y escribiendo en el grupo sin administrador', !mE.error && leeE === 2, `error ${mE.error?.code}, lee ${leeE}`);
        const editaE = await e.db.rpc('update_group_with_members', { p_group_id: s12, p_name: 'mío' });
        record('sin administrador, la persona no puede editarlo', editaE.error?.code === '42501', `error ${editaE.error?.code ?? 'ninguno'}`);
        const saleE = await e.db.rpc('leave_group', { p_group_id: s12 });
        record('sale el último miembro → el grupo sin administrador desaparece', !saleE.error && !(await verGrupo(s12)), `error ${saleE.error?.code}`);

        // ── P0-2: el tipo de cuenta y el plan no los cambia el propio usuario ──────────────────
        const verPerfil = async (id) => (await admin.from('profiles').select('user_type, plan_type, display_name').eq('id', id)).data?.[0];
        const h = await crearUsuario('h'); usuarios.push(h);
        h.db = comoCliente(await iniciarSesion(h));
        // Lo mismo que manda OnboardingFlow: un upsert del perfil entero.
        const alta = (extra) => h.db.from('profiles').upsert({ id: h.id, display_name: 'H', mode: 'communicator', user_type: 'communicator', plan_type: 'free', ...extra });

        const altaPremium = await alta({ plan_type: 'premium' });
        record('P0-2: crear el perfil ya con plan premium → 42501', altaPremium.error?.code === '42501' && !(await verPerfil(h.id)), `error ${altaPremium.error?.code ?? 'ninguno'}`);
        const altaOk = await alta();
        const altaOtraVez = await alta({ display_name: 'H2' });
        const pH = await verPerfil(h.id);
        record('P0-2: el alta normal entra, y repetirla también', !altaOk.error && !altaOtraVez.error && pH?.user_type === 'communicator' && pH?.display_name === 'H2',
            `error ${altaOk.error?.code} ${altaOtraVez.error?.code}, ${JSON.stringify(pH)}`);
        const tipo = await h.db.from('profiles').update({ user_type: 'companion' }).eq('id', h.id);
        record('P0-2: la persona se cambia a cuidador → 42501', tipo.error?.code === '42501' && (await verPerfil(h.id))?.user_type === 'communicator', `error ${tipo.error?.code ?? 'ninguno'}`);
        const tipoUpsert = await alta({ user_type: 'companion' });
        record('P0-2: lo mismo por upsert → 42501', tipoUpsert.error?.code === '42501' && (await verPerfil(h.id))?.user_type === 'communicator', `error ${tipoUpsert.error?.code ?? 'ninguno'}`);
        const tipoNulo = await h.db.from('profiles').update({ user_type: null }).eq('id', h.id);
        record('P0-2: vaciar el tipo para elegirlo de nuevo → 42501', tipoNulo.error?.code === '42501', `error ${tipoNulo.error?.code ?? 'ninguno'}`);
        const plan = await h.db.from('profiles').update({ plan_type: 'premium' }).eq('id', h.id);
        record('P0-2: ponerse plan premium → 42501', plan.error?.code === '42501' && (await verPerfil(h.id))?.plan_type === 'free', `error ${plan.error?.code ?? 'ninguno'}`);
        const nombre = await h.db.from('profiles').update({ display_name: 'H3', avatar_url: 'https://x.test/a.png', tts_rate: 1.2 }).eq('id', h.id);
        record('P0-2: control, sigue pudiendo cambiar nombre, foto y voz', !nombre.error && (await verPerfil(h.id))?.display_name === 'H3', `error ${nombre.error?.code}`);
        const servidor = await admin.from('profiles').update({ plan_type: 'premium', user_type: null }).eq('id', h.id);
        record('P0-2: control, el servidor sí puede cambiar plan y tipo', !servidor.error && (await verPerfil(h.id))?.plan_type === 'premium', `error ${servidor.error?.code}`);
        const primera = await h.db.from('profiles').update({ user_type: 'companion' }).eq('id', h.id);
        record('P0-2: un perfil viejo sin tipo puede elegirlo una vez', !primera.error && (await verPerfil(h.id))?.user_type === 'companion', `error ${primera.error?.code}`);

        // ── P0-3: borrar una cuenta no borra lo que la otra persona le escribió ────────────────
        // q se va; l le escribió; m sólo recibió.
        const q = await crearCuenta('q', 'companion'); usuarios.push(q);
        const l = await crearCuenta('l', 'communicator'); usuarios.push(l);
        const m = await crearCuenta('m', 'companion'); usuarios.push(m);
        for (const u of [l, m]) await canjear(u, (await generar(q)).codes?.[0]);
        await admin.from('contacts').update({ avatar_url: 'https://x.test/q.png' }).eq('contact_id', q.id);
        for (const [de, a] of [[q, l], [l, q], [l, q], [q, m]]) await escribir(de, a);
        const chat = async (u) => ((await u.db.from('messages').select('sender_id, receiver_id')).data ?? [])
            .map((x) => (x.sender_id === u.id && x.receiver_id === q.id ? 'mío' : 'suyo')).sort().join();
        const contactoQ = async (u) => (await u.db.from('contacts').select('id, custom_name, avatar_url').eq('contact_id', q.id)).data;
        const antesL = await contactoQ(l);
        record('P0-3 preparación: L y M tienen a Q de contacto; L ve 3 mensajes y M, 1',
            antesL?.[0]?.custom_name === 'Q' && (await contactoQ(m))?.length === 1 && (await chat(l)) === 'mío,mío,suyo' && (await chat(m)) === 'suyo',
            `contacto ${JSON.stringify(antesL)}, L ${await chat(l)}, M ${await chat(m)}`);

        // SEC-5: q recibió dos mensajes de l. Sólo puede marcarlos como leídos.
        const deL = () => admin.from('messages').select('content, sender_id, read').eq('sender_id', l.id).eq('receiver_id', q.id);
        const tocar = (cambio) => q.db.from('messages').update(cambio).eq('sender_id', l.id).eq('receiver_id', q.id);
        const texto = await tocar({ content: 'alterado' });
        const picto = await tocar({ pictograms: [{ id: 'x', label: 'alterado' }] });
        const autor = await tocar({ sender_id: m.id });
        const intactos = (await deL()).data;
        record('SEC-5: el receptor reescribe el texto, los pictogramas o el autor → 42501',
            [texto, picto, autor].every((x) => x.error?.code === '42501') && intactos?.length === 2 && intactos.every((x) => x.content === 'hola'),
            `errores ${[texto, picto, autor].map((x) => x.error?.code ?? 'ninguno')}, ${JSON.stringify(intactos)}`);
        const leido = await tocar({ read: true });
        record('SEC-5: control, sigue pudiendo marcarlos como leídos', !leido.error && ((await deL()).data ?? []).filter((x) => x.read).length === 2, `error ${leido.error?.code}`);

        const eQ = await borrarCuenta(q);
        record('se borra Q → L conserva sus 2 mensajes y los de Q se van', !eQ && (await chat(l)) === 'mío,mío', `error ${eQ?.message}, L ${await chat(l)}`);
        const cL = await contactoQ(l);
        record('se borra Q → L lo ve como «Cuenta eliminada», sin foto',
            cL?.length === 1 && cL[0].custom_name === 'Cuenta eliminada' && cL[0].avatar_url === null, JSON.stringify(cL));
        record('se borra Q → M, que no le escribió, se queda sin ese contacto', (await contactoQ(m))?.length === 0 && (await chat(m)) === '', `contacto ${JSON.stringify(await contactoQ(m))}`);
        const mLQ = await escribir(l, q);
        record('L→Q con la cuenta borrada → 42501', mLQ.error?.code === '42501', `error ${mLQ.error?.code ?? 'ninguno'}`);
        const zombi = await tocar({ content: 'alterado' });
        record('SEC-5: el token de Q, ya borrada, no reescribe lo de L → 42501', zombi.error?.code === '42501', `error ${zombi.error?.code ?? 'ninguno'}`);
        const inventado = await escribir(l, { id: crypto.randomUUID() });
        record('L→un id inventado → 42501', inventado.error?.code === '42501', `error ${inventado.error?.code ?? 'ninguno'}`);
        const quita = await l.db.from('contacts').delete().eq('contact_id', q.id).select();
        record('L puede quitar a la cuenta eliminada de su lista', quita.data?.length === 1, `error ${quita.error?.code}, filas ${quita.data?.length}`);
        await borrarCuenta(l);
        const { count: restosQ } = await admin.from('messages').select('id', { count: 'exact', head: true }).or(`sender_id.in.(${q.id},${l.id}),receiver_id.in.(${q.id},${l.id})`);
        record('se borra también L → no queda ningún mensaje de los dos', restosQ === 0, `quedan ${restosQ}`);

        // Control: un token alterado no puede pasar por bueno.
        const r6 = await post('/api/cloudinary/sign', `${token.slice(0, -4)}xxxx`);
        record('token alterado → 401', r6.status === 401, `status ${r6.status}`);

        // SEC-4 y DEC-18: la RPC que traducía correo → id ya no existe para nadie.
        const rpc = (headers) => fetch(`${SUPABASE_URL}/rest/v1/rpc/get_user_id_by_email`, {
            method: 'POST',
            headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json', ...headers },
            body: JSON.stringify({ lookup_email: b.email }),
        });
        const sinSesion = await rpc({});
        const conSesion = await rpc({ Authorization: `Bearer ${token}` });
        record('get_user_id_by_email cerrada a anon y authenticated (SEC-4)',
            !sinSesion.ok && !conSesion.ok, `sin sesión ${sinSesion.status}, con sesión ${conSesion.status}`);
    } finally {
        for (const u of usuarios) await admin.auth.admin.deleteUser(u.id);
    }

    for (const { name, ok, detail } of results) console.log(`${ok ? '✓' : '✖'} ${name}${!ok && detail ? ` — ${detail}` : ''}`);
    const fallos = results.filter((r) => !r.ok).length;
    console.log(`\n${results.length - fallos}/${results.length} comprobaciones OK contra ${BASE}`);
    if (fallos > 0) process.exit(1);
}

await main();
