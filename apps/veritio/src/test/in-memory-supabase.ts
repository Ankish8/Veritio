/**
 * A tiny in-memory stand-in for the Supabase client, for testing jobs and
 * endpoints by what is in the tables. Covers only the calls its tests make.
 *
 * It copies one PostgREST habit on purpose: a limit on an UPDATE is ignored.
 */

type Row = Record<string, unknown>
type Tables = Record<string, Row[]>

interface QueryResult {
  data: Row[] | null
  error: { message: string } | null
  count?: number
}

function likeToRegExp(pattern: string): RegExp {
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*')
  return new RegExp(`^${escaped}$`, 'i')
}

class Query implements PromiseLike<QueryResult> {
  private filters: Array<(row: Row) => boolean> = []
  private changes: Row | null = null
  private orderBy: string | null = null
  private max: number | null = null

  constructor(
    private rows: Row[],
    private failure: string | undefined,
  ) {}

  select() {
    return this
  }

  update(changes: Row) {
    this.changes = changes
    return this
  }

  eq(column: string, value: unknown) {
    return this.where((row) => row[column] === value)
  }

  in(column: string, values: unknown[]) {
    return this.where((row) => values.includes(row[column]))
  }

  lt(column: string, value: string | number) {
    return this.where((row) => (row[column] as string | number) < value)
  }

  lte(column: string, value: string | number) {
    return this.where((row) => (row[column] as string | number) <= value)
  }

  gt(column: string, value: string | number) {
    return this.where((row) => (row[column] as string | number) > value)
  }

  gte(column: string, value: string | number) {
    return this.where((row) => (row[column] as string | number) >= value)
  }

  is(column: string, value: null) {
    return this.where((row) => (row[column] ?? null) === value)
  }

  /** Reads `column.ilike."pattern"` conditions, separated by commas. */
  or(conditions: string) {
    const tests = [...conditions.matchAll(/(\w+)\.ilike\."([^"]*)"/g)].map(([, column, pattern]) => {
      const regExp = likeToRegExp(pattern)
      return (row: Row) => typeof row[column] === 'string' && regExp.test(row[column])
    })
    return this.where((row) => tests.some((test) => test(row)))
  }

  order(column: string) {
    this.orderBy = column
    return this
  }

  limit(max: number) {
    this.max = max
    return this
  }

  /** The one matching row, or an error when there is not exactly one. */
  async single(): Promise<{ data: Row | null; error: { message: string } | null }> {
    const { data, error } = this.run()
    if (error) return { data: null, error }
    if (data?.length !== 1) return { data: null, error: { message: `expected 1 row, got ${data?.length}` } }
    return { data: data[0], error: null }
  }

  then<A = QueryResult, B = never>(
    onFulfilled?: ((value: QueryResult) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return Promise.resolve(this.run()).then(onFulfilled, onRejected)
  }

  private where(filter: (row: Row) => boolean) {
    this.filters.push(filter)
    return this
  }

  private run(): QueryResult {
    if (this.failure) return { data: null, error: { message: this.failure } }

    let matches = this.rows.filter((row) => this.filters.every((filter) => filter(row)))
    if (this.changes) {
      for (const row of matches) Object.assign(row, this.changes)
    } else {
      const { orderBy, max } = this
      if (orderBy) {
        matches = [...matches].sort((a, b) => {
          const [left, right] = [a[orderBy] as string, b[orderBy] as string]
          return left < right ? -1 : left > right ? 1 : 0
        })
      }
      if (max !== null) matches = matches.slice(0, max)
    }
    return { data: matches.map((row) => ({ ...row })), error: null, count: matches.length }
  }
}

/**
 * @param tables rows by table name, changed in place by updates
 * @param failures error message by table name, for tables that should fail
 */
export function createInMemorySupabase(tables: Tables, failures: Record<string, string> = {}) {
  return {
    from: (table: string) => new Query(tables[table] ?? [], failures[table]),
  }
}
