<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import DataTable from '../DataTable.svelte';
  import Badge from '../Badge.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/DataTable',
    component: DataTable,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
  });

  interface PeerRow {
    hostname: string;
    addr: string;
    health: 'up' | 'down' | 'unknown';
    version: string;
  }
  const peers: PeerRow[] = [
    { hostname: 'web-01', addr: '192.0.2.11', health: 'up', version: '0.3.0-rc.23' },
    { hostname: 'db-01', addr: '192.0.2.12', health: 'up', version: '0.3.0-rc.23' },
    { hostname: 'cache-01', addr: '192.0.2.13', health: 'down', version: '0.3.0-rc.22' },
    { hostname: 'worker-01', addr: '192.0.2.14', health: 'unknown', version: '—' },
  ];
  const columns = [
    { label: 'Host', width: '120px' },
    { label: 'Address', width: '140px' },
    { label: 'Health' },
    { label: 'Version' },
  ];
</script>

<Story name="Pod members">
  {#snippet template()}
    <div style="width:560px;">
      <DataTable {columns} rows={peers}>
        {#snippet row(p: PeerRow)}
          <td>{p.hostname}</td>
          <td><code style="font-size:0.8rem;">{p.addr}</code></td>
          <td>
            <Badge color={p.health === 'up' ? 'green' : p.health === 'down' ? 'red' : 'gray'}>
              {p.health}
            </Badge>
          </td>
          <td><code style="font-size:0.8rem;">{p.version}</code></td>
        {/snippet}
      </DataTable>
    </div>
  {/snippet}
</Story>

<Story name="Loading">
  {#snippet template()}
    <div style="width:560px;">
      <DataTable {columns} rows={[] as PeerRow[]} loading>
        {#snippet row()}<td></td>{/snippet}
      </DataTable>
    </div>
  {/snippet}
</Story>

<Story name="Empty">
  {#snippet template()}
    <div style="width:560px;">
      <DataTable {columns} rows={[] as PeerRow[]} emptyText="No peers discovered">
        {#snippet row()}<td></td>{/snippet}
      </DataTable>
    </div>
  {/snippet}
</Story>

<Story name="Per-column cells">
  {#snippet template()}
    {#snippet hostCell(p: PeerRow)}
      {p.hostname}
    {/snippet}
    {#snippet addrCell(p: PeerRow)}
      <code style="font-size:0.8rem;">{p.addr}</code>
    {/snippet}
    {#snippet healthCell(p: PeerRow)}
      <Badge color={p.health === 'up' ? 'green' : p.health === 'down' ? 'red' : 'gray'}>
        {p.health}
      </Badge>
    {/snippet}
    {#snippet versionCell(p: PeerRow)}
      <code style="font-size:0.8rem;">{p.version}</code>
    {/snippet}
    <div style="width:560px;">
      <DataTable
        columns={[
          { label: 'Host', width: '120px', cell: hostCell },
          { label: 'Address', width: '140px', cell: addrCell },
          { label: 'Health', cell: healthCell },
          { label: 'Version', cell: versionCell },
        ]}
        rows={peers}
      />
    </div>
  {/snippet}
</Story>

<Story name="Sortable, with a shared cell">
  {#snippet template()}
    <DataTable
      ariaLabel="Peers"
      columns={[
        { key: 'hostname', label: 'Host', rowHeader: true, sortable: true },
        { key: 'addr', label: 'Address' },
        { key: 'version', label: 'Version', sortable: true },
      ]}
      rows={peers}
      sort={{ key: 'hostname', dir: 'asc' }}
      onsort={() => undefined}
    >
      {#snippet cell(p: PeerRow, column: { key?: string })}
        {p[column.key as keyof PeerRow]}
      {/snippet}
    </DataTable>
  {/snippet}
</Story>

<Story name="Cards on a phone" globals={{ viewport: { value: 'mobile1' } }}>
  {#snippet template()}
    <DataTable
      ariaLabel="Peers"
      columns={[
        {
          label: 'Host',
          rowHeader: true,
          sortable: true,
          spec: { kind: 'text', field: 'hostname' },
        },
        { label: 'Address', spec: { kind: 'mono', field: 'addr' } },
        { label: 'Health', spec: { kind: 'status', field: 'health' } },
      ]}
      rows={peers}
    />
  {/snippet}
</Story>
