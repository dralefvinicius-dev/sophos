/*
 * Baralhos em grupo: a função da Vercel (/api/grupo). Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Os arquivos ficam num espaço privado do Vercel Blob: só esta função os lê. Precisa de duas
 * coisas no projeto: o espaço ligado a ele e a variável GRUPO_CODIGOS, com os códigos de quem
 * pode publicar separados por vírgula (cada um com 12 letras ou mais). Sem elas, responde 503.
 */
import { del, get, head, list, put, BlobNotFoundError } from "@vercel/blob";

import { criarServidor } from "./regras.mjs";

const access = "private";
export const loja = {
    async ler(caminho, { fresco = false } = {}) {
        const r = await get(caminho, { access, ...(fresco && { useCache: false }) });
        return r?.statusCode === 200 ? new Uint8Array(await new Response(r.stream).arrayBuffer()) : null;
    },
    gravar: (caminho, dados, { trocar = false } = {}) => put(caminho, Buffer.from(dados), { access, allowOverwrite: trocar, contentType: "application/octet-stream", cacheControlMaxAge: 60 }),
    tamanho: (caminho) => head(caminho).then((b) => b.size, (erro) => { if (erro instanceof BlobNotFoundError) return null; throw erro; }),
    apagar: async (caminhos) => { for (let i = 0; i < caminhos.length; i += 500) await del(caminhos.slice(i, i + 500)); },
    async listar(prefix) {
        const achados = [];
        for (let cursor; ;) {
            const r = await list({ prefix, cursor, limit: 1000 });
            achados.push(...r.blobs.map((b) => b.pathname));
            if (!r.hasMore) return achados;
            cursor = r.cursor;
        }
    },
};
const temLoja = () => !!(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);

export default { fetch: (req) => criarServidor({ loja: temLoja() ? loja : null, codigos: process.env.GRUPO_CODIGOS })(req) };
