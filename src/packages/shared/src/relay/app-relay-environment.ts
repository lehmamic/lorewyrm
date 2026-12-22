import { startTransition } from 'react';
import {
  type Disposable,
  Environment,
  type EnvironmentConfig,
  getStorageKey,
  type GraphQLSingularResponse,
  Observable,
  type OperationDescriptor,
} from 'relay-runtime';

import type { FetchGraphQL } from './create-relay-environment';
import { invalidateStore } from './invalidate-store';
import type { MutationTracker } from './mutation-tracker';
import { RefreshResult } from './refresh-result';

const maximumAttempts = 3;

export type LoadedOperation = { operation: OperationDescriptor; response: GraphQLSingularResponse };

export type FetchOperation = (operation: OperationDescriptor) => Promise<LoadedOperation>;

export type LoadOnRefresh = (fetchOperation: FetchOperation) => Promise<LoadedOperation[]>;

export type RefreshedList = { load: LoadOnRefresh; loadedCount: () => number };

type AppEnvironmentConfig = EnvironmentConfig & { fetchGraphQL: FetchGraphQL; mutations: MutationTracker };

const identifierOf = ({ request }: OperationDescriptor) => request.identifier;

export class AppRelayEnvironment extends Environment {
  private readonly active = new Map<string, { operation: OperationDescriptor; count: number }>();
  private readonly lists = new Map<string, RefreshedList>();
  private readonly fetchGraphQL: FetchGraphQL;
  private readonly mutations: MutationTracker;

  constructor({ fetchGraphQL, mutations, ...config }: AppEnvironmentConfig) {
    super(config);
    this.fetchGraphQL = fetchGraphQL;
    this.mutations = mutations;
  }

  override retain(operation: OperationDescriptor): Disposable {
    const retained = super.retain(operation);
    const identifier = identifierOf(operation);
    const entry = this.active.get(identifier) ?? { operation, count: 0 };
    entry.count += 1;
    this.active.set(identifier, entry);
    let isDisposed = false;

    return {
      dispose: () => {
        if (isDisposed) {
          return;
        }
        isDisposed = true;
        entry.count -= 1;
        if (entry.count === 0) {
          this.active.delete(identifier);
        }
        retained.dispose();
      },
    };
  }

  replaceOnRefresh(identifier: string, list: RefreshedList): () => void {
    this.lists.set(identifier, list);

    return () => {
      if (this.lists.get(identifier) === list) {
        this.lists.delete(identifier);
      }
    };
  }

  // Relay keeps the error of a failed query per environment object. A copy on the same store asks again.
  withoutFailedQueries(): AppRelayEnvironment {
    return Object.create(this) as AppRelayEnvironment;
  }

  async refresh(): Promise<RefreshResult> {
    for (let attempt = 0; attempt < maximumAttempts; attempt += 1) {
      await this.mutations.whenIdle();
      const startedMutations = this.mutations.started();
      const hasMutated = () => this.mutations.started() !== startedMutations;
      const operations = this.activeOperations();
      const hasGrown = this.watchLoadedCounts();
      const loaded = await this.load(operations);

      if (hasMutated() || hasGrown()) {
        continue;
      }
      if (operations.length > 0 && loaded.responses.length === 0) {
        return RefreshResult.Failed;
      }

      this.commit(loaded.responses, true);

      const known = new Set(operations.map(identifierOf));
      const hasGrownSince = this.watchLoadedCounts();
      const late = await this.load(
        this.activeOperations().filter(
          (operation) => !known.has(identifierOf(operation)) && !this.isRequestActive(identifierOf(operation)),
        ),
      );
      if (late.responses.length > 0 && (hasMutated() || hasGrownSince())) {
        return RefreshResult.Superseded;
      }
      this.commit(late.responses, false);

      return loaded.hasFailed || late.hasFailed ? RefreshResult.Failed : RefreshResult.Refreshed;
    }

    return RefreshResult.Superseded;
  }

  private activeOperations(): OperationDescriptor[] {
    return [...this.active.values()].map(({ operation }) => operation);
  }

  private watchLoadedCounts(): () => boolean {
    const counts = new Map([...this.lists].map(([identifier, { loadedCount }]) => [identifier, loadedCount()]));

    return () =>
      [...this.lists].some(([identifier, { loadedCount }]) => loadedCount() > (counts.get(identifier) ?? Infinity));
  }

  // Relay also retains a query for minutes that failed and has never been shown. The lookup does not see into fragments.
  private hasData({ fragment, request, root }: OperationDescriptor): boolean {
    const record = this.getStore().getSource().get(root.dataID) ?? {};
    const hasRootFields = request.node.operation.selections.every(
      (field) => field.kind !== 'LinkedField' || getStorageKey(field, request.variables) in record,
    );

    return hasRootFields && !this.lookup(fragment).isMissingData;
  }

  private async load(operations: OperationDescriptor[]) {
    const results = await Promise.allSettled(
      operations.map(async (operation) => {
        const load = this.lists.get(identifierOf(operation))?.load;
        const responses = await (load ? load(this.fetchOperation) : Promise.all([this.fetchOperation(operation)]));
        return { identifier: identifierOf(operation), responses };
      }),
    );

    return {
      responses: results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : [])),
      hasFailed: results.some(({ status }, index) => status === 'rejected' && this.hasData(operations[index]!)),
    };
  }

  private readonly fetchOperation: FetchOperation = async (operation) => {
    const { node, variables } = operation.request;
    const response = await this.fetchGraphQL({ query: node.params.text ?? '', variables });

    if (!('data' in response) || !response.data || ('errors' in response && response.errors?.length)) {
      throw new Error(`The operation ${node.params.name} could not be refreshed.`);
    }

    return { operation, response };
  };

  private commit(loaded: { identifier: string; responses: LoadedOperation[] }[], isInvalidating: boolean) {
    startTransition(() => {
      if (isInvalidating) {
        this.commitUpdate(invalidateStore);
      }
      for (const { identifier, responses } of loaded) {
        if (!this.active.has(identifier)) {
          continue;
        }
        for (const { operation, response } of responses) {
          this.executeWithSource({ operation, source: Observable.from(response) }).subscribe({});
        }
      }
    });
  }
}
