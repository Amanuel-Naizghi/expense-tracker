import { useState } from "react";
import { Text } from "react-native";
import {
  Action,
  Field,
  Notice,
  Page,
  Status,
  usePlanning,
} from "../components/PlanningUI";
import { saveBudget } from "../services/planning";
import { cents, localDate, money, monthlySpent } from "../utils/planning";

function MonthBudget({
  month,
  target,
  spent,
  refresh,
}: {
  month: string;
  target?: number;
  spent?: number;
  refresh: () => void;
}) {
  const [input, setInput] = useState(
    target === undefined ? "" : (target / 100).toFixed(2),
  );
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    const amount = cents(input);
    if (!amount)
      return setMessage(
        "Enter a budget above zero with up to two decimal places.",
      );
    setBusy(true);
    try {
      await saveBudget(month, amount);
      refresh();
    } catch {
      setMessage("Budget could not be saved. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Field label="Monthly target (CAD)" value={input} onChange={setInput} />
      <Action label="Save monthly target" onPress={save} disabled={busy} />
      <Notice text={message} />
      {spent !== undefined && <Text>Spent this month: {money(spent)}</Text>}
      {target !== undefined && spent !== undefined && (
        <Text>
          {spent > target ? "Over budget" : "Remaining"}:{" "}
          {money(Math.abs(target - spent))} ·{" "}
          {Math.round((spent / target) * 100)}% used
        </Text>
      )}
    </>
  );
}
export default function BudgetScreen() {
  const state = usePlanning();
  const [offset, setOffset] = useState(0);
  const now = new Date();
  const month = localDate(
    new Date(now.getFullYear(), now.getMonth() + offset, 1),
  ).slice(0, 7);
  return (
    <Page>
      <Text
        accessibilityRole="header"
        style={{ fontSize: 24, fontWeight: "700" }}
      >
        {month}
      </Text>
      <Action label="Previous month" onPress={() => setOffset((n) => n - 1)} />
      <Action label="Next month" onPress={() => setOffset((n) => n + 1)} />
      <Status state={state} />
      {state.settings && (
        <MonthBudget
          key={month}
          month={month}
          target={
            state.settings.budgets[month] ?? state.settings.plan?.defaultBudget
          }
          spent={
            state.ledger
              ? monthlySpent(state.ledger.entries, month, localDate(now))
              : undefined
          }
          refresh={state.reload}
        />
      )}
    </Page>
  );
}
