// Copyright: Ankitects Pty Ltd and contributors
// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html

import { afterAll, beforeAll, describe, expect, test } from "bun:test";

import { criarServidor, idDe as idNoServidor, PARTE } from "../pt-br/servidor/regras.mjs";
import {
    comparar,
    diferencas,
    escreverMarca,
    etiquetasDoGrupo,
    juntarEtiquetas,
    lerLink,
    lerMarca,
    listaValida,
    marcasDaLista,
    montarLink,
    mudancasDesde,
    nomeLivre,
    partesDaNota,
    resumo,
    SEP,
} from "../src/minhas-extensoes/grupo-contas.js";
import { baixarLista, baixarPacote, idDe, lerInfo, novoSegredo, parar, publicar } from "../src/minhas-extensoes/grupo-rede.js";

const CODIGO = "codigo-de-teste";
const lista = (...notas: [string, string, string?][]) => ({
    v: 1,
    nome: "Lei",
    raiz: "Lei",
    tipos: [{ nome: "Básico", campos: ["Frente", "Verso"] }],
    notas: notas.map(([g, f, t]) => [g, 0, f, t ?? ""]),
});
const aqui = (o: Record<string, [string, string?]>) =>
    new Map(Object.entries(o).map(([g, [flds, tags]], i) => [g, { nid: String(i + 1), mid: "1", flds, tags: tags ?? "" }]));
const guids = (l: { guid: string }[]) => l.map((x) => x.guid).join();

describe("o link", () => {
    const id = "abcdefghij234567abcd";
    test("monta e lê de volta, mesmo no meio de uma mensagem", () => {
        const l = montarLink("https://sophos.example", "Direito Administrativo: atos e poderes", id);
        expect(l).toBe(`https://sophos.example/?grupo=direito-administrativo-atos-e-poderes-${id}`);
        expect(lerLink(`Oi! ${l}\nassina aí`)).toBe(id);
        expect(lerLink(id)).toBe(id);
        expect(lerLink(montarLink("https://x.example", "???", id))).toBe(id);
        expect(lerLink(l.toUpperCase())).toBe(id);
    });
    test("recusa o que não é link de baralho", () => {
        for (const t of ["", "oi", "https://sophos.example/", "https://x.example/?grupo=curto", `${id}8`, null]) {
            expect(lerLink(t)).toBeNull();
        }
    });
});

describe("o que mudou", () => {
    const h = resumo;
    const marcas = { a: h("a"), b: h("b"), c: h("c"), d: h("d"), e: h("e"), f: h("f"), g: "x" };
    const local = aqui({ a: ["a"], b: ["b"], c: ["c meu"], d: ["d meu"], e: ["e"], m: ["só minha"] });
    const r = comparar(lista(["a", "a"], ["b", "b novo"], ["c", "c novo"], ["d", "d"], ["f", "f"], ["g", "g"], ["n", "n"]), marcas, local);
    test("separa cada caso", () => {
        expect(guids(r.corrigidas)).toBe("b");
        expect(guids(r.conflitos)).toBe("c");
        expect(guids(r.minhas)).toBe("d");
        expect(guids(r.novas)).toBe("n");
        expect(guids(r.sairam)).toBe("e");
        expect(r.apagadas).toBe(2);
        expect(r.iguais).toBe(1);
    });
    test("os dois lados fizeram a mesma correção: não pergunta", () => {
        const x = comparar(lista(["a", "certo"]), { a: h("errado") }, aqui({ a: ["certo"] }));
        expect([x.conflitos.length, x.corrigidas.length, x.iguais]).toEqual([0, 0, 1]);
    });
    test("o que foi limpo na chegada não conta como mudança da pessoa", () => {
        const m = { a: escreverMarca({ grupo: h("a<script>"), aqui: h("a") }) };
        expect(comparar(lista(["a", "a<script>"]), m, aqui({ a: ["a"] })).iguais).toBe(1);
        expect(guids(comparar(lista(["a", "b"]), m, aqui({ a: ["a"] })).corrigidas)).toBe("a");
    });
    test("depois de ficar com a sua, só pergunta de novo se o grupo mudar outra vez", () => {
        const m = { a: escreverMarca({ grupo: h("v2"), aqui: h("v2") }) };
        expect(guids(comparar(lista(["a", "v2"]), m, aqui({ a: ["meu"] })).minhas)).toBe("a");
        expect(guids(comparar(lista(["a", "v3"]), m, aqui({ a: ["meu"] })).conflitos)).toBe("a");
    });
    test("cartão que saiu e voltou", () => {
        const m = { a: escreverMarca({ grupo: h("a"), aqui: h("a"), saiu: true, pausada: true }) };
        expect(comparar(lista(["b", "b"]), m, aqui({ a: ["a"] })).sairam.length).toBe(0);
        const v = comparar(lista(["a", "a"]), m, aqui({ a: ["a"] }));
        expect(v.voltaram[0].pausada).toBe(true);
    });
    test("ao assinar, o que já existe igual não repete e o diferente pergunta", () => {
        const x = comparar(lista(["a", "a"], ["b", "b"]), {}, aqui({ a: ["a"], b: ["outro"] }));
        expect([x.iguais, guids(x.conflitos), x.novas.length]).toEqual([1, "b", 0]);
    });
    test("as marcas voltam como foram escritas", () => {
        for (const m of [{ grupo: "1", aqui: "1" }, { grupo: "1", aqui: "2" }, { grupo: "1", aqui: "2", saiu: true, pausada: true }, { grupo: "1", aqui: "1", saiu: true, pausada: false }]) {
            expect(lerMarca(escreverMarca(m))).toMatchObject(m);
        }
        expect(lerMarca("x")).toEqual({ apagada: true });
    });
    test("etiquetas: as pessoais não vão, as minhas não somem", () => {
        expect(etiquetasDoGrupo(" marked Lei::art5 LEECH b ")).toBe("Lei::art5 b");
        expect(juntarEtiquetas("marked minha Lei", "lei nova")).toEqual(["Lei", "marked", "minha", "nova"]);
    });
    test("conta as minhas mudanças desde a última versão", () => {
        const antes = marcasDaLista(lista(["a", "a"], ["b", "b"], ["c", "c"]));
        expect(mudancasDesde(lista(["a", "a"], ["b", "b"], ["c", "c"]), antes)).toBe(0);
        expect(mudancasDesde(lista(["a", "a2"], ["b", "b", "x"], ["d", "d"]), antes)).toBe(4);
        expect(mudancasDesde(lista(["a", "a", "marked"], ["b", "b"], ["c", "c"]), antes)).toBe(0);
    });
});

describe("o texto", () => {
    test("diferenças palavra por palavra", () => {
        expect(diferencas("Prazo: 30 dias", "Prazo: 15 dias")).toEqual([{ t: "Prazo:", k: 0 }, { t: "30", k: -1 }, { t: "15", k: 1 }, { t: "dias", k: 0 }]);
        expect(diferencas("a b", "a b")).toEqual([{ t: "a b", k: 0 }]);
        expect(diferencas("", "novo texto")).toEqual([{ t: "novo texto", k: 1 }]);
    });
    test("juntar os pedaços devolve os dois textos", () => {
        const a = "o servidor de carreira tem o prazo de trinta dias para tomar posse", b = "o servidor tem prazo improrrogável de quinze dias úteis para entrar em exercício";
        const d = diferencas(a, b), so = (k: number) => d.filter((x) => x.k === 0 || x.k === k).map((x) => x.t).join(" ");
        expect(so(-1)).toBe(a);
        expect(so(1)).toBe(b);
    });
    test("mostra a nota sem HTML, lacuna nem som", () => {
        const p = partesDaNota(["É de {{c1::quinze dias::prazo}} <b>o</b> prazo&nbsp;[sound:a.mp3]", "", "Lei 8.112, art. 15", "<p>artigo</p>"].join(SEP), ["Texto", "Comentário", "Fonte", "Artigo"]);
        expect([p.principal, p.resposta, p.fonte]).toEqual(["É de quinze dias o prazo", "", "Lei 8.112, art. 15"]);
        expect(partesDaNota(`<script>x</script><img src="a.jpg">${SEP}b`).principal).toBe("Imagem");
    });
    test("nome livre para o baralho", () => {
        expect(nomeLivre("Lei", "Marina", new Set())).toBe("Lei");
        expect(nomeLivre("Lei", "Marina", new Set(["lei"]))).toBe("Lei (Marina)");
        expect(nomeLivre("Lei", "Marina", new Set(["lei", "lei (marina)"]))).toBe("Lei (Marina) 2");
        expect(nomeLivre('A::B"', "", new Set())).toBe("A B");
    });
    test("recusa uma lista estragada", () => {
        expect(listaValida(lista(["a", "a"]))).toBe(true);
        for (const l of [null, {}, lista(), lista(["a", "a"], ["a", "b"]), { ...lista(["a", "a"]), v: 2 }, { ...lista(["a", "a"]), tipos: [] }]) {
            expect(listaValida(l)).toBe(false);
        }
    });
});

describe("o servidor", () => {
    const arquivos = new Map<string, Uint8Array>();
    const loja = {
        ler: async (c: string) => arquivos.get(c) ?? null,
        gravar: async (c: string, d: Uint8Array) => void arquivos.set(c, new Uint8Array(d)),
        tamanho: async (c: string) => arquivos.get(c)?.length ?? null,
        apagar: async (l: string[]) => l.forEach((c) => arquivos.delete(c)),
        listar: async (p: string) => [...arquivos.keys()].filter((c) => c.startsWith(p)),
    };
    const servidor = criarServidor({ loja, codigos: `curto, ${CODIGO} ,outro-codigo-bom`, esperar: async () => {} });
    const original = globalThis.fetch;
    let cabecalhos: Headers[] = [];
    beforeAll(() => {
        globalThis.fetch = ((u: string, o: RequestInit = {}) => {
            const r = new Request(`https://sophos.example${u}`, { method: o.method, headers: o.headers, body: o.body });
            cabecalhos.push(r.headers);
            return servidor(r);
        }) as typeof fetch;
    });
    afterAll(() => {
        globalThis.fetch = original;
    });
    const segredo = novoSegredo();
    const enviar = (versao: number, extra = {}) =>
        publicar({ segredo, codigo: CODIGO, versao, nome: "Lei", autor: "Marina", cartoes: 2, lista: lista(["a", "a"], ["b", `b${versao}`]), pacote: new Blob([`pacote ${versao}`]), ...extra });
    const motivo = (p: Promise<unknown>) => p.then(() => "ok", (e) => e.motivo);

    test("o id sai do segredo, igual dos dois lados", async () => {
        const id = await idDe(segredo);
        expect(id).toMatch(/^[a-z2-7]{20}$/);
        expect(idNoServidor(segredo)).toBe(id);
        expect(await idDe(novoSegredo())).not.toBe(id);
    });
    test("só publica com um código, e código curto não vale", async () => {
        for (const codigo of ["errado-errado", "curto", "", "código-com-acento"]) {
            expect(await motivo(enviar(1, { codigo }))).toBe("codigo");
        }
        expect(arquivos.size).toBe(0);
    });
    test("publica, e quem tem o link lê sem código nem segredo", async () => {
        const r = await enviar(1);
        expect(r.versao).toBe(1);
        cabecalhos = [];
        const info = await lerInfo(await idDe(segredo));
        expect([info.nome, info.autor, info.versao, info.cartoes]).toEqual(["Lei", "Marina", 1, 2]);
        expect((await baixarLista(info)).notas.length).toBe(2);
        expect(await (await baixarPacote(info)).text()).toBe("pacote 1");
        expect(cabecalhos.some((h) => h.has("x-sophos-codigo") || h.has("x-sophos-dono"))).toBe(false);
        expect(JSON.stringify([...arquivos].map(([c, d]) => c + new TextDecoder().decode(d)))).not.toContain(segredo);
        expect(JSON.stringify([...arquivos].map(([c, d]) => c + new TextDecoder().decode(d)))).not.toContain(CODIGO);
    });
    test("a versão certa é a seguinte, e a que está no ar não é tocada antes do fim", async () => {
        expect(await motivo(enviar(1))).toBe("versao");
        expect(await motivo(enviar(3))).toBe("versao");
        const antes = await lerInfo(await idDe(segredo));
        await servidor(new Request("https://x.example/api/grupo?v=2&a=pacote&k=0", { method: "PUT", headers: { "x-sophos-codigo": CODIGO, "x-sophos-dono": segredo }, body: "pela metade" }));
        expect(await lerInfo(antes.id)).toEqual(antes);
        expect((await enviar(2)).versao).toBe(2);
        expect((await enviar(3)).versao).toBe(3);
        expect([...arquivos.keys()].some((c) => c.includes("/v1/"))).toBe(false);
        expect([...arquivos.keys()].some((c) => c.includes("/v2/"))).toBe(true);
    });
    test("outra pessoa com código não mexe no meu baralho", async () => {
        const id = await idDe(segredo), dela = novoSegredo();
        await publicar({ segredo: dela, codigo: "outro-codigo-bom", versao: 1, nome: "Meu", autor: "Rafael", cartoes: 1, lista: lista(["z", "z"]), pacote: new Blob(["z"]) });
        expect((await lerInfo(id)).autor).toBe("Marina");
        expect(await motivo(parar(novoSegredo()))).toBe("nao-existe");
        expect((await lerInfo(id)).versao).toBe(3);
        await parar(dela);
    });
    test("arquivo grande vai em partes, e acima do limite é recusado", async () => {
        const s = novoSegredo(), grande = new Uint8Array(PARTE + 10).map((_, i) => i % 251);
        await publicar({ segredo: s, codigo: CODIGO, versao: 1, nome: "G", autor: "M", cartoes: 1, lista: lista(["a", "a"]), pacote: new Blob([grande]) });
        const info = await lerInfo(await idDe(s));
        expect(info.arquivos.pacote.partes).toBe(2);
        expect(new Uint8Array(await (await baixarPacote(info)).arrayBuffer())).toEqual(grande);
        expect(await motivo(publicar({ segredo: s, codigo: CODIGO, versao: 2, nome: "G", autor: "M", cartoes: 1, lista: lista(["a", "a"]), pacote: new Blob([new Uint8Array(26_000_000)]) }))).toBe("grande");
        await parar(s);
    });
    test("arquivo trocado no caminho é recusado", async () => {
        const info = await lerInfo(await idDe(segredo));
        const c = `grupo/${info.id}/v3/pacote-0`, bom = arquivos.get(c)!;
        arquivos.set(c, new TextEncoder().encode("pacote X"));
        expect(await motivo(baixarPacote(info))).toBe("estragado");
        arquivos.set(c, bom);
    });
    test("parar tira tudo do ar, só com o segredo", async () => {
        const id = await idDe(segredo);
        await parar(segredo);
        expect(await motivo(lerInfo(id))).toBe("parado");
        expect([...arquivos.keys()]).toEqual(expect.arrayContaining([`grupo/${id}/info.json`]));
        expect([...arquivos.keys()].some((c) => c.includes(`${id}/v`))).toBe(false);
    });
    test("pedidos tortos não passam nem revelam nada", async () => {
        const pedir = async (busca: string, o: RequestInit = {}) => (await servidor(new Request(`https://x.example/api/grupo${busca}`, o))).status;
        const bom = { "x-sophos-codigo": CODIGO, "x-sophos-dono": novoSegredo() };
        expect(await pedir("")).toBe(404);
        expect(await pedir("?id=../../info")).toBe(404);
        expect(await pedir(`?id=${"a".repeat(20)}`)).toBe(404);
        expect(await pedir(`?id=${"a".repeat(20)}&a=info.json&v=1&k=0`)).toBe(400);
        expect(await pedir("", { method: "DELETE" })).toBe(405);
        expect(await pedir("", { method: "POST", body: "{", headers: bom })).toBe(400);
        expect(await pedir("", { method: "POST", body: '{"acao":"parar"}' })).toBe(400);
        expect(await pedir("?v=1&a=segredo&k=0", { method: "PUT", body: "x", headers: bom })).toBe(400);
        expect(await pedir("?v=1&a=pacote&k=99", { method: "PUT", body: "x", headers: bom })).toBe(400);
        expect(await pedir("?v=1&a=pacote&k=0", { method: "PUT", body: new Uint8Array(PARTE + 1), headers: bom })).toBe(413);
        const semPartes = { acao: "publicar", versao: 1, nome: "a", autor: "b", cartoes: 1, notas: 1, arquivos: { lista: { bytes: 5, sha: "0".repeat(64) }, pacote: { bytes: 5, sha: "0".repeat(64) } } };
        expect(await pedir("", { method: "POST", body: JSON.stringify(semPartes), headers: bom })).toBe(409);
    });
    test("sem armazenamento ou sem códigos, responde que não está ligado", async () => {
        const semLoja = criarServidor({ loja: null, codigos: CODIGO }), semCodigos = criarServidor({ loja, codigos: "" });
        expect((await semLoja(new Request("https://x.example/api/grupo?id=a"))).status).toBe(503);
        expect((await semCodigos(new Request("https://x.example/api/grupo", { method: "POST", body: '{"acao":"codigo"}', headers: { "x-sophos-codigo": "" } }))).status).toBe(503);
    });
});
