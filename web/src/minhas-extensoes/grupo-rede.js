/*
 * Baralhos em grupo: a conversa com o servidor (/api/grupo, em pt-br/servidor). Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 * Só sai do aparelho o que a pessoa publica. Quem assina manda apenas o id do link.
 */
import { listaValida } from "./grupo-contas.js";

const CAMINHO = "/api/grupo", PARTE = 3_500_000, ESPERA = 60_000, MAIOR_LISTA = 120_000_000;
export const LIMITE = 25_000_000;
const LETRAS = "abcdefghijklmnopqrstuvwxyz234567";

export class ErroDeGrupo extends Error {
    constructor(motivo, extra = {}) { super(FALAS[motivo] ?? FALAS.servidor); this.motivo = FALAS[motivo] ? motivo : "servidor"; Object.assign(this, extra); }
}
const FALAS = {
    "sem-internet": "Não deu para falar com a internet. Confira a conexão e tente de novo.",
    "nao-existe": "Este link não existe. Confira se ele foi copiado inteiro.",
    parado: "Quem publicou parou de compartilhar este deck.",
    codigo: "O código para publicar não está certo. Confira as letras e tente de novo.",
    grande: "Este deck passa de 25 MB. Tire imagens ou áudios grandes, ou publique um deck menor.",
    versao: "Uma versão mais nova já foi enviada de outro aparelho. Toque de novo para enviar a sua por cima.",
    ligar: "Os decks em grupo ainda não foram ligados neste endereço.",
    estragado: "O arquivo chegou incompleto. Nada mudou nos seus cartões. Tente de novo.",
    cpf: "Há um número de CPF nos cartões deste deck, e quem abrir o link veria. Nada foi enviado.",
    servidor: "O servidor não respondeu direito. Tente de novo daqui a pouco.",
};

const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const sha = async (dados) => hex(await crypto.subtle.digest("SHA-256", dados));
export const novoSegredo = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g, "-").replace(/\//g, "_");
/** O id do link, tirado do segredo. A conta é a mesma do servidor. */
export async function idDe(segredo) {
    const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`sophos-grupo:${segredo}`)));
    let bits = 0, n = 0, id = "";
    for (const x of b) {
        n = (n << 8) | x;
        bits += 8;
        while (bits >= 5 && id.length < 20) { bits -= 5; id += LETRAS[(n >> bits) & 31]; }
        n &= (1 << bits) - 1;
    }
    return id;
}

async function pedir(busca, opcoes = {}) {
    let r;
    try {
        r = await fetch(CAMINHO + busca, { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(ESPERA), ...opcoes });
    } catch {
        throw new ErroDeGrupo("sem-internet");
    }
    if (r.ok) {
        // sem a função, o endereço responde com a página do app
        if (/text\/html/.test(r.headers.get("content-type") ?? "")) throw new ErroDeGrupo("ligar");
        return r;
    }
    const d = await r.json().catch(() => ({}));
    throw new ErroDeGrupo(r.status === 503 ? (d.erro ? "ligar" : "sem-internet") : r.status === 413 ? "grande" : d.erro, { versao: d.versao });
}
const texto = (t, max) => (typeof t === "string" ? t.replace(/\s+/g, " ").trim().slice(0, max) : "");
const numero = (n) => (Number.isInteger(n) && n > 0 ? n : 0);

/** O que se sabe de um baralho sem baixar: { id, nome, autor, versao, cartoes, notas, quando, arquivos }. */
export async function lerInfo(id) {
    const d = await (await pedir(`?id=${id}`)).json().catch(() => null), a = d?.arquivos;
    const info = { id, nome: texto(d?.nome, 80), autor: texto(d?.autor, 40), versao: numero(d?.versao), cartoes: numero(d?.cartoes), notas: numero(d?.notas), quando: numero(d?.quando), arquivos: a };
    if (d?.id !== id || !info.nome || !info.autor || !info.versao || !["lista", "pacote"].every((x) => numero(a?.[x]?.bytes) && a[x].bytes <= LIMITE && numero(a[x].partes) && /^[0-9a-f]{64}$/.test(a[x].sha))) throw new ErroDeGrupo("servidor");
    return info;
}
async function baixar(info, arquivo) {
    const { bytes, partes, sha: certo } = info.arquivos[arquivo], pedacos = [];
    if (partes > Math.ceil(LIMITE / PARTE)) throw new ErroDeGrupo("servidor");
    for (let k = 0; k < partes; k++) {
        const r = await pedir(`?id=${info.id}&v=${info.versao}&a=${arquivo}&k=${k}`);
        pedacos.push(await r.arrayBuffer().catch(() => { throw new ErroDeGrupo("sem-internet"); }));
    }
    const tudo = new Blob(pedacos);
    if (tudo.size !== bytes || (await sha(await tudo.arrayBuffer())) !== certo) throw new ErroDeGrupo("estragado");
    return tudo;
}
export const baixarPacote = (info) => baixar(info, "pacote");
export async function baixarLista(info) {
    const leitor = (await baixar(info, "lista")).stream().pipeThrough(new DecompressionStream("gzip")).getReader(), partes = [];
    try {
        for (let soma = 0; ;) {
            const { done, value } = await leitor.read();
            if (done) break;
            if ((soma += value.length) > MAIOR_LISTA) throw new Error("lista grande demais");
            partes.push(value);
        }
        const lista = JSON.parse(await new Blob(partes).text());
        if (listaValida(lista)) return lista;
    } catch (erro) {
        console.error("Decks em grupo:", erro);
    }
    void leitor.cancel().catch(() => {});
    throw new ErroDeGrupo("estragado");
}

const comCodigo = (codigo, segredo) => ({ "x-sophos-codigo": codigo, ...(segredo && { "x-sophos-dono": segredo }) });
const postar = (dados, headers) => pedir("", { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(dados) }).then((r) => r.json());
/** Um código com letras que o cabeçalho não aceita também é um código errado. */
const conferivel = (codigo) => { if (!/^[\x21-\x7e]{1,200}$/.test(codigo)) throw new ErroDeGrupo("codigo"); };
export async function conferirCodigo(codigo) { conferivel(codigo); await postar({ acao: "codigo" }, comCodigo(codigo)); }
export const parar = (segredo) => postar({ acao: "parar" }, { "x-sophos-dono": segredo });

/** Envia uma versão. A que está no ar só é trocada no fim, de uma vez. `andou(0 a 1)`. */
export async function publicar({ segredo, codigo, versao, nome, autor, cartoes, lista, pacote }, andou = () => {}) {
    conferivel(codigo);
    const arquivos = { lista: await new Response(new Blob([JSON.stringify(lista)]).stream().pipeThrough(new CompressionStream("gzip"))).blob(), pacote }, soma = arquivos.lista.size + pacote.size, dados = {};
    if (soma > LIMITE) throw new ErroDeGrupo("grande");
    let foi = 0;
    for (const [a, blob] of Object.entries(arquivos)) {
        dados[a] = { bytes: blob.size, sha: await sha(await blob.arrayBuffer()) };
        for (let k = 0; k * PARTE < blob.size; k++) {
            const parte = blob.slice(k * PARTE, (k + 1) * PARTE);
            await pedir(`?v=${versao}&a=${a}&k=${k}`, { method: "PUT", headers: { "Content-Type": "application/octet-stream", ...comCodigo(codigo, segredo) }, body: parte });
            andou((foi += parte.size) / soma);
        }
    }
    return postar({ acao: "publicar", versao, nome, autor, cartoes, notas: lista.notas.length, arquivos: dados }, comCodigo(codigo, segredo));
}
