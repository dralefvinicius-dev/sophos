/*
 * Baralhos em grupo: as regras do servidor. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Guarda baralhos publicados e os entrega a quem tem o link. Não há contas nem banco de dados:
 * são arquivos numa "loja" { ler, gravar, tamanho, apagar, listar }, que aqui não importa qual é.
 *
 *   grupo/<id>/info.json            o que aparece antes de baixar
 *   grupo/<id>/v<N>/<arquivo>-<K>   "lista" (textos, para mostrar o que mudou) e "pacote" (.apkg)
 *
 * Publicar exige um código dado pelo dono do site. Cada baralho tem também um segredo, criado no
 * aparelho de quem publica; o id do link é tirado dele, e só quem tem o segredo troca ou desliga
 * o que está nesse link. O servidor não guarda nenhum dos dois.
 */
import { createHash, timingSafeEqual } from "node:crypto";

/** A Vercel recusa pedidos acima de 4,5 MB. */
export const PARTE = 3_500_000;
export const LIMITE = 25_000_000;
const ARQUIVOS = ["lista", "pacote"], ID = /^[a-z2-7]{20}$/, SEGREDO = /^[A-Za-z0-9_-]{32,64}$/, SHA = /^[0-9a-f]{64}$/, MENOR_CODIGO = 12;
const LETRAS = "abcdefghijklmnopqrstuvwxyz234567";

const resumo = (t) => createHash("sha256").update(t).digest();
/** O id público de um segredo: 100 bits do resumo, em letras que dá para ditar. */
export function idDe(segredo) {
    const b = resumo(`sophos-grupo:${segredo}`);
    let bits = 0, n = 0, id = "";
    for (const x of b) {
        n = (n << 8) | x;
        bits += 8;
        while (bits >= 5 && id.length < 20) { bits -= 5; id += LETRAS[(n >> bits) & 31]; }
        n &= (1 << bits) - 1;
    }
    return id;
}
class Recusa extends Error { constructor(status, motivo) { super(motivo); this.status = status; } }
const recusar = (status, motivo) => { throw new Recusa(status, motivo); };
const json = (dados, status = 200, extra = {}) => new Response(JSON.stringify(dados), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...extra } });
const inteiro = (v, menor, maior) => { const n = typeof v === "number" ? v : /^\d{1,9}$/.test(v ?? "") ? Number(v) : NaN; return Number.isInteger(n) && n >= menor && n <= maior ? n : null; };
const linha = (t, max) => (typeof t === "string" ? t.replace(/[\u0000-\u001f\u007f\u2028\u2029\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
const partesDe = (bytes) => Math.ceil(bytes / PARTE);

export function criarServidor({ loja, codigos, agora = () => Date.now(), esperar = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
    const aceitos = String(codigos ?? "").split(",").map((c) => c.trim()).filter((c) => c.length >= MENOR_CODIGO).map(resumo);
    const caminho = (id, v, arquivo, k) => `grupo/${id}/v${v}/${arquivo}-${k}`;
    const lerInfo = async (id) => { const b = await loja.ler(`grupo/${id}/info.json`, { fresco: true }); return b ? JSON.parse(new TextDecoder().decode(b)) : null; };
    const gravarInfo = (id, info) => loja.gravar(`grupo/${id}/info.json`, new TextEncoder().encode(JSON.stringify(info)), { trocar: true });

    async function conferirCodigo(req) {
        if (!aceitos.length) recusar(503, "sem-codigos");
        const dado = resumo((req.headers.get("x-sophos-codigo") ?? "").trim());
        // compara com todos, para o tempo não contar qual quase acertou
        if (!aceitos.reduce((ok, c) => timingSafeEqual(c, dado) || ok, false)) { await esperar(700); recusar(401, "codigo"); }
    }
    const donoDe = (req) => { const s = req.headers.get("x-sophos-dono") ?? ""; return SEGREDO.test(s) ? idDe(s) : recusar(400, "segredo"); };

    async function ler(url) {
        const q = url.searchParams, id = q.get("id") ?? "";
        if (!ID.test(id)) recusar(404, "nao-existe");
        if (!q.has("a")) {
            const info = await lerInfo(id);
            // o cache curto poupa a cota: muita gente confere a mesma versão no mesmo minuto
            if (!info) return json({ erro: "nao-existe" }, 404, { "Cache-Control": "public, max-age=0, s-maxage=30" });
            if (info.parado) return json({ erro: "parado" }, 410, { "Cache-Control": "public, max-age=0, s-maxage=60" });
            return json(info, 200, { "Cache-Control": "public, max-age=0, s-maxage=60" });
        }
        const v = inteiro(q.get("v"), 1, 1e6), k = inteiro(q.get("k"), 0, partesDe(LIMITE)), arquivo = q.get("a");
        if (v === null || k === null || !ARQUIVOS.includes(arquivo)) recusar(400, "pedido");
        const b = await loja.ler(caminho(id, v, arquivo, k));
        if (!b) recusar(404, "nao-existe");
        return new Response(b, { headers: { "Content-Type": "application/octet-stream", "Content-Disposition": "attachment", "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=0, s-maxage=600" } });
    }

    /** Uma parte de um arquivo da versão que ainda vai sair. A que está no ar nunca é tocada. */
    async function guardarParte(req, url) {
        await conferirCodigo(req);
        const id = donoDe(req), q = url.searchParams, v = inteiro(q.get("v"), 1, 1e6), k = inteiro(q.get("k"), 0, partesDe(LIMITE) - 1), arquivo = q.get("a");
        if (v === null || k === null || !ARQUIVOS.includes(arquivo)) recusar(400, "pedido");
        if (Number(req.headers.get("content-length") ?? 0) > PARTE) recusar(413, "grande");
        const info = await lerInfo(id);
        if (v !== (info?.versao ?? 0) + 1) return json({ erro: "versao", versao: info?.versao ?? 0 }, 409);
        const corpo = new Uint8Array(await req.arrayBuffer());
        if (!corpo.length || corpo.length > PARTE) recusar(413, "grande");
        await loja.gravar(caminho(id, v, arquivo, k), corpo, { trocar: true });
        return json({ ok: true });
    }

    /** Todas as partes chegaram: a versão nova passa a valer de uma vez. */
    async function publicar(req, id, d) {
        const info = await lerInfo(id), v = inteiro(d.versao, 1, 1e6), nome = linha(d.nome, 80), autor = linha(d.autor, 40), cartoes = inteiro(d.cartoes, 1, 200_000), notas = inteiro(d.notas, 1, 200_000), arquivos = {};
        if (v !== (info?.versao ?? 0) + 1) return json({ erro: "versao", versao: info?.versao ?? 0 }, 409);
        if (!nome || !autor || cartoes === null || notas === null) recusar(400, "pedido");
        let total = 0;
        for (const a of ARQUIVOS) {
            const bytes = inteiro(d.arquivos?.[a]?.bytes, 1, LIMITE), sha = d.arquivos?.[a]?.sha;
            if (bytes === null || !SHA.test(sha ?? "")) recusar(bytes === null ? 413 : 400, bytes === null ? "grande" : "pedido");
            total += bytes;
            arquivos[a] = { bytes, sha, partes: partesDe(bytes) };
            const tem = await Promise.all(Array.from({ length: arquivos[a].partes }, (_, k) => loja.tamanho(caminho(id, v, a, k))));
            if (tem.some((t, k) => t !== Math.min(PARTE, bytes - k * PARTE))) recusar(409, "faltou-parte");
        }
        if (total > LIMITE) recusar(413, "grande");
        const nova = { id, nome, autor, versao: v, cartoes, notas, quando: agora(), arquivos };
        await gravarInfo(id, nova);
        // quem começou a baixar a versão anterior termina; as mais antigas saem. Apagar não gasta cota
        if (v > 2) await apagarVersao(id, v - 2).catch((erro) => console.error("grupo:", erro));
        return json(nova);
    }
    const apagarVersao = (id, v) => loja.apagar(ARQUIVOS.flatMap((a) => Array.from({ length: partesDe(LIMITE) }, (_, k) => caminho(id, v, a, k))));

    /** Parar não pede o código: quem publicou sempre pode tirar do ar o que é seu. */
    async function parar(id) {
        const info = await lerInfo(id);
        if (info && !info.parado) await gravarInfo(id, { id, versao: info.versao, parado: agora() });
        await loja.apagar(await loja.listar(`grupo/${id}/v`)); // também as partes de um envio que não terminou
        if (!info) recusar(404, "nao-existe");
        return json({ ok: true });
    }

    return async function responder(req) {
        try {
            const url = new URL(req.url);
            if (!loja) recusar(503, "sem-loja");
            if (req.method === "GET") return await ler(url);
            if (req.method === "PUT") return await guardarParte(req, url);
            if (req.method !== "POST") return json({ erro: "metodo" }, 405, { Allow: "GET, PUT, POST" });
            const texto = await req.text();
            if (texto.length > 20_000) recusar(413, "grande");
            let d = null;
            try { d = JSON.parse(texto); } catch { recusar(400, "pedido"); }
            if (d?.acao === "parar") return await parar(donoDe(req));
            await conferirCodigo(req);
            if (d?.acao === "codigo") return json({ ok: true });
            if (d?.acao === "publicar") return await publicar(req, donoDe(req), d);
            return recusar(400, "pedido");
        } catch (erro) {
            if (erro instanceof Recusa) return json({ erro: erro.message }, erro.status);
            console.error("grupo:", erro);
            return json({ erro: "servidor" }, 500);
        }
    };
}
