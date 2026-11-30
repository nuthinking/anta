import { Banner, Button, Checkbox, Switch, Tag, Text, Title } from '@antadesign/anta'

/** Components the Color adjustments demo recolors. Rendered statically in the
 *  preview document. */
export default function ColorAdjustmentsPreview() {
  return (
    <main>
      <div className="row">
        <Button tone="brand" priority="primary" label="Deploy" />
        <Button tone="brand" priority="secondary" label="Preview" />
        <Button tone="brand" priority="tertiary" label="Cancel" />
      </div>
      <div className="row">
        <Checkbox tone="brand" defaultChecked label="Notify me" />
        <Switch tone="brand" defaultChecked label="Auto-merge" />
        <Tag tone="brand" priority="primary">New</Tag>
        <Tag tone="brand" priority="secondary">Beta</Tag>
      </div>
      <div>
        <Title level={4} tone="brand">Release 4.2 is ready</Title>
        <Text tone="brand">Toned text takes your hue and stays readable.</Text>
      </div>
      <Banner
        tone="brand"
        closable={false}
        message="A new release is available."
        actions={<Button tone="brand" priority="tertiary" size="small" label="Update" />}
      />
    </main>
  )
}
