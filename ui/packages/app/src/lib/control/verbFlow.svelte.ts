import type { ExecutionPlan } from '$lib/client/types.gen';
import type { Verb } from './catalog';
import { prune, type FormValue } from './form';
import { asPlan, callVerb, fieldOf } from './run';

export type Preview = { kind: 'plan'; plan: ExecutionPlan } | { kind: 'output'; data: unknown };

export interface Applied {
  data: unknown;
}

export class VerbFlow {
  busy = $state(false);
  error = $state<string | null>(null);
  fieldErrors = $state<Record<string, string>>({});
  preview = $state<Preview | null>(null);
  planError = $state<string | null>(null);
  result = $state<Applied | null>(null);
  applied = $state<Applied | null>(null);

  private readonly verb: Verb;
  private readonly peer: string | null;
  private body: unknown = {};

  constructor(verb: Verb, peer: string | null) {
    this.verb = verb;
    this.peer = peer;
  }

  private fail(message: string): void {
    const field = fieldOf(
      message,
      this.verb.input.map(p => p.name),
    );
    this.fieldErrors = field ? { [field]: message } : {};
    this.error = field ? null : message;
  }

  async submit(value: FormValue): Promise<void> {
    this.busy = true;
    this.error = null;
    this.fieldErrors = {};
    this.result = null;
    this.applied = null;
    this.body = prune(value);
    const outcome = await callVerb(this.verb, this.body, {
      dryRun: this.verb.mutates,
      peer: this.peer,
    });
    this.busy = false;
    if (!outcome.ok) {
      this.fail(outcome.message);
      return;
    }
    if (!this.verb.mutates) {
      this.result = { data: outcome.data };
      return;
    }
    const plan = asPlan(outcome.data);
    this.planError = null;
    this.preview = plan ? { kind: 'plan', plan } : { kind: 'output', data: outcome.data };
  }

  async confirm(): Promise<void> {
    if (!this.preview) return;
    this.busy = true;
    this.planError = null;
    const outcome = await callVerb(this.verb, this.body, { dryRun: false, peer: this.peer });
    this.busy = false;
    if (!outcome.ok) {
      this.planError = outcome.message;
      return;
    }
    this.preview = null;
    this.applied = { data: outcome.data };
  }

  close(): void {
    this.preview = null;
    this.planError = null;
    this.applied = null;
  }
}
