import { expect, test } from "bun:test";
import { acceptFor } from "../src/lib/app/accept";

const iphone = { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15", platform: "iPhone", maxTouchPoints: 5 };
const ipad = { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15", platform: "MacIntel", maxTouchPoints: 5 };
const mac = { ...ipad, maxTouchPoints: 0 };
const windows = { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", platform: "Win32", maxTouchPoints: 10 };
const importar = ".apkg,.colpkg,.zip,.csv,.tsv,.txt,.anki-json";

test("no iPhone e no iPad, os arquivos do Anki podem ser escolhidos", () => {
    for (const nav of [iphone, ipad]) {
        expect(acceptFor(importar, nav)).toBe("");
        expect(acceptFor(".colpkg", nav)).toBe("");
    }
});
test("no computador, o filtro continua", () => {
    expect(acceptFor(importar, mac)).toBe(importar);
    expect(acceptFor(importar, windows)).toBe(importar);
});
test("fotos e sons continuam filtrados no iPhone", () => {
    for (const a of ["image/*", "audio/*", ".jpg,.png,.mp3", ""]) {
        expect(acceptFor(a, iphone)).toBe(a);
    }
});
