/*
 * Baralhos em grupo: o que é lido e gravado na coleção. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * O baralho viaja como um .apkg comum, exportado e importado pelo motor do Anki, sem datas nem
 * opções. A importação não toca nos cartões que já existem: só troca o texto das notas. O que ela
 * faria de indesejado (misturar com um baralho de mesmo nome, trocar a descrição dele, apagar
 * etiquetas, passar por cima do que a pessoa editou) é acertado logo depois, na mesma ação, que
 * "Desfazer" tira de uma vez.
 *
 * O que o app lembra fica na configuração da coleção: vai na cópia e na sincronização.
 *   sophosGruposAssina e sophosGruposPublica   as duas listas
 *   sophosGrupo:<id>                           uma marca por nota (ver grupo-contas.js)
 * O que é publicado não entra no "Desfazer": quem perdesse o segredo não conseguiria tirar do ar.
 */
import { fileToEnginePath, newExportPath, takeEngineExport } from "$web/app/files";
import { getEngine } from "$web/app/backend";

import { temCpf } from "./criar-pessoal.js";
import { comparar, escreverMarca, etiquetasDoGrupo, juntarEtiquetas, lerMarca, marcasDaLista, mudancasDesde, nomeLivre, resumo, SEP } from "./grupo-contas.js";
import { limparCampos, limparCss, limparModelo } from "./grupo-limpar.js";

const quieto = { alertOnError: false };
const CHAVE = { assina: "sophosGruposAssina", publica: "sophosGruposPublica" }, PLANO = "andamento.json", PACOTE = "andamento.apkg";
const SEMPRE = 1, NUNCA = 2, PAUSAR = 0;
export const DO_GRUPO = " (grupo)";

export function criarDados({ api }) {
    const { backend, db } = api;
    const bytes = (x) => new TextEncoder().encode(JSON.stringify(x));
    const lerConfig = (val, padrao) => backend.getConfigJson({ val }, quieto).then((r) => JSON.parse(new TextDecoder().decode(r.json)), () => padrao);
    const gravarConfig = (key, x, undoable = true) => backend.setConfigJson({ key, valueJson: bytes(x), undoable }, quieto);
    const emPartes = (lista, q = 400) => Array.from({ length: Math.ceil(lista.length / q) }, (_, i) => lista.slice(i * q, (i + 1) * q));
    const perguntas = (l) => l.map((_, i) => `?${i + 1}`).join(",");
    /** Cartões de um baralho, dentro ou fora de um baralho temporário. */
    const dentro = (dids) => { const l = dids.join(","); return `(c.did in (${l}) or (c.odid<>0 and c.odid in (${l})))`; };

    async function estado() {
        const [assina, publica] = await Promise.all([CHAVE.assina, CHAVE.publica].map((k) => lerConfig(k, [])));
        return { assina: Array.isArray(assina) ? assina : [], publica: Array.isArray(publica) ? publica : [] };
    }
    const marcasDe = async (id) => (await lerConfig(`sophosGrupo:${id}`, null)) ?? {};
    const gravarMarcas = (id, m, desfaz) => gravarConfig(`sophosGrupo:${id}`, m, desfaz);
    /** Muda um item de uma das listas sem perder o que outra tela gravou. Null tira. */
    async function mudar(qual, id, mudancas, desfaz) {
        const lista = (await estado())[qual], i = lista.findIndex((x) => x.id === id);
        if (mudancas === null) { if (i >= 0) lista.splice(i, 1); }
        else if (i < 0) lista.push({ id, ...mudancas });
        else lista[i] = { ...lista[i], ...mudancas };
        await gravarConfig(CHAVE[qual], lista, desfaz);
    }

    async function deUmaVez(nome, fn) {
        const { val } = await backend.addCustomUndoEntry({ val: nome }, quieto);
        // juntar a cada passo: o motor só lembra das últimas 30 ações
        const juntar = () => backend.mergeUndoEntries({ val }, quieto);
        try {
            const r = await fn(juntar);
            await juntar();
            return r;
        } catch (erro) {
            await juntar().then(() => backend.undo({}, quieto)).catch(() => {});
            throw erro;
        }
    }
    const baralhosDoMotor = async () => (await backend.getDeckNames({ skipEmptyDefault: false, includeFiltered: true }, quieto)).entries.map((e) => ({ did: String(e.id), nome: e.name }));

    // --- publicar
    /** Os baralhos que dá para publicar: com cartões, e que não sejam de outra pessoa. */
    async function paraPublicar() {
        const [arvore, { assina }, porBaralho] = await Promise.all([backend.deckTree({ now: BigInt(Math.floor(Date.now() / 1000)) }, quieto), estado(), db.all("select case when odid then odid else did end d, count(*) from cards group by d")]);
        const total = new Map(porBaralho.map(([d, q]) => [String(d), q])), deOutros = new Set(assina.map((x) => x.did)), saida = [];
        const somar = (no) => no.children.reduce((t, f) => t + somar(f), total.get(String(no.deckId)) ?? 0);
        (function andar(no, antes) {
            for (const f of no.children) {
                const nome = antes ? `${antes}::${f.name}` : f.name, did = String(f.deckId), q = somar(f);
                if (f.filtered || deOutros.has(did)) continue;
                if (q) saida.push({ did, nome, curto: f.name, rotulo: nome.replaceAll("::", " › "), cartoes: q });
                andar(f, nome);
            }
        })(arvore, "");
        return saida;
    }
    async function familia(did) {
        const nomes = await baralhosDoMotor(), eu = nomes.find((b) => b.did === String(did));
        return eu ? { raiz: eu.nome, dids: nomes.filter((b) => b.nome === eu.nome || b.nome.startsWith(`${eu.nome}::`)).map((b) => b.did) } : null;
    }
    /** O que vai para o grupo, em texto: { lista, cartoes, midia }. Null se o baralho não existe mais. */
    async function montarLista(did, nome) {
        const f = await familia(did);
        if (!f) return null;
        const linhas = await db.all(`select n.guid, n.mid, n.flds, n.tags from notes n where n.id in (select c.nid from cards c where ${dentro(f.dids)}) order by n.id`);
        const cartoes = Number(await db.scalar(`select count(*) from cards c where ${dentro(f.dids)}`)), tipos = [], onde = new Map();
        for (const [, mid] of linhas) {
            if (onde.has(String(mid))) continue;
            const t = await backend.getNotetype({ ntid: BigInt(mid) }, quieto);
            onde.set(String(mid), tipos.length);
            tipos.push({ nome: t.name, campos: t.fields.map((c) => c.name) });
        }
        return { cartoes, comCpf: linhas.filter(([, , flds]) => temCpf(flds)).length, midia: linhas.filter(([, , flds]) => /<img|\[sound:/i.test(String(flds))).length, lista: { v: 1, nome: nome ?? f.raiz.split("::").at(-1), raiz: f.raiz, tipos, notas: linhas.map(([guid, mid, flds, tags]) => [String(guid), onde.get(String(mid)), String(flds), etiquetasDoGrupo(tags)]) } };
    }
    /** O .apkg do baralho, sem datas, respostas nem opções. */
    async function exportar(did, nome) {
        const outPath = newExportPath(`${nome}.apkg`);
        await backend.exportAnkiPackage({ outPath, options: { withScheduling: false, withDeckConfigs: false, withMedia: true, legacy: false }, limit: { limit: { case: "deckId", value: BigInt(did) } } }, quieto);
        return takeEngineExport(outPath);
    }
    async function anotarPublicacao(item, lista) {
        await mudar("publica", item.id, item, false);
        if (lista) await gravarMarcas(item.id, marcasDaLista(lista), false);
    }
    /** Quantas notas mudaram desde a última versão publicada. Null se o baralho foi apagado. */
    async function mudou(item) {
        const m = await montarLista(item.did, item.nome);
        return m && { ...m, mudancas: mudancasDesde(m.lista, await marcasDe(item.id)) };
    }

    // --- assinar e atualizar
    /** As notas da coleção com estes guids: Map de guid para { nid, mid, flds, tags }. */
    async function notasDaqui(guids) {
        const achadas = new Map();
        for (const parte of emPartes([...guids])) for (const [guid, nid, mid, flds, tags] of await db.all(`select guid, id, mid, flds, tags from notes where guid in (${perguntas(parte)})`, ...parte)) achadas.set(String(guid), { nid: String(nid), mid: String(mid), flds: String(flds), tags: String(tags) });
        return achadas;
    }
    /** O que muda ao trazer esta lista. */
    async function verMudancas(id, lista) {
        const marcas = await marcasDe(id);
        return comparar(lista, marcas, await notasDaqui(new Set([...lista.notas.map((x) => x[0]), ...Object.keys(marcas)])));
    }
    const notasDoBaralho = async (id) => { const marcas = await marcasDe(id); return notasDaqui(Object.keys(marcas).filter((g) => marcas[g] !== "x")); };

    async function guardarPlano(plano, pacote) {
        await api.files.put(PACOTE, pacote);
        await api.files.put(PLANO, new Blob([JSON.stringify(plano)], { type: "application/json" }));
    }
    const largarPlano = () => Promise.all([api.files.remove(PLANO), api.files.remove(PACOTE)]).catch((erro) => console.error("Decks em grupo:", erro));

    /**
     * Traz uma versão. `escolhas` diz, por guid, qual texto fica quando os dois lados mudaram:
     * "minha", "grupo" ou "duas". O plano é guardado antes: se o iPhone fechar o app no meio,
     * `retomar` termina na próxima abertura, com o mesmo retrato do que havia antes.
     */
    async function trazer({ info, lista, pacote, escolhas = {} }) {
        const marcas = await marcasDe(info.id), g = await estado(), item = g.assina.find((x) => x.id === info.id) ?? null;
        const [nomes, cids, nids, tipos] = await Promise.all([baralhosDoMotor(), db.all("select id from cards"), db.all("select id from notes"), backend.getNotetypeNames({}, quieto)]);
        const aqui = await notasDaqui(new Set([...lista.notas.map((x) => x[0]), ...Object.keys(marcas)])), baralhos = [];
        for (const b of nomes) {
            const d = await backend.getDeck({ did: BigInt(b.did) }, quieto);
            if (d.kind.case === "normal") baralhos.push({ ...b, descricao: d.kind.value.description, markdown: d.kind.value.markdownDescription, opcoes: String(d.kind.value.configId) });
        }
        const plano = {
            info: { id: info.id, nome: info.nome, autor: info.autor, versao: info.versao, cartoes: info.cartoes, quando: info.quando }, lista, escolhas, marcas, item,
            antes: { baralhos, nomes: nomes.map((b) => b.nome.toLowerCase()), cids: cids.map(([x]) => String(x)), nids: nids.map(([x]) => String(x)), tipos: tipos.entries.map((t) => String(t.id)), notas: [...aqui] },
        };
        await guardarPlano(plano, pacote);
        try {
            return await aplicar(plano, pacote);
        } finally {
            await largarPlano();
        }
    }
    /** Termina o que ficou pela metade. Devolve o nome do baralho, ou null se não havia nada. */
    async function retomar() {
        const [p, pacote] = await Promise.all([api.files.get(PLANO), api.files.get(PACOTE)]);
        if (!p || !pacote) return null;
        const plano = await p.text().then(JSON.parse).catch(() => null);
        if (!plano?.info) { await largarPlano(); return null; }
        const feito = (await estado()).assina.find((x) => x.id === plano.info.id)?.versao === plano.info.versao;
        try {
            if (!feito) await aplicar(plano, pacote);
        } catch (erro) {
            // tenta de novo na próxima abertura, no máximo três vezes
            if ((plano.tentativas = (plano.tentativas ?? 0) + 1) < 3) await guardarPlano(plano, pacote);
            else await largarPlano();
            throw erro;
        }
        await largarPlano();
        return feito ? null : plano.info.nome;
    }

    async function aplicar(plano, pacote) {
        const { info, lista, escolhas, marcas, item, antes } = plano, aqui = new Map(antes.notas), mudancas = comparar(lista, marcas, aqui);
        const caminho = await fileToEnginePath(pacote, `${info.id}.apkg`);
        try {
            return await deUmaVez(item ? "Atualizar deck do grupo" : "Assinar deck", async (juntar) => {
                await backend.importAnkiPackage({ packagePath: caminho, options: { mergeNotetypes: false, updateNotes: SEMPRE, updateNotetypes: NUNCA, withScheduling: false, withDeckConfigs: false } }, quieto);
                await juntar();

                // --- o que chegou de fato
                const eraNota = new Set(antes.nids), eraCartao = new Set(antes.cids), daLista = new Map(lista.notas.map((x) => [x[0], x])), demais = [], chegaram = new Map();
                for (const [nid, guid] of await db.all("select id, guid from notes")) if (!eraNota.has(String(nid))) chegaram.set(String(guid), String(nid));
                for (const [guid, nid] of chegaram) if (!daLista.has(guid) || marcas[guid]) demais.push(nid); // fora da lista mostrada, ou apagada aqui de propósito
                if (demais.length) await backend.removeNotes({ noteIds: demais.map(BigInt), cardIds: [] }, quieto);
                await juntar();
                const agora = await notasDaqui(daLista.keys());

                // --- o texto que fica em cada nota
                const minhas = new Set(mudancas.minhas.map((x) => x.guid)), conflito = new Map(mudancas.conflitos.map((x) => [x.guid, escolhas[x.guid] ?? "minha"])), trocar = [], copias = [], novasMarcas = {}, presas = [];
                const mudou = new Set([...mudancas.corrigidas, ...mudancas.conflitos].map((x) => x.guid)), nomesDosCampos = new Map();
                const mesmosCampos = async (mid, tipo) => {
                    if (!nomesDosCampos.has(mid)) nomesDosCampos.set(mid, (await backend.getNotetype({ ntid: BigInt(mid) }, quieto)).fields.map((c) => c.name).join(SEP));
                    return nomesDosCampos.get(mid) === lista.tipos[tipo].campos.join(SEP);
                };
                for (const [guid, [, tipo, doGrupo, etiquetasDele]] of daLista) {
                    const nota = agora.get(guid), eu = aqui.get(guid);
                    if (!nota) { novasMarcas[guid] = "x"; continue; }
                    const ficaMinha = eu && (minhas.has(guid) || conflito.get(guid) === "minha");
                    let limpa = limparCampos(nota.flds);
                    // o motor pula a nota quando o tipo dela mudou aqui ou quando os dois lados gravaram no mesmo segundo:
                    // com os mesmos campos dá para pôr o texto direto; com outros, a pessoa fica com a dela
                    if (eu && !ficaMinha && mudou.has(guid) && nota.flds === eu.flds && resumo(eu.flds) !== resumo(doGrupo)) {
                        if (await mesmosCampos(nota.mid, tipo)) limpa = limparCampos(doGrupo);
                        else presas.push(guid);
                    }
                    const fica = ficaMinha ? eu.flds : limpa, tags = eu ? juntarEtiquetas(eu.tags, etiquetasDele) : null;
                    if (conflito.get(guid) === "duas") copias.push({ guid, eu });
                    if (fica !== nota.flds || (tags && tags.join(" ") !== juntarEtiquetas(nota.tags, "").join(" "))) trocar.push({ nid: nota.nid, flds: fica, tags });
                    // o resumo daqui é o do texto do grupo, mesmo quando fica o da pessoa: assim o app sabe que ela mexeu
                    novasMarcas[guid] = { grupo: resumo(doGrupo), aqui: minhas.has(guid) ? lerMarca(marcas[guid]).aqui : conflito.get(guid) === "minha" ? resumo(limparCampos(doGrupo)) : resumo(limpa) };
                }
                if (trocar.length) {
                    const notas = [];
                    for (const t of trocar) {
                        const nota = await backend.getNote({ nid: BigInt(t.nid) }, quieto), campos = t.flds.split(SEP);
                        if (campos.length !== nota.fields.length) continue;
                        nota.fields = campos;
                        if (t.tags) nota.tags = t.tags;
                        notas.push(nota);
                    }
                    await backend.updateNotes({ notes: notas, skipUndoEntry: false }, quieto);
                    await juntar();
                    // o motor pode acertar acentos ao gravar: o resumo é do que ficou
                    const gravadas = await notasDaqui(daLista.keys());
                    for (const [guid, m] of Object.entries(novasMarcas)) if (m !== "x" && !minhas.has(guid) && conflito.get(guid) !== "minha") m.aqui = resumo(gravadas.get(guid).flds);
                }

                // --- os tipos de nota que vieram junto
                const eraTipo = new Set(antes.tipos);
                for (const { id, name } of (await backend.getNotetypeNames({}, quieto)).entries) {
                    if (eraTipo.has(String(id))) continue;
                    const t = await backend.getNotetype({ ntid: id }, quieto);
                    t.name = name.includes(DO_GRUPO.trim()) ? name : `${name.replace(/\++$/, "")}${DO_GRUPO}`;
                    t.config.css = limparCss(t.config.css);
                    for (const m of t.templates) for (const k of ["qFormat", "aFormat", "qFormatBrowser", "aFormatBrowser"]) m.config[k] = limparModelo(m.config[k]);
                    await backend.updateNotetype(t, quieto);
                    await juntar();
                }

                // --- os cartões novos: no baralho do grupo e no fim da fila
                const cartoesNovos = (await db.all("select id, did, due from cards order by due, ord")).map(([id, did]) => ({ cid: String(id), did: String(did) })).filter((c) => !eraCartao.has(c.cid));
                const did = await arrumarBaralhos({ info, lista, item, antes, cartoesNovos, juntar, jaTinha: [...daLista.keys()].map((x) => aqui.get(x)?.nid).filter(Boolean) });
                if (copias.length) await copiarMinhas(info, copias, did);
                await juntar();
                await porNoFim(cartoesNovos.map((c) => c.cid));
                await juntar();

                // --- pausas: o que saiu do grupo e as lacunas que deixaram de existir
                const pausar = [];
                for (const { guid, local } of mudancas.sairam) {
                    const m = lerMarca(marcas[guid]), vivos = (await db.all("select id from cards where nid=? and queue<>-1", Number(local.nid))).map(([x]) => String(x));
                    pausar.push(...vivos);
                    novasMarcas[guid] = { ...m, saiu: true, pausada: vivos.length > 0 };
                }
                for (const [guid, m] of Object.entries(marcas)) if (!daLista.has(guid) && !novasMarcas[guid]) novasMarcas[guid] = aqui.has(guid) ? m : "x";
                if (mudancas.corrigidas.length || trocar.length) {
                    const tocadas = new Set([...agora.values()].map((x) => x.nid));
                    for (const v of (await backend.getEmptyCards({}, quieto)).notes) if (tocadas.has(String(v.noteId)) && !v.willDeleteNote) pausar.push(...v.cardIds.map(String));
                }
                if (pausar.length) await backend.buryOrSuspendCards({ cardIds: pausar.map(BigInt), noteIds: [], mode: PAUSAR }, quieto);
                await juntar();
                const voltar = mudancas.voltaram.filter((x) => x.pausada).map((x) => x.local.nid);
                if (voltar.length) await backend.restoreBuriedAndSuspendedCards({ cids: (await db.all(`select id from cards where queue=-1 and nid in (${voltar.join(",")})`)).map(([x]) => BigInt(x)) }, quieto);

                // --- o que lembrar
                await gravarMarcas(info.id, Object.fromEntries(Object.entries(novasMarcas).map(([k, m]) => [k, typeof m === "string" ? m : escreverMarca(m)])));
                await mudar("assina", info.id, { nome: info.nome, autor: info.autor, versao: info.versao, cartoes: info.cartoes, quando: info.quando, did, parado: undefined });
                return { did, novos: cartoesNovos.length, presas: presas.length, sairam: mudancas.sairam.length };
            });
        } finally {
            await getEngine().removeFile(caminho).catch(() => {});
        }
    }

    /** Leva os cartões que chegaram para o baralho do grupo e desfaz o que a importação fez nos outros. Devolve o did. */
    async function arrumarBaralhos({ info, lista, item, antes, cartoesNovos, juntar, jaTinha }) {
        const nomes = new Map((await baralhosDoMotor()).map((b) => [b.did, b.nome])), eram = new Set(antes.baralhos.map((b) => b.did)), porNome = () => new Map([...nomes].map(([d, x]) => [x.toLowerCase(), d]));
        const garantir = async (nome) => {
            const ja = porNome().get(nome.toLowerCase());
            if (ja) return ja;
            const d = await backend.newDeck({}, quieto);
            d.name = nome;
            const did = String((await backend.addDeck(d, quieto)).id);
            await juntar();
            nomes.set(did, nome);
            return did;
        };
        let did = item && nomes.has(item.did) && eram.has(item.did) ? item.did : null;
        if (!did && !cartoesNovos.length && jaTinha.length) {
            // a pessoa já tinha tudo: o baralho do grupo é aquele onde os cartões estão
            const [linha] = await db.all(`select case when odid then odid else did end d, count(*) q from cards where nid in (${jaTinha.join(",")}) group by d order by q desc limit 1`);
            if (linha) did = String(linha[0]);
        }
        const vieram = [...nomes.keys()].filter((d) => !eram.has(d) && !antes.nomes.includes(nomes.get(d).toLowerCase()));
        did ??= await garantir(nomeLivre(info.nome, info.autor, new Set(antes.nomes)));
        const raiz = nomes.get(did), dela = lista.raiz.toLowerCase(), destinos = new Map();
        for (const c of cartoesNovos) {
            const nome = nomes.get(c.did) ?? "", resto = nome.toLowerCase().startsWith(`${dela}::`) ? nome.slice(lista.raiz.length) : "", alvo = await garantir(raiz + resto);
            if (alvo !== c.did) destinos.set(alvo, [...(destinos.get(alvo) ?? []), c.cid]);
        }
        for (const [alvo, cids] of destinos) {
            await backend.setDeck({ cardIds: cids.map(BigInt), deckId: BigInt(alvo) }, quieto);
            await juntar();
        }
        // o que a importação criou e ficou vazio, do mais fundo para o mais raso
        const cheios = new Set((await db.all("select distinct did from cards union select distinct odid from cards")).map(([x]) => String(x)));
        for (const d of vieram.sort((a, b) => nomes.get(b).length - nomes.get(a).length)) {
            const nome = nomes.get(d);
            if (d === did || cheios.has(d) || [...nomes].some(([x, y]) => x !== d && y.startsWith(`${nome}::`))) continue;
            await backend.removeDecks({ dids: [BigInt(d)] }, quieto);
            nomes.delete(d);
            await juntar();
        }
        // descrição e opções dos baralhos daqui; os que ficaram do grupo não trazem descrição (ela aceita programas)
        for (const d of nomes.keys()) {
            const b = antes.baralhos.find((x) => x.did === d), deck = await backend.getDeck({ did: BigInt(d) }, quieto);
            if (deck.kind.case !== "normal") continue;
            const v = deck.kind.value, certo = b ?? { descricao: "", markdown: false, opcoes: String(v.configId) };
            if (v.description === certo.descricao && String(v.configId) === certo.opcoes) continue;
            Object.assign(v, { description: certo.descricao, markdownDescription: certo.markdown, configId: BigInt(certo.opcoes) });
            await backend.updateDeck(deck, quieto);
            await juntar();
        }
        return did;
    }
    /** "As duas": o texto da pessoa vira uma nota nova, com cartões novos. O guid é tirado do original, para não duplicar se a ação for refeita. */
    async function copiarMinhas(info, copias, did) {
        const pedidos = [];
        for (const { guid, eu } of copias) {
            const novo = `s${resumo(`${info.id}:${info.versao}:${guid}`)}`;
            if ((await notasDaqui([novo])).size) continue;
            const note = await backend.newNote({ ntid: BigInt(eu.mid) }, quieto);
            Object.assign(note, { guid: novo, fields: eu.flds.split(SEP), tags: juntarEtiquetas(eu.tags, "") });
            pedidos.push({ note, deckId: BigInt(did) });
        }
        if (pedidos.length) await backend.addNotes({ requests: pedidos }, quieto);
    }
    /** Os que chegam entram depois de todos os novos que a pessoa já tinha, na ordem do grupo. */
    async function porNoFim(cids) {
        if (!cids.length) return;
        const deles = new Set(cids), fim = (await db.all("select id, case when odid<>0 and odue<>0 then odue else due end from cards where type=0")).reduce((m, [id, due]) => (deles.has(String(id)) ? m : Math.max(m, Number(due) + 1)), 0);
        await backend.sortCards({ cardIds: cids.map(BigInt), startingFrom: fim, stepSize: 1, randomize: false, shiftExisting: false }, quieto);
        const proxima = fim + cids.length;
        if (proxima > Number(await lerConfig("nextPos", 0))) await gravarConfig("nextPos", proxima);
    }

    /** Notas que saíram do grupo e continuam aqui. */
    async function foraDoGrupo(id) {
        const marcas = await marcasDe(id), guids = Object.keys(marcas).filter((g) => lerMarca(marcas[g])?.saiu);
        return [...(await notasDaqui(guids))].map(([guid, x]) => ({ guid, ...x }));
    }
    async function apagarForaDoGrupo(id) {
        const notas = await foraDoGrupo(id), marcas = await marcasDe(id);
        await deUmaVez("Apagar cartões que saíram do grupo", async () => {
            await backend.removeNotes({ noteIds: notas.map((x) => BigInt(x.nid)), cardIds: [] }, quieto);
            for (const x of notas) marcas[x.guid] = "x";
            await gravarMarcas(id, marcas);
        });
    }
    /** Voltam para o estudo e deixam de ser do grupo. */
    async function manterForaDoGrupo(id) {
        const notas = await foraDoGrupo(id), marcas = await marcasDe(id), pausadas = notas.filter((x) => lerMarca(marcas[x.guid]).pausada).map((x) => x.nid);
        await deUmaVez("Voltar a estudar", async () => {
            const cids = pausadas.length ? await db.all(`select id from cards where queue=-1 and nid in (${pausadas.join(",")})`) : [];
            if (cids.length) await backend.restoreBuriedAndSuspendedCards({ cids: cids.map(([x]) => BigInt(x)) }, quieto);
            for (const x of notas) delete marcas[x.guid];
            await gravarMarcas(id, marcas);
        });
    }
    /** Deixa de receber versões. Os cartões ficam, com as datas. */
    async function deixar(id) {
        await deUmaVez("Deixar de assinar", async () => { await mudar("assina", id, null); await backend.removeConfig({ val: `sophosGrupo:${id}` }, quieto); });
    }
    async function esquecerPublicacao(id) {
        await mudar("publica", id, null, false);
        await gravarMarcas(id, null, false);
    }
    /** Os números das notas que vieram de outras pessoas: Map de nid para o id do baralho. */
    async function protegidas() {
        const saida = new Map();
        for (const { id } of (await estado()).assina) for (const x of (await notasDoBaralho(id)).values()) saida.set(x.nid, id);
        return saida;
    }
    /** Quantos cartões de um baralho assinado ainda estão aqui. */
    const quantasFicaram = async (id) => (await notasDoBaralho(id)).size;

    return { estado, mudar, marcasDe, paraPublicar, montarLista, exportar, anotarPublicacao, mudou, verMudancas, trazer, retomar, foraDoGrupo, apagarForaDoGrupo, manterForaDoGrupo, deixar, esquecerPublicacao, protegidas, quantasFicaram, familia };
}
