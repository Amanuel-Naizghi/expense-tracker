import { useState } from "react";
import { router } from "expo-router";
import { Text } from "react-native";
import {
  Action,
  Field,
  Notice,
  Page,
  Status,
  usePlanning,
} from "../../components/PlanningUI";
import { savePlan } from "../../services/planning";
import { cents, dateError, localDate, type Plan } from "../../utils/planning";

function Form({ plan }: { plan: Plan | null }) {
  const [start, setStart] = useState(plan?.start ?? localDate());
  const [payday, setPayday] = useState(plan?.payday ?? "");
  const [opening, setOpening] = useState(
    plan ? (plan.opening / 100).toFixed(2) : "",
  );
  const [buffer, setBuffer] = useState(
    plan ? (plan.buffer / 100).toFixed(2) : "0",
  );
  const [budget, setBudget] = useState(
    plan ? (plan.defaultBudget / 100).toFixed(2) : "",
  );
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit() {
    const cash = cents(opening),
      reserve = cents(buffer),
      target = cents(budget);
    const invalid = dateError(start, payday, localDate());
    if (invalid) return setNotice(invalid);
    if (cash === null || reserve === null || !target)
      return setNotice(
        "Enter nonnegative CAD amounts with up to two decimals and a budget above zero.",
      );
    setBusy(true);
    try {
      await savePlan({
        opening: cash,
        buffer: reserve,
        defaultBudget: target,
        start,
        payday,
      });
      setNotice("Plan saved.");
    } catch {
      setNotice("Could not save your plan. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Field label="Opening cash (CAD)" value={opening} onChange={setOpening} />
      <Text>Use your balance before any transactions on the start date.</Text>
      <Field label="Start date" value={start} onChange={setStart} date />
      <Field label="Next payday" value={payday} onChange={setPayday} date />
      <Field label="Safety buffer (CAD)" value={buffer} onChange={setBuffer} />
      <Field
        label="Default monthly budget (CAD)"
        value={budget}
        onChange={setBudget}
      />
      <Notice text={notice} />
      <Action
        label={busy ? "Saving…" : "Save settings"}
        onPress={submit}
        disabled={busy}
      />
      <Action
        label="Monthly budget details"
        onPress={() => router.push("/budget")}
      />
    </>
  );
}
export default function SettingsScreen() {
  const state = usePlanning();
  return (
    <Page>
      <Status state={state} />
      {state.settings && <Form plan={state.settings.plan} />}
    </Page>
  );
}
