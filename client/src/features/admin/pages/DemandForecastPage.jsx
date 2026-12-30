import { useState } from 'react';
import { admin } from '../services/adminService.js';
import { useLoad } from '../hooks/useLoad.js';
import { Badge, Card, DemoNote, Page, Table, day } from '../components/ui.jsx';
import AiAdvice from '../components/AiAdvice.jsx';
export default function DemandForecastPage() {
  const [window_, setWindow] = useState(14);
  const [horizon, setHorizon] = useState(7);
  const load = useLoad(() => admin.forecast(window_, horizon), [window_, horizon]);
  const d = load.data;
  return (
    <Page title="Demand forecast" subtitle="A planning estimate, not an automatic purchase order." load={load}
      actions={
        <>
          <select aria-label="History window" value={window_} onChange={(e) => setWindow(e.target.value)}>
            {[7, 14, 30].map((n) => <option key={n} value={n}>Last {n} days of history</option>)}
          </select>
          <select aria-label="Forecast period" value={horizon} onChange={(e) => setHorizon(e.target.value)}>
            {[1, 3, 7].map((n) => <option key={n} value={n}>Forecast {n} day{n > 1 ? 's' : ''}</option>)}
          </select>
        </>
      }>{() => (
      <>
        <DemoNote show={d.hasDemoData} />
        <AiAdvice />
        <Card title="How this is calculated">
          {d.enoughData && <p>{d.method}</p>}
          <p className="muted">
            Data used: {d.ordersUsed} served orders on {d.daysWithSales} day(s). Forecast period: {day(d.periodStart)} to {day(d.periodEnd)}.
            Cancelled orders and today are excluded. Weekdays, holidays and trends are not modelled.
          </p>
        </Card>
        {!d.enoughData ? (
          <Card><p className="state">Not enough data. At least {d.minDaysWithSales} past days with served orders are needed.</p></Card>
        ) : (
          <>
            {d.dishesWithoutRecipe.length > 0 && <p className="notice">No recipe for {d.dishesWithoutRecipe.join(', ')}, so their ingredients are not counted.</p>}
            <Card title="Ingredients">
              <Table head={['Ingredient', 'Needed', 'Usable stock', 'Surplus / shortage', 'Suggested purchase']} empty="Add recipes to see ingredient needs."
                rows={d.ingredients.map((i) => [i.ingredientId, i.name, `${i.required} ${i.unit}`, `${i.stock} ${i.unit}`,
                  <Badge tone={i.shortage > 0 ? 'danger' : ''}>{i.shortage > 0 ? `Short ${i.shortage}` : `Surplus ${i.balance}`} {i.unit}</Badge>,
                  i.suggestedPurchase > 0 ? `${i.suggestedPurchase} ${i.unit}` : '—'])} />
              <p className="muted">Suggested purchase covers forecast demand and keeps the reorder level in stock.</p>
            </Card>
            <Card title="Predicted dish demand">
              <Table head={['Dish', 'Sold in window', 'Predicted']} rows={d.dishes.map((x) => [x.menuItemId, x.name, x.sold, x.predicted])} />
            </Card>
          </>
        )}
      </>
    )}</Page>
  );
}
