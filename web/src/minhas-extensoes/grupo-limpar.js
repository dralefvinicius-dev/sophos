/*
 * Baralhos em grupo: tira programas do que veio de outra pessoa. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Um cartão do Anki pode ter programa dentro, e aqui ele rodaria no mesmo endereço do app, com
 * acesso aos cartões e à conta do AnkiWeb. Por isso o conteúdo dos baralhos assinados passa por
 * aqui duas vezes: ao chegar (campos e modelos guardados) e ao aparecer (o cartão já montado,
 * que é o que de fato roda). Também sai o que buscaria imagem ou som em outro site, porque isso
 * contaria a quem publicou que o cartão foi visto. O serviço pesado é do DOMPurify.
 */
import DOMPurify from "./vendor/purify.es.mjs";

import { SEP } from "./grupo-contas.js";

/** Botões que o próprio app e as nossas extensões põem no cartão. */
const NOSSOS = { onclick: /^pycmd\('(?:play:[qa]:\d+|sophos:[a-z]+:[a-z]+)'\);\s*return false;?$/, onkeypress: /^_typeAnsPress\(\);?$/ };
/** O programa do cartão de imagem do Anki, o único que volta, sempre com este texto. */
const OCLUSAO = "<script>try { anki.imageOcclusion.setup(); } catch (e) { console.error(e); }</script>", TEM_OCLUSAO = /<script[^>]*>[^<]*anki\.imageOcclusion\.setup\(\)[\s\S]*?<\/script\s*>/i;
const PROIBIDAS = ["script", "iframe", "frame", "frameset", "object", "embed", "applet", "base", "link", "meta", "form", "portal", "template", "slot", "foreignobject", "use", "animate", "set", "animatemotion", "animatetransform", "animatecolor"];
const ENDERECOS = new Set(["src", "srcset", "poster", "background", "data", "href", "xlink:href", "action", "formaction", "cite", "longdesc", "lowsrc", "dynsrc", "manifest", "ping", "profile", "codebase", "usemap", "icon"]);

/** Arquivo do próprio baralho ("figura.jpg") ou imagem embutida. */
function arquivoDaqui(v) {
    const t = v.replace(/[\u0000-\u0020\u00a0\u1680\u2000-\u200f\u2028-\u202f\u205f\u3000\ufeff]+/g, "");
    return /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,/i.test(t) || !/^(?:[a-z][a-z0-9+.-]*:|[/\\])/i.test(t);
}
function linkDeFora(v) {
    try {
        const u = new URL(v);
        return ["mailto:", "tel:"].includes(u.protocol) || (["http:", "https:"].includes(u.protocol) && u.host !== globalThis.location?.host);
    } catch {
        return false;
    }
}
/** Folha de estilo sem busca em outro site. Escrita disfarçada com \75\72\6c é tratada como suspeita. */
export function limparCss(css) {
    const nua = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\\([0-9a-f]{1,6})\s?/gi, (_, x) => { const c = parseInt(x, 16); return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : ""; }).replace(/\\(.)/g, "$1");
    const busca = /@import|(?:url|src|image|image-set|cross-fade)\s*\(|expression\s*\(|-moz-binding|behavior\s*:/i;
    if (!busca.test(nua)) return css;
    if (!busca.test(css)) return "";
    const limpo = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@import[^;]*(?:;|$)/gi, "").replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"']*))\s*\)/gi, (tudo, a, b, c) => (arquivoDaqui((a ?? b ?? c ?? "").trim()) && !/\\/.test(tudo) ? tudo : "none"));
    return /@import|(?:src|image|image-set|cross-fade)\s*\(|expression\s*\(|-moz-binding|behavior\s*:|url\((?!\s*["']?(?:data:image\/|[^:/\\"')]+["']?\s*\)))/i.test(limpo) ? "" : limpo;
}

let purificador = null;
function motor() {
    if (purificador) return purificador;
    const p = DOMPurify(window);
    p.addHook("uponSanitizeElement", (no, dados) => { if (dados.tagName === "style") no.textContent = limparCss(no.textContent ?? ""); });
    p.addHook("uponSanitizeAttribute", (no, dados) => {
        const nome = dados.attrName, valor = dados.attrValue;
        if (NOSSOS[nome]) dados.forceKeepAttr = NOSSOS[nome].test(valor.trim());
        else if (nome === "style") { dados.attrValue = limparCss(valor); dados.keepAttr = !!dados.attrValue; }
        else if (/^(?:xlink:)?href$/.test(nome) && no.nodeName.toLowerCase() === "a") dados.keepAttr = valor === "#" || linkDeFora(valor);
        else if (ENDERECOS.has(nome)) dados.keepAttr = nome !== "srcset" && arquivoDaqui(valor);
        else if (/url\s*\(|\\/i.test(valor) && /^(?:fill|stroke|filter|mask|clip-path|marker(?:-start|-mid|-end)?|cursor)$/.test(nome)) dados.keepAttr = /^url\(\s*["']?#[\w-]+["']?\s*\)$/i.test(valor.trim());
    });
    p.addHook("afterSanitizeAttributes", (no) => {
        if (no.nodeName.toLowerCase() === "a" && linkDeFora(no.getAttribute("href") ?? "")) { no.setAttribute("target", "_blank"); no.setAttribute("rel", "noopener noreferrer"); }
    });
    return (purificador = p);
}
const OPCOES = { FORBID_TAGS: PROIBIDAS, ADD_ATTR: ["target"], FORCE_BODY: true, ALLOW_DATA_ATTR: true, ALLOW_UNKNOWN_PROTOCOLS: false, KEEP_CONTENT: true };
/** No MathJax, \href e \require abrem endereços e pacotes. */
const semLinkNaConta = (t) => t.replace(/\\(?:href|require|url|unicode|cssId|class|style|data|def|newcommand|renewcommand|let|gdef|edef)(?![a-z])/gi, "\\mathrm");

/** O cartão montado, como vai aparecer. */
export function limparCartao(html) {
    const oclusao = TEM_OCLUSAO.test(html) && html.includes("image-occlusion-container");
    return semLinkNaConta(motor().sanitize(html, OPCOES)) + (oclusao ? OCLUSAO : "");
}

/** Formatação comum, com atributos sem endereço nenhum: fica letra por letra como veio. */
const SIMPLES = /<\/?(?:b|i|u|s|em|strong|br|hr|div|span|p|ul|ol|li|sub|sup|small|mark|font|table|tbody|thead|tr|td|th|blockquote|code|pre|h[1-6]|details|summary|center)(?:\s+(?:class|style|align|color|size|face|dir|lang|colspan|rowspan|border|open|data-[a-z-]+)(?:=(?:"[^"<>\\]*"|'[^'<>\\]*'|[^\s"'<>=`\\]+))?)*\s*\/?>|<img(?:\s+(?:alt|width|height|class)(?:="[^"<>]*")?)*\s+src="[^"<>:/\\]+"(?:\s+(?:alt|width|height|class)(?:="[^"<>]*")?)*\s*\/?>/gi;
/** Um campo guardado. O que não tem nada de estranho volta igual. */
export function limparCampo(t) {
    if (!t.includes("<") && !t.includes("\\")) return t;
    const conta = /\\(?:href|require)/i.test(t) ? semLinkNaConta(t) : t;
    if (!conta.replace(SIMPLES, (m) => (/url\s*\(|image\s*\(|src\s*\(/i.test(m) ? "<" : "")).includes("<")) return conta;
    return motor().sanitize(conta, OPCOES);
}
export const limparCampos = (flds) => flds.split(SEP).map(limparCampo).join(SEP);

/**
 * O modelo de um tipo de nota. Aqui não dá para montar a página (as marcas {{ }} ficam no meio das
 * etiquetas), então só sai o que é claramente programa; quem garante é a limpeza do cartão montado.
 */
export function limparModelo(t) {
    const oclusao = TEM_OCLUSAO.test(t) && t.includes("image-occlusion-container");
    let antes, s = t;
    do {
        antes = s;
        s = s.replace(/<script\b[\s\S]*?(?:<\/script\s*>|$)/gi, "").replace(/<\/?(?:script|iframe|frame|object|embed|base|link|meta|form|portal|animate|set)\b[^>]*>?/gi, "")
            .replace(/(<[^>]*?)[\s/"']on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]*)/gi, "$1 ").replace(/(?:javascript|vbscript)\s*:/gi, "").replace(/(<[^>]*?\s(?:src|srcset|poster|background|data|xlink:href)\s*=\s*["']?\s*)(?:https?:)?\/\/[^"'\s>]*/gi, "$1");
    } while (s !== antes);
    s = s.replace(/<style\b([^>]*)>([\s\S]*?)<\/style\s*>/gi, (_, a, css) => `<style${a}>${limparCss(css)}</style>`);
    return oclusao ? s.replace(/(<canvas id="image-occlusion-canvas"[^>]*><\/canvas>\s*<\/div>)/i, `$1\n${OCLUSAO}`) : s;
}
