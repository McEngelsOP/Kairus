import test from "node:test";
import assert from "node:assert/strict";
import {
  initialState,
  calculate,
  accountBalance,
  balanceByAccount,
  quickEntry,
  putTransaction,
  monthly,
  normalizeText,
  validateState,
} from "../src/model.js";
import { ledgerAnswer } from "../src/assistant.js";

function fixture() {
  const ledger = initialState();
  ledger.accounts.push({
    id: "bank",
    name: "Banco",
    initial: 7000,
    archived: false,
  });
  ledger.accounts.push({
    id: "card",
    name: "Banco Oro",
    initial: 0,
    archived: false,
  });
  const movement = {
    date: "2026-01-18",
    account: "cash",
    type: "expense",
    category: "food",
    amount: 1200,
  };
  putTransaction(ledger, movement);
  putTransaction(ledger, { ...movement, category: "transport", amount: 1800 });
  putTransaction(ledger, {
    ...movement,
    type: "income",
    category: "salary",
    amount: 20000,
  });
  putTransaction(ledger, {
    ...movement,
    type: "transfer",
    amount: 10000,
    to: "bank",
  });
  putTransaction(ledger, { ...movement, date: "2025-12-31", amount: 901 });
  ledger.budgets["2026-01"] = 2500;
  return ledger;
}
const ask = (ledger, text) =>
  ledgerAnswer(ledger, text, "2026-01", String, (c) => c.name);

test("Registro rápido reconoce conceptos en español y la cuenta completa", () => {
  const s = fixture();
  const input = quickEntry(
    s,
    "Gasté S/ 18,50 en taxi con Banco Oro",
    undefined,
    "2024-02-29",
  );
  assert.equal(input.account, "card");
  assert.equal(input.category, "transport");
  assert.equal(input.amount, 1850);
  assert.equal(input.date, "2024-02-29");
  assert.equal(quickEntry(s, "Recibí 800 de sueldo").category, "salary");
  assert.equal(quickEntry(s, "Pagué farmacia 14").category, "health");
  assert.equal(quickEntry(s, "Pagué 80 de alquiler").category, "home");
  assert.equal(quickEntry(s, "Gasté 5 en bancolombia").account, "cash");
  assert.equal(normalizeText("CAFÉ"), "cafe");
  assert.equal(s.transactions.length, 5);
});

test("Sin coincidencias pide una categoría y rechaza importes ambiguos", () => {
  const s = fixture();
  s.categories = s.categories.filter((c) => c.id !== "other-expense");
  assert.equal(quickEntry(s, "Pagué 12 por algo").category, undefined);
  for (const text of [
    "Cena 15 y taxi 17",
    "Transferí 12",
    "Gasté -$13",
    "Taxi 0",
    "Entrada",
    "Café 10,075",
  ])
    assert.throws(() => quickEntry(s, text));
});

test("Los informes y las preguntas excluyen transferencias y meses ajenos", () => {
  const s = fixture();
  const before = JSON.stringify(s);
  assert.equal(monthly(s, "2026-01").balance, 17000);
  assert.match(ask(s, "¿Cuánto gasté en taxi?"), /Transporte: 1800\n60%/);
  assert.match(ask(s, "¿Qué porcentaje de mis gastos es comida?"), /1200\n40%/);
  assert.match(ask(s, "¿Cómo va mi presupuesto?"), /Exceso: 500/);
  assert.match(ask(s, "¿Cuánto gasté el mes pasado?"), /Gastos: 901/);
  assert.match(
    ask(s, "¿Dónde gasté más?"),
    /Transporte: 1800\nAlimentación: 1200/,
  );
  assert.equal(ask(s, "¿Cómo puedo ahorrar?"), null);
  assert.equal(JSON.stringify(s), before);
});

test("Saldos por cuenta respetan la fecha de corte y ambas partes de una transferencia", () => {
  const s = fixture();
  for (const date of ["2025-12-30", "2025-12-31", "2026-01-18"]) {
    const totals = balanceByAccount(s, date);
    for (const a of s.accounts)
      assert.equal(totals.get(a.id), accountBalance(s, a.id, date));
  }
  assert.equal(balanceByAccount(s).get("bank"), 17000);
});

test("La calculadora redondea los empates de céntimos de forma simétrica", () => {
  for (const [input, output] of [
    ["10.075", "10.08"],
    ["-1.005", "-1.01"],
    ["0.1+0.2", "0.30"],
    ["(12+3)÷2", "7.50"],
  ])
    assert.equal(calculate(input), output);
});

test("Las preferencias son opcionales en las copias antiguas y se validan al importar", () => {
  const s = fixture();
  assert.doesNotThrow(() => validateState(s));
  s.settings.haptics = true;
  s.settings.sound = false;
  s.settings.reduceMotion = true;
  assert.doesNotThrow(() => validateState(s));
  s.settings.sound = "false";
  assert.throws(() => validateState(s));
});
