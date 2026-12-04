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
} from "../components/PlanningUI";
import { allowance, cents, localDate, money } from "../utils/planning";

export default function Preview() {
  const state = usePlanning();
  const [price, setPrice] = useState("");
  const plan = state.settings?.plan;
  const today = localDate();
  const before = plan && state.ledger && allowance(plan, state.ledger, today);
  const amount = cents(price);
  const after =
    before && plan && state.ledger && amount
      ? allowance(plan, state.ledger, today, amount)
      : null;
  return (
    <Page>
      <Status state={state} />
      {state.settings && (!plan || plan.payday <= today) && (
        <>
          <Text>
            Set a plan with a future payday before previewing a purchase.
          </Text>
          <Action
            label="Open settings"
            onPress={() => router.replace("/settings")}
          />
        </>
      )}
      {before && (
        <>
          <Field
            label="Purchase price (CAD)"
            value={price}
            onChange={setPrice}
          />
          <Notice
            text={
              price && !amount
                ? "Enter a price above zero with up to two decimals."
                : ""
            }
          />
          <Text>
            Available now: {money(before.available)} · {money(before.daily)} per
            day
          </Text>
          {after && (
            <>
              <Text>
                After purchase: {money(after.available)} · {money(after.daily)}{" "}
                per day
              </Text>
              <Notice
                text={
                  after.available < 0
                    ? "Shortfall: " + money(-after.available)
                    : "Within available funds."
                }
              />
            </>
          )}
        </>
      )}
      <Text>Preview only. No transaction is recorded.</Text>
      <Action
        label="Done"
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace("/")
        }
      />
    </Page>
  );
}
