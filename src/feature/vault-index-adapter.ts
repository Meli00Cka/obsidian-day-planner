import { Array } from "effect";
import {
  type MetadataCache,
  TFile,
  type Vault,
  type Workspace,
} from "obsidian";

import type DayPlanner from "../main";
import { fileDeleted, indexRequested } from "../redux/index/index-slice";
import type { AppDispatch } from "../redux/store";

function sortMostRecentFirst(a: TFile, b: TFile) {
  return b.stat.mtime - a.stat.mtime;
}

export class VaultIndexAdapter {
  private static readonly INITIAL_LOAD_CHUNK_SIZE = 100;

  constructor(
    private readonly plugin: DayPlanner,
    private readonly workspace: Workspace,
    private readonly vault: Vault,
    private readonly metadataCache: MetadataCache,
    private readonly dispatch: AppDispatch,
  ) {}

  load() {
    this.workspace.onLayoutReady(() => {
      this.registerEvents();
      this.registerInitialLoad();
    });
  }

  /**
   * Re-scans every markdown file in the vault and re-dispatches indexing
   * for all of them.
   *
   * Used for the initial load, and also exposed as a manual escape hatch
   * (the "Refresh calendar" command) for when Obsidian's metadata cache
   * misses a change notification — a known, intermittent quirk of
   * Obsidian's own API, most likely to show up right after a file is
   * created and then immediately modified in the same transaction (exactly
   * what happens when a task is moved to a day whose note doesn't exist
   * yet). When that notification never arrives, this plugin never learns
   * the file changed, and the calendar keeps showing stale data.
   */
  async refresh() {
    const paths = this.vault
      .getMarkdownFiles()
      .toSorted(sortMostRecentFirst)
      .map((file) => file.path);

    Array.chunksOf(paths, VaultIndexAdapter.INITIAL_LOAD_CHUNK_SIZE).forEach(
      (batch) => this.dispatch(indexRequested(batch)),
    );
  }

  private registerInitialLoad() {
    // `onLayoutReady` only means the workspace UI has been restored — it
    // does not guarantee Obsidian has finished resolving metadata
    // (listItems, frontmatter) for every file yet, especially in larger
    // vaults. Scanning too early causes files to be silently and
    // permanently skipped (see the check in `createIndexListener`), since
    // there's no retry once a path has been passed over. Waiting for the
    // metadata cache's own "resolved" event guarantees indexing only starts
    // once every file's metadata is actually available.
    const eventRef = this.metadataCache.on("resolved", () => {
      this.metadataCache.offref(eventRef);
      void this.refresh();
    });

    this.plugin.registerEvent(eventRef);
  }

  private registerEvents() {
    const { plugin, metadataCache, dispatch, vault } = this;

    plugin.registerEvent(
      metadataCache.on("changed", (file) => {
        dispatch(indexRequested([file.path]));
      }),
    );

    plugin.registerEvent(
      vault.on("delete", (file) => {
        dispatch(fileDeleted({ path: file.path }));
      }),
    );

    plugin.registerEvent(
      vault.on("rename", async (file, oldPath) => {
        if (!(file instanceof TFile)) {
          return;
        }

        dispatch(fileDeleted({ path: oldPath }));
        dispatch(indexRequested([file.path]));
      }),
    );
  }
}
