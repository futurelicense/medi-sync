import { Card, ExternalLink, PageTitle, Table } from '../components/ui.tsx'
import { DATASETS, INTERFACES } from '../domain/catalog.ts'
import { ReferenceDesk } from './ReferenceDesk.tsx'

export function DataApisView() {
  return (
    <>
      <PageTitle title="Data and APIs" subtitle="Public datasets for the exchange scope, and the live reference calls this workspace is allowed to make." />
      <Card title="Public datasets">
        <Table
          headers={['Source', 'Use in MEDI-SYNC', 'Access']}
          rows={DATASETS.map((item) => [item.name, item.use, <ExternalLink href={item.href}>{item.access}</ExternalLink>])}
        />
        <p className="muted">Credentialed research sets such as MIMIC are outside this demo. The workspace does not download them and does not treat them as public.</p>
      </Card>
      <Card title="Interface scope">
        <Table headers={['Interface', 'Contract', 'Function', 'Status']} rows={INTERFACES.map((item) => [item.name, item.contract, item.detail, item.status])} />
      </Card>
      <ReferenceDesk />
    </>
  )
}
