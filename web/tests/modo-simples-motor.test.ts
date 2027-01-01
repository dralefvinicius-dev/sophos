import { expect, test } from "bun:test";

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import { horaDeOtimizar } from "../src/minhas-extensoes/modo-simples-contas.js";

const DIA = 86_400_000, agora = Date.UTC(2026, 11, 31);

test("espera ter histórico suficiente", () => {
    expect(horaDeOtimizar({ revisoes: 99, dias: 0, ultima: undefined, agora })).toBe(false);
    expect(horaDeOtimizar({ revisoes: 100, dias: 0, ultima: undefined, agora })).toBe(true);
});

test("até 1.000 revisões, toda semana; depois, uma vez por mês, pela conta do motor ou pela data guardada", () => {
    expect(horaDeOtimizar({ revisoes: 1000, dias: 29, ultima: undefined, agora })).toBe(false);
    expect(horaDeOtimizar({ revisoes: 1000, dias: 30, ultima: agora, agora })).toBe(true);
    expect(horaDeOtimizar({ revisoes: 900, dias: 0, ultima: agora - 2 * DIA, agora })).toBe(false);
    expect(horaDeOtimizar({ revisoes: 1000, dias: 0, ultima: agora - 30 * DIA, agora })).toBe(true);
    expect([6, 7].map((dias) => horaDeOtimizar({ revisoes: 999, dias, ultima: undefined, agora }))).toEqual([false, true]);
    expect([6, 7].map((d) => horaDeOtimizar({ revisoes: 150, dias: 0, ultima: agora - d * DIA, agora }))).toEqual([false, true]);
});
