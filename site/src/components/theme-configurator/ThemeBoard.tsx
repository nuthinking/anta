/**
 * The preview's Screens view: a grid of cards, each a realistic piece of an
 * app at its natural width.
 */
import {
  Banner, Button, Card, Checkbox, Expander, Icon, Input, InputDate, InputTime, Progress, RadioGroup, Select, Slider, Steps, Switch, Tabs, Tag, Text, Title,
} from '@antadesign/anta'
import screens from './ThemeScreens.module.css'
import styles from './ThemeBoard.module.css'

const RUNS = [
  ['Checkout resilience', '#1842 · main', 'info', 'Running', 'refresh', '1h 22m'],
  ['Payment recovery', '#1841 · main', 'success', 'Passed', 'circle-check', '2h 04m'],
  ['Inventory consistency', '#1840 · release', 'critical', 'Failed', 'warning-diamond', '48m'],
  ['Session failover', '#1839 · main', 'neutral', 'Queued', 'clock', '—'],
] as const

const count = (n: number) => <Tag size="small">{String(n)}</Tag>

function CardHead({ title, subtitle, children }: { title: string; subtitle?: string; children?: any }) {
  return (
    <div className={styles.head}>
      <div className={styles.titles}>
        <Title level={3}>{title}</Title>
        {subtitle && <Text size="small" priority="tertiary">{subtitle}</Text>}
      </div>
      {children}
    </div>
  )
}

function Runs() {
  return (
    <Card className={styles.card} aria-label="Recent test runs">
      <div className={styles.stack}>
        <CardHead title="Recent test runs" subtitle="Checkout service · Last 24 hours">
          <div className={screens.row}>
            <Button tone="brand" priority="secondary">Compare</Button>
            <Button tone="brand" priority="primary" icon="plus">New run</Button>
          </div>
        </CardHead>
        <Tabs label="Runs by status" priority="tertiary" defaultValue="all" options={[
          { value: 'all', label: <span className={screens.tabLabel}>All runs {count(4)}</span> },
          { value: 'failed', label: <span className={screens.tabLabel}>Failed {count(1)}</span> },
          { value: 'running', label: <span className={screens.tabLabel}>Running {count(1)}</span> },
        ]} />
        <div className={styles.filters}>
          <Input size="small" className={styles.search} aria-label="Search runs" placeholder="Search runs…" leading={<Icon shape="search" />} />
          <Button size="small" priority="secondary" icon="filter">Filter</Button>
          <Select size="small" className={styles.scope} aria-label="Scope" defaultValue="network" options={[{ value: 'network', label: 'Scope: Network' }, { value: 'storage', label: 'Scope: Storage' }]} />
          <Button size="small" priority="tertiary" icon="filter-x">Clear all</Button>
          <span className={screens.grow} />
          <Button size="small" priority="quaternary" icon="more" aria-label="More actions" />
        </div>
        <div className={screens.table} role="table" aria-label="Recent test runs">
          <div className={`${screens.runRow} ${screens.runHead}`} role="row">
            <Checkbox aria-label="Select all runs" tone="brand" />
            <Text size="small" priority="tertiary">Run</Text>
            <Text size="small" priority="tertiary">Scope</Text>
            <Text size="small" priority="tertiary">Status</Text>
            <Text size="small" priority="tertiary">Time</Text>
          </div>
          {RUNS.map(([name, ref, tone, status, icon, time], i) => (
            <div key={name} className={i === 0 ? `${screens.runRow} ${screens.selectedRow}` : screens.runRow} role="row">
              <Checkbox aria-label={`Select ${name}`} tone="brand" defaultChecked={i === 0} />
              <div className={screens.grow}><Text>{name}</Text><Text size="small" priority="tertiary">{ref}</Text></div>
              <span><Tag>Network</Tag></span>
              <span><Tag tone={tone} icon={icon}>{status}</Tag></span>
              <Text size="small">{time}</Text>
            </div>
          ))}
        </div>
        <div className={screens.header}>
          <Text size="small" priority="tertiary">Showing 4 of 128 runs</Text>
          <Button size="small" tone="brand" priority="tertiary">View all runs</Button>
        </div>
      </div>
    </Card>
  )
}

function Usage() {
  const split = [['Test runs', '248.1 h'], ['Multiverse debugger', '52.3 h'], ['Causality analysis', '24.2 h']]
  return (
    <Card className={styles.card} aria-label="Core hours">
      <div className={styles.stack}>
        <CardHead title="Core hours">
          <Tabs label="Period" size="small" defaultValue="week" options={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }]} />
        </CardHead>
        <div className={styles.figure}>
          <span className={styles.figureValue}>324.6</span>
          <Text inline size="small" priority="tertiary">core hours</Text>
          <span className={styles.delta}><Tag tone="success" size="small">+12%</Tag></span>
        </div>
        <Progress tone="brand" value={65} label="of weekly quota" hint="500 h" />
        <div className={styles.split}>
          {split.map(([label, value]) => (
            <div key={label} className={styles.splitRow}><Text size="small">{label}</Text><Text size="small" priority="tertiary">{value}</Text></div>
          ))}
        </div>
      </div>
    </Card>
  )
}

function Live() {
  return (
    <Card className={styles.card} aria-label="Run in progress">
      <div className={styles.stack}>
        <CardHead title="Checkout resilience" subtitle="Run #1842 · Started at 10:24" />
        <Steps label="Run phases" tone="brand" orientation="vertical" defaultValue="explore" options={[
          { value: 'build', label: 'Build', hint: 'Done in 4 min', state: 'completed' },
          { value: 'explore', label: 'Explore', hint: '1,204 of 1,800 timelines', state: 'loading' },
          { value: 'report', label: 'Report', hint: 'Not started', state: 'incomplete' },
        ]} />
        <Banner tone="warning" closable={false} className={styles.notice} message="Ledger replay failed in 3 of 10 timelines." actions={<Button size="small" tone="warning" priority="secondary">Review</Button>} />
      </div>
    </Card>
  )
}

function NewRun() {
  return (
    <Card className={styles.card} aria-label="Create a test run">
      <div className={styles.stack}>
        <CardHead title="Create a test run" subtitle="Choose what to test and when to start" />
        <Input label="Run name" defaultValue="Checkout resilience" />
        <Select label="Test launcher" defaultValue="async" options={[{ value: 'async', label: 'Async platform' }, { value: 'sync', label: 'Sync platform' }]} />
        <Input label="Webhook URL" defaultValue="http://hooks.acme" status="critical" hint="Use an https:// address." />
        <RadioGroup label="Run mode" name="theme-board-mode" orientation="horizontal" defaultValue="scheduled" tone="brand" options={[{ value: 'now', label: 'Run now' }, { value: 'scheduled', label: 'Scheduled' }]} />
        <div className={styles.pairFields}>
          <InputDate label="Start date" defaultValue="2026-09-18" />
          <InputTime label="Time · London" defaultValue="09:30" />
        </div>
        <Checkbox label="Create debugging sessions" defaultChecked tone="brand" />
        <Expander title="Advanced settings" priority="tertiary" defaultOpen>
          <Slider label="Maximum run duration" tone="brand" min={0} max={8} step={0.5} defaultValue={2} valueSuffix=" h"
            markers={[{ value: 0, label: '0 h' }, { value: 4, label: '4 h' }, { value: 8, label: '8 h' }]} />
        </Expander>
        <div className={screens.row}>
          <Button tone="brand" priority="primary">Create run</Button>
          <Button tone="brand" priority="secondary">Save draft</Button>
        </div>
      </div>
    </Card>
  )
}

function Notifications() {
  return (
    <Card className={styles.card} aria-label="Notifications">
      <div className={styles.stack}>
        <CardHead title="Notifications" />
        <Switch label="Failed runs" hint="Email me when a property fails" labelPosition="start" defaultChecked tone="brand" />
        <Switch label="Weekly digest" hint="Core hours and pass rate, every Monday" labelPosition="start" tone="brand" />
        <Checkbox label="Only runs I started" defaultChecked tone="brand" />
        <Banner tone="info" message="Changes apply to new runs." closable />
      </div>
    </Card>
  )
}

export default function Board() {
  return (
    <div className={styles.frame}>
      <div className={styles.board}>
        <div className={styles.main}>
          <Runs />
          <div className={styles.pair}>
            <Usage />
            <Live />
          </div>
        </div>
        <div className={styles.side}>
          <NewRun />
          <Notifications />
        </div>
      </div>
    </div>
  )
}
