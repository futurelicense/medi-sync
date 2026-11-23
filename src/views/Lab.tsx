import { useState } from 'react'
import { fetchExplanation } from '../api/client.ts'
import { Card, Field, Form, Grid, Metric, NumberInput, PageTitle, SelectInput, Table } from '../components/ui.tsx'
import type { Fields } from '../domain/types.ts'
import { FEATURE_NAMES, HOLDOUT_SIZE, PROFILE_NAMES, TRAIN_SIZE, explainScenario, isProfile, weights } from '../domain/model.ts'
import { percent } from '../format.ts'
import { useUi } from '../state/store.ts'

type LocalResult = ReturnType<typeof explainScenario>

export function LabView() {
  const ui = useUi()
  const [pending, setPending] = useState(false)
  const [local, setLocal] = useState<LocalResult | null>(null)
  const [explanation, setExplanation] = useState('')
  const [model, setModel] = useState('')
  const [error, setError] = useState('')

  async function onSubmit(fields: Fields) {
    const threshold = Number(fields.threshold)
    const alternate = fields.alternate ?? 'None'
    if (!fields.profile || !isProfile(fields.profile) || (alternate !== 'None' && !isProfile(alternate)) || !Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
      setError('Choose a known profile and a threshold from 0 to 1.')
      return
    }
    const next = explainScenario(fields.profile, alternate === 'None' ? 'None' : alternate, threshold)
    setLocal(next)
    setExplanation('')
    setModel('')
    setError('')
    if (fields.mode !== 'Hugging Face') {
      setExplanation(`${next.decision.reason}. Confirm the link using authoritative evidence.`)
      return
    }
    setPending(true)
    try {
      const reply = await fetchExplanation({ profile: fields.profile, alternate, threshold })
      setExplanation(reply.explanation)
      setModel(reply.model)
    } catch (caught) {
      setExplanation(`${next.decision.reason}. Confirm the link using authoritative evidence.`)
      setError(caught instanceof Error ? caught.message : 'Hugging Face is unavailable.')
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <PageTitle
        title="Prediction lab"
        subtitle={`A logistic model trained on ${TRAIN_SIZE} generated pairs and scored on ${HOLDOUT_SIZE} separately generated pairs. The route below is computed in the browser.`}
      />
      <Card title="Synthetic candidate scoring">
        <Form formKey={`predict-${ui.saveCount}`} submit="Score candidate" pending={pending} onSubmit={onSubmit}>
          <div className="form-grid">
            <Field label="Candidate profile">
              <SelectInput name="profile" options={PROFILE_NAMES.map((name) => ({ value: name, label: name }))} />
            </Field>
            <Field label="Alternate candidate">
              <SelectInput name="alternate" options={['None', ...PROFILE_NAMES].map((name) => ({ value: name, label: name }))} />
            </Field>
            <Field label="Fast-review threshold">
              <NumberInput name="threshold" defaultValue={0.8} min="0" max="1" step="0.01" />
            </Field>
            <Field label="Explanation mode">
              <SelectInput
                name="mode"
                options={[
                  { value: 'Local demo', label: 'Local demo' },
                  { value: 'Hugging Face', label: 'Hugging Face' },
                ]}
              />
            </Field>
          </div>
        </Form>
        {local && (
          <div className="result" role="status">
            <Grid>
              <Metric label="Candidate score" value={percent(local.probability)} detail="Synthetic logistic model" />
              <Metric label="Margin" value={local.alternateScore === null ? 'N/A' : (local.probability - local.alternateScore).toFixed(3)} detail="Candidate minus alternate" />
              <Metric label="Review route" value={local.decision.route} detail={local.decision.reason} />
            </Grid>
            <p>{explanation}</p>
            {model && <p className="muted">Hugging Face rewrite · {model}. The route badge stays on the local decision.</p>}
            {error && <p className="note">{error}</p>}
          </div>
        )}
      </Card>
      {local && (
        <>
          <Card title="Synthetic holdout">
            <Table
              headers={['Precision', 'Recall', 'Brier score', 'TP / FP / FN']}
              rows={[[percent(local.evaluation.precision), percent(local.evaluation.recall), local.evaluation.brier.toFixed(3), `${local.evaluation.tp} / ${local.evaluation.fp} / ${local.evaluation.fn}`]]}
            />
          </Card>
          <Card title="Input features">
            <Table
              headers={['Feature', 'Value', 'Coefficient']}
              rows={FEATURE_NAMES.map((name, index) => [name, String(local.features[index]), weights[index + 1].toFixed(3)])}
            />
          </Card>
        </>
      )}
      <Card title="Model boundary">
        <p>The lab learns from generated pair labels. Holdout performance is a software check. Scores are not calibrated for real patients, and every route still needs authoritative verification.</p>
        <p className="muted">A labeled matching study belongs on the Febrl record-linkage sets, not on this generated sample. Hugging Face only rewrites the route that this page already computed. It never receives a name, a date of birth, or permission to write.</p>
      </Card>
    </>
  )
}
