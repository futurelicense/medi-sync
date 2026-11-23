import { Card, Field, Form, Grid, Metric, NumberInput, PageTitle, Track } from '../components/ui.tsx'
import { pilotValue } from '../domain/economics.ts'
import { usd } from '../format.ts'
import { saveEconomics, useUi } from '../state/store.ts'

const COHORTS = [
  ['Baseline', 78],
  ['Assisted', 92],
] as const

export function OutcomesView() {
  const ui = useUi()
  const value = pilotValue(ui.economics)

  return (
    <>
      <PageTitle title="Pilot outcomes" subtitle="Compare the prototype’s synthetic cohorts at the same observation cutoff. These figures do not change when a demo event is confirmed." />
      <Grid>
        <Metric label="Baseline confirmation" value="78%" detail="78 confirmed / 100 eligible" />
        <Metric label="Assisted confirmation" value="92%" detail="92 confirmed / 100 eligible" />
        <Metric label="Change" value="+14 pp" detail="Unresolved fell from 22 to 8" />
        <Metric label="Modeled net value" value={usd(value)} detail="Synthetic staff-time value less cost" />
      </Grid>
      <Card title="Confirmation by workflow">
        {COHORTS.map(([label, count]) => (
          <div key={label}>
            <p>
              {label} · {count} of 100
            </p>
            <Track value={count} />
          </div>
        ))}
        <p className="muted">
          Unresolved includes pending, failed, or unverified events. A prospective pilot would also report median and P95 latency for confirmed events, failure and timeout rates, and identity precision and recall from adjudicated links.
        </p>
      </Card>
      <Card title="Economic assumptions">
        <Form formKey="economics" submit="Recalculate" onSubmit={saveEconomics}>
          <div className="form-grid">
            <Field label="Eligible transitions">
              <NumberInput name="count" defaultValue={ui.economics.count} min="0" max="1000000" />
            </Field>
            <Field label="Baseline minutes">
              <NumberInput name="old" defaultValue={ui.economics.old} min="0" max="1000000" step="0.01" />
            </Field>
            <Field label="Assisted minutes">
              <NumberInput name="next" defaultValue={ui.economics.next} min="0" max="1000000" step="0.01" />
            </Field>
            <Field label="Hourly staff cost (USD)">
              <NumberInput name="wage" defaultValue={ui.economics.wage} min="0" max="1000000" step="0.01" />
            </Field>
            <Field label="Incremental cost (USD)">
              <NumberInput name="cost" defaultValue={ui.economics.cost} min="0" max="1000000" step="0.01" />
            </Field>
          </div>
        </Form>
      </Card>
    </>
  )
}
