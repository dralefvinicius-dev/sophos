/*
 * Toque duplo: extensão do Sophos.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Os botões de resposta aparecem no mesmo lugar de "Mostrar Resposta". Sem isto, dois
 * toques rápidos respondem o cartão antes de você ver a resposta, e a revisão fica gravada.
 */
const ESPERA = 400, PERTO = 28;

/**
 * Quando a tela muda debaixo do dedo, ignora o segundo toque dado no mesmo ponto.
 * Toque em outro lugar e teclado passam na hora. `vale(e)` diz quais toques vigiar.
 */
export function vigiarToqueDuplo(vale = () => true) {
    let ate = 0, x = -1e3, y = -1e3;
    const telaMudou = () => { ate = performance.now() + ESPERA; };
    const filtrar = (e) => {
        if (e.detail === 0) return;
        // a posição vale para qualquer toque; só os de `vale` podem ser ignorados
        if (vale(e) && performance.now() < ate && Math.hypot(e.clientX - x, e.clientY - y) < PERTO) {
            e.stopPropagation();
            e.preventDefault();
        } else {
            [x, y] = [e.clientX, e.clientY];
        }
    };
    document.addEventListener("click", filtrar, true);
    return { telaMudou, parar: () => document.removeEventListener("click", filtrar, true) };
}

export default {
    name: "Toque duplo",
    setup(api) {
        const guarda = vigiarToqueDuplo((e) => {
            if (!e.target.closest?.(".reviewer-bar .middle button, .ms-acoes button")) return false;
            // a tela só muda depois de o motor responder: já conta a partir do toque
            queueMicrotask(guarda.telaMudou);
            return true;
        });
        api.hooks.reviewerDidShowQuestion.append(guarda.telaMudou);
        api.hooks.reviewerDidShowAnswer.append(guarda.telaMudou);
        api.onUnload(guarda.parar);
    },
};
