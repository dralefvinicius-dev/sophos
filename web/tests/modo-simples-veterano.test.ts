import { expect, test } from "bun:test";

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import { veterano } from "../src/minhas-extensoes/modo-simples-contas.js";

const DIA = 86_400_000, AGORA = Date.UTC(2026, 11, 31);

test("quem acabou de importar, ou estudou poucos dias, recebe as perguntas", () => {
    expect(veterano(0, 0, AGORA)).toBe(false);
    expect(veterano(40, AGORA - 3 * DIA, AGORA)).toBe(false);
});

test("quem já estuda há mais de um mês, ou respondeu muito, não é interrompido", () => {
    expect(veterano(40, AGORA - 31 * DIA, AGORA)).toBe(true);
    expect(veterano(1001, AGORA - 2 * DIA, AGORA)).toBe(true);
});
