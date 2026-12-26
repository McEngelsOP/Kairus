import { detectCategory, monthly, normalizeText, localDate } from "./model.js";

// A model is never asked to compute or change a ledger value.
export function ledgerAnswer(
  ledger,
  text,
  selectedMonth,
  price,
  label,
  locale = "es",
) {
  const query = normalizeText(text);
  const date = new Date(selectedMonth + "-01T12:00");
  if (/mes (?:pasado|anterior)|last month/.test(query))
    date.setMonth(date.getMonth() - 1);
  if (/este mes|this month/.test(query)) date.setTime(Date.now());
  const key = localDate(date).slice(0, 7);
  const title = date.toLocaleDateString(locale, {
    month: "long",
    year: "numeric",
  });
  const period = title.charAt(0).toUpperCase() + title.slice(1);
  const m = monthly(ledger, key);
  if (
    /(como|donde).*(?:estable|defin|configur|fij|cambi|crea|ajust|pon).*presup|how.*budget/.test(
      query,
    )
  )
    return "Abre Informes y toca Presupuesto mensual. Escribe tu límite y pulsa Guardar.";
  if (
    /como.*(ahorr|reduc|mejor|organiz|invert|gastar menos)|consejo|sugerencia|recomiend/.test(
      query,
    )
  )
    return null;
  if (/presup|budget|restante/.test(query)) {
    if (!m.budget)
      return (
        period + "\nNo hay un presupuesto definido. Puedes fijarlo en Informes."
      );
    const difference = m.budget - m.expense;
    return (
      period +
      "\nPresupuesto: " +
      price(m.budget) +
      "\nGastos: " +
      price(m.expense) +
      "\n" +
      (difference < 0 ? "Exceso: " : "Disponible: ") +
      price(Math.abs(difference))
    );
  }
  const category =
    detectCategory(ledger.categories, text, "expense", label) ||
    detectCategory(ledger.categories, text, "income", label);
  if (category) {
    const subtotal = m.items.reduce(
      (sum, t) => sum + (t.category === category.id ? t.amount : 0),
      0,
    );
    const total = m[category.type];
    const share = total
      ? ((subtotal / total) * 100).toLocaleString(locale, {
          maximumFractionDigits: 1,
        }) +
        "% de tus " +
        (category.type === "expense" ? "gastos" : "ingresos")
      : "";
    return (
      period +
      "\n" +
      label(category) +
      ": " +
      price(subtotal) +
      (share ? "\n" + share : "")
    );
  }
  if (
    /mas gast|gaste mas|mayor gasto|mas dinero|principales gastos|por categor|mas se fue|top gastos/.test(
      query,
    )
  ) {
    const totals = new Map();
    for (const t of m.items)
      if (t.type === "expense")
        totals.set(t.category, (totals.get(t.category) || 0) + t.amount);
    const top = [...totals].sort((a, b) => b[1] - a[1]).slice(0, 3);
    return (
      period +
      "\n" +
      (top.length
        ? top
            .map(
              ([id, amount]) =>
                label(ledger.categories.find((c) => c.id === id)) +
                ": " +
                price(amount),
            )
            .join("\n")
        : "No hay gastos en este mes.")
    );
  }
  if (
    /gast|spend|spent|income|ingres|saldo|balance|ahorre|mes|month|movimiento/.test(
      query,
    )
  )
    return (
      period +
      "\nGastos: " +
      price(m.expense) +
      "\nIngresos: " +
      price(m.income) +
      "\nBalance: " +
      price(m.balance)
    );
  return null;
}
