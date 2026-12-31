import { expect, test } from "bun:test";

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import { horaDeOtimizar } from "../src/minhas-extensoes/modo-simples-contas.js";

const DIA = 86_400_000, agora = Date.UTC(2026, 11, 31);

test("espera ter histórico suficiente", () => {
    expect(horaDeOtimizar({ revisoes: 299, dias: 0, ultima: undefined, agora })).toBe(false);
    expect(horaDeOtimizar({ revisoes: 300, dias: 0, ultima: undefined, agora })).toBe(true);
});

test("refaz uma vez por mês, pela conta do motor ou pela data guardada", () => {
    expect(horaDeOtimizar({ revisoes: 900, dias: 29, ultima: undefined, agora })).toBe(false);
    expect(horaDeOtimizar({ revisoes: 900, dias: 30, ultima: agora, agora })).toBe(true);
    expect(horaDeOtimizar({ revisoes: 900, dias: 0, ultima: agora - 2 * DIA, agora })).toBe(false);
    expect(horaDeOtimizar({ revisoes: 900, dias: 0, ultima: agora - 30 * DIA, agora })).toBe(true);
});
