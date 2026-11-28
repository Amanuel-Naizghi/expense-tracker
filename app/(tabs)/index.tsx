import { router } from "expo-router";
import { Text } from "react-native";
import { Action, Page, Status, usePlanning } from "../../components/PlanningUI";
import { allowance, localDate, money } from "../../utils/planning";

export default function HomeScreen() {
  const state = usePlanning();
  const plan = state.settings?.plan;
  const balance =
    plan && state.ledger && allowance(plan, state.ledger, localDate());
  return (
    <Page>
      <Text
        accessibilityRole="header"
        style={{ fontSize: 24, fontWeight: "700" }}
      >
        Spending allowance
      </Text>
      <Status state={state} />
      {balance && (
        <>
          <Text>
            {money(balance.daily)} per day for {balance.days} days
          </Text>
          <Text>
            {balance.available < 0 ? "Shortfall" : "Available"}:{" "}
            {money(Math.abs(balance.available))}
          </Text>
          <Text>Reserved for unpaid bills: {money(balance.reserved)}</Text>
        </>
      )}
      {state.settings && (!plan || plan.payday <= localDate()) && (
        <Text>Set your opening balance and next payday in Settings.</Text>
      )}
      <Action
        label="Preview purchase"
        onPress={() => router.push("/purchase-preview")}
      />
      <Action label="Budget details" onPress={() => router.push("/budget")} />
      <Action
        label="Planning settings"
        onPress={() => router.push("/settings")}
      />
    </Page>
  );
}
